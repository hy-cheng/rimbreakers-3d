import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D, Vector3,
} from 'three';
import { addFan, fanBank, type FanSheet } from './arenaFans';
import { Facades } from './facades';

type Point = [number, number, number];
const tau = Math.PI * 2;
const gold = 0xfdd102, enamel = 0xfff4df, ink = 0x192235, chrome = 0xacbfd0;
const coral = 0xe3513d, teal = 0x278c8a, wood = 0x9e6344;
// Top faces in StreetCourt. The apron steps down slightly past each hoop.
const lawn = .12, drive = .1545, street = -.025;

// A strip of verges or one end of the street. Local axes keep a bike or a
// sawhorse easy to turn without making a mesh for every slat and spoke.
class Curb extends Facades {
  readonly group: Object3D;
  private origin: Point = [0, 0, 0];
  private cosine = 1;
  private sine = 0;
  private readonly xyzShade: number[] = [];
  private readonly rgbaShade: number[] = [];
  private readonly indices: number[] = [];

  constructor(root: Object3D, axis: 'x' | 'z', offset: number) {
    super();
    this.group = fanBank(root, axis, offset);
  }

  at(x: number, y: number, z: number, yaw = 0) {
    this.origin = [x,y,z];
    this.cosine = Math.cos(yaw);
    this.sine = Math.sin(yaw);
    return this;
  }

  private point([x,y,z]: Point): Point {
    return [this.origin[0] + this.cosine*x + this.sine*z, this.origin[1]+y,
      this.origin[2] + this.cosine*z - this.sine*x];
  }

  override quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 1) {
    super.quad(this.point(a), this.point(b), this.point(c), this.point(d), color, light);
  }

  rail(a: Point, b: Point, width: number, color: number) {
    const axis = new Vector3(...b).sub(new Vector3(...a)).normalize();
    const u = new Vector3(...(Math.abs(axis.y) > .95 ? [1,0,0] : [0,1,0]))
      .cross(axis).normalize().multiplyScalar(width/2);
    const v = axis.cross(u);
    const ring = (p: Point) => [1,1,-1,-1].map((s,i) => new Vector3(...p)
      .addScaledVector(u,s).addScaledVector(v,i === 0 || i === 3 ? -1 : 1).toArray());
    const start = ring(a), end = ring(b);
    for (let i=0; i<4; ++i) {
      const j = (i+1)%4;
      this.quad(start[i],start[j],end[j],end[i],color,[.85,1.2,.7,.46][i]);
    }
  }

  round(x: number, z: number, y: number, h: number, base: number, top: number, color: number) {
    const point = (a: number, r: number, dy: number): Point => [x+r*Math.cos(a),y+dy,z+r*Math.sin(a)];
    for (let i=0; i<10; ++i) {
      const a=i*tau/10, b=(i+1)*tau/10;
      const p=point(a,top,h), q=point(b,top,h);
      this.quad(point(a,base,0),point(b,base,0),q,p,color,.81-.32*Math.cos(a+1));
      this.quad(p,q,[x,y+h,z],[x,y+h,z],color,1.16);
    }
  }

  shade(rx: number, rz: number, opacity: number, x = 0, z = 0) {
    const base = this.xyzShade.length/3;
    this.xyzShade.push(...this.point([x,.008,z]));
    this.rgbaShade.push(1,1,1,opacity);
    for (let i=0; i<12; ++i) {
      const a=i*tau/12, dx=rx*Math.cos(a), dz=rz*Math.sin(a);
      this.xyzShade.push(...this.point([x+dx*.54,.008,z+dz*.54]),...this.point([x+dx,.008,z+dz]));
      this.rgbaShade.push(1,1,1,.73*opacity, 1,1,1,0);
      const p=base+1+i*2, q=base+1+(i+1)%12*2;
      this.indices.push(base,q,p, p,q,q+1, p,q+1,p+1);
    }
  }

  neighbor(sheet: FanSheet, index: number, x: number, y: number, z: number, height: number, shade = .9) {
    const yaw = Math.atan2(-x,-z);
    addFan(this.group,sheet,index,x,y,z,yaw,height,shade,Math.sin(yaw+.7) < 0);
    this.at(x,y,z,yaw).shade(height < 1.6 ? .68 : .54,.41,.61);
    // Broad, soft cast in the street light's direction behind each pair of shoes.
    this.at(x+.26*height,y,z-.2*height,.65).shade(.49*height,.34,.34);
  }

  finish() {
    this.mount(this.group,'Carsbrook game day');
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.xyzShade,3));
    geometry.setAttribute('color',new Float32BufferAttribute(this.rgbaShade,4));
    geometry.setIndex(this.indices);
    const shade = new Mesh(geometry,new MeshBasicMaterial({
      color: 0x19182f, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    }));
    shade.name = 'Carsbrook contact shadows';
    this.group.add(shade);
  }
}

function cooler(c: Curb, color: number) {
  c.shade(.71,.43,.74,.05);
  c.shade(.66,.43,.35,.24,-.12);
  c.block(0,.033,0,.747,.066,.464,ink);
  c.block(0,.23,0,.76,.44,.47,color);
  c.block(0,.43,0,.79,.046,.49,ink);
  c.block(0,.495,0,.82,.101,.53,enamel);
  c.block(0,.413,.249,.107,.129,.022,enamel);
  for (const s of [-1,1]) {
    c.block(s*.392,.32,0,.058,.096,.25,enamel);
    c.block(s*.407,.307,0,.042,.041,.19,ink);
  }
  c.round(.21,0,.551,.218,.071,.064,0x469ed3);
  c.round(.21,0,.769,.042,.064,.032,chrome);
  c.round(.21,0,.811,.035,.04,.04,ink);
}

function lemonade(c: Curb) {
  c.shade(1.57,.89,.74,.09);
  c.shade(1.68,1.32,.42,.46,-1.12);
  // The folding table has a skirt of old painted fence boards. A lemon and
  // two brushy leaves stand in for a sign, even in the narrow phone view.
  for (const s of [-1,1]) {
    for (const k of [-1,1]) c.rail([s*.97,0,k*.31],[s*.97,.83,-k*.26],.065,wood);
    c.block(s*1.06,.46,.32,.088,.8,.098,wood);
  }
  for (let i=0; i<4; ++i) c.block(0,.21+i*.175,.3,2.07,.167,.064,i%2 ? 0x3c9589 : teal);
  c.block(0,.893,0,2.34,.097,.81,enamel);
  c.block(0,.816,.34,2.29,.07,.086,wood);
  const fruit = (i: number, r: number): Point =>
    [.34*r*Math.cos(tau*i/12),.46+.205*r*Math.sin(tau*i/12)+.049*r*Math.cos(tau*i/12),.34-.003*r];
  for (let i=0; i<12; ++i) {
    c.quad(fruit(i,.85),fruit(i+1,.85),fruit(i+1,1),fruit(i,1),enamel);
    c.quad(fruit(i,.85),fruit(i+1,.85),fruit(0,0),fruit(0,0),gold);
  }
  c.quad([.15,.62,.35],[.29,.74,.35],[.47,.72,.35],[.34,.63,.35],0x174b45);
  c.quad([.15,.62,.35],[.14,.75,.35],[.02,.8,.35],[.05,.69,.35],0x266253);

  // Striped garden umbrella. Each rib lifts a pair of folds above the
  // scalloped hem, with a thin matching edge in the shade underneath.
  const px=-.77, pz=-1.15;
  c.round(px,pz,0,.093,.31,.27,ink);
  c.rail([px,0,pz],[px,2.73,pz],.075,wood);
  c.round(px,pz,2.68,.105,.073,.046,coral);
  const arc = (i: number, r: number, h: number): Point =>
    [px+r*Math.sin(i*tau/24),h,pz+r*Math.cos(i*tau/24)];
  for (let i=0; i<24; ++i) {
    const tint = i%4 < 2 ? gold : enamel;
    const light = .88+.18*Math.cos(i*tau/24+.8)+(i%2 ? .05 : -.035);
    const edge = (j: number) => arc(j,1.39,j%2 ? 2.25 : 2.3);
    const lower = (j: number) => arc(j,1.38,j%2 ? 2.08 : 2.19);
    const fold = (j: number) => arc(j,.89,j%2 ? 2.43 : 2.49);
    c.quad(arc(i,.03,2.72),arc(i+1,.03,2.72),fold(i+1),fold(i),tint,light*1.09);
    c.quad(fold(i),fold(i+1),edge(i+1),edge(i),tint,light);
    c.quad(edge(i),edge(i+1),lower(i+1),lower(i),tint,light*.73);
    if (!(i%2)) c.rail([px,2.39,pz],edge(i),.025,wood);
  }
  // Spigoted glass drinks jar with a bright rim and stacks of paper cups.
  c.round(-.69,.02,.942,.105,.23,.206,ink);
  c.round(-.69,.02,1.047,.33,.201,.175,gold);
  c.round(-.69,.02,1.377,.089,.175,.164,0xc9e6de);
  c.round(-.69,.02,1.466,.056,.19,.19,coral);
  c.block(-.69,1.14,.243,.072,.061,.128,ink);
  c.block(-.795,1.24,.179,.032,.251,.021,enamel);
  for (let i=0; i<5; ++i) {
    const x=.29+.163*i, z=.093*(i%2), h=i<3 ? .18 : .31;
    c.round(x,z,.942,h,.058,.077,i%2 ? coral : 0x45aab5);
    c.round(x,z,.942+h,.025,.082,.082,enamel);
  }
}

function bicycle(c: Curb, color: number) {
  c.shade(1.24,.38,.61);
  const hub: Point = [-.1,.3,.041], seat: Point = [-.24,.762,.042], neck: Point = [.387,.81,.041];
  for (const x of [-.56,.56]) {
    const wheel = (j: number, radius: number, z = 0): Point =>
      [x+radius*Math.cos(j*tau/20),.355+radius*Math.sin(j*tau/20),z];
    for (let i=0; i<20; ++i) {
      c.rail(wheel(i,.33),wheel(i+1,.33),.055,ink);
      c.quad(wheel(i,.279),wheel(i+1,.279),wheel(i+1,.315),wheel(i,.315),chrome);
      if (!(i%2)) c.rail([x,.355,0],wheel(i,.294),.008,chrome);
    }
    c.shade(.22,.12,.76,x);
  }
  const rear: Point = [-.56,.355,.04];
  for (const p of [hub,seat]) {
    c.rail(p,rear,.039,color);
    c.rail(p,neck,.055,color);
  }
  c.rail(hub,seat,.062,color);
  c.rail(seat,[-.28,.91,.04],.044,chrome);
  c.block(-.26,.91,.04,.27,.069,.156,ink);
  c.rail([.56,.355,.041],neck,.056,color);
  c.rail(neck,[.337,1.014,.041],.043,chrome);
  c.block(.38,1.026,.041,.051,.047,.45,chrome);
  for (const s of [-1,1]) {
    c.block(.38,1.026,.041+s*.195,.077,.08,.117,ink);
    c.rail(hub,[-.1+s*.098,.3+s*.11,.078],.039,chrome);
    c.block(-.1+s*.098,.3+s*.11,.101,.114,.041,.095,ink);
  }
  c.rail([-.16,.3,0],[-.28,0,.216],.025,ink);
}

function sawhorse(c: Curb) {
  c.shade(1.73,.54,.52,0,-.19);
  for (const s of [-1,1]) {
    for (const k of [-1,1]) c.rail([s*.92,0,k*.34],[s*.92,1.02,0],.089,wood);
    c.block(s*.92,.28,0,.11,.084,.56,wood);
    c.shade(.25,.59,.6,s*.92);
  }
  c.block(0,.407,0,1.91,.081,.059,wood);
  c.block(0,.849,.111,2.45,.278,.067,enamel,.79);
  for (let i=0; i<6; ++i) {
    const x=-1.18+.394*i;
    c.quad([x,.71,.147],[x+.189,.71,.147],[x+.359,.988,.147],[x+.17,.988,.147],0xe6633b);
  }
  for (const s of [-1,1]) c.block(s*.92,.84,.15,.048,.048,.015,ink);
}

function cone(c: Curb) {
  c.shade(.48,.37,.71,.07);
  c.block(0,.042,0,.43,.084,.43,ink);
  c.round(0,0,.084,.237,.176,.117,0xe6633b);
  c.round(0,0,.321,.127,.117,.085,enamel);
  c.round(0,0,.448,.208,.085,.035,0xe6633b);
}

export function dressGameDay(root: Object3D) {
  const north = new Curb(root,'z',-8.24);
  bicycle(north.at(-9.64,lawn,-8.82,-.21),coral);
  cooler(north.at(-6.04,lawn,-8.72,.13),coral);
  lemonade(north.at(-.69,drive,-9.04));
  north.neighbor('park-crowd',0,-11.48,lawn,-8.72,1.81,.73);
  north.neighbor('stoop-seats',6,-8.01,lawn,-8.51,1.39,.76);
  north.neighbor('stoop-seats',0,-6.98,lawn,-8.89,1.33,.84);
  north.neighbor('park-crowd',1,-7.51,lawn,-9.99,1.76,.75);
  north.neighbor('park-crowd',3,-5.17,lawn,-9.04,1.88);
  north.neighbor('park-crowd',9,-.12,drive,-9.66,1.64,.82);
  north.neighbor('curbside',8,1.12,drive,-8.78,1.36);
  north.neighbor('park-crowd',7,4.34,drive,-9.11,1.88);
  north.neighbor('curbside',0,5.27,drive,-8.92,1.44);
  north.neighbor('curbside',6,6.43,drive,-8.51,1.34);
  north.neighbor('park-crowd',4,9.02,drive,-9.56,1.62);
  north.neighbor('park-crowd',5,10.98,lawn,-8.63,1.82);
  north.neighbor('park-crowd',8,-10.69,lawn,-9.14,1.69,.8);
  north.neighbor('park-crowd',6,-4.22,lawn,-9.42,1.73,.86);
  north.neighbor('stoop-seats',3,-3.45,lawn,-8.64,1.41);
  north.neighbor('park-crowd',2,2.47,lawn,-9.07,1.72);
  north.neighbor('park-crowd',0,7.48,drive,-9.39,1.84);
  north.neighbor('curbside',2,8.31,drive,-8.71,1.33);
  north.finish();

  // As on the open city courts, retain the opposite corner during a turn
  // until the first row could project over the sideline. Broadcast cuts it.
  const south = new Curb(root,'z',12.25);
  cooler(south.at(-8.35,lawn,8.59,2.96),teal);
  bicycle(south.at(-2.19,lawn,9.25,-.43),0x5ec9d6);
  cooler(south.at(4.05,lawn,8.67,3.34),coral);
  south.neighbor('stoop-seats',2,-11.49,lawn,8.56,1.35);
  south.neighbor('stoop-seats',4,-10.22,lawn,9.03,1.44);
  south.neighbor('block-crowd',9,-9.21,lawn,9.8,1.76);
  south.neighbor('block-crowd',1,-3.81,lawn,8.65,1.73);
  south.neighbor('stoop-seats',7,4.94,lawn,9.46,1.42);
  south.neighbor('stoop-seats',5,6.13,lawn,8.63,1.38);
  south.neighbor('block-crowd',4,9.39,drive,9.71,2.04);
  south.neighbor('block-crowd',3,11.14,drive,8.6,1.72);
  south.neighbor('block-crowd',8,-6.31,lawn,9.11,1.88);
  south.neighbor('stoop-seats',1,-5.35,lawn,8.58,1.39);
  south.neighbor('block-crowd',6,.64,lawn,8.88,1.86);
  south.neighbor('block-crowd',0,1.58,lawn,9.22,1.71);
  south.neighbor('block-crowd',7,7.54,drive,9.03,1.76);
  south.finish();

  const bend = new Curb(root,'x',15.3);
  sawhorse(bend.at(18.36,street,-3.15,-1.48));
  sawhorse(bend.at(17.92,street,3.2,-1.69));
  cone(bend.at(18.08,street,-4.81));
  cone(bend.at(17.6,street,4.96));
  bend.neighbor('park-crowd',2,16.21,street,-6.45,1.96);
  bend.neighbor('park-crowd',6,16.54,street,-5.53,1.67);
  bend.neighbor('curbside',4,15.64,street,5.96,1.4);
  bend.neighbor('curbside',1,15.84,street,-4.56,1.35);
  bend.neighbor('park-crowd',8,16.46,street,5.29,1.79);
  bend.neighbor('park-crowd',3,16.19,street,6.94,1.9);
  bend.finish();

  const corner = new Curb(root,'x',-15.3);
  sawhorse(corner.at(-17.77,street,-3.46,1.49));
  sawhorse(corner.at(-18.12,street,3.19,1.72));
  cone(corner.at(-17.26,street,-5.1));
  cone(corner.at(-17.7,street,4.86));
  corner.neighbor('block-crowd',5,-15.86,street,5.45,1.77);
  corner.neighbor('block-crowd',7,-16.75,street,6.46,1.84);
  corner.neighbor('block-crowd',2,-15.93,street,-6.15,1.78);
  corner.neighbor('block-crowd',4,-16.35,street,-5.09,1.87);
  corner.neighbor('curbside',7,-15.78,street,-4.21,1.32);
  corner.neighbor('curbside',3,-15.61,street,4.39,1.37);
  corner.finish();
}
