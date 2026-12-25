import type { Pose } from '../../cartoonRig';
import type { Point } from '../body';
import { clamp, gold, type Ctx } from '../ink';
import { paintedFootDirection } from '../illustratedFootwear';
import { paintedRightLeg } from '../illustratedVal';
import { alignGroundKnee } from '../kneeAlignment';
import { stridePelvis } from '../strideFlow';
import type { Kit, Pad } from './styles';

type Side = -1 | 1;
type Axis = (along: number, normal?: number) => Point;
type Limb = {
  side: Side; socket: Point; knee: Point; ankle: Point;
  lateral: number; pitch: number; back: boolean; bottom: number;
  lift: number; thigh: Axis; calf: Axis; near: boolean; right: boolean;
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function axis(a: Point, b: Point): Axis {
  const d = distance(a,b);
  const nx = d > .01 ? (b[1] - a[1]) / d : 1;
  const ny = d > .01 ? (a[0] - b[0]) / d : 0;
  return (u, v = 0) => [mix(a[0], b[0], u) + nx * v, mix(a[1], b[1], u) + ny * v];
}

function limb(a: Pose, kit: Kit, pad: Pad, side: Side, near: number): Limb {
  const pelvis = stridePelvis(a);
  const leg = side < 0 ? a.left : a.right;
  const placed = pad.plant;
  const back = a.view === 'back';
  const x = side * 5 * a.twist * kit.heft;
  const socket: Point = [x + (pelvis?.shift ?? 0), a.hip + 1 + x * (pelvis?.roll ?? 0)];
  const knee: Point = placed?.knee ?? [leg[0], leg[1]];
  if (!placed) alignGroundKnee(a, side, socket, knee);
  const hint = paintedFootDirection(a,side);
  const lateral = placed ? Math.sin(placed.yaw) * a.dir :
    hint || (a.profile || a.view === 'side' ? .96 : .29 * side);
  const bottom = placed
    ? Math.max(placed.pad[1],placed.toe[1],placed.heel[1])+.25
    : pad.floor-pad.lift;
  const pitch = placed?.pitch ?? clamp(leg[4] * Math.sign(lateral), -.43, .93);
  const ankle: Point = placed?.ankle ?? [leg[2], bottom - 5.5 - Math.max(0,pitch)*3.9];
  const right = side === (paintedRightLeg.get(a) ?? (back ? a.dir : -a.dir));
  return {side,socket,knee,ankle,lateral,pitch,back:placed?Math.cos(placed.yaw)<0:back,
    bottom,lift:pad.lift,thigh:axis(socket,knee),calf:axis(knee,ankle),near:side===near,right};
}

function paint(c: Ctx, color: string, ink?: string, line = 0) {
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (ink && line > .02) {
    c.strokeStyle = ink;
    c.lineWidth = line;
    c.stroke();
  }
}
function ribbon(c: Ctx, color: string, ...points: Point[]) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i=1; i<points.length; ++i) c.lineTo(...points[i]);
  paint(c,color);
}
function mark(c: Ctx, color: string, weight: number, from: Point, to: Point, bend?: Point) {
  c.beginPath();
  c.moveTo(...from);
  if (bend) c.quadraticCurveTo(...bend,...to);
  else c.lineTo(...to);
  c.lineWidth=weight;
  c.strokeStyle=color;
  c.stroke();
}

// Trace both volumes with the same winding. Filling after the contour
// removes the inner seam of the joined knee even at full flexion.
function skin(c: Ctx, k: Kit, l: Limb) {
  const {thigh:t,calf:b,side,near} = l;
  const kind=k.kind, hard=kind==='cut'||kind==='flat'||kind==='noir'||kind==='pixel';
  const rounded=kind==='round'||kind==='rubber'||kind==='sticker';
  const hose=kind==='rubber', dots=kind==='noir';
  // Keep the legging with the physical player, across both palettes
  // and across a change of depth at the hip.
  const single=k.number==='7' && l.right;
  const tights=k.number==='21' || single;
  const skin=single ? '#0B3336' : tights ? '#254753' : k.skin;
  const shadow=single ? '#061E29' : tights ? '#132934' : dots ? k.ink : k.shade;
  const lit=single ? '#285356' : tights ? '#3B6975' : k.light;
  const bold=kind==='brush'||kind==='ink'||kind==='strip';
  const size=k.heft*(kind==='print'?.90:1);
  const up=(rounded?5.8:5.25)*size, cap=(rounded?4.24:3.76)*size;
  const ankle=(hose?3.05:2.43)*size, shin=cap*(hose?1 : 1.12);
  const shinEnd=1-Math.min(.28,2.8/Math.max(1,distance(l.knee,l.ankle)));
  const start=1-Math.min(.31,3.4/Math.max(1,distance(l.socket,l.knee)));
  c.beginPath();
  const soft=rounded || kind==='strip' || kind==='swing';
  const a1=t(1,1),a2=b(0,1);
  const dx=a1[0]-l.knee[0], dy=a1[1]-l.knee[1];
  const ex=a2[0]-l.knee[0], ey=a2[1]-l.knee[1];
  const dot=dx*ex+dy*ey;
  if (soft && dot>-.63) {
    // A single curve at a soft cartoon knee. Keep the sharp bend on
    // the ink styles and the returning calf in a deep tuck.
    const bevel=cap/Math.max(.95,1+dot);
    const joint=(n: number):Point => [l.knee[0]+(dx+ex)*n*bevel, l.knee[1]+(dy+ey)*n*bevel];
    c.moveTo(...t(.03,up));
    c.bezierCurveTo(...t(.37,up*1.15),...t(.58,up*.99),...t(.75,cap*1.04));
    c.quadraticCurveTo(...joint(1),...b(.25,shin));
    c.bezierCurveTo(...b(.43,shin*1.05),...b(.68,ankle*1.12),...b(1,ankle*.92));
    c.lineTo(...b(1,-ankle*.92));
    c.bezierCurveTo(...b(.68,-ankle*1.08),...b(.36,-shin*1.21),...b(.25,-shin));
    c.quadraticCurveTo(...joint(-1),...t(.75,-cap*1.04));
    c.bezierCurveTo(...t(.58,-up*.99),...t(.37,-up*1.15),...t(.03,-up));
  } else {
    c.moveTo(...b(0,cap*.96));
    if(hard) {
      c.lineTo(...b(.19,shin));
      c.lineTo(...b(.39,shin*.93));
      c.lineTo(...b(shinEnd,ankle));
    } else {
      c.bezierCurveTo(...b(.22,shin*1.17),...b(.40,shin),...b(shinEnd,ankle));
    }
    c.lineTo(...b(1,ankle*.92));
    c.lineTo(...b(1,-ankle*.92));
    c.lineTo(...b(shinEnd,-ankle));
    if(hard) {
      c.lineTo(...b(.42,-shin*1.03));
      c.lineTo(...b(.26,-shin));
      c.lineTo(...b(0,-cap*.96));
    } else {
      c.bezierCurveTo(...b(.47,-shin*.93),...b(.32,-shin*1.32),...b(0,-cap*.96));
    }
    c.quadraticCurveTo(...b(-.11),...b(0,cap*.96));
    c.closePath();
    c.moveTo(...t(.02,up));
    if(hard) {
      c.lineTo(...t(.59,up*.99)); c.lineTo(...t(start,cap*1.04)); c.lineTo(...t(1,cap));
      c.lineTo(...t(1.13,cap*.52)); c.lineTo(...t(1.16,-cap*.41)); c.lineTo(...t(1,-cap));
      c.lineTo(...t(.59,-up*.95)); c.lineTo(...t(.02,-up));
    } else {
      c.bezierCurveTo(...t(.38,up*1.13),...t(.79,cap*1.23),...t(1,cap));
      c.bezierCurveTo(...t(1.26,cap*.87),...t(1.24,-cap*.93),...t(1,-cap));
      c.bezierCurveTo(...t(.87,-cap*.98),...t(.51,-up*1.15),...t(.02,-up));
    }
  }
  c.closePath();
  c.save();
  if(k.line>.02) {
    c.strokeStyle=k.ink;
    c.lineWidth=2*k.line*.88;
    c.stroke();
  }
  c.fillStyle=skin;
  c.fill();
  c.clip();
  const n=-side;
  if(!near) {
    c.save();
    c.globalAlpha*=kind==='print'?.74:.42;
    c.fillStyle=shadow;
    c.fill();
    c.restore();
  }
  if(!hose) {
    c.save();
    c.globalAlpha*=kind==='flat'?.55:dots?.44:1;
    ribbon(c,shadow,t(.12,-n*up),t(.63,-n*up),t(.57,n*up*.28),t(.98,n*cap*.94),t(.91,n*up*1.32),t(.15,n*up));
    ribbon(c,shadow,b(.13,n*cap*1.17),b(.43,n*shin*.36),b(.91,n*ankle*.91),b(.99,n*shin*2),b(.17,n*shin*2));
    c.restore();
  }
  if(near && !hose && kind!=='pixel' && kind!=='flat') {
    const s=-n;
    ribbon(c,lit,t(.54,s*up*.85),t(.6,s*up*1.02),t(.91,s*cap*.89),t(.78,s*cap*.72));
    if(rounded || kind==='swing')
      mark(c,lit,.74,b(.22,s*shin*.70),b(.44,s*shin*.57),b(.34,s*shin*.82));
  }
  if (single) {
    ribbon(c,k.sock,b(.21,-shin*1.3),b(.32,shin*1.3),b(.39,shin*1.3),b(.28,-shin*1.3));
    mark(c,k.sock,.62,b(.36,-shin),b(.45,shin));
  }
  if (kind==='brush') {
    ribbon(c,lit,b(.08,-n*cap*.36),b(.31,-n*shin*.85),b(.69,-n*ankle*.62),b(.36,-n*shin*.38));
    mark(c,lit,.55,t(.58,-n*up*.62),t(.87,-n*cap*.83),t(.78,-n*up*.78));
  }
  if (kind==='ink') {
    for(let j=0;j<3;++j)
      mark(c,k.ink,.36,b(.29+j*.045,n*shin),b(.33+j*.034,n*(1.76+j*.49)));
    ribbon(c,k.ink,t(.82,-n*cap*.35),t(.83,-n*cap*.14),t(.87,n*cap*.42));
  }
  if (dots) {
    c.fillStyle=k.ink;
    for(let i=0;i<6;i++) for(let j=0;j<3;j++) {
      const [x,y]=b(.27+.069*i+.028*(j%2),n*(.54+j*1.36));
      c.fillRect(x,y,.43+j*.12,.43+j*.12);
    }
  }
  if (bold || dots) {
    ribbon(c,k.ink,b(.06,n*2.7),b(.11,n*2.3),b(.29,n*1.3));
    if (kind==='brush'||kind==='strip') mark(c,k.ink,.34,t(.85,-n*2.6),t(.92,-n*2));
  }
  c.restore();
}

function sock(c:Ctx,k:Kit,l:Limb) {
  const b=l.calf;
  const stripe=k.kind==='print'||k.kind==='strip'||k.kind==='pixel';
  const hose=k.kind==='rubber';
  const size=k.heft*(hose?1.14:1);
  const height=hose?4.8:stripe?10.2:7.55;
  const cuff=1-Math.min(.53,height/Math.max(1,distance(l.knee,l.ankle)));
  const top=3.33*size, seat=2.62*size;
  const loose=(hose||k.kind==='round')?1.22:.18;
  c.beginPath();
  c.moveTo(...b(1.06,-seat));
  c.quadraticCurveTo(...b(cuff+.06,-top),...b(cuff,-top));
  c.quadraticCurveTo(...b(cuff+.04),...b(cuff,top));
  c.quadraticCurveTo(...b(cuff+.03,top+loose),...b(1.06,seat));
  paint(c,k.sock,k.ink,k.line*.74);
  const band=stripe?k.jersey:k.fold;
  if (stripe || k.kind==='noir' || k.kind==='cut') {
    for (const f of stripe?[.14,.34]:[.22]) {
      const y=mix(cuff,1,f), w=mix(top,seat,f)-.1;
      mark(c,band,stripe?.85:.49,b(y,-w),b(y,w),b(y+.03));
    }
  }
  if (hose||k.kind==='round') {
    mark(c,k.ink,k.line*.62,b(cuff+.098,-top),b(cuff+.085,top),b(cuff+.16));
    mark(c,k.sock,1.47,b(cuff+.039,-top),b(cuff+.032,top),b(cuff+.098));
  }
}

function kneePad(c:Ctx,k:Kit,l:Limb) {
  if(k.number!=='10'||l.right)return;
  const {thigh:t,calf:b}=l;
  const w=k.heft*4.49;
  c.beginPath();
  c.moveTo(...t(.84,-w));
  c.quadraticCurveTo(...t(.89),...t(.84,w));
  c.bezierCurveTo(...t(1.18,w*1.06),...b(-.09,w*1.17),...b(.22,w*.98));
  c.quadraticCurveTo(...b(.27),...b(.22,-w*.98));
  c.bezierCurveTo(...b(-.11,-w*1.1),...t(1.22,-w*1.13),...t(.84,-w));
  paint(c,'#21212F',k.ink,k.line*.84);
  c.save();
  c.clip();
  ribbon(c,'#383749',t(.85,-w),t(.85,w),b(.14,w*.64),b(.06,-w*.71));
  mark(c,'#656272',.6,t(.9,-w*.83),t(.9,w*.21));
  c.restore();
}

function shoe(c:Ctx,k:Kit,l:Limb) {
  const style=k.kind, side=l.lateral<0?-1:1;
  const wide=style==='rubber'||style==='round'||style==='sticker';
  const angular=style==='cut'||style==='noir'||style==='pixel';
  const quiet=style==='flat'||style==='print';
  const shade=k.trim, white=k.stripe;
  const base=style==='strip'?gold:style==='rubber'||style==='round'?k.jersey:
    style==='flat'?k.trim:style==='swing'||style==='print'||style==='sticker'||style==='brush'?k.stripe:k.shoe;
  const view=Math.abs(l.lateral), profile=clamp(view);
  const size=(wide?1.13:style==='print'?.91:1)*(.7+.3*k.heft);
  const x0=-4.28-(wide?.73:0), x1=4.78+6.15*profile;
  const freeHeight = l.bottom-l.ankle[1];
  const soleSpan = Math.max(1,l.pitch<0 ? -x0-.8 : x1-1.27);
  const reach = clamp((freeHeight/size-3.85)/soleSpan,0,1);
  const tilt = Math.sign(l.pitch)*Math.min(1.08,Math.abs(l.pitch),Math.asin(reach)+.038);
  const sin=Math.sin(tilt), cos=Math.cos(tilt);
  const tread=l.back?clamp((l.lift-2.4)/7)*(1-profile):0;
  // Fix the lower edge to the observed contact patch, even when a free
  // heel turns up. The upper still wraps the end of the painted sock.
  const low=Math.max(0,sin*(sin>0?x1-1.27:x0+.8));
  const y=l.bottom-low*size-k.line*.4;
  const height=clamp((y-l.ankle[1])/Math.max(.68,size*cos),4.05,7.85);
  const x=l.ankle[0]-side*sin*height*size;
  c.save();
  c.translate(x,y);
  c.scale(side*size,size);
  c.rotate(tilt);
  c.lineJoin=style==='pixel'?'miter':'round';
  const nose=wide?5.24:3.98;
  c.beginPath();
  c.moveTo(x0,-1);
  if(angular) {
    c.lineTo(x0+.4,-height-1.22);
    c.lineTo(-.3,-height+.42);
    c.lineTo(2.82,-height-1.25);
    c.lineTo(x1-2.17,-nose-.82);
    c.lineTo(x1,-3.34);
    c.lineTo(x1,-.65);
  } else {
    c.bezierCurveTo(x0-.38,-height-1.9,x0+.64,-height-2.4,-1.46,-height-.33);
    c.quadraticCurveTo(.36,-height+1.1,2.32,-height-1.18);
    c.quadraticCurveTo(3.95,-height-1.76,4.22,-nose-.17);
    c.bezierCurveTo(x1-.35,-nose-.81,x1+.74,-2.3,x1,-.75);
  }
  c.quadraticCurveTo(x1-.62,0,x1-1.95,0);
  c.lineTo(x0+.87,0);
  c.quadraticCurveTo(x0,0,x0,-1);
  paint(c,base,k.ink,k.line/size);
  c.save();
  c.clip();
  if (!quiet)
    ribbon(c,shade,[x0,-height-1.15],[x0+1.43,-height+1.73],[3,-2.12],[x0,-.73]);
  if(profile>.34) {
    c.beginPath();
    c.moveTo(x0-.42,-4.1);
    c.quadraticCurveTo(.44,-1.62,x1-.34,-3.55);
    c.lineTo(1.72,-1.76);
    c.lineTo(x0-.5,-2.46);
    paint(c,base===white?shade:white);
  }
  if(style==='brush'||style==='sticker'||style==='swing') {
    c.beginPath();
    c.moveTo(x0,-height-.95);
    c.lineTo(-1.32,-height+.53);
    c.quadraticCurveTo(2.71,-height-.02,x1-.62,-nose+1.23);
    c.lineTo(x1-.32,-1.42);
    c.quadraticCurveTo(x1*.5,-3.32,-.03,-3.48);
    c.lineTo(x0,-2.78);
    paint(c,style==='sticker'?k.jersey:k.trim);
  }
  const toeBox=style==='round'||style==='rubber';
  if (toeBox) {
    c.beginPath();
    c.moveTo(x1-4.1,-.89);
    c.quadraticCurveTo(x1-4.2,-5.5,x1+1.6,-4.32);
    c.lineTo(x1+1.6,0);
    paint(c,white,k.ink,k.line*.48);
  }
  c.beginPath();
  c.moveTo(x0-1,-2.28);
  c.quadraticCurveTo(x1*.16,-.84,x1+1,-2.13);
  c.lineTo(x1+1,1);
  c.lineTo(x0-1,1);
  paint(c,white,style==='flat'?white:k.ink,k.line*.39);
  if(quiet||angular)mark(c,shade,quiet?.9:.56,[x0,.02],[x1,-.29]);
  if(style==='print') {
    ribbon(c,shade,[x0,-height-.38],[-1.52,-height+.38],[.64,-1.47],[x0-1,-.15]);
    for(let i=0;i<2;i++) mark(c,shade,.81,[.46+i*.97,-height+.35+i*1.1],[3.2+i*.96,-height+.1+i*1.1]);
  }
  if(!quiet && tread<.59) {
    const lace=base===white && style!=='sticker'&&style!=='brush'&&style!=='swing'?k.trim:white;
    for(let i=0;i<2;++i) {
      const w=mix(1.91,1.07,profile);
      const u=(3.07+i*1.16)*profile;
      const v=-height+(i+.22)*height*.25;
      mark(c,lace,.88,[u-w,v+.29],[u+w,v-.29],[u,v-.45]);
    }
  }
  if(l.back && profile<.66) {
    c.save();c.globalAlpha*=1-profile*.8;
    ribbon(c,shade,[x0,-height+1],[.2,-height+.8],[3.1,-3.32],[x0,-2.35]);
    mark(c,white,.68,[-2.66,-height+1.65],[1.67,-height+1.65]);
    c.restore();
  }
  if(tread>.015) {
    const tip=-1.6-5.36*tread;
    c.beginPath();
    c.moveTo(x0-.2,.7);
    c.lineTo(x0+.06,tip+1.72);
    c.quadraticCurveTo(0,tip-1.42,x1-.09,tip+1.59);
    c.lineTo(x1+.05,.22);
    paint(c,k.ink,white,.71);
    if(tread>.45) mark(c,k.sock,.55,[-1.9,tip+2.54],[1.85,tip+2.23]);
  }
  c.restore();
  c.restore();
}

function shorts(c:Ctx,a:Pose,k:Kit,l:Limb) {
  const {side:s, thigh:t} = l;
  const angular=k.kind==='cut'||k.kind==='pixel'||k.kind==='noir';
  const round=k.kind==='rubber'||k.kind==='round'||k.kind==='sticker';
  const jersey=l.near || a.view!=='side' ? k.jersey:k.fold;
  const hem=clamp(10.4/Math.max(9,distance(l.socket,l.knee)),.38,.68);
  const width=(round?6.86:6.26)*k.heft;
  const outer=t(hem,width*s),inner=t(hem,-width*s);
  const offset=stridePelvis(a)?.shift??0;
  const belt:Point=[10*a.twist*k.heft*s+offset,a.hip-.85];
  const crotch:Point=[offset-s*1.5,a.hip+.16];
  const under=t(hem-.092,0);
  const fold=t(hem+.07,-width*s*.8);
  c.beginPath();
  c.moveTo(...crotch);
  c.lineTo(...belt);
  if (angular) {
    c.lineTo(...t(.27,s*(width+.17)));
    c.lineTo(...outer);
    c.lineTo(...t(hem-.06,s*.3));
    c.lineTo(...inner);
  } else {
    c.quadraticCurveTo(...t(.26,s*(width+1.26)),...outer);
    c.quadraticCurveTo(...under,...inner);
  }
  c.quadraticCurveTo(...fold,...crotch);
  paint(c,jersey,k.ink,k.line*.86);
  c.save();c.clip();
  ribbon(c,k.fold,crotch,t(.32,s*2.36),t(.27,s*.21),inner,t(.05,-s*width*1.28));
  const broad=k.kind==='print'||k.kind==='flat'||k.kind==='rubber';
  const band=broad?.33:.69;
  const edge=k.kind==='round'||k.kind==='swing'?k.stripe:k.trim;
  const out=t(hem,width*s*band);
  const inset:Point=[belt[0]-(broad?4.32:2.57)*s,belt[1]];
  c.beginPath();
  c.moveTo(...inset);c.lineTo(belt[0]+s*3,belt[1]-1.2);
  c.lineTo(...t(.34,s*(width+2.7)));
  c.lineTo(...t(hem+.11,s*(width+1.72)));
  c.lineTo(...out); c.quadraticCurveTo(...t(.21,s*width*band),...inset);
  paint(c,edge);
  if(edge!==k.stripe)mark(c,k.stripe,.96,inset,out,t(.21,s*width*band));
  if(k.kind==='brush') {
    ribbon(c,k.fold,t(.23,-s*4),t(.38,-s),t(.36,s*3.2),t(.32,-s*1.7));
    mark(c,k.stripe,.65,inset,t(hem-.04,s*width*.55),t(.25,s*width*.52));
  }
  if(!l.near || k.kind==='noir'||k.kind==='brush'||k.kind==='ink')
    ribbon(c,k.fold,t(.12,-s*3),t(.30,-s*2.17),t(.40,s*3.35),t(.28,-s*.38));
  const dip=t(hem-(angular?.12:.094));
  mark(c,k.stripe,k.kind==='ink'?2.62:2.15,inner,outer,dip);
  if(k.kind==='ink'||k.kind==='brush'||k.kind==='strip')
    ribbon(c,k.ink,t(.22,-s*3.9),t(.24,-s*2.24),t(.31,s*1.82));
  c.restore();
}

export function drawLegs(c: Ctx, a: Pose, style: Kit, left: Pad, right: Pad) {
  const near = a.view==='back' ? a.rearNearLeg??-1 : -1;
  const k=style;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  const width=10*a.twist*k.heft;
  const shift=stridePelvis(a)?.shift??0;
  const y=a.hip;
  // Back the split hems with the same fabric through a high knee lift.
  c.beginPath();
  c.moveTo(shift-width,y-.84);
  c.lineTo(shift+width,y-.84);
  c.quadraticCurveTo(shift+width+1.4,y+6,shift+width*.73,y+7.9);
  c.quadraticCurveTo(shift,y+9.16,shift-width*.73,y+7.9);
  c.quadraticCurveTo(shift-width-1.4,y+6,shift-width,y-.84);
  paint(c,k.fold,k.ink,k.line*.8);
  for (const s of [near===1?-1:1,near===1?1:-1] as const) {
    const l=limb(a,k,s<0?left:right,s,near);
    skin(c,k,l);
    kneePad(c,k,l);
    sock(c,k,l);
    shoe(c,k,l);
    shorts(c,a,k,l);
  }
  c.restore();
}
