import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../src/sim/types';
import {armJoint,clamp,digitIndex,Joint,smooth,v} from '../../../src/render/toon/mesh';
import type {Pose} from '../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../src/render/toon/roster';
import {gameBallRadius} from './size';

type Frame={pose:Pose;origin:Vector3;contact:boolean;guided:boolean};
type Actor<T extends Frame>={b:Body;frame?:T};

// A descending lob can pass the high, empty palm on its way to the
// other team. Sweep the arm out from the shoulder through the break.
export function createLobRoom(){
  let slot=-1,side:Side=-1,last=-Infinity,angle=0;
  function reset(){slot=-1;last=-Infinity;angle=0;}
  function apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
    const p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    const dt=s.live-last;
    if(dt<0||dt>.06||s.owner!==slot)reset();
    if(!f||f.contact||f.guided||s.stop||s.rimHit||s.ultimate||s.blocked)return reset();
    const rise=s.phase===P.Dunk&&p.actionId===A.Dunk_AlleyOop&&p.z>0;
    if(!rise&&!(angle&&s.phase===P.Loose&&p.actionId===A.Stun))return reset();
    const raw=f.pose,q=raw[Joint.Chest].rotation,u=actor.b.unit;
    const center=ball.clone().divideScalar(u).sub(f.origin),r=gameBallRadius/u;
    if(!angle){
      const front=v(0,0,1).applyQuaternion(q);
      for(const h of sides){
        const j=armJoint(h),w=raw[j+2].at,to=center.clone().sub(w);
        if(w.y<raw[Joint.Head].at.y||to.dot(front)<1||to.y<0)continue;
        const reach=w.clone().sub(raw[j+1].at).normalize();
        to.addScaledVector(reach,-clamp(to.dot(reach),0,12));
        if(to.length()<r+2.4){side=h;slot=s.owner;break;}
      }
      if(slot<0)return;
    }
    const j=armJoint(side),root=raw[j].at,wrist=raw[j+2].at,hand=raw[j+3].at;
    const out=v(side,0,0).applyQuaternion(q),line=wrist.clone().sub(root);
    const room=r+3.8-wrist.clone().sub(center).dot(out);
    const near=smooth((r+10-Math.min(center.distanceTo(wrist),center.distanceTo(hand)))/7);
    const desired=near*clamp(room/line.length(),0,.56);
    const step=last<0?1/60:dt;
    angle+=clamp(desired-angle,-10*step,9*step);
    if(!angle)return reset();
    last=s.live;
    const rotation=new Quaternion().setFromAxisAngle(line.cross(out).normalize(),angle);
    const pose=raw.slice();
    const shift=(k:number)=>{
      const a=raw[k];
      pose[k]={at:a.at.clone().sub(root).applyQuaternion(rotation).add(root),rotation:a.rotation.clone().premultiply(rotation)};
    };
    for(let k=j;k<j+4;k++)shift(k);
    for(let k=digitIndex(side,0);k<digitIndex(side,4)+3;k++)shift(k);
    actor.frame={...f,pose};
  }
  return {reset,apply};
}
