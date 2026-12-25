import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Object3D, Vector3,
} from 'three';

type Point = [number, number, number];
const up = new Vector3(0, 1, 0);
const tau = Math.PI * 2;
const bend = (distance: number) => {
  const t = Math.min(1, Math.max(0, distance / 62));
  return 24 * t * t * (3 - 2 * t);
};

// The west asphalt and verges are each a single long slab. End them at
// the first curve and carry their seams, poles and plantings around it.
// The east row of five bungalows belongs on the next block, off the axis.
function openEnds(root: Object3D) {
  const matrix = new Matrix4();
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (node instanceof InstancedMesh) {
      if (node.boundingSphere && node.boundingSphere.center.x - node.boundingSphere.radius > -78) return;
      let moved = false;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        if (matrix.elements[12] >= -78) continue;
        matrix.elements[14] += bend(-78 - matrix.elements[12]);
        node.setMatrixAt(i, matrix);
        moved = true;
      }
      if (!moved) return;
      node.instanceMatrix.needsUpdate = true;
      node.computeBoundingSphere();
      return;
    }
    if (!node.parent?.name.endsWith('StreetCourt')) return;
    const kind = node.material.name;
    const slab = ['Road', 'Lawn', 'Curb'].includes(kind);
    const house = ['Brick', 'Siding', 'Trim', 'Cream', 'Roof', 'Glazing'].includes(kind);
    const g = node.geometry, p = g.getAttribute('position');
    let changed = false;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (house && x > 71) p.setXYZ(i, x + 70, p.getY(i), z + 13);
      else if (slab && x < -150) p.setX(i, -78);
      else if (kind === 'Road' && x > 77) p.setX(i, 77);
      else if ((kind === 'Road' || kind === 'Curb') && z > 57.9) p.setZ(i, 60);
      else if (x < -78 && !house) p.setZ(i, z + bend(-78 - x));
      else continue;
      changed = true;
    }
    if (changed) {
      p.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  });
}

export function detailCarsbrookDistance(root: Object3D): void {
  openEnds(root);
  let seed = 57439;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const positions: number[] = [], colors: number[] = [];
  const shadePositions: number[] = [], shadeColors: number[] = [];
  const cube = new BoxGeometry(), stem = new CylinderGeometry(.57, 1, 1, 5, 1, true);
  const crown = new IcosahedronGeometry(1);
  const pose = new Object3D(), v = new Vector3(), color = new Color();
  const sprays: { matrix: Matrix4, tint: Color }[] = [];

  // Bake the hard surfaces, branches and opaque interiors of crowns together.
  function part(geo: BufferGeometry, tint: number) {
    pose.updateMatrix();
    const p = geo.getAttribute('position');
    color.setHex(tint);
    for (let i = 0; i < (geo.index?.count ?? p.count); i++) {
      v.fromBufferAttribute(p, geo.index ? geo.index.getX(i) : i);
      const light = geo === crown ? .87 + .41 * v.y : 1;
      v.applyMatrix4(pose.matrix);
      positions.push(v.x, v.y, v.z);
      colors.push(color.r * light, color.g * light, color.b * light);
    }
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, 0, 0);
    pose.scale.set(w, h, d);
    part(cube, tint);
  }
  function rod(a: Point, b: Point, radius: number, tint: number) {
    pose.position.set(...a);
    v.set(...b).sub(pose.position);
    pose.position.addScaledVector(v, .5);
    pose.scale.set(radius, v.length(), radius);
    pose.quaternion.setFromUnitVectors(up, v.normalize());
    part(stem, tint);
  }
  function quad(a: Point, b: Point, c: Point, d: Point, tint: number) {
    positions.push(...a, ...b, ...c);
    if (c !== d) positions.push(...a, ...c, ...d);
    color.setHex(tint);
    for (let i = 0; i < (c === d ? 3 : 6); i++) colors.push(color.r, color.g, color.b);
  }

  // Section through the road, gutter, kerb, boulevard, footpath and lawn.
  // Keep the two shared edges exactly on the grade of the exported mesh.
  function continuation(direction: number, start: number, sideStreet = false) {
    const edge = sideStreet ? 4.25 : 7.725;
    const walk = sideStreet ? 5.82 : 10.32;
    const point = (t: number, offset: number, y: number): Point => sideStreet
      ? [-19.25 + .65 * bend(t) + offset, y, start + t]
      : [direction * (start + t), y, offset - direction * bend(t)];
    for (const sign of [-1, 1]) {
      const grade = !sideStreet && sign < 0 ? .73 : .12;
      const section = [
        [0, -.025, 0x70747a], [edge - .43, -.025, 0x595c5d], [edge, -.025, 0x76736b],
        [edge, .121, 0xb6b0a2], [edge + .27, .121, 0x6a8b34], [walk, .12, 0xbab6a8],
        [walk + 1.34, .152, 0x698631], [16, grade, 0x708d3d], [sideStreet ? 54 : 60, grade],
      ];
      for (let t = 0; t < 84; t += 4) {
        for (let j = 1; j < section.length; j++) {
          const [a, h, tint] = section[j - 1], [b, k] = section[j];
          quad(point(t, sign*a, h), point(t+4, sign*a, h),
            point(t+4, sign*b, k), point(t, sign*b, k), tint);
        }
      }
    }
  }
  continuation(-1, 78);
  continuation(1, 77);
  continuation(1, 60, true);

  // Continue the streetlight rhythm past the last wired pole at x = 51.
  for (const [x,z] of [[68,-9.45],[92,-13.1],[114,-25.7]]) {
    rod([x,.1,z], [x,7.1,z], .132, 0x565955);
    rod([x,6.6,z], [x,7.45,z+1.38], .074, 0x858880);
    rod([x,7.45,z+1.38], [x,7.49,z+2.5], .064, 0x858880);
    box(x,7.42,z+2.51,.37,.16,.72,0x525b5e);
    box(x,7.32,z+2.51,.29,.06,.58,0xd1cfbd);
  }

  // Shadow maps stop near the key. Soft, irregular fans put contact shade
  // under the trunks and break up the sun on the distant pavement.
  function shade(x: number, y: number, z: number, w: number, d: number, opacity: number) {
    const rim: Point[] = [];
    for (let i = 0; i < 13; i++) {
      const a = i * tau / 13, r = .78 + random() * .42;
      rim.push([x + w*r*Math.cos(a), y, z + d*r*Math.sin(a)]);
    }
    for (let i = 0; i < rim.length; i++) {
      shadePositions.push(x, y, z, ...rim[(i+1)%rim.length], ...rim[i]);
      shadeColors.push(.023,.044,.064,opacity, .023,.044,.064,0, .023,.044,.064,0);
    }
  }
  function foliage(x: number, y: number, z: number, r: number, h: number, tint: number, count: number) {
    pose.position.set(x, y, z);
    pose.scale.set(r*.8, h*.81, r*.8);
    pose.rotation.set(.14, random()*tau, .17);
    part(crown, tint);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, f = (i + random()) / count, reach = r * (.76 - .39*f);
      pose.position.set(x + reach*Math.cos(a), y + h*(1.15*f-.49), z + reach*Math.sin(a));
      pose.rotation.set(.1, random()*tau, 0);
      pose.scale.set(.88*r, .85*h, .88*r);
      pose.updateMatrix();
      const tintLeaf = new Color(tint).lerp(new Color(0x95af48), f * .48).multiplyScalar(.64 + random()*.57);
      sprays.push({ matrix: pose.matrix.clone(), tint: tintLeaf });
    }
  }
  function tree(x: number, z: number, height: number, radius: number, ground = .12) {
    const tint = [0x476632, 0x567830, 0x345531, 0x6f8432, 0x385e3e][Math.floor(5*random())];
    const fork: Point = [x + random()*.55-.3, ground + height*.36, z + random()*.56-.3];
    rod([x, ground-.15, z], fork, height*.025, 0x514333);
    for (let i = 0; i < 5; i++) {
      const a = i*2.4 + x, reach = radius * (.72 - i*.097);
      const tip: Point = [x + reach*Math.sin(a), ground + height*(.53 + i*.074), z + reach*Math.cos(a)];
      rod(fork, tip, height*.012, 0x493d31);
      foliage(...tip, radius*(.55 + random()*.24), height*(.17 + random()*.09), tint, 2);
    }
    shade(x, ground+.013, z, radius*.92, radius*.69, .73);
  }
  function hedge(x: number, z: number, count: number, ground = .12, alongZ = false) {
    for (let i = 0; i < count; i++) {
      const h = .63 + random()*.81, j = random()*.6-.3;
      const cx = x + (alongZ ? j : 1.83*i), cz = z + (alongZ ? 1.83*i : j);
      foliage(cx, ground+h*.66, cz, 1.25+random()*.63, h, random()>.5 ? 0x425d26 : 0x304c29, 2);
      shade(cx, ground+.016, cz, 2.7, 1.98, .72);
    }
  }

  // Detached ranch houses with deep eaves, a chimney and a shaded porch.
  function house(x: number, z: number, base: number, wall: number, width: number) {
    const eave = base + 3.4 + random()*.84, peak = eave + 1.74;
    const a = width/2 + .45, sign = z > 0 ? -1 : 1;
    const front = z + sign*4.25;
    box(x, (base+eave)/2, z, width, eave-base, 8.5, wall);
    box(x, eave-.14, z, 2*a, .26, 9.35, 0xd0c3a7);
    const l: Point = [x-a+3, peak, z], r: Point = [x+a-3, peak, z];
    for (const s of [-1,1]) {
      quad([x-a,eave,z+s*4.68], [x+a,eave,z+s*4.68], r, l, 0x605a54);
      const end = s < 0 ? l : r;
      quad([x+s*a,eave,z-4.68], [x+s*a,eave,z+4.68], end, end, 0x605a54);
      box(x+s*(a-.44),base+2,z,.12,1.55,2.12,0xd7d0b7);
      box(x+s*(a-.35),base+2,z,.09,1.31,1.9,0x314453);
      box(x+s*width*.29,base+1.94,front,2.85,1.74,.19,0xddd7c4);
      box(x+s*width*.29,base+1.94,front+sign*.13,2.56,1.51,.12,0x354756);
      box(x+s*width*.29,base+1.94,front+sign*.22,.1,1.54,.06,0xe1dfcd);
    }
    box(x,base+1.24,front,1.45,2.43,.38,0x514939);
    box(x,eave-.7,front+sign*.54,3.32,.22,1.71,0x776b5b);
    box(x+width*.21,peak-.72,z-.93,.86,2.58,1.07,0x895d46);
    hedge(x-width*.48, front+sign*1.23, 3, base);
  }

  // A second line of rear yards behind the play lot, across open grass.
  house(-45,-47,.73,0xb59876,10.4);
  house(-61,-42,.73,0xbcb7a4,12.6);
  house(-88,-24,.73,0xa16f51,10.3);
  house(-105,-13,.73,0xcbbe98,12.1);
  house(-95,31,.12,0x92644a,11);
  house(65,-24,.73,0xaf815f,12);
  house(79,22,.12,0xbba68c,11.6);
  house(97,15,.12,0x9f7558,12.6);
  house(117,2,.12,0xc7bda6,10.8);
  house(89,-28,.73,0xb8b495,10.1);
  house(-42,49,.12,0xbcab8c,12.8);
  house(3,50,.12,0x956952,11.6);
  house(-31,80,.12,0xb18b66,11.5);
  for (let i = 0; i < 10; i++) {
    const x = -42 - 2.64*i;
    box(x,1.46,-36,.15,1.56,.15,0x74614b);
    if (i < 9) for (const y of [1.19,1.96]) box(x-1.32,y,-36,2.65,.155,.11,0x968360);
  }
  for (const [x,z,h,r] of [
    [-42,-27,8,3.5],[-51,-31,12,5.4],[-58,-28,7,3.2],[-42,-54,13,5.8],
    [-65,-38,11,5],[-73,-32,15,5.1],[-48,-15,8,3.4],[-68,-13,10,4.2],
    [56,-15,8,4],[74,-14,12,5],[82,-28,13,5.4],
  ]) tree(x,z,h,r,z < -16 ? .73 : .12 + (-z-11.66)*.61/4.34);
  hedge(-56,-35,7,.73);
  hedge(-70,-28,5,.73);
  hedge(-50,-21,4,.73);
  for (const [x,z,h,r] of [
    [-49,9.1,8.3,3.3],[-71,12.7,10,4.3],[46,9.3,7.4,3.4],[61,9.25,11,5],
    [69,14,7,3],[74,9.3,9,4.7],[-33,40,9,4.2],[-7,37,12,4.7],
    [-12,55,8,3.4],[-28,60,11,5],[-11,66,10.4,4.5],[-23,74,8,3.7],
    [1,82,11,5.2],[-20,91,9,4.4],[-16,101,13,5.4],[4,114,10,4.3],
  ]) tree(x,z,h,r);
  hedge(-28,37,6,.12,true);
  hedge(-10,46,4,.12,true);
  hedge(-23,79,6,.12,true);
  hedge(-17,93,7,.12,true);

  for (const s of [-1,1]) {
    // Break the sightline in stages. The last row follows the *inside*
    // of the bend so the sky stays open above the centre of the street.
    for (const [t,side,h,r] of [
      [84,1,8,3.8],[90,-1,11,4.8],[97,1,12,5.3],[105,-1,9,3.7],
      [111,1,10,4.7],[116,-1,12,5.2],[126,1,8.5,4.2],[135,-1,11,4.8],
    ]) {
      const z = s*(side*9.28 - bend(t-(s<0 ? 78 : 77)));
      tree(s*t,z,h,r);
    }
    for (const t of [88,99,110,122]) {
      const z = s*(13.52 - bend(t-(s<0 ? 78 : 77)));
      hedge(s*t-2,z,4,s<0 ? .38 : .12);
    }
    for (const t of [46,57,69,81,92,104]) {
      const centre = -s*bend(t-(s<0 ? 78 : 77));
      shade(s*t,-.016,centre-4.8,6.2,5.7,.48);
      shade(s*(t+3),-.015,centre+4.35,4.68,6.9,.52);
      shade(s*(t+4),-.014,centre+1.6,3.64,4.6,.3);
    }
  }
  for (const z of [38,49,58,71]) shade(-20,-.014,z,4.78,5.5,.52);

  function mesh(name: string, points: number[], tints: number[], shadow = false) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    g.setAttribute('color', new Float32BufferAttribute(tints, shadow ? 4 : 3));
    if (!shadow) g.computeVertexNormals();
    const batch = new Mesh(g, shadow
      ? new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
      : new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
    batch.name = name;
    root.add(batch);
  }
  mesh('Carsbrook outer blocks', positions, colors);
  mesh('Carsbrook distant shade', shadePositions, shadeColors, true);
  const source = root.getObjectByName('FernTrees');
  if (source instanceof InstancedMesh) {
    const leaves = new InstancedMesh(source.geometry, source.material, sprays.length);
    leaves.name = 'Carsbrook outlying maples and hedges';
    sprays.forEach(({matrix,tint},i) => {
      leaves.setMatrixAt(i,matrix);
      leaves.setColorAt(i,tint);
    });
    root.add(leaves);
  }
}
