import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color,
  CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';
import type { HomeClub } from './homeCourt';
import { gold } from '../2d/ink';
import { addFan, fanBank } from './arenaFans';

export type Clock = { value: number };

// All dimensions are metres. Each wall is built in a frame with +Z facing
// inwards, so lettering, lights and fittings face the court on both ends.
export const pi = Math.PI;
export const sides = [-1, 1];
export const iron = 0x323946, brass = 0xc88641, amber = 0xffbc69, ice = 0x86f0ff;
type Shape = 'box' | 'round' | 'drum' | 'blade';

function geometryFor(shape: Shape) {
  switch (shape) {
    case 'round': return new IcosahedronGeometry(.5, 0);
    case 'drum': return new CylinderGeometry(.5, .5, 1, 16);
    case 'blade': return new BoxGeometry(.32, 1.12, .09).rotateY(.6).translate(.12, .75, 0);
    case 'box': return new BoxGeometry();
  }
}

export class Stage {
  readonly group = new Group();
  private seed = 51873;
  private frame = new Matrix4();
  private part = new Object3D();
  private color = new Color();
  private batches = new Map<Shape, { matrices: Matrix4[], colors: number[], effects: number[] }>();
  private shadows = new Map<Object3D, Matrix4[]>();
  private lights: number[] = [];
  private tints: number[] = [];
  private sizes: number[] = [];
  constructor(readonly clock: Clock) {}

  random = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  };

  wall(x: number, z: number, yaw = 0, y = 0) {
    this.frame.makeRotationY(yaw).setPosition(x, y, z);
  }

  point(x: number, y: number, z: number) {
    return new Vector3(x, y, z).applyMatrix4(this.frame);
  }

  // Negative phase offsets drive the chaser lights on the metal rails.
  // Positive phases modulate meter heights on the sound desk.
  add = (x: number, y: number, z: number, w: number, h: number, d: number, tint: number,
    emission = 0, roll = 0, shape: Shape = 'box', pitch = 0, motion = 0) => {
    let batch = this.batches.get(shape);
    if (!batch) {
      batch = { matrices: [], colors: [], effects: [] };
      this.batches.set(shape, batch);
    }
    this.part.position.set(x, y, z);
    this.part.scale.set(w, h, d);
    this.part.rotation.set(pitch, 0, roll, 'ZXY');
    this.part.updateMatrix();
    batch.matrices.push(new Matrix4().multiplyMatrices(this.frame, this.part.matrix));
    this.color.setHex(tint).toArray(batch.colors, batch.colors.length);
    batch.effects.push(emission, motion);
  };

  line = (x: number, y: number, u: number, v: number, z: number, size: number, color: number) => {
    this.add((x + u) / 2, (y + v) / 2, z, Math.hypot(u - x, v - y), size, size, color, 0, Math.atan2(v - y, u - x));
  };

  glow = (x: number, y: number, z: number, diameter: number, color: number, power = 1) => {
    this.point(x, y, z).toArray(this.lights, this.lights.length);
    this.color.setHex(color).multiplyScalar(power).toArray(this.tints, this.tints.length);
    this.sizes.push(diameter);
  };

  // Soft painted occlusion under each pair of shoes, bench or prop.
  // Share the texture but keep contact shadows with the bank that owns them.
  shadow = (x: number, y: number, z: number, width: number, depth: number, owner: Object3D = this.group) => {
    const local = new Matrix4().makeScale(width, 1, depth).setPosition(x, y + .006, z);
    let batch = this.shadows.get(owner);
    if (!batch) this.shadows.set(owner, batch = []);
    batch.push(local.premultiply(this.frame));
  };

  private groundContacts() {
    if (!this.shadows.size) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, '#111329c0');
    g.addColorStop(.46, '#11132971');
    g.addColorStop(1, '#11132900');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const geo = new PlaneGeometry().rotateX(-pi / 2);
    const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    for (const [owner, batch] of this.shadows) {
      const mesh = new InstancedMesh(geo, mat, batch.length);
      batch.forEach((m,i) => mesh.setMatrixAt(i,m));
      mesh.name = 'Venue footing';
      owner.add(mesh);
    }
  }

  finish(snow: boolean, ambient = true) {
    this.groundContacts();
    const { clock, group } = this;
    for (const [shape, batch] of this.batches) {
      const geometry = geometryFor(shape);
      geometry.setAttribute('effect', new InstancedBufferAttribute(new Float32Array(batch.effects), 2));
      const material = new MeshLambertMaterial();
      const rotor = shape === 'blade';
      material.customProgramCacheKey = () => 'venue-parts-' + rotor;
      material.onBeforeCompile = shader => {
        shader.uniforms.seconds = clock;
        shader.vertexShader = `
          uniform float seconds;
          attribute vec2 effect;
          varying float emission;
        ` + shader.vertexShader.replace('#include <beginnormal_vertex>', `
          #include <beginnormal_vertex>
          ${rotor ? `
            float a = seconds * .91;
            mat2 spin = mat2(cos(a), sin(a), -sin(a), cos(a));
            objectNormal.xy = spin * objectNormal.xy;
          ` : ''}
        `).replace('#include <begin_vertex>', `
          #include <begin_vertex>
          ${rotor ? 'transformed.xy = spin * transformed.xy;' : ''}
          if (effect.y > 0.) {
            float pulse = .47 + .26 * sin(effect.y + seconds * 3.7) + .19 * sin(effect.y*2.7 - seconds*6.4);
            transformed.y = (transformed.y+.5) * (.17 + .83*pulse) - .5;
          }
          emission = effect.x + .12;
          if (effect.y < 0.) emission *= .22 + 1.45 * pow(.5 + .5 * cos(effect.y + seconds * 1.7), 4.);
        `);
        shader.fragmentShader = 'varying float emission;\n' + shader.fragmentShader.replace(
          '#include <emissivemap_fragment>', 'totalEmissiveRadiance += emission * diffuseColor.rgb;');
      };
      const mesh = new InstancedMesh(geometry, material, batch.matrices.length);
      mesh.name = 'Venue_' + shape;
      for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, batch.matrices[i]);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(batch.colors), 3);
      group.add(mesh);
    }

    // Soft, depth-tested lamp halos and airborne particles share one pass.
    // Dust stays off the playing surface. Snow blows through the whole set.
    this.wall(0, 0);
    const rand = this.random;
    for (let i = 0; ambient && i < (snow ? 1100 : 200); i++) {
      const x = (rand() - .5) * (snow ? 58 : 34);
      const z = (rand() - .5) * (snow ? 42 : 27);
      if (!snow && Math.abs(x) < 13 && Math.abs(z) < 8) continue;
      this.glow(x, rand() * 10, z, -(.025 + .055 * rand()), snow ? 0xddebff : 0xffeed0, .25 + .4 * rand());
    }
    const particles = new BufferGeometry();
    particles.setAttribute('position', new Float32BufferAttribute(this.lights, 3));
    particles.setAttribute('tint', new Float32BufferAttribute(this.tints, 3));
    particles.setAttribute('size', new Float32BufferAttribute(this.sizes, 1));
    const material = new ShaderMaterial({
      uniforms: { seconds: clock, height: { value: 1 } },
      transparent: true, depthWrite: false, blending: AdditiveBlending, clipping: true,
      vertexShader: `
        #include <clipping_planes_pars_vertex>
        attribute vec3 tint;
        attribute float size;
        uniform float seconds, height;
        varying vec3 light;
        varying float halo;
        void main() {
          vec3 p = position;
          light = tint;
          halo = step(0., size);
          if (size < 0.) {
            float t = seconds * (.65 - size * 5.) + position.z;
            ${snow ? `
              p.x = mod(p.x + 29. + t * .68, 58.) - 29.;
              p.y = mod(p.y - t * .92, 10.);
              p.z += .35 * sin(t + p.x);
            ` : `
              p.x += .25 * sin(t * .7);
              p.y += .38 * cos(t + p.x);
            `}
            light *= smoothstep(0., 1., p.y) * (1. - smoothstep(8., 10., p.y));
          }
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
          #include <clipping_planes_vertex>
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(.5 * abs(size) * height * projectionMatrix[1][1] / gl_Position.w, 1.4, 175.);
          light *= smoothstep(2., 7., gl_Position.w);
        }`,
      fragmentShader: `
        #include <clipping_planes_pars_fragment>
        varying vec3 light;
        varying float halo;
        void main() {
          #include <clipping_planes_fragment>
          float d = length(gl_PointCoord - .5) * 2.;
          float falloff = mix(1. - smoothstep(.12, 1., d), max(0., exp(-5. * d) - .007), halo);
          gl_FragColor = vec4(light, falloff);
        }`,
    });
    const points = new Points(particles, material);
    points.onBeforeRender = renderer => { material.uniforms.height.value = renderer.domElement.height; };
    group.add(points);
  }
}

// Share one print across both ends. In the gym the cloth and support
// rods must disappear on exactly the same camera cut as the end wall.
export function banners(s: Stage, gym: boolean, club?: HomeClub) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const piece = () => ({pos:[] as number[],uv:[] as number[],index:[] as number[]});
  const batches = gym ? [piece(),piece()] : [piece()];
  const numbers = gym ? ['04', '11', '23', '33', '42', '55'] : ['06', '06'];
  const width = canvas.width / numbers.length;
  numbers.forEach((number, i) => {
    ctx.save();
    ctx.translate(width * i, 0);
    const reverse = gym && i % 3 === 1;
    ctx.fillStyle = club ? (reverse ? club.color : '#091322') : gym ? reverse ? gold : '#792738' : '#1b2b40';
    ctx.fillRect(0, 0, width, 512);
    const ink = club ? (reverse ? '#091322' : club.color) : gym ? reverse ? '#752034' : gold : '#84ecff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(13, 14, width - 26, 482);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = gym ? '900 42px "Big Shoulders"' : '700 68px Tomorrow';
    ctx.fillText(club?.name.toUpperCase() ?? (gym ? 'VARSITY' : 'S E C T O R'), width / 2, 98, width * .79);
    ctx.fillRect(width * .15, 125, width * .7, 5);
    ctx.font = gym ? '900 213px "Big Shoulders"' : '900 337px "Big Shoulders"';
    ctx.fillStyle = reverse ? (club ? '#091322' : '#772d2b') : '#fff3db';
    ctx.fillText(number, width / 2, gym ? 326 : 408, width * .77);
    ctx.fillStyle = ink;
    if (gym) {
      ctx.font = '700 43px Tomorrow';
      ctx.fillText(String(1976 + 3 * i), width / 2, 411);
      ctx.fillRect(0, 448, width, 14);
    }
    // Fold shadows fall across the ink as well as the fabric.
    if (gym) {
      const wash = ctx.createLinearGradient(0, 0, width, 0);
      for (let j=0; j<=10; ++j) wash.addColorStop(j/10, ['#3213297a','#16072100','#fff8e432','#14061b00'][j%4]);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, 512);
    }
    ctx.restore();
    for (const side of sides) {
      const {pos,uv,index} = batches[gym && side>0 ? 1 : 0];
      s.wall(side * (gym ? 17.05 : 17.76), 0, -side * pi / 2);
      const x = gym ? (i < 3 ? i - 3 : i - 2) * 2.22 : i ? 9 : -9;
      const w = gym ? 1.44 : 2.64;
      const y = gym ? 2.88 : 2.77;
      const h = gym ? 2.83 : 1.76;
      if (!gym) s.add(x, y + h + .05, 0, w + .28, .085, .085, iron);
      const n = pos.length / 3;
      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        const z = gym ? .046 * Math.sin(u * pi * 5) : 0;
        for (let v = 0; v <= 1; v++) {
          s.point(x + (u - .5) * w, y + h * v + z * .46, z).toArray(pos, pos.length);
          uv.push((i + .008 + u * .984) / numbers.length, v);
        }
        const k = n + j * 2;
        if (j) index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
      }
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const fabric = new MeshLambertMaterial({ map:texture, emissiveMap:texture,
    emissive:gym ? 0x92817a : 0x819fba });
  batches.forEach(({pos,uv,index},i) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos,3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv,2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const bank = gym ? fanBank(s.group,'x',i ? 17.5 : -17.5) : s.group;
    bank.add(new Mesh(geometry,fabric));
  });
}

// Treads are 49 cm deep in the exported gyms. Sit the feet on the
// preceding tread and leave the stairs and the scorer's view open.
export function stands(s: Stage, gym: boolean, club?: HomeClub) {
  const { add, random, shadow } = s;
  const step = gym ? .32 : .31, rows = gym ? 9 : 6;
  const width = gym ? 6.95 : 10.1;
  const trim = club ? new Color(club.color).getHex() : 0x7a2331;
  for (const near of [false, true]) {
    const base = near ? 11.85 : gym ? -10.23 : -11;
    const yaw = near ? pi : 0;
    s.wall(0, base, yaw);
    const bank = fanBank(s.group, 'z', base);
    for (const side of sides) for (const center of gym ? [4.5, 12] : [9.4]) {
      const rail = gym ? trim : side < 0 ? 0xff7acf : 0x6ae7ff;
      const count = Math.floor(width / .78);
      const lastSeat = new Array<number>(count).fill(-1);
      for (let row = 0; row < rows; row++) {
        const y = (gym ? .28 : .47) + row * step;
        const z = -.49 * row;
        if (near) {
          add(side * center, (y - .08) / 2, z, width, y - .08, .49, gym ? 0x75432e : iron);
          add(side * center, y - .04, z, width, .08, .49, gym ? 0xc98954 : 0x644662);
        }
        if (gym) add(side * center, y - .071, z + .256, width, .048, .035, rail, .1);
        else if (!(row % 2)) add(side * center, y - .085, z + .26, width, .03, .04, rail, 1.16);
        let previous = -1;
        for (let i = 0; i < count; i++) {
          // A standing back row and occasional supporters between groups
          // of seated fans break the horizontal repetition in Broadcast.
          if (random() < (row === 0 ? .06 : .24)) continue;
          const stand = row === rows - 1 || (!gym && row === rows - 2 && random() < .43);
          const rally = stand && random() < .47;
          const sheet = !stand ? 'bleachers' : rally ? 'rally' : gym ? 'park-crowd' : 'block-crowd';
          let pick;
          do { pick = Math.floor(random()*10); } while (pick === previous || pick === lastSeat[i]);
          previous = lastSeat[i] = pick;
          const x = side * center + (i - (count-1)/2) * .78 + (random()-.5)*.1;
          const u = z + (stand ? 0 : .35);
          const v = stand ? y : row ? y-step : 0;
          const p = s.point(x, v, u);
          const h = (stand ? rally ? 1.88 : 1.62 : 1.23) + random()*.18;
          const light = (.95 - row * (gym ? .04 : .06)) * (.87 + random()*.18);
          const tint = gym ? 0xffeedc : side < 0 ? 0xffc2f2 : 0xc9ddff;
          addFan(bank,sheet,pick,p.x,p.y,p.z,yaw,h,light,random()<.5,tint);
          shadow(x, v - (row ? 0 : .012), u, .87, .43, bank);
        }
      }
      shadow(side * center, -.012, .28, width * 1.33, 1.1);
    }
  }
}
