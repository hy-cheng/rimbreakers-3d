import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import { inMotion } from '../../../src/render/2d/anticipation';
import { Joint, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import type { Body } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';
import { gameBallRadius as radius } from './size';

type Actor={b:Body; frame?:{pose:Pose; origin:Vector3; contact:boolean}};
const legs=[Joint.RThigh,Joint.LThigh];

// Move only the drawn belt within a two-foot stance. Test both socket
// lengths before touching either leg. The original knees define the fold.
function loadStance(pose:Pose,shift:Vector3,angle:number){
  const hip=pose[Joint.Hip],turn=new Quaternion().setFromAxisAngle(v(0,1,0),angle);
  // Stagger changes the available room. Keep the outside socket inside
  // its ankle on the actual line of support, including the turn.
  const line=v().subVectors(pose[Joint.LFoot].at,pose[Joint.RFoot].at).setY(0).normalize();
  const edge=line.dot(shift)>0?Joint.LThigh:Joint.RThigh;
  if(edge===Joint.RThigh)line.negate();
  const socket=v().subVectors(pose[edge].at,hip.at).applyQuaternion(turn).add(hip.at);
  const room=socket.sub(pose[edge+2].at).negate().dot(line)-.2;
  const along=line.dot(shift);
  if(room<=0||along<=0)return false;
  if(along>room)shift.multiplyScalar(room/along);
  const targets=legs.map(j=>{
    const start=pose[j].at,knee=pose[j+1].at,foot=pose[j+2];
    const root=start.clone().sub(hip.at).applyQuaternion(turn).add(hip.at).add(shift);
    const a=start.distanceTo(knee),b=knee.distanceTo(foot.at);
    const pole=knee.clone().sub(root).addScaledVector(start.clone().sub(root),.26);
    return {j,root,foot,pole,a,b};
  });
  if(targets.some(({root,foot,a,b})=>root.distanceTo(foot.at)>a+b-.12))return false;
  for(const {j,root,foot,pole,a,b} of targets)
    reach(pose,j,root,foot.at,pole,a,b,v(1,0,0).applyQuaternion(foot.rotation));
  for(let j=Joint.Hip;j<pose.length;j++){
    if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
    pose[j].at.add(shift);
  }
  hip.rotation.premultiply(turn);
  return true;
}

// A missed challenge can land across the shooter's second lift. Check
// measured separation and real tread contact. Velocity and the planted
// bit can both read zero while the locked defender is moving backwards.
function recovery(){
  const axis=v(),spine=v(),neck=v(),forward=v(),up=v();
  const lateral=v(),lean=v(),shift=v();
  const turn=new Quaternion(),open=new Quaternion(),counter=new Quaternion();
  let mark=-1,gap=0,landing=-Infinity,pressure=0,side=0,travel=0,crowd=0;
  function reset(){mark=-1;landing=-Infinity;pressure=travel=crowd=0;}
  function apply(s:MatchState,p:PlayerState,actor:Actor,owner:PlayerState,ball:Vector3){
    const {frame,b}=actor;
    if(!frame||frame.contact||p.team===owner.team||p.actionPartner!==owner.index||
      p.down||p.stun||p.actionFlags&(F.Ultimate|F.Signature|F.Poster))return reset();
    const dx=p.x-owner.x,dz=p.y-owner.y,d=Math.hypot(dx,dz);
    if(p.actionId===A.Block&&p.air>0&&p.z>0){
      reset();mark=owner.index;gap=d;return;
    }
    // Only the tail may follow a grounded contest. Swat owns aerial
    // blocks, credited strikes and contests on a fade or live shot.
    if(mark!==owner.index||p.z||p.air||p.actionFlags&F.Airborne||
       (p.actionId!==A.Closeout&&!(pressure&&p.actionId===A.Contest)))return reset();
    const {pose,origin}=frame;
    const hip=pose[Joint.Hip].at;
    function supported(){
      for(const j of legs){
        const shoe=pose[j+2];
        forward.set(0,0,1).applyQuaternion(shoe.rotation);
        up.set(0,1,0).applyQuaternion(shoe.rotation);
        const floor=soleHeight(Math.atan2(-forward.y,up.y))*Math.hypot(forward.y,up.y);
        if(Math.abs(shoe.at.y+origin.y-floor)*b.unit>.012)return false;
      }
      return true;
    }
    if(!pressure){
      if(!p.lock||d<=gap||d>=2*radius||dx*p.faceX+dz*p.faceY>-.6*d)return reset();
      gap=d;
      if(landing===-Infinity)landing=s.live;
      if(s.live-landing>.08)return reset();
      if(!supported())return;
      // Only the occupied lane counts. A player who landed behind the
      // attacker can be even closer without obstructing the gather.
      const x=ball.x-owner.x,z=ball.z-owner.y;
      const lane=(x*dz-z*dx)/d;
      // A high pickup is already beyond the waist. Leaning back there
      // can push an otherwise clear chest straight into the lift.
      if((x*dx+z*dz)/d<d||ball.y+radius>(pose[Joint.Spine].at.y+origin.y)*b.unit||
         Math.abs(lane)<.025)return reset();
      pressure=smooth((2*radius-d)/radius)*smooth((radius+7.5*b.unit-Math.abs(lane))/.15);
      if(!pressure)return reset();
      side=-Math.sign(lane);
      lateral.set(side*dz,0,-side*dx).normalize();
      // Keep the loaded socket inside the foot. A short lock leaves no
      // time for a weight transfer and keeps the original hip path.
      const room=Math.max(...legs.map(j=>shift.subVectors(pose[j+2].at,hip).dot(lateral)));
      if(p.lock>=.26)travel=Math.max(0,Math.min(room-b.hip-1,.6*room,.225/b.unit));
      // As the roots retreat across the planted stance, keep the belt
      // closer to the heels than the shoulders.
      lateral.x-=.17*dx/d;
      lateral.z-=.17*dz/d;
      axis.set(.7*dz-side*dx,0,-.7*dx-side*dz).normalize();
    }
    const age=s.live-landing;
    // A cutter closing within reach shortens the follow-through.
    // Read the approach before the shoulders start to return so the
    // recovery cannot change speed midway through the free step.
    if(age<.22&&crowd<1)for(const q of s.players){
      if(q===p||q===owner)continue;
      const x=q.x-p.x,z=q.y-p.y;
      if(x*q.vx+z*q.vy<0)crowd=Math.max(crowd,smooth((1.9-Math.hypot(x,z))/.25));
    }
    const start=.23-.01*crowd,duration=.18-.05*crowd;
    if(age>=start+duration)return reset();
    const amount=pressure*smooth(age/.18)*(1-smooth((age-start)/duration));
    if(amount<.00001)return;
    // Yield at the belt, roll the crowded shoulder back and keep the
    // gaze on the shooter. Carry each arm and all its fingers together.
    spine.subVectors(pose[Joint.Chest].at,hip).normalize();
    open.setFromAxisAngle(spine,side*.55*amount);
    // Most of the incoming weight settles on contact. Let it finish
    // gradually as the shoulders open, then clear before either heel lifts.
    const settle=1-Math.max(0,1-age/.22)**2;
    const load=pressure*smooth(settle)*smooth(Math.min(p.lock,.3-age)/.12);
    if(travel&&load>.00001&&!supported())travel=0;
    shift.copy(lateral).multiplyScalar(travel*load);
    if(travel&&load>.00001&&loadStance(pose,shift,-side*.29*load)){
      // The belt has already yielded some of the needed lateral room.
      lean.copy(axis).multiplyScalar(.62*amount);
      lean.x-=.94*b.unit*shift.z;
      lean.z+=.94*b.unit*shift.x;
      const angle=lean.length();
      turn.setFromAxisAngle(lean.normalize(),angle).multiply(open);
    }else turn.setFromAxisAngle(axis,.62*amount).multiply(open);
    counter.identity().slerp(turn,.64);
    neck.copy(pose[Joint.Neck].at);
    for(let j=Joint.Spine;j<pose.length;j++){
      if(j===Joint.Head||j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      const node=pose[j];
      node.at.sub(hip).applyQuaternion(turn).add(hip);
      node.rotation.premultiply(j===Joint.Neck?counter:turn);
    }
    const head=pose[Joint.Head];
    head.at.sub(neck).applyQuaternion(counter).add(pose[Joint.Neck].at);
    head.rotation.premultiply(counter.identity().slerp(turn,.16));
    if(travel>0)return {side,crowd};
  }
  return {apply,reset};
}

// After flight and swat, before cloth and hair. The final ball is read-only.
// A credited strike or interrupted gather cancels both pressure reads.
export function createPressure(){
  const reads=Array.from({length:6},recovery),lanes=Array.from({length:6},lane);
  const steps=Array.from({length:6},closeStep),picks=Array.from({length:6},screenLanding);
  let previous=-Infinity;
  function reset(){previous=-Infinity;for(const r of reads)r.reset();for(const q of lanes)q.reset();for(const step of steps)step.reset();for(const pick of picks)pick.reset();}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const dt=s.live-previous;
    if(!dt)return;
    if(dt<0||dt>.07)reset();
    previous=s.live;
    const owner=s.players[s.owner];
    if(s.phase!==P.Carry||s.blocked||s.rimHit||s.dunkPoster||s.freeze||s.stop||s.paused||s.ultimate||s.oop||
       !owner||owner.actionId!==A.ShotGather||owner.shotCue!==1||!actors[s.owner]?.frame?.contact||
       !(owner.actionFlags&F.TwoHanded)||owner.actionFlags&F.ReleasePassed){
      for(const r of reads)r.reset();
      for(const q of lanes)q.reset();
    }else for(const p of s.players){
      const cue=reads[p.index].apply(s,p,actors[p.index],owner,ball);
      lanes[p.index].apply(cue,s,p,owner,actors,ball);
    }
    for(const p of s.players)steps[p.index].apply(s,p,actors[p.index],lanes[p.index].released(),dt);
    for(const p of s.players)picks[p.index].apply(s,p,actors,steps[p.index].under(),dt);
  }
  return {apply,reset};
}

type Cue={side:number;crowd:number};

function sole(pose:Pose,j:number,origin:Vector3,u:number){
  const shoe=pose[j+2],toe=v(0,0,1).applyQuaternion(shoe.rotation),up=v(0,1,0).applyQuaternion(shoe.rotation);
  return (shoe.at.y+origin.y-soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(toe.y,up.y))*u;
}

// The hinge may swivel about the two fixed ends. Carry the sleeve with
// the change of plane. The palm and individual fingers are untouched.
function tuckArm(pose:Pose,j:number,angle:number){
  const pivot=pose[j].at,hinge=pose[j+1];
  const axis=v().subVectors(pose[j+2].at,pivot).normalize();
  const turn=new Quaternion().setFromAxisAngle(axis,angle);
  hinge.at.sub(pivot).applyQuaternion(turn).add(pivot);
  pose[j].rotation.premultiply(turn);
  hinge.rotation.premultiply(turn);
}

// Read projected momentum while both soles are clear. Keep a single
// approach axis through the landing. Nothing here owns a simulation root.
function lane(){
  const away=v(),across=v(),shift=v(),pin=v();
  let mark=-1,lead=0,previous=-Infinity,lastGap=0,start=0,limit=0,space=0,first=-Infinity;
  let landing=-Infinity,touch=false,peel=-Infinity,side=0,crowd=0;
  function reset(){
    mark=-1;previous=first=landing=peel=-Infinity;lastGap=limit=space=side=crowd=0;touch=false;
  }
  function apply(cue:Cue|void,s:MatchState,p:PlayerState,owner:PlayerState,actors:readonly Actor[],ball:Vector3){
    const guard=actors[p.index],shot=actors[owner.index];
    if(!guard.frame||!shot.frame||p.actionPartner!==owner.index||guard.frame.contact||
      p.team===owner.team||p.down||p.stun||p.actionFlags&(F.Ultimate|F.Signature|F.Poster))return reset();
    const {pose,origin}=guard.frame,u=guard.b.unit,hip=pose[Joint.Hip].at;
    const dx=p.x-owner.x,dz=p.y-owner.y,d=Math.hypot(dx,dz);
    if(!(d>0))return reset();
    const flight=p.actionId===A.Block&&p.air>0&&p.z>0;
    const move=inMotion(s,p.index),left=flight?move?.until??0:0;
    if(flight){
      if(mark!==owner.index)reset();
      mark=owner.index;
      const dt=s.live-previous;
      const old=lastGap;previous=s.live;lastGap=d;
      if(!limit){
        // Require a real missed flight into a continued two-hand gather.
        // No prediction data, a high pickup or even a possible swat uses K.
        const hold=inMotion(s,owner.index);
        const closing=dt>0&&dt<.04?(old-d)/dt:move&&move.seconds>0&&hold?((hold.vx-move.vx)*dx+(hold.vy-move.vy)*dz)/d:0;
        const margin=d-closing*left;
        if(move?.next!==A.Closeout||move.swatIn||left<.20||!hold?.through||hold.fake||
           hold.through-owner.hold<left-.002||Math.hypot(hold.vx,hold.vy)>.35||
           !(closing>1&&margin>0&&margin<radius)||p.faceX*dx+p.faceY*dz>-.82*d||
           ball.y>(hip.y+origin.y-.5*guard.b.hip)*u-p.z||
           ball.y+radius>(pose[Joint.Spine].at.y+origin.y)*u-p.z||
           legs.some(j=>sole(pose,j,origin,u)<.12))return;
        away.set(dx/d,0,dz/d);
        across.set(away.z,0,-away.x);
        shift.set(ball.x-owner.x,0,ball.z-owner.y);
        // The ball has to cross the projected landing line. Pull back
        // whichever shoe would arrive closest to the shooter.
        const lane=shift.dot(across);
        if(shift.dot(away)<margin+radius||Math.abs(lane)<.025||Math.abs(lane)>radius+7.35*u)return;
        side=-Math.sign(lane);
        lead=pose[Joint.RFoot].at.dot(away)<pose[Joint.LFoot].at.dot(away)?Joint.RThigh:Joint.LThigh;
        first=s.live;
        limit=Math.max(6*radius,radius+31*u);
        start=Math.min(d-.026,limit);
        space=Math.min(4.25*radius,26.5*u);
      }
    }else{
      if(!limit||mark!==owner.index||p.air||p.z||p.actionFlags&F.Airborne||
         (p.actionId!==A.Closeout&&p.actionId!==A.Contest))return reset();
      if(landing===-Infinity){
        if(p.actionId!==A.Closeout||p.lock<.26||d<=lastGap||d>=2*radius)return reset();
        landing=s.live;
      }
      if(cue){side=cue.side;crowd=Math.max(crowd,cue.crowd);}
    }
    const age=flight?-Infinity:s.live-landing;
    if(age>.47)return reset();
    const elapsed=s.live-first+.015;
    const extent=smooth(elapsed/.147),fade=smooth((.416-age)/.35);
    const dxHip=(hip.x+origin.x)*u-owner.x,dzHip=(hip.z+origin.z)*u-owner.y;
    const depth=away.x*dxHip+away.z*dzHip;
    const target=start+(limit-start)*smooth((elapsed-.022)/.237);
    const belt=Math.min(.95,Math.max(0,target-depth))*fade;
    const hipSide=across.x*dxHip+across.z*dzHip;
    const load=cue?smooth(age/.127)*smooth((.311-age)/.15):0;
    shift.copy(away).multiplyScalar(belt/u).addScaledVector(across,-.76*hipSide*load/u);
    const loose=pose[lead+2],seat=sole(pose,lead,origin,u);
    const saved=legs.map(j=>pose[j+2].at.clone());
    // Pin the new ground mark at first tread contact. Keep the opposite
    // mark and both sole heights. Only a genuinely unweighted shoe returns.
    if(!touch&&seat<.008&&!flight&&cue){
      touch=true;
      pin.copy(loose.at).add(origin).addScaledVector(away,space/u);
    }
    if(!touch){
      if(!flight&&(!cue&&seat<.008||age>.08))return reset();
      for(const j of legs){
        const shoe=pose[j+2].at,point=shoe.clone().add(origin).multiplyScalar(u);
        point.x-=owner.x;point.z-=owner.y;
        const lat=Math.sign(point.dot(across));
        const out=Math.max(0,.43-Math.abs(point.dot(across)));
        const curve=smooth(left/.131);
        const width=Math.max(0,16*u-Math.abs(point.dot(across)));
        const track=j===lead?space:0;
        const back=Math.max(0,limit+.5*u-point.dot(away));
        const f=smooth(elapsed/.113);
        const bypass=smooth(left/.034)*smooth((.168-left)/.091);
        shoe.addScaledVector(across,lat*f*(width+(out-width)*curve+(.067+(lat===-side ? .055 : 0))*bypass)/u);
        // Keep flex through the last free reach. The forward ankle
        // should not kick out ahead of the heel that takes the load.
        const cushion=j===lead ? 0 : .52*radius*smooth(left/.015)*smooth((.052-left)/.04);
        shoe.addScaledVector(away,f*(track+(back-track)*curve+cushion)/u);
        shoe.y+=.158/u*smooth(elapsed/.059)*smooth(left/.148);
      }
    }else{
      if(peel===-Infinity&&seat>.02)peel=s.live;
      if(peel===-Infinity){
        loose.at.x=pin.x-origin.x;
        loose.at.z=pin.z-origin.z;
      }else{
        const w=smooth((s.live-peel+.005)/.055);
        loose.at.x+=(pin.x-origin.x-loose.at.x)*(1-w);
        loose.at.z+=(pin.z-origin.z-loose.at.z)*(1-w);
      }
    }
    // The original approach read chooses the crowded shoulder. Check
    // the incoming hand itself before rotating that elbow around its wrist.
    if(touch&&crowd&&age>.275){
      const arm=side>0?Joint.RArm:Joint.LArm;
      let near=0;
      const elbow=pose[arm+1].at.clone().add(origin).multiplyScalar(u);
      for(const a of actors)if(a!==guard&&a!==shot&&a.frame){
        for(const j of [Joint.RPalm,Joint.LPalm]){
          const hand=a.frame.pose[j].at.clone().add(a.frame.origin).multiplyScalar(a.b.unit);
          near=Math.max(near,smooth((.485-hand.distanceTo(elbow))/.235));
        }
      }
      const light=near*crowd*smooth((age-.275)/.093)*smooth((.481-age)/.065);
      if(light)tuckArm(pose,arm,-side*.77*light);
    }
    const weight=Math.max(extent*smooth((.429-age)/.092),touch&&peel===-Infinity ? 1 : 0);
    if(!weight)return;
    // Counter the descent by flexing, within the measured reach of both
    // legs. Direct each hinge toward its toe, then resume the original fold.
    shift.y-=.208/u*smooth((.154-left)/.118)*smooth((.185-age)/.155);
    const targets=legs.map((j,i)=>{
      const at=pose[j].at,k=pose[j+1].at,foot=pose[j+2];
      const root=at.clone().add(v(shift.x,0,shift.z)),a=at.distanceTo(k),c=saved[i].distanceTo(k);
      const axis=saved[i].clone().sub(at).normalize();
      const prior=k.clone().sub(at);
      prior.addScaledVector(axis,-prior.dot(axis)).setY(0).normalize();
      const pole=v(0,0,1).applyQuaternion(foot.rotation).setY(0);
      pole.addScaledVector(across,(j===Joint.RThigh?1:-1)*(.44+.26*smooth((.143-left)/.085)*smooth((.047-age)/.047))).normalize();
      pole.lerp(prior,1-weight);
      return {j,root,foot,pole,a,c};
    });
    for(const {root,foot,a,c} of targets){
      const dx=root.x-foot.at.x,dz=root.z-foot.at.z;
      const rise=Math.sqrt(Math.max(0,(a+c-.23)**2-dx*dx-dz*dz));
      shift.y=Math.min(shift.y,foot.at.y+rise-root.y);
    }
    for(const {j,root,foot,pole,a,c} of targets){
      root.y+=shift.y;
      pole.y=((foot.at.x-root.x)*pole.x+(foot.at.z-root.z)*pole.z)/Math.max(.5,root.y-foot.at.y);
      reach(pose,j,root,foot.at,pole,a,c,v(1,0,0).applyQuaternion(foot.rotation));
    }
    for(let j=Joint.Hip;j<pose.length;j++){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      pose[j].at.add(shift);
    }
  }
  return {apply,reset,released:()=>touch&&peel!==-Infinity?lead:0};
}

// A low trailing foot can leave a long brake with the full running
// allowance. Let the horizontal return follow the actual exchange of
// support. The height, tread angle and planted partner stay authoritative.
function closeStep(){
  const mark=v(),last=v(),offset=v();
  let first=0,free=0,clear=0,under=false,elapsed=0,closing=false;
  function reset(){first=free=0;under=closing=false;elapsed=clear=0;}
  function apply(s:MatchState,p:PlayerState,a:Actor,released:number,dt:number){
    if(!first&&!released)return;
    if(!a.frame||a.frame.contact||p.down||p.stun||p.air||p.z||p.actionFlags&(F.Airborne|F.Ultimate|F.Signature|F.Poster)||
       !(dt>0&&dt<.035)||s.paused||s.stop||s.freeze||s.blocked||s.ultimate||s.oop||
       (s.phase!==P.Carry&&s.phase!==P.Shot))return reset();
    const {pose,origin}=a.frame,u=a.b.unit;
    const lead=first||released,trail=lead===Joint.RThigh?Joint.LThigh:Joint.RThigh;
    const front=sole(pose,lead,origin,u),back=sole(pose,trail,origin,u);
    const at=(j:number)=>pose[j+2].at.clone().add(origin);
    if(!first){
      if(front<.02||Math.abs(back)>.004)return;
      first=lead;mark.copy(at(trail));last.copy(at(lead));
      return;
    }
    const screen=p.actionId===A.ScreenUnder||p.actionId===A.ScreenOver;
    const open=under&&p.actionId===A.Walk;
    if(!released&&!screen&&!open&&!free)return reset();
    if(!free&&released&&Math.abs(front)<.004&&back>.006&&back<.026&&clear<=.004){
      const distance=at(trail).sub(mark).setY(0).length()*u;
      if(distance>dt*4&&distance>4*back)free=trail;
    }
    if(!free&&Math.abs(back)<.004)mark.copy(at(trail));
    clear=back;
    const leg=free||lead,other=leg===lead?trail:lead;
    const lift=leg===lead?front:back,support=leg===lead?back:front;
    const point=at(leg);
    if(open&&lift>.015&&Math.abs(support)<.004){
      // A wide guard base narrows into the walk while the same shoe
      // is still free. Distribute only the inward jump before it seats.
      const toward=at(other).sub(last).setY(0).normalize();
      const inward=point.clone().sub(last).dot(toward);
      if(inward*u>dt*4){
        offset.copy(toward).multiplyScalar(-inward);
        closing=true;free=leg;elapsed=0;
      }
    }
    under=screen;
    last.copy(point);
    if(!free)return;
    if(lift<=.005||Math.abs(support)>.004)return reset();
    elapsed+=dt;
    if(closing){
      const fade=(1-smooth(elapsed/.073))*smooth(lift/.025);
      if(!fade)return reset();
      point.addScaledVector(offset,fade);
    }else{
      const fade=1-smooth((elapsed+.017)/.18);
      if(!fade){
        if(!screen)return reset();
        free=0;first=leg;elapsed=0;return;
      }
      point.lerp(mark,fade);
    }
    const root=pose[leg].at,knee=pose[leg+1].at,shoe=pose[leg+2];
    point.sub(origin).setY(shoe.at.y);
    const upper=knee.distanceTo(root),lower=shoe.at.distanceTo(knee);
    if(point.distanceTo(root)>upper+lower-.02)return reset();
    // Retain the actual projected knee direction, including the end of
    // the shoulder turn. Reconstruct both links around the same socket.
    const axis=shoe.at.clone().sub(root).normalize(),pole=knee.clone().sub(root);
    pole.addScaledVector(axis,-pole.dot(axis));
    pole.y=((point.x-root.x)*pole.x+(point.z-root.z)*pole.z)/Math.max(.5,root.y-point.y);
    reach(pose,leg,root,point,pole,upper,lower,v(1,0,0).applyQuaternion(shoe.rotation));
    shoe.at.copy(point);
  }
  return {apply,reset,under:()=>under};
}

// A setter leaving a short pick can step straight onto the planted
// shoe that just checked under. Decide in flight while both supporting
// feet are down. Track the new landing until that same shoe lifts.
function screenLanding(){
  const anchor=v(),line=v(),pin=v();
  let setter=-1,leg=0,post=0,shortened=false,seated=false,swing=0;
  function reset(){
    setter=-1;leg=post=0;shortened=seated=false;swing=0;
  }
  function apply(s:MatchState,p:PlayerState,actors:readonly Actor[],under:boolean,dt:number){
    if(setter<0){
      if(!under)return;
      const q=s.players[p.actionPartner];
      if(!q||q.team===p.team||q.actionId!==A.ScreenSet||q.actionPartner!==p.index)return;
      setter=q.index;
    }
    const q=s.players[setter],a=actors[setter],guard=actors[p.index];
    if(!(dt>0&&dt<.035)||!a.frame||!guard.frame||q.down||q.stun||s.stop||s.paused||s.freeze)return reset();
    const {pose,origin}=a.frame,u=a.b.unit,g=guard.frame,w=guard.b.unit;
    const gap=(j:number)=>sole(pose,j,origin,u);
    const ground=(j:number)=>Math.abs(sole(g.pose,j,g.origin,w))<.004;
    if(!leg){
      if(!under||p.air||p.z||q.air||q.z||a.frame.contact||guard.frame.contact)return reset();
      for(const k of legs){
        const opposite=k===Joint.RThigh?Joint.LThigh:Joint.RThigh;
        if(gap(k)<.025||Math.abs(gap(opposite))>.004)continue;
        const shoe=pose[k+2],toe=v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
        const here=shoe.at.clone().add(origin).multiplyScalar(u);
        for(const j of legs){
          if(!ground(j))continue;
          anchor.copy(g.pose[j+2].at).add(g.origin).multiplyScalar(w);
          line.subVectors(anchor,here).setY(0);
          const d=line.length();
          if(d<9*(u+w)||d>13*(u+w)||line.normalize().dot(toe)<.975||
             line.x*(q.vx-p.vx)+line.z*(q.vy-p.vy)<=0)continue;
          leg=k;post=j;break;
        }
        if(leg)break;
      }
      if(!leg)return;
    }
    const shoe=pose[leg+2],point=shoe.at.clone().add(origin).multiplyScalar(u);
    const lift=gap(leg);
    if(!seated){
      const opposite=leg===Joint.RThigh?Joint.LThigh:Joint.RThigh;
      if(!ground(post)||Math.abs(gap(opposite))>.004||a.frame.contact||guard.frame.contact||q.air||q.z||
         s.blocked||s.oop||s.ultimate||p.down||p.stun||p.air||p.z||
         (q.actionId!==A.Walk&&q.actionId!==A.ScreenSet))return reset();
      // Wait for the defender's planted shoe to turn into the swing.
      // An unopposed step past a stationary screen keeps its full span.
      if(!shortened){
        const now=g.pose[post+2].at.clone().add(g.origin).multiplyScalar(w);
        if(anchor.clone().sub(now).dot(line)<.005){
          if(lift<.005)reset();
          return;
        }
      }
      // Keep the lateral component. Compress just the forward reach
      // along the measured approach, allowing room for both toe boxes.
      const room=anchor.clone().sub(point).dot(line);
      const limit=9.35*(u+w),soft=u+w,excess=limit-room;
      if(excess<=-soft)return lift>.005?undefined:reset();
      if(lift<.004&&!shortened)return reset();
      const back=excess>soft?excess:(excess+soft)**2/(4*soft);
      point.addScaledVector(line,-back);
      shortened=true;
      if(lift<.004){seated=true;pin.copy(point);}
    }else{
      if(lift>.005||swing)swing+=dt;
      if(swing>=.15)return reset();
      point.lerp(pin,1-smooth((swing+(swing ? .013 : 0))/.163));
    }
    point.multiplyScalar(1/u).sub(origin).setY(shoe.at.y);
    const root=pose[leg].at,knee=pose[leg+1].at;
    const upper=root.distanceTo(knee),lower=knee.distanceTo(shoe.at);
    if(root.distanceTo(point)>upper+lower-.02)return reset();
    const axis=shoe.at.clone().sub(root).normalize(),pole=knee.clone().sub(root);
    pole.addScaledVector(axis,-pole.dot(axis));
    pole.y=((point.x-root.x)*pole.x+(point.z-root.z)*pole.z)/Math.max(.5,root.y-point.y);
    reach(pose,leg,root,point,pole,upper,lower,v(1,0,0).applyQuaternion(shoe.rotation));
    shoe.at.copy(point);
  }
  return {apply,reset};
}
