import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute,
  InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points, ShaderMaterial,
  TorusGeometry, Vector3,
} from 'three';

const ink = 0x222839, iron = 0x414958, zinc = 0x899299, pewter = 0x626f7e;
const copper = 0xba7050, enamel = 0x93705e, blue = 0x526c7c;
const halfPi = Math.PI / 2;
const motion = new WeakMap<Object3D, (tick: number) => void>();

// One propeller, facing local +Z. Give the blades a little pitch so that the
// edge catches the key as it turns behind the stationary safety cage.
function impeller() {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4;
    const c = Math.cos(a), s = Math.sin(a);
    const n = positions.length / 3;
    for (const [x, y, z] of [[.05, -.04, 0], [.36, -.04, .025], [.49, .08, .03],
      [.42, .25, -.025], [.24, .14, -.02], [.05, .055, -.01]]) {
      positions.push(c*x - s*y, s*x + c*y, z);
    }
    indices.push(n, n+1, n+4, n+1, n+2, n+4, n+2, n+3, n+4, n, n+4, n+5);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Small depth-tested wisps. Age, expansion and wind all run on the GPU.
function exhaust(outlets: Vector3[]) {
  const positions: number[] = [];
  for (const v of outlets) {
    for (let i = 0; i < 9; i++) positions.push(v.x, v.y, v.z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, height: { value: 1 } },
    vertexShader: `
      uniform float time, height;
      varying float opacity;
      void main() {
        float seed = float(gl_VertexID);
        float phase = dot(position.xz, vec2(.42, .71));
        float age = fract(time * .39 + phase + seed / 9.);
        vec3 p = position;
        p.y += 1.8 * age;
        p.xz += age * (vec2(.32, .95) * age +
          .25 * vec2(sin(time + seed * 2.4), cos(time * 1.4 + phase + seed)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp((.24 + .55 * age) * height * projectionMatrix[1][1] / gl_Position.w, 1., 128.);
        opacity = .18 * smoothstep(0., .15, age) * (1. - smoothstep(.2, 1., age));
      }`,
    fragmentShader: `
      varying float opacity;
      void main() {
        vec2 d = 2. * gl_PointCoord - 1.;
        float mist = max(0., 1. - dot(d, d));
        gl_FragColor = vec4(.86, .82, .84, opacity * mist * mist);
      }`,
  });
  const steam = new Points(geometry, material);
  steam.onBeforeRender = renderer => { material.uniforms.height.value = renderer.domElement.height; };
  return steam;
}

export function detailRooftop(root: Object3D): void {
  const units = root.getObjectByName('HVAC');
  if (!(units instanceof InstancedMesh) || !units.parent || motion.has(root)) return;

  // Keep the exported footprints and the Rooftop group's broadcast cutaway
  // behavior. Batch by primitive across the whole roof, including the tanks.
  const bank = units.parent;
  const base = new Matrix4();
  const local = new Matrix4();
  const boxes = new BoxGeometry();
  const drums = new CylinderGeometry(1, 1, 1, 16);
  const pipes = new CylinderGeometry(1, 1, 1, 6);
  const rings = new TorusGeometry(1, .057, 4, 20);
  const lamps = new BoxGeometry();
  const batches = new Map<BufferGeometry, { matrix: Matrix4, tint: number }[]>();
  const rotors: Matrix4[] = [];
  const outlets: Vector3[] = [];

  function place(shape: BufferGeometry, tint: number, x: number, y: number, z: number,
    w: number, h: number, d: number, tilt = 0, spin = 0) {
    local.makeRotationX(tilt);
    if (spin) local.multiply(new Matrix4().makeRotationZ(spin));
    local.scale(new Vector3(w, h, d)).setPosition(x, y, z);
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape)!.push({ matrix: base.clone().multiply(local), tint });
  }
  function box(tint: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    place(boxes, tint, x, y, z, w, h, d);
  }
  function pipe(tint: number, x: number, y: number, z: number, r: number, h: number, horizontal = false) {
    place(pipes, tint, x, y, z, r, h, r, 0, horizontal ? halfPi : 0);
  }
  function grille(x: number, width: number, rows: number) {
    box(ink, x, .24 + rows*.065, .815, width, rows*.13 + .06, .06);
    for (let i = 0; i < rows; i++) {
      place(boxes, pewter, x, .31 + i*.13, .88, width - .08, .053, .13, .37);
    }
  }
  function fan(x: number, y: number) {
    place(drums, iron, x, y, .84, .65, .12, .65, halfPi);
    place(drums, 0x121827, x, y, .91, .56, .04, .56, halfPi);
    rotors.push(base.clone().multiply(new Matrix4().makeTranslation(x, y, .975)));
    place(rings, zinc, x, y, 1.02, .577, .577, .58);
    place(rings, iron, x, y, 1.043, .35, .35, .35);
    for (let i = 0; i < 3; i++) {
      place(boxes, iron, x, y, 1.048, .032, 1.14, .033, 0, i * Math.PI/3);
    }
    place(drums, pewter, x, y, 1.024, .13, .105, .13, halfPi);
  }
  function flue(x: number, y: number, h: number, r: number) {
    place(drums, pewter, x, y + h/2, 0, r, h, r);
    for (const dy of [.08, h - .09]) place(drums, iron, x, y + dy, 0, r+.035, .09, r+.035);
    place(drums, zinc, x, y+h, 0, r+.046, .055, r+.046);
    place(drums, ink, x, y+h+.03, 0, r-.038, .02, r-.038);
    outlets.push(new Vector3(x, y+h+.075, 0).applyMatrix4(base));
  }

  for (let i = 0; i < units.count; i++) {
    units.getMatrixAt(i, base);
    const { x, z } = new Vector3().setFromMatrixPosition(base);
    // Stagger the two baselines. Keep the low ducts nearest the backboards.
    const end = Math.abs(x) > 15;
    const duct = end ? z === 3 : x === -13 || x === 9;
    const twin = end ? (x > 0 ? z < 0 : z > 5) : x === -9;
    const stack = !duct && !twin;
    const h = duct ? .94 : twin ? 1.68 : 1.85;
    const paint = duct ? enamel : twin ? blue : pewter;
    for (const foot of [-1.15, 1.15]) box(ink, foot, .04, 0, .24, .26, 1.7);
    box(iron, 0, .16, 0, 3, .12, 1.68);
    box(paint, 0, (h+.2)/2, 0, 2.94, h-.2, 1.6);
    box(iron, 0, h-.05, 0, 3.02, .075, 1.7);
    box(zinc, 0, h+.018, 0, 3.06, .063, 1.76);
    if (twin) {
      fan(-.72, .92);
      fan(.72, .92);
      box(iron, 0, .9, .85, .065, 1.38, .1);
      // Raised inspection lids are visible over the fence during a turnover.
      for (const cx of [-.72, .72]) {
        box(iron, cx, h+.07, 0, 1.27, .05, 1.38);
        box(pewter, cx, h+.11, 0, 1.19, .055, 1.3);
        box(iron, cx, h+.16, .41, .34, .06, .08);
      }
    } else if (stack) {
      fan(-.71, .96);
      grille(.55, .85, 10);
      flue(-.7, h, .64, .4);
      box(iron, 1.2, 1, .84, .32, 1.43, .11);
      box(paint, 1.2, 1, .91, .27, 1.35, .06);
      place(lamps, 0xffae62, 1.2, 1.48, .95, .175, .084, .03);
      for (const px of [.43, .8]) {
        pipe(copper, px, h+.18, 0, .075, .36);
        pipe(iron, px, h+.1, 0, .1, .08);
      }
      pipe(copper, .615, h+.34, 0, .08, .5, true);
    } else {
      grille(-.56, 1.56, 4);
      box(iron, .82, .55, .83, 1.04, .56, .09);
      box(enamel, .82, .55, .89, .96, .49, .06);
      box(ink, .54, .55, .94, .07, .21, .05);
      // Squat rain hood with an open shadow line under its folded lip.
      box(pewter, -.45, h+.17, 0, 1.57, .31, 1.08);
      box(ink, -.45, h+.42, 0, 1.49, .23, .99);
      box(iron, -.45, h+.56, 0, 1.85, .09, 1.34);
      box(zinc, -.45, h+.65, 0, 1.7, .1, 1.17);
    }
    // A pair of insulated lines drops out of each compressor into the deck.
    for (const pz of [-.31, .04]) {
      pipe(pz < 0 ? copper : pewter, 1.7, .26, pz, .076, .7);
      pipe(pz < 0 ? copper : pewter, 1.6, .58, pz, .076, .35, true);
      pipe(iron, 1.7, .02, pz, .122, .21);
    }
  }

  // Work platforms, access ladders and the risers under the wooden tanks.
  for (const side of [-1, 1]) {
    base.makeTranslation(17*side, 0, -11);
    for (const dx of [-.31, .31]) {
      pipe(pewter, dx, 3.98, 2.1, .045, 8.13);
      for (const y of [3.4, 5.35, 7.52]) box(iron, dx, y, 1.93, .08, .08, .42);
    }
    for (let i = 1; i <= 24; i++) pipe(zinc, 0, .32*i, 2.1, .029, .62, true);
    box(iron, 0, 3.37, 1.99, 1.64, .14, .46);
    const x = -.69*side;
    pipe(copper, x, 1.64, 1.14, .14, 3.46);
    for (const y of [.06, 1.14, 1.62, 3.23]) pipe(iron, x, y, 1.14, .21, .12);
    place(pipes, iron, x, 1.38, 1.41, .06, .62, .06, halfPi);
    place(rings, 0xcf6041, x, 1.38, 1.72, .29, .29, .29);
    for (let i = 0; i < 3; i++) place(boxes, copper, x, 1.38, 1.72, .038, .56, .04, 0, i*Math.PI/3);
    box(iron, 0, 3.19, 1.58, .86, .25, .4);
    place(lamps, 0xffc17e, 0, 3.12, 1.79, .67, .095, .045);
  }

  // Hide only the original HVAC primitives. Keep them attached for disposal
  // during arena swaps, along with their shared metal and rubber textures.
  for (const part of bank.children) if (part.name.startsWith('HVAC')) part.visible = false;
  const metal = new MeshLambertMaterial({ emissive: 0x101422 });
  const light = new MeshBasicMaterial({ toneMapped: false });
  const tint = new Color();
  for (const [shape, parts] of batches) {
    const mesh = new InstancedMesh(shape, shape === lamps ? light : metal, parts.length);
    parts.forEach(({ matrix, tint: hex }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setHex(hex));
    });
    bank.add(mesh);
  }
  const fans = new InstancedMesh(impeller(), new MeshLambertMaterial({ color: 0x8496a0 }), rotors.length);
  fans.instanceMatrix.setUsage(DynamicDrawUsage);
  const steam = exhaust(outlets);
  bank.add(fans, steam);
  bank.updateMatrixWorld(true);

  // Only instance data and one uniform change after the stage is frozen.
  const rotation = new Matrix4();
  const pose = new Matrix4();
  let previous = -1;
  motion.set(root, tick => {
    if (previous === tick) return;
    previous = tick;
    const time = tick / 15;
    steam.material.uniforms.time.value = time;
    for (let i = 0; i < rotors.length; i++) {
      rotation.makeRotationZ(i * 1.7 + time * (2.1 + .31*(i%4)));
      fans.setMatrixAt(i, pose.multiplyMatrices(rotors[i], rotation));
    }
    fans.instanceMatrix.needsUpdate = true;
  });
  animateRooftop(root, 0);
}

export function animateRooftop(root: Object3D, timeS: number): void {
  motion.get(root)?.(Math.floor(timeS * 15));
}
