import {Quaternion} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {ankleY,armJoint,armLength,foreLength,hipY,Joint,kneeY,legJoint,v,wrap} from '../../../../src/render/toon/mesh';
import {sides,type Body} from '../../../../src/render/toon/roster';
import type {Finding,Frame} from './types';
import {kneeStep} from './launch';

const deg=180/Math.PI;
const windowLength=24;
const swing=()=>({upper:v(),fore:v(),reach:0,flex:0});
function sample(){
  return {arms:[swing(),swing()],twist:0,x:0,z:0,direction:0};
}
const history=(j:number,bone:'arm'|'leg')=>({
  j,bone,prevTop:v(),prevLow:v(),reversed:0,locked:0,flex:NaN,
  a:bone==='arm'?armLength:hipY-kneeY,b:bone==='arm'?foreLength:kneeY-ankleY
});

// The body moves in world space, while arm drive is measured in the rib
// frame. An orbiting camera or turning athlete cannot fake a moving elbow.
export function createBodyRules(b:Body){
  const chains=sides.flatMap(side=>[history(armJoint(side),'arm'),history(legJoint(side),'leg')]);
  const ring=Array.from({length:windowLength},sample);
  const unit=b.unit,prior=v(),direction=v(),top=v(),low=v(),cross=v(),rel=v();
  const chest=new Quaternion(),hips=new Quaternion(),priorChest=new Quaternion(),priorHips=new Quaternion();
  let last=-Infinity,owner='',steps=0,previousTwist=0;
  function bearing(q:Quaternion){
    // The transverse axis stays defined as the player folds forward.
    direction.set(1,0,0).applyQuaternion(q);
    return Math.atan2(-direction.z,direction.x);
  }
  return function inspect(s:MatchState,p:PlayerState,frame:Frame):Finding[]{
    const out:Finding[]=[];
    const {pose,origin}=frame,dt=s.live-last;
    if(dt===0&&owner===p.id)return out;
    const active=!s.stop&&!s.freeze&&!s.paused&&s.phase!==P.Final&&p.down<=0&&p.actionId!==A.Down;
    const continuous=owner===p.id&&dt>=.008&&dt<.04&&prior.distanceTo(origin)*unit<.22+13*dt;
    owner=p.id;last=s.live;prior.copy(origin);
    const flag=(rule:string,joint:string,value:number,limit:number,unit:string,summary:string,hard=false,span=1)=>{
      out.push({rule,joint,value,limit,unit,summary,severity:hard?'error':'review',span});
    };
    if(!Number.isFinite(origin.lengthSq()+frame.ball.lengthSq())||pose.length<19||
        pose.some(j=>!Number.isFinite(j.at.lengthSq()+j.rotation.lengthSq())||Math.abs(j.rotation.lengthSq()-1)>.02)){
      flag('invalid-pose','Rig',1,0,'','Non-finite transform or invalid joint rotation.',true);
      last=-Infinity;steps=0;return out;
    }
    const chestQ=pose[Joint.Chest].rotation,hipQ=pose[Joint.Hip].rotation;
    const twist=wrap(bearing(chestQ)-bearing(hipQ))*deg;
    const spin=p.actionId===A.Spin_CCW||p.actionId===A.Spin_CW||p.actionId===A.BoxSpinOff;
    if(active){
      if(Math.abs(twist)>61)flag('torso-range','Chest',Math.abs(twist),61,'°','Chest turns too far from the waistband.',Math.abs(twist)>85);
      if(continuous){
        const step=deg/(60*dt);
        const chestTurn=chestQ.angleTo(priorChest)*step,hipTurn=hipQ.angleTo(priorHips)*step;
        const rush=Math.abs(wrap((twist-previousTwist)/deg))*step;
        const max=spin?23:13;
        if(chestTurn>max)flag('torso-spin','Chest',chestTurn,max,'°/frame','Ribcage snaps between frames.',chestTurn>26,2);
        if(hipTurn>max)flag('pelvis-spin','Hip',hipTurn,max,'°/frame','Pelvis snaps between frames.',hipTurn>26,2);
        if(rush>21)flag('twist-snap','Spine',rush,21,'°/frame','Shoulders and waist reverse too abruptly.',rush>35,2);
      }
    }
    previousTwist=twist;priorChest.copy(chestQ);priorHips.copy(hipQ);
    chest.copy(chestQ).invert();hips.copy(hipQ).invert();
    const speed=Math.hypot(p.vx,p.vy);
    const running=active&&p.z<.025&&speed>2.4&&p.vx*p.faceX+p.vy*p.faceY>speed*.78&&
      ((p.actionId>=A.Jog&&p.actionId<=A.Dribble)||p.actionId===A.Cut);
    if(!continuous||!running)steps=0;
    const now=ring[steps%windowLength];
    now.twist=twist;now.x=origin.x*unit;now.z=origin.z*unit;now.direction=Math.atan2(p.vx,p.vy);
    for(const c of chains){
      const {j,bone}=c;
      const root=pose[j].at,hinge=pose[j+1].at,tip=pose[j+2].at;
      top.subVectors(hinge,root);low.subVectors(tip,hinge);
      const stretch=Math.max(Math.abs(top.length()/c.a-1),Math.abs(low.length()/c.b-1))*100;
      const arm=bone==='arm',key=Joint[j+1];
      if(stretch>4)flag('limb-length',key,stretch,4,'%','Limb changes length through a joint.',stretch>10);
      const basis=arm?chest:hips;
      top.normalize().applyQuaternion(basis);low.normalize().applyQuaternion(basis);
      const angle=top.angleTo(low)*deg;
      if(active&&angle>(arm?160:155))flag('joint-fold',key,angle,arm?160:155,'°','Joint folds back onto the upper limb.',angle>170);
      if(continuous&&active){
        const jump=Math.max(top.angleTo(c.prevTop),low.angleTo(c.prevLow))*deg/(dt*60);
        const limit=arm?48:36;
        if(jump>limit)flag('limb-snap',key,jump,limit,'°/frame','Limb changes direction abruptly relative to the body.',jump>74,2);
        // Two moderate swings in opposite directions can hide a large
        // change of the included angle at the knee.
        const opening=(c.flex-angle)/(dt*60);
        if(!arm&&opening>kneeStep.review)flag('knee-snap',key,opening,kneeStep.review,
          '°/frame','Knee straightens abruptly. Check the plant and toe-off.',opening>kneeStep.error,2);
      }
      c.flex=active?angle:NaN;
      c.prevTop.copy(top);c.prevLow.copy(low);
      cross.crossVectors(top,low);
      // Only classify a clear sagittal hinge. A raised shooting arm,
      // outstretched catch, lateral cut or nearly straight leg is ambiguous.
      const backwards=active&&angle>28&&angle<145&&
        (arm?top.y<-.38&&Math.abs(top.x)<.65&&cross.x>.48&&low.z<-.24:
             top.y<-.22&&cross.x<-.48&&Math.abs(top.x)<.64);
      c.reversed=backwards?(continuous?c.reversed+1:1):0;
      if(c.reversed>=3)flag(arm?'backward-elbow':'backward-knee',key,
        Math.abs(cross.x),.48,'',arm?'Elbow bends backward under the shoulder.':'Knee bends behind the leg.',c.reversed>=6,3);
      if(arm){
        const entry=now.arms[j===Joint.RArm?0:1];
        entry.upper.copy(top);entry.fore.copy(low);entry.flex=angle;
        entry.reach=rel.subVectors(tip,root).applyQuaternion(chest).z;
      }
    }

    if(!running||++steps<windowLength)return out;
    const first=ring[steps%windowLength];
    if(Math.hypot(now.x-first.x,now.z-first.z)<.85)return out;
    let minTwist=Infinity,maxTwist=-Infinity;
    for(const f of ring){
      if(Math.abs(wrap(f.direction-now.direction))>.55)return out;
      minTwist=Math.min(minTwist,f.twist);maxTwist=Math.max(maxTwist,f.twist);
    }
    if(maxTwist-minTwist<6)flag('rigid-torso','Spine',maxTwist-minTwist,6,'°',
      'Shoulders stay square to the hips during straight travel.',false,windowLength);
    for(let i=0;i<2;i++){
      const ref=first.arms[i];
      let upper=1,fore=1,lo=180,hi=0,near=Infinity,far=-Infinity;
      for(const f of ring){
        const arm=f.arms[i];
        upper=Math.min(upper,arm.upper.dot(ref.upper));
        fore=Math.min(fore,arm.fore.dot(ref.fore));
        lo=Math.min(lo,arm.flex);hi=Math.max(hi,arm.flex);
        near=Math.min(near,arm.reach);far=Math.max(far,arm.reach);
      }
      const arc=Math.acos(Math.max(-1,upper))*deg;
      const arm=i?'LArm':'RArm';
      if(arc<6 && far-near<3.25)
        flag('rigid-arm',arm,arc,6,'°','Upper arm stays fixed through the stride.',false,windowLength);
      else if(hi-lo<5.5&&fore>.78)
        flag('fixed-elbow',arm,hi-lo,5.5,'°','Elbow holds one angle through the stride.',false,windowLength);
    }
    return out;
  };
}
