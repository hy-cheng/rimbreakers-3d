import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../../src/sim/types';
import {Joint,ankleY,armJoint,armLength,clamp,digitIndex,foreLength,hipY,kneeY,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {chain,grip,reach,rest,torso,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {soleHeight} from '../../../../src/render/toon/shoes';

type Frame={pose:Pose;origin:Vector3;contact:boolean;guided:boolean};
type Actor<T extends Frame>={b:Body;frame?:T};

function tread(q:Quaternion){
  const toe=v(0,0,1).applyQuaternion(q).y,up=v(0,1).applyQuaternion(q).y;
  return soleHeight(Math.atan2(-toe,up))*Math.hypot(toe,up);
}

function turn(a:Vector3,b:Vector3,t:number){
  const q=new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
  return a.applyQuaternion(new Quaternion().slerp(q,t));
}

// Follow the empty hand around the moving opponent's knee, shin and shoe.
// Rotate the complete chain about its shoulder to preserve the palm pose.
function clearLegs<T extends Frame>(pose:Pose,origin:Vector3,u:number,other:Actor<T>|undefined,angles:number[],dt:number){
  const far=other?.frame;
  if(!far||!other)return;
  const world=(p:Vector3)=>p.clone().add(origin).multiplyScalar(u);
  const threat=(p:Vector3)=>p.clone().add(far.origin).multiplyScalar(other.b.unit);
  const legs=sides.flatMap(side=>{
    const j=legJoint(side),foot=far.pose[j+2];
    const top=threat(far.pose[j].at),knee=threat(far.pose[j+1].at),ankle=threat(foot.at);
    const toe=threat(v(0,-2,8.7).applyQuaternion(foot.rotation).add(foot.at));
    return [[top,knee,.192],[knee,ankle,.174],[ankle,toe,.174]] as const;
  }).map(([start,end,r])=>{const axis=end.clone().sub(start);return {start,axis,r,span:axis.lengthSq()};});
  const to=threat(far.pose[0].at).sub(world(pose[0].at)).setY(0).normalize();
  for(const side of sides){
    const j=armJoint(side),n=side===1?1:0,prior=angles[n];
    const pivot=pose[j].at.clone(),root=world(pivot);
    const elbow=world(pose[j+1].at).sub(root),wrist=world(pose[j+2].at).sub(root),palm=world(pose[j+3].at).sub(root);
    const points=[elbow,elbow.clone().lerp(wrist,.5),wrist,palm,wrist.clone().lerp(palm,2.03)];
    const pos=v(),delta=v();
    const shade=clamp((elbow.x*to.z-elbow.z*to.x)/.13,-1,1);
    const cost=(angle:number)=>{
      const turn=yawPitch(angle);
      let conflict=0;
      for(let i=0;i<points.length;i++){
        pos.copy(points[i]).applyQuaternion(turn).add(root);
        for(const {axis,start,r,span} of legs){
          delta.subVectors(pos,start);
          delta.addScaledVector(axis,-clamp(delta.dot(axis)/span));
          conflict=Math.max(conflict,r-.006*i-delta.length());
        }
      }
      return conflict**2+.0014*angle**2+.00065*(angle-prior)**2-.00008*shade*angle;
    };
    let aim=0,score=cost(0);
    if(score>.00065*prior**2+1e-12){
      for(let i=-13;i<=13;i++){
        const angle=i*.08;
        if(prior*angle<-.025&&Math.abs(prior)>.12)continue;
        const loss=cost(angle);
        if(loss<score){aim=angle;score=loss;}
      }
    }
    const yaw=angles[n]=prior+clamp(aim-prior,-15*dt,15*dt);
    if(!yaw)continue;
    const q=yawPitch(yaw),digit=digitIndex(side,0);
    const rotate=(k:number)=>{
      pose[k].at.sub(pivot).applyQuaternion(q).add(pivot);
      pose[k].rotation.premultiply(q);
    };
    for(let k=j;k<j+4;k++)rotate(k);
    for(let k=digit;k<digit+19;k++)rotate(k);
  }
}

// A swat can clear the attacker's rise in one sample. Start from the fitted
// pose and let just the empty-handed player land while play age is frozen.
export function createBlockedLanding(){
  const guards=[0,0],deflect=[0,0],drift=v(),lean=v();
  let slot=-1,last=-Infinity,held=-Infinity,first=0,land=0,released=false;
  let from:Pose|undefined,shown:Pose|undefined;
  const origin=v(),peelAway=v();
  let carrying:Side=-1,travel=0,scale=1,rising=0;
  const shoes=sides.map(side=>({side,j:legJoint(side),air:0,mark:v(),yaw:0}));
  function reset(){
    slot=-1;last=held=-Infinity;shown=undefined;guards.fill(0);deflect.fill(0);drift.set(0,0,0);lean.set(0,0,0);
  }
  function apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
    const dt=s.live-last;
    if(dt<0||dt>.06)reset();
    last=s.live;
    const p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    if(!p||!f||p.down||p.stun||s.stop||s.rimHit||s.ultimate||s.oop)return reset();
    const u=actor.b.unit;
    const attempt=s.phase===P.Dunk&&p.actionId>=A.Dunk_OneHand&&p.actionId<=A.Dunk_AlleyOop;
    // The jump shot may have left the hand before the defender reaches it.
    // Record only a visible follow-through, never a grounded or guided catch.
    const shot=s.phase===P.Shot&&(p.actionId===A.Jumper||p.actionId===A.Fadeaway)&&!f.contact&&!f.guided;
    if((shot||attempt&&!s.dunkPoster&&f.contact)&&!s.blocked&&p.z>.2){
      released=shot;
      if(!dt&&slot===p.index)return;
      from??=rest(actor.b);
      for(let i=0;i<from.length;i++){
        from[i].at.copy(f.pose[i].at);
        from[i].rotation.copy(f.pose[i].rotation);
      }
      origin.copy(f.origin);
      const leather=ball.clone().multiplyScalar(1/u).sub(origin);
      carrying=from[Joint.RPalm].at.distanceToSquared(leather)<from[Joint.LPalm].at.distanceToSquared(leather)?-1:1;
      slot=p.index;held=s.live;shown=undefined;guards.fill(0);deflect.fill(0);drift.set(0,0,0);lean.set(0,0,0);
      return;
    }
    // A fresh jump takes the whole driver pose. Only let an empty arm
    // finish clearing a nearby shoe while its old correction winds down.
    if(from&&shown&&slot===p.index&&s.phase===P.Loose&&s.blocked&&p.actionId===A.Block&&!f.contact&&!f.guided&&guards.some(Boolean)){
      if(!dt){actor.frame={...f,pose:shown};return;}
      const pose=f.pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
      clearLegs(pose,f.origin,u,actors[s.actor],guards,dt);
      if(!guards.some(Boolean))return reset();
      shown=pose;actor.frame={...f,pose};return;
    }
    if(!from||slot!==p.index||s.phase!==P.Loose||!s.blocked||s.actor===slot||
       p.air||p.z||p.pose==='Charge_Stumble'||p.actionId>A.Sprint||f.contact||f.guided)return reset();
    if(!dt){
      if(shown)actor.frame={...f,pose:shown};
      return;
    }
    const beat=60*(s.live-held),raw=f.pose;
    if(!shown){
      if(beat>3.61)return reset();
      const face=Math.atan2(p.faceX,p.faceY);
      const release=ball.clone().multiplyScalar(1/u).sub(origin);
      peelAway.subVectors(from[armJoint(carrying)+2].at,release).setY(0).normalize();
      const across=p.vx*p.faceY-p.vy*p.faceX;
      const running=smooth((Math.abs(across)-1.5)/3);
      travel=Math.sign(across)*running;
      // Let the landing base lead a lateral pursuit. Root travel has stopped
      // during hit stop. Never integrate the reported speed on every tick.
      const lead=v(p.vx,0,p.vy).multiplyScalar((.06+.042*running)/u);
      for(const shoe of shoes){
        const foot=from[shoe.j+2];
        shoe.air=foot.at.y+origin.y-tread(foot.rotation);
        shoe.yaw=face+shoe.side*.13;
        shoe.mark.set(shoe.side*(9.4+2.6*running),0,shoe.side*2.2)
          .applyQuaternion(yawPitch(face)).add(f.origin).add(lead);
      }
      const low=Math.min(shoes[0].air,shoes[1].air)*u;
      const delta=(raw[Joint.Hip].at.y+f.origin.y-from[Joint.Hip].at.y-origin.y)*u;
      if(low<.2||Math.abs(delta)<.2)return reset();
      // A prior jump layer can already be preserving elevation. Replace
      // only the discontinuity at a confirmed block against a real rival.
      const defender=s.players[s.actor];
      if(released&&(delta>-.2||defender?.actionId!==A.Block||defender.team===p.team||
          p.pose!=='Frustrated_Miss'))return reset();
      scale=.62+.38*smooth((low-.20)/.65);
      rising=delta>0?1:0;
      first=shoes[0].air<shoes[1].air?-1:1;
      // With nearly level shoes the trailing pad takes the first weight,
      // leaving the leading leg a beat to flex instead of locking straight.
      if(Math.abs(travel)>.6&&Math.abs(shoes[0].air-shoes[1].air)*u<.04)first=-Math.sign(travel);
      land=clamp(14*Math.sqrt(low/1.06)+rising*5,8,18);
    }
    if(beat>=Math.max(land,14)+17)return reset();
    const pose=rest(actor.b),old=origin.clone().sub(f.origin);
    const air=clamp(beat/land),settle=clamp((beat-land)/6);
    const gather=smooth(air),rise=smooth((beat-land-5)/6),step=smooth((beat-Math.max(land,14)-11)/6);
    const hip=from[Joint.Hip].at.clone().add(old).lerp(raw[Joint.Hip].at,gather);
    // Carry the fall into about six samples of yielding knee flexion.
    const height=mix(from[Joint.Hip].at.y+old.y,50,air*(.20+.80*air));
    // An early swat can arrive while the player is still ascending.
    // During recovery subtract the driver's remaining common shoe lift.
    const coast=(t:number)=>rising*.136*Math.sin(Math.PI*t)/u;
    const extra=rising?Math.max(0,Math.min(...shoes.map(({j})=>{
      const foot=raw[j+2];
      return foot.at.y+f.origin.y-tread(foot.rotation);
    }))):0;
    hip.y=mix(height+coast(air)-(.132/u)*settle*(2-settle),raw[Joint.Hip].at.y-extra+2*(1-step),rise);
    const orient=(j:number)=>from![j].rotation.clone().slerp(raw[j].rotation,gather);
    const belt=orient(Joint.Hip),chest=orient(Joint.Chest);
    chest.multiply(yawPitch(0,.10*settle*(1-rise)));
    // Shoulders recoil first. The higher sneaker pedals forward while the
    // other foot searches for the floor. Both are back under the hips at touch.
    const up=scale*smooth((beat-1)/6)*(1-smooth((beat-land*.52)/(land*.68)));
    const catchSelf=scale*smooth((beat-land+4)/6)*(1-smooth((beat-land-3)/6));
    const tilt=chest.clone();
    chest.multiply(yawPitch(0,-.38*up+.14*catchSelf,carrying*(.17*up-.10*catchSelf)));
    const marker=actors[s.actor],threat=marker?.frame;
    if(threat&&beat>land-7){
      const k=marker.b.unit;
      const near=sides.map(side=>threat.pose[legJoint(side)+1].at.clone().add(threat.origin).multiplyScalar(k)
        .sub(hip.clone().add(f.origin).multiplyScalar(u)).setY(0)).sort((a,b)=>a.lengthSq()-b.lengthSq())[0];
      const dodge=smooth((.47-near.length())/.15)*smooth((beat-land+7)/7)*(1-step);
      const hold=Math.max(dodge,lean.length()-dt*(3+10*smooth((beat-land-2)/4)));
      lean.lerp(near.normalize().multiplyScalar(hold),1-Math.exp(-dt*64));
      if(lean.lengthSq()>.00001){
        hip.addScaledVector(lean,-.119/u);
        chest.premultiply(new Quaternion().setFromAxisAngle(v(-lean.z,0,lean.x).normalize(),lean.length()*.334));
      }
    }
    const recoil=chest.clone().multiply(tilt.clone().invert());
    for(const shoe of shoes){
      const {side,j}=shoe,foot=pose[j+2],start=from[j+2];
      const touch=land+(side===first?0:1),t=clamp(beat/touch);
      const kick=scale*smooth(t/.46)*(1-smooth((t-.46)/.54));
      const heel=(side===first?.19:-.29)*kick+.18*(1-smooth((beat-touch)/5))+.19*rise;
      // For a stationary follow-through the idle tread is already known.
      // Set that landing patch before loading it, then keep it planted.
      if(released&&p.actionId===A.Idle&&beat<=land)shoe.mark.copy(raw[j+2].at).add(f.origin).setY(0);
      const mark=shoe.mark.clone().sub(f.origin);
      const axis=yawPitch(shoe.yaw),q=yawPitch(shoe.yaw,heel);
      mark.add(v(0,-ankleY,7.3).applyQuaternion(axis)).sub(v(0,-ankleY,7.3).applyQuaternion(q));
      foot.rotation.copy(start.rotation).slerp(q,smooth(t)).slerp(raw[j+2].rotation,step);
      foot.at.copy(start.at).add(old).lerp(mark,smooth(t));
      foot.at.add(v(side*.055,0,side===first?-.076:.225).applyQuaternion(axis).multiplyScalar(kick/u));
      foot.at.y=coast(t)+(side===first?0:.145)*kick/u+tread(foot.rotation)+shoe.air*(1-t)*(.8*t+1)-f.origin.y;
      // Once the body really travels across the lane, keep the leading
      // tread fixed and let the other heel come through under the pelvis.
      const moved=(old.z*p.faceX-old.x*p.faceY)*u*travel;
      const stride=Math.max(0,-side*travel)*smooth((beat-land-3)/5)*smooth((moved-.02)/.13);
      if(stride){
        const chase=v(side*11,0,side*1.3).applyQuaternion(belt);
        chase.y=foot.at.y+.111/u;
        foot.at.lerp(chase,stride);
      }
      foot.at.lerp(raw[j+2].at,step);
      foot.at.y-=extra*step;
      if(released&&step)foot.at.y=Math.max(foot.at.y,tread(foot.rotation)-f.origin.y);
      const root=v(side*actor.b.hip,0,0).applyQuaternion(belt);
      const dx=hip.x+root.x-foot.at.x,dz=hip.z+root.z-foot.at.z;
      hip.y=Math.min(hip.y,foot.at.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.05)**2-dx*dx-dz*dz)));
    }
    const gaze=orient(Joint.Head).multiply(yawPitch(.10*carrying*up,-.44*up+.28*catchSelf,-.14*carrying*up));
    torso(pose,hip,belt,chest,gaze);
    for(const {side,j} of shoes){
      const foot=pose[j+2],pole=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      const root=v(side*actor.b.hip,0,0).applyQuaternion(belt).add(hip);
      foot.at.copy(reach(pose,j,root,foot.at,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
    }
    // Unwind the two links separately. A linear wrist blend can fold the
    // elbow back across the face as the hand leaves the resting sphere.
    for(const side of sides){
      const arm=armJoint(side),palm=arm+2;
      const reaching=side===carrying;
      const peel=1-(1-clamp(beat/(reaching?13:15)))**1.5;
      const recover=smooth((beat-land+1-rising*6)/10);
      // The empty shooting hand hangs up for a beat as the other arm braces.
      const flare=scale*(reaching
        ?smooth((beat-2)/8)*(.875-.57*smooth((beat-land*.52)/14))*(1-smooth((beat-land)/9))
        :smooth((beat-1)/8.8)*(1-smooth((beat-land*.48)/(land*.77))));
      const shoulder=from[arm].at.clone().sub(from[Joint.Hip].at)
        .lerp(raw[arm].at.clone().sub(raw[Joint.Hip].at),gather).applyQuaternion(recoil).add(hip);
      const link=(k:number,goal:Vector3,fling:Vector3)=>{
        const start=from![k+1].at.clone().sub(from![k].at);
        const end=raw[k+1].at.clone().sub(raw[k].at);
        const arc=turn(start,goal.applyQuaternion(tilt),peel);
        return turn(turn(arc,fling.applyQuaternion(chest),flare),end,recover);
      };
      const swing=reaching?v(side*.52,-.33,-.80):v(side*.50,-.68,-.59);
      const open=reaching?v(side*.26,.75,.59):v(side*.50,-.07,.67);
      const elbow=link(arm,v(side*.52,-.83,-.23),swing).multiplyScalar(armLength).add(shoulder);
      let wrist=link(arm+1,v(side*.18,-.89,.42),open).multiplyScalar(foreLength).add(elbow);
      const across=v(1,0,.16*side).applyQuaternion(chest);
      // At a late swat the leather drops into the opening. Fold back on
      // the incoming side until even the fingertips are clear of the lip.
      const space=reaching?1-smooth((beat-1)/3):0;
      if(space){
        const gap=wrist.clone().add(f.origin).multiplyScalar(u).sub(ball).dot(peelAway);
        const rim=Math.abs(ball.x)-(s.courtLen/2-s.rimInset);
        const room=.20+.14*smooth(1-Math.hypot(rim,ball.z)/.41);
        wrist.addScaledVector(peelAway,space*Math.max(0,room-gap)/u);
        wrist=reach(pose,arm,shoulder,wrist,elbow.sub(shoulder),armLength,foreLength,across);
      }else chain(pose,arm,shoulder,elbow,wrist,across);
      // Roll the exposed elbow clear of the blocker's arm on impact.
      // Read the fitted bodies once. No predicted steal or takeoff cue.
      const branch=side===1?1:0;
      if(!shown&&threat){
        const world=(pt:Vector3)=>pt.clone().add(threat.origin).multiplyScalar(marker.b.unit);
        const high=world(threat.pose[Joint.Hip].at).sub(hip.clone().add(f.origin).multiplyScalar(u)).setY(0);
        const gap=high.length();
        const points=[shoulder,pose[arm+1].at,wrist].map(pt=>pt.clone().add(f.origin).multiplyScalar(u));
        points.push(points[0].clone().lerp(points[1],.5),points[1].clone().lerp(points[2],.5));
        let room=.21;
        for(const other of sides)for(let j=armJoint(other);j<armJoint(other)+3;j++){
          const a=world(threat.pose[j].at),ab=world(threat.pose[j+1].at).sub(a);
          for(const point of points){
            const ac=point.clone().sub(a);
            room=Math.min(room,ac.addScaledVector(ab,-clamp(ab.dot(ac)/ab.lengthSq())).length());
          }
        }
        deflect[branch]=smooth((.21-room)/.082);
        if(deflect[branch])drift.copy(high.normalize()).multiplyScalar(-.191*smooth((1.12-gap)/.5)/u);
      }
      let kick:Quaternion|undefined;
      const slide=deflect[branch]*smooth(beat/1.75)*(1-smooth((beat-4)/5));
      if(slide){
        const vector=pose[arm+1].at.clone().sub(shoulder).normalize();
        const lift=reaching?.5+.72*smooth(-vector.y/.54):.57;
        const swing=reaching?-.13*clamp(vector.y/.4,-1,1):0;
        const up=vector.clone().cross(v(0,1,0)).normalize();
        kick=yawPitch(swing*slide).multiply(new Quaternion().setFromAxisAngle(up,lift*slide));
        for(let i=arm;i<arm+2;i++){
          pose[i].rotation.premultiply(kick);
          if(i===arm)pose[i+1].at.sub(shoulder).applyQuaternion(kick).add(shoulder);
        }
        wrist.sub(shoulder).applyQuaternion(kick).add(shoulder);
      }
      // Choose the wrist arc in the launch frame. Comparing it to a
      // turning chest each tick can reverse that arc near half a turn.
      const start=from[Joint.Chest].rotation;
      const hand=from[palm].rotation.clone().slerp(start.clone().multiply(yawPitch(-side*1.32)),peel)
        .premultiply(chest.clone().multiply(start.clone().invert())).slerp(raw[palm].rotation,recover);
      hand.multiply(yawPitch(side*.36*flare,-.1*flare,side*(reaching?2.53:1.46)*flare));
      if(kick)hand.premultiply(kick);
      if(reaching){
        const finger=v(0,-1,0).applyQuaternion(hand),fore=wrist.clone().sub(pose[arm+1].at).normalize();
        const align=new Quaternion().setFromUnitVectors(finger,fore);
        const bend=finger.angleTo(fore);
        const unfold=Math.min(.18*beat,.66,Math.max(0,bend-.90)*.72);
        if(unfold)hand.premultiply(new Quaternion().slerp(align,unfold/bend));
      }
      {
        const lastPalm=yawPitch(-guards[branch]).multiply((shown??from)[palm].rotation);
        const arc=lastPalm.angleTo(hand);
        if(arc>dt*28)hand.slerp(lastPalm,1-dt*28/arc);
      }
      grip(pose,arm,wrist,v(0,-1).applyQuaternion(hand),v(0,0,1).applyQuaternion(hand),.16+.31*recover-.14*flare,.54+.43*flare);
    }
    // Keep the driver's cache pristine for the next input and same-tick draw.
    if(drift.lengthSq()){
      const shift=smooth(beat/3.5)*(1-smooth((beat-4)/Math.min(land-4,7)));
      if(shift)for(const joint of pose)joint.at.addScaledVector(drift,shift);
    }
    if(beat>land*.38)clearLegs(pose,f.origin,u,actors[s.actor],guards,dt);
    shown=pose;
    actor.frame={...f,pose};
  }
  return {apply,reset};
}
