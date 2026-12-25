import { EWebAction as Action, type PlayerState, type MatchState } from '../../../sim/types';
import type { Arm, Leg } from '../body';
import type { ActionPoseResult, WebActionPoseInput } from './actionPoses';

import type { CourtCamera } from '../../court';
import type { JointPose } from '../poseBlend';
import { actorScale } from '../ball';
import { elbow } from '../dunks/mechanics.mjs';
interface BoxContext { cam:CourtCamera; previous?:JointPose; dir:number }
type View = WebActionPoseInput['view'];
type Key = [at: number, body: [hip: number, lean: number, twist: number, tilt: number, squish: number],
  rear: Arm, front: Arm, left: Leg, right: Leg, mood?: ActionPoseResult['mood']];

const guard: Key = [0, [-35, .12, .97, -.07, .04],
  [26,-51,39,-44,'open',2], [-25,-50,-38,-44,'open',-2], [-18,-21,-25,-5,0], [19,-22,24,-5,0]];

// Bite on the first step, cross the shoes, then discover the floor.
// Keep one palm planted through the bounce, until the knee gets underneath.
const ankles: Key[] = [
  guard,
  [.16, [-38,.45,.78,-.22,0], [30,-61,44,-72,'open',.9], [-8,-50,-22,-44,'open',-1.9],
    [-4,-23,9,-12,-.6], [22,-23,27,-5,0], 'shock'],
  [.31, [-30,-.32,.86,.36,.04], [17,-64,32,-76,'open',.8], [-27,-56,-40,-67,'open',-.9],
    [12,-23,26,-8,-.5], [-2,-14,-14,-5,.2], 'shock'],
  [.48, [-10,-.65,.9,.21,.16], [6,-44,21,-49,'open',1], [-30,-15,-43,-5,'open',-2.5],
    [-19,-9,-38,-6,.75], [22,-15,43,-11,-.95], 'dizzy'],
  [.59, [-15,-.48,.91,-.19,.02], [11,-39,23,-52,'open',.5], [-30,-20,-43,-5,'open',-2.5],
    [-18,-12,-36,-7,.6], [19,-28,40,-26,-.9], 'dizzy'],
  [.69, [-12,-.39,.94,.29,.08], [14,-36,27,-28,'open',1.8], [-27,-19,-43,-5,'open',-2.5],
    [-17,-12,-34,-6,.55], [20,-16,40,-8,-.85], 'dizzy'],
  [.85, [-24,.35,.82,-.31,.11], [27,-38,33,-22,'open',2.5], [-11,-25,-22,-5,'open',-2.7],
    [-14,-12,-29,-7,.56], [22,-26,26,-5,0], 'blink'],
  [1, guard[1], guard[2], guard[3], guard[4], guard[5]],
];

const cut: Key[] = [
  [0, [-41,.21,.8,-.1,0], [22,-48,32,-59,'fist',.7], [-16,-52,-29,-44,'fist',-2.2],
    [-16,-26,-26,-14,-.58], [20,-26,25,-5,0]],
  [.28, [-31,-.31,.96,.18,.09], [19,-45,33,-37,'open',2], [-34,-45,-27,-60,'fist',-.42],
    [-16,-21,-21,-5,0], [18,-24,30,-5,0]],
  [.48, [-34,.4,.71,-.24,.04], [27,-45,36,-61,'open',.36], [-10,-43,-26,-34,'open',-2.1],
    [-13,-19,-24,-6,.16], [19,-31,30,-5,0]],
  [.73, [-43,.35,.84,-.19,-.02], [30,-75,38,-91,'open',.32], [-13,-53,-27,-43,'fist',-2],
    [14,-40,2,-22,-.52], [2,-23,-19,-13,.68]],
  [1, [-40,.18,.95,-.09,.01], [30,-66,42,-78,'open',.68], [-10,-50,5,-44,'open',1.9],
    [20,-24,25,-5,0], [-16,-27,-21,-13,.6]],
];

interface Brace { x:number; y:number; time:number; dir:number; stepping:number; lift:number; id:string }
const braces = new WeakMap<CourtCamera,Map<number,Brace>>();

function boxPose(p:PlayerState,s:MatchState,view:View,sign:number,context?:BoxContext):ActionPoseResult {
  const seal=p.actionId===Action.BoxOut, spin=p.actionId===Action.BoxSpinOff;
  // SpinOff inherits the pin's contact age rather than starting at phase zero.
  const turn=spin ? Math.min(1,Math.max(0,(p.actionAge-.288)/.32)) : 0;
  const pivot=spin ? Math.sin(Math.PI*turn) : 0;
  const press=Math.sin(Math.max(0,p.actionAge-p.actionSpan)*3*Math.PI);
  const load=Math.min(1,p.actionPhase*1.7);
  const hip=(seal?-37:-39)+load*(seal?3:1)+press*.95+2*pivot;
  const lean=sign*(seal ? .12-.27*load-.04*press : .21+.05*press-.25*pivot);
  const twist=(view==='side'?.79:.96)-.17*pivot;
  const tilt=-.63*lean+sign*(seal?-.11:-.04);
  const prev=context?.previous;
  const dir=context?.dir??1;
  const side=view==='side';
  let flip=prev && prev.dir!==dir;
  let shift=0, step=0, swing=0, continuous=false;
  if(context){
    let players=braces.get(context.cam);
    if(!players)braces.set(context.cam,players=new Map());
    const last=players.get(p.index);
    if(last && prev && last.id===p.id && s.live>=last.time && s.live-last.time<.12){
      // Facing can flip between held drawings. Use the last authored direction.
      flip=last.dir!==dir;
      continuous=true;
      const basis=context.cam.lens.matrixWorld.elements;
      shift=dir*42*((p.x-last.x)*basis[0]+(p.y-last.y)*basis[2])/actorScale(p);
      step=flip ? -last.stepping : last.stepping;
      swing=last.lift;
      // One planted shoe absorbs the actual court displacement while the
      // other resets. Keep stepping when the seal clock has already stopped.
      if(!step){
        const l=(flip?-prev.right[2]:prev.left[2])-shift;
        const r=(flip?-prev.left[2]:prev.right[2])-shift;
        if(l < -24 || l > -7 || r > 24 || r < 7 || spin)
          step=spin ? sign : Math.abs(l+16)>Math.abs(r-16) ? -1 : 1;
      }
      if(step)swing=Math.min(1,swing+(s.live-last.time)/.125);
    }
    players.set(p.index,{x:p.x,y:p.y,time:s.live,dir,stepping:swing===1?0:step,lift:swing===1?0:swing,id:p.id});
  }
  function foot(which:number):Leg {
    const prior=(flip ? which>0 : which<0)?prev?.left:prev?.right;
    const width=(seal?20:16)*(side?.86:1);
    const target=which*width;
    let x=target, lift=0;
    if(prior && continuous){
      const start=flip?-prior[2]:prior[2];
      const planted=start-shift;
      if(step===which){
        const stride=Math.sin(Math.PI*swing);
        x=planted+(target+Math.max(-7,Math.min(7,shift))-planted)*swing;
        lift=stride*(spin?7:5);
      } else x=planted;
      x=start+Math.max(-13,Math.min(13,x-start));
      x=which*Math.min(27,Math.max(5,x*which));
    }
    const sx=which*5.4*twist,sy=hip+1;
    const dx=x-sx,dy=-5-lift-sy;
    const d=Math.hypot(dx,dy);
    const fold=(side?.76:which*.62)*Math.sqrt(Math.max(0,484-d*d*.25))/d;
    return [sx+dx*.5+dy*fold,sy+dy*.5-dx*fold,x,-5-lift,which*lift*.024];
  }
  function arm(which:number):Arm {
    const outside=which===sign;
    const root=which*8.6*twist;
    const sx=root*Math.cos(lean)+22*Math.sin(lean),sy=hip+root*Math.sin(lean)-22*Math.cos(lean);
    // Hold bent elbows outside the jersey, with the pinned shoulder and
    // hand leading out of contact while the other arm protects the chest.
    const x=seal ? which*(31+4*load) : outside ? which*(33+2*turn) : which*(2+5*turn);
    const y=hip+(seal ? (outside?-18:-11)-3*press : outside ? -25-7*pivot : -14-4*turn);
    const prior=(flip ? which>0 : which<0)?prev?.front:prev?.rear;
    const startX=prior ? (flip ? -prior[2] : prior[2]) : x;
    const amount=prior ? Math.min(1,15/Math.max(.01,Math.hypot(x-startX,y-prior[3]))) : 1;
    const wx=startX+amount*(x-startX);
    const wy=prior ? prior[3]+amount*(y-prior[3]) : y;
    const joints=elbow([sx,sy],wx,wy,which,Math.atan2(1,which*(seal?.55:outside?.08:.81)));
    return [...joints,'open',which*(seal?1.6:outside?.53:.92)];
  }
  return {hip,lean,twist,tilt,squish:0,mood:'focus',left:foot(-1),right:foot(1),front:arm(-1),rear:arm(1)};
}

function sample(keys: Key[], phase: number, sign: number, view: View): ActionPoseResult {
  let i = 1;
  while (i < keys.length - 1 && phase > keys[i][0]) ++i;
  const a = keys[i - 1], b = keys[i];
  const u = Math.min(1, Math.max(0, (phase - a[0]) / (b[0] - a[0])));
  const t = u * u * (3 - 2 * u);
  const mix = (x: number, y: number) => x + (y - x) * t;
  const side = view === 'side';
  const width = sign * (side ? .86 : 1);
  const near = t < .5 ? a : b;
  const body = (n: number) => mix(a[1][n], b[1][n]);
  function arm(n: 2 | 3): Arm {
    const x = a[n], y = b[n];
    return [width * mix(x[0], y[0]), mix(x[1], y[1]), width * mix(x[2], y[2]),
      mix(x[3], y[3]), near[n][4], sign * mix(x[5], y[5])];
  }
  function leg(n: 4 | 5): Leg {
    const x = a[n], y = b[n];
    return [width * mix(x[0], y[0]), mix(x[1], y[1]), width * mix(x[2], y[2]),
      mix(x[3], y[3]), sign * mix(x[4], y[4])];
  }
  return {
    hip: body(0), lean: sign * body(1), twist: body(2) * (side ? .8 : 1),
    tilt: sign * body(3), squish: body(4), mood: near[6] ?? 'focus',
    rear: arm(sign > 0 ? 2 : 3), front: arm(sign > 0 ? 3 : 2),
    left: leg(sign > 0 ? 4 : 5), right: leg(sign > 0 ? 5 : 4),
  };
}

export function footworkPose(p: PlayerState, s: MatchState, view: View, context?: BoxContext): ActionPoseResult | undefined {
  if (s.owner === p.index || p.z > .04) return;
  const sign = (p.actionSide || (p.actionMirror ? -1 : 1)) * (view === 'front' ? -1 : 1);
  switch (p.actionId) {
    case Action.AnkleBroken: return sample(ankles, p.actionPhase, sign, view);
    case Action.Cut:
      // A route can remain assigned after the clip ends. Hand the stride
      // back to locomotion rather than dragging a frozen foot across court.
      if (p.actionPhase >= 1) return;
      return sample(cut, p.actionPhase, sign, view);
    case Action.BoxSpinOff:
      if (p.actionPhase >= 1) return;
      return boxPose(p,s,view,sign,context);
    case Action.BoxOut:
    case Action.BoxPinned:
      return boxPose(p,s,view,sign,context);
  }
}
