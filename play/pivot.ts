import type {Vector3} from 'three';
import {EWebAction as A,type MatchState,type PlayerState} from '../../../src/sim/types';
import {soleHeight} from '../../../src/render/toon/shoes';
import type {Body} from '../../../src/render/toon/roster';
import {reach,yawPitch,type Pose} from '../../../src/render/toon/rig';
import {Joint,ankleY,hipY,kneeY,clamp,smooth,tau,v,wrap} from '../../../src/render/toon/mesh';

// Retain a continuous signed winding across +/- pi. The free foot passes
// the supporting foot before the guard changes into the receiving hand.
export function createPivot(b:Body){
  let angle=0;
  const centre=v(),forward=v(),across=v(),target=v();
  return function turnSpin(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:number,
    contact:boolean,dt:number,init:boolean){
    if(init)angle=0;
    const spin=p.actionId===A.Spin_CW||p.actionId===A.Spin_CCW;
    if(!spin&&Math.abs(angle)<1e-6)return;
    const t=spin?clamp(p.actionPhase):1;
    const cw=p.actionId===A.Spin_CW;
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    // Side on a recorded action is in the original court coordinates.
    // Use the actual pressing hand and the possession-side change to
    // mirror the complete step, even on a reflected tape.
    const leg=(t<1/3-.0001?-1:1)*(Math.abs(lane)>.05?Math.sign(lane):hand);
    const sign=-leg;
    const start=cw?.121:.088;
    const f=smooth((t-start)/(.973-start));
    const goal=spin?sign*tau*f:0;
    angle=init?goal:wrap(angle+clamp(wrap(goal-angle),-dt*11.8,dt*11.8));
    if(Math.abs(angle)<1e-6&&!spin)return;
    const q=yawPitch(angle);
    const from=pose[leg>0?Joint.RFoot:Joint.LFoot].at;
    const into=pose[leg>0?Joint.LFoot:Joint.RFoot].at;
    const load=spin?smooth((t-.11)/.205)*(1-smooth((t-.72)/.225)):0;
    centre.copy(pose[Joint.Hip].at);
    target.lerpVectors(from,into,smooth((t-.221)/.12)).sub(centre).setY(0).clampLength(0,b.hip*.36);
    centre.addScaledVector(target,.65*load);
    for(const node of pose){
      node.at.sub(centre).applyQuaternion(q).add(centre);
      node.rotation.premultiply(q);
    }
    if(contact)local.sub(centre).applyQuaternion(q).add(centre);
    if(!spin||s.stop||p.z>.01)return;
    // Let the outer shoe clear the ground on the loaded pivot, then
    // exchange pressure for the exit. The plant resolver seats the tread.
    const early=smooth((t-.052)/.097)*(1-smooth((t-.185)/.116));
    const swing=smooth((t-.32)/.14)*(1-smooth((t-.638)/.128));
    const leave=smooth((t-.766)/.072)*(1-smooth((t-.846)/.079));
    for(const j of [Joint.RThigh,Joint.LThigh]){
      const inside=(j===Joint.LThigh)===(leg>0);
      const lift=inside?2.25*early+2.8*leave:4.4*swing;
      const foot=pose[j+2];
      const floor=soleHeight(-Math.asin(clamp(forward.set(0,0,1).applyQuaternion(foot.rotation).y,-1,1)));
      forward.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      across.set(1,0,0).applyQuaternion(foot.rotation);
      target.copy(foot.at);
      const press=inside
        ?smooth((t-.182)/.126)*(1-smooth((t-.76)/.055))
        :1-smooth((t-.283)/.042)+smooth((t-.65)/.11)*(1-smooth((t-.938)/.056));
      target.y+=lift-clamp(press)*Math.max(0,target.y-floor);
      const pos=reach(pose,j,pose[j].at,target,forward,hipY-kneeY,kneeY-ankleY,across);
      foot.at.copy(pos);
    }
  };
}
