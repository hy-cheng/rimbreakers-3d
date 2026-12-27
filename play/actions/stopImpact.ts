import type {Vector3} from 'three';
import type {MatchState} from '../../../sim/types';
import {Joint,armJoint,legJoint,hipY,kneeY,ankleY,shoulderY,armLength,foreLength,smooth,mix,v} from '../../toon/mesh';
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
  let fallSide:Side=1,freeAt=-1;
  let fallen=-1,elapsed=0,hold=0;
  function reset(){before=undefined;actor=fallen=-1;last=freeAt=-1;elapsed=hold=0;}

  // tt-7645147683379776781 F88-136. Chest opens, feet slide through,
  // seat strikes first, then the back rolls down with the chin tucked.
  function land(a:Actor,age:number,release:number,side:Side){
    const g=a.frame;
    if(!before||!g)return;
    const pose=rest(a.b),start=copy(before),offset=from.clone().sub(g.origin);
    for(const joint of start)joint.at.add(offset);
    const yaw=Math.atan2(-away.x,-away.z),axis=yawPitch(yaw);
    const local=(x:number,y:number,z:number)=>v(x,y,z).applyQuaternion(axis);
    const phase=(lo:number,hi:number)=>smooth((age-lo)/(hi-lo));
    const open=phase(0,.14),drop=Math.min(1,age/.32)**2;
    const roll=phase(.27,.46),slide=phase(.04,.48),brace=phase(.12,.32);
    const bounce=4*phase(.32,.366)*(1-phase(.366,.47));
    const hip=start[Joint.Hip].at.clone().add(local(side*6*slide,0,-12*open-24*slide));
    hip.y=mix(hip.y,9,drop)+bounce;
    const tilt=-.67*open-.84*roll;
    torso(pose,hip,yawPitch(yaw,-.46*open-.88*roll),
      yawPitch(yaw+side*.18*open,tilt,side*.09*open*(1-roll)),
      yawPitch(yaw,-.35*open-.76*roll));
    for(const h of [-1,1] as const){
      const lead=h===side,leg=legJoint(h),arm=armJoint(h);
      const foot=start[leg+2],kick=phase(lead?.09:.18,lead?.33:.42);
      const pitch=-1.12*kick,rot=foot.rotation.clone().slerp(yawPitch(yaw+h*.16,pitch),kick);
      const heel=hip.clone().add(local(h*(lead?12:9),0,lead?48:41));
      heel.y=soleHeight(pitch)+(lead?9:3)*Math.sin(Math.PI*phase(.29,.56));
      const target=foot.at.clone().lerp(heel,kick);
      const ankle=reach(pose,leg,along(pose[Joint.Hip],h*a.b.hip,0),target,
        local(h*.24,kick,1-kick),hipY-kneeY,kneeY-ankleY,local(1,0,0));
      place(pose,leg+2,ankle,rot);
      const shoulder=along(pose[Joint.Chest],h*a.b.shoulder,shoulderY-72);
      const palm=shoulder.clone().add(local(h*23,lead?8:-4,9));
      const floor=hip.clone().add(local(h*(lead?35:26),0,lead?-10:-25));
      floor.y=3;
      palm.lerp(floor,lead?phase(.23,.455):brace);
      const wrist=reach(pose,arm,shoulder,palm,local(h*.6,.2,-1),armLength,foreLength,local(1,0,0));
      grip(pose,arm,wrist,local(h,0,.2),local(0,-1,0),.08,.9);
    }
    const fall=blendPose(start,pose,phase(0,.102));
    if(release<=.08){g.pose=fall;return;}
    // Roll up behind one posted hand, fold the near knee first, and
    // return to the live stance as the knockdown clock runs out.
    const sit=smooth((release-.08)/.25),stand=smooth((release-.285)/.335);
    const center=start[Joint.Hip].at.clone().lerp(hip,1-.48*sit-.52*stand);
    center.y=9+4*sit+37*stand;
    const recovering=rest(a.b);
    torso(recovering,center,yawPitch(yaw,-.28+.42*stand),
      yawPitch(yaw+side*.17*(1-stand),-.36+.98*sit-.37*stand),
      yawPitch(yaw,.14));
    for(const h of [-1,1] as const){
      const leg=legJoint(h),arm=armJoint(h),near=h===side;
      const fold=smooth((release-(near?.11:.22))/.25);
      const pitch=-1.12*(1-fold);
      const goal=center.clone().add(local(h*11,0,mix(near?48:41,near?18:-9,fold)));
      goal.y=soleHeight(pitch);
      const ankle=reach(recovering,leg,along(recovering[0],h*a.b.hip,0),goal,
        local(h*.35,1-fold,fold),hipY-kneeY,kneeY-ankleY,local(1,0,0));
      place(recovering,leg+2,ankle,yawPitch(yaw+h*.18,pitch));
      const shoulder=along(recovering[Joint.Chest],h*a.b.shoulder,shoulderY-72);
      const hand=center.clone().add(local(h*21,0,near?18:-13));
      hand.y=near?center.y+8:3;
      hand.lerp(shoulder.clone().add(local(h*7,-18,8)),stand);
      const wrist=reach(recovering,arm,shoulder,hand,local(h,0,-1),armLength,foreLength,local(1,0,0));
      grip(recovering,arm,wrist,local(h,0,1),local(0,-1,0),.12,.8);
    }
    g.pose=blendPose(blendPose(fall,recovering,sit),g.pose,smooth((release-hold)/.14));
  }
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const k=s.stop;
    if(!k&&fallen>=0){
      const q=s.players[fallen];
      if(!q?.down&&freeAt<0)freeAt=s.live;
      const recovery=hold-(q?.down??0)+(freeAt<0?0:s.live-freeAt);
      if(q&&recovery>=0&&recovery<hold+.14){
        land(actors[fallen],elapsed+recovery,recovery,fallSide);
        return;
      }
    }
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
    }else if(before&&after>=0){
      if(fallen<0){fallen=k.victim;hold=q.down;fallSide=side;}
      elapsed=after;
      land(victim,after,0,fallSide);
    }
  }
  return {apply,reset};
}
