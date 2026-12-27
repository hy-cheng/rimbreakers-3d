import type {Vector3} from 'three';
import type {MatchState} from '../../../sim/types';
import {Joint,armJoint,legJoint,hipY,kneeY,ankleY,shoulderY,armLength,foreLength,smooth,v} from '../../toon/mesh';
import {along,grip,place,reach,rest,torso,yawPitch,type Pose} from '../../toon/rig';
import {blendPose} from '../../toon/bridge';
import type {Body,Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {gameBallRadius} from '../size';

type Frame={pose:Pose;origin:Vector3};
type Actor={b:Body;frame?:Frame};
const copy=(pose:Pose)=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));

// Resolve the last full-body pose against the actual transfer clock. The
// simulation can award possession before either ordinary reach gets there.
export function createStopImpact(){
  let before:Pose|undefined,actor=-1,last=-1;
  const from=v(),away=v();
  function reset(){before=undefined;actor=-1;last=-1;}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const k=s.stop;
    if(!k||k.kind==='dive'||k.hit<=0||k.actor!==k.receiver)return reset();
    const guard=actors[k.actor],victim=actors[k.victim],f=guard?.frame,g=victim?.frame;
    const p=s.players[k.actor],q=s.players[k.victim];
    if(!f||!g||!p||!q)return reset();
    if(actor!==k.actor||last>k.age)reset();
    actor=k.actor;last=k.age;
    const high=k.kind!=='rip',t=k.age/k.hit,after=k.age-k.hit;
    // Leave airborne steal choreography to the lob and strip tracks.
    if(!high&&q.z>.05&&!q.down)return reset();
    const u=guard.b.unit,r=gameBallRadius/u,b=guard.b;
    const side:Side=k.side<0?-1:1;
    const face=Math.atan2(p.faceX,p.faceY),axis=yawPitch(face);
    const local=(x:number,y:number,z:number)=>v(x,y,z).applyQuaternion(axis);
    const enter=smooth(t/.56),exit=smooth((after-.29)/(k.duration-k.hit-.29));
    const weight=enter*(1-exit);
    const drive=smooth((t-.12)/.88),tuck=smooth((after-.035)/.27);
    const air=high?Math.sin(Math.PI*.5*smooth((t-.19)/.81))*(1-smooth(after/.31)):0;
    const jump=air*Math.max(.68,k.contactZ-(shoulderY+armLength+foreLength)*u-gameBallRadius)/u;
    const root=v(p.x,0,p.y).multiplyScalar(1/u).sub(f.origin);
    const load=high?9*Math.sin(Math.PI*smooth(t/.48)):12*drive*(1-tuck);
    const hip=root.clone().add(local(0,hipY-load+jump,high?0:11*drive*(1-tuck)));
    const pose=rest(b);
    const lean=high?.16*(1-air):.16+.48*drive*(1-tuck);
    const chest=yawPitch(face,lean,high?side*.31*air:0);
    torso(pose,hip,axis,chest,yawPitch(face,high?-.48*air:.1));
    const center=v();
    for(const h of [side,-side as Side]){
      const lead=h===side,arm=armJoint(h),leg=legJoint(h);
      const pitch=air*(lead?.54:.32),foot=yawPitch(face+h*.14,pitch);
      const target=root.clone().add(local(h*12,soleHeight(pitch)+jump+air*(lead?6:12),lead?9-16*air:-10));
      const ankle=reach(pose,leg,along(pose[Joint.Hip],h*b.hip,0),target,local(h*.24,0,1),
        hipY-kneeY,kneeY-ankleY,local(1,0,0));
      place(pose,leg+2,ankle,foot);
      const shoulder=along(pose[Joint.Chest],h*b.shoulder,shoulderY-72);
      const lift=high?smooth((t-.22)/.76)*(1-tuck):0;
      const goal=shoulder.clone().add(local(h*6,-17,12));
      if(lead){
        if(high)goal.lerp(shoulder.clone().add(local(h*4,30,2)),lift);
        else goal.lerp(shoulder.clone().add(local(-h*6,-10,25)),drive);
      }else{
        // Meet the attacker with the free forearm as the other arm goes up.
        const brace=v(q.x,Math.max(.8,1.35+q.z),q.y).multiplyScalar(1/u).sub(f.origin);
        goal.lerp(brace,drive*(1-smooth(after/.14)));
      }
      const pocket=root.clone().add(local(h*(r+1),1.15/u,.32/u));
      goal.lerp(pocket,tuck);
      if(high&&lead)goal.add(local(0,0,15*Math.sin(Math.PI*tuck)));
      const wrist=reach(pose,arm,shoulder,goal,local(h,-.6,-.6),armLength,foreLength,local(1,0,0));
      const normal=local(-h*tuck,.52*lift,1-tuck).normalize();
      const fingers=local(-h*.18,1,-.52*lift+tuck*.3).normalize();
      if(lead)center.copy(wrist).addScaledVector(normal,r+.7).addScaledVector(fingers,3.5);
      grip(pose,arm,wrist,fingers,normal,.17,.86,lead||tuck>.9?{center,radius:r}:undefined);
    }
    f.pose=blendPose(f.pose,pose,weight);
    const hand=center.add(f.origin).multiplyScalar(u);
    ball.lerp(hand,smooth((t-.63)/.37)*(1-exit));

    // Preserve the last live stance across the ownership change. The hit
    // turns the shoulders first, then the hips give way and meet the floor.
    if(!q.down){
      before=copy(g.pose);from.copy(g.origin);
      away.set(q.x-p.x,0,q.y-p.y).normalize();
    }else if(before&&after>=0&&after<.34){
      const recoil=smooth(after/.115),drop=smooth((after-.045)/.285);
      const start=copy(before),pivot=start[Joint.Hip].at.clone();
      const tilt=yawPitch(Math.atan2(-away.x,-away.z),-.56*recoil);
      tilt.multiply(yawPitch(-Math.atan2(-away.x,-away.z)));
      const delta=from.clone().sub(g.origin).addScaledVector(away,.21*recoil/victim.b.unit);
      for(let i=0;i<start.length;i++){
        const joint=start[i];
        if(i>=Joint.Spine&&i<=Joint.Head||i>=Joint.RArm&&i<Joint.LThigh||i>=Joint.LArm){
          joint.at.sub(pivot).applyQuaternion(tilt).add(pivot);
          joint.rotation.premultiply(tilt);
        }
        joint.at.add(delta);
      }
      g.pose=blendPose(start,g.pose,drop);
    }
  }
  return {apply,reset};
}
