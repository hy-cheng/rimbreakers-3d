import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping,
  SRGBColorSpace, Vector3,
} from 'three';

type Point = [number, number, number];
type Part = { matrix: Matrix4, color: number };
const up = new Vector3(0, 1, 0);
const metal = 0x93989a, white = 0xe5dfce, iron = 0x40474a;
const red = 0xb74030, gold = 0xe9b347, blue = 0x2764ac;

// Keep each parcel's static details in the same visibility pass as its GLB.
class Parts {
  boxes: Part[] = [];
  rods: Part[] = [];

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, pitch = 0) {
    const matrix = new Matrix4().makeRotationX(pitch).scale(new Vector3(w,h,d)).setPosition(x,y,z);
    this.boxes.push({ matrix, color });
  }

  rod(a: Point, b: Point, radius: number, color: number) {
    const start = new Vector3(...a), axis = new Vector3(...b).sub(start);
    const centre = start.addScaledVector(axis, .5);
    const size = new Vector3(radius, axis.length(), radius);
    const rotation = new Quaternion().setFromUnitVectors(up, axis.normalize());
    this.rods.push({ matrix: new Matrix4().compose(centre, rotation, size), color });
  }

  finish(parent: Object3D, name: string) {
    const material = new MeshStandardMaterial({ roughness: .85 });
    function batch(parts: Part[], geometry: BufferGeometry) {
      const mesh = new InstancedMesh(geometry, material, parts.length);
      mesh.name = name;
      const color = new Color();
      parts.forEach((part, i) => {
        mesh.setMatrixAt(i, part.matrix);
        mesh.setColorAt(i, color.setHex(part.color));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
    if (this.boxes.length) batch(this.boxes, new BoxGeometry());
    if (this.rods.length) batch(this.rods, new CylinderGeometry(1, 1, 1, 8));
  }
}

// Small two-sided enamel blades on the two existing posts. Keep the metal
// back of the stop sign facing the main road, as in the street photo.
function blades(root: Object3D, parts: Parts) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#204288';
  c.fillRect(0, 0, 512, 256);
  c.textAlign = 'center';
  c.fillStyle = c.strokeStyle = '#f8f8f1';
  c.lineWidth = 5;
  for (const [i, name] of ['Carsbrook Rd', 'Kris Ct'].entries()) {
    c.strokeRect(7, 128*i+7, 498, 114);
    c.font = 'bold 83px Arial, sans-serif';
    c.fillText(name, 256, 128*i+93, 452);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  for (const [x,y,z] of [[-14.49,3.04,9.72], [-24.64,2.73,10.83]]) {
    parts.box(x,y+.13,z,.074,.32,.074,metal);
    for (const i of [0,1]) {
      const width = i ? .84 : 1.09, h = y + .267*i;
      parts.box(x,h,z,i ? .078 : width,.25,i ? width : .078,metal);
      for (const side of [-1,1]) {
        const first = vertices.length/3;
        for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
          const offset = (u-.5)*width*side;
          vertices.push(x+(i ? side*.043 : offset), h+(v-.5)*.248, z+(i ? -offset : side*.043));
          uv.push(u, .5*(1-i)+.025+v*.45);
        }
        indices.push(first,first+1,first+2,first,first+2,first+3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map, roughness: .65 }));
  mesh.name = 'Kris Ct street blades';
  root.add(mesh);
}

function utilities(street: Object3D, parts: Parts) {
  // The export already includes the tapered wood shafts and sagging cable
  // runs. Turn the crossarms across the runs and seat each wire on a pin.
  const fence = street.children.find(o => o instanceof Mesh && o.material.name === 'Fence');
  if (fence instanceof Mesh) {
    const p = fence.geometry.getAttribute('position');
    const poles = new Set<number>();
    for (let i = 0; i < p.count; ++i) {
      if (p.getY(i) < 9 || Math.abs(p.getZ(i)+9.71) > .1) continue;
      const x = p.getX(i);
      const centre = [-101,-80,-59,-38,-17.4,3.02,27,51].find(v => Math.abs(x-v) < 1.1);
      if (centre === undefined) continue;
      poles.add(centre);
      p.setXYZ(i, centre+p.getZ(i)+9.71, 8.76+p.getY(i)-9.1, -9.71+centre-x);
    }
    p.needsUpdate = true;
    fence.geometry.computeVertexNormals();
    fence.geometry.computeBoundingSphere();
    fence.geometry.computeBoundingBox();
    for (const x of poles) {
      for (const z of [-10.25,-9.71,-9.17]) {
        parts.rod([x,8.83,z],[x,9.18,z],.041,iron);
        parts.rod([x,9.01,z],[x,9.15,z],.082,0x84928a);
      }
      for (const s of [-1,1]) parts.rod([x,8.18,-9.71],[x,8.74,-9.71+s*.79],.024,iron);
      parts.box(x,7.195,-7.1,.253,.064,.416,0xeeeadd);
      parts.box(x,7.35,-7.2,.231,.079,.357,metal);
    }
  }
  const x = -17.4;
  parts.rod([x,7.59,-9.34],[x,8.35,-9.34],.221,0xb9b9ad);
  for (const y of [7.61,8.31]) {
    parts.box(x,y,-9.59,.13,.1,.45,iron);
    parts.rod([x,y,-9.34],[x,y+.051,-9.34],.24,metal);
  }
  parts.rod([x,8.33,-9.34],[x,8.58,-9.34],.05,iron);
  parts.rod([x,8.58,-9.34],[x,9.17,-9.17],.014,iron);
  // A service drop crosses to the grassy strip along Kris Ct. Its whole
  // span is beyond the baseline and above the side street.
  parts.rod([-24.5,.1,31],[-24.5,9.16,31],.115,0x725640);
  const wire = (t: number): Point => [x-7.1*t,9.13-.17*t-4.6*t*(1-t),-9.17+40.17*t];
  for (let j=0; j<16; j++) parts.rod(wire(j/16),wire((j+1)/16),.016,0x55595b);
}

// The park rises 61 cm between the back of the sidewalk and the shelters.
const grade = (z: number) => .12 + .61*Math.min(1,Math.max(0,(-z-11.66)/4.34));

function playground(street: Object3D, parts: Parts) {
  // Remove only the two diagonal placeholder bars and their A-frames.
  // Blue and Tail are shared by the raised decks, shelter posts and cars.
  for (const mesh of street.children) {
    if (!(mesh instanceof Mesh) || !['Blue','Tail'].includes(mesh.material.name)) continue;
    const geometry = mesh.geometry, p = geometry.getAttribute('position'), index = geometry.index;
    if (!index) continue;
    const keep: number[] = [];
    for (let i=0; i<index.count; i+=3) {
      const k = index.getX(i), x = p.getX(k), z = p.getZ(k);
      const upper = Math.abs(z+16) < .21 && x > -25;
      const lower = Math.abs(z+14.34) < .21 && x > -22.4;
      if (x < -18 && (upper || lower)) continue;
      keep.push(k,index.getX(i+1),index.getX(i+2));
    }
    geometry.setIndex(keep);
  }
  const pitch = Math.atan(.61/4.34);
  for (const [z0,z1] of [[-21,-16],[-16,-13.5]]) {
    const z = (z0+z1)/2, angle = z1 > -16 ? pitch : 0;
    const depth = (z1-z0)/Math.cos(angle);
    parts.box(-24,grade(z)+.019,z,13,.054,depth,0xb69471,angle);
    for (const x of [-30.5,-17.5]) parts.box(x,grade(z)+.066,z,.127,.135,depth,0x735745,angle);
  }
  for (const z of [-21,-13.5]) parts.box(-24,grade(z)+.066,z,13.1,.135,.126,0x795f4a);
  for (const x of [-28,-24.7]) {
    parts.box(x,2.4,-15,2.54,.082,.087,red);
    parts.box(x,1.52,-15,2.54,.113,.12,blue);
    for (const s of [-1,1]) {
      const post = x+s*1.23;
      parts.rod([post,2.68,-14.89],[post-s*.45,3,-14.89],.047,red);
      parts.box(post,2.47,-16,.082,.084,2.24,red);
      for (let j=0;j<7;j++) parts.box(post,2.01,-15.19-j*.266,.044,.90,.044,gold);
    }
    for (let j=0;j<5;j++) parts.box(x,1+j*.14,-18.25+j*.215,1.1,.12,.27,blue);
    for (const s of [-1,1]) {
      const railX = x+s*.52;
      parts.rod([railX,.77,-18.46],[railX,1.67,-18.46],.042,red);
      parts.rod([railX,1.67,-18.46],[railX,2.51,-17.1],.042,red);
      parts.rod([railX,.83,-18.46],[railX,1.65,-17.1],.072,blue);
    }
  }
  // A higher green canopy and a molded blue chute, visible between the
  // streetlight and the right-hand tree from the end camera.
  const x = -20.8, z = -18.16;
  for (const s of [-1,1]) {
    for (const t of [-1,1]) parts.rod([x+s*.63,.76,z+t*.63],[x+s*.63,3.99,z+t*.63],.068,red);
    parts.box(x+s*.63,3.34,z,.09,.09,1.3,gold);
    for (let j=-2; j<=2; j++) parts.box(x+s*.63,2.89,z+j*.211,.05,.86,.05,gold);
    parts.rod([x+s*.48,.8,z-1.6],[x+s*.48,2.48,z-.65],.049,blue);
  }
  for (let j=0;j<6;j++) parts.box(x,1.03+j*.26,z-1.49+j*.16,.98,.088,.212,gold);
  parts.box(x,2.39,z,1.43,.15,1.43,blue);
  const roof = new Mesh(new CylinderGeometry(.035,1.43,.76,4).rotateY(Math.PI/4),
    new MeshStandardMaterial({ color: 0x2f8269 }));
  roof.name = 'Slide canopy';
  roof.position.set(x,4.32,z);
  roof.castShadow = roof.receiveShadow = true;
  street.add(roof);
  function chute(t: number) {
    const u = t*t*(3-2*t);
    return [z+.62+3.42*t, 2.43-1.57*u];
  }
  for (let j=0;j<14;j++) {
    const [a,h] = chute(j/14), [b,k] = chute((j+1)/14);
    const angle = Math.atan2(h-k,b-a), length = Math.hypot(h-k,b-a)+.025;
    parts.box(x,(h+k)/2,(a+b)/2,.79,.095,length,0x4498ce,angle);
    for (const s of [-1,1]) parts.box(x+s*.39,(h+k)/2+.095,(a+b)/2,.096,.25,length+.022,blue,angle);
  }
  for (const s of [-1,1]) parts.rod([x+s*.34,.55,-14.57],[x+s*.34,.93,-14.57],.04,iron);
  // Recycling and litter bins beside the park entrance.
  for (const [bx,paint] of [[-22.76,0x265991],[-22.12,0x334443]]) {
    const base = grade(-12.95);
    parts.rod([bx,base,-12.95],[bx,base+.82,-12.95],.244,paint);
    parts.rod([bx,base+.82,-12.95],[bx,base+.93,-12.95],.275,iron);
    parts.rod([bx,base+.93,-12.95],[bx,base+.95,-12.95],.174,0x192328);
  }
}

// Roof UVs follow the direction of each eave. The fine granules and
// staggered joints fade into a neutral grey as the mip level increases.
function shingles(root: Object3D) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  let seed = 311;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 | 0) >>> 0)/4294967296;
  c.fillStyle = '#656363';
  c.fillRect(0,0,256,256);
  for (let j=0;j<16;j++) for (let i=-1;i<8;i++) {
    const grey = 111 + Math.floor(random()*22);
    c.fillStyle = 'rgb(' + grey + ',' + grey + ',' + (grey+2) + ')';
    c.fillRect(i*32+(j%2)*16,j*16,31,14);
  }
  for (let i=0;i<16000;i++) {
    c.fillStyle = random() < .5 ? '#ffffff20' : '#00000023';
    c.fillRect(Math.floor(random()*256),Math.floor(random()*256),1,1);
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh) || !['Roof','Shingle'].includes(mesh.material.name)) return;
    const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal');
    const uv = new Float32Array(2*p.count);
    for (let i=0;i<p.count;i++) {
      const across = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
      uv[2*i] = (across ? p.getZ(i) : p.getX(i))/2.8;
      uv[2*i+1] = (across ? p.getX(i) : p.getZ(i))/2.7;
    }
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    const material = mesh.material;
    material.map = map;
    material.color.setHex(material.name === 'Roof' ? 0xe6e3df : 0xd9c4ae);
    material.roughness = .95;
    material.needsUpdate = true;
  });
}

function bungalows(cutaway: Object3D) {
  const parts = new Parts();
  // Long wall facing Kris Ct. The foundation and high basement lights
  // follow the lower grade of the reverse parcel in reverse.py.
  parts.box(-28.92,.452,25.32,.11,.66,10.2,0x98968a);
  for (let i=0; i<15; i++) {
    parts.box(-28.924,.868+i*.176,25.32,.09,.165,10.18,0xc1b69f);
  }
  parts.box(-28.61,3.626,25.32,.114,.153,10.89,white);
  parts.box(-36.7,3.626,19.9,16.23,.154,.123,white);
  for (const z of [20.27,30.37]) {
    parts.box(-28.826,2.116,z,.13,2.82,.147,white);
    parts.box(-28.763,1.768,z+.16,.092,3.23,.092,0x998e7c);
  }
  for (const [z,w] of [[22.17,1.58],[26.31,2.82]]) {
    parts.box(-28.829,2.18,z,.14,1.58,w+.21,white);
    parts.box(-28.744,2.18,z,.046,1.388,w,0x3f5156);
    parts.box(-28.713,2.563,z,.021,.534,w,0x627477);
    parts.box(-28.684,2.18,z,.063,1.42,.065,white);
    parts.box(-28.726,1.36,z,.295,.113,w+.315,white);
    parts.box(-28.835,.488,z,.106,.426,1.47,0xd1ccc2);
    parts.box(-28.768,.488,z,.045,.316,1.33,0x3b4144);
  }
  parts.box(-32.11,4.32,26.93,.738,2.6,1.003,0x88614e);
  parts.box(-32.11,5.645,26.93,.88,.107,1.15,0xb7b0a0);
  parts.box(-32.11,5.77,26.93,.442,.19,.61,0x7d5a45);
  // Dress the exposed side walls of the next two houses down the road.
  for (const [x,z,color] of [[-48.1,23,0xb6b4a6],[-60.1,24,0xc5ae90]]) {
    parts.box(x+.035,.45,z,.106,.66,9.02,0x959185);
    for (let i=0; i<15; i++) parts.box(x+.024,.86+i*.176,z,.074,.163,8.99,color);
    parts.box(x+.34,3.59,z,.102,.156,9.74,white);
    for (const s of [-1,1]) {
      parts.box(x+.079,2.02,z+s*4.43,.132,3.004,.121,white);
      parts.box(x+.091,2.08,z+s*2.14,.134,1.36,1.72,white);
      parts.box(x+.17,2.08,z+s*2.14,.048,1.19,1.53,0x475a60);
      parts.box(x+.21,2.08,z+s*2.14,.047,1.19,.065,white);
    }
  }
  parts.finish(cutaway,'Kris Ct bungalow trim');
}

export function detailCarsbrookCorner(root: Object3D): void {
  const street = root.getObjectByName('StreetCourt');
  if (!street) return;
  const cutaway = root.getObjectByName('BroadcastCutawayStreetCourt');
  shingles(root);
  if (cutaway) bungalows(cutaway);
  const parts = new Parts();
  utilities(street, parts);
  playground(street, parts);
  blades(street, parts);
  parts.finish(street,'Carsbrook park and street furniture');
}
