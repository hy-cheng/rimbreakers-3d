import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import type { Ctx } from './ink';
import type { Axis, BodyView } from './playerProjection';
import { smoothStep as ramp } from './easing';

// Signed coordinates in the same local basis as the shirt. Remove the
// vertical component of camera depth before comparing at a given rib.
type Bones = { side: number; sideZ: number; elbow: number; wrist: number };
type Swing = Arm & { swing?: Bones };
export function keepArmDepth(arm: Swing, view: BodyView, side: number, upper: Axis, fore: Axis) {
  const [,uy,uz] = view.up;
  const n = Math.max(.01,Math.hypot(uy,uz));
  const depth = (q: Axis) => (q[1]*uz - q[2]*uy)/n;
  const elbow = depth(upper);
  arm.swing = { side, sideZ:depth(view.side), elbow, wrist:elbow+depth(fore) };
  return arm;
}

// Each render is synchronous. Only the shirt drawn between open and
// close supplies the outline, including the signed dye and turn tile.
type Rows = { l:Int16Array; r:Int16Array; width:number; height:number };
interface Chest {
  hip:number; lean:number; turn:number; dir:number; spine?:Pose['spine'];
  seat:number; half:number; breadth:number; facing:number; rows?:Rows;
}
let rig: Chest | undefined;
export function openChest(a:Pose) {
  rig={hip:a.hip,lean:a.lean,turn:a.paintTurn?.body ?? Math.atan2(a.turnLook?.depth ?? (a.view==='front'?1:a.view==='back'?-1:0),a.turnLook?.across ?? (a.profile?a.dir:0)),
    dir:a.dir,spine:a.spine,seat:0,half:12, breadth:24, facing:a.dir};
}
export function closeChest(){rig=undefined;}
export function drawsSwing(arm:Arm): arm is Swing {
  return !!rig && !!(arm as Swing).swing;
}
export function measuringChest(){return !!rig;}
export function traceChest(rows:Rows,width:number, nominal:number, facing:number,seat:number) {
  if (!rig) return;
  rig.rows=rows; rig.half=width/2; rig.breadth=nominal; rig.facing=facing; rig.seat=seat;
}

// Invert drawSpine's three bands, then intersect the row of this
// actual garment. A flat width across the waist and chest loses hands
// on narrow kits and leaks them through broad ones.
function rib(c:Chest, x:number, y:number) {
  const cos=Math.cos(c.lean),sin=Math.sin(c.lean),sp=c.spine;
  const across=x*cos+(y-c.hip)*sin;
  const h=((y-c.hip)*cos-x*sin)/(sp?.height ?? 1);
  const t=h-(sp?.slope ?? 0)*across;
  const dx=!sp ? 0 : t< -22 ? sp.chest+(-22-t)*sp.roll :
    t < -9.5 ? sp.chest+(sp.ribs-sp.chest)*(t+22)/12.5 :
    sp.ribs+(c.seat-sp.ribs)*Math.min(1,(t+9.5)/9.93);
  let center=dx, span=c.half*.8;
  const tile=c.rows;
  if (tile) {
    const row=Math.round(Math.max(.19, Math.min(.735,.75+t/43))*tile.height);
    const left=tile.l[row],right=tile.r[row]+1;
    if(right>left+4){
      center+=c.facing*c.half*((left+right)/tile.width-1);
      span=c.half*(right-left)/tile.width;
    }
  }
  const offset=across-center;
  // Cross section of the rib cage. Its long axis follows the painted
  // shoulders. The far edge is shallower than the near edge in quarter.
  const u=Math.sin(c.turn),v=Math.cos(c.turn)*c.dir;
  const mean=(.68**2-1)*u*v*Math.max(-span,Math.min(span,offset))/(u*u+.68**2*v*v);
  const depth=.68*c.breadth*.37/Math.sqrt(u*u+.68**2*v*v);
  const z=mean+depth*Math.sqrt(Math.max(0,1-(offset/span)**2));
  return { z, edge:Math.abs(offset)-span, offset, t };
}

// Keep painted hands solid. A fingertip should not poke past the opposite
// edge of the shirt until the cuff or wrist has rounded that edge. Compress
// only the hidden segment as it passes behind the body.
function socket(c:Chest,b:Bones) {
  return b.side*.36*c.breadth*Math.cos(c.turn);
}
export function freePalm(arm:Swing,x:number,y:number,tipX:number) {
  const c=rig,b=arm.swing;
  if (!c || !b) return 1;
  const [,,wx,wy]=arm;
  const cuff=rib(c,x,y),wrist=rib(c,wx,wy);
  const z=socket(c,b)+b.wrist;
  const front=ramp(-2,1.6,z+1.6-wrist.z);
  const reach=Math.abs(tipX-x);
  const beyond=ramp(.5,3,reach-Math.max(0,-cuff.edge));
  const behind=ramp(-.6,-3,Math.max(cuff.t,wrist.t))*ramp(-30,-25,wrist.t);
  const emerges=ramp(-.3,3.1,Math.max(cuff.edge,wrist.edge));
  const fold=(1-front)*(1-emerges)*behind*beyond;
  const atEdge=Math.max(.12,Math.min(1,(-cuff.edge-.5)/Math.max(.1,reach)));
  return 1-fold*(1-atEdge);
}

let pad:Ctx|undefined;
const x0=-49,y0=-104,w=98,h=124;
function canvas(scale:number) {
  const ctx=pad??=document.createElement('canvas').getContext('2d')!;
  const W=Math.ceil(w*scale),H=Math.ceil(h*scale);
  if(ctx.canvas.width<W || ctx.canvas.height<H){ctx.canvas.width=W;ctx.canvas.height=H;}
  ctx.setTransform(scale,0,0,scale,-x0*scale,-y0*scale);
  ctx.clearRect(x0,y0,w,h);
  ctx.lineCap=ctx.lineJoin='round';
  return ctx;
}

type Draw=(ctx:Ctx)=>void;

// Reveal the connected end of the stroke. A collection of individual
// joint masks can cut a row of holes in the upper arm.
export function paintSwing(c:Ctx, shoulder:Point, arm:Swing, density:number, draw:Draw) {
  const body=rig,b=arm.swing;
  if(!body || !b) {draw(c);return;}
  const start=socket(body,b),[sx,sy]=shoulder,[ex,ey,wx,wy]=arm;
  const elbow=rib(body,ex,ey),wrist=rib(body,wx,wy);
  // Both upper arms meet their armholes on a head-on approach.
  const square=1-ramp(.03,.52,Math.abs(Math.cos(body.turn)));
  const yoke=start+square*4.8;
  const elbowZ=start+b.elbow+2.6-elbow.z;
  const wristZ=start+b.wrist+2.1-wrist.z;
  const bicep=Math.max(elbowZ,Math.min(yoke,wristZ),yoke-3.9-5*(1-square));
  const cuff=Math.max(wristZ,Math.min(yoke,bicep*1.15));
  const at=(z:number)=>ramp(-3.75,3.75,z);
  const root=at(yoke), joint=at(bicep), hand=at(cuff);
  if(root===1 && joint===1 && hand===1){draw(c);return;}
  c.save();
  c.globalCompositeOperation='destination-over';
  if(root===0 && hand===0){draw(c);c.restore();return;}
  const ink=canvas(density);
  draw(ink);
  const image=()=>c.drawImage(ink.canvas,0,0,w*density,h*density,x0,y0,w,h);
  image();
  c.restore();
  // Two boundaries bound one connected stroke. Never exchange the
  // entire clip when the shoulder and cuff happen to be equally deep.
  const len=Math.max(.001,Math.hypot(wx-sx,wy-sy));
  const dx=(wx-sx)/len,dy=(wy-sy)/len;
  const middle=Math.max(0,Math.min(len,(ex-sx)*dx+(ey-sy)*dy));
  const endEdge=len+8;
  const open=middle-(middle+8)*root;
  const close=middle+(endEdge-middle)*hand;
  const lo=open+(1-joint)*(1-root)*hand*.8*(len-middle);
  const hi=close-(1-joint)*(1-hand)*root*.8*middle;
  const border=4*joint*ramp(0,.7,Math.max(root,hand));
  c.save();
  c.beginPath();
  for(const [k,offset] of [[lo-border,-40],[lo-border,40],[hi+border,40],[hi+border,-40]]) {
    c.lineTo(sx+dx*k-dy*offset,sy+dy*k+dx*offset);
  }
  c.closePath();
  c.clip();
  image();
  c.restore();
}
