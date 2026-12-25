import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type Object3D, SRGBColorSpace, Vector3,
} from 'three';
import { fanBank } from './arenaFans';

const halfX = 25.3, halfZ = 20.05, deck = 14.4;
const iron = 0x272932, shadow = 0x12131c, rim = 0x55535a, opal = 0xffe4cd;
type Point = [number, number, number];

// One mipmapped sheet for the running bond, dusk glass and plain infill.
// The half pools at each edge of the masonry meet under the column lamps.
function foundryMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  let seed = 5829;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  rect(0, 0, 1024, 1024, '#ffffff');
  c.save();
  c.beginPath();
  c.rect(0, 0, 520, 1024);
  c.clip();
  rect(0, 0, 520, 1024, '#38252a');
  const clay = ['#8c4c3b','#803e31','#884837','#733c35','#9a5440','#773e37','#793f36'];
  for (let j = 0; j < 86; j++) {
    const y = j * 12;
    for (let i = -1; i < 17; i++) {
      const x = i * 32 + (j % 2) * 16 + random() * 1.5;
      rect(x, y, 30.5, 10.4, clay[Math.floor(random() * clay.length)]);
      rect(x, y, 30, 1.5, '#fcb99143');
      rect(x + 1, y + 8, 29, 2.6, '#301c254b');
      if (random() < .52) rect(x + random() * 9, y + 2, 9 + random() * 11, 2, '#edaf8932');
      if (random() < .26) rect(x + random() * 24, y, 2 + random() * 6, 3, '#3d2328a1');
    }
  }
  // Water staining, old lime deposits and soot below the steelwork.
  for (let i = 0; i < 82; i++) {
    const x = random() * 520, y = random() * 860;
    const stain = c.createLinearGradient(0, y, 0, y + 95);
    stain.addColorStop(0, i % 4 ? '#20172330' : '#eab69e22');
    stain.addColorStop(1, '#24171f00');
    rect(x, y, 6 + 36 * random(), 100, stain);
  }
  const soot = c.createLinearGradient(0, 0, 0, 1024);
  soot.addColorStop(0, '#0e101be1');
  soot.addColorStop(.32, '#1b111f8c');
  soot.addColorStop(.63, '#1c142047');
  soot.addColorStop(.77, '#150d1c90');
  soot.addColorStop(1, '#0d0d16ea');
  rect(0, 0, 520, 1024, soot);
  for (const x of [4, 516]) {
    c.save();
    c.translate(x, 1020 - 5.6 / deck * 1016);
    c.scale(1, 1.32);
    const pool = c.createRadialGradient(0, 10, 2, 0, 34, 130);
    pool.addColorStop(0, '#ffe4b3d7');
    pool.addColorStop(.23, '#ff9942bc');
    pool.addColorStop(.63, '#f367323f');
    pool.addColorStop(1, '#f1623100');
    c.globalCompositeOperation = 'screen';
    rect(-145, -110, 290, 288, pool);
    c.restore();
  }
  c.restore();

  // A hazy industrial riverfront, softened behind the old rolled glass.
  c.save();
  c.translate(528, 8);
  c.beginPath();
  c.rect(0, 0, 488, 576);
  c.clip();
  const sky = c.createLinearGradient(0, 0, 0, 576);
  sky.addColorStop(0, '#4b485f');
  sky.addColorStop(.48, '#98617a');
  sky.addColorStop(.81, '#cf7f70');
  sky.addColorStop(.94, '#e79a78');
  sky.addColorStop(1, '#b96559');
  rect(0, 0, 488, 576, sky);
  for (let i = 0; i < 40; i++) {
    const x = random() * 480, y = 60 + random() * 400;
    c.fillStyle = i % 3 ? '#f7c6b416' : '#57375516';
    c.beginPath();
    c.ellipse(x, y, 20 + random() * 120, 2 + random() * 11, -.08, 0, Math.PI * 2);
    c.fill();
  }
  for (let x = -10; x < 488; x += 22) {
    const y = 490 + random() * 65;
    rect(x, y, 23, 92, '#52364f71');
    rect(x + 4, y - 8, 11, 8, '#52364f71');
    if (random() > .76) rect(x + 8, y - 73, 4, 65, '#52364f53');
  }
  for (let i = 0; i < 42; i++) {
    rect(random() * 488, 0, 2 + random() * 4, 576, i % 2 ? '#48284209' : '#ffdfcb0a');
  }
  c.restore();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

// One batch of shaded hardware per cutaway. +Z is into the room on all walls.
class Hardware {
  private pieces: { matrix: Matrix4; color: number }[] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, pitch = 0) {
    const matrix = new Matrix4().makeRotationX(pitch).scale(new Vector3(w, h, d)).setPosition(x, y, z);
    this.pieces.push({ matrix, color });
  }

  install(parent: Object3D) {
    const geometry = new BoxGeometry();
    const n = geometry.getAttribute('normal'), face: number[] = [];
    for (let i = 0; i < n.count; i++) {
      const k = n.getY(i) > .5 ? 1.49 : n.getY(i) < -.5 ? .49 : .79 + n.getZ(i) * .21 - n.getX(i) * .15;
      face.push(k, k, k * (n.getY(i) > .5 ? 1.12 : 1));
    }
    geometry.setAttribute('color', new Float32BufferAttribute(face, 3));
    const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), this.pieces.length);
    mesh.name = 'Foundry steel and fittings';
    const tint = new Color();
    this.pieces.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setHex(color));
    });
    parent.add(mesh);
  }
}

class Panels {
  private points: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];

  // Clockwise from bottom left as seen from outside. Two top heights
  // let glass run continuously to a curved head without distorting the image.
  quad(a: Point, b: Point, c: Point, d: Point, tint: number,
       left = 768, bottom = 880, right = left, top = bottom, topRight = top) {
    const first = this.points.length / 3;
    this.points.push(...a, ...b, ...c, ...d);
    const { r, g, b: blue } = new Color(tint);
    for (let i = 0; i < 4; i++) this.colors.push(r, g, blue);
    this.uv.push(left/1024, 1-bottom/1024, right/1024, 1-bottom/1024,
      right/1024, 1-topRight/1024, left/1024, 1-top/1024);
    this.indices.push(first, first+1, first+2, first, first+2, first+3);
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    return g;
  }
}

// Spun enamel shade, rolled lip, warm reflector and a frosted diffuser.
// Each wall and the roof instance the same shade at a different scale.
function pendant() {
  const lamp = new Panels();
  const rings = [
    [0, -.166, opal], [.17, -.124, opal], [.23, .043, 0xffcc9a], [.49, .07, 0xd58658],
    [.54, .012, 0x3c383e], [.54, .071, 0x191a22], [.51, .087, 0x39383e],
    [.38, .28, 0x48464a], [.205, .375, 0x28282e], [.145, .375, 0x31313a],
    [.145, .57, 0x49474d], [.075, .60, 0x29272d], [.075, .66, 0x29272d],
  ];
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6, b = (j+1) * Math.PI / 6;
    const point = (i: number, t: number): Point => [rings[i][0]*Math.cos(t), rings[i][1], rings[i][0]*Math.sin(t)];
    for (let i = 0; i < rings.length-1; i++) {
      const k = i < 4 ? 1 : .78 + .26*Math.cos(a) + (j === 5 || j === 10 ? .76 : 0);
      lamp.quad(point(i,a), point(i,b), point(i+1,b), point(i+1,a),
        new Color(rings[i][2]).multiplyScalar(k).getHex());
    }
  }
  return lamp.geometry();
}

function hang(parent: Object3D, shade: BufferGeometry, sites: Point[], scale: number) {
  const m = new MeshBasicMaterial({ side: DoubleSide, vertexColors: true, toneMapped: false });
  const lights = new InstancedMesh(shade, m, sites.length);
  lights.name = 'Foundry enamel lamps';
  const matrix = new Matrix4().makeScale(scale, scale, scale);
  sites.forEach((p, i) => lights.setMatrixAt(i, matrix.setPosition(...p)));
  parent.add(lights);
}

function factoryWindow(p: Panels, steel: Hardware, x: number, w: number, height: number, index: number) {
  const sill = 4.19, rise = height * .16, spring = sill + height - rise;
  const cols = w > 4 ? 8 : 6, rows = Math.round((height-rise) / .65);
  const head = (t: number) => spring + rise * (1 - (2*t-1)**2);
  const glass = [0xfffaff, 0xf1e8fb, 0xe1e0eb, 0xf9eef2, 0xfff8f4];
  for (let j = 0; j < cols; j++) {
    const l = j / cols, r = (j+1) / cols;
    const a = x + (l-.5)*w, b = x + (r-.5)*w;
    const textureX = (t: number) => 532 + (index*83)%230 + 245 * (index % 2 ? t : 1-t);
    const textureY = (y: number) => 580 - 568 * (y - sill)/height;
    for (let k = 0; k <= rows; k++) {
      const bottom = sill + k*(spring-sill)/rows;
      const next = sill + (k+1)*(spring-sill)/rows;
      const topL = k === rows ? head(l) : next, topR = k === rows ? head(r) : next;
      const tint = glass[(index*7 + j*11 + k*3 + j*k) % glass.length];
      p.quad([a,bottom,.032],[b,bottom,.032],[b,topR,.032],[a,topL,.032],
        tint,textureX(l),textureY(bottom),textureX(r),textureY(topL),textureY(topR));
    }
  }
  // Projecting header bricks and a deep sash cast a dark lip over the glass.
  for (let j = 0; j < 24; j++) {
    const a = j/24, b = (j+1)/24;
    const edge = (t: number, offset: number, z: number): Point =>
      [x + (t-.5) * (w+offset*1.21), head(t)+offset, z];
    p.quad(edge(a,-.065,.17),edge(b,-.065,.17),edge(b,.38,.17),edge(a,.38,.17),shadow);
    p.quad(edge(a,.09,.19),edge(b-.003,.09,.19),edge(b-.003,.355,.19),edge(a,.355,.19),
      [0x864938,0x693b36,0x824536][(j+index)%3]);
    p.quad(edge(a,-.065,.035),edge(b,-.065,.035),edge(b,-.065,.17),edge(a,-.065,.17),iron);
  }
  for (let i = 0; i <= cols; i++) {
    const edge = !i || i === cols, top = head(i/cols);
    steel.box(x+(i/cols-.5)*w,(sill+top)/2,.109,edge ? .164 : i === cols/2 ? .094 : .059,
      top-sill,.145,shadow);
  }
  for (let j = 1; j <= rows; j++) {
    const heavy = j === 2 || j === rows;
    steel.box(x,sill+j*(spring-sill)/rows,.102,w,heavy ? .108 : .056,heavy ? .146 : .072,shadow);
  }
  steel.box(x,sill-.15,.14,w+.48,.27,.30,0x3d2c2d);
  steel.box(x,sill-.025,.19,w+.57,.11,.39,0x967364);
  steel.box(x,sill-.23,.103,w+.41,.12,.216,0x281f26);
}

function flags(p: Panels, steel: Hardware, x: number, accent?: Color) {
  const wine = new Color(0x842235);
  if (accent) wine.lerp(accent, .15);
  const cream = new Color(0xe3baa0);
  steel.box(x,8.56,.4,4.18,.092,.092,rim);
  for (const s of [-1,1]) steel.box(x+s*2,8.56,.20,.079,.084,.40,iron);
  for (const j of [-1,0,1]) {
    const mid = x+j*1.32, tip = 4.70 + Math.abs(j)*.34;
    const fabric = j ? wine : cream, piping = j ? cream : wine;
    const edge = (u: number, y: number): Point =>
      [mid + u*(.51+.05*(y-tip)/(8.5-tip)),y,.44+.065*Math.cos(u*6.6+j)];
    const low = (u: number) => tip + .48*Math.abs(u);
    const folds = [-1,-.912,-.72,-.34,0,.34,.72,.912,1];
    for (let k = 1; k < folds.length; k++) {
      const a = folds[k-1], b = folds[k];
      const base = k === 1 || k === folds.length-1 ? piping : fabric;
      const tint = base.clone().multiplyScalar(.82+.144*Math.cos(k*1.8+j)).getHex();
      p.quad(edge(a,low(a)),edge(b,low(b)),edge(b,low(b)+.074),edge(a,low(a)+.074),piping.getHex());
      p.quad(edge(a,low(a)+.074),edge(b,low(b)+.074),edge(b,8.42),edge(a,8.42),tint);
      p.quad(edge(a,8.42),edge(b,8.42),edge(b,8.5),edge(a,8.5),piping.getHex());
    }
    for (const s of [-1,1]) steel.box(mid+s*.42,8.52,.43,.11,.19,.115,fabric.getHex());
  }
}

function wall(parent: Object3D, long: boolean, map: CanvasTexture, shade: BufferGeometry, accent?: Color) {
  const p = new Panels(), h = new Hardware(), lamps: Point[] = [];
  const last = long ? 4 : 3, span = long ? halfX : halfZ;
  const pitch = span*2 / (2*last+1);
  for (let i = -last; i <= last; i++) {
    const x = i*pitch, a = x-pitch/2, b = x+pitch/2;
    const tint = [0xfffaff,0xe8e2f3,0xeee1e5][(i+last)%3];
    p.quad([a,0,0],[b,0,0],[b,deck,0],[a,deck,0],tint,4,1020,516,4);
    const k = Math.abs(i);
    if (!long && k === 2) flags(p,h,x,accent);
    else if (long && (k === 0 || k === 3)) {
      // Return-air grilles above the long wall. Keep the brick exposed below.
      h.box(x,8.2,.10,3.4,1.62,.215,shadow);
      for (let j = 0; j < 8; j++) h.box(x,7.55+j*.184,.218,3.2,.077,.19,0x454248,.28);
      h.box(x,8.2,.26,.07,1.58,.15,iron);
    } else {
      const feature = !long && i === 0;
      factoryWindow(p,h,x,feature ? 4.44 : k === 1 ? 3.68 : 3.12,
        feature ? 5.96 : k === 1 ? 5.04 : 4.43,i+last);
    }
    if (i === last) continue;
    h.box(b,deck/2,.075,.48,deck,.16,shadow);
    h.box(b,deck/2,.233,.124,deck,.27,iron);
    h.box(b,deck/2,.37,.36,deck,.061,0x33333a);
    h.box(b-.16,deck/2,.405,.036,deck,.031,rim);
    h.box(b,6.18,.417,.383,.672,.071,iron);
    for (const s of [-1,1]) {
      h.box(b+s*.126,6.41,.471,.071,.071,.054,0x74685e);
      h.box(b+s*.126,5.94,.471,.071,.071,.054,0x695652);
    }
    h.box(b,11.01,.501,.132,.556,.188,iron);
    h.box(b,6.02,.48,.1,.112,.54,iron);
    h.box(b,5.95,.731,.087,.202,.086,rim);
    lamps.push([b,5.6,.73]);
  }
  // Both exposed brick returns share a single corner shade.
  if (long) for (const s of [-1,1]) {
    const x = s*(span-.49);
    h.box(x,6.02,.30,.092,.105,.60,iron);
    h.box(x,5.95,.55,.087,.202,.086,rim);
    lamps.push([x,5.6,.55]);
  }
  h.box(0,deck-1.38,.21,2*span,.28,.41,iron);
  h.box(0,deck-1.54,.239,2*span,.076,.49,shadow);
  for (const y of [10.87,11.17]) h.box(0,y,.49,2*span,.12,.117,0x49464b);
  const mat = new MeshBasicMaterial({ map, side: DoubleSide, vertexColors: true, toneMapped: false });
  const walls = new Mesh(p.geometry(),mat);
  walls.name = 'Foundry fired brick and factory glass';
  parent.add(walls);
  h.install(parent);
  hang(parent,shade,lamps,.60);
}

// A flat corrugated steel deck on parallel open-web joists. Even the
// diffusers stay above the highest 11.25 m Action Cam position.
function warehouseRoof(root: Object3D, shade: BufferGeometry) {
  const roof = new Group();
  roof.name = 'Pro roof';
  root.add(roof);
  const h = new Hardware(), lamps: Point[] = [];
  h.box(0,deck+.12,0,2*halfX,.24,2*halfZ,0x292934);
  for (let i = -35; i <= 35; i++) {
    const main = i % 6 === 0;
    h.box(0,deck-(main ? .089 : .041),i*halfZ/36,2*halfX,main ? .18 : .084,
      main ? .21 : .06,main ? 0x333440 : 0x20202b);
  }
  const top = deck-.25, bottom = deck-1.53, step = 2*(halfZ-.35)/24;
  for (let i = -4; i < 4; i++) {
    const x = (i+.5)*(halfX*2/9);
    h.box(x,top,0,.31,.16,2*halfZ,0x36363e);
    h.box(x,bottom,0,.32,.145,2*halfZ,0x3b3b45);
    h.box(x,bottom-.07,0,.37,.056,2*halfZ,0x20212b);
    for (let j = 0; j < 24; j++) {
      const z = (j-12)*step, slope = (top-bottom) * (j%2 ? -1 : 1);
      h.box(x,(top+bottom)/2,z+step/2,.103,.132,Math.hypot(step,slope),
        j%2 ? 0x494952 : 0x2d3038,-Math.atan2(slope,step));
      if (j%2 === 0) h.box(x,bottom+.047,z,.172,.238,.333,iron);
    }
    for (const z of [-14,-7,0,7,14]) {
      h.box(x,bottom-.327,z,.058,.61,.058,iron);
      h.box(x,bottom-.137,z,.24,.12,.22,0x4c4b54);
      lamps.push([x,bottom-1.22,z]);
    }
  }
  h.install(roof);
  hang(roof,shade,lamps,1);
}

export function foundryShell(root: Object3D, accent?: Color): void {
  const map = foundryMap(), shade = pendant();
  for (const axis of ['z','x'] as const) {
    for (const sign of [-1,1]) {
      const long = axis === 'z';
      const distance = long ? halfZ : halfX;
      const group = fanBank(root,axis,sign*(distance-.15));
      group.name = 'Foundry mill wall ' + axis + sign;
      group.position[axis] = sign*distance;
      group.rotation.y = long ? sign === -1 ? 0 : Math.PI : -sign*Math.PI/2;
      wall(group,long,map,shade,accent);
    }
  }
  warehouseRoof(root,shade);
}

// Applied to the shared far-side tunnel bank. Its shell supplies the passage,
// doors and seating above. This trim stays within 0.77 m of the jambs.
export function foundryTunnel(root: Object3D, width: number, height: number, zFront: number): void {
  const h = new Hardware(), half = width/2;
  const stone = [0x904738,0x713836,0x87473b,0x743832,0x9f5741];
  const courses = 18, pitch = (height-.31)/courses;
  for (const side of [-1,1]) {
    const x = side*(half+.361), z = zFront+.29;
    h.box(x,height/2,zFront+.09,.717,height,.211,0x37262a);
    h.box(x,.14,zFront+.158,.741,.28,.326,0x494249);
    h.box(x,.286,zFront+.18,.746,.075,.34,0x73635c);
    for (let j = 0; j < courses; j++) {
      const y = .31 + pitch*(j+.5);
      const cuts = j%2 ? [0,.17,.54,.72] : [0,.36,.72];
      for (let k = 1; k < cuts.length; k++) {
        const offset = (cuts[k]+cuts[k-1])/2;
        const tint = new Color(stone[(j*3+k+side+1)%stone.length]);
        const light = Math.exp(-((y-2.27)**2*4 + (offset-.36)**2*8));
        tint.lerp(new Color(0xff9956),light*.83);
        h.box(side*(half+offset),y,zFront+.17,cuts[k]-cuts[k-1]-.014,pitch-.014,.245,tint.getHex());
      }
    }
    h.box(side*(half+.033),height/2,z,.065,height,.07,iron);
    h.box(x,2.27,z+.026,.306,.652,.102,shadow);
    h.box(x,2.27,z+.105,.217,.504,.108,opal);
    for (const s of [-1,1]) {
      h.box(x+s*.109,2.27,z+.159,.024,.525,.05,iron);
      h.box(x,2.27+s*.256,z+.116,.32,.088,.194,rim);
    }
    for (const y of [2.16,2.38]) h.box(x,y,z+.161,.222,.028,.031,iron);

    // Guarded wall lights continue in perspective down the passage.
    for (const depth of [1.17,3.4,5.62]) {
      h.box(side*(half-.041),2.27,zFront-depth,.098,.65,.31,shadow);
      h.box(side*(half-.102),2.27,zFront-depth,.082,.468,.193,0xffcfad);
      for (const y of [2.09,2.45]) h.box(side*(half-.135),y,zFront-depth,.054,.043,.25,iron);
    }
  }
  const lintel = width+1.5;
  h.box(0,height+.298,zFront+.17,lintel,.553,.33,0x34333b);
  h.box(0,height+.28,zFront+.331,lintel-.18,.268,.036,iron);
  for (const y of [height+.047,height+.551]) {
    h.box(0,y,zFront+.213,lintel+.028,.093,.425,0x56545c);
    h.box(0,y+.051,zFront+.408,lintel+.028,.017,.04,0x817471);
  }
  for (const side of [-1,1]) {
    const x = side*(half+.35);
    h.box(x,height+.297,zFront+.359,.411,.399,.075,rim);
    for (const dx of [-.125,.125]) {
      for (const dy of [-.119,.119]) h.box(x+dx,height+.297+dy,zFront+.407,.061,.061,.07,0x888083);
    }
  }
  for (let i = -5; i <= 5; i++) h.box(i*width/11,height+.288,zFront+.373,.062,.062,.067,0x746b6a);
  h.install(root);
}
