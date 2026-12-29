import {catchDepth,closePads,guideRoll} from './receiveFit'
import {fingerPads,grip as shapeHand} from '../../toon/grip';
import {soleHeight} from '../../toon/shoes';
import {splitLift} from './stepSupport';
import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as Flags,type MatchState,type PlayerState} from '../../../sim/types';
import {ankleY,armJoint,armLength,clamp,fingerPath,foreLength,legJoint,mix,smooth,v} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';
import type {Side} from '../../toon/roster';
import {continuesLoad,expiredLoad,type LoadEdge,readSplitStroke,useCourtSample,type Stroke} from './splitStroke';
import {scoringStyle,ScoreStyle} from './scoringStyle';

type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean}
type Grip={offsets:Vector3[];rotations:Quaternion[]}
type Approach={
  pelvis:Vector3;drive?:Vector3
  feet:Vector3[];velocity?:Vector3;support:Quaternion;bend:Vector3;yaw:Quaternion
  arms:{reach:Vector3;q:Quaternion}[]
}
type Seat=Grip & { approachPose?:Approach;side:Side;hand:Quaternion;foot:Vector3;Fwd:Vector3;R:Vector3;trailing:boolean}
type Entry=Seat & {
  late?:boolean; returnTravel?:number; movingEntry?:boolean
  floorEntry?:boolean
  returnEntry?:boolean; seatedEntry?:boolean
  releaseAxis?:Vector3; rollStart?:number
  unloadAt?:number
  loadEdge?:LoadEdge
  guide?:{reach:Vector3;velocity:Vector3;pole:Vector3;live:number}
  guideTurn?:boolean
  openOnRise?:boolean
  descent?:number
  closedCatch?:boolean
  swingSpan?:number
  approach?:number; lane?:Vector3; brace?:Vector3; braceYaw?:Quaternion; plant?:Vector3; plantedAt?:number;
  anchor?:Vector3; yaw:Quaternion; trail:Vector3; tilt:Vector3; poles:Vector3[]
  start:number; origin:Vector3; tangent:Vector3; catchPoint:Vector3; end:Quaternion
  clockAge:number; clockStage:number; clockPhase:number; started:boolean; received?:number; lengths?:[number,number]
  supportYaw?:Quaternion;leading?:Quaternion;bend?:Vector3;turn?:number;compact?:number;liftOffset?:Vector3;liftStart?:number;launch?:Vector3;shield?:Quaternion
  reloadFoot?:Vector3
  socket?:Vector3;handoff?:Vector3;exitTime:number;stride?:number;shotSerial?:number;shotAge?:number
  departure?:{c:Vector3;speed:Vector3};left?:Grip & {q:Quaternion}
  seat?:{delta:Vector3;velocity:Vector3;phase:number;age:number}
}
const opposite=(side:Side):Side=>side===1?-1:1

export function createSplitEntry(unit:number){
  let active:Entry|undefined,seated:Seat|undefined
  let ordinary=0,prepared:Seat|undefined
  let courtReturn:Vector3|undefined
  let prior:Vector3|undefined,velocity:Vector3|undefined,serial=-1
  let possession:MatchState["possessionId"]
  function reset(){courtReturn=undefined;ordinary=0;prepared=undefined;active=undefined;seated=undefined;prior=undefined;velocity=undefined}

  // A Quick edge can arrive on either half of the ordinary stroke, or
  // directly on Load. Only the immediately preceding physical phase can
  // authorize a new start. The return pose is not a prior hand contact.
  function entrySeat(p:PlayerState,obs:Stroke){
    if(!obs.splitStarted||!prior||!velocity||!Number.isInteger(p.actionSerial)||
       p.actionSerial!==serial+1)return
    // A seated descent can enter the first free sample directly from
    // ordinary catch. Only the actual descending seat authorizes it.
    const incoming=ordinary===3&&obs.stage===1&&velocity.y<0&&obs.vz<0?seated:
      ordinary===1&&velocity.y<0&&(obs.stage===1||obs.stage===2)?seated:
      ordinary===2&&velocity.y>0&&(obs.stage===2&&obs.vz>0||obs.stage===4&&obs.received)?prepared:
      ordinary===3&&obs.stage===4&&obs.hand===obs.source?prepared:undefined
    if(incoming&&incoming.side===p.actionSide&&obs.source===-incoming.side)return incoming
  }
  // A forward stroke supplies its own support. The older lateral
  // pickup must not pin a second ankle before this solve.
  sample.advancing=(s:MatchState,p:PlayerState,f:Frame,eligible:boolean,dt:number)=>{
    if(!eligible||possession==null||possession!==s.possessionId||s.owner!==p.index||s.phase!==P.Carry||s.stop||s.paused||
      s.blocked||s.freeze||p.stun||p.down||!f.contact||f.guided||!(dt>0&&dt<.05))return false
    if(active)return !!active.lane
    const obs=readSplitStroke((p as PlayerState & {stroke?:Stroke}).stroke,p.index)
    const cross=scoringStyle(p)===ScoreStyle.BetweenRetreat&&(
      p.actionId===A.Crossover_L&&p.pose==='OB_Between_L'||p.actionId===A.Crossover_R&&p.pose==='OB_Between_R')
    if(!cross||!obs)return false
    const start=entrySeat(p,obs)
    return !!start&&forwardLane(p,obs,start.foot)
  }
  function forwardLane(p:PlayerState,obs:Stroke,foot:Vector3){
    const F=v(p.faceX,0,p.faceY),R=v(F.z,0,-F.x)
    const vel=v(obs.velocity.x,0,obs.velocity.y)
    // A leading tread can still be overtaken on the way to the load.
    // Use the observed travel here: the Quick edge neutralizes the stick.
    const reach=(armLength+foreLength)*unit
    const lead=foot.clone().sub(v(p.x,0,p.y)).dot(F)
    return vel.dot(F)>Math.abs(vel.dot(R))&&lead<vel.dot(F)*Math.sqrt(reach/9.81)
  }
  return sample
  function sample(s:MatchState,p:PlayerState,f:Frame,dt:number,radius:number,eligible:boolean,hand:Side){
    const raw=(p as PlayerState & {stroke?:Stroke}).stroke
    const obs=readSplitStroke(raw,p.index)
    if(!eligible||s.owner!==p.index||s.phase!==P.Carry||s.stop||s.paused||
      s.blocked||s.freeze||p.stun||p.down||!f.contact||f.guided||!(dt>0&&dt<.05))return reset()
    const current=s.possessionId
    if(current==null||!Number.isFinite(current)){possession=undefined;return reset()}
    if(possession!==current){reset();possession=current}
    const id=p.actionId,style=scoringStyle(p)
    const shot=id===A.StepBack&&style===ScoreStyle.BetweenRetreat&&p.actionSpan>1
    // Once the observer has explicitly settled, the same held shot owns
    // the short return to authored support. Never reuse an old observer.
    if(shot&&(!Number.isInteger(p.actionSerial)||!Number.isFinite(p.actionAge)))return reset()
    if(active?.shotSerial!=null&&(!shot||active.shotSerial!==p.actionSerial||
       !(p.actionAge>=(active.shotAge??0))))return reset()
    if(!obs){
      if(raw!==undefined||!active?.handoff||!shot)return reset()
      active.shotAge=p.actionAge
      return joinStroke(s,p,f,dt,radius,active)
    }
    const cross=style===ScoreStyle.BetweenRetreat&&(
      id===A.Crossover_L&&p.pose==='OB_Between_L'||id===A.Crossover_R&&p.pose==='OB_Between_R')
    const at=(i:number)=>f.pose[i].at.clone().add(f.origin).multiplyScalar(unit)
    if(!obs.splitActive&&!active){
      // Read only. No references to live pose objects are retained.
      if(id!==A.Dribble||p.crossAge||obs.source!==-hand||obs.stage===0||
        (obs.hand!==0&&obs.hand!==obs.source))return reset()
      if(serial!==p.actionSerial||seated&&seated.side!==hand||prepared&&prepared.side!==hand)reset()
      serial=p.actionSerial
      // On the ordinary rise the court still owns the displayed ball.
      // The driver's reaching hand can be well ahead of the true return.
      const rising=obs.stage===2&&obs.hand===0
      const ball=rising?v(obs.position.x,obs.z,obs.position.y):f.ball.clone().multiplyScalar(unit)
      velocity=rising?v(obs.velocity.x,obs.vz,obs.velocity.y):prior&&ball.clone().sub(prior).divideScalar(dt)
      prior=ball
      // Just before an ordinary rebound the court ball is already free.
      // Retain that displayed sample separately from the reaching frame.
      courtReturn=obs.stage===1&&obs.hand===0?v(s.ballX,s.ballZ,s.ballY):undefined
      const preceding=prepared??seated
      ordinary=obs.stage
      prepared=undefined
      if(ordinary===2)seated=undefined
      const wrist=armJoint(hand)+2
      const near=at(wrist).distanceTo(ball)<=1.5*radius
      const touch=ordinary===3&&obs.hand===obs.source&&!!(p.actionFlags&Flags.ContactActive)&&near
      if(!seated&&ordinary!==2&&!touch)return
      // Keep both feet and both reaching arms, including across the apex.
      const sides=[hand,opposite(hand)]
      const feet=sides.map(h=>at(legJoint(h)+2))
      const priorFeet=preceding?.approachPose?.feet
      const swing=legJoint(opposite(hand))
      const axis=feet[1].clone().sub(at(swing)).normalize()
      const bend=at(swing+1).sub(at(swing))
      bend.addScaledVector(axis,-axis.dot(bend)).normalize()
      const pelvis=at(0),last=preceding?.approachPose
      const approachPose={feet,bend,pelvis,drive:last?pelvis.clone().sub(last.pelvis).divideScalar(dt):undefined,
        velocity:priorFeet&&feet[1].clone().sub(priorFeet[1]).divideScalar(dt),
        support:f.pose[legJoint(hand)+2].rotation.clone(),yaw:f.pose[swing+2].rotation.clone(),
        arms:sides.map(h=>{const k=armJoint(h);return {reach:at(k+2).sub(at(k)),q:f.pose[k+2].rotation.clone()}})}
      if(seated){
        if(seated.trailing)seated.foot=feet[0]
        seated.approachPose=approachPose
      }
      if(!touch&&ordinary!==2)return
      const foot=at(legJoint(hand)+2),Fwd=v(p.faceX,0,p.faceY).normalize()
      const R=v(hand*Fwd.z,0,-hand*Fwd.x)
      const trailing=foot.clone().sub(at(legJoint(opposite(hand))+2)).dot(Fwd)<=0
      const ids=[wrist,...Array.from({length:19},(_,i)=>(hand===1?38:19)+i)]
      const q=f.pose[wrist].rotation.clone(),inv=q.clone().invert()
      const grip={approachPose,side:hand,hand:q,foot,Fwd,R,trailing,
        offsets:ids.map(i=>at(i).sub(ball).applyQuaternion(inv).divideScalar(unit)),
        rotations:ids.map(i=>inv.clone().multiply(f.pose[i].rotation))}
      prepared=grip
      if(touch&&velocity&&velocity.y<0&&!seated)seated=grip
      return
    }
    if(!active){
      if(!cross||!prior||!velocity)return reset()
      seated=entrySeat(p,obs)
      if(!seated)return reset()
      const floorEntry=ordinary===1&&obs.stage===2
      if(floorEntry){
        if(!courtReturn||!Number.isFinite(courtReturn.lengthSq()))return reset()
        prior=courtReturn
        velocity=v(obs.velocity.x,obs.vz,obs.velocity.y)
      }
      const side=seated.side,leg=legJoint(side),other=legJoint(opposite(side))
      const L=(armLength+foreLength)*unit
      const Fwd=seated.trailing?v(p.faceX,0,p.faceY).normalize():seated.Fwd
      const R=v(side*Fwd.z,0,-side*Fwd.x)
      const incoming=v(obs.velocity.x,0,obs.velocity.y)
      const forward=forwardLane(p,obs,seated.foot)
      const lane=forward?prior.clone().sub(v(obs.position.x,0,obs.position.y)).addScaledVector(incoming,dt).setY(0):undefined
      const foot=seated.trailing?v(p.x,0,p.y).addScaledVector(Fwd,.47*L).addScaledVector(R,.58*L):seated.foot
      const tilt=Fwd.clone().multiplyScalar(-side).addScaledVector(R,side*.13).setY(-side*.11).normalize()
      const turn=Fwd.clone().multiplyScalar(.03*side).addScaledVector(R,.29*side).setY(side).normalize()
      const yaw=f.pose[leg+2].rotation.clone()
      if(seated.trailing){
        const forward=v(0,0,1).applyQuaternion(yaw)
        const ground=unit*soleHeight(Math.asin(Math.max(-1,Math.min(1,-forward.y))))
        // Finish the last few millimetres of settling without dragging a swing foot.
        const gap=seated.foot.y-ground
        seated.foot.y-=gap*(1-smooth(Math.abs(gap)/(.12*ground)))
      }
      active={...seated,lane,Fwd,R,foot,tilt,trail:at(other+2),anchor:seated.trailing?seated.foot:undefined,
        yaw,poles:[leg,other].map(k=>at(k+1).sub(at(k)).normalize()),
        start:s.live-dt,origin:prior,tangent:velocity.setY(0),catchPoint:prior,
        end:new Quaternion().setFromAxisAngle(turn,1.18).multiply(seated.hand),
        clockAge:0,clockStage:0,clockPhase:0,started:true,exitTime:0}
      active.floorEntry=floorEntry
      active.returnEntry=ordinary===2&&obs.stage===2
      active.seatedEntry=ordinary===3&&obs.stage===4&&!obs.received
      active.late=floorEntry||(ordinary>=2&&obs.stage!==1)
      active.movingEntry=active.late||obs.stage===2||
        forward&&seated.foot.clone().sub(v(p.x,0,p.y)).dot(Fwd)>=0
      prior=velocity=seated=prepared=courtReturn=undefined
      ordinary=0
    }
    const a=active
    if(shot){
      a.shotSerial=p.actionSerial
      a.shotAge=p.actionAge
    }
    if(!obs.splitActive){
      if(!shot||obs.stage!==0)return reset()
      if(obs.settled&&a.socket){a.handoff=a.socket;a.socket=undefined;a.exitTime=s.live-dt}
      if(!a.handoff)return reset()
    }else{
      // A start pulse can be held across display samples. Reject a second
      // edge, and compare observer clocks only within the same stage.
      const advanced=obs.stage>a.clockStage
      if(a.handoff||obs.source!==-a.side||obs.splitStarted&&!a.started||
         obs.stage<a.clockStage||!advanced&&(obs.age<a.clockAge||obs.phase<a.clockPhase)||
         obs.stage===8&&a.received==null||!(cross||shot||id===A.Dribble))return reset()
      if(id===A.Dribble&&p.actionSerial!==a.stride){
        // Before the throw require a live successor or a physical transition.
        // Once thrown, the Dribble loop can wrap either side of the floor.
        // A Dribble animation may turn over inside the same physical
        // source-hand Load. Its observer still needs to be moving forward.
        const expiry=(p.actionFlags&Flags.ContactActive)&&
          expiredLoad(a.loadEdge,obs,p.actionSerial,p.actionSide,p.crossAge,s.live,dt)
        // A serial change within Load needs adjacent evidence of the
        // source catch even if the crossover timer is still running.
        const edge=a.loadEdge
        const liveLoad=p.crossAge>0&&edge&&obs.hand===p.actionSide&&
          Math.abs(s.live-edge.live-dt)<1e-6&&Math.abs(obs.age-edge.age-dt)<1e-6
        const next=a.stride!=null&&p.actionSerial===a.stride+1&&(liveLoad||expiry)&&
          a.seat&&continuesLoad(obs,a.clockStage,a.clockAge,a.clockPhase)
        if(obs.stage<5&&!advanced&&!(a.stride==null&&p.crossAge>0)&&!next)return reset()
        if(next&&expiry&&a.lane&&a.guide)a.guideTurn=true
        if(next)a.movingEntry=true
        a.stride=p.actionSerial
      }
      a.loadEdge=id===A.Dribble&&p.crossAge>0&&obs.stage===4&&obs.received&&
        obs.hand===p.actionSide&&(p.actionFlags&Flags.ContactActive)?
        {owner:p.index,source:obs.source,serial:p.actionSerial,live:s.live,age:obs.age,phase:obs.phase}:undefined
      a.started=obs.splitStarted
      a.clockPhase=obs.phase
    }
    joinStroke(s,p,f,dt,radius,a,obs)
  }
  function meet(q:Quaternion,a:Entry,w:number){
    const n=v(0,0,1).applyQuaternion(q)
    const push=a.Fwd.clone().addScaledVector(a.R,-1.3).setY(-.96).normalize()
    q.premultiply(new Quaternion().slerp(new Quaternion().setFromUnitVectors(n,push),w))
  }
  function joinStroke(s:MatchState,p:PlayerState,f:Frame,dt:number,radius:number,a:Entry,obs?:Stroke){
    const j=f.pose,L=(armLength+foreLength)*unit,F=a.Fwd,R=a.R
    const at=(i:number)=>j[i].at.clone().add(f.origin).multiplyScalar(unit)
    const loc=(x:Vector3)=>x.clone().divideScalar(unit).sub(f.origin)
    const pos=(o:Vector3,x:number,z:number,y:number)=>o.clone().addScaledVector(F,L*x).addScaledVector(R,L*z).setY(L*y)
    const native=obs?.splitActive===true,stage=obs?.stage??0
    const age=obs?.age??0,phase=obs?.phase??0
    const center=obs?v(obs.position.x,obs.z,obs.position.y):v()
    // Web may interpolate the court ball while sampling a completed observer.
    // In free flight the current court sample owns position whenever the two
    // clocks differ or the free stage changes. Never project a wrist forward.
    if(native){
      if(useCourtSample(stage,age,a.clockStage,a.clockAge,dt)&&
         s.owner===p.index&&
         [s.ballX,s.ballZ,s.ballY].every(Number.isFinite)){
        center.set(s.ballX,s.ballZ,s.ballY)
      }
      a.clockStage=stage
      a.clockAge=age
    }
    const speed=obs?v(obs.velocity.x,obs.vz,obs.velocity.y):v()
    const H=1.20*L,air=.42*Math.sqrt((H-radius)/9.81),push=1.5*air
    if(native&&stage===7)a.received=s.live-age
    const t=!native||stage===8?push+2*air+s.live-(a.received??s.live):stage<4?-air:
      stage===4?push*phase:stage<7?push+air*(stage-5+phase):push+2*air+age
    // A late grant starts from the live approach, not from the full
    // extension of a stroke that had already begun on descent.
    const progress=a.late?clamp((s.live-a.start)/air):stage===1?.32*clamp(phase):stage===2?.32+.68*clamp((center.y-radius)/(.88*L)):1
    const opening=smooth(progress)
    const send=pos(a.catchPoint,.065,-.80,1.20),floor=pos(send,.035,-1.25,radius/L)
    const out=floor.clone().sub(send).divideScalar(air);out.y+=4.905*air
    const bounce=out.clone().setY(.77*(9.81*air-out.y))
    const incoming=bounce.clone();incoming.y-=9.81*air
    const receipt=floor.clone().addScaledVector(bounce,air);receipt.y-=4.905*air*air
    // Let the receiving leg take the load before returning to the live shot.
    const since=t-push-2*air
    const shot=p.actionId===A.StepBack?smooth(Math.min(p.actionAge,since)/(2*air)):0
    // The torso can finish before the receiving foot has swung under the hip.
    // Keep the leg solve independent until that foot meets the live trajectory.
    if(a.received!=null&&a.compact==null)
      a.compact=p.actionId===A.StepBack?smooth((p.actionAge-since)/(.5*air)):0
    const compact=a.compact??0
    const stepTime=mix(push,.73*air,compact)
    const recoveryPhase=clamp((since-stepTime)/(2*air))
    const recovered=shot>=1&&recoveryPhase>=1
    if(!native&&recovered){active=undefined;return}
    const weight=1-shot,u=clamp(t/push),release=t-push,d=release-2*air
    const nearLeg=legJoint(a.side),B=legJoint(opposite(a.side)),arm=armJoint(a.side),other=armJoint(opposite(a.side))
    const nativeWrist=at(other+2),nativeQ=j[other+2].rotation.clone(),nativeBall=f.ball.clone().multiplyScalar(unit)
    const root=at(0),height=1.19-.06*smooth(u)+.09*smooth(release/air)-.035*smooth(release/air-1)+.12*smooth(d/air)
    const hopLift=p.actionId===A.StepBack?splitLift(p):0
    // When the bounce precedes the retreat the upper body is still
    // travelling forward. Brake that lean into the return instead of
    // pitching the shoulder into the ascending ball.
    const brake=a.late&&a.openOnRise===false?smooth(release/air-1)*(1-smooth((since-.40*air)/(2*air))):0
    const hip=pos(v(p.x,0,p.y),-.06-.09*smooth(u),.01,height)
    if(a.lane)hip.addScaledVector(F,.19*L*opening)
    if(hopLift)hip.y+=hopLift
    if(native||a.received!=null){const load=smooth(release/air)*(1-smooth((shot-.5)*2));hip.addScaledVector(F,.65*radius*load);hip.y-=.65*radius*load}

    // Follow the rising ball into the load. Only contact can finish it.
    if(native&&stage<4)a.approach=.55*smooth((opening-.28)/.72)
    const heldAge=a.seat?Math.max(0,age-a.seat.age):0
    const load=native&&stage<=4?mix(a.approach??0,1,smooth(heldAge/(.75*air))):1
    hip.y+=.102*L*opening*(1-load)
    // An early retreat can leave the floor before the transfer completes.
    // Once airborne there is no remaining foot plant to wait for.
    if(hopLift>0&&a.received!=null&&a.liftStart==null)a.liftStart=d-dt
    const airborne=a.liftStart==null?0:smooth((d-a.liftStart)/(push+air))
    const early=a.returnEntry&&a.lane?a.approachPose:undefined
    // Keep incoming momentum as the planted leg accepts the drive.
    // Rise with the returning ball before the shot support takes over.
    if(early){
      const elapsed=s.live-a.start, sink=clamp(elapsed/(push+.85*air))
      const from=early.pelvis.clone()
      if(early.drive)from.addScaledVector(early.drive,elapsed/(1+.48*elapsed/air))
      hip.y+=L*(.12+.09*smooth(release/air))*(1-smooth(shot))
      // Keep the centre of mass inside the trailing leg's reach.
      hip.addScaledVector(F,-.15*L*smooth(2*release/air-1)*(1-smooth(shot)))
      hip.lerp(from,1-smooth(sink))
    }
    const shift=hip.sub(root).multiplyScalar((early?1:opening)*weight)
    const tilt=new Quaternion().setFromAxisAngle(a.tilt,(load===1?.30:mix(.03,.30,load))*opening*(1-smooth(u*u))*weight)
    tilt.premultiply(new Quaternion().setFromAxisAngle(a.tilt,-.34*smooth(release/air)*weight))
    if(brake>0){
      const recoil=R.clone().negate().addScaledVector(F,-.8).normalize()
      tilt.premultiply(new Quaternion().setFromAxisAngle(recoil,a.side*(early?.29:.36)*brake))
    }
    const move=(i:number)=>{
      const pt=at(i).sub(root).applyQuaternion(tilt).add(root).add(shift)
      j[i].at.copy(loc(pt));j[i].rotation.premultiply(tilt)
    }
    const solve=(k:number,target:Vector3,pole:Vector3)=>{
      const start=at(k),h=at(k+1).sub(start),l=at(k+2).sub(at(k+1))
      if((native||a.received!=null)&&k===B){
        if(!a.lengths)a.lengths=[h.length(),l.length()]
        h.setLength(a.lengths[0]);l.setLength(a.lengths[1])
      }
      const axis=target.clone().sub(start),n=Math.min(axis.length(),h.length()+l.length()-.004)
      axis.normalize()
      const end=start.clone().addScaledVector(axis,n)
      const m=(h.lengthSq()+n*n-l.lengthSq())/(2*n)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      const mid=start.clone().addScaledVector(axis,m).addScaledVector(pole,Math.sqrt(Math.max(0,h.lengthSq()-m*m)))
      j[k].rotation.premultiply(new Quaternion().setFromUnitVectors(h.normalize(),mid.clone().sub(start).normalize()))
      j[k+1].rotation.premultiply(new Quaternion().setFromUnitVectors(l.normalize(),end.clone().sub(mid).normalize()))
      j[k].at.copy(loc(start));j[k+1].at.copy(loc(mid));j[k+2].at.copy(loc(end))
      return end
    }
    const ankle=ankleY*unit/L
    const step=(start:Vector3,end:Vector3,x:number)=>start.clone().lerp(end,smooth(x)).addScaledVector(v(0,1,0),.125*L*Math.sin(Math.PI*clamp(x))**2)
    // Unload the sole before horizontal travel and slow the return before loading it.
    const stride=(x:number)=>smooth(x-.61*x*(1-x)*(1-2*x))
    // A foot already carrying the runner has less available travel
    // than a foot about to land. Complete the returning swing sooner.
    const groundedLead=a.approachPose?1-smooth((a.approachPose.feet[1].y-ankle*L)/(.09*L)):0
    const returnTime=(1.22-.23*groundedLead)*Math.sqrt(L/9.81)
    // Forecast the landing only while the returning foot is in swing.
    // A planted shoe has a world-space target independent of pelvis travel.
    if(a.late&&a.lane&&a.approachPose&&!a.plant){
      const walk=a.approachPose
      a.plant=walk.feet[0].clone().setY(ankle*L)
      // A trailing shoe still in high swing can land nearer the incoming
      // pelvis. Never drag the receiving tread back through the ball lane.
      if(early){
        const under=walk.pelvis.clone().setY(ankle*L)
        const gap=walk.feet[0].y-ankle*L
        const reach=under.distanceTo(a.plant)
        const shorten=clamp(1-.69*L/Math.max(reach,L*.01))
        a.plant.lerp(under,shorten*smooth((gap/L-.24)/.36))
      }
      a.plantedAt=a.start
      a.supportYaw=new Quaternion(0,walk.support.y,0,walk.support.w).normalize()
      a.brace=walk.feet[1].clone()
      a.braceYaw=new Quaternion(0,walk.yaw.y,0,walk.yaw.w).normalize()
    }
    if(a.lane&&stage>0&&stage<=4){
      a.foot.copy(pos(v(p.x,0,p.y),.56,.60,0))
      if(a.approachPose&&!a.brace){
        const {feet,yaw}=a.approachPose
        const gap=Math.max(0,feet[1].y-ankle*L)
        // Complete the existing descent without projecting a second stride
        // beyond the available hip-to-ankle reach.
        const leg=at(B+1).distanceTo(at(B))+at(B+2).distanceTo(at(B+1))
        const drop=at(B).y-ankle*L
        const room=Math.sqrt(Math.max(0,(.96*leg)**2-drop**2))
        const advance=Math.max(0,room-feet[1].clone().sub(at(B)).setY(0).length())
        a.brace=pos(feet[1],Math.min(.44,advance/L)*smooth(gap/(.1*L)),0,ankle)
        // A raised running shoe is still advancing when the stroke starts.
        // Carry its incoming tangent to a tread ahead of the hip, outside
        // the sending lane. Leave low rolling contacts on the existing tread.
        const stride=a.approachPose.velocity
        if(stride&&gap>.12*leg&&stride.dot(F)>0&&a.approachPose.bend.lengthSq()>.5){
          const run=stride.clone().setY(0).normalize()
          const load=smooth((gap/leg-.12)/.18)*smooth(stride.dot(F)*returnTime/leg)
          const tread=at(B).addScaledVector(run,Math.min(.18*leg,room)).setY(ankle*L)
          a.brace.lerp(tread,load)
          a.descent=mix(.2*returnTime,Math.min(.45*returnTime,.55*Math.sqrt(gap/9.81)),load)
        }
        a.braceYaw=new Quaternion(0,yaw.y,0,yaw.w).normalize()
      }
      if(stage===2&&!a.brace){
        a.brace=at(B+2).setY(ankle*L)
        const q=j[B+2].rotation
        a.braceYaw=new Quaternion(0,q.y,0,q.w).normalize()
      }
      const remaining=Math.max(0,returnTime-(s.live-a.start))
      if(!a.plant&&(stage>=2||remaining<.25*returnTime)){
        a.plant=pos(a.foot,-.35+.24*groundedLead,-.22,ankle).addScaledVector(v(p.vx,0,p.vy),remaining)
        a.supportYaw=new Quaternion(0,j[nearLeg+2].rotation.y,0,j[nearLeg+2].rotation.w).normalize()
      }
    }
    const rear=pos(a.foot,-1.10,-1.24,ankle),front=pos(a.foot,native?.57+radius/L:.57,-2.14,ankle)
    if(a.anchor)front.addScaledVector(R,1.15*radius).addScaledVector(F,.38*radius)
    const left=step(a.trail,pos(a.foot,-.19,-1.55,ankle),progress)
    if(a.anchor)left.addScaledVector(F,.56*radius*opening)
    // Lead foot clears the rebound while the sending leg still supports.
    const sweep=clamp(release/air)
    const plant=pos(a.foot,.42+(native||a.received!=null?radius/L:0),native||a.received!=null?-2.08:-2.22,ankle)
    if(a.anchor)plant.addScaledVector(R,1.1*radius)
    const land=2*air-Math.sqrt(radius/9.81)*.30
    const reach=clamp((release-air)/(land-air))
    const lead=left.clone().lerp(front,smooth(sweep)).lerp(plant,stride(reach))
    if(a.anchor)lead.addScaledVector(F,.26*radius*Math.sin(Math.PI*sweep)**2)
    lead.y+=.118*L*Math.sin(Math.PI*clamp(release/land))**2
    const support=land+.14*air
    const transfer=release-support
    const recovery=stepTime+(2*air-support)
    const ordinary=clamp(transfer/(push+2*air-support))
    const reload=mix(ordinary,clamp(transfer/recovery),compact*smooth(d/stepTime))
    const base=pos(a.foot,-.656,-2.52,ankle)
    // When the shot is already loading on receipt, place the push foot
    // beneath the hip. Preserve the swing velocity at the handoff.
    const travel=stride(ordinary)
    const contact=mix(travel,.46,compact*smooth(d/stepTime))
    const right=release<0?step(a.anchor||a.foot.clone().setY(ankle*L),rear,native&&!a.anchor?u+.62*u*(1-u):u):rear.clone().lerp(base,contact).addScaledVector(v(0,1,0),.125*L*Math.sin(Math.PI*reload)**2)
    if(a.lane){
      const swing=clamp((progress-.32)/.44)
      if(a.plant&&s.live-a.start>=returnTime&&a.plantedAt==null)a.plantedAt=s.live
      const swingLead=clamp((s.live-(a.plantedAt??s.live))/(1.11*Math.sqrt(L/9.81)))
      // If receipt precedes support, the throw can occur in mid-stride.
      // Budget a single swing from weight transfer to the receiving tread.
      if(stage===4&&a.plantedAt==null&&a.brace&&a.swingSpan==null)
        a.swingSpan=Math.max(land,land-release-Math.max(0,returnTime-(s.live-a.start)))
      if(stage>0&&stage<=4){
        right.copy(at(nearLeg+2)).lerp(a.plant??pos(a.foot,-.35+.24*groundedLead,-.22,ankle),smooth(swing))
        right.y+=.08*L*Math.sin(Math.PI*swing)**2
        const walk=a.approachPose
        if(walk){
          const delay=a.descent??0
          const reach=clamp((s.live-a.start-delay)/(returnTime-delay))
          // Integrate a short acceleration and braking ramp around the
          // unloaded swing instead of bunching its travel at mid-stride.
          const edge=Math.min(reach,1-reach)
          const ramp=edge<.2?edge*edge/.4:edge-.1
          const travel=delay?(reach<.5?ramp/.8:1-ramp/.8):smooth(reach)
          const ahead=a.plant??pos(a.foot,-.35+.24*groundedLead,-.22,ankle).addScaledVector(v(p.vx,0,p.vy),(1-reach)*returnTime)
          right.copy(walk.feet[0]).lerp(ahead,travel)
          if(!delay||swingLead)right.y=mix(walk.feet[0].y,ankle*L,travel)+.11*L*Math.sin(Math.PI*reach)**2
        }
        if(a.late&&a.plant&&walk&&a.supportYaw){
          const settle=smooth(progress)
          right.copy(walk.feet[0]).lerp(a.plant,settle)
          j[nearLeg+2].rotation.copy(walk.support).slerp(a.supportYaw,settle)
        }else if(a.supportYaw)j[nearLeg+2].rotation.slerp(a.supportYaw,smooth((s.live-a.start)/returnTime))
        if(a.braceYaw&&!swingLead){
          j[B+2].rotation.copy(a.braceYaw)
          if(a.descent&&walk){
            const t=clamp((s.live-a.start)/a.descent)
            j[B+2].rotation.slerp(walk.yaw,1-smooth(t))
            const q=walk.support
            const floor=unit*soleHeight(Math.asin(clamp(-v(0,0,1).applyQuaternion(q).y,-1,1)))
            const off=clamp((s.live-a.start-a.descent)/(returnTime-a.descent))
            right.y=mix(mix(walk.feet[0].y,floor,smooth(t*2)),ankle*L,smooth(off))+.11*L*Math.sin(Math.PI*off)**2
            j[nearLeg+2].rotation.slerp(q,1-smooth(off))
          }
        }
      }else right.copy(a.plant??pos(a.foot,-1.02,-.22,ankle))

      let heel=swingLead
      const bridging=a.swingSpan!=null&&a.plantedAt!=null&&release<land
      if(bridging&&a.brace){
        // Follow the moving landing point until throw, then keep it in
        // court space. Use remaining flight time to settle exactly at land.
        const elapsed=s.live-a.plantedAt!
        const phase=clamp(elapsed/a.swingSpan!)
        const settle=clamp(release/land)
        heel=mix(phase,1-(1-settle)*land/a.swingSpan!,smooth(settle))
        const target=pos(a.foot,.46,-.74,ankle)
        // Advance horizontally before descending into the receiving tread.
        lead.copy(a.brace).lerp(target,smooth(heel*(1.5-.5*heel)))
        lead.y+=.17*L*Math.sin(Math.PI*heel)**2
      }else if(stage>0&&stage<=4){
        const walk=a.approachPose
        lead.copy(a.brace??at(B+2))
        const lift=clamp((swingLead-.17)/.83)
        if(walk&&!swingLead){
          if(a.descent&&walk.velocity){
            const t=clamp((s.live-a.start)/a.descent)
            lead.lerp(walk.feet[1],1-smooth(t)).addScaledVector(walk.velocity,a.descent*t*(1-t)**2)
          }else lead.lerp(walk.feet[1],1-smooth(progress/.16))
        }
        if(swingLead>0&&a.brace){
          const target=pos(a.foot,.40,-1.16,ankle)
          if(a.plant)target.lerp(pos(a.plant,1.68,-.94,ankle),1-smooth(lift))
          lead.copy(a.brace).lerp(target,smooth(lift))
        }
        lead.y+=L*(.13*Math.sin(Math.PI*lift)**2+.09*smooth(lift))
      }else{
        lead.copy(pos(a.foot,.40,-1.16,ankle)).lerp(pos(a.foot,.54,-.94,ankle),smooth(sweep)).lerp(pos(a.foot,.46,-.74,ankle),stride(reach))
        lead.y+=L*(.118*Math.sin(Math.PI*clamp(release/land))**2+.09*(1-smooth(sweep)))
      }
      if(a.late&&stage>0&&stage<=4&&a.brace&&a.approachPose&&a.braceYaw){
        // A raised lead has already unloaded. Carry the original roll and
        // velocity across the entire remaining swing to the send pose.
        const elapsed=s.live-a.start
        if(a.returnTravel==null||stage<4)a.returnTravel=elapsed/(push+elapsed)
        // A grant on the rebound can still find the receiver's foot
        // lower than the source foot. Finish its support before swinging.
        const brace=a.floorEntry&&a.brace.y<a.approachPose.feet[0].y
        const swing=brace?u:mix(a.returnTravel,1,u)
        const target=pos(a.foot,.40,-1.16,ankle+.09)
        lead.copy(a.brace).lerp(target,smooth(swing))
        const velocity=a.approachPose.velocity
        if(velocity&&!brace)lead.addScaledVector(velocity,elapsed*(1-swing)**2)
        const tread=j[B+2].rotation
        tread.copy(a.approachPose.yaw).slerp(a.braceYaw,brace?opening:smooth(swing))
        if(brace){
          const forward=v(0,0,1).applyQuaternion(tread)
          const floor=unit*soleHeight(Math.asin(clamp(-forward.y,-1,1)))
          lead.y=mix(mix(a.brace.y,floor,opening),target.y,smooth(swing))
        }
      }else if(a.braceYaw&&heel>0&&(bridging||stage>0&&stage<=4)){
        const roll=.36*Math.sin(Math.PI*clamp(heel*2))**2
        const forward=v(0,0,1).applyQuaternion(a.braceYaw)
        lead.addScaledVector(forward,.28*L*(1-Math.cos(roll))+ankle*L*Math.sin(roll))
        lead.y+=unit*(soleHeight(roll)-ankleY)
        j[B+2].rotation.copy(a.braceYaw).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),roll))
      }
    }
    // Complete the unloading swing into one receiving tread before the
    // rebound. Keep the tread fixed in court space until weight returns.
    if(early&&a.brace&&a.braceYaw&&a.plant){
      const elapsed=s.live-a.start
      const plantPhase=clamp(elapsed/(push+.55*air))
      const tread=pos(a.foot,.46,-.74,ankle)
      const swing=a.brace.clone().lerp(tread,smooth(plantPhase))
      if(early.velocity)swing.addScaledVector(early.velocity,elapsed*(1-plantPhase)**3)
      const shoe=j[B+2].rotation
      const turn=early.yaw.clone().slerp(a.braceYaw,smooth(plantPhase))
      const pitch=Math.asin(clamp(-v(0,0,1).applyQuaternion(turn).y,-1,1))
      const startPitch=Math.asin(clamp(-v(0,0,1).applyQuaternion(early.yaw).y,-1,1))
      const clearance=Math.max(0,a.brace.y-unit*soleHeight(startPitch))
      swing.y=unit*soleHeight(pitch)+clearance*(1-smooth(clamp(plantPhase*1.06)))
      const regain=smooth(transfer/air)
      lead.lerp(swing,1-regain)
      shoe.slerp(turn,1-regain)
    }
    for(const k of [nearLeg,B]){
      const native=at(k+2)
      const end=k===nearLeg?right:lead
      if(a.lane&&!a.descent&&stage>0&&stage<=4&&!(k===B&&a.braceYaw)){const foot=j[k+2].rotation;foot.slerp(new Quaternion(0,foot.y,0,foot.w).normalize(),opening)}
      if(!a.lane&&k===nearLeg&&a.anchor&&release<0)j[k+2].rotation.slerp(a.yaw,1-smooth(u))
      if(k===nearLeg&&(release>=0||center&&u>.5)){
        const foot=j[k+2].rotation
        if(!a.supportYaw)a.supportYaw=new Quaternion(0,foot.y,0,foot.w).normalize()
        // Preserve the loaded sole. Permit the natural swing between contacts.
        const flight=smooth((native.y-ankle*L)/(.09*L))*smooth((shot-.5)*2)
        const swing=Math.sin(Math.PI*reload)**2
        foot.slerp(a.supportYaw,(1-swing)*(1-flight)*smooth(2*u-1))
      }
      if(k===B&&release>0&&a.lane&&a.braceYaw){
        if(a.swingSpan==null||release>=land)j[k+2].rotation.slerp(a.braceYaw,1-smooth(recoveryPhase))
      }else if(k===B&&release>0){
        const foot=j[k+2].rotation
        if(!a.leading)a.leading=foot.clone()
        const fade=smooth(recoveryPhase)
        foot.slerp(a.leading,smooth(sweep)*(1-fade))
      }
      if(shot>0){
        const foot=j[k+2].rotation
        const flat=new Quaternion(0,foot.y,0,foot.w).normalize()
        if(k===nearLeg){
          const take=smooth((shot-.65)/.35)
          const gap=native.y-ankle*L
          // A loaded late return is already shifting weight onto the
          // receiving tread. Recover the rear shoe across the unweighted
          // stride instead of snapping to a rising ankle at first lift.
          // A floor grant with a compact catch has already loaded the
          // support shoe. Return the trailing leg over the unloading
          // stride, independent of the first airborne sample's height.
          const rolling=a.floorEntry&&a.lane&&compact>0
          if(rolling&&a.unloadAt==null&&gap*take>.001)
            a.unloadAt=Math.max(stepTime,since-dt)
          const unload=a.unloadAt??since
          const sweepBack=smooth((since-unload)/Math.max(dt,stepTime+2*air-unload))
          const horizontal=rolling?sweepBack:a.late&&a.compact===0?
            smooth((since-.24*air)/(stepTime+1.76*air)):take*smooth(gap/(.09*L))
          if(!rolling&&!a.liftOffset&&gap>0&&take>0&&compact>0)a.liftOffset=end.clone().sub(native).setY(0)
          if(a.liftOffset&&gap>0)native.addScaledVector(a.liftOffset,compact*(1-smooth(gap/(.23*L)))*(1-smooth(2*recoveryPhase-1)))
          const height=end.y+(native.y-end.y)*take
          end.lerp(native,horizontal).setY(height)
          foot.slerp(flat,1-take)
          // The returning clip may point across the drive. Keep the last
          // weighted heading, then unwind about court up through flight.
          // The toe and heel retain their authored pitch and height.
          if((rolling||a.returnEntry&&a.lane)&&recoveryPhase<1){
            const forward=v(0,0,1).applyQuaternion(foot).setY(0).normalize()
            if(a.rollStart==null){
              if(gap*take<=.14*radius)a.releaseAxis=forward
              else if(a.releaseAxis)a.rollStart=since-dt
            }
            if(a.rollStart!=null&&a.releaseAxis){
              const span=stepTime+2*air-a.rollStart
              const blend=smooth((since-a.rollStart)/Math.max(span,dt))
              const angle=Math.atan2(forward.z*a.releaseAxis.x-forward.x*a.releaseAxis.z,
                forward.dot(a.releaseAxis))
              foot.premultiply(new Quaternion().setFromAxisAngle(v(0,1,0),angle*(1-blend)))
            }
          }
        }else{
          // Unweight only as the other foot receives the load.
          const off=recoveryPhase
          const trail=smooth(off)
          end.lerp(native,trail)
          // Push off the toe, then keep the unloaded shoe clear until flight.
          const lift=.12*L
          const clearance=Math.max(0,lift-(native.y-ankle*L))
          end.y=ankle*L+smooth(off*2)*(native.y-ankle*L+clearance*(1-smooth(2*off-1)))
          foot.slerp(flat,1-trail)
        }
      }
      if(k===nearLeg&&a.received!=null&&a.liftStart==null){
        if(a.launch)a.launch.copy(end)
        else a.launch=end.clone()
      }
      if(hopLift){
        if(airborne){
          if(k===nearLeg){
            if(!a.launch)a.launch=end.clone()
            end.copy(a.launch)
          }
          end.lerp(at(k+2),airborne)
        }
        end.y=Math.max(end.y,ankle*L+hopLift)
      }
      // After the bounce, bring the unloaded trailing heel underneath the
      // pelvis. Keep the new support fixed until the live bound lifts it.
      if(early&&a.plant&&release>air&&recoveryPhase<1){
        const foot=j[k+2].rotation
        const flat=new Quaternion(0,foot.y,0,foot.w).normalize()
        if(k===nearLeg){
          const swing=clamp((release-air)/(1.65*air))
          const target=a.reloadFoot??a.plant.clone().lerp(root.clone().add(shift),.52).setY(ankle*L)
          if(a.received!=null&&!a.reloadFoot)a.reloadFoot=target
          const step=a.plant.clone().lerp(target,smooth(swing))
          step.y+=.15*L*Math.sin(Math.PI*swing)**2
          // Roll onto the forefoot as the support leg extends. Compensate
          // the ankle arc about the contact patch before leaving the floor.
          if(a.supportYaw)flat.copy(a.supportYaw)
          const roll=.24*smooth((recoveryPhase-.04)/.4)
          const forward=v(0,0,1).applyQuaternion(flat)
          step.addScaledVector(forward,unit*(8*(1-Math.cos(roll))+ankleY*Math.sin(roll)))
          step.y+=unit*(soleHeight(roll)-ankleY)
          flat.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),roll))
          const free=smooth((recoveryPhase-.44)/.56)
          step.y+=.08*L*Math.sin(Math.PI*free)**2
          end.lerp(step,1-free)
          foot.slerp(flat,1-free)
        }else if(a.received!=null){
          const curl=clamp((since-.64*air)/(stepTime+1.36*air))
          const from=pos(a.foot,.46,-.74,ankle)
          const ease=curl*curl*curl*(10+curl*(6*curl-15))
          const swing=from.lerp(native,mix(smooth(curl),ease,.1))
          swing.y+=.12*L*Math.sin(Math.PI*curl)**2
          end.copy(swing)
          foot.slerp(flat,1-smooth(curl))
        }
      }
      const pole=at(k+1).sub(at(k)).normalize().lerp(a.poles[k===nearLeg?0:1],1-opening).lerp(F.clone().addScaledVector(R,k===nearLeg?1.1+2.4*smooth(u):-.08),opening*weight)
      if(a.lane){
        pole.copy(at(k+1).sub(at(k)).normalize())
        if(k===nearLeg&&stage>0&&stage<4){
          const toe=v(0,0,1).applyQuaternion(j[k+2].rotation).setY(0).normalize()
          pole.lerp(toe,1-opening)
        }
        pole.lerp(F.clone().multiplyScalar(k===B?1:-.3).addScaledVector(R,k===B?-.55+1.35*smooth(release/air):1),opening*weight)
      }else if(k===B){
        // Keep the opening knee pointing outside the approaching rebound.
        const open=smooth(release/air)*(1-smooth(d/air))
        pole.addScaledVector(R,(center?(a.anchor?.04+.95*smooth(release/air-.75):.21)+2.6*smooth(release/air-0.72):.21)*open)
      }
      if(k===B&&a.descent&&a.approachPose&&s.live-a.start<returnTime){
        // Keep the incoming knee plane through the loaded exchange.
        pole.lerp(a.approachPose.bend,1-smooth((s.live-a.start)/returnTime))
      }
      if(a.lane&&k===B&&d>=0){
        const target=at(k+1).sub(at(k)).normalize()
        pole.copy(F).addScaledVector(R,.8).lerp(target,smooth(d/(push+air)))
      }else if(k===B&&d>=0&&(a.anchor||transfer>=recovery)){
        // Turn around the thigh-to-ankle axis on the shorter arc. A linear
        // interpolation of pole targets can vanish during a loaded turn.
        const axis=end.clone().sub(at(k)).sub(shift).normalize()
        const bend=(p:Vector3)=>p.addScaledVector(axis,-axis.dot(p)).normalize()
        if(!a.bend)a.bend=bend(pole.clone())
        const from=bend(a.bend.clone()),to=bend(at(k+1).sub(at(k)))
        if(a.anchor){
          // Approach the loaded toe before following the airborne knee.
          const toe=bend(v(0,0,1).applyQuaternion(j[k+2].rotation))
          to.lerp(toe,1-smooth(recoveryPhase)).normalize()
        }
        let angle=Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to))
        if(a.turn!=null)angle+=2*Math.PI*Math.round((a.turn-angle)/(2*Math.PI))
        a.turn=angle
        pole.copy(from).applyAxisAngle(axis,angle*(a.anchor?smooth(d/(stepTime+air)):smooth(recoveryPhase)))
      }
      j[k].at.addScaledVector(shift,1/unit);j[k+1].at.addScaledVector(shift,1/unit);j[k+2].at.addScaledVector(shift,1/unit)
      solve(k,end,pole)
    }
    for(let i=0;i<57;i++)if(i<5||i>=8&&i<=11||i>=15)move(i)
    // Let the upper trunk unwind away from a rising ball on the
    // receiving side. Keep the hip, support and stroke unchanged.
    // Only open when the shot is already committed at the bounce
    // and its retreat has no deferred support. Latch once per stroke.
    if(stage===6&&a.openOnRise==null)
      a.openOnRise=p.actionId===A.StepBack&&p.stepSupportS===0
    const open=a.openOnRise?smooth(release/air-1)*weight:0
    // With an already seated source, a deferred retreat can close the
    // upper chest onto the received ball. Unwind through the transfer of
    // weight without changing the support hip, either foot or the socket.
    const unwind=a.seatedEntry&&a.lane&&a.openOnRise===false&&shot>0&&shot<1?
      .10*Math.sin(Math.PI*shot):0
    if(open>0||unwind>0){
      const axis=F.clone().negate().addScaledVector(R,-.95).normalize()
      const clear=new Quaternion().setFromAxisAngle(axis,a.side*.31*open)
      if(unwind>0)clear.setFromAxisAngle(v(0,1,0).cross(F.clone().negate().addScaledVector(R,.78)).normalize(),unwind)
      const hip=at(0)
      for(let i=1;i<57;i++)if(i<5||i>=8&&i<=11||i>=15){
        j[i].at.copy(loc(at(i).sub(hip).applyQuaternion(clear).add(hip)))
        j[i].rotation.premultiply(clear)
      }
    }
    const carry=!native&&!!a.handoff
    if(!native&&shot>=1)return
    const hermite=(x:Vector3,y:Vector3,m:Vector3,n:Vector3,h:number,z:number)=>x.clone().lerp(y,smooth(z)).addScaledVector(m,h*z*(1-z)**2).addScaledVector(n,-h*z*z*(1-z))
    const c=a.handoff?a.handoff.clone().add(v(p.x,0,p.y)):center
    if(native){
      // Use the last displayed horizontal tangent until confirmed hand
      // contact. The court supplies height and the bounce event throughout.
      if(stage<=4){
        if(!a.seat){
          const travel=a.origin.clone().addScaledVector(a.tangent,s.live-a.start)
          if(a.lane){
            travel.copy(c).add(a.lane)
            a.tangent.copy(speed).setY(0)
          }
          if(stage<4)c.set(travel.x,c.y,travel.z)
          else a.seat={delta:travel.sub(c).setY(0),velocity:a.tangent.clone().sub(speed).setY(0),
            phase,age}
        }
        if(stage===4&&a.seat){
          // A missed boundary sample still starts on the displayed tangent.
          const start=a.seat.phase
          const x=start===0?u:start<1?clamp((phase-start)/(1-start)):0
          c.addScaledVector(a.seat.delta,1-smooth(x))
            .addScaledVector(a.seat.velocity,heldAge*(1-x)**2)
        }
      }
      if(stage===5&&!a.departure)a.departure={c:c.clone().addScaledVector(speed,-age),speed:speed.clone()}
      if(a.departure){send.copy(a.departure.c);out.copy(a.departure.speed)}
      if(stage===6){receipt.copy(c);incoming.copy(speed)}
    }
    // Absorb the high return with the receiving arm before the retreat
    // socket takes over. Keep the incoming bounce and first contact intact.
    if(early&&native&&stage===7&&a.received!=null&&since>0){
      const shoulder=at(other).y
      const ribs=shoulder-.28*(shoulder-at(0).y)
      const band=.31*L
      const rise=Math.max(0,c.y-ribs+band)
      c.y-=rise*rise/(band+rise)
    }
    f.ball.lerp(c.clone().divideScalar(unit),native?1:1-smooth((s.live-a.exitTime)/air))
    if(native&&stage>=7)a.socket=f.ball.clone().multiplyScalar(unit).sub(v(p.x,0,p.y))
    const grip=(k:number,goal:Vector3,q:Quaternion,w:number,offsets:Vector3[],rotations:Quaternion[])=>{
      const ids=[k+2,...Array.from({length:19},(_,i)=>(k===8?19:38)+i)]
      const old=at(k+2),pole=at(k+1).sub(at(k)).normalize().lerp(F.clone().negate().addScaledVector(R,k===arm?.7:-.7).setY(-.45),w)
      const aim=old.clone().lerp(goal,w)
      let blend:Quaternion|undefined
      if(k===other&&shot>0){
        const original=nativeWrist.clone().sub(nativeBall).applyQuaternion(nativeQ.clone().invert())
        const desired=goal.clone().sub(c).applyQuaternion(q.clone().invert())
        const angle=q.clone().slerp(nativeQ,shot)
        if(a.received!=null)blend=angle
        const length=desired.length()*(1-shot)+original.length()*shot
        desired.lerp(original,shot)
        if(blend)desired.setLength(length)
        aim.copy(f.ball).multiplyScalar(unit).add(desired.applyQuaternion(angle))
      }
      if(k===arm)pole.y+=.65*Math.sin(Math.PI*u)**2
      if(native&&k===arm&&load<1){
        const line=aim.clone().sub(at(k))
        aim.addScaledVector(line.clone().normalize(),-Math.max(0,line.length()-mix(.95,1,load)*L))
      }
      if(native&&k===other&&stage===6){
        const guide=1-smooth(phase)
        aim.addScaledVector(R,-.25*radius*Math.sin(Math.PI*clamp(phase))*guide)
        const line=aim.clone().sub(at(k))
        aim.addScaledVector(line.clone().normalize(),-Math.max(0,line.length()-.943*L))
        if(a.anchor){
          const pad=aim.clone().sub(c)
          aim.addScaledVector(pad.normalize(),.07*radius*(1-smooth(phase)))
        }
      }
      const end=solve(k,aim,pole)
      // Torso load rotated the pose since nativeQ was recorded. Keep each
      // pad in its own wrist frame while blending toward the shot socket.
      const localPalm=blend&&j[k+2].rotation.clone().invert()
      if(blend&&localPalm){
        const center=f.ball.clone().sub(f.origin)
        const side=k===8?-1:1
        const wrist=loc(end)
        j[k+2].rotation.copy(blend)
        let n=1
        for(let finger=0;finger<5;finger++){
          const path=fingerPath(side,finger)
          // The opposing thumb starts inside the cupped palm, not at rest.
          const pivot=path[0].clone().lerp(offsets[n],w).applyQuaternion(blend).add(wrist)
          const first=n
          const parent=localPalm.clone().invert(),incoming=new Quaternion(),chain=blend.clone()
          let lift=0
          const lateral=v(1,0,0).applyQuaternion(blend)
          const root=pivot.clone()
          for(let link=0;link<path.length-1;link++,n++){
            const joint=j[ids[n]]
            joint.at.copy(pivot)
            const goal=parent.clone().invert().multiply(joint.rotation)
            const from=incoming.clone().invert().multiply(rotations[n])
            parent.copy(joint.rotation);incoming.copy(rotations[n])
            chain.multiply(goal.slerp(from,w))
            joint.rotation.copy(chain)
            pivot.add(path[link+1].clone().sub(path[link]).applyQuaternion(chain))
            // Open around the metacarpal if the rolling pad meets the ball.
            const toward=center.clone().sub(root),span=pivot.clone().sub(root)
            // Distal pad load moves from the curled tip to the straightening link.
            const pad=radius/unit+fingerPads[finger][link]*(link===2?1-w:1)
            const depth=toward.dot(lateral)-span.dot(lateral)
            toward.addScaledVector(lateral,-toward.dot(lateral))
            span.addScaledVector(lateral,-span.dot(lateral))
            const den=2*toward.length()*span.length()
            if(den<1e-8||finger===4)continue
            const cos=(toward.lengthSq()+span.lengthSq()+depth*depth-pad*pad)/den
            if(cos<1){
              const opening=Math.atan2(lateral.dot(toward.clone().cross(span)),toward.dot(span))
              lift=Math.max(lift,Math.acos(Math.max(-1,cos))-opening)
            }
          }
          if(lift>0){
            const adjust=new Quaternion().setFromAxisAngle(lateral,lift)
            for(let a=first;a<n;a++){
              const pt=j[ids[a]]
              pt.at.sub(root).applyQuaternion(adjust).add(root)
              pt.rotation.premultiply(adjust)
            }
          }
        }
        return
      }
      ids.forEach((i,n)=>{
        const offset=offsets[n].clone().sub(offsets[0]).applyQuaternion(q).multiplyScalar(unit)
        const pt=n?at(i).sub(old).lerp(offset,w).add(end):end
        j[i].at.copy(loc(pt));j[i].rotation.slerp(rotations[n].clone().premultiply(q),w)
      })
    }
    // Unload the throwing wrist on descent. Keep the guard relative to the
    // shoulder until the rising ball needs room for the return.
    if(a.lane&&a.approachPose&&(stage===1||stage===2)){
      for(const k of [arm,other]){
        const carry=1-smooth(progress/(k===arm?.38:.65))
        if(!carry)continue
        const prev=a.approachPose.arms[k===arm?0:1]
        const old=at(k+2),goal=old.clone().lerp(at(k).add(prev.reach),carry)
        const end=solve(k,goal,at(k+1).sub(at(k)).normalize())
        const q=j[k+2].rotation
        const delta=q.clone().slerp(prev.q,carry).multiply(q.clone().invert())
        for(let n=0;n<20;n++){
          const i=n?(k===8?18:37)+n:k+2
          j[i].at.copy(loc(n?at(i).sub(old).applyQuaternion(delta).add(end):end))
          j[i].rotation.premultiply(delta)
        }
      }
    }
    const q=a.end.clone().slerp(a.hand,smooth(u))
    if(native&&stage<4)meet(q,a,.56)
    if(native&&stage===4)meet(q,a,(.56+(1-.56)*smooth(u*3))*(1-smooth(u*1.55)))
    const roll=(q:Quaternion,angle:number)=>q.premultiply(new Quaternion().setFromAxisAngle(F,-a.side*angle))
    roll(q,.42*smooth(u*1.52)*(1-smooth(release/air)))
    const wrist=send.clone().addScaledVector(a.offsets[0].clone().applyQuaternion(q),unit)
    const returnPoint=pos(at(0),.52,.54,1.38)
    const dest=release<0?c.clone().addScaledVector(a.offsets[0].clone().applyQuaternion(q),unit):
      hermite(wrist,returnPoint,out.clone().multiplyScalar(.71),v(),air,clamp(release/air))
    if(native&&stage<4){
      const lift=Math.max(0,1.21*L-c.y)*(1-smooth((progress-.48)/.52))
      dest.y+=lift+radius*load*(1-progress)
    }
    if(a.late&&native&&stage<=4&&a.approachPose){
      // The return has no previous fitted descending grip. Roll the live
      // reaching palm into contact and wrap its own fingers on the sphere.
      const reach=a.approachPose.arms[0]
      const approach=reach.q.clone().slerp(q,opening)
      const normal=v(0,0,1).applyQuaternion(approach)
      const fingers=v(0,-1).applyQuaternion(approach)
      const target=c.clone().addScaledVector(normal,-radius-1.1*unit).addScaledVector(fingers,-3.74*unit)
      if(stage<4){
        const remaining=Math.max(0,1.24*L-c.y)
        const rise=1-smooth(remaining/(.65*L))
        target.addScaledVector(v(0,1,0),remaining*(1-rise))
        target.lerp(at(arm).add(reach.reach),1-rise)
        // Do not seat before the actual source catch. Retain room for
        // the rising leather during the final approach of the palm.
        target.addScaledVector(normal,-Math.min(.14*radius,Math.max(0,speed.y)*dt*.22))
      }
      const pole=at(arm+1).sub(at(arm)).normalize().lerp(F.clone().negate().addScaledVector(R,.7).setY(-.45),opening)
      // On a rising grant, allow the fingers a little room to open before
      // physical Load. During the throw turn the elbow away from the cup.
      const rising=a.returnEntry&&a.lane
      const room=rising&&stage===2?Math.min(.075*radius,Math.max(0,speed.y)*dt*.13):0
      if(rising&&stage===4){
        // Let the cuff clear the leather at peak flexion. The fingertips
        // still close against the actual sphere throughout the throw.
        const flex=Math.sin(Math.PI*u)**2
        pole.addScaledVector(normal,-.72*flex)
        target.addScaledVector(normal,-.10*radius*flex)
      }
      const end=solve(arm,target,pole)
      shapeHand(j,arm,loc(end),fingers,normal,.22,.76,{center:loc(c),radius:(radius+room)/unit})
      if(stage===4){
        const inv=approach.clone().invert()
        const ids=[arm+2,...Array.from({length:19},(_,i)=>(a.side===1?38:19)+i)]
        a.offsets=ids.map(i=>at(i).sub(c).applyQuaternion(inv).divideScalar(unit))
        a.rotations=ids.map(i=>inv.clone().multiply(j[i].rotation))
      }
    }else grip(arm,dest,q,opening*(1-smooth(release/air-1)),a.offsets,a.rotations)
    // Keep the free arm's shoulder-relative motion through a confirmed
    // Dribble clip wrap inside one physical Load. The existing escort
    // takes over completely at departure.
    if(a.lane&&native&&!a.guideTurn&&(stage===2||stage===4)){
      const reach=at(other+2).sub(at(other))
      const velocity=a.guide?reach.clone().sub(a.guide.reach).divideScalar(dt):v(0,0,0)
      a.guide={reach,velocity,pole:at(other+1).sub(at(other)),live:s.live}
    }
    if(u>0&&(release<air||a.lane&&d<0)){
      const escortFade=a.lane?0:smooth(release/air)
      const bend=smooth(u*1.5)*(1-escortFade)
      const shoulder=at(other),old=at(other+2),axis=old.clone().sub(shoulder)
      const guide=a.guideTurn&&stage===4?a.guide:undefined
      if(guide)axis.copy(guide.reach).addScaledVector(guide.velocity,(s.live-guide.live)*(1-u))
      if(native){
        const escort=F.clone().multiplyScalar(.30*L).addScaledVector(R,-.48*L).setY(-.51*L)
        axis.lerp(escort,smooth(u)*(1-escortFade))
      }
      const reach=axis.length()/L
      const ease=clamp((reach-.82)/.14)
      const excess=L*(Math.max(0,reach-.96)+.07*ease*ease)
      const target=(native?shoulder.clone().add(axis):old.clone()).addScaledVector(axis.normalize(),-excess*bend)
      const pole=(guide?guide.pole.clone():at(other+1).sub(shoulder)).normalize().lerp(F.clone().negate().addScaledVector(R,-.55).setY(-.4),bend)
      const delta=solve(other,target,pole).sub(old)
      for(let i=0;i<19;i++)j[(other===8?19:38)+i].at.addScaledVector(delta,1/unit)
    }
    if(!a.left&&release>=0){
      const ids=[other+2,...Array.from({length:19},(_,i)=>(other===8?19:38)+i)]
      const q=j[other+2].rotation.clone(),inv=q.clone().invert()
      a.left={q,offsets:ids.map(i=>at(i).sub(at(other+2)).applyQuaternion(inv).divideScalar(unit)),rotations:ids.map(i=>inv.clone().multiply(j[i].rotation))}
    }
    if(a.left){
      const rot=new Quaternion().setFromAxisAngle(F,a.side*.83*(1-shot))
      if(a.received!=null)rot.premultiply(new Quaternion().setFromAxisAngle(R,-a.side*.71*smooth(Math.max(0,d)/air)*(1-shot)))
      // Roll the catching palm over the rebound before the fingers meet it.
      if(native||carry){
        const cup=smooth((release/air-.55)/.95)*(1-shot)
        rot.premultiply(new Quaternion().setFromAxisAngle(F,-a.side*1.15*cup))
      }
      const local=a.offsets[0].clone().multiplyScalar(unit)
      local.x*=-1
      local.y+=.007*radius
      local.z+=.003*radius
      const pad=local.applyQuaternion(a.left.q).applyQuaternion(rot)
      if(native||carry)pad.setLength(pad.length()+(a.lane?.09:.26)*radius)

      if((a.anchor||a.lane)&&native&&stage>=6){
        const close=stage===6?smooth(phase):1-smooth(d/air)
        pad.setLength(pad.length()-.035*radius*close+(stage===6?.10*radius*Math.sin(Math.PI*close):0))
      }
      // Respect the opposing thumb on an early catch before StepBack
      // has supplied a shooting socket. Fade with the receiving grip.
      if(a.late&&a.compact!==1)
        pad.setLength(pad.length()+.13*radius*smooth((release/air-.50)/.50)*(1-shot))
      const aim=native&&stage===6?c.clone().add(pad).addScaledVector(speed,.25*air*(1-phase)*(1-smooth(phase))):d<0?receipt.clone().addScaledVector(incoming,Math.max(d,-air)).add(pad):c.clone().add(pad)

      if(a.lane&&(stage===5||stage===6)){
        const glove=pos(at(0),.46,-.56,.57)
        const ready=at(other).addScaledVector(F,.30*L).addScaledVector(R,-.48*L).addScaledVector(v(0,1,0),-.51*L).lerp(glove,smooth(sweep*1.5))
        aim.lerp(ready,stage===5?1:1-smooth(phase*1.5))
      }
      grip(other,aim,a.left.q.clone().premultiply(rot),weight*(a.lane?smooth(1+d/(2*air)):smooth(1+d/(1.5*air))),a.left.offsets,a.left.rotations)
    }
    if(native&&stage>=4&&stage<=6){
      // The underlying guard changes at the locomotion boundary. Carry
      // the whole open hand through the turn, leaving the socket intact.
      const palm=j[other+2]
      if(a.shield){
        const turn=a.shield.rotateTowards(palm.rotation,dt*18)
        const delta=turn.clone().multiply(palm.rotation.clone().invert())
        for(let i=0;i<19;i++){
          const tip=j[(other===8?19:38)+i]
          tip.at.sub(palm.at).applyQuaternion(delta).add(palm.at)
          tip.rotation.premultiply(delta)
        }
        palm.rotation.copy(turn)
      }else a.shield=palm.rotation.clone()
    }
    // Only a split that reaches the rebound under a live retreat can
    // need this fit. Follow the actual receiver, independent of shot side.
    if((p.actionId===A.StepBack||a.late)&&(stage===6||a.received!=null)&&weight>0){
      const center=f.ball.clone().sub(f.origin)
      const load=catchDepth(j,opposite(a.side),center,radius/unit)
      const reaching=a.movingEntry&&native&&at(other+2).distanceTo(c)<1.43*radius
      if(stage===6&&load>0||stage===7&&(load>.15||reaching))a.closedCatch=true
      if(a.closedCatch||reaching&&stage===6){
        const cup=a.closedCatch?1:smooth((phase-.52)/.48)
        closePads(j,opposite(a.side),center,radius/unit,cup*smooth(weight/.08))
        const unwind=Math.sin(Math.PI*clamp(since/(2*air)))**2
        guideRoll(j,arm,unwind)
      }
    }
  }

}
