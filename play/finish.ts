import {Quaternion,type Vector3} from 'three';
import {reach,type Pose} from '../../../src/render/toon/rig';
import {soleHeight} from '../../../src/render/toon/shoes';
import {Joint, ankleY, hipY, kneeY, clamp, mix, smooth, v} from '../../../src/render/toon/mesh';

// UpAndUnder is a pump, a protected step past the defender and a reverse
// at the rim. Its two clocks differ: key the fake to the thrower's hands,
// then key the crossing step to the actual takeoff.
export function reverseRead(t:number,takeoff:number,bearing:number,side:number) {
  const high=smooth((t-.14)/.24)*(1-smooth((t-.48)/.17));
  const cut=smooth((t-.5)/.37)*(1-smooth((t-.95)/.64));
  const step=smooth((t-1.17)/.36)*(1-smooth((t-takeoff+.25)/.27));
  const lift=smooth((t-takeoff+.14)/.34);
  const meet=clamp(bearing,-1.24,1.24);
  // Look into the retreat, draw the loaded shoulder back, then show the
  // rear number under the raised ball before turning toward the rim.
  const wrap=side*(.17*high+.21*cut-.29*step);
  const rim=Math.sin(bearing)*Math.cos(bearing);
  const wind=mix(wrap+meet*.28,rim*.75,lift);
  return {wind,eyes:clamp(mix(bearing*.63+wrap,rim*.83,lift),-.96,.96)};
}

export function cradleReverse(local:Vector3,at:Vector3,chest:Quaternion,hand:number,
  t:number,takeoff:number,both:boolean) {
  const point=local.clone().sub(at).applyQuaternion(chest.clone().invert());
  // The low wrap crosses the body outside the knee. Bring the guide to
  // the ball as the long step closes, before extending overhead.
  const turn=smooth((t-takeoff+.14)/.27);
  const gather=smooth((t-takeoff+.34)/.18);
  const load=1-smooth((point.y+11)/12);
  const fold=both?1-smooth((point.y-1)/12):gather;
  point.x=mix(point.x,clamp(point.x,-5.4,5.4),fold*(1-turn));
  point.y=mix(point.y,Math.max(point.y,-17.3),load*(1-turn));
  // Let the held fake read over the face, and travel round the outside
  // of the temple on pickup. Both hands return above the crown.
  const fake=1-smooth((t-takeoff+.55)/.3);
  const head=smooth((point.y-5)/9);
  point.z+=Math.max(0,17.7-point.z)*fake*head;
  const grip=v(both?0:hand*8.5,5.3,0);
  const reach=point.clone().sub(grip);
  const held=reach.clampLength(0,both?26.8:30.4).add(grip);
  const overhead=smooth((t-takeoff-.12)/.12)*(1-smooth((point.z-4)/11));
  point.x=mix(point.x,clamp(point.x,-4.8,4.8),overhead);
  point.z=mix(point.z,Math.max(-12.5,point.z),overhead);
  const horizontal=Math.hypot(point.x,point.z);
  const span=mix(35.2,33.6,overhead);
  const top=5.3+Math.sqrt(Math.max(0,span**2-Math.min(31,horizontal)**2));
  point.y=Math.min(point.y,top);
  local.copy(held.lerp(point,turn)).applyQuaternion(chest).add(at);
}

// The painted visor and curls fill the space above the brow. Lift in
// front of the temple, spread both elbows, then press toward the rim.
export function crownClearance(pose:Pose,local:Vector3,radius:number,t:number,takeoff:number){
  const chest=pose[Joint.Chest].rotation;
  const over=smooth((t-takeoff+.065)/.168);
  const crown=pose[Joint.Head].at;
  const upper=local.clone().sub(pose[Joint.Chest].at).applyQuaternion(chest.clone().invert());
  const above=over*smooth((upper.y-10)/8)*(1-smooth((upper.z-12)/8));
  upper.x=mix(upper.x,clamp(.26*upper.x,-2.7,2.7),above);
  upper.z=mix(upper.z,Math.max(15.3,upper.z),above);
  upper.y=mix(upper.y,Math.min(34.4,upper.y),above);
  local.copy(upper.applyQuaternion(chest)).add(pose[Joint.Chest].at);
  const away=local.clone().sub(crown);
  if(away.lengthSq()<(radius+10.65)**2)
    local.copy(crown).add(away.setLength(radius+10.65));
}

// The tucked leg trails through takeoff, passes the other foot, and
// opens under the rim. Rotate the entire chain together about the hip
// so the ankle, knee plane and both segment lengths stay fitted.
export function reverseRecoil(){
  // Back out of the fake over one foot. If both treads remain planted
  // ahead of the hips, release the longer leg before its knee goes taut.
  // This action can report zero velocity, so measure travel from the root.
  const before=v(),from=v(),to=v(),step=v(),ahead=v(),outside=v();
  let last=-Infinity,start=-Infinity,lead=0,extended=false;
  // Once the opposite tread carries weight, let the stretched heel
  // unload about the ball of the shoe, retaining the same toe heading.
  function releaseHeel(pose:Pose,remaining:number){
    const gate=smooth((remaining-.064)/.055)*(1-smooth((remaining-.36)/.07));
    if(gate<=0)return;
    const j=lead>0?Joint.RThigh:Joint.LThigh;
    const foot=pose[j+2],knee=pose[j+1],hip=pose[j];
    const flex=step.subVectors(knee.at,hip.at).angleTo(ahead.subVectors(foot.at,knee.at));
    const roll=.137*gate*(1-smooth((flex-.14)/.35));
    if(roll<.0001)return;
    ahead.set(0,0,1).applyQuaternion(foot.rotation);
    const pitch=-Math.asin(clamp(ahead.y,-1,1));
    if(foot.at.y-soleHeight(pitch)>.4)return;
    ahead.setY(0).normalize();
    outside.set(1,0,0);
    foot.rotation.multiply(swing.setFromAxisAngle(outside,roll));
    outside.applyQuaternion(foot.rotation);
    step.copy(foot.at).addScaledVector(ahead,4.3*Math.sin(roll)+7.7*(1-Math.cos(roll)));
    step.y=soleHeight(pitch+roll);
    foot.at.copy(reach(pose,j,hip.at,step,ahead,hipY-kneeY,kneeY-ankleY,outside));
  }
  function retreat(pose:Pose,origin:Vector3,remaining:number,clock:number,init:boolean){
    const dt=clock-last;
    if(init||dt<=0||dt>.1){lead=0;start=-Infinity;}
    const hips=pose[Joint.Hip],left=pose[Joint.LFoot],right=pose[Joint.RFoot];
    ahead.set(0,0,1).applyQuaternion(hips.rotation).setY(0).normalize();
    outside.set(ahead.z,0,-ahead.x);
    if(!lead&&dt>0&&dt<.1&&remaining>.49&&remaining<.57){
      const l=step.subVectors(left.at,hips.at).dot(ahead);
      const r=step.subVectors(right.at,hips.at).dot(ahead);
      step.subVectors(origin,before).setY(0).multiplyScalar(1/dt);
      extended=Math.max(l,r)>16&&Math.min(l,r)<3&&Math.abs(l-r)>11;
      const closed=Math.min(l,r)>5&&Math.max(l,r)>10&&Math.abs(l-r)<7;
      if((closed||extended)&&step.dot(ahead)<-35){
        lead=l>r?1:-1;
        start=clock;
        from.copy(lead>0?left.at:right.at).add(origin);
        to.copy(hips.at).add(origin).addScaledVector(step,extended?.069:.104).addScaledVector(outside,(extended?12.9:3.7)*lead);
      }
    }
    last=clock;
    before.copy(origin);
    if(!lead)return;
    const j=lead>0?Joint.LThigh:Joint.RThigh,foot=pose[j+2];
    const u=clamp((clock-start)/.126);
    const mixIn=extended?smooth((remaining-.408)/.048):smooth((remaining-.294)/.035);
    if(mixIn<=0){
      if(extended)releaseHeel(pose,remaining);
      else lead=0;
      return;
    }
    ahead.set(0,0,1).applyQuaternion(foot.rotation);
    const floor=soleHeight(-Math.asin(clamp(ahead.y,-1,1)));
    ahead.setY(0).normalize();
    outside.set(1,0,0).applyQuaternion(foot.rotation);
    step.lerpVectors(from,to,smooth(u)).sub(origin);
    step.y=floor+3.24*Math.sin(Math.PI*u);
    step.lerp(foot.at,1-mixIn);
    foot.at.copy(reach(pose,j,pose[j].at,step,ahead,hipY-kneeY,kneeY-ankleY,outside));
    // As pressure exchanges, release the other heel before it reaches
    // the straight-leg stop. The passing foot carries the next stride.
    const other=lead>0?Joint.RThigh:Joint.LThigh,back=pose[other+2];
    ahead.set(0,0,1).applyQuaternion(back.rotation);
    const lift=back.at.y-soleHeight(-Math.asin(clamp(ahead.y,-1,1)));
    ahead.setY(0).normalize();
    if(extended||u<1||lift>.5||step.subVectors(back.at,hips.at).dot(ahead)<17)return;
    outside.set(1,0,0).applyQuaternion(back.rotation);
    step.copy(back.at).addScaledVector(ahead,-2.1);
    step.y+=1.45;
    back.at.copy(reach(pose,other,pose[other].at,step,ahead,hipY-kneeY,kneeY-ankleY,outside));
  }
  const swing=new Quaternion(),axis=v(),plane=v(),shin=v();
  const legs=[{joint:Joint.RThigh,side:-1,angle:0,flex:0},{joint:Joint.LThigh,side:1,angle:0,flex:0}];
  let release=-Infinity;
  return (pose:Pose,air:number,t:number,takeoff:number,apex:number,duration:number,
    side:number,live:boolean,clock:number,init:boolean,origin?:Vector3)=>{
    if(live&&origin&&air<.025&&takeoff-t>.045)retreat(pose,origin,takeoff-t,clock,init);
    if(init||air<.025)release=-Infinity;
    if(!live&&clock-release>.4)return;
    if(live)release=clock;
    const ascent=clamp((t-takeoff)/Math.max(apex-takeoff,.18));
    const down=smooth((t-apex)/Math.max(duration-apex,.18));
    const weight=smooth((air-.06)/.48)*(1-smooth((clock-release)/.39));
    axis.set(1,0,0).applyQuaternion(pose[Joint.Hip].rotation).setY(0).normalize();
    for(const leg of legs){
      if(live){
        const lead=side*leg.side>0;
        const cross=smooth((ascent-.28)/.71);
        leg.angle=lead?mix(.53,-.24,cross)-.14*down:mix(.08,.26,cross)-.19*down;
        // The trailing heel draws up, passes the other shoe and unwinds
        // during descent. Grounded poses retain their original bend.
        leg.flex=lead?mix(.10,-.055,cross)+.14*down:mix(-.079,.105,cross)-.17*down;
      }
      if(weight<=0)continue;
      const j=leg.joint,pivot=pose[j].at,angle=leg.angle*weight;
      swing.setFromAxisAngle(axis,angle);
      pose[j].rotation.premultiply(swing);
      for(let k=j+1;k<=j+2;k++){
        pose[k].at.sub(pivot).applyQuaternion(swing).add(pivot);
        if(k===j+2)swing.setFromAxisAngle(axis,.63*angle);
        pose[k].rotation.premultiply(swing);
      }
      const knee=pose[j+1],foot=pose[j+2];
      shin.subVectors(foot.at,knee.at);
      plane.subVectors(knee.at,pivot).cross(shin);
      if(plane.lengthSq()<1e-6)continue;
      swing.setFromAxisAngle(plane.normalize(),leg.flex*weight);
      knee.rotation.premultiply(swing);
      foot.at.copy(shin.applyQuaternion(swing)).add(knee.at);
      foot.rotation.premultiply(swing);
    }
  };
}

// Keep the last extension for the first falling instant. Elbows soften
// before the wrist and fingers settle into the next grounded swing.
export function peelReverse(age:number,side:number,chest:Quaternion,shoulder:Vector3,
  start:Vector3,goal:Vector3,fingers:Vector3,normal:Vector3,pole:Vector3){
  const t=Math.max(0,age-(Math.abs(start.x)>3.5?.012:.026));
  const letGo=smooth(t/.158),relax=smooth((t-.14)/.25);
  const arc=smooth(t/.415),weight=1-smooth((t-.336)/.135);
  const spread=smooth((age-.008)/.078)*(1-smooth((age-.115)/.13));
  const x=mix(start.x,side*6.45,smooth((t-.016)/.3))+side*1.95*spread;
  const a=mix(Math.atan2(start.y,start.z),-1.29,arc);
  const span=mix(mix(start.length(),23.6,smooth(t/.23)),26.4,smooth((t-.2)/.22));
  const length=Math.sqrt(Math.max(0,span*span-x*x));
  goal.lerp(v(x,length*Math.sin(a),length*Math.cos(a)).applyQuaternion(chest).add(shoulder),weight);
  fingers.lerp(v(side*(.2-.37*relax),.79-1.62*letGo,.5+.46*letGo-.72*relax).normalize().applyQuaternion(chest),weight);
  normal.lerp(v(-side,.27-.82*letGo,.31).normalize().applyQuaternion(chest),weight);
  pole.lerp(v(side*(1.04-.5*relax),-.51-.45*relax,.75-1.13*relax).applyQuaternion(chest),weight);
}

// A made reverse can hand off to a fresh airborne landing track. Continue
// the descending root across that change without changing the knees or
// sliding either support foot. The free ball stays on the game clock.
export function reverseFinish(){
  let previous=0,velocity=0,ratio=1,releasing=false;
  return (live:boolean,t:number,height:number,apex:number,duration:number,dt:number,init:boolean)=>{
    if(init){ratio=1;releasing=false;velocity=0;}
    let rendered=height;
    if(live){
      // Let the body carry the last part of the reach, from the apex to
      // the cylinder. Leave room for the hands on a descending two-hander.
      const sink=clamp((t-apex)/Math.max(.1,duration-apex-1/60));
      rendered+=Math.min(.33,height*.48)*sink*sink;
      releasing=sink>.6;
      ratio=1;
    }else{
      if(releasing&&height>previous+.16){
        ratio=clamp((previous+dt*clamp(velocity,-3,-1))/height,.4,1);
      }
      releasing=false;
      if(height<.002)ratio=1;
      rendered=height*ratio;
    }
    velocity=dt>0?(rendered-previous)/dt:0;
    previous=rendered;
    return rendered-height;
  };
}
