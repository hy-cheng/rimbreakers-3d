import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace,
  Vector3, type Object3D, type Texture,
} from 'three';
import { fanBank } from './arenaFans';

type Point = [number, number, number];
type Rect = [number, number, number, number];
type Paint = CanvasRenderingContext2D;

const length = 25.3, span = 20.05, eave = 12.45, rise = 5.15, bay = 6.24;
const steel = 0x203442, shadow = 0x13202b, fir = 0x194e44, light = 0xffe8cc;
const sides = [-1, 1];

function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Each cutaway owns a few batches. Graduated face colours bake the blue
// skylight and the warm wash from the underside of the glulam into the mesh.
class Batch {
  private points: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  private tint = new Color();

  triangle(a: Point, b: Point, c: Point, color: number, shade = 1) {
    const i = this.points.length / 3;
    this.points.push(...a, ...b, ...c);
    this.indices.push(i, i+1, i+2);
    this.tint.setHex(color).multiplyScalar(shade);
    for (let j=0; j<3; j++) this.tint.toArray(this.colors, this.colors.length);
  }

  face(a: Point, b: Point, c: Point, d: Point, color: number, shade = 1, top = color, uv?: Rect) {
    const i = this.points.length / 3;
    this.points.push(...a, ...b, ...c, ...d);
    this.indices.push(i, i+1, i+2, i, i+2, i+3);
    for (const tint of [color, top]) {
      this.tint.setHex(tint).multiplyScalar(shade);
      this.tint.toArray(this.colors, this.colors.length);
      this.tint.toArray(this.colors, this.colors.length);
    }
    if (uv) {
      const [l, low, r, high] = uv;
      this.uvs.push(l,low, r,low, r,high, l,high);
    }
  }

  block(x: number, y: number, z: number, w: number, h: number, d: number, color: number, shade = 1) {
    const l=x-w/2, r=x+w/2, a=y-h/2, b=y+h/2, f=z+d/2, k=z-d/2;
    this.face([l,a,f],[r,a,f],[r,b,f],[l,b,f],color,shade);
    this.face([r,a,k],[l,a,k],[l,b,k],[r,b,k],color,shade*.77);
    this.face([l,a,k],[l,a,f],[l,b,f],[l,b,k],color,shade*.52);
    this.face([r,a,f],[r,a,k],[r,b,k],[r,b,f],color,shade*.71);
    this.face([l,b,f],[r,b,f],[r,b,k],[l,b,k],color,shade*1.3);
    this.face([l,a,k],[r,a,k],[r,a,f],[l,a,f],color,shade*.43);
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.points,3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors,3));
    if (this.uvs.length) geometry.setAttribute('uv',new Float32BufferAttribute(this.uvs,2));
    geometry.setIndex(this.indices);
    return geometry;
  }

  mount(parent: Object3D, name: string, map?: Texture, glass = false) {
    const material = new MeshBasicMaterial({
      map: map ?? null, vertexColors: true, side: glass ? FrontSide : DoubleSide, toneMapped: false,
      transparent: glass, depthWrite: !glass, fog: false,
    });
    const mesh = new Mesh(this.geometry(), material);
    mesh.name = name;
    parent.add(mesh);
  }
}

function texture(w: number, h: number, draw: (c: Paint, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// The acoustic boards run down the length of the hall. Wider, laminated
// grain follows the arc on the individual ribs. Both repeat in real metres.
function cedar(boards: boolean) {
  return texture(512, boards ? 512 : 128, (c,w,h) => {
    const rand = randomSource(boards ? 142 : 314);
    const n = boards ? 16 : 7;
    const t = h/n;
    c.fillStyle = '#552d22';
    c.fillRect(0,0,w,h);
    for (let i=0; i<n; i++) {
      const y = i*t;
      const grain = c.createLinearGradient(0,y,0,y+t);
      grain.addColorStop(0,boards ? '#613526' : '#bf6838');
      grain.addColorStop(boards ? .19 : .055,boards ? '#ce7640' : '#ed9e5f');
      grain.addColorStop(.28,boards ? '#e99951' : '#f4af69');
      grain.addColorStop(1,boards ? '#a35430' : '#e49352');
      c.fillStyle = grain;
      c.fillRect(0,y,w,t);
      c.fillStyle = 'rgba(75,32,26,' + rand()*.17 + ')';
      c.fillRect(0,y,w,t);
      for (let j=0; j<11; j++) {
        const x = rand()*w, v = y + rand()*t;
        c.beginPath();
        c.moveTo(x,v);
        c.bezierCurveTo(x+39,v+2,x+56,v-2,x+60+rand()*158,v+.65);
        c.strokeStyle = j%3 ? '#69351c39' : '#ffdbb336';
        c.lineWidth = .4+rand();
        c.stroke();
      }
      if (boards) {
        c.fillStyle = '#40251b';
        c.fillRect(0,y,w,3.6);
        c.fillStyle = '#ffcea059';
        c.fillRect(0,y+5,w,1.75);
      }
    }
    const glow = boards ? c.createLinearGradient(0,0,w,0) : c.createLinearGradient(0,0,0,h);
    glow.addColorStop(0,boards ? '#55251889' : '#49241994');
    glow.addColorStop(.14,boards ? '#ffa86c56' : '#9e482838');
    glow.addColorStop(.49,'#8c492411');
    glow.addColorStop(.86,boards ? '#ffaf6952' : '#ffc98b5b');
    glow.addColorStop(1,boards ? '#512b238c' : '#fff0cdae');
    c.fillStyle = glow;
    c.fillRect(0,0,w,h);
  });
}

// Arc parameter runs from one vertical springing to the opposite one.
// Offset the soffit radially to meet the pier flush at the springing.
function rib(x: number, t: number, depth = 0, cheek = 0): Point {
  const c = Math.cos(t);
  return [x + cheek*(.43-.13*c), eave + (rise-depth*.88)*c,
    (span-depth*.9)*Math.sin(t)];
}

function vault(parent: Object3D, grain: Texture) {
  const cladding = new Batch(), timber = new Batch(), trim = new Batch();
  const segments = 52;
  let v = 0;
  for (let k=0; k<segments; k++) {
    const a = Math.PI * (k/segments-.5), b = a + Math.PI/segments;
    const p = rib(0,a), q = rib(0,b);
    const next = v + Math.hypot(q[1]-p[1],q[2]-p[2])/3.85;
    const edge = 0xffe1be;
    cladding.face(rib(-length,a), rib(length,a), rib(length,b), rib(-length,b),
      edge, .85+.14*Math.cos(a), edge, [-length/bay,v,length/bay,next]);
    for (let i=-4; i<=4; i++) {
      const x = i*bay;
      const arc = (t: number, depth: number, side: number) => rib(x,t,depth,side);
      for (const s of sides) {
        timber.face(arc(a,1,s),arc(b,1,s),arc(b,0,s),arc(a,0,s),
          0xfff7ee, s<0 ? .97 : .83, 0xfff7ee, [v,0,next,1]);
        trim.face(arc(a,.93,s*1.01),arc(b,.93,s*1.01),
          arc(b,.84,s*1.01),arc(a,.84,s*1.01),0xffd3a0);
      }
      trim.face(arc(a,1,-1),arc(b,1,-1),arc(b,1,1),arc(a,1,1),0xb56635,1,0xe79351);
      trim.face(arc(a,1.006,-.43),arc(b,1.006,-.43),
        arc(b,1.006,.43),arc(a,1.006,.43),0xf8b374);
      trim.face(arc(a,1.014,-.19),arc(b,1.014,-.19),
        arc(b,1.014,.19),arc(a,1.014,.19),light);
    }
    v = next;
  }
  for (const z of [0,-9.85,9.85,-16.38,16.38]) {
    const h = roofHeight(z);
    trim.block(0,h-.27,z,length*2,.61,.39,0xbd6739);
    trim.block(0,h-.59,z,length*2,.055,.25,0xffc58f);
    trim.block(0,h-.63,z,length*2,.033,.09,light);
  }
  cladding.mount(parent,'Pavilion · slatted cedar soffit',cedar(true));
  timber.mount(parent,'Pavilion · laminated arch ribs',grain);
  trim.mount(parent,'Pavilion · cove lights and purlins');
}

function roofHeight(z: number) {
  return eave + rise*Math.sqrt(Math.max(0,1-(z/span)**2));
}

// Each row of four floodlights points inwards and down. The rig follows a
// tangent to the court so the reflectors read from the sideline and baseline.
function floodlights(parent: Object3D) {
  const rig = new Batch();
  for (const sx of sides) for (const sz of sides) for (const column of [1.5,3.5]) {
    const x = sx*bay*column, z = sz*11.05;
    const point = (u: number, y: number, d=0): Point =>
      [x + .8*u - .6*sx*d, y, z - sx*sz*.6*u - .8*sz*d];
    const bar = (l: number, r: number, a: number, b: number, w: number, d=0) => {
      rig.face(point(l,a,d),point(r,b,d),point(r,b+w,d),point(l,a+w,d),steel);
      rig.face(point(l,a,d),point(r,b,d),point(r,b,d-.09),point(l,a,d-.09),shadow);
    };
    for (const s of sides) {
      const [tx,,tz] = point(s*1.45,0);
      const h = roofHeight(tz)-13.35;
      rig.block(tx,13.36+h/2,tz,.086,h,.086,steel);
      bar(-1.91,1.91,13.12,13.12,.08,s*.17);
    }
    bar(-1.91,1.91,13.47,13.47,.072);
    for (let i=0; i<10; i++) {
      const a = i%2 ? 13.47 : 13.12;
      bar(i*.37-1.85,i*.37-1.48,a,26.59-a,.058);
    }
    for (let i=0; i<4; i++) {
      const u = (i-1.5)*.91;
      const p = (a: number,b: number,d: number) => point(u+a,12.63+.7*b-.714*d,.714*b+.7*d);
      function panel(w: number, h: number, d: number, color: number) {
        rig.face(p(-w,-h,d),p(w,-h,d),p(w,h,d),p(-w,h,d),color);
      }
      rig.block(...point(u,13.015),.124,.36,.15,shadow);
      for (const s of sides) {
        rig.face(p(.409*s,-.35,-.22),p(.409*s,.35,-.22),p(.409*s,.35,.21),p(.409*s,-.35,.21),steel);
        rig.face(p(-.41,.35*s,-.22),p(.41,.35*s,-.22),p(.41,.35*s,.21),p(-.41,.35*s,.21),shadow);
      }
      panel(.41,.35,-.22,steel);
      panel(.41,.35,.212,shadow);
      panel(.35,.29,.22,0xbab9b5);
      panel(.301,.25,.23,0xfff6e6);
    }
  }
  rig.mount(parent,'Pavilion · suspended floodlight trusses');
}

function glazing() {
  return texture(512,256,(c,w,h) => {
    const tint = c.createLinearGradient(0,0,0,h);
    tint.addColorStop(0,'#23518045');
    tint.addColorStop(.22,'#abd8fb18');
    tint.addColorStop(.8,'#89b8ed0b');
    tint.addColorStop(1,'#20365336');
    c.fillStyle = tint;
    c.fillRect(0,0,w,h);
    c.transform(1,0,-.68,1,0,0);
    for (const x of [-440,72,584]) {
      c.fillStyle = '#c2edff10';
      c.fillRect(x,0,37,h);
      c.fillRect(x+48,0,5,h);
      c.fillStyle = '#fff4db0c';
      c.fillRect(x+265,0,19,h);
    }
  });
}

// Curved knee braces grow out of each pier below the springing. Keep
// these structural members with their wall when that gallery cuts away.
function brace(frame: Batch, timber: Batch, x: number) {
  const point = (t: number, side: number, d: number): Point => [
    x + side*(.38-.082*t),
    4.19+14.16*t+7*t*t-8.56*t*t*t - .58*t*d,
    .32+.59*t+9*t*t + (.31+.27*t)*d,
  ];
  for (let j=0; j<14; j++) {
    const a=j/14, b=(j+1)/14;
    frame.face(point(a,-1,1),point(b,-1,1),point(b,1,1),point(a,1,1),
      0xe09a5b,1,0xf9b575);
    frame.face(point(a,-1,-1),point(b,-1,-1),point(b,1,-1),point(a,1,-1),0x713a27);
    for (const s of sides) {
      timber.face(point(a,s,1),point(b,s,1),point(b,s,-1),point(a,s,-1),
        0xffecd9,s>0 ? .97 : .86,0xfff5ec,[4.8*a,0,4.8*b,1]);
      frame.face(point(a,1.016*s,.81),point(b,1.016*s,.81),
        point(b,1.016*s,.94),point(a,1.016*s,.94),0xffd096);
    }
    frame.face(point(a,-.22,1.018),point(b,-.22,1.018),
      point(b,.22,1.018),point(a,.22,1.018),light);
  }
}

// Local +Z points into the venue. Extend the foot of each rib to the
// promenade and pick out the bolted shoe against the backlit window.
function pier(frame: Batch, timber: Batch, x: number) {
  brace(frame,timber,x);
  const foot = 3, knee = eave;
  const front = (s: number,y: number,z: number): Point => [x+s*.43,y,z];
  frame.face(front(-1,foot,.57),front(1,foot,.57),front(1,knee,.9),front(-1,knee,.9),
    0xb56c40,1,0xf1a265);
  for (const s of sides) {
    frame.face(front(s,foot,.012),front(s,foot,.57),front(s,knee,.9),front(s,knee,.012),
      0x713b29,1,0xba693c);
    frame.face(front(s,foot,.58),front(.88*s,foot,.58),
      front(.88*s,knee,.91),front(s,knee,.91),0x9c512b);
    frame.face(front(.78*s,4,.626),front(.59*s,4,.626),
      front(.59*s,knee,.92),front(.78*s,knee,.92),0xffd6a5,1,0xfab678);
    frame.block(x+s*.33,3.89,.32,.106,1.78,.71,steel);
    for (const y of [3.65,4.09,4.53]) frame.block(x+s*.33,y,.69,.081,.081,.052,0x9babaf);
  }
  frame.block(x,3.37,.29,1.01,.75,.82,shadow);
  frame.block(x,3.72,.31,1.04,.085,.84,0x718491);
  frame.block(x,3.97,.623,.51,.18,.125,steel);
  frame.block(x,4.08,.644,.4,.055,.08,light);
}

function windowWall(parent: Object3D, end: boolean, pane: Texture, grain: Texture) {
  const frame = new Batch(), glass = new Batch(), timber = new Batch();
  const half = end ? span : length;
  const count = end ? 8 : 12;
  const jamb = (i: number) => end ? i*span/count : i===count || i===-count ? Math.sign(i)*length : i*bay/3;
  const height = (x: number) => end ? roofHeight(x) : eave;
  frame.block(0,1.79,-.045,2*half,3.58,.168,fir);
  frame.block(0,3.54,.08,2*half,.25,.29,0x834831);
  frame.block(0,3.69,.105,2*half,.076,.35,0xda8850);
  frame.block(0,3.61,.207,2*half,.053,.067,light);
  for (let i=-count; i<=count; i++) {
    const x = jamb(i), h = height(x);
    const wide = end ? i%4===0 : i%3===0;
    const w = wide ? .166 : .098;
    frame.block(x,(h+3.6)/2,.034,w,h-3.6,.165,steel);
    frame.block(x+w*.25,(h+3.6)/2,.125,w*.32,h-3.6,.027,0x567188);
    if (!end && wide) pier(frame,timber,i*bay/3);
    if (i===count) continue;
    const r = jamb(i+1);
    const seam = (u: number) => (u+half)/12.5;
    // Extra end subdivisions keep the head of the glass tight to the vault.
    const pieces = end ? 4 : 1;
    for (let j=0; j<pieces; j++) {
      const l = x+(r-x)*j/pieces, b = x+(r-x)*(j+1)/pieces;
      glass.face([l,3.6,0],[b,3.6,0],[b,height(b),0],[l,height(l),0],
        0xffffff,1,0xffffff,[seam(l),.01,seam(b),.99]);
    }
  }
  const rail = end ? 10.53 : 8.83;
  frame.block(0,rail,.048,half*2,.112,.144,steel);
  frame.block(0,rail+.05,.108,half*2,.03,.049,0x69849c);
  if (!end) {
    frame.block(0,eave-.52,.1,half*2,1.15,.234,0x85432d);
    frame.block(0,eave-.97,.231,half*2,.19,.222,0xcf7640);
    frame.block(0,eave-1.04,.31,half*2,.06,.125,light);
    timber.mount(parent,'Pavilion · curved glulam braces',grain);
  }
  frame.mount(parent,'Pavilion · steel glazing bars and cedar piers');
  glass.mount(parent,'Pavilion · reflected skylight',pane,true);
}

// Overlapping branch fans keep a broken evergreen silhouette in profile.
// One fir geometry is shared by the four independently hidden groves.
function evergreen() {
  const tree = new Batch(), rand = randomSource(3760);
  tree.block(0,.29,0,.038,.59,.038,0x493832);
  for (let i=0; i<8; i++) {
    const t = i*Math.PI/4, r = .127;
    tree.triangle([r*Math.cos(t),.23,r*Math.sin(t)],
      [r*Math.cos(t+.786),.23,r*Math.sin(t+.786)],[0,1,0],0x143e44);
  }
  for (let j=0; j<38; j++) {
    const t = j/38, angle = j*2.4 + .38*rand();
    const c = Math.cos(angle), s = Math.sin(angle);
    const r = (.024 + .194*(1-t)**.78)*(.82+.28*rand());
    const y = .32+.68*t;
    const point = (u: number, v: number, drop: number): Point =>
      [r*(u*c-v*s), y-.53*r*u-drop, r*(u*s+v*c)];
    const root: Point = [0,y+.03,0], tip = point(1,0,.018);
    const spine = point(.54,0,-.009);
    const shade = .75+.23*c+.15*rand();
    for (const sign of sides) {
      const elbow = point(.49,sign*.35,.017);
      const tooth = point(.83,sign*.32,.038 + rand()*.023);
      const glint = (sign===1 ? 1 : .79)*shade;
      tree.triangle(root,spine,elbow,0x245553,glint);
      tree.triangle(elbow,spine,tooth,0x21534f,glint);
      tree.triangle(spine,tooth,tip,j%3 ? 0x307166 : 0x458270,glint);
      tree.triangle(root,elbow,tooth,0x13383e,shade);
      tree.triangle(tooth,tip,point(.53,0,.053),0x123e42,shade);
    }
  }
  return tree.geometry();
}

function grove(parent: Object3D, end: boolean, tree: BufferGeometry, material: MeshBasicMaterial, seed: number) {
  const rand = randomSource(seed);
  const half = end ? span : length;
  const placements: Point[] = [];
  for (const side of sides) {
    const heights = side>0 ? [3.7,6.2,4.8,9.6,11.4] : [4.9,8.1,5.7,10.3,8.4];
    for (let i=0; i<heights.length; i++) {
      const x = half*((side>0 ? .46 : .37)+i*.146)+rand()*1.27;
      placements.push([side*x,heights[i]+rand()*1.44,-2.7-5*rand()]);
    }
    for (let i=0; i<3; i++) {
      const x = half*(.49+.29*i)+rand();
      placements.push([side*x,3.6+rand()*4.5,-9.6-rand()*3.3]);
    }
  }
  const trees = new InstancedMesh(tree,material,placements.length);
  const matrix = new Matrix4();
  for (const [i,[x,h,z]] of placements.entries()) {
    const w = h*(.85+.25*rand());
    matrix.makeRotationY(rand()*6.28).scale(new Vector3(w,h,w));
    trees.setMatrixAt(i,matrix.setPosition(x,2.33,z));
    const sky = z < -9 ? new Color(.9,1.15,1.82) : new Color(0xe5f5ff);
    trees.setColorAt(i,sky.multiplyScalar(.87+.26*rand()));
  }
  trees.name = 'Pavilion · lakeshore Douglas firs';
  parent.add(trees);
}

function horizon(land: Batch) {
  const rand = randomSource(37633);
  const polar = (a: number,y: number,r: number): Point => [r*Math.cos(a),y,r*Math.sin(a)];
  const sky = [[-4,0xc5d1e8],[13,0xe4d0de],[22,0x93b9f9],[43,0x468bdd],[95,0x325da1]];
  const circle = 2*Math.PI;
  for (let i=0; i<56; i++) {
    const a = i*circle/56, b=(i+1)*circle/56;
    for (let j=1; j<sky.length; j++) {
      const [h,c] = sky[j-1], [top,tint] = sky[j];
      land.face(polar(a,h,159),polar(b,h,159),polar(b,top,159),polar(a,top,159),c,1,tint);
    }
  }
  // Wispy horizontal cloud banks separated from the ridges by a mist band.
  for (let n=0; n<43; n++) {
    const a = rand()*circle, y = 14+rand()*25;
    const width = .11+rand()*.36, h = 1.26+rand()*3.6;
    const low = y>28 ? 0x80b3e8 : 0xc0cced;
    const high = y>28 ? 0x649de1 : 0x8aaae6;
    const cloud = (j: number,u: number) => polar(a+j*width/10,y+u,151+n*.121);
    let edge = 0;
    for (let i=0; i<10; i++) {
      const next = Math.sin((i+1)*Math.PI/10)*h*(.62+.42*rand());
      land.face(cloud(i,0),cloud(i+1,0),cloud(i+1,next),cloud(i,edge),low,1,high);
      edge = next;
    }
  }
  for (let layer=0; layer<3; layer++) {
    const profile = (a: number) => {
      const ridge = Math.max(0,-Math.sin(4*a+.17*layer));
      return 11-2.5*layer + ridge*(15-2.1*layer)
        + 1.58*Math.sin(a*13+layer) + .48*Math.sin(a*37+1.8*layer) + .33*Math.cos(108*a);
    };
    const tint = [0x7199c8,0x507ca5,0x335e7c][layer];
    const mist = [0xbad2ed,0xabc8de,0x749cb2][layer];
    const ridge = (a: number,y: number) => polar(a,y,140-16*layer+3.8*Math.sin(7*a));
    for (let j=0; j<360; j++) {
      const a = circle*j/360, b = circle*(j+1)/360;
      const l = profile(a), r = profile(b);
      land.face(ridge(a,1.4),ridge(b,1.4),ridge(b,r),ridge(a,l),mist,1,tint);
      if (layer===0) continue;
      for (let k=0; k<3; k++) {
        const u = (k+rand())/3, t = a+(b-a)*u, h = l+(r-l)*u;
        land.triangle(ridge(t-.005,h-.36),ridge(t+.005,h-.36),
          ridge(t,h+.25+rand()*1.65),tint,.94+rand()*.12);
      }
    }
  }
}

function offices() {
  return texture(512,512,(c,w,h) => {
    const rand = randomSource(3638);
    for (let i=0; i<4; i++) {
      const x = w*i/4;
      const glass = c.createLinearGradient(0,0,0,h);
      glass.addColorStop(0,['#3469a2','#2d5888','#5284ae','#395c99'][i]);
      glass.addColorStop(.55,['#2e5792','#5482b0','#325886','#4077a8'][i]);
      glass.addColorStop(1,'#6c93ae');
      c.fillStyle = glass;
      c.fillRect(x,0,w/4,h);
      const columns = [7,5,8,6][i], floors = [18,15,21,17][i];
      const dx = w/4/columns, dy = h/floors;
      for (let j=0; j<floors; j++) {
        const y = dy*j;
        c.fillStyle = '#1d385d92';
        c.fillRect(x,y,w/4,dy*.16);
        const occupied = rand()>.76;
        for (let k=0; k<columns; k++) {
          const lit = rand();
          c.fillStyle = lit>.79 ? '#ffcdac' : occupied && lit>.28 ? '#bddaf0' :
            lit>.51 ? '#a2cee975' : '#162c5242';
          c.fillRect(x+dx*k+2.4,y+dy*.22,dx-4.6,dy*.46);
        }
      }
    }
  });
}

// The scene is sunk below the promenade. Lake level is just beneath the
// gallery, allowing a sliver of water to remain in the higher camera.
function lakeside(parent: Object3D) {
  const land = new Batch(), city = new Batch(), rand = randomSource(4755);
  horizon(land);
  for (let wall=0; wall<4; wall++) {
    const end = wall%2===0, s = wall<2 ? 1 : -1;
    const p = (u: number,y: number,d: number): Point => end ? [s*d,y,s*u] : [-s*u,y,s*d];
    const front = end ? length : span, half = end ? span : length;
    const strip = (l: number,r: number,a: number,b: number,y: number,c: number,t=c) =>
      land.face(p(l,y,a),p(r,y,a),p(r,y,b),p(l,y,b),c,1,t);
    land.face(p(-half,2.23,front),p(half,2.23,front),p(115,2.23,115),p(-115,2.23,115),
      0x357799,1,0x8fc6e6);
    for (let n=0; n<184; n++) {
      const d = front+4+rand()*43, x = (rand()-.5)*d*1.62;
      strip(x,x+.41+rand()*3.8,d,d+.07+rand()*.18,2.26,rand()>.5 ? 0x8cbbd1 : 0x518bac);
    }
    // The shore curves back under the nearest firs, opening a view of
    // the lake at mid-bay. Fold the wooded bank down to the waterline.
    const coast = (x: number) => {
      const t = Math.min(1,Math.max(0,(Math.abs(x)/half-.13)/.35));
      return front+1.3+t*t*(3-2*t)*(14.32+Math.sin(x*.66)+.62*Math.cos(x*1.47));
    };
    for (let i=-32; i<32; i++) {
      const step = (half+7)/32, x = i*step, r = x+step;
      const d = coast(x), e = coast(r);
      const a = p(x,2.71,d-.43), b = p(r,2.71,e-.43);
      land.face(p(x,2.18,d),p(r,2.18,e),b,a,0x1a3c4b,1,0x637778);
      land.face(a,b,p(r,3.43,front),p(x,3.43,front),0x32594c,1,0x173b3a);
      if (Math.abs(x)<half*.19 || rand()>.77) continue;
      const h = .31+rand()*.81, w = .5+rand()*.64;
      const crown = (u: number,y: number,t: number) => p(x+w*u,2.62+y*h,d+t*w-.91);
      const tint = rand()>.47 ? 0x34625b : 0x386e63;
      for (let j=0; j<6; j++) {
        const l = j*Math.PI/3, u = (j+1)*Math.PI/3;
        const point = (v: number,y: number,r: number) => crown(r*Math.cos(v),y,r*Math.sin(v));
        const m = point(l,.73,.71), n = point(u,.73,.71);
        land.face(point(l,0,1),point(u,0,1),n,m,0x1b3b39,.9+.14*Math.cos(l),tint);
        land.triangle(m,n,crown(.16,1.08,.17),0x50836b,.74+.17*Math.cos(l));
      }
      for (let j=0; j<3; j++) {
        const z = d+rand()*3.6;
        strip(x-w*rand(),x+w*rand(),z,z+.12,2.29,0x316377);
      }
    }
    strip(-75,75,69,88,2.37,0x325569);
    land.face(p(-74,2.32,71),p(74,2.32,71),p(74,3.13,71),p(-74,3.13,71),0x254764,1,0x758d9a);
    for (let row=0; row<2; row++) {
      for (let i=0; i<10; i++) {
        const u = 1+i*5.66+row*3.2+rand()*1.21;
        const d = 87-row*12+rand()*2.5;
        const w = 3.9+rand()*1.8, depth = 3.34+rand()*2.7;
        const height = [12.8,16.4,15.3,24.3,14.4,20.6,17.2,22.4,14.8,12.2][i];
        const h = height*(row ? .62 : .88)+rand()*3.5;
        const style = (i+wall+2*row)%4;
        const l = u-w/2, r = u+w/2, back = d+depth;
        const uv: Rect = [(style+.018)/4,.01,(style+.982)/4,.99];
        city.face(p(l,2.38,d),p(r,2.38,d),p(r,h,d),p(l,h,d),0xe2efff,1,0xffffff,uv);
        for (const x of [l,r]) {
          city.face(p(x,2.38,d),p(x,2.38,back),p(x,h,back),p(x,h,d),0xd5e8fa,.58,0xc9e3ff,uv);
        }
        const box = (y: number,width: number,tall: number,deep: number,color: number) =>
          land.block(...p(u,y,d+depth/2),end ? deep : width,tall,end ? width : deep,color);
        box(h,w+.09,.32,depth+.09,0x385576);
        if (style!==3) box(h+.44,w*.65,.74,depth*.66,0x446588);
        if (style===1 || style===2) {
          box(h+.83,w*.66,.08,depth*.67,0x91c3e1);
          if (height>17) box(h+1.47,.086,1.39,.086,0x56708f);
        }
        for (let k=0; k<7; k++) {
          const z = 68.8-rand()*17, x = u*(z/68);
          strip(x-rand()*1.6,x+rand()*2.2,z,z+rand()*.49,2.28,k===0 ? 0xb7ceca : 0x5787ad);
        }
      }
    }
  }
  land.mount(parent,'Pavilion · high clouds, fir ridges and lake');
  city.mount(parent,'Pavilion · two rows of lakefront offices',offices());
}

// One matte charcoal pot, sized for grouping at the ends of the press row.
export function pavilionPlanter(parent: Object3D, x: number, y: number, z: number, scale=1): void {
  const pot = new Batch();
  const point = (a: number,r: number,h: number,d=0): Point => [
    x + scale*(r*Math.cos(a)-d*Math.sin(a)), y + scale*h,
    z + scale*(r*Math.sin(a)+d*Math.cos(a)),
  ];
  for (let i=0; i<12; i++) {
    const a=i*Math.PI/6, b=(i+1)*Math.PI/6, lit=.88+.33*Math.sin(a+.37);
    const band = (r: number,t: number,h: number,u: number,c: number,k=c) =>
      pot.face(point(a,r,h),point(b,r,h),point(b,t,u),point(a,t,u),c,lit,k);
    pot.triangle([x,y+.003,z],point(a,.245,.003),point(b,.245,.003),shadow);
    band(.163,.181,.003,.053,0x151e26);
    band(.181,.237,.052,.315,0x29303b,0x58636b);
    band(.237,.243,.315,.333,0x202c36);
    band(.243,.245,.333,.364,0x475460);
    band(.245,.208,.364,.365,0x79878b);
    pot.triangle(point(a,.208,.364),point(b,.208,.364),[x,y+.354*scale,z],0x2a2022);
  }
  const rand = randomSource(127 + Math.floor(197*x+751*z));
  for (let i=0; i<23; i++) {
    const angle = i*2.399+rand()*.4;
    const inner = i/23, h = .29+.312*inner+.062*rand();
    const reach = (.52-.29*inner)*(.84+.2*rand());
    const tint = [0x639348,0x488540,0x86aa56,0x538f47,0x79a94f][i%5];
    const blade = (t: number, side: number) => {
      const w = Math.sin(t*Math.PI)**.8 * .081;
      const lift = h*(1.76*t-1.09*t*t+.26*t*inner);
      return point(angle,.033+reach*t,.36+lift-Math.abs(side)*w*.33,w*side+.028*t*t);
    };
    for (const s of sides) {
      const lit = s<0 ? .67 : 1.12;
      pot.triangle(blade(0,0),blade(.34,0),blade(.34,s),0x326335,lit);
      pot.face(blade(.34,0),blade(.34,s),blade(.69,s),blade(.69,0),tint,lit,0x91be5d);
      pot.triangle(blade(.69,s),blade(.69,0),blade(1,0),tint,lit);
    }
  }
  pot.mount(parent,'Pavilion · ceramic planter and ferns');
}

// Frame the single existing mouth. The lower edge of the glulam header
// stays above the specified clearance until it meets the two jambs.
export function pavilionTunnel(root: Object3D, width: number, height: number, zFront: number): void {
  const entry = new Batch(), half = width/2;
  for (const s of sides) {
    const column = (x: number,y: number,z: number,w: number,h: number,d: number,color: number) =>
      entry.block(s*(half+x),y,zFront+z,w,h,d,color);
    column(.372,height/2,.165,.733,height,.33,fir);
    column(.378,.135,.225,.75,.27,.438,steel);
    column(.378,.275,.229,.75,.051,.451,0x71818b);
    column(.085,(height+.18)/2,.33,.147,height-.4,.094,shadow);
    column(.085,(height+.18)/2,.389,.062,height-.49,.038,light);
    for (let i=0; i<5; i++) {
      const x = .232+i*.108;
      column(x,(height+.31)/2,.37,.09,height-.31,.168,i%2 ? 0xbc6d3e : 0xd4854e);
      column(x-.029,(height+.31)/2,.46,.021,height-.32,.02,0xe79a5b);
    }
    // Side sconces sit inside the reveal, independent of the doors.
    for (const depth of [.94,3.22,5.52]) {
      column(-.03,1.66,-depth,.077,.98,.281,steel);
      column(-.08,1.68,-depth,.062,.752,.179,0xe9ad79);
      column(-.12,1.68,-depth,.034,.697,.128,light);
    }
  }
  const arch = (x: number,t: number,z: number): Point => {
    const a = (x/half)**2;
    return [x,height + .24-.23*a + (.365-.092*a)*t,zFront+z];
  };
  for (let i=0; i<28; i++) {
    const l = (i/14-1)*(half+.736), r = ((i+1)/14-1)*(half+.736);
    const strip = (t: number,u: number,z: number,c: number,k=c) =>
      entry.face(arch(l,t,z),arch(r,t,z),arch(r,u,z),arch(l,u,z),c,1,k);
    entry.face([l,height,zFront+.02],[r,height,zFront+.02],arch(r,0,.02),arch(l,0,.02),fir,1,shadow);
    entry.face(arch(l,0,0),arch(r,0,0),arch(r,0,.48),arch(l,0,.48),0x5a3529,1,0xb66c43);
    entry.face(arch(l,1,0),arch(r,1,0),arch(r,1,.48),arch(l,1,.48),0x8b492e,1,0xe89654);
    strip(0,1,.48,0xe29255,0xa25835);
    strip(0,.15,.498,0xfcc58f);
    strip(.15,.29,.505,light);
    strip(.38,.43,.497,0xa44e2b);
    strip(.73,.79,.497,0x98522b);
    strip(.91,1,.5,0xe7a36c);
  }
  entry.mount(root,'Pavilion · curved cedar canopy and tunnel lights');
}

export function pavilionShell(root: Object3D, _accent?: Color): void {
  const roof = new Group();
  roof.name = 'Pro roof';
  root.add(roof);
  const grain = cedar(false);
  vault(roof,grain);
  floodlights(roof);
  const pane = glazing(), tree = evergreen();
  const needles = new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false,fog:false});
  for (const axis of ['x','z'] as const) for (const s of sides) {
    const end = axis==='x', distance = end ? length : span;
    const wall = fanBank(root,axis,s*(distance-.15));
    wall.name = 'Pavilion · glass wall ' + axis + s;
    wall.position[axis] = s*distance;
    wall.rotation.y = end ? -s*Math.PI/2 : s>0 ? Math.PI : 0;
    windowWall(wall,end,pane,grain);
    grove(wall,end,tree,needles,(end ? 5111 : 3889)+s*97);
  }
  lakeside(root);
}
