import {
  BufferGeometry, Color, CylinderGeometry, DataTexture, DoubleSide, Float32BufferAttribute,
  InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshLambertMaterial,
  MeshStandardMaterial, Object3D, Vector3,
} from 'three';

const tau = 2 * Math.PI;
const up = new Vector3(0, 1, 0);

// One cutout per folded card. Leave light between the twigs and vary both
// halves of each blade so a sunlit spray still has small-scale relief.
function leafSpray(random: () => number) {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 0;
  function blade(cx: number, cy: number, angle: number, length: number, width: number, light: number) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = Math.abs(c * length) + Math.abs(s * width);
    const dy = Math.abs(s * length) + Math.abs(c * width);
    for (let y = Math.max(2, Math.floor(cy - dy)); y <= Math.min(253, cy + dy); y++) {
      for (let x = Math.max(2, Math.floor(cx - dx)); x <= Math.min(253, cx + dx); x++) {
        const u = ((x - cx) * c + (y - cy) * s) / length;
        const v = ((y - cy) * c - (x - cx) * s) / width;
        if (Math.abs(u) > 1 || Math.abs(v) > (1 - u * u) * (1 + .12 * Math.cos(13 * u))) continue;
        const k = (y * size + x) * 4;
        const tone = Math.min(255, light * (Math.abs(v) < .065 ? 1.14 : v > 0 ? 1 : .84));
        pixels[k] = pixels[k + 1] = tone;
        pixels[k + 2] = tone * .93;
        pixels[k + 3] = 255;
      }
    }
  }
  for (let j = 0; j < 9; j++) {
    const a = (j + random() * .55) * tau / 9;
    const r = 81 + 25 * random(), x = r * Math.cos(a), y = r * Math.sin(a);
    blade(128 + x / 2, 128 + y / 2, a, r / 2, 1.7, 130);
    for (let k = 0; k < 10; k++) {
      const t = .15 + .083 * k;
      const b = a + (k % 2 ? -1 : 1) * (.55 + random() * .72);
      blade(128 + x * t + 11 * Math.cos(b), 128 + y * t + 11 * Math.sin(b),
        b, 13 + random() * 9, 7 + random() * 5, 166 + random() * 89);
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

function summerColor(kind: string, x: number, y: number, z: number, random: () => number) {
  const pine = kind === 'Pine' || kind === 'Spruce';
  const red = kind === 'Fall' && z > 0 && x < -35 && x > -50;
  const light = Math.min(1, y / (y < 3 ? 3 : 10));
  const tones = pine ? [0x213e34, 0x527758] : red ? [0x642832, 0xb45237]
    : y < 3 ? [0x29451e, 0x729335] : [0x345b24, 0x87ae3c];
  const color = new Color(tones[0]).lerp(new Color(tones[1]), light * (.35 + .65 * random()));
  if (!red && !pine && random() < .09) color.lerp(new Color(0xc1cc50), .28);
  if (kind === 'Fern' && x > 16 && x < 23 && z > -13 && z < 0 && y > 3)
    color.lerp(new Color(0xb6c341), .2);
  return color.multiplyScalar(.77 + random() * .46);
}

// The spruce across Kris Ct is already modelled in the export. Narrow the
// opaque core inside its boughs and lift the leader above the roof line.
function spruceCore(mesh: Mesh) {
  const p = mesh.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.hypot(x + 33.1, z - 12.92) > 3.1) continue;
    p.setXYZ(i, -33.1 + (x + 33.1) * .66, y * 1.19, 12.92 + (z - 12.92) * .66);
  }
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.computeBoundingBox();
}

export function detailCarsbrookTrees(root: Object3D): void {
  let seed = 77431;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const map = leafSpray(random);
  const matrix = new Matrix4();
  const p = new Vector3();
  let bark: MeshStandardMaterial | undefined;
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const mat = node.material;
    if (mat.name === 'Bark') {
      bark = mat;
      mat.roughness = .98;
      mat.color.setHex(0xdad0c2);
      mat.bumpMap = mat.map;
      mat.bumpScale = .045;
      if (mat.map) mat.map.repeat.set(1.85, 1.12);
      node.receiveShadow = true;
    } else if (mat.name === 'Pine') {
      mat.color.setHex(0x264329);
      spruceCore(node);
    } else if (node instanceof InstancedMesh && node.name.endsWith('Trees')) {
      const kind = mat.name.split('.')[0];
      mat.color.setHex(0xffffff);
      mat.roughness = .96;
      mat.alphaTest = .39;
      mat.emissive.setHex(0x091005);
      if (kind === 'Fall' || kind === 'Fern') mat.map = map;
      node.receiveShadow = true;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        p.setFromMatrixPosition(matrix);
        const tint = summerColor(kind, p.x, p.y, p.z, random);
        if (kind === 'Pine' && Math.hypot(p.x + 33.1, p.z - 12.92) < 3.1) {
          matrix.scale(new Vector3(1.13, .77, 1.13)).setPosition(p.x, p.y * 1.19, p.z);
          node.setMatrixAt(i, matrix);
          tint.lerp(new Color(0x1e3c3b), .48);
        }
        node.setColorAt(i, tint);
      }
      node.computeBoundingSphere();
    }
  });

  const source = root.getObjectByName('FernTrees');
  if (!(source instanceof InstancedMesh) || !bark) return;
  const wood = new InstancedMesh(new CylinderGeometry(.59, 1, 1, 8), bark, 128);
  const leaves = new InstancedMesh(source.geometry, source.material, 640);
  wood.name = 'Carsbrook branches';
  leaves.name = 'Carsbrook park and verge foliage';
  wood.count = leaves.count = 0;
  const pose = new Object3D();
  function branch(a: Vector3, b: Vector3, r: number) {
    pose.position.lerpVectors(a, b, .5);
    pose.scale.set(r, a.distanceTo(b), r);
    pose.quaternion.setFromUnitVectors(up, p.subVectors(b, a).normalize());
    pose.updateMatrix();
    wood.setMatrixAt(wood.count++, pose.matrix);
  }
  function spray(x: number, y: number, z: number, r: number, h: number, color: Color) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, random() * tau, 0);
    pose.scale.set(r, h, r);
    pose.updateMatrix();
    leaves.setMatrixAt(leaves.count, pose.matrix);
    leaves.setColorAt(leaves.count++, color);
  }
  // All new trunks are beyond the end of the camera orbit. Keep the
  // playground entrance, the curb ramps and the central verge open.
  branch(new Vector3(-33.1, .1, 12.92), new Vector3(-33.1, 13.8, 12.92), .2);
  // Overlap the tapered leader with the highest whorl from the Blender kit.
  for (let i = 0; i < 94; i++) {
    const a = i * 2.4, t = i / 93, radius = .94 - .89 * t;
    spray(-33.1 + radius * Math.sin(a), 9.9 + 4.6 * t, 12.92 + radius * Math.cos(a),
      .18 + radius * .53, .37 - .14 * t, new Color(0x486951).multiplyScalar(.6 + random() * .62));
  }
  for (const [x, z, height, radius] of [[-24.5, -9.45, 6.1, 2.05], [-35.1, -9.3, 9.5, 3.6],
    [-28.45, 9.26, 5.65, 2.05]]) {
    const fork = new Vector3(x + .1, height * .43, z);
    branch(new Vector3(x, .1, z), fork, height * .028);
    for (let j = 0; j < 12; j++) {
      const a = 2.4 * j, f = j / 12, reach = radius * (.84 - .45 * f);
      const tip = new Vector3(x + Math.cos(a) * reach, height * (.58 + f * .35), z + Math.sin(a) * reach);
      const elbow = fork.clone().lerp(tip, .51);
      elbow.y -= .23;
      branch(fork, elbow, height * .011);
      branch(elbow, tip, height * .006);
      for (let k = 0; k < 7; k++) {
        const r = radius * (.28 + random() * .24);
        const y = tip.y + (random() - .53) * r;
        const color = summerColor('Fern', x, y, z, random);
        if (z > 0) color.lerp(new Color(0xbac456), .34);
        spray(tip.x + .32 * radius * Math.sin(k), y, tip.z + .32 * radius * Math.cos(k), r, r * .84, color);
      }
    }
  }
  for (const [x, z, w, h] of [[-16.2, -12.65, .75, 1.12], [-17.1, -12.8, .68, .71],
    [-30.8, -13.1, 1, 1.05], [-31.95, -13, .84, .8], [-28.7, 13.1, .77, .87],
    [-30.2, 13.34, .99, 1.27], [14.91, -12.5, .72, .8], [5.1, 13.72, .84, .75]]) {
    const base = .12 + (z < -11.66 ? (-z - 11.66) * .61 / 4.34 : 0);
    for (let k = 0; k < 18; k++) {
      const a = k * 2.4, r = Math.sqrt(random());
      const y = base + h * (.79 - .49 * r);
      spray(x + r * w * Math.sin(a), y, z + r * w * Math.cos(a), .57 * w, .62 * h,
        summerColor('Fern', x, y, z, random));
    }
  }
  for (const batch of [wood, leaves]) {
    batch.castShadow = batch.receiveShadow = true;
    root.add(batch);
  }
  vergeFlowers(root, random);
}

function vergeFlowers(root: Object3D, random: () => number) {
  const positions: number[] = [], colors: number[] = [];
  const color = new Color();
  // Unpaved stretches between the driveways and the side street.
  for (const [side, start, end] of [[-1, -40, -3], [-1, 2, 2.95], [-1, 10.65, 23.2],
    [1, -38, -23.95], [1, -14.6, 6.55], [1, 13.85, 20.1]]) {
    for (let i = 0; i < (end - start) * 6; i++) {
      const cx = start + random() * (end - start), cz = 8.44 + 1.5 * random();
      for (let j = 0; j < 7; j++) {
        const x = cx + (random() - .5) * .56, z = side * (cz + (random() - .5) * .56);
        if (side === 1 && Math.abs(x + 19.25) < 6.4 && z < 9.86
          && Math.hypot(6.4 - Math.abs(x + 19.25), 9.86 - z) > 1.75) continue;
        const y = .15 + random() * .082;
        positions.push(x - .021, .119, z, x + .022, .119, z + .018, x + .042, y, z - .013);
        color.setHex(random() < .57 ? 0x608528 : 0xa8bf47);
        for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
        if (random() > .15) continue;
        const r = .017 + random() * .019;
        positions.push(x - r, y, z, x + r, y, z, x, y + r, z + r, x, y, z - r, x + r, y, z, x - r, y, z);
        color.setHex(random() < .8 ? 0xfdd102 : 0xfff4df);
        for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b);
      }
    }
  }
  // Fallen leaves settle along the gutter. Fold each blade along its
  // stem so the two halves pick up different amounts of sky light.
  const leafTints = [0x96a342,0x9e632e,0xcb742e,0x547442,0x718833];
  for (const side of [-1,1]) for (const base of [-10.8,-7.6,-3.9,2.6,6.8,10.1]) {
    for (let i = 0; i < 24; i++) {
      const x = base + (random()-.5)*3.5, z = side*(7.67-.53*random()**3);
      const a = random()*tau, r = .043 + random()*.069;
      const u = r*Math.cos(a), v = r*Math.sin(a);
      color.setHex(leafTints[Math.floor(random()*leafTints.length)]);
      for (const k of [-.43,.43]) {
        positions.push(x-u,.009,z-v, x+u,.011,z+v, x+v*k,.024,z-u*k);
        for (let j=0;j<3;j++) colors.push(color.r,color.g,color.b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const flowers = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  flowers.name = 'Carsbrook buttercups';
  flowers.receiveShadow = true;
  root.add(flowers);
}
