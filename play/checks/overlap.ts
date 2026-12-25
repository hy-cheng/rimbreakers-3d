import { EWebAction as A, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { armJoint, clamp, digitIndex, Joint, legJoint, v } from '../../../../src/render/toon/mesh';
import { sides, type Body } from '../../../../src/render/toon/roster';
import type { Finding, Frame } from './types';

// Interior volumes in the fitted 100-unit figure. Leave clearance for
// skin squash, the armhole, the joined seat and the raised garment trim.
function capsule(name:string,r:number) {
  return {name,r,a:v(),b:v()};
}
type Volume=ReturnType<typeof capsule>;
function limbs(b:Body) {
  return sides.map(side=>{
    const key=side<0?'R':'L';
    return {
      arm:armJoint(side), leg:legJoint(side), middle:digitIndex(side,2),
      upper:capsule(key+'Arm',1.96*b.muscle),
      fore:capsule(key+'Fore',1.64*b.muscle),
      hand:capsule(key+'Palm',1.26),
      thigh:capsule(key+'Thigh',3.29*b.muscle),
      shin:capsule(key+'Shin',2.04*b.muscle),
    };
  });
}

// Across the hip, waist and ribs of uniform.ts and cuts.json.
function torso(b:Body) {
  return [
    [Joint.Hip,0,7.55,4.7,-.35],
    [Joint.Hip,4,6.6,4.26,-.25],
    [Joint.Spine,0,b.jacket?5.1:6.18,b.jacket?3.65:4.17,-.08],
    [Joint.Chest,-4.1,6.0,4.31,.15],
    [Joint.Chest,.5,7.32,5.05,.48],
    [Joint.Chest,4.7,7.24,4.54,.31],
  ].map(([joint,y,width,r,z])=>({
    ...capsule('Torso',r),joint,y,z,x:Math.max(.1,width*b.build-r),
  }));
}

export function createOverlapRules(b:Body) {
  const core=torso(b),pair=limbs(b),u=v(),w=v(),d=v();
  const tests:{rule:string; a:Volume; others:Volume[]; run:number}[]=[];
  const legs=pair.flatMap(s=>[s.thigh,s.shin]);
  const arms=pair.map(s=>[s.upper,s.fore,s.hand]);
  const group=(rule:string,a:Volume,others:Volume[])=>tests.push({rule,a,others,run:0});
  for(const side of arms)for(const arm of side){
    group('arm-torso',arm,core);
    group('arm-leg',arm,legs);
  }
  for(const arm of arms[0])group('arm-arm',arm,arms[1]);
  group('leg-leg',pair[0].thigh,[pair[1].thigh,pair[1].shin]);
  group('leg-leg',pair[0].shin,[pair[1].thigh,pair[1].shin]);

  // Closest points on finite axes, including parallel and collapsed ones.
  function penetration(a:Volume,h:Volume) {
    const radius=a.r+h.r;
    if(Math.min(a.a.y,a.b.y)>Math.max(h.a.y,h.b.y)+radius ||
      Math.min(h.a.y,h.b.y)>Math.max(a.a.y,a.b.y)+radius)return 0;
    u.subVectors(a.b,a.a);
    w.subVectors(h.b,h.a);
    d.subVectors(a.a,h.a);
    const uu=u.lengthSq(),ww=w.lengthSq(),du=d.dot(u),dw=d.dot(w),uw=u.dot(w);
    const det=uu*ww-uw*uw;
    let s=det>1e-8?clamp((uw*dw-ww*du)/det):0;
    const t=ww>1e-8?clamp((dw+s*uw)/ww):0;
    if(uu>1e-8)s=clamp((t*uw-du)/uu);
    const dist2=d.addScaledVector(u,s).addScaledVector(w,-t).lengthSq();
    return dist2<radius*radius?radius-Math.sqrt(dist2):0;
  }
  let previous=-Infinity,id='';
  const origin=v();
  return (s:MatchState,p:PlayerState,frame:Frame):Finding[]=>{
    const hits:Finding[]=[];
    const dt=s.live-previous;
    if(dt===0 && id===p.id)return hits;
    const continuous=id===p.id && dt>0 && dt<.04 &&
      origin.distanceTo(frame.origin)*b.unit<.18+13*dt;
    id=p.id;previous=s.live;origin.copy(frame.origin);
    const pose=frame.pose;
    for(const r of core) {
      const q=pose[r.joint];
      r.a.set(-r.x,r.y,r.z).applyQuaternion(q.rotation).add(q.at);
      r.b.set(r.x,r.y,r.z).applyQuaternion(q.rotation).add(q.at);
    }
    for(const side of pair){
      const {arm,leg,upper,fore,hand,thigh,shin,middle}=side;
      const elbow=pose[arm+1].at,wrist=pose[arm+2].at,knee=pose[leg+1].at;
      upper.a.copy(pose[arm].at).lerp(elbow,.41);
      upper.b.copy(elbow);
      fore.a.copy(elbow);
      fore.b.copy(wrist);
      hand.a.copy(wrist);
      hand.b.copy(pose[middle+2].at);
      thigh.a.copy(pose[leg].at).lerp(knee,.29);
      thigh.b.copy(knee).lerp(thigh.a,.12);
      shin.a.copy(knee);
      shin.b.copy(pose[leg+2].at);
    }
    const down=p.actionId===A.Down||p.down>0;
    for(const q of tests){
      let depth=0,target='';
      for(const h of q.others){
        const value=penetration(q.a,h);
        if(value>depth){depth=value;target=h.name;}
      }
      // Ordinary brushes and the brief closing of the hands on a pass
      // are expected. Flag a repeated overlap or an obvious deep cut.
      const mm=depth*b.unit*1000;
      // Allow 7 cm of arm-to-uniform overlap in Live. This allowance
      // doesn't apply to legs or to one arm passing through the other.
      const limit=q.rule==='arm-torso'?70:q.rule==='arm-arm'?22:16;
      q.run=mm-limit>1e-6?(continuous?q.run+1:1):0;
      if(!q.run || (q.run<2 && mm<39))continue;
      hits.push({rule:q.rule,joint:q.a.name+'/'+target,value:mm,limit,unit:'mm',
        severity:!down && mm>50 && q.run>=3?'error':'review',
        span:q.run>1?2:1,summary:'Body volumes overlap inside the fitted kit. Check the limb path.'});
    }
    return hits;
  };
}
