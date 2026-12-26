import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, armJoint, armLength, clamp, foreLength, legJoint, mix, smooth, v } from '../../../../src/render/toon/mesh';
import { grip, reach, type Pose } from '../../../../src/render/toon/rig';
import type { Side } from '../../../../src/render/toon/roster';

type Frame = { pose:Pose, origin:Vector3, ball:Vector3, contact:boolean, guided:boolean };
type Arm = {target:Vector3, normal:Vector3, fingers:Vector3, pole:Vector3};

// Continue a live return when a post starts short of the receiving
// palm. Flight knows the visible low, including the end of a redirect.
export function createPostReturn(){
  let was=false,order=-1,owner=-1,elapsed=0,fall=0,rise=0;
  const start=v();
  return (s:MatchState,ball:Vector3,prev:Vector3,velocity:Vector3,radius:number,dt:number,same:boolean)=>{
    const p=s.players[s.owner],a=p?.actionId;
    const live=!!p&&s.phase===P.Carry&&!s.freeze&&!s.stop&&!s.paused&&!s.ultimate&&!s.blocked&&
      !p.air&&!p.down&&!p.stun&&!s.oop&&p.z<.04;
    const entering=was&&same;
    was=live&&(a===A.Dribble||a===A.BallProtect||a===A.Crossover_L||a===A.Crossover_R);
    if(!live||a!==A.PostBackDown||dt<=0||dt>.05){
      order=-1;
      return;
    }
    if(entering&&prev.y<.50&&ball.y>prev.y+.19){
      order=p.actionSerial;owner=p.index;elapsed=0;
      start.copy(prev);
      fall=velocity.y<-.7&&prev.y>radius+.015?Math.max(1,Math.round((prev.y-radius)/.115))/60:0;
      rise=clamp((.91-(fall?radius:prev.y))/9,.046,.083);
    }
    if(order<0||order!==p.actionSerial||owner!==p.index){order=-1;return;}
    elapsed+=dt;
    if(elapsed>=fall+rise){order=-1;return;}
    const height=elapsed<fall?mix(start.y,radius,elapsed/fall):
      mix(fall?radius:start.y,ball.y,1-(1-(elapsed-fall)/rise)**1.27);
    ball.lerp(start,1-smooth(elapsed/(fall+rise))).y=height;
    // Bow the free return past the stepping knee. The floor stroke and
    // the arriving grip still belong to the live dribble and the post.
    if(elapsed>fall)return smooth((height-.24)/.32)*smooth((.90-height)/.25);
  };
}

// An unexpected press can arrive with the ball in the air. Feed just
// that last displayed point into the existing same-owner pickup limit.
// The new action owns its own clock, launch, grip and recovery.
export function postPickup(s:MatchState,p:PlayerState,last:NonNullable<ReturnType<typeof postBounce>>,
  socket:Vector3,arms:Arm[],local:Vector3) {
  const a=p.actionId;
  if(s.phase!==P.Carry||s.owner!==p.index||s.stop||s.oop||s.ultimate||s.blocked||
     p.stun||p.down||p.air||p.z>.04||p.crossAge||
     (p.actionFlags&(F.Airborne|F.ReleasePassed|F.Ultimate))||
     (p.actionFlags&F.Signature)&&a!==A.HookShot)return;
  if(a!==A.Dribble&&a!==A.PumpFake&&a!==A.PostDropStep&&a!==A.HookShot&&
     a!==A.Fadeaway&&a!==A.PassChest&&a!==A.PassBounce&&a!==A.PassLob)return;
  socket.copy(last.at);
  // A gather arriving on the impact sample can begin before the ball
  // comes back. Complete the descending stroke under the new pose.
  if(last.landing!==undefined&&a!==A.PassChest&&a!==A.PassBounce&&a!==A.PassLob)
    local.copy(last.at).setY(last.landing);
  const arm=arms[last.hand>0?1:0];
  arm.target.copy(last.target);
  arm.pole.copy(last.pole);
  arm.normal.copy(last.normal);
  arm.fingers.copy(last.tips);
}

// X06 F22–54 and X05 F938–970. Push off the outside hip, let the
// ball go before the shoulder check and take it back as the guard yields.
export function postBounce(s:MatchState,p:PlayerState,frame:Frame,hand:Side,r:number,unit:number) {
  if(p.actionId!==A.PostBackDown||s.phase!==P.Carry||s.owner!==p.index||
     !frame.contact||frame.guided||s.stop||s.oop||s.ultimate||s.blocked||
     p.stun||p.down||p.air||p.z>.04||p.crossAge||
     (p.actionFlags&(F.Airborne|F.ReleasePassed|F.TwoHanded)))return;

  // One floor per .6 s post beat. The hips peak at tick 20.4, a few
  // samples after the low. Do not restart the action at a change of mark.
  const f=36*p.actionPhase;
  const w=smooth((f-1)/6.7)*smooth((34-f)/9);
  if(w<.0001)return;
  const drop=f<15?clamp((f-1)/14)**1.84:clamp((34-f)/19)**1.86;
  const {pose,ball,origin}=frame;
  const j=armJoint(hand),shoulder=pose[j].at,elbow=pose[j+1].at,palm=pose[j+2];
  const lateral=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
  const forward=v(-lateral.z,0,lateral.x);
  const dir=(x:number,y:number,z:number)=>v(0,y).addScaledVector(lateral,hand*x).addScaledVector(forward,z);
  // Simulation facing can be ahead of the painted turn by a quarter
  // rotation. Keep the free path on the actual shoulder side of the knee.
  const hip=pose[Joint.Hip].at,leg=legJoint(hand),knee=pose[leg+1].at;
  const shin=pose[leg+2].at;
  const at=ball.clone().sub(origin);
  const height=mix(at.y,r-origin.y,drop);
  const below=clamp((knee.y-height)/Math.max(1,knee.y-shin.y));
  const outside=hand*knee.clone().lerp(shin,below).sub(hip).dot(lateral);
  const width=Math.max((.45+.12*drop)/unit,Math.min(.66/unit,outside+r+5.1));
  at.lerp(dir(width,0,13.6-2.1*drop).add(hip),w).setY(height);

  // The hand follows through and stays above the low. Blend from the
  // actual grip at each end, preserving the off arm and support pose.
  const push=smooth((f-5)/10)*smooth((29-f)/11);
  const normal=v(0,0,1).applyQuaternion(palm.rotation)
    .lerp(dir(.07,-1,.07-.42*push).normalize(),w).normalize();
  const tips=v(0,-1).applyQuaternion(palm.rotation).lerp(dir(.17,-.37*push,1).normalize(),w);
  tips.addScaledVector(normal,-tips.dot(normal)).normalize();
  const target=at.clone().addScaledVector(normal,-r-1.15).addScaledVector(tips,-3.74);
  target.y=Math.max(target.y,shoulder.y-23.2-1.2*push);
  target.lerp(palm.at,1-smooth(w*2.1));
  target.sub(shoulder).clampLength(0,armLength+foreLength-.25).add(shoulder);
  const pole=elbow.clone().sub(shoulder).normalize().lerp(dir(.37,-.55,-1).normalize(),w);
  const wrist=reach(pose,j,shoulder,target,pole,armLength,foreLength,lateral);
  const touch=at.y>shoulder.y-23.2-r-2;
  grip(pose,j,wrist,tips,normal,.32,.62,touch?{center:at,radius:r}:undefined);
  ball.copy(at).add(origin);
  frame.contact=touch;
  frame.guided=!touch;
  const landing=Math.round(f)===14?r-origin.y:undefined;
  return {at,hand,wrist,touch,beat:f,target:wrist.clone().sub(shoulder),pole,normal,tips,landing};
}

// On a live interruption keep the moving pocket and wrist with the
// incoming action. Its shoulder, release and flight have priority.
export function createPostExit(){
  let from:ReturnType<typeof postBounce>,elapsed=0,span=0,fall=0,move=false,following=false;
  return (s:MatchState,p:PlayerState,f:Frame,last:ReturnType<typeof postBounce>,dt:number,r:number,unit:number)=>{
    const a=p.actionId;
    // A pass with no intervening gather continues the working arm of
    // the free stroke. A seated pass keeps its two-hand follow-through.
    const push=(last?!last.touch:following)&&s.phase===P.Pass&&a===A.PassChest&&p.index===s.owner&&
      (p.actionFlags&F.ReleasePassed)!==0;
    following=false;
    if(!(dt>0&&dt<=.05)||(!push&&s.phase!==P.Carry)||p.index!==s.owner||s.freeze||s.paused||s.stop||s.oop||s.blocked||
        s.ultimate||p.air||p.down||p.stun||(p.z>.04&&a!==A.JumpPass)||(!push&&(!f.contact||f.guided||p.actionFlags&F.ReleasePassed))){
      from=undefined;
      return;
    }
    const {pose,ball,origin}=f;
    if(push&&last){from=last;move=false;elapsed=0;span=.09;}
    if(!push&&last&&(a===A.Dribble||a===A.BallProtect||a===A.HookShot||a===A.PassChest)){
      const step=ball.clone().sub(origin).distanceTo(last.at)*unit;
      const reachStep=pose[armJoint(last.hand)+2].at.distanceTo(last.wrist)*unit;
      move=a===A.BallProtect&&last.at.y*unit<.68&&step>.30;
      if(move||reachStep>.31){
        from=last;elapsed=0;
        span=clamp(Math.ceil(Math.max(move?step:0,reachStep)/.18),3,a===A.PassChest?4:6)/60;
        fall=move&&last.beat<15?Math.min(2,15-last.beat)/60:0;
        if(fall)span=fall+5/60;
      }
    }
    if(!from)return;
    elapsed+=dt;
    if(elapsed>=span-.0001){from=undefined;return;}
    following=push;
    const u=elapsed/span;
    if(move){
      const y=ball.y;
      ball.lerp(from.at.clone().add(origin),1-u);
      if(fall)ball.y=elapsed<fall?mix(from.at.y,r,elapsed/fall):mix(r,y,1-(1-(elapsed-fall)/(span-fall))**1.38);
    }
    const j=armJoint(from.hand),root=pose[j].at,hand=pose[j+2];
    const goal=from.wrist.clone().lerp(hand.at,u);
    if(push){
      const receiver=s.players[p.actionPartner];
      if(receiver){
        const follow=v(receiver.x-p.x,0,receiver.y-p.y).normalize();
        goal.addScaledVector(follow,Math.sin(u*Math.PI)*.26/unit);
      }
    }
    const pole=pose[j+1].at.clone().sub(root).normalize().lerp(from.pole,1-u);
    const wrist=reach(pose,j,root,goal,pole,armLength,foreLength,v(1).applyQuaternion(pose[Joint.Chest].rotation));
    const normal=v(0,0,1).applyQuaternion(hand.rotation).lerp(from.normal,1-u).normalize();
    const fingers=v(0,-1,0).applyQuaternion(hand.rotation).lerp(from.tips,1-u).normalize();
    grip(pose,j,wrist,fingers,normal,.32,.62,push?undefined:{center:ball.clone().sub(origin),radius:r});
  };
}
