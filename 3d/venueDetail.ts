import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color,
  CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace, type Texture, Vector3,
} from 'three';
import type { HomeClub } from './homeCourt';
import { gold } from '../2d/ink';
import { addFan, fanBank } from './arenaFans';
import { dressPlayingSurface, forestPanorama, schoolWindows } from './hallArt';
import { snowFirs } from './hallArtFirs';

type Clock = { value: number };
const clocks = new WeakMap<Object3D, Clock>();

export function animateVenue(root: Object3D, timeS: number): void {
  const clock = clocks.get(root);
  if (clock) clock.value = timeS;
}

// All dimensions are metres. Each wall is built in a frame with +Z facing
// inwards, so lettering, lights and fittings face the court on both ends.
const pi = Math.PI;
const sides = [-1, 1];
const iron = 0x323946, brass = 0xc88641, amber = 0xffbc69, ice = 0x86f0ff;
type Shape = 'box' | 'round' | 'drum' | 'blade';

function geometryFor(shape: Shape) {
  switch (shape) {
    case 'round': return new IcosahedronGeometry(.5, 0);
    case 'drum': return new CylinderGeometry(.5, .5, 1, 16);
    case 'blade': return new BoxGeometry(.32, 1.12, .09).rotateY(.6).translate(.12, .75, 0);
    case 'box': return new BoxGeometry();
  }
}

class Stage {
  readonly group = new Group();
  private seed = 51873;
  private frame = new Matrix4();
  private part = new Object3D();
  private color = new Color();
  private batches = new Map<Shape, { matrices: Matrix4[], colors: number[], effects: number[] }>();
  private shadows: Matrix4[] = [];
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
  // A single texture and draw cover every wall frame and seat level.
  shadow = (x: number, y: number, z: number, width: number, depth: number) => {
    const local = new Matrix4().makeScale(width, 1, depth).setPosition(x, y + .006, z);
    this.shadows.push(local.premultiply(this.frame));
  };

  private groundContacts() {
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
    const mesh = new InstancedMesh(new PlaneGeometry().rotateX(-pi / 2),
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), this.shadows.length);
    this.shadows.forEach((m,i) => mesh.setMatrixAt(i,m));
    mesh.name = 'Venue footing';
    this.group.add(mesh);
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

// Paint each fabric panel once. All copies share a single atlas and draw.
function banners(s: Stage, gym: boolean, club?: HomeClub) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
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
      s.wall(side * (gym ? 17.05 : 17.76), 0, -side * pi / 2);
      const x = gym ? (i < 3 ? i - 3 : i - 2) * 2.22 : i ? 9 : -9;
      const w = gym ? 1.44 : 2.64;
      const y = gym ? 2.88 : 2.77;
      const h = gym ? 2.83 : 1.76;
      s.add(x, y + h + .05, 0, w + .28, .085, .085, gym ? brass : iron);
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
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  s.group.add(new Mesh(geometry, new MeshLambertMaterial({ map: texture, emissiveMap: texture,
    emissive: gym ? 0x92817a : 0x819fba })));
}

// Treads are 49 cm deep in the exported gyms. Sit the feet on the
// preceding tread and leave the stairs and the scorer's view open.
function stands(s: Stage, gym: boolean, club?: HomeClub) {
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
          shadow(x, v - (row ? 0 : .012), u, .87, .43);
        }
      }
      shadow(side * center, -.012, .28, width * 1.33, 1.1);
    }
  }
}

// Trophies of different heights share one instanced pass with the oak.
function trophyCase(s: Stage, x: number) {
  const { add, glow } = s;
  const rim = Number.parseInt(gold.slice(1),16);
  const oak = 0x683a2e;
  add(x,1.13,.61,3.32,2.23,.36,oak);
  add(x,1.2,.82,3.12,1.75,.07,0x39262a);
  for (const i of sides) add(x + i*1.59,1.13,1,.1,2.23,.51,oak);
  for (let row = 0; row<2; ++row) {
    const y = .31 + row*.9;
    add(x,y,.98,3.27,.09,.58,0x9c6645);
    add(x,y+.82,.99,3.06,.036,.19,0xffead3,1.55);
    for (let j=-2; j<=2; ++j) {
      const u = x+j*.59;
      const c = (j+row)%2 ? 0xcaced3 : rim;
      const h = .44+s.random()*.19;
      add(u,y+.11,1.06,.34,.13,.29,0x402c2b);
      add(u,y+.125,1.212,.21,.069,.011,brass);
      add(u,y+.21,1.06,.17,.08,.17,c,.13,0,'drum');
      add(u,y+h*.6,1.06,.065,h*.6,.065,c,.18,0,'drum');
      add(u,y+h,1.06,.26,.22,.26,c,.22,0,'round');
      add(u,y+h+.085,1.06,.28,.035,.28,c,.33,0,'drum');
      for (const k of sides) {
        add(u+.154*k,y+h+.026,1.06,.091,.027,.027,c,.31);
        add(u+.15*k,y+h-.047,1.06,.024,.16,.024,c,.31,-.54*k);
      }
    }
    glow(x,y+.71,1.12,2.4,amber,.16);
  }
  for (const k of [-1,1]) add(x+k*.87,1.2,1.26,.024,1.79,.023,brass);
  add(x,2.22,.95,3.48,.13,.78,oak);
  s.shadow(x,-.02,1.2,4.7,1.33);
}

function retroGym(s: Stage, club?: HomeClub, panorama?: Texture) {
  const { add, glow } = s;
  const oak = 0x965637, wine = club ? new Color(club.color).multiplyScalar(.3).getHex() : 0x832437;
  banners(s, true, club);
  stands(s, true, club);
  schoolWindows(s.group, panorama);
  // Front-to-back aisle runners and handrails on the return bleachers.
  s.wall(0, 11.85, pi);
  add(0, -.009, -2.04, 1.88, .022, 5.76, wine);
  for (const side of sides) {
    add(side * .82, .005, -2.04, .042, .01, 5.52, brass);
    for (const end of [1.11, 15.42]) {
      const x = side * end;
      for (let row = 0; row < 9; row += 2) {
        add(x, .73 + row * .32, -row * .49, .062, 1.02, .062, iron);
      }
      add(x, 2.50, -1.96, .075, .075, 4.68, iron, 0, 0, 'box', .58);
    }
    // Low wooden benches leave a clear aisle between the court and the seats.
    const x = side * 6.95;
    s.shadow(x,-.02,1.19,5.43,1.24);
    add(x, .44, 1.19, 4.14, .104, .45, 0xc5854d);
    add(x, .32, 1.19, 3.62, .14, .13, oak);
    for (const offset of [-1.75, 0, 1.75]) {
      add(x + offset, .195, 1.19, .13, .41, .35, iron);
      add(x + offset, .03, 1.19, .21, .08, .5, iron);
    }
    // Folded towels and insulated drink dispensers on painted stands.
    for (let j = 0; j < 3; j++) {
      add(x + side * (1.3 - .05 * j), .524 + j * .062, 1.19, .54, .061, .4, j === 1 ? wine : 0xffecd1);
    }
    const jug = side * 4.35;
    add(jug, .22, 1.19, .58, .47, .56, wine);
    add(jug, .47, 1.19, .64, .07, .61, oak);
    add(jug, .81, 1.19, .5, .63, .5, 0xe66529, .08, 0, 'drum');
    add(jug, 1.14, 1.19, .55, .096, .55, 0xffecd1, 0, 0, 'drum');
    add(jug, .64, 1.47, .1, .11, .13, 0xffecd1);
  }
  for (const side of sides) {
    s.wall(side * 17.5, 0, -side * pi / 2);
    add(0, .09, .27, 15.65, .18, .14, 0x442b2a);
    add(0, 2.48, .34, 15.66, .1, .15, brass);
    // Timber mullions and different panes of late-afternoon glass.
    for (let i = -4; i <= 4; i++) {
      const x = i * 3.02;
      add(x, 5.73, .09, 2.92, 2.76, .14, 0x59372b);
      add(x, 5.74, .23, .062, 2.65, .068, 0x4d3028);
      for (const a of sides) add(x + 1.36*a,5.73,.21,.13,2.68,.09,0x59372b);
      add(x, 5.72, .249, 2.76, .08, .067, 0x5a362b);
      add(x, 4.37, .16, 3.01, .16, .36, oak);
      for (const h of [5.23, 5.47, 6.62]) add(x, h, .21, 2.75, .032, .045, 0x986244);
      glow(x, 5, .6, 4.7, amber, .22);
    }
    // Leave the central support clear for the camera and painted net.
    const baseline = fanBank(s.group,'x',side*13.64);
    for (const k of sides) {
      const p = s.point(5.42*k,0,3.86);
      addFan(baseline,'press',side>0 ? (k>0?7:9) : (k>0?1:5),p.x,p.y,p.z,-side*pi/2,
        1.09,.94,k>0,0xffebdf);
      s.shadow(5.42*k,0,3.86,1.39,.78);
    }
    // Stitched vinyl pads around the basket.
    for (let j=-3; j<=3; ++j) {
      const u = j*.86;
      add(u,1.24,.39,.847,2.19,.18,wine);
      add(u,2.31,.493,.83,.024,.014,0xcc8b67);
      add(u-.402,1.24,.494,.018,2.07,.012,0x351f2c);
    }
    for (const a of sides) {
      const x = a * 9;
      add(x, -.009, 1.01, 2.38, .022, 1.23, 0x502332);
      add(x, .005, 1.5, 2.17, .01, .054, brass);
      for (const b of sides) {
        add(x + b * 1.21, 1.46, .35, .13, 2.92, .16, oak);
        add(x + b * .56, 1.91, .42, .47, .68, .033, 0xffbd79, .53);
        add(x + b * .56, 1.91, .45, .035, .72, .043, oak);
      }
      add(x, 2.88, .35, 2.58, .13, .16, oak);
      add(x, 1.42, .38, .025, 2.81, .08, 0x321f23);
      glow(x, 3.03, .52, 1.5, amber, .64);
      for (const u of [3.35, 7.69, 10.42, 13.7]) {
        add(a * u, 4.08, .3, .39, 8.16, .32, oak);
        add(a * u, 3.36, .51, .34, .84, .21, 0x503534);
        add(a * u, 3.36, .66, .225, .6, .14, 0xffdc94, 2.6);
        for (const y of [3.1, 3.59]) add(a * u, y, .74, .27, .035, .04, brass);
        glow(a * u, 3.4, .81, 2.76, amber, .74);
      }
      // Rolling ball carts parked against the pads.
      const cx = a * 5.62;
      if (a > 0) { trophyCase(s, cx); continue; }
      s.shadow(cx,-.02,1.06,2.4,.93);
      for (const b of sides) {
        add(cx + b * .72, .64, 1.06, .053, 1.08, .51, 0x697282);
        add(cx + b * .68, .1, 1.18, .2, .2, .09, iron, 0, 0, 'drum', pi / 2);
      }
      for (const y of [.25, .58, .91]) {
        add(cx, y, 1.06, 1.48, .06, .41, iron);
        add(cx, y + .07, 1.28, 1.45, .034, .033, 0xa4abb6);
        for (let j = -2; j <= 2; j++) {
          const u = cx + j * .26;
          add(u, y + .16, 1.06, .261, .261, .261, 0xd86c2d, .1, 0, 'round');
          add(u, y + .16, 1.177, .018, .235, .012, 0x603424, 0, j * 1.4 + y);
        }
      }
    }
  }
  s.wall(0, -9.51);
  const table = fanBank(s.group,'z',-9.83);
  s.shadow(0,-.02,.02,6,1.36);
  for (const side of sides) {
    addFan(table,'press',side===1?6:3,side*.52,.42,-9.97,0,1.14,.85,side>0,0xffecd6);
    s.shadow(side*7,-.02,-.17,5,1.14);
    for(let i=0;i<3;++i) {
      const x = side*(6.18 + .68*i);
      addFan(table,'bleachers',i*3+(side>0?1:2),x,0,-9.39,0,1.34,.87,i===1,0xffe7cf);
    }
    add(.45*side,1.101,.11,.55,.019,.32,0xfff3e0);
    add(.45*side,1.118,.162,.33,.017,.025,wine);
  }
  add(0, -.009, -2.74, 1.88, .022, 4.81, wine);
  for (const side of sides) add(side * .82, .005, -2.74, .042, .01, 4.66, brass);
  add(0, .53, 0, 4.4, .95, .52, wine);
  add(0, 1.04, 0, 4.5, .105, .72, oak);
  for (const y of [.16, .9]) add(0, y, .275, 4.38, .06, .035, brass);
  if (!club) for (let i = -4; i <= 4; i++) add(i * .43, .54, .28, .14, .42, .055, amber, .17, -.42);
  for (const side of sides) {
    add(side * 1.25, 1.23, 0, .52, .31, .05, iron, 0, 0, 'box', -.18);
    add(side * 4.34, .22, 0, .64, .44, .39, 0xc53e2d);
    add(side * 4.34, .46, 0, .66, .08, .42, 0xffefd3);
    for (let i = 0; i < 4; i++) add(side * (4.14 + i * .12), .62, 0, .085, .24, .085, amber, 0, 0, 'drum');
  }
}

// A small live sound desk sits in front of the loading bay. The VU bars
// scale from their feet, sharing the chaser clock with the light strips.
function soundDesk(s: Stage, near: boolean) {
  const { add, shadow, glow } = s;
  const x = near ? .35 : -.35;
  const stage = fanBank(s.group,'z',near?12.13:-11.28);
  const dark = 0x15162f, steel = 0x56617c;
  shadow(0,.013,-.71,6.16,1.85);
  add(0,.12,-1.3,5.6,.21,2.31,0x212640);
  add(0,.76,-.78,4.52,1.1,.71,dark);
  add(0,1.31,-.78,4.63,.079,.76,steel);
  add(0,.76,-.41,4.33,.8,.038,0x090d16);
  for (let j=0; j<40; ++j) {
    const u = (j-19.5)*.103;
    const tint = new Color(0xd344fe).lerp(new Color(ice),j/39);
    add(u,.75,-.376,.074,.66,.02,tint.getHex(),1.47,0,'box',0,.2+Math.abs(u)*4.41);
  }
  const p = s.point(x,.23,-1.4);
  addFan(stage,'block-crowd',near?7:9,p.x,p.y,p.z,near?pi:0,1.91,.93,near,0xccaaff);
  for (const k of sides) {
    const neon = k>0 ? ice : 0xe460e2;
    add(k*1.12,1.38,-.78,.88,.08,.59,dark);
    add(k*1.12,1.44,-.78,.47,.04,.47,steel,.09,0,'drum');
    add(k*1.12,1.47,-.78,.4,.026,.4,dark,.3,0,'drum');
    add(k*1.12,1.49,-.78,.119,.025,.119,neon,1.4,0,'drum');
    add(k*2.38,.85,-1.58,.6,1.26,.63,dark);
    for (const y of [.58,1.12]) {
      add(k*2.38,y,-1.24,.48,.062,.48,steel,.1,0,'drum',pi/2);
      add(k*2.38,y,-1.19,.38,.056,.38,dark,.1,0,'drum',pi/2);
      add(k*2.38,y,-1.15,.15,.055,.15,neon,.35,0,'drum',pi/2);
    }
    add(k*2.19,.75,-.39,.042,.91,.05,neon,1.63);
    glow(k*2.19,.75,-.33,1.43,neon,.34);
  }
}

function underground(s: Stage) {
  const { add, glow, line } = s;
  const pink = 0xf666cc, steel = 0x62748a, dark = 0x182034;
  banners(s, false);
  stands(s, false);
  for (const side of sides) {
    s.wall(side * 18.39, 0, -side * pi / 2);
    const bank = fanBank(s.group,'x',side*15.19);
    for (const y of [5.99, 6.35, 6.75]) {
      add(0, y, .93, .27, 29, .27, y === 6.35 ? 0xbb683e : steel, .025, pi / 2, 'drum');
      for (let i = -4; i <= 4; i++) add(i * 3, y, .93, .34, .15, .34, iron, 0, pi / 2, 'drum');
    }
    for (const a of sides) {
      const c = a * 4.5;
      const neon = a === side ? pink : ice;
      // Steel crowd rails align with the turbine bays.
      const railX = a*5.4;
      s.shadow(railX,-.01,3.15,7.8,1.6);
      add(railX,.07,3.15,5.81,.15,1.4,0x25223c);
      for (let i=0; i<7; ++i) {
        const x = a*(3.08+.76*i) + (s.random()-.5)*.12;
        const z = 3.19 + (s.random()-.5)*.31;
        const p = s.point(x,.145,z);
        const n = (i*7 + (side>0?2:5) + (a>0?2:0))%10;
        const height = (i%2 ? 1.9 : 1.68)+s.random()*.15;
        addFan(bank,i%2?'rally':'block-crowd',n,p.x,p.y,p.z,-side*pi/2,height,.86,s.random()>.5,
          a===side?0xffc8f4:0xb8e6ff);
        s.shadow(x,.145,z,.9,.48);
      }
      for (const i of [-2,-1,0,1,2]) {
        add(railX+i*1.38,.54,3.86,.077,1.05,.074,steel);
        add(railX+i*1.38,.09,3.86,.24,.18,.21,dark);
      }
      add(railX,1.07,3.86,5.64,.067,.087,iron);
      add(railX,.31,3.86,5.64,.09,.07,steel);
      add(railX,.32,3.91,5.5,.037,.04,neon,1.45);
      for (const h of [2.26,5.9]) {
        add(c,h,.81,3.88,.135,.23,steel);
        for (const k of sides) {
          add(c+k*1.81,4.08,.81,.135,3.63,.23,steel);
          add(c+k*1.81,h,.98,.1,.08,.14,neon,1.4);
        }
      }
      // Ventilation housings. Each blade rotates about the recessed hub.
      add(c, 4.08, .55, 3.62, 3.59, .36, dark);
      const disc = (r: number, z: number, color: number, power = 0) =>
        add(c, 4.08, z, r, .09, r, color, power, 0, 'drum', pi / 2);
      disc(3.47, .76, steel);
      disc(3.26, .83, neon, 1.25);
      disc(3.15, .9, 0x14213a);
      disc(2.91, .96, neon, .32);
      for (let k = 0; k < 10; k++) add(c, 4.08, 1.13, 1, 1, 1, iron, 0, k * pi / 5, 'blade');
      disc(.65, 1.31, steel);
      disc(.44, 1.38, dark);
      for (let i = -5; i <= 5; i++) {
        const p = i * .283, len = 2 * Math.sqrt(2.53 - p * p);
        add(c + p, 4.08, 1.46, .025, len, .035, iron);
        add(c, 4.08 + p, 1.46, len, .03, .035, iron);
      }
      glow(c, 4.08, 1.54, 5.8, neon, .37);
      for (const x of [1.51, 7.18, 10.8, 13.45]) {
        add(x * a, 3.26, .56, .32, 6.52, .42, iron);
        add(x * a, 4.08, .8, .073, 2.78, .06, neon, 2.7);
        glow(x * a, 4, .89, 2.85, neon, .58);
        for (let j = 0; j < 3; j++) add(x * a, 1.33 + j * .275, .8, .347, .123, .04, brass, .25, .48);
      }
      for (const y of [.19, 2.13]) add(a * 6.86, y, .64, 13.56, .09, .1, steel);
      for (let j = 0; j < 44; j++) {
        const x = (j + .65) * .299;
        add(x * a, .45, .7, .219, .064, .05, neon, 1.32, 0, 'box', 0, -x);
        add(x * a, 1.84, .7, .219, .035, .05, neon, 1.16, 0, 'box', 0, -x);
      }
      for (let i = 0; i < 3; i++) {
        const x = (i + 1) * 3.33 * a;
        line(x - .46, .66, x, 1.47, .68, .07, steel);
        line(x, 1.47, x + .46, .66, .68, .07, steel);
      }
      for (const x of [2.08, 8.41, 9.47]) {
        add(x * a, 1.06, 1.15, .97, 2.12, .86, dark);
        for (const h of [.58, 1.53]) {
          add(x * a, h, 1.59, .79, .07, .79, steel, 0, 0, 'drum', pi / 2);
          add(x * a, h, 1.65, .706, .08, .706, 0x131527, 0, 0, 'drum', pi / 2);
          add(x * a, h, 1.69, .31, .12, .31, iron, 0, 0, 'drum', pi / 2);
        }
        add(x * a, 2, 1.6, .52, .028, .034, neon, 1.7);
      }
      glow(a * 8.96, 2.43, 1.75, 4.3, neon, .42);
    }
  }
  for (const z of sides) {
    s.wall(0, z > 0 ? 11.02 : -10.17, z > 0 ? pi : 0);
    soundDesk(s,z>0);
    // Recessed loading door opposite the exported shutter.
    if (z > 0) {
      add(0, 2.57, -4.09, 7.46, 5.18, .26, dark);
      for (let j = 0; j < 19; j++) add(0, .14 + j * .26, -3.89, 6.56, .235, .16, 0x40516b);
      add(0, 5.02, -3.72, 7.36, .32, .54, iron);
      add(0, 4.85, -3.43, 4.34, .072, .095, ice, 1.15);
    }
    for (let j = -2; j <= 2; j++) {
      add(j * 1.19, .002, -2.17, 1.16, .024, 2.97, 0x455269);
      for (const a of sides) add(j * 1.19 + a * .41, .023, -.81, .11, .02, .064, steel);
    }
    add(0, .002, -.43, 5.96, .024, .42, dark);
    for (let j = -18; j <= 18; j++) add(j * .16, .025, -.43, .071, .024, .39, steel);
    for (const a of sides) {
      const neon = a < 0 ? pink : ice;
      // Guard the shutter guides with banded bollards on bolted feet.
      for (const u of [-.54, -2.61]) {
        add(a * 3.41, .053, u, .48, .126, .47, iron);
        add(a * 3.41, .58, u, .26, 1.08, .26, 0x344153);
        for (const y of [.73, .94]) add(a * 3.41, y, u, .272, .096, .272, brass, .23);
        add(a * 3.41, 1.13, u, .29, .069, .29, steel);
      }
      add(a * 3.41, .53, -1.58, .11, .12, 2.07, steel);
      // Return rails, power cabinets and pipe collars at the outer bays.
      for (const x of [3.54, 15.34]) {
        add(a * x, .28, -3.32, .69, .56, .63, dark);
        add(a * x, .57, -3.32, .68, .1, .62, steel);
      }
      if (z > 0) {
        for (const x of [4.38, 14.42]) {
          for (const end of [0, 1]) add(a * x, 1 + end * 1.55, -.82 - end * 2.45, .07, 1.19, .07, iron);
          add(a * x, 2.36, -2.045, .084, .084, 2.91, steel, 0, 0, 'box', .564);
        }
        for (const y of [2.83, 3.28]) add(a * 9.47, y, -4.22, .27, 12.46, .27, steel, 0, pi / 2, 'drum');
        for (const x of [4, 7.6, 11.2, 15.34]) {
          add(a * x, 1.8, -4.43, .22, 3.64, .2, iron);
          for (const y of [2.83, 3.28]) add(a * x, y, -4.22, .34, .15, .34, iron, 0, pi / 2, 'drum');
        }
      }
      const cabinet = a * 16.08;
      add(cabinet, .58, -3.25, 1.04, 1.18, .72, iron);
      add(cabinet, .61, -2.87, .92, 1.02, .056, 0x55617a);
      for (let k = 0; k < 4; k++) add(cabinet, .29 + k * .102, -2.82, .64, .043, .07, dark);
      add(cabinet, .93, -2.82, .17, .065, .07, neon, 1.3);
      add(a * 9.37, .24, 0, 10.11, .48, .44, dark);
      for (let j = 0; j < 34; j++) {
        add(a * (4.55 + .29 * j), .252, .25, .145, .25, .04, neon, 1.64, -.4, 'box', 0, -j * .32 - .1);
      }
      for (const x of [5, 8, 11, 14]) glow(x * a, .45, .36, 2.45, neon, .4);
      for (const x of [3.54, 15.34]) {
        add(x * a, 2.6, -3.32, .34, 5.2, .32, iron);
        add(x * a, 2.86, -3.13, .145, 4, .04, neon, 2.16);
        glow(x * a, 2.48, -3, 3.8, neon, .45);
      }
    }
  }
}

function winterSky() {
  const sky = new Mesh(new BoxGeometry(), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float h = d.y;
        float az = dot(d.xz, vec2(.72, .67));
        // The low trailing lens sees the horizon between -6 and -1 degrees.
        float peak = -.05 + .019*sin(az*16.) + .014*cos(d.x*39.) + .006*sin(d.z*123.);
        vec3 clouds = mix(vec3(.89,.75,.65), vec3(.45,.55,.69), smoothstep(-.06, .055, h));
        vec3 ridge = mix(vec3(.45,.53,.63), vec3(.73,.77,.81), smoothstep(peak-.03,peak,h));
        vec3 sky = mix(ridge, clouds, smoothstep(peak-.003, peak, h));
        float forest = -.104 + .012*sin(az*28.) + .009*cos(d.z*83.) + .006*cos(d.x*375.);
        gl_FragColor = vec4(mix(vec3(.31,.39,.49), sky, smoothstep(forest-.005, forest, h)), 1.);
      }`,
  }));
  sky.name = 'CityWinterSky';
  sky.frustumCulled = false;
  sky.renderOrder = 5;
  return sky;
}

function snowbank(s: Stage) {
  const { add, random } = s;
  s.wall(0, 0);
  // Bridge the two end ridges. Leave a level, trodden shelf behind the sacks.
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const shade = new Color();
  const stride = 49, shelf = [12.43, 12.82, 13.12, 14.48];
  for (let j = 0; j <= 26; j++) {
    for (let i = 0; i < stride; i++) {
      const x = (i - 24) * .85;
      const z = shelf[j] ?? 14.48 + (j - 3) * .89 + random() * .31;
      const roll = .5 + .5 * Math.sin(z * .86 + .68 * Math.sin(x * .63) + .23 * Math.cos(x * 1.7));
      let y = .24 + roll * (.57 + j * .029 + .21 * Math.cos(x * .73)) + random() * .23;
      if (j === 0 || j === 26 || i === 0 || i === stride - 1) y = -.16;
      else if (j === 1) y = .12 + random() * .24;
      else if (j < shelf.length) y = .09;
      positions.push(x, y, z);
      shade.setHex(j <= 1 ? 0x8998af : j < shelf.length ? 0xb3c4d6 : 0xcedeea)
        .multiplyScalar(j < shelf.length ? .94 + random() * .09 : .68 + roll * .23 + random() * .11)
        .toArray(colors, colors.length);
      const k = positions.length / 3 - 1;
      if (i && j) indices.push(k - stride - 1, k - 1, k, k - stride - 1, k, k - stride);
    }
  }
  const bank = new BufferGeometry();
  bank.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bank.setAttribute('color', new Float32BufferAttribute(colors, 3));
  bank.setIndex(indices);
  bank.computeVertexNormals();
  const mesh = new Mesh(bank, new MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x374253 }));
  mesh.name = 'Snowbank';
  s.group.add(mesh);

  for (let i = 0; i < 44; i++) {
    const x = -13.2 + i * .61;
    const z = 13.75 + .23 * Math.sin(x * .72) + (i % 2 ? .13 : -.13);
    add(x, .092, z, .38, .048, .2, 0x8295ad, 0, 0, 'round');
  }
  // Windblown snow collects at the foot of the revetment, off the duckboards' centre.
  for (let i = 0; i < 47; i++) {
    const x = random() * 30 - 15;
    add(x, -1.1, 12.14, .58 + random() * 1.7, .23 + random() * .37, .46 + random(), 0xa5b8cc, .14, 0, 'round');
  }
}

// A pair of warming huts shelters the stands on the open trench side.
// The overhang stops behind the Broadcast cutaway plane.
function warmingHut(s: Stage, x: number) {
  const { add, glow, line } = s;
  const frost = 0xe2efff, timber = 0x493633, slate = 0x334359;
  s.wall(x,13.45,pi);
  add(0,1.42,0,6.05,2.66,1.31,timber);
  for (let j=0;j<12;++j) {
    add(0,.3 + j*.175,.657,6.26,.165,.155,j%2 ? 0x915946 : 0x885141);
  }
  for (const side of sides) {
    const u = side*1.59;
    add(u,1.64,.764,2.49,1.42,.12,timber);
    for (let j=-1;j<=1;++j) {
      for (const b of sides) {
        add(u+.735*j,1.63+b*.292,.832,.694,.53,.028,b<0?0xffba66:0xffe1ac,.77+s.random()*.42);
      }
    }
    add(u,.976,.946,2.56,.089,.452,frost);
    add(side*2.96,1.43,1.24,.2,2.76,.19,timber);
    line(2.09*side,2.69,2.96*side,2,1.24,.15,timber);
    glow(u,1.38,1.03,3.13,amber,.35);
    add(0,3,.73*side,6.84,.21,1.94,slate,0,0,'box',side*.3);
    add(0,3.16,.73*side,6.97,.19,1.97,frost,0,0,'box',side*.3);
  }
  add(0,2.698,1.65,6.93,.16,.13,timber);
  for (let j=0;j<38;++j) {
    const h = .054+s.random()**2*.267;
    add(-3.26 + j*.174,2.698-h/2,1.74,.037+s.random()*.042,h,.057,0xc6dfea,.11,0,'round');
  }
  add(-2.3,3.61,-.21,.32,1.41,.32,slate);
  add(-2.3,4.35,-.21,.47,.09,.47,timber);
  add(-2.3,4.41,-.21,.48,.075,.48,frost);
}

function winterRail(s: Stage, side: number) {
  const { random } = s;
  const near = side>0, yaw = near ? pi : 0;
  // Set the near rail back from the sideline. From the high Broadcast
  // lens its lamp caps project over the apron, clear of live play.
  const z = near ? 10.81 : -9.02;
  const pine = 0x725349, boot = 0x303447, powder = 0xd4e4eb;
  s.wall(0,z,yaw);
  const bank = fanBank(s.group,'z',z);
  const width = near ? 3.42 : 1.03;
  const base = near ? .443 : -.07;
  const depth = near ? 1.31 : .09;
  s.add(0,-depth*.5,base,25.15,depth,width,pine);
  for(let j=-45;j<=45;++j) {
    s.add(j*.276,.045,base,.268,.09,width,random()<.5?0x946e56:0x8b6653);
  }
  // Hide the elevated barrier, lamps, shadows and people together.
  // Retain the underlying planks on the court apron in either view.
  const rail = near ? new Stage(s.clock) : s;
  rail.wall(0,z,yaw);
  const { add, glow, shadow } = rail;
  const front = near ? .32 : .29;
  for (let j=-5;j<=5;++j) {
    const x = 2.4*j;
    add(x,.61,front,.126,1.07,.12,pine);
    add(x,.143,front,.235,.15,.201,boot);
    add(x,1.17,front,.155,.085,.147,boot);
    if (!(j % 2)) {
      add(x,1.33,front,.182,.256,.18,0xffc37d,2.26,0,'drum');
      add(x,1.492,front,.256,.067,.25,boot,0,0,'drum');
      add(x,1.542,front,.254,.044,.252,powder,.13,0,'drum');
      glow(x,1.33,front+.13,1.98,amber,.8);
    }
  }
  add(0,1.012,front,24.12,.09,.09,pine);
  add(0,.53,front,24.12,.052,.052,boot);
  // Keep the irregular snow lip on the rail clear of the warm bulbs.
  for (let i=-47;i<=47;++i) {
    const x=i*.251;
    if (random() < .16) continue;
    add(x,1.078,front,.43,.067+.044*random(),.124,powder,.09,0,'round');
  }
  for (let i=0; i<30; i++){
    const x = (i-14.5)*.79 + (random()-.5)*.11;
    if (Math.abs(x)<.56 || (i%7===4 && random()<.79)) continue;
    const v = (random()-.5) * (near ? .22 : .09);
    const p=s.point(x,.092,v);
    addFan(bank,'winter',(i*7+(near?5:0)+Math.floor(i/10))%10,
      p.x,p.y,p.z,yaw,1.64+random()*.26,.74+random()*.23,random()<.5,0xedf6ff);
    shadow(x,.09,v,1,.54);
  }
  if (near) {
    rail.finish(false,false);
    bank.add(rail.group);
  }
}

function trenchLine(s: Stage, panorama?: Texture) {
  const { add, line, glow, random } = s;
  const timber = 0x604e43, roof = 0x485664, frost = 0xcddeec;
  if (panorama) forestPanorama(s.group,panorama);
  else s.group.add(winterSky());
  snowFirs(s.group);
  for (const k of sides) {
    warmingHut(s,k*7.2);
    winterRail(s,k);
  }
  for (let wall = 0; wall < 4; wall++) {
    s.wall(0, 0, wall * pi / 2, -2.15);
    const end = wall % 2 !== 0;
    const x = wall < 2 ? -8.6 : 8.6;
    const z = end ? -25 : -28;
    for (const a of sides) {
      for (const b of sides) {
        add(x + a * 1.48, 2, z + b * 1.48, .28, 7.4, .28, timber);
        add(x + a * 1.6, 6.75, z + b * 1.63, .18, 2.76, .18, timber);
        line(x - 1.48 * a, .6, x + 1.48 * a, 5.38, z + b * 1.48, .18, timber);
      }
      add(x + a * 1.62, 6.85, z, .15, 2.38, 3.26, roof);
      add(x + a * 1.71, 7.2, z, .06, .71, 2.7, amber, .84);
      for (let j = 0; j < 5; j++) add(x + a * 1.75, 7.2, z - 1.35 + j * .675, .08, .79, .074, timber);
    }
    add(x, 5.52, z, 4.58, .36, 4.24, timber);
    for (let i = 0; i < 6; i++) add(x, 5.8 + i * .16, z + 1.59, 3.31, .152, .19, i % 2 ? timber : 0x715e4e);
    add(x, 7.15, z + 1.57, 3.26, .84, .16, amber, .94);
    for (let j = -3; j <= 3; j++) {
      add(x + .534 * j, 7.17, z + 1.68, .072, .95, .09, iron);
      add(x + .685 * j, 6.19, z + 2, .064, 1.03, .07, timber);
    }
    add(x, 6.68, z + 2, 4.35, .094, .094, timber);
    add(x, 7.86, z, 4.47, .44, 4.4, roof);
    add(x, 8.12, z, 4.56, .13, 4.47, frost);
    for (let i=-7;i<=7;++i) {
      const h = .2+random()*.32;
      add(x + i*.277,7.98-h*.5,z + 2.19,.074,h,.065,frost,.18,0,'round');
    }
    add(x + 1.53, 9.45, z, .071, 3.15, .071, iron);
    add(x + 1.53, 11.08, z, .13, .19, .13, 0xff4e30, 3);
    glow(x + 1.53, 11.09, z + .09, 1.9, 0xff5726);
    glow(x, 7.26, z + 1.93, 5, amber, .56);

    s.wall(0, 0, wall * pi / 2);
    const d = end ? -18.32 : -14.06;
    const span = end ? 9.45 : 14.7;
    for (const a of sides) {
      add(a * span, 2.17, d, .235, 7.02, .235, timber);
      add(a * span, 5.21, d, 1.7, .15, .15, timber);
      for (const b of sides) add(a * span + .61 * b, 5.41, d, .125, .32, .125, 0x8d9d9f, .1, 0, 'drum');
      add(a * span, 4.42, d + .24, .75, .58, .48, iron);
      for (let j = -1; j <= 1; j++) add(a * span + .214 * j, 4.42, d + .5, .17, .4, .09, 0xffe1a9, 3);
      glow(a * span, 4.43, d + .68, 5.5, amber, 1.1);
      if (end) {
        // Low timber supply boxes with iron bands and powder on the lids.
        for (let j = 0; j < 5; j++) {
          const u = a * (4.7 + j * .99);
          const h = .58 + random() * .32;
          const p = -16.21 + random() * .48;
          add(u, h * .5 - .32, p, .96, h + .65, .84, j % 2 ? 0x71624f : 0x63614a);
          add(u, h + .03, p, .99, .083, .88, frost);
          for (const y of [.13, h - .09]) add(u, y, p + .43, .94, .09, .048, 0x8d8068);
          add(u, h * .53, p + .43, .23, .096, .03, 0xbab295);
          for (const b of sides) add(u + b * .32, h * .5, p + .427, .058, h, .04, iron);
        }
      }
    }
    if (end) {
      // A sheltered end walkway covers the trench behind the goal.
      add(0,-.271,-15.74,18.61,.5,2.84,0x62514a);
      for (let i=-39;i<=39;++i) {
        add(i*.235,-.014,-15.74,.229,.059,2.84,random()>.47 ? 0x685548 : 0x705d4e);
      }
      for (const a of sides) {
        s.shadow(a*6.65,.016,-15.69,6.67,1.52);
        add(a*3.4,.61,-15.74,.25,1.2,.25,timber);
        add(a*3.4,1.34,-15.74,.22,.31,.228,amber,2.8,0,'drum');
        add(a*3.4,1.536,-15.74,.32,.09,.32,iron);
        add(a*3.4,1.605,-15.74,.312,.052,.312,frost);
        glow(a*3.4,1.34,-15.57,2.24,amber,.89);
      }
    }
    for (const wire of sides) {
      const height = (u: number) => 5.5 - (1 - u * u) * (wire > 0 ? 1.38 : .87);
      for (let j = -12; j < 12; j++) {
        const a = j / 12, b = (j + 1) / 12;
        line(a * span + wire * .61, height(a), b * span + wire * .61, height(b), d, .033, iron);
      }
    }
    for (const u of [-.78, -.43, .43, .78]) {
      const y = 5.5 - (1 - u * u) * 1.38;
      const p = u * span + .61;
      add(p, y - .15, d, .042, .34, .042, iron);
      add(p, y - .41, d, .245, .32, .245, amber, 3.8, 0, 'drum');
      for (const h of [.25, .58]) add(p, y - h, d, .32, .072, .32, iron, 0, 0, 'drum');
      glow(p, y - .41, d + .18, 2.83, amber, .94);
    }
  }

  s.wall(0, -9.5);
  for (const x of [-11.4, -6.72, -2.3, 2, 6.3, 11.9]) {
    add(x, .52, 0, .097, 1.95, .097, timber);
    add(x, 1.57, 0, .176, .28, .176, amber, 3.57, 0, 'drum');
    add(x, 1.73, 0, .28, .08, .28, roof);
    glow(x, 1.58, .16, 2.36, amber, 1.11);
  }
  snowbank(s);
}

// The imported shells and floor are authored directly in stage coordinates.
// Bake the visual spill into their existing passes instead of adding lights.
function spill(material: MeshStandardMaterial, source: string) {
  material.customProgramCacheKey = () => source;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stageP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nstageP = position;');
    shader.fragmentShader = 'varying vec3 stageP;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', source + '\n#include <opaque_fragment>');
  };
}

function finishSurfaces(root: Object3D, id: string) {
  const gym = id === 'retrogym', snow = id === 'trenchline';
  const seen = new Set<MeshStandardMaterial>();
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const m = node.material;
    if (snow && m.name === 'Char') {
      // The inked treeline replaces the exported bare sticks.
      node.visible = false;
      return;
    }
    if (snow && m.name === 'Timber') {
      // The old post tops sit under the new walkways.
      const p = node.geometry.getAttribute('position');
      for (let i=0;i<p.count;++i) {
        const x = Math.abs(p.getX(i)), z = p.getZ(i);
        if ((z>9.1 && z<9.42 && x<12.56) || (x>14.3 && x<17.15 && Math.abs(z)<9.2))
          p.setY(i,Math.min(p.getY(i),.001));
      }
      p.needsUpdate = true;
    }
    if (snow && m.name === 'Mud') {
      // Leave just a snow shelf beyond the revetment. The distant rock
      // faces would otherwise cut into the bottom of the painted pines.
      const p = node.geometry.getAttribute('position');
      for (let i=0;i<p.count;++i) if (p.getY(i)>0) p.setY(i,p.getY(i)*.24);
      p.needsUpdate = true;
      node.geometry.computeVertexNormals();
      node.geometry.computeBoundingBox();
      node.geometry.computeBoundingSphere();
    }
    if (seen.has(m)) return;
    seen.add(m);
    if (m.name === 'SA_Maple' || m.name === 'SA_Cast' || m.name === 'Paint_Coral') {
      dressPlayingSurface(m,id);
    } else if (gym && ['Wine','Cedar','Plaster','Wood'].includes(m.name)) {
      spill(m, `
        vec3 p = abs(stageP);
        float lamp = min(min(abs(p.z-3.35),abs(p.z-7.69)),min(abs(p.z-10.42),abs(p.z-13.7)));
        vec3 delta = vec3(p.x-17.,p.y-3.36,lamp);
        float glow = .37/(1.+2.7*dot(delta,delta));
        outgoingLight += vec3(1.,.52,.19)*glow + diffuseColor.rgb*.16;
        outgoingLight *= .73+.27*smoothstep(0.,.52,p.y);
        if (p.y < .02) {
          float rib = abs(mod(stageP.z+1.51,3.02)-1.51);
          float glowBand = exp(-1.73 * pow(abs(p.x-15.5), 2.));
          outgoingLight += vec3(.127,.057,.025) * (1.-smoothstep(.4,1.54,rib))*glowBand;
        }
        ${m.name === 'Cedar' ? `
          if (stageP.y < 0.) {
            float board = floor(stageP.z*5.);
            vec2 uv = vec2(stageP.x*.42 + board*.39, stageP.z*5.);
            float tone = fract(sin(dot(floor(uv),vec2(8.4,31.7)))*143.6);
            vec2 seam = abs(fract(uv)-.5);
            outgoingLight *= .86 + .19*tone - .09*smoothstep(.445,.5,seam.y);
            outgoingLight *= 1.-.32*smoothstep(15.5,17.2,p.x);
          }
        ` : ''}
      `);
    } else if (!gym && !snow) {
      if (m.name === 'Wall' || m.name === 'Ash' || m.name === 'Slab') {
        m.color.setHex(m.name === 'Ash' ? 0x45455c : 0x383e59);
        m.emissive.setHex(0x111529);
      }
      if (m.name === 'Rubber') m.color.setHex(0x38384a);
      if (['Wall', 'Ash', 'Slab', 'Rubber', 'Wood', 'Shutter'].includes(m.name)) {
        spill(m, `
          vec3 p = abs(stageP);
          float end = smoothstep(10.,18.,p.x);
          float side = smoothstep(6.7,12.,p.z);
          float glow = max(end,side);
          float strip = max(.0,cos((p.z+p.x)*2.094));
          vec3 tint = mix(vec3(.025,.44,.73),vec3(.57,.053,.46),smoothstep(-2.,2.,stageP.z + (p.x-15.)*.45));
          outgoingLight += tint * glow * (.055 + .115*strip*strip) + vec3(.007,.01,.021);
          ${m.name === 'Slab' ? `
            vec2 tile = stageP.xz / vec2(2.1,1.6);
            vec2 edge = abs(fract(tile)-.5);
            float seam = max(edge.x,edge.y);
            float variation = fract(dot(floor(tile),vec2(.57,.31)));
            outgoingLight *= .89 + variation*.14 - .32*smoothstep(.483,.499,seam);
            outgoingLight *= 1.-.35*smoothstep(15.6,17.9,p.x);
          ` : ''}
        `);
      }
    } else if (snow && (['Mud','Frost','Timber','Board','Camo','Olive','Tarp','Sack','Hessian','Zinc'].includes(m.name)
      || (m.name === 'SA_Steel' && !node.geometry.hasAttribute('uv')))) {
      // Only the corrugated shell and loose metal lack UVs. The goals use a
      // separate, UV-mapped steel material that retains the shared textures.
      if (m.name === 'SA_Steel') {
        m.map = m.normalMap = m.roughnessMap = m.metalnessMap = null;
        m.color.setHex(0x68737a);
        m.metalness = .12;
        m.roughness = .85;
      }
      spill(m, `
        vec2 p = abs(stageP.xz);
        float dist = length(max(p - vec2(14.,10.), 0.));
        float mist = smoothstep(1.,25.,dist);
        ${m.name === 'Mud' ? `
          float slope = abs(dot(normal,viewMatrix[1].xyz));
          outgoingLight = mix(vec3(.093,.142,.21),vec3(.389,.478,.684),
            smoothstep(.60,.98,slope)*smoothstep(-.10,.21,stageP.y));
        ` : ''}
        outgoingLight += vec3(.024,.034,.055);
        ${m.name === 'Board' ? `
          float grain = sin(stageP.x*93. + sin(stageP.z*4.));
          float wear = smoothstep(.4, 1.42, abs(p.y-10.76));
          outgoingLight *= .94 + .04*grain - .18*wear;
          outgoingLight += vec3(.036,.055,.082)*wear;
        ` : ''}
        ${['Frost', 'Timber', 'SA_Steel'].includes(m.name) ? `
          // Snow-dusted fragments on the lip should read as one quiet band.
          if (stageP.z > -9.23 && stageP.z < -8.2 && stageP.y < .09)
            outgoingLight = mix(outgoingLight, vec3(.165,.174,.19), .71);
        ` : ''}
        outgoingLight = mix(outgoingLight,vec3(.23,.31,.44),mist*.93);
        float lamp = min(min(abs(p.x-11.6),abs(p.x-6.52)),abs(p.x-2.15));
        vec3 delta = vec3(lamp, stageP.y-1.6, stageP.z+9.5);
        outgoingLight += vec3(.45,.19,.04)/(1.+3.*dot(delta,delta));
      `);
    }
  });
}

export function detailVenue(root: Object3D, id: string, club?: HomeClub, panorama?: Texture): void {
  if (clocks.has(root) || !['retrogym', 'underground', 'trenchline'].includes(id)) return;
  const clock = { value: 0 };
  const stage = new Stage(clock);
  stage.group.name = id + '_details';
  finishSurfaces(root, id);
  if (id === 'retrogym') retroGym(stage, club, panorama);
  else if (id === 'underground') underground(stage);
  else trenchLine(stage,panorama);
  stage.finish(id === 'trenchline');
  root.add(stage.group);
  clocks.set(root, clock);
}
