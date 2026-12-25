import type { Arm, Leg } from '../body';
import { type Ctx } from '../ink';
import { teamUniform } from '../teamUniform';
import { previewStudy, type Study } from './bridge';
import { portrait, lengths } from './face';
import { drawLegs } from './legs';
import { sleeve, shirt } from './upper';
import { clothes, sets } from './styles';

export const selection = { set: 0, shift: 0, original: false };
export function styleAt(slot: number) { return sets[selection.set][(slot+selection.shift)%6]; }
let pixels: Ctx | undefined, sticker: Ctx | undefined;

function screen(c: Ctx, effect: string) {
  const w = c.canvas.width, h = c.canvas.height;
  const pixel = effect==='pixel';
  const t=pixel ? (pixels??=document.createElement('canvas').getContext('2d')!)
    : (sticker??=document.createElement('canvas').getContext('2d')!);
  const scale = pixel ? .9/c.getTransform().a : 1;
  const u=Math.round(w*scale), v=Math.round(h*scale);
  if(t.canvas.width!==u||t.canvas.height!==v){t.canvas.width=u;t.canvas.height=v;}
  t.clearRect(0,0,u,v);
  t.drawImage(c.canvas,0,0,u,v);
  c.save();
  const r=c.getTransform().a*1.22;
  c.resetTransform();
  if(pixel){
    c.clearRect(0,0,w,h);
    c.imageSmoothingEnabled=false;
    c.drawImage(t.canvas,0,0,w,h);
  } else {
    t.save();t.globalCompositeOperation='source-in'; t.fillStyle='#fff6e7';t.fillRect(0,0,w,h);t.restore();
    c.globalCompositeOperation='destination-over';
    for (let i=0;i<8;i++) c.drawImage(t.canvas,r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4));
  }
  c.restore();
}

const studio: Study = {
  limbs: new WeakMap(), grips: new WeakMap(), feet: new WeakMap(), poses: new WeakMap(),
  get active() { return !selection.original; },
  // Match the existing ball clip with the same wrist, palette and sleeve
  // that were used on the full figure. Never simulate the chain twice.
  palm(c,slot,d,a,wrist,side) {
    const draw=studio.poses.get(a)?.upper ?? a;
    const fit=studio.limbs.get(wrist) ?? studio.limbs.get(side<0 ? draw.front : draw.rear);
    if(!fit || !draw.illustrated || !studio.active) return false;
    const kind=styleAt(slot);
    const k=clothes(draw.illustrated,d,kind,draw.keySide??-1,teamUniform(d.team??0));
    c.save();
    c.lineJoin='round'; c.lineCap='round';
    sleeve(c,k,draw,side,fit,studio.grips.get(fit.arm));
    c.restore();
    if(kind==='pixel'||kind==='sticker')screen(c,kind);
    return true;
  },
  paint(c,slot,d,a,lower,joint,sole){
    if(selection.original||!a.illustrated)return false;
    const kind=styleAt(slot);
    const k=clothes(a.illustrated,d,kind,a.keySide??-1,teamUniform(d.team??0));
    const neck=joint(a,0,-28);
    const back=a.view==='back';
    function reach(source: Arm, side: number) {
      const fit = studio.limbs.get(source) ?? { shoulder:joint(a,side*8.6,-22),arm:source,roll:0 };
      sleeve(c,k,a,side,fit,studio.grips.get(fit.arm));
    }
    function leg(l: Leg) {
      const ground=sole(lower,l);
      return {...ground,plant:studio.feet.get(l)};
    }
    const far = a.rear;
    const near = a.front;
    const raised=a.action==='block'||a.action==='release'||a.action==='dunk';
    const farAcross = a.view==='front' && (a.action==='guard'||a.action==='run'||a.action==='catch'||a.action==='pass'||a.frontalJumper);
    const nearAcross = !back || (a.turnLook && a.turnLook.depth>-.53 && a.turnLook.weight>.68);
    c.save();c.lineJoin='round';c.lineCap='round';
    if(!back)lengths(c,k,a,neck);
    if(!farAcross)reach(far,1);
    if(!nearAcross)reach(near,-1);
    drawLegs(c,lower,k,leg(lower.left),leg(lower.right));
    shirt(c,k,a,neck);
    if(back)lengths(c,k,a,neck);
    if(!raised&&farAcross)reach(far,1);
    if(!raised&&nearAcross)reach(near,-1);
    portrait(c,k,a,neck);
    if(raised&&farAcross)reach(far,1);
    if(raised&&nearAcross)reach(near,-1);
    c.restore();
    if(kind==='pixel'||kind==='sticker')screen(c,kind);
    return true;
  }
};

export function activate(set=0,shift=0){
  selection.set=set;
  selection.shift=shift;
  previewStudy(studio);
}
