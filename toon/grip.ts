// A single grip controller for both hands. The canonical finger lengths,
// metacarpal pivots and wrist orientation come from the live body guide.
import { Euler, Matrix4, Quaternion, type Vector3 } from 'three';
import { Joint, clamp, digitIndex, fingerPath, smooth, v } from './mesh';
import type { Pose } from './rig';

export type GripContact={center:Vector3,radius:number;roll?:number};

const paths=([-1,1] as const).map(s=>Array.from({length:5},(_,f)=>{
  const points=fingerPath(s,f);
  return {origin:points[0],links:points.slice(1).map((end,k)=>end.clone().sub(points[k]))};
}));
const knuckle=[.088,1.307,1.643,1.015];
const soft=[.035,.074,.048,.027];
const relaxedThumb=[[.84,-.79,1.03],[-.2,-.665,1.07],[-.868,-.535,.29]];
const closedThumb=[[1.0305,-.9295,.9517],[-.2815,-.6177,1.1474],[-.9432,-.654,-.323]];
const tuck=[[.0102,.0845,-.1138,.0344],[.012,.008,.051,.076],[0,.03,.135,.138],[-.0181,.0377,.151,.4147]];
const cup=[.055,.018,0,-.012];
const cradle=[.092,.034,.013,.046];
// Support radii in binding units from the weighted web, PIP, DIP and pad.
// These include skin thickness. They apply to either hand and any player.
export const fingerPads=[
  [.655,.454,.388,.226],
  [.880,.652,.418,.286],
  [.972,.923,.470,.237],
  [1.238,.699,.495,.219],
  [1.238,.479,.385],
];
const q=()=>new Quaternion();
const palm=q(),spin=q(),turn=q(),inverse=q(),align=q(),bend=new Euler();
const matrix=new Matrix4(),xAxis=v(),yAxis=v(),zAxis=v();
const pivot=v(),axis=v(),direction=v(),contact=v(),toward=v(),tangent=v(),goal=v();
const next=v(),opposition=v();

// Intersect the link-length sphere at the current knuckle with a sphere
// outside the leather by the radius of the pad. Choose the point closest
// to the unconstrained finger. The segment length never changes.
function wrapFinger(link:number,pad:number,amount:number,limit:number) {
  toward.subVectors(contact,pivot);
  const d=toward.length();
  if(d<.001)return;
  toward.multiplyScalar(1/d);
  const dot=direction.dot(toward);
  tangent.copy(direction).addScaledVector(toward,-dot);
  if(tangent.lengthSq()<1e-8)return;
  const cosine=(d*d+link*link-pad*pad)/(2*d*link);
  const a=clamp(cosine,-.52,.78);
  goal.copy(tangent).normalize().multiplyScalar(Math.sqrt(1-a*a)).addScaledVector(toward,a);
  const theta=Math.acos(clamp(direction.dot(goal),-1,1));
  // A ball can contact a distal pad before it reaches the palm. Let the
  // individual link yield on contact, without pulling an idle hand toward
  // the ball or abruptly extending a joint to meet an unreachable target.
  const pressure=smooth((dot-cosine+.246)/.274);
  const arc=Math.max(theta,.001);
  const amountAtPad=Math.max(amount*Math.min(1,limit/arc),pressure*Math.min(1,(limit+.138)/arc));
  direction.lerp(goal,amountAtPad).normalize();
}

export function grip(pose:Pose,j:number,wrist:Vector3,fingers:Vector3,normal:Vector3,curl:number,fan=.34,ball?:GripContact){
  const s=j===Joint.RArm?-1:1,side=s===1?1:0;
  yAxis.copy(fingers).normalize().negate();
  if(yAxis.lengthSq()<1e-8)yAxis.set(0,1,0);
  xAxis.crossVectors(yAxis,normal);
  if(xAxis.lengthSq()<1e-8)xAxis.crossVectors(yAxis,Math.abs(yAxis.z)<.96?zAxis.set(0,0,1):zAxis.set(1,0,0));
  xAxis.normalize();zAxis.crossVectors(xAxis,yAxis);
  palm.setFromRotationMatrix(matrix.makeBasis(xAxis,yAxis,zAxis));
  pose[j+2].at.copy(wrist);pose[j+2].rotation.copy(palm);
  pose[j+3].at.set(0,-4.12,0).applyQuaternion(palm).add(wrist);
  pose[j+3].rotation.copy(palm).multiply(turn.setFromEuler(bend.set(-.17*curl,0,0)));
  let near=0;
  if(ball&&ball.radius>0){
    contact.subVectors(ball.center,wrist).applyQuaternion(inverse.copy(palm).invert());
    const distance=Math.hypot(contact.x,contact.y+3.69,contact.z);
    near=smooth((ball.radius+3.7-distance)/2.5)*smooth((contact.z-.54)/3.8);
  }
  const rolling=ball?.roll??0;
  const fist=smooth((curl-.55)/.43)*(1-near);
  const close=clamp(curl*.408+.592*fist,0,1.018);
  for(let f=0;f<5;f++){
    const thumb=f===4,slot=digitIndex(s,f),path=paths[side][f];
    const active=near*(1-rolling*[.94,.845,.01,.037,.947][f]);
    pivot.copy(path.origin);
    if(thumb)pivot.lerp(opposition.set(s*.86,-1.39,.46),fist).setLength(path.origin.length());
    spin.identity();
    for(let k=0;k<path.links.length;k++){
      const bone=pose[slot+k],link=path.links[k],length=link.length();
      bone.at.copy(pivot).applyQuaternion(palm).add(wrist);
      axis.copy(link).multiplyScalar(1/length);
      if(thumb){
        const a=closedThumb[k],r=relaxedThumb[k];
        const reach=clamp(fist+.325*close);
        opposition.set(s*r[0],r[1],r[2]).lerp(next.set(s*a[0],a[1],a[2]),fist);
        direction.copy(axis).lerp(opposition.normalize(),reach).normalize();
        if(active&&ball)wrapFinger(length,ball.radius+fingerPads[f][k],active,.45);
        spin.setFromUnitVectors(axis,direction);
      }else{
        const relax=soft[k]*(1-close)*(1.18-.18*f)-rolling*(f<2?.078:0);
        const flex=knuckle[k]*close*(1+.019*(1.5-f))+relax+tuck[f][k]*fist;
        const fanAngle=k===0?s*cup[f]*fist:k===1?s*((f-1.52)*.099*fan*(1-fist)-(f-1.45)*.094*fist):0;
        const roll=k===0?s*cradle[f]*(1-fist):0;
        spin.multiply(turn.setFromEuler(bend.set(-flex,roll,fanAngle,'YXZ')));
        direction.copy(axis).applyQuaternion(spin);
        if(active&&ball){
          next.copy(direction);
          wrapFinger(length,ball.radius+fingerPads[f][k],active,k===0?.27:.53);
          align.setFromUnitVectors(next,direction);
          spin.premultiply(align);
        }
      }
      bone.rotation.multiplyQuaternions(palm,spin);
      pivot.addScaledVector(direction,length);
    }
  }
}
