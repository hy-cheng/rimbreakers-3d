import { PlayPhase, type MatchState } from '../../sim/types';
import type { Arm } from './body';
import type { JointPose } from './poseBlend';
import { elbow } from './dunks/mechanics.mjs';
import { ease } from './dunks/playback';

// Seconds from the end of Tell, reach, height, controlling hand (zero at floor).
type Key = [number,number,number,number];
const dani:Key[] = [
  [-.75,23,44,1],[-.47,27,0,0],[-.22,22,46,1],[.01,24,0,0],
  [.215,20,52,1],[.417,20,90,1],[.52,19,88,1],[.63,19,63,1],[.72,10,49,1],
  // Sell the step through, push into the lane, collect outside the knee.
  [.89,32,0,0],[1.10,23,45,1],
];
const ji:Key[] = [
  [-.75,24,46,1],[-.55,29,0,0],[-.36,25,45,1],[-.17,28,0,0],
  [.04,25,48,1],[.25,20,0,0],[.47,-10,43,-1],[.74,31,0,0],[.89,16,45,1],
];
const tala:Key[] = [
  [-.75,22,46,1],[-.51,24,0,0],[-.26,21,47,1],[0,22,0,0],
  [.25,25,46,1],[.41,32,43,1],[.64,38,0,0],[.82,30,39,-1],
  [.90,21,43,-1],[1.02,-1,35,-1],[1.16,-19,0,0],[1.37,-24,42,-1],
  [1.60,-25,0,0],[1.82,-19,45,-1],[2.03,-3,0,0],[2.24,23,47,1],
];
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function ultimateHandle(s:MatchState, radius:number) {
  const tell = s.phase === PlayPhase.Tell;
  if (!tell && (s.phase !== PlayPhase.Dunk || !s.ultimate)) return;
  const name=s.players[s.owner]?.ultName;
  if (tell && (name==='Seismic Slam' || name==='Redline')) {
    const u=(s.playElapsed??0)/(s.playDuration||.75);
    const load=ease(u/.60), drive=ease((u-.60)/.40);
    // Gather into the hip, then lift to the first Landslide socket.
    const pocket=name==='Redline'?14:9;
    return {x:mix(mix(25,pocket,load),21,drive), y:mix(mix(-50,-39,load),-58,drive),
      left:0,weight:1,fake:0,power:true};
  }
  const keys=name==='Breakaway Swing'?dani:name==='Ankle Tax'?tala:name==='Vanishing Act'?ji:undefined;
  if (!keys) return;
  if (!tell && s.dunkClip !== (keys===dani?'UpAndUnder':keys===ji?'PivotSpinDunk':'ShammgodDunk')) return;
  const plant=s.dunkTakeoff ?? 0;
  const t=(s.playElapsed??0)-(tell?(s.playDuration||.75):0);
  if (!tell && t>=plant) return;
  const last=keys[keys.length-1];
  let a=keys[0],b=keys[1];
  for(let i=2;i<keys.length && t>b[0];i++){a=b;b=keys[i]}
  // Fit the last live bounce to the selected dunk's plant marker.
  if(t>last[0] && plant-last[0]>.48){
    const start=last[0], end=Math.max(start+.25,plant-.22);
    const count=Math.max(1,Math.round((end-start)/(keys===dani?.39:.46)));
    const step=(end-start)/count;
    const beat=start+Math.min(count-1,Math.floor((t-start)/step))*step;
    const floor:Key=[beat+step*.5,keys===dani?30:14,0,0];
    a=beat===start?last:[beat,22,46,1];
    b=floor;
    if(t>floor[0]){a=floor;b=[beat+step,22,46,1]}
  }
  const u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
  const z=!b[3]?u*u:!a[3]?1-(1-u)**2:ease(u);
  const x=mix(a[1],b[1],ease(u));
  const y=-mix(a[2]||radius,b[2]||radius,z);
  // Trade hands during free flight so the releasing palm can recover.
  const left=keys===dani ? ease((t-.62)/.09)*(1-ease((t-.73)/.10))
    :keys===ji ? ease((t-.19)/.13)*(1-ease((t-.50)/.14))
    :ease((t-.59)/.13)*(1-ease((t-1.96)/.13));
  const weight=tell?1:ease((plant-t)/(keys===ji?.145:.20));
  return {x,y,left,weight, fake:keys===dani?ease((t-.21)/.18)*(1-ease((t-.52)/.17)):0};
}

export function handleArms(a:JointPose,h:NonNullable<ReturnType<typeof ultimateHandle>>,x:number,y:number,r:number){
  function arm(sign:number,rest:Arm):Arm{
    const c=Math.cos(a.lean),sn=Math.sin(a.lean),side=sign*8.6*a.twist;
    const sx=side*c+22*sn,sy=a.hip+side*sn-22*c;
    if(h.power){
      return [...elbow([sx,sy],x+sign*r*.73,y+r*.43,sign,Math.atan2(1,sign*.75)),'open',-.89*sign];
    }
    const active=sign<0?h.left:1-h.left;
    const outside=ease((x-18)/13);
    // The snatch hand comes across the body to the *inside* of the
    // exposed bounce. Keep its palm within reach without lengthening bones.
    const snatch=sign<0 ? ease((x-5)/15) : 0;
    // Fold the throwing hand back to the ribs as the other arm reaches
    // across. Keep the palms visibly separate through the hand change.
    const guard=sign>0 ? h.left*ease((x-6)/14) : 0;
    const wx=mix(mix(sx+sign*15-19*guard, x-r,h.fake),mix(x-sign*2-6*outside,x-r*.92,snatch),active);
    const wy=mix(mix(sy+12-10*guard, y+4,h.fake),Math.min(-34,y-r*.85+6*outside+15*h.fake),active);
    const pole=mix(Math.atan2(1,sign*.8),1.29,Math.max(snatch*active,h.fake));
    const [ex,ey,tx,ty]=elbow([sx,sy],mix(rest[2],wx,h.weight),mix(rest[3],wy,h.weight),sign,pole);
    return [ex,ey,tx,ty,'open',mix(rest[5],active?-.85*sign:sign*.33,h.weight)];
  }
  a.front=arm(-1,a.front);
  a.rear=arm(1,a.rear);
}
