import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D,
} from 'three';
import { addFan, fanBank, type FanSheet } from './arenaFans';
import { Facades } from './facades';

type Point = [number, number, number];
const ink = 0x1a1c32, steel = 0x67738a, silver = 0xadb4ca, cedar = 0xb26850;
const coral = 0xc84548, teal = 0x297981, enamel = 0xf0d9d1;
const tau = Math.PI*2;

// The concrete terrace is a step below the slatted apron inside the fence.
function floor(x: number, z: number) {
  return Math.abs(x) > 15 || Math.abs(z) > 10 ? -.09 : 0;
}

// Keep each bank's furniture, painted shadows and guests in the same cutaway.
class Terrace extends Facades {
  private readonly group: Object3D;
  private readonly shadePoints: number[] = [];
  private readonly shadeColors: number[] = [];
  private readonly triangles: number[] = [];
  private origin: Point = [0,0,0];
  private cosine = 1;
  private sine = 0;

  constructor(root: Object3D, axis: 'x' | 'z', offset: number) {
    super();
    this.group = fanBank(root,axis,offset);
  }

  at(x: number, z: number, yaw = 0) {
    this.origin = [x,floor(x,z),z];
    this.cosine = Math.cos(yaw);
    this.sine = Math.sin(yaw);
    return this;
  }

  private point([x,y,z]: Point): Point {
    return [this.origin[0]+this.cosine*x+this.sine*z,this.origin[1]+y,
      this.origin[2]+this.cosine*z-this.sine*x];
  }

  override quad(a: Point, b: Point, c: Point, d: Point, tint: number, light = 1) {
    super.quad(this.point(a),this.point(b),this.point(c),this.point(d),tint,light);
  }

  shadow(rx: number, rz: number, opacity: number) {
    const center = this.shadePoints.length/3;
    this.shadePoints.push(...this.point([0,.007,0]));
    this.shadeColors.push(1,1,1,opacity);
    for (let i=0; i<12; ++i) {
      const a=i*tau/12, x=rx*Math.cos(a), z=rz*Math.sin(a);
      this.shadePoints.push(...this.point([x*.56,.007,z*.56]),...this.point([x,.007,z]));
      this.shadeColors.push(1,1,1,opacity*.71,1,1,1,0);
      const p=center+1+i*2, q=center+1+((i+1)%12)*2;
      this.triangles.push(center,q,p, p,q,q+1, p,q+1,p+1);
    }
  }

  guest(sheet: FanSheet, index: number, x: number, z: number, height: number, flip = x > 0) {
    const yaw = Math.atan2(-x,-z), y = floor(x,z);
    const seated = sheet === 'bleachers';
    addFan(this.group,sheet,index,x,y,z,yaw,height,y < 0 ? .61 : .76,flip,0xffe9ed);
    this.at(x,z,yaw).shadow(seated ? .58 : .47,.32,.67);
    // A short cast follows the sun direction in the fence's shadow.
    this.at(x+.18*height,z-.14*height,.66).shadow(.41*height,.29,.35);
  }

  finish() {
    this.mount(this.group,'Rooftop terrace');
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.shadePoints,3));
    geometry.setAttribute('color',new Float32BufferAttribute(this.shadeColors,4));
    geometry.setIndex(this.triangles);
    const shade = new Mesh(geometry,new MeshBasicMaterial({
      color: 0x130e2b, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    }));
    shade.name = 'Rooftop contact shadows';
    this.group.add(shade);
  }
}

function bench(t: Terrace, length: number) {
  t.shadow(length*.66,.52,.74);
  for (const side of [-1,1]) {
    const x = side*(length/2-.24);
    t.block(x,.046,0,.14,.09,.53,ink);
    t.block(x,.22,0,.106,.36,.35,steel);
    t.block(x,.36,0,.13,.08,.49,ink);
  }
  t.block(0,.24,0,length-.42,.069,.075,ink);
  for (let i=-1; i<=1; ++i) t.block(0,.432,i*.171,length,.083,.16,cedar,i ? .84 : 1);
}

function cooler(t: Terrace, color: number) {
  t.shadow(.71,.48,.76);
  t.block(0,.052,0,.74,.1,.46,ink);
  t.block(0,.25,0,.79,.414,.49,color);
  t.block(0,.45,0,.81,.046,.506,ink);
  t.block(0,.519,0,.843,.102,.536,enamel);
  t.block(0,.438,.265,.109,.153,.036,silver);
  for (const s of [-1,1]) {
    t.block(.412*s,.341,0,.057,.12,.27,enamel);
    t.block(.433*s,.322,0,.04,.062,.17,ink);
  }
  // A pair of sports bottles with dark necks and bright push caps.
  for (const s of [-1,1]) {
    const x=.163*s, z=.066*s, h=s < 0 ? .29 : .229;
    t.block(x,.57+h/2,z,.118,h,.118,s < 0 ? 0x689ec5 : coral);
    t.block(x,.644,z,.12,.066,.12,enamel);
    t.block(x,.59+h,z,.087,.04,.087,ink);
    t.block(x,.626+h,z,.042,.035,.042,silver);
  }
}

// An old twin-speaker radio propped on a slatted crate.
function radio(t: Terrace) {
  t.shadow(.62,.43,.71);
  t.block(0,.204,0,.66,.403,.43,ink);
  for (let i=0; i<3; ++i) t.block(0,.075+.143*i,0,.7,.112,.48,cedar,.76);
  t.block(0,.644,0,.826,.435,.25,ink);
  t.block(0,.645,.127,.789,.4,.023,steel);
  t.block(0,.791,.14,.681,.058,.011,ink);
  t.block(-.191,.793,.147,.14,.034,.012,coral);
  t.block(0,.981,0,.55,.038,.036,ink);
  for (const s of [-1,1]) {
    t.block(s*.26,.907,0,.036,.15,.036,ink);
    const edge = (i: number, r: number): Point =>
      [s*.218+r*Math.cos(i*tau/12),.599+r*Math.sin(i*tau/12),.144];
    for (let i=0; i<12; ++i) {
      t.quad(edge(i,.137),edge(i+1,.137),edge(i+1,.118),edge(i,.118),silver);
      t.quad(edge(i,.118),edge(i+1,.118),edge(0,0),edge(0,0),ink);
    }
  }
}

export function rooftopParty(root: Object3D): void {
  // Leave the access door and ladder clear. The three behind the fence
  // stand in the gap between the stairwell and the first condenser.
  const rear = new Terrace(root,'z',-9);
  bench(rear.at(-9.38,-9.36),3.13);
  cooler(rear.at(-7.34,-9.48,.09),teal);
  rear.guest('park-crowd',0,-11.44,-8.95,1.76);
  rear.guest('bleachers',1,-10.38,-9.07,1.33);
  rear.guest('bleachers',2,-9.38,-9.07,1.28);
  rear.guest('bleachers',8,-8.36,-9.07,1.24);
  rear.guest('park-crowd',7,-6.72,-8.97,1.85);
  rear.guest('park-crowd',4,-5.88,-9.44,1.6);
  rear.guest('block-crowd',2,.79,-11.13,1.74);
  rear.guest('block-crowd',6,1.57,-10.84,1.89);
  rear.guest('block-crowd',9,2.33,-10.66,1.7);
  rear.guest('park-crowd',3,3.4,-9.08,1.82);
  radio(rear.at(5.88,-9.36,-.22));
  rear.guest('park-crowd',6,6.78,-9.5,1.65);
  rear.guest('park-crowd',5,7.57,-9.19,1.83);
  rear.guest('park-crowd',1,8.51,-8.91,1.72);
  rear.guest('block-crowd',1,11.84,-9.37,1.68);
  rear.guest('block-crowd',5,12.65,-9.03,1.81);
  rear.finish();

  const west = new Terrace(root,'x',-14);
  west.guest('rally',3,-14.47,-6.77,1.78);
  west.guest('rally',6,-13.68,-5.91,1.66);
  west.guest('rally',2,-14.31,2.92,1.79);
  west.guest('rally',9,-13.7,3.79,1.7);
  cooler(west.at(-14.42,4.71,1.33),coral);
  west.guest('rally',7,-14.41,6.67,1.84);
  west.finish();

  const east = new Terrace(root,'x',14);
  east.guest('park-crowd',8,13.86,-6.06,1.68);
  east.guest('park-crowd',2,14.53,-5.31,1.89);
  east.guest('park-crowd',7,15.61,-2.37,1.82);
  east.guest('park-crowd',4,16.22,-1.61,1.63);
  cooler(east.at(14.38,3.55,-1.37),teal);
  east.guest('park-crowd',9,14.31,4.51,1.64);
  east.guest('park-crowd',7,13.61,5.46,1.81);
  east.finish();

  // The open terrace at the other end of the lamp strings has room for
  // a second pair of seats turned slightly toward the right basket.
  const front = new Terrace(root,'z',9);
  bench(front.at(-8.46,9.42),2.22);
  front.guest('block-crowd',9,-11.78,8.9,1.72);
  front.guest('block-crowd',7,-10.92,9.44,1.77);
  front.guest('bleachers',4,-8.97,9.12,1.29);
  front.guest('bleachers',5,-7.94,9.12,1.34);
  front.guest('block-crowd',4,4.74,9.43,1.98);
  front.guest('block-crowd',2,5.62,8.96,1.8);
  bench(front.at(12.23,11.91,.447),2.24);
  cooler(front.at(10.83,11.34,3.48),coral);
  front.guest('block-crowd',8,9.92,12.26,1.92);
  front.guest('bleachers',9,11.62,11.88,1.35);
  front.guest('bleachers',6,12.58,11.42,1.28);
  front.guest('block-crowd',3,13.63,10.84,1.76);
  front.finish();
}
