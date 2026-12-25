import {PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {mix,smooth,v} from '../../../../src/render/toon/mesh';
import type {Key,Phrase,Reach} from './score';
import windmill from './windmill';

const ids=['RG01','RG02','RG03','RG04','RG05','RG06','RG07','RG08','RG09'] as const;
type Take=typeof ids[number];

// Both callers latch on entry. Keep six of fifteen lanes for the two
// existing tomahawks. Reflection and court end do not change the draw.
export function rimgrazerVariant(s:MatchState,p:PlayerState):Take|undefined {
  if(p.actionId!==44||s.dunkClip!=='Dunk_Tomahawk'||s.dunkRoll===undefined||
    s.phase!==P.Dunk||s.owner!==p.index||s.stop||s.blocked||s.sky||s.oop||s.ultimate||
    s.dunkCatch||(s.caller!==-1&&(s.relayReceiver??-1)>=0)||
    p.actionFlags&(F.Signature|F.Ultimate|F.TwoHanded|F.ReleasePassed))return;
  const lane=Math.round(Math.abs(p.y)*4),pace=Math.round(Math.hypot(p.vx,p.vy)*3);
  return ids[(s.dunkRoll+lane+pace+9)%15];
}

const high:Reach=[1,[.32,.65,.69],[-.41,.86,.32]];
const brace:Reach=[1,[.58,-.12,.81],[-.36,.83,.42]];
const wing:Reach=[1,[.96,.14,.23],[.94,.08,.33]];
const brake:Reach=[1,[.63,-.52,-.58],[.47,-.85,-.25]];
const fold:Reach=[1,[.27,-.8,.54],[-.83,.23,.51]];
const trail:Reach=[1,[.34,-.41,-.85],[.19,-.82,-.54]];
const low:Reach=[1,[.39,-.91,.1],[.12,-.92,.37]];
const fan:Reach=[1,[.78,-.37,.5],[.62,-.05,.78]];
type Trunk=[lean:number,turn:number,roll:number,guide:Reach];
type Track=[tick:number,x:number,y:number,z:number][];
interface Motion {
  phrase:Phrase;
  path:Track;
  legs:Track;
  turn:number;
  hold:number;
  hang:number;
  land:number;
}
// Keep the shared carrier at every grip knot, then author the free arm,
// strike and full release. Legs use lead/trail pitch and outward flare.
// Ball coordinates are chest local, time in simulation ticks from release.
function take(poses:Trunk[],path:Track,legs:Track,turn:number,hold:number,hang:number):Motion {
  const knots=[.096,.182,.338,.471,.565,.685,.824];
  const keys=windmill[44].keys.map((k):Key=>{
    const pose=poses[knots.indexOf(k[0])];
    if(!pose&&k[0]>0&&k[0]<.824)return [k[0],0,0,0,k[4],k[5]];
    return pose?[k[0],pose[0],pose[1],pose[2],k[4],pose[3]]:k;
  });
  // Interpolate omitted torso and guide keys on the same clock as the
  // hand, without introducing a neutral pose between authored beats.
  for(let i=1;i<keys.length&&keys[i][0]<.824;i++){
    if(knots.includes(keys[i][0]))continue;
    const a=keys[i-1],b=keys[i+1],t=(keys[i][0]-a[0])/(b[0]-a[0]);
    const l=a[5]!,r=b[5]!;
    const blend=(j:1|2):Reach[1]=>[mix(l[j][0],r[j][0],t),mix(l[j][1],r[j][1],t),mix(l[j][2],r[j][2],t)];
    keys[i]=[keys[i][0],mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t),keys[i][4],
      [mix(l[0],r[0],t),blend(1),blend(2)]];
  }
  return {phrase:{lead:'hand',keys},path,legs,turn,hold,hang,land:hang+18};
}

const motions:Record<Take,Motion>={
  // F96–128. Rise straight through the guard, split late and recoil.
  RG01:take([[14,-12,6,fold],[6,-6,3,brace],[-6,5,-4,high],[-4,1,2,brace],[8,-12,6,low],[-6,-16,7,fan],[12,2,0,low]],
    [[-44,6,-6,23],[-33,10,16,24],[-19,16,35,15],[-9,15,39,9]],
    [[-25,0,0,0],[-12,.15,-.34,.07],[2,.74,-.53,.13],[12,.34,-.15,.17],[22,0,0,0]],-.45,3,4),
  // F430–475. Long arched windup, hard trailing arm and a quick peel.
  RG02:take([[17,9,-4,brace],[2,17,-8,fan],[-14,24,-10,brake],[-9,14,-5,trail],[12,-17,9,trail],[6,-23,8,wing],[16,-6,2,fold]],
    [[-44,14,2,22],[-34,22,28,7],[-23,22,27,-22],[-14,20,30,-18],[-8,18,37,3]],
    [[-25,0,0,0],[-11,-.44,-.72,.12],[1,.08,-.5,.09],[11,.5,.24,.1],[21,0,0,0]],.78,2,3),
  // F799–839. Pull in tight past the backpedal, lengthen on the hit.
  RG03:take([[18,-16,7,fold],[13,-19,8,fold],[1,-8,6,fold],[-7,6,8,low],[4,-6,3,brake],[10,11,-4,brace],[9,7,-3,fan]],
    [[-44,0,-6,22],[-32,8,-3,25],[-21,21,26,9],[-13,19,36,-9],[-7,17,38,6]],
    [[-25,0,0,0],[-14,-.32,.57,.09],[-2,.13,-.23,.04],[9,.94,.42,.08],[24,0,0,0]],-.64,8,6),
  // F984–990. Sweep laterally behind the shoulder at constant height.
  RG04:take([[10,11,-4,brace],[3,20,-6,wing],[-5,30,-12,wing],[-1,19,-10,fan],[10,-14,5,brake],[1,-25,10,trail],[14,-7,3,fan]],
    [[-44,9,4,24],[-31,26,18,16],[-21,37,18,-4],[-14,32,19,-13],[-7,23,32,5]],
    [[-25,0,0,0],[-12,.53,-.48,.26],[3,-.35,.34,.21],[14,-.18,.16,.12],[24,0,0,0]],.98,4,6),
  // Boston F1320–36. Both hands show, dip and reverse over the head.
  // Distances from the shoulder midpoint in the turning player's frame.
  RG05:take([[9,-8,3,brace],[-4,2,1,high],[17,9,-4,fold],[-12,0,0,high],[-10,0,0,high],[2,-3,2,fan],[15,0,2,brace]],
    [[-45,4,-8,22],[-34,1,23,19],[-21,8,-16,21],[-17,8,-15,21],[-11,4,12,25],[-6,0,30,7],[-2,0,28,-10]],
    [[-25,0,0,0],[-15,.82,.49,.15],[-6,.61,.29,.11],[5,-.27,-.36,.08],[22,0,0,0]],Math.PI,5,6),
  // Indiana F1560–1605. Low gather, shield, deep draw, swing both feet.
  RG06:take([[21,-8,4,fold],[11,7,-2,brace],[-10,18,-8,brace],[-12,15,-7,wing],[7,-14,7,fan],[-12,-9,2,brake],[6,6,-4,low]],
    [[-44,6,-10,19],[-32,16,11,21],[-22,26,21,-6],[-14,21,18,-24],[-7,18,34,1]],
    [[-25,0,0,0],[-10,-.51,-.22,.04],[-2,-.39,-.09,.06],[12,.76,.66,.13],[26,0,0,0]],-.26,7,8),
  // F2178–96. Pair the hands on the catch, center dip and short snap.
  RG07:take([[12,3,0,brace],[-8,-4,2,high],[9,-11,6,fold],[3,-4,1,brace],[12,-16,5,fan],[8,-7,1,low],[17,6,-2,brake]],
    [[-44,2,7,22],[-34,0,24,16],[-20,1,-10,23],[-16,1,-8,24],[-7,0,26,15]],
    [[-25,0,0,0],[-14,-.58,-.51,.04],[-3,.37,.19,.07],[10,.21,-.44,.19],[22,0,0,0]],.52,2,4),
  // F2377–2412. Paired overhead lift from the stagger, single exit kick.
  RG08:take([[14,-20,6,fold],[4,-26,7,high],[-7,-15,3,high],[-5,8,-4,wing],[7,17,-8,brake],[-3,24,-9,fan],[11,8,-2,low]],
    [[-44,3,-7,23],[-30,2,22,18],[-19,0,27,14],[-8,0,29,10]],
    [[-25,0,0,0],[-10,-.21,-.61,.18],[1,.13,-.38,.09],[13,.95,-.24,.21],[24,0,0,0]],-1.15,6,6),
  // F2650–76. High outside sweep, guide opens, legs drift together.
  RG09:take([[15,14,-6,brace],[0,9,-3,high],[-6,18,-9,high],[-8,22,-12,wing],[5,-13,8,wing],[-6,-19,11,brake],[13,-4,2,fan]],
    [[-44,8,8,25],[-32,11,30,19],[-18,32,29,9],[-9,20,36,11]],
    [[-25,0,0,0],[-11,-.39,-.48,.17],[2,.05,.01,.06],[10,.54,.47,.04],[25,0,0,0]],.87,6,7),
};

export function rimgrazerFinish(s:MatchState,p:PlayerState){
  const id=rimgrazerVariant(s,p);
  return id&&motions[id].phrase;
}
export function rimgrazerMotion(id:string|undefined){
  return id&&Object.hasOwn(motions,id)?motions[id as Take]:undefined;
}
export function sampleTrack(track:Track,beat:number){
  let i=1;
  while(i<track.length-1&&beat>track[i][0])i++;
  const a=track[i-1],b=track[i],t=smooth((beat-a[0])/(b[0]-a[0]));
  return v(mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t));
}
