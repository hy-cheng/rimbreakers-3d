import { study } from './courtStyles/bridge';
import { dunkHeading, lobHeading, shoeHeading, shoeMotion, shoePitch, type ShoeMotion } from './shoeArticulation'
import { runShoe, runPlate, drawRunnerTread } from './runShoe'
import { drawSneaker, soleProfile } from './shoeDrawing'
import { retreatStart } from './retreatStride'
import type { LegInk } from './legInk'
import { alignStrideKnee, forefootFlex, stridePelvis } from './strideFlow'
import type { CourtCamera } from '../court'
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types'
import type { Leg, Point } from './body'
import type { JointPose, Action } from './poseBlend'
import { clamp, gold, ink, type Ctx } from './ink'
import { viewMotion } from './ball'
import { standKnee } from './swatLanding'
import { guardKnee } from './guardKnee'
import { turnFeet } from './posterTurn'
import { minaKnee } from './minaCatch'
import { postShoes } from './postTurn'
import { betweenKnee } from './betweenBase'
import { denialKnee } from './denialExit'
import { landingRoll } from './landingTurn'
import { returnShoes } from './inboundReturn'
import { amaraShoes, amaraSwing } from './amaraCatch'
import { expansionVariants } from './expansionFabric'

type FootPose = Pick<JointPose,'left'|'right'|'hip'|'twist'|'dir'|'scale'> & {view:string;action?:Action;y?:number}
type Tile = { image:HTMLImageElement|HTMLCanvasElement; x:number; y:number }
type Ground = {x:number;floor:number;lift:number;width:number}
type Foot = { yaw:number; plant:boolean; groundX:number; groundY:number; profile:boolean; trailing:boolean; slide:boolean; pivot?:boolean }
type Receiver = {look:number; at:number; amount:number; retreat?:boolean}
type Peel = { at:number; sign:number; yaw:number; camera:number }
type Frame = {pocket?:boolean;settlingToes?:number[];guardToes?:number[];elevation?:number;backing?:boolean;peel?:Peel;receive?:Receiver;cut?:{side:number;open:number;amount:number};caught?:boolean; pickup?:number; stagger?:number; moving:boolean; diagonal?:boolean;id:string; time:number; dir:number; feet:Foot[]; actionCam:boolean; attitude:ShoeMotion; turned?:boolean; pressure?:number}
const footFrame=Symbol('broadcast-shoes')
export const activeScreenTurn=new WeakSet<object>()
const keyedSource=Symbol('shoe-key-source')
type Tracked=FootPose & {[footFrame]?:Frame;[keyedSource]?:FootPose}

// The final leg pass may clone its input. Look up the hand-painted exceptions
// on their original WeakSet keys, while keeping all coordinates on the copy.
export function inheritShoeKeys(painted:FootPose,original:FootPose) {
 (painted as Tracked)[keyedSource]=(original as Tracked)[keyedSource]??original
}

// The jumper clock supplies weight on the forefoot, from a flat plant
// through full extension. Keep this on the drawing, out of gait history.
export function pushOffShoes(a:FootPose,amount:number) {
 const pose=a as Tracked,frame=pose[footFrame]
 if(!frame)return
 frame.attitude.pushed=true
 pose[footFrame]={...frame,pressure:clamp(amount)}
}

// The turn is a projected copy. Leave the tracked yaw on the next stride alone.
export function aimScoreShoes(a: Tracked) {
 const frame = a[footFrame]
 if (frame) a[footFrame] = { ...frame, turned:true, feet: frame.feet.map((foot, i) =>
   ({ ...foot, yaw: a.dir * (i ? .56 : .24), profile: false })) }
}

// Component along the pose's local x axis, including planted shoe yaw.
export function footDirection(a:FootPose, side:-1|1):number {
 const frame=(a as Tracked)[footFrame]
 // The approved Action Cam knee projection expects no lateral plant hint.
 const foot=!frame?.actionCam && frame?.feet[side===1?1:0]
 return foot ? Math.sin(foot.yaw)*a.dir : 0
}

// Local ground-plane direction of the painted sneaker in either camera.
export function paintedFootDirection(a:FootPose, side:-1|1, guardYaw?:number, weight=0):number {
 const frame=(a as Tracked)[footFrame]
 if(!frame)return 0
 let angle=paintedHeading(frame,side,a)
 if(guardYaw!==undefined && weight>0){
   angle+=weight*turn(guardYaw-angle)
   const toes=frame.guardToes??=[]
   toes[side>0?1:0]=angle
 }
 return Math.sin(angle)*a.dir
}
function paintedHeading(frame:Frame,side:number,a:FootPose) {
 const guard=(frame.settlingToes??frame.guardToes)?.[side>0?1:0]
 if(guard!==undefined)return guard
 const keyed=(frame.turned||frame.feet[0].pivot)&&frame.attitude.drive<.65
 const catchTurn=frame.attitude.lob?lobHeading(a,frame.attitude):undefined
 const turn=frame.attitude.turn
 return shoeHeading(frame.attitude,side,a.dir,a.right[2]-a.left[2],
   turn??(keyed?frame.feet[0].yaw:catchTurn),turn??(keyed?frame.feet[1].yaw:catchTurn))
}
// The hips pivot over one heel as the defender turns back to the inbound.
// Carry the collar around with the toe. Once the player has stopped, a
// flat shoe may still remember the old direction until its next lift.
export function pivotShoes(a:Tracked, look:number, weight:number, cam:CourtCamera, index:number, speed:number) {
 const frame=a[footFrame]
 if(!frame || weight<=0)return
 const settled=speed<1.5 && a.view==='side' && Math.sin(look)*a.dir>.9 && weight===1
 const planted=settled ? history.get(cam)?.get(index) : undefined
 a[footFrame]={...frame,feet:frame.feet.map((foot,i)=>{
   const target=look+a.dir*(i ? .04 : -.025)
   const yaw=turn(foot.yaw+weight*turn(target-foot.yaw))
   const old=planted?.feet[i]
   if(old?.plant && Math.sin(old.yaw)*a.dir<0) {
     old.yaw=yaw
     old.profile=true
   }
   return {...foot,yaw,profile:Math.abs(Math.cos(yaw))<.55,pivot:true}
 })}
}

// When the heel stays fixed, the near/far hip sockets can exchange sides.
// Fit the painted leg to the actual high-top collar, keeping the signed bend.
function fitPivotKnee(hip:Point,knee:Point,ankle:Point,forward:boolean) {
 const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],span=Math.hypot(dx,dy)
 if(span<1)return
 const ux=dx/span,uy=dy/span,x=knee[0]-hip[0],y=knee[1]-hip[1]
 const half=span*.5,limit=Math.max(22.2,half)
 const radius=Math.sqrt(Math.max(0,limit*limit-half*half))
 // A profile guard moves the trailing leg outward when reaching. Keep
 // the knee on the toe side as the upper body opens into the swipe.
 const bend=clamp(x*uy-y*ux,forward?Math.min(2.5,radius):-radius,radius)
 const reach=Math.sqrt(Math.max(half*half,limit*limit-bend*bend))
 const along=clamp(x*ux+y*uy,span-reach,reach)
 knee[0]=hip[0]+ux*along+uy*bend
 knee[1]=hip[1]+uy*along-ux*bend
}
// A projected turn can face away from the underlying chase drawing. Copy the
// shoe directions so that the next stride still reads the real plant history.
export function turnShoes(a:FootPose, angle:number) {
 const copy=a as Tracked, frame=copy[footFrame]
 if(frame)copy[footFrame]={...frame,dir:a.dir,turned:true,feet:frame.feet.map(foot=>({
   ...foot,yaw:angle*a.dir,profile:angle>1.02
 }))}
}
// A reverse turns away from the simulated approach. Carry the toes around
// with the knees without recording that rotation in planted stride history.
export function reverseShoes(a:Tracked, rear:boolean, weight:number) {
 const frame=a[footFrame]
 if(!frame || weight<=0)return
 a[footFrame]={...frame,turned:true,feet:frame.feet.map((foot,i)=>{
   const target=(rear?2.30:.83)+(i?1:-1)*.14
   const start=-foot.yaw*a.dir
   const from=rear?start:Math.PI+turn(start-Math.PI)
   const yaw=turn(-(from+(target-from)*weight)*a.dir)
   return {...foot,yaw,profile:Math.abs(Math.cos(yaw))<.5}
 })}
}
// The one-hand reverse keeps a running split. Show the side of both shoes
// while letting ankle pitch distinguish the lead and trailing feet.
export function splitShoes(a:Tracked, weight:number) {
 const frame=a[footFrame]
 if(!frame || weight<=0)return
 a[footFrame]={...frame,turned:true,feet:frame.feet.map((foot,i)=>{
   const target=a.dir*(i?1.45:1.68)
   const yaw=turn(foot.yaw+weight*turn(target-foot.yaw))
   return {...foot,yaw,profile:Math.abs(Math.cos(yaw))<.5}
 })}
}
// Square the trailing shoe before landing without changing the tracked stride.
export function squarePickupFoot(a:FootPose, weight:number) {
  const copy = a as Tracked, frame = copy[footFrame]
  if (!frame || weight <= 0) return
  const foot = frame.feet[0]
  const yaw = turn(foot.yaw + weight*turn(Math.PI-foot.yaw))
  copy[footFrame] = {...frame, turned:true, feet:[{...foot,yaw,profile:Math.abs(Math.cos(yaw))<.5},frame.feet[1]]}
}
// Match anatomical shoes across an airborne turn without changing plant history.
export function carryOutletFeet(pose:FootPose, prior:FootPose, target:FootPose, blend:number) {
  const copy=pose as Tracked
  const start=(prior as Tracked)[footFrame], end=(target as Tracked)[footFrame]
  if(!start||!end)return
  copy[footFrame]={...end,turned:true,dir:pose.dir,feet:end.feet.map((foot,i)=>{
    const old=start.feet[prior.dir===pose.dir?i:1-i]
    const yaw=old.yaw+blend*turn(foot.yaw-old.yaw)
    return {...foot,yaw,profile:Math.abs(Math.cos(yaw))<.52}
  })}
}
const history=new WeakMap<CourtCamera,Map<number,Frame>>()
const turn=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
const palettes:Record<string,[string,string,string,string]>={
 kai:['#c9433d', '#253969', '#fff3ee', '#6b2529'],
 malik:['#201d26', '#b82630', '#f9efe5', '#15141e'],
 dante:['#318572', '#8ddfc8', '#fbf9ed', '#1a3b38'],
 rio:['#f77721', '#253e94', '#fff5e7', '#242441'],
 bo:['#4c2c54', '#bc89d4', '#f7f1f9', '#251a30'],
 kenzo:['#252331', '#c5ec44', '#f7faef', '#11131b'],
 ari:['#562e7d', '#b485d8', '#fff4ff', '#271737'],
 teo:['#255c48', '#f8e5cc', '#fffbf1', '#10241c'],
 zane:['#d53729', '#ff820d', '#fffafa', '#271b23'],
 dani:['#ff7918','#15424b','#fff3d8','#9a3f15'],
 val:['#e6222f','#650f23','#ffffff','#97001c'],
 amara:['#164b3a',gold,'#fcf0d6','#102c26'],
 mina:[gold,'#145148','#ffffff','#152d2e'],
 camille:['#544585','#bda9ff','#eff6ff','#242348'],
 soraia:['#2e3989','#f34365','#dfe8ff','#182146'],
 jiyeon:['#bf2942','#15203c','#ffffff','#3e1530'],
 freya:['#e7f6ff','#4acfff','#ffffff','#213958'],
 ruby:['#bf2937','#241d34','#fff6f8','#561328'],
 ish:['#562d80','#20162c','#ffffff','#28153d'],
 luana:['#046153',gold,'#ffffff','#122c3e'],
 tala:['#482887','#eb1e86','#f2eeff','#191429'],
 defne:['#67318e','#d8cbf7','#fffaff','#311b49'],
 nadege:['#161826',gold,'#fff6ef','#100f20'],
 saran:['#145233',gold,'#ffffff','#122c28'],
 jade:['#145533','#80d34c','#ffffff','#122b28'],
 kira:['#215bc8','#fe7831','#ffffff','#0c2459'],
 roxy:['#181728',gold,'#ffffff','#181527']
}

type BoardTurn = { index: number; serial: number; time: number; turned: boolean }
const boardTurns = new WeakMap<CourtCamera, BoardTurn>()

// Mina turns away from the rebound as the carry foot is still aimed upcourt.
// Keep the tracked plant intact. Only the painted shoe turns with the knee.
function reboundShoes(cam:CourtCamera,p:PlayerState,time:number,a:FootPose,feet:Foot[]) {
  if(p.id!=='mina_takahashi')return
  const last=boardTurns.get(cam)
  boardTurns.delete(cam)
  if(cam.getCameraMode?.()!=='sideline'||p.team!==0||p.pose!=='Rebound_Catch'||
     p.z>.04||p.stun||p.down||p.crossAge||(p.lay>0&&p.actionId!==EWebAction.Layup_R))return
  const dribble=p.actionId===EWebAction.Dribble
  if(dribble&&a.dir===1){
    boardTurns.set(cam,{index:p.index,serial:p.actionSerial,time,turned:false})
    return
  }
  if(!last||last.index!==p.index||time<last.time||time-last.time>.09||a.dir!==-1||p.faceX>-.15)return
  const profile=p.actionId===EWebAction.Layup_R&&last.turned
  if((!dribble&&!profile)||p.actionSerial!==last.serial+(profile?2:1))return
  last.time=time
  last.turned=true
  boardTurns.set(cam,last)
  return feet.map((foot,i)=>{
    const leg=i?a.right:a.left,hx=(i?1:-1)*22.5*.225*a.twist
    const bend=leg[0]-(hx+leg[2])*.5
    if(bend<=1.5||(!profile&&Math.sin(foot.yaw)*a.dir>.14))return foot
    // A shallow turn while dribbling, then the lengthwise silhouette
    // when the layup stops in profile and loads both feet.
    const sine=profile?(i ? .96 : .91):clamp(Math.abs(Math.sin(foot.yaw)),.29,.68)
    const depth=Math.sign(Math.cos(foot.yaw))*Math.sqrt(1-sine*sine)
    return {...foot,yaw:Math.atan2(sine*a.dir,depth),profile}
  })
}

type InboundTurn = { index:number; serial:number; stage:number; time:number }
const inboundTurns = new WeakMap<CourtCamera, InboundTurn>()

// The inbounder plants facing the sideline, then pivots back upcourt.
// Rotate the painted shoes without moving the soles or feeding the turn
// into the tracked plant on the next run.
function inboundShoes(cam:CourtCamera,p:PlayerState,time:number,a:FootPose,feet:Foot[],speed:number) {
  if(p.id!=='amara_okafor')return
  const prior=inboundTurns.get(cam)
  inboundTurns.delete(cam)
  if(cam.getCameraMode?.()!=='sideline'||p.team!==1||p.z!==0||p.stun||p.down)return
  const inbound=p.actionId===EWebAction.InboundPass&&a.view==='front'&&a.dir===1&&
    speed<.05&&p.faceX>.5&&p.faceY<-.4
  const stage=inbound?0:p.actionSerial-(prior?.serial??0)
  if(!inbound){
    if(!prior||prior.index!==p.index||time<prior.time||time-prior.time>=.11||
       stage<prior.stage||stage>prior.stage+1)return
    const idle=stage===1&&p.actionId===EWebAction.Idle&&speed<.05&&p.faceY<0
    const leaving=(stage===2&&p.actionId===EWebAction.Walk||stage===3&&p.actionId===EWebAction.CallForBall)&&
      p.faceX<-.5&&p.vx<0&&a.dir===-1
    if(!idle&&!leaving)return
  }
  inboundTurns.set(cam,{index:p.index,serial:p.actionSerial-stage,stage,time})
  return feet.map((foot,i)=>{
    const leg=i?a.right:a.left,sign=i?1:-1
    const bend=leg[0]-(leg[2]+sign*5.625*a.twist)*.5
    const yaw=Math.sin(foot.yaw)*a.dir
    if(inbound&&(i||bend>-.8||yaw<.14))return foot
    const exit=stage>=2
    if(!inbound&&(!exit||a.view!=='side')){
      return sign*yaw>0?foot:{...foot,yaw:(exit?.46:.47)*sign*a.dir,profile:false}
    }
    if(exit&&(bend<1||foot.profile&&yaw>.14))return foot
    return {...foot,yaw:(exit?1.27:.47*sign)*a.dir,profile:exit}
  })
}

// A diagonal torso can turn before the planted shoe tracker catches up.
// Keep each visible sole on the same face as its loaded knee and leave
// travel, crossed steps and the following stride's contact history alone.
function quarterStance(a:JointPose & {action?: Action; quarter?: string; boardTurn?: string; clip?:string},
 p:PlayerState, frame:Frame, feet:Foot[], across:number) {
 // On a quarter-view backpedal the loaded knee faces the ball. An
 // airborne heel opening all the way to profile reads as a reversed toe.
 if(frame.diagonal && a.view!=='side' && frame.moving && feet[0].slide &&
    (a.action==='run' || a.action==='guard') && p.actionId>=EWebAction.Jog && p.actionId<=EWebAction.Sprint){
   const sign=Math.sign(across)
   return feet.map((foot,i)=>{
     const leg=i?a.right:a.left
     const bend=(leg[0]-(leg[2]+(i?1:-1)*5.4*a.twist)*.5)*a.dir
     const toe=sign*.42+.22*clamp(bend/7,-1,1)
     return {...foot,yaw:a.view==='back'?turn(Math.PI-toe):toe,profile:false}
   })
 }
 if(!frame.diagonal || a.view==='side' || a.boardTurn || a.clip==='LaidOut' || a.clip==='Posterized' ||
     a.left[2]>=a.right[2] || a.left[0]>=a.right[0] ||
    p.actionId===EWebAction.ShotGather || p.actionId===EWebAction.Jumper) return feet
 const brace=a.left[0]<-6 && a.right[0]>6 && a.left[2]<-5 && a.right[2]>5
 const elevated=p.z>.04 || a.left[3]<-9 || a.right[3]<-9
 const action=a.action??a.poseAction
 const running=action==='run'||action==='dribble'
 if(frame.moving || elevated){
   if(running || !brace || Math.min(a.left[3],a.right[3]) < -18) return feet
 }
 const rear=a.quarter?a.quarter.startsWith('torso_back'):a.view==='back'
 const toward=a.quarter?(a.quarter.endsWith('right') ? 1 : -1):Math.sign(across)
 return feet.map((foot,i)=>{
   const leg=i?a.right:a.left
   const side=i?1:-1
   const bend=side*(leg[0]-(leg[2]+side*5.4*a.twist)*.5)
   const toe=toward*.24+side*a.dir*(.29+.20*clamp(bend/5))
   const settled=action==='dribble'?toward*.39+.48*toe:toe
   const target=rear?turn(Math.PI-settled):settled
   // Ease from the tracked stride into the open stance as the dribble stops.
   const speed=action==='dribble'?Math.hypot(p.vx,p.vy):0
   const mix=clamp(speed/.85)
   const yaw=turn(target+turn(foot.yaw-target)*mix*mix*(3-2*mix))
   return {...foot,yaw,profile:mix>.5&&foot.profile}
 })
}

// Yaw is measured in the camera's ground plane from the viewer toward screen
// right. The body can look at the ball while each foot follows a different step.
export function trackFootwear(cam:CourtCamera,p:PlayerState,a:JointPose & {action?:Action},time:number,
  take?:{name:string;t:number},actor?:PlayerState,s?:MatchState){
 let players=history.get(cam)
 if(!players)history.set(cam,players=new Map())
 const last=players.get(p.index)
 const actionCam=cam.getCameraMode()==='2k'
 const prior=last?.id===p.id&&actionCam===last.actionCam&&time>=last.time&&time-last.time<.2?last:undefined
 // PumpStep owns the raised grip after the last dribble. Tracking runs
 // before its pose copy, so carry the same pickup through the fake.
 const grip=a as JointPose & {liveGather?:boolean;shotPocket?:[number,number]}
 const pocket=p.actionId===EWebAction.ShotGather ? !!grip.liveGather&&!!grip.shotPocket
   : p.actionId===EWebAction.PumpFake&&!!prior?.pocket
 // Receiving a pass can ask for the same pose twice in Action Cam.
 // The second draw must keep the first draw's elapsed time and ankle history.
 if(prior && time===prior.time && (a as Tracked)[footFrame]?.attitude===prior.attitude)return
 const v=viewMotion(cam,p.vx,p.vy),f=viewMotion(cam,p.faceX,p.faceY)
 const speed=Math.hypot(v.across,v.depth)
 const look=Math.atan2(f.across,f.depth), travel=Math.atan2(v.across,v.depth)
 const delta=turn(travel-look)
 const action=a.action??a.poseAction
 const defense=action==='guard'||action==='contest'
 const retreat=speed>1.4&&Math.cos(delta)<(prior?.feet[0].slide ? -.13 : -.34)
 const slide=defense||retreat
 const moving=speed>(prior?.moving ? .85 : 1.35)
 const root=viewMotion(cam,p.x,p.y)
 const run=action==='run'||action==='dribble'
 const flow=run?stridePelvis(a):undefined
 const feet:Foot[]=[]
 for(const [i,leg] of [a.left,a.right].entries()){
  const [kx,,x,y,angle]=leg
  const outside=(i?1:-1)*a.dir
  const across=x*a.dir
  const dir=Math.abs(across)>3?Math.sign(across):outside
  const leading=across*v.across>0
  const trailing=moving&&!leading
  const knee=clamp((kx-x)*a.dir/16,-1,1)
  const stagger=a.view==='back'&&action==='dribble'&&!pocket?(i?-5:-1.6):0
  const old=prior?.feet[prior.dir===a.dir?i:1-i]
  const groundX=root.across*42+across
  const groundY=root.depth*42
  const grounded=p.z<.04&&y+5*Math.cos(angle)>=stagger-.85
  const plant=grounded&&(!old||Math.hypot(groundX-old.groundX,groundY-old.groundY)<8)
  let yaw=look
  if(slide){
    // The defender keeps the loaded knee towards the ball. In a backpedal,
    // open the free foot at the hip instead of following a backwards ankle.
    const step=clamp((-y-5)/5)
    const lateral=Math.abs(v.across)/Math.max(1,speed)
    const kneeLine=clamp((kx-x)*a.dir/12,-1,1)
    if(retreat){
      // The whole stance opens on one side of the hips. In a crossover
      // the order of the two ankles swaps while this basis stays stable.
      const wide=Math.abs(f.across)
      const nearLine=clamp((wide-.3)/.55)
      const turnTo=clamp(delta,-1.32,1.32)
      const opening=clamp(.14+.16*lateral+.5*step-.11*nearLine)
      const bend=clamp((Math.abs(kx-x)-3)/14)
      const center=look+turnTo*opening
      yaw=center+clamp((grounded?.24:.11)*kneeLine+.09*dir*(1-bend),-.22,.22)
    }else{
      const open=Math.abs(Math.sin(delta))*.48
      yaw+=clamp(delta,-1.24,1.24)*(leading&&moving?open:.08)*lateral
      yaw+=dir*(leading&&moving?.28:.19)+.18*kneeLine
    }
  }else if(run&&moving){
    yaw+=delta*clamp((speed-.7)/1.85)
    const narrow=flow?.drive??0
    yaw+=(dir*.095+.08*knee)*(1-.72*narrow)
  }else yaw+=dir*.31+.15*knee
  if(old){
    const rate=clamp((time-prior!.time)*(grounded?5.3:11.8+5*(flow?.drive??0)),0,.79)
    yaw=old.plant&&plant?old.yaw:old.yaw+clamp(turn(yaw-old.yaw),-rate,rate)
  }
  // A square jumper plants both feet with the knees. At three-quarter
  // angles, stride yaw can otherwise draw one profile toe across the other
  // heel. Keep the pair on the same face through lift and landing.
  if(a.view!=='side'&&!p.lay&&!p.crossAge&&
     ((p.actionId===EWebAction.ShotGather&&action==='gather')||
      (p.actionId===EWebAction.Jumper&&action==='release'))){
    const toe=outside*.32+clamp(f.across,-1,1)*.12
    yaw=a.view==='back'?Math.PI-toe:toe
  }
  const profile=Math.abs(Math.cos(yaw))<(old?.profile ? .58 : .49)
  feet.push({yaw:turn(yaw),plant,groundX,groundY,profile,slide,trailing})
 }
 // Match quarterView's entry/exit angles even on kits without a quarter tile.
 const depth=Math.abs(f.depth)
 const diagonal=depth>=(prior?.diagonal ? .34:.41) && depth<=(prior?.diagonal ? .94:.90)
 // A catch facing away uses a rear shoe even when the inbound pass
 // briefly aimed the underlying plant at the sideline. Do not carry
 // that stale profile into a stride headed almost straight up the lane.
 const caught=action==='catch' && a.view==='back'
 const entry=prior?.caught && (feet.some(foot=>foot.profile) || a.right[3]>-10) ? prior.time : prior?.pickup
 const pickup=action==='dribble' && p.actionId===EWebAction.Dribble && entry!=null &&
   time-entry<.40 && !slide && a.view==='back' && f.depth<-.90 && v.depth<-.90*speed &&
   cam.getCameraMode()==='sideline' ? entry : undefined
 const right=cam.lens.matrixWorld.elements
 // A receiver can brake before retreating square to the basket. Keep
 // the planted facing through that reversal. A runner already at speed
 // who only turns to watch a pass keeps both feet on the stride line.
 const lane=p.team?-1:1
 const running=action==='run' && (p.actionId===EWebAction.Walk || p.actionId===EWebAction.Jog || p.actionId===EWebAction.Run)
 const eligible=!!s && p.team===s.team && (s.phase===PlayPhase.Carry || s.phase===PlayPhase.Pass) &&
   !s.stop && !s.ultimate && !s.oop && !s.blocked && (!running || s.owner!==p.index)
 const backing=eligible && !!actor && (running || action==='catch' && p.actionId===EWebAction.CatchBall ||
   action==='dribble' && p.actionId===EWebAction.Dribble) && !take && !p.air && p.z<.04 &&
   !p.stun && !p.down && !p.crossAge && !p.hold && !activeScreenTurn.has(a) &&
   (running && retreatStart(actor) || !!prior?.backing && actor.vx*lane<=1.1 && actor.faceX*lane>0)
 const real=backing && actor!==p ? viewMotion(cam,actor.faceX,actor.faceY):undefined
 const gait=real?Math.atan2(real.across,real.depth):look
 const attitude=shoeMotion(prior?.attitude,prior?time-prior.time:0,gait,travel,speed,backing?'guard':action,
   Math.atan2(right[2],right[0]),cam.project(p.x,p.y).y,p.z,p.air>0||p.z>.04,clamp((a.right[2]-a.left[2]-9)/19),
   p.actionId===EWebAction.Dunk_AlleyOop)
 if(take)attitude.turn=dunkHeading(take.name,take.t,look,a.dir)
 const stagger=a.view!=='back'?undefined:
   action==='dribble'&&!pocket&&speed<1.8&&p.z<.02?time:
   (action==='gather'||action==='pass')&&prior?.stagger!=null&&prior.dir===a.dir&&time-prior.stagger<.1?prior.stagger:undefined
 const plant=cutPlants.get(a)
 let cut
 if(plant) {
   const axis=viewMotion(cam,plant.dx,plant.dy)
   const change=turn(Math.atan2(axis.across,axis.depth)-look)
   // Open the outside shoe against the lane before taking weight.
   // Keep that heading throughout contact and close it only at toe-off.
   const u=clamp((plant.t-.955)/.18)*clamp((1.602-plant.t)/.147)
   const w=u*u*(3-2*u)
   cut={side:plant.side,open:-clamp(change*1.30,-1.1,1.1)*w,amount:w}
 }
 // Keep a receiver's shoes under the hips as they retreat toward a pass.
 // The lane-facing guide can point well across both the eyes and knees.
 // Follow the open stance until the first dribble has actually settled.
 let receive:Receiver|undefined
 const old=prior?.receive
 if(backing && action==='run' && !plant && !attitude.airborne) {
   // The visible heel, pad and floor mark already belong to the incoming
   // step. A catch may take over halfway through the same planted stance.
   const load=clamp((speed-2)/2.84)
   receive={look:gait,at:time,retreat:true,amount:Math.max(old?.amount??0,load*load*(3-2*load))}
 } else if(!plant && !take && !attitude.airborne && (action==='catch'||action==='dribble')) {
   const target=actor&&actor!==p?viewMotion(cam,actor.faceX,actor.faceY):undefined
   if(target && target.across*v.across+target.depth*v.depth<-.24*speed) {
     const amount=Math.max(old?.amount??0,clamp((speed-.78)/1.34))
     receive={look:Math.atan2(target.across,target.depth),at:time,amount,retreat:backing || old?.retreat}
   } else if(old && time-old.at<.28) {
     const stop=clamp((time-old.at-.15)/.13)
     receive={look:old.look,at:old.at,retreat:old.retreat,amount:Math.min(old.amount,1-stop*stop*(3-2*stop))}
   }
 }
 // A set bounce pass turns the torso before the outside foot leaves the
 // floor. Carry that foot's ground bearing until the player unloads it.
 let peel:Peel|undefined
 if(prior && actionCam && !plant && !take && !attitude.airborne && a.view==='back' &&
   (action==='gather'||action==='pass') && p.actionId===EWebAction.PassBounce && speed<.6) {
   if(prior.peel && time-prior.peel.at<.18)peel=prior.peel
   else if(prior.stagger===prior.time && prior.feet.every(f=>f.plant)) {
     const m=prior.attitude, start=m.display??m.heading
     const sign=-Math.sign(f.across)
     if(sign && Math.cos(start)<-.93 && sign*Math.sin(start)>-.20) {
       const yaw=start+sign*m.turnout*Math.cos(start)*clamp((a.right[2]-a.left[2])/14,-1,1)
       peel={at:prior.time,sign,yaw,camera:m.camera}
     }
   }
 }
 const eye=cam.lens.position
 const elevation=actionCam&&run&&a.view==='back'?Math.atan2(eye.y,Math.hypot(eye.x-p.x,eye.z-p.y)):undefined
 const frame={pocket,elevation,backing,peel,receive,moving,diagonal,id:p.id,time,dir:a.dir,feet,caught,pickup,actionCam,attitude,stagger,cut}
 const returning=p.id==='mina_takahashi'?returnShoes(cam,p,a,feet):
   p.id==='amara_okafor'?amaraShoes(cam,p,a,feet):undefined
 const display=returning??reboundShoes(cam,p,time,a,feet)??inboundShoes(cam,p,time,a,feet,speed)??(p.id==='camille_laurent'?postShoes(cam,p,time,a,feet):feet)
 const drawn=quarterStance(a,p,frame,display,f.across)
 Object.assign(a,{[footFrame]:drawn===feet?frame:{...frame,feet:drawn}})
 players.set(p.index,frame)
}

// Quick carries its player along a keyed path even when the reported
// velocity is zero. Preserve the actual support leg and court-space exit
// until trackFootwear projects the step into the current camera.
type CutPlant = {side:number;dx:number;dy:number;t:number}
const cutPlants=new WeakMap<FootPose,CutPlant>()
export function setCutPlant(a:FootPose,side:number,dx:number,dy:number,t:number) {
 cutPlants.set(a,{side,dx,dy,t})
}

// A stride toward the camera has a different ground line under each
// sneaker. It travels with the leg even when the drawing slots change.
const strideFloor=new WeakMap<Leg,number>()
export function adjustRearSole(a:FootPose,leg:Leg,base:Ground):Ground{
 const ground=rearSole(a,leg,base)
 if(ground.floor)strideFloor.set(leg,ground.floor)
 else strideFloor.delete(leg)
 return ground
}
function rearSole(a:FootPose,leg:Leg,base:Ground):Ground{
 // Carry the flat contact through the change of floor tracks. Let the
 // heel rise from its own ankle instead of teleporting to the back row.
 const frame=(a as Tracked)[footFrame]
 // A slow rear dribble sets the far foot a shoe-width behind. Transfer
 // that depth through the gathering step, even on a two-frame chest pass.
 if(frame?.stagger!=null&&(a.action==='gather'||a.action==='pass')&&a.view==='back'){
   const u=clamp((frame.time-frame.stagger)/.1)
   const offset=(leg===a.left?-1.6:-5)*(1-u*u*(3-2*u))
   return {...base,floor:base.floor+offset}
 }
 if(frame?.pickup!=null && a.action==='dribble' && a.view==='back' && leg===a.right){
   const t=clamp((frame.time-frame.pickup-.27)/.13), w=1-t*t*(3-2*t)
   const y=leg[3]+5*Math.cos(leg[4]), floor=clamp(y,base.floor,0)
   return {...base,floor:base.floor+(floor-base.floor)*w,lift:base.lift+(floor-y-base.lift)*w}
 }
 if(!frame||a.view!=='back'||leg[3]>=-8||a.action!=='run')return base
 const [, ,x,y,angle]=leg
 const t=clamp((-y-8)/13),blend=t*t*(3-2*t)
 const along=(leg===a.left?-1:1)*(2-1.2*blend),drop=5+blend*6
 return {x:x+along*Math.cos(angle)-drop*Math.sin(angle),floor:base.floor,lift:Math.max(0,-y-along*Math.sin(angle)-drop*Math.cos(angle)),width:6.2-2.6*blend}
}

const paths=new Map<string,Path2D>()
// In Action Cam the sock and sneaker share one image. A bent shin can
// rotate the flat sole onto its inside edge. Keep the floor point fixed,
// turn the shoe there, then rejoin the sock at the moved collar.
function squareSole(c:Ctx,side:number,knee:Point,end:Point,tile:Tile,width:number) {
 const img=tile.image,h=width*img.height/img.width
 const sx=(.4-tile.x)*width*-side,sy=(.987-tile.y)*h
 const dx=end[0]-knee[0],dy=end[1]-knee[1]
 const raw=Math.hypot(sx,sy),stretch=Math.hypot(dx,dy)/raw
 const angle=Math.atan2(dy,dx),source=Math.atan2(sy,sx)
 const inward=side*(angle-Math.atan2(sy,sx*stretch))
 if(inward<=0 || dy<=2)return false
 const weight=clamp((6+end[1])/5)
 if(!weight)return false
 const adjust=-side*Math.min(inward,.48)*weight
 const u=.43,v=.715
 const cx=(u-.4)*width*-side,cy=(v-.987)*h
 const along=(cx*sx+cy*sy)/raw*stretch,across=(cy*sx-cx*sy)/raw
 const pitch=angle+adjust
 const ax=dx+along*Math.cos(pitch)-across*Math.sin(pitch)
 const ay=dy+along*Math.sin(pitch)+across*Math.cos(pitch)
 c.save()
 c.translate(...knee)
 c.rotate(Math.atan2(ay,ax))
 c.scale(Math.hypot(ax,ay)/Math.hypot(sx+cx,sy+cy),1)
 c.rotate(-Math.atan2(sy+cy,sx+cx))
 c.scale(-side,1)
 c.drawImage(img,0,0,img.width,img.height*.735,-tile.x*width,-tile.y*h,width,h*.735)
 c.restore()
 c.save()
 c.translate(...end)
 c.rotate(pitch)
 c.scale(stretch,1)
 c.rotate(-source)
 c.scale(-side,1)
 c.drawImage(img,0,img.height*v,img.width,img.height*(1-v),-.4*width,cy,width,h*(1-v))
 c.restore()
 return true
}

// Track only the bend of this push. Each slot is the last painted foot
// in screen order, just as in shoePitch. Match through a crossing step
// before releasing the crease as the airborne ankle tucks.
type SoleRoll = ShoeMotion['painted'][number] & { pad?:number }
function padPitch(m:ShoeMotion,side:number,angle:number,bend:number) {
 const slot=side>0?1:0
 const now=m.painted[slot] as SoleRoll
 let prior=m.prior?.[slot] as SoleRoll|undefined
 const other=m.prior?.[1-slot] as SoleRoll|undefined
 if(prior&&other&&Math.hypot(prior.x-now.x,prior.y-now.y)>8&&
    Math.hypot(other.x-now.x,other.y-now.y)+5<Math.hypot(prior.x-now.x,prior.y-now.y))prior=other
 let pad=angle-bend
 if(prior?.pad!=null && m.dt>0 && m.dt<.075 && angle>.04){
   const swing=m.dt*11.8
   // On a fast landing the toe meets the ground first, then rolls onto
   // the pad. Keep that edge supported until the whole forefoot is down.
   pad=clamp(clamp(pad,prior.pad-swing,prior.pad+swing),0,angle)
 }
 now.pad=pad
 return pad
}

// Only a live cut changes the yaw between knee projection and painting.
// Reuse the same bearing for the floor oval, without advancing shoePitch.
function cutFacing(cut:NonNullable<Frame['cut']>,facing:number,across:number,side:number,knee:number,heel:number) {
 const brace=cut.side===side?clamp(((knee-heel)*across-2.5)/7.2):0
 const width=brace?Math.max(0,Math.asin(Math.abs(across))-.16):0
 return { yaw:facing+clamp(cut.open,-width,width)*brace, rest:cut.amount*brace }
}
function shoeScale(id:string,span:number,rest:number,amount:number,receive:number) {
 return (id==='amara'?1.07:id==='val'?.96:1)*(.78+.22*span*span+(.15-.11*span*span)*rest+.053*amount)*
   (1+receive*(.073+.17*(1-span)))
}
function shoeLook(frame:Frame,a:FootPose,side:number,angle:number) {
 const peel=frame.peel
 if(peel && side*a.dir===peel.sign && !frame.turned && !frame.feet[0].pivot) {
   const u=clamp((frame.time-peel.at-.009)/.162)
   const start=peel.yaw+turn(frame.attitude.camera-peel.camera)
   return start+turn(angle-start)*u*(2-u)
 }
 const carrier=frame.receive
 if(!carrier||frame.turned||frame.feet[0].pivot)return angle
 const width=clamp((a.right[2]-a.left[2])/14,-1,1)
 const look=carrier.look+.175*side*a.dir*Math.cos(carrier.look)*width
 return angle+carrier.amount*turn(look-angle)
}
const heelSeat=3.35, padCenter=4.32

// Horizontal distance from ankle seat to the pressure patch of a flat
// planted shoe. Use the same lengths and taper as the actual painting.
export function gatherPad(a:FootPose, side:number, placement?:number, oldYaw?:number) {
 const frame=(a as Tracked)[footFrame]
 if(!frame)return { offset:0,yaw:undefined }
 const display=frame.attitude.display
 let align:number|undefined
 let yaw=shoeLook(frame,a,side,paintedHeading(frame,side,a))
 if(placement !== undefined && placement > 0){
   // The free shoe turns toward its own outward stance while still clear.
   // The loaded shoe retains the common facing until the next real roll.
   const toe=frame.feet[side>0?1:0].yaw
   align=oldYaw??toe+side*a.dir*Math.cos(toe)*.29
   yaw+=placement*turn(align-yaw)
   const toes=frame.settlingToes??=[]
   toes[side>0?1:0]=yaw
 }
 frame.attitude.display=display
 const lateral=Math.sin(yaw)*a.dir, span=Math.abs(lateral)
 const id=expansionVariants[frame.id]?.folder??frame.id.split('_')[0]
 return {offset:shoeScale(id,span,0,0,0)*(.94+.06*span)*lateral*(heelSeat+padCenter),yaw:align}
}


// The ground oval follows the heel and pad of the actual painted shoe.
// During a roll only the metatarsals touch. On a level stride keep the
// existing oval unless the nominal offset points behind the heel.
export function cutContact(a:FootPose,side:-1|1,ground:Ground):Ground {
 const frame=(a as Tracked)[footFrame], cut=frame?.cut
 if(!frame||frame.feet[side===1?1:0].pivot)return ground
 const amount=cut?.side===side?cut.amount:0
 const receive=frame.receive?.amount??0
 if(!amount&&(frame.pressure||frame.turned||frame.attitude.airborne||
    frame.attitude.height*8+ground.lift*.24>=1||frame.attitude.turn!=null))return ground
 const leg=side===1?a.right:a.left
 if(activeScreenTurn.has(a)||landingRoll(leg)!=null)return ground
 // Reading a floor disc must not advance the next yaw sample.
 const display=frame.attitude.display
 const facing=shoeLook(frame,a,side,paintedHeading(frame,side,a))
 frame.attitude.display=display
 const turn=cut&&amount?cutFacing(cut,facing,Math.sin(facing)*a.dir,side,leg[0],leg[2]):undefined
 const lateral=Math.sin(turn?.yaw??facing)*a.dir, span=Math.abs(lateral)
 const reversed=clamp(((leg[2]-ground.x)*lateral-.4)/1.12)
 // Looking down the lane the sole is narrow. Even a slight toe angle
 // can leave the old profile-sized contact visibly outside its heel.
 const narrow=clamp((.61-span)/.34)*clamp(1-ground.lift/1.18)
 const match=Math.max(padWeight(frame,a),reversed,narrow)
 if(!amount&&!match)return ground
 const id=expansionVariants[frame.id]?.folder??frame.id.split('_')[0]
 if(!palettes[id])return ground
 const rest=turn?.rest??0
 const k=shoeScale(id,span,rest,cut?.amount??0,receive)
 const offset=k*(.94+.06*span)*lateral
 const flat=leg[2]+offset*heelSeat
 const push=amount||receivingRoll(a,leg,side,lateral,frame)*clamp(1-ground.lift/1.9)
 const center=flat+offset*padCenter
 const radius=k*(3.24+2.8*span*(1-rest))
 const profile=soleProfile(span,0)
 const half=.5*k*(.94+.06*span)*(profile.toeEdge-profile.heelEdge)
 const width=ground.width+(Math.min(ground.width,half)-ground.width)*narrow
 const base=ground.x+(flat-ground.x)*match
 return {...ground,x:base+(center-base)*push,
   width:width+((amount?radius:k*(3.6+span))-width)*push}
}

// Allow the toe to bear weight through the last part of a braked
// dribble step, even as the shoe profile blends back into the run.
function padWeight(frame:Frame,a:FootPose) {
 const amount=frame.receive?.amount??0
 return frame.receive?.retreat && a.action==='dribble'?clamp(amount/.42):amount
}

function receivingRoll(a:FootPose,leg:Leg,side:number,lateral:number,frame:Frame) {
 const amount=padWeight(frame,a)
 if(!amount)return 0
 const other=side<0?a.right:a.left
 // A rear-view stride has a separate floor under the far ankle.
 // Its stagger is not a lift. Release the heel as that sole settles.
 // A pivot may still be loaded when the free shoe rejoins the running
 // arc. Continue its push from the free ankle until the pad lifts too.
 const release=frame.receive?.retreat && a.action==='dribble'
 const lift=turnFeet.has(leg)?turnFeet.get(other)?.lift??(release?-5-other[3]:0):0
 const load=release ? .74*amount : amount
 return load*clamp((other[2]-leg[2])*lateral/10)*clamp((lift-.18)/4.5)
}

export function drawFootwear(c:Ctx,a:FootPose,side:number,knee:Point,end:Point,hero:string,tile:Tile,width:number,hip:Point,paintedRight?:boolean,join?:LegInk):boolean{
 const frame=(a as Tracked)[footFrame]
 const foot=frame?.feet[side===1?1:0]
 if(!foot && a.action==='dunk'){
   // Action Cam uses a combined calf/sneaker tile. Keep its original
   // colors, but articulate the shoe separately from the folded shin.
   const [kx,ky,x,y]=side===1?a.right:a.left
   const w=clamp((-y-5)/9)
   if(!w)return false
   const img=tile.image,h=width*img.height/img.width
   const u=.45,v=.746
   const dx=end[0]-knee[0],dy=end[1]-knee[1]
   const sx=(.4-tile.x)*width*-side,sy=(.987-tile.y)*h
   const stretch=Math.hypot(dx,dy)/Math.hypot(sx,sy)
   const ratio=(v-tile.y)/(.987-tile.y)
   const ax=knee[0]+dx*ratio,ay=knee[1]+dy*ratio
   const px=ax+w*(x-ax),py=ay+w*(y-ay)
   const source=Math.atan2((v-tile.y)*h,(u-tile.x)*width*-side)
   const turn=Math.atan2(py-knee[1],px-knee[0])-source
   c.save()
   c.translate(...knee)
   c.rotate(Math.atan2(py-knee[1],px-knee[0]))
   c.scale(Math.hypot(px-knee[0],py-knee[1])/Math.hypot((v-tile.y)*h,(u-tile.x)*width),1)
   c.rotate(-source)
   c.scale(-side,1)
   c.drawImage(img,0,0,img.width,img.height*.772,-tile.x*width,-tile.y*h,width,h*.772)
   c.restore()
   c.save()
   c.translate(px,py)
   c.rotate((1-w)*turn+w*.56*Math.atan2(kx-x,Math.max(1,y-ky)))
   c.scale(-side,stretch+(.8-stretch)*w)
   c.drawImage(img,0,img.height*.705,img.width,img.height*.295,-u*width,(.705-v)*h,width,h*.295)
   c.restore()
   return true
 }
 if(!foot && a.view!=='side' && (a.action==='catch'||a.action==='dribble'))return squareSole(c,side,knee,end,tile,width)
 if(!foot||!frame)return false
 const spec=expansionVariants[hero]
 const id=spec?.folder??hero.split('_')[0]
 if(!palettes[id])return false
 const leg=side===1?a.right:a.left
 const facing=shoeLook(frame,a,side,paintedHeading(frame,side,a))
 const cut=frame.cut
 // A back view sees the flexion as shin overlap. Preserve the
 // foreshortened toe when the projected shin stays over its heel.
 const across=Math.sin(facing)*a.dir
 const turn=cut&&cutFacing(cut,facing,across,side,knee[0],leg[2])
 const rest=turn?.rest??0, yaw=turn?.yaw??facing
 const lateral=Math.sin(yaw)*a.dir, depth=Math.cos(yaw)
 const span=Math.abs(lateral), aim=Math.sign(lateral)||side
 const profile=span>.62, back=depth<0
 const x=leg[2]*aim
 const receive=frame.receive?.amount??0
 const k=shoeScale(id,span,rest,cut?.amount??0,receive)
 const roll=landingRoll(leg)
 // A last-moment plant adjustment may replace the sole of a mirrored
 // drawing. Trust the final contact height in that case.
 const held=turnFeet.get(leg)
 const plane=held?.floor??strideFloor.get(leg)??0
 const lift=plane-end[1]
 const pressure=frame.pressure??0
 const articulation=shoePitch(frame.attitude,a,side,leg,lateral,-lift,foot.slide,roll,pressure)
 const clearance=Math.max(0,(frame.attitude.floor-(a.y??frame.attitude.floor))/(a.scale??1))
 const weight=Math.min(articulation.free,clamp((clearance+lift)/4))*(1-.85*pressure)
 // Let the ankle continue its roll while the forefoot stays on the wood.
 // At takeoff the toe unfolds into the airborne pitch. On a landing the
 // same transfer runs backwards before the heel settles.
 // A one-foot launch often has the other knee tucked before the jump
 // clock begins. A high trailing sole can't support the shared push.
 const loaded=clamp(1-clearance/8.2)*clamp(1-Math.max(0,lift)/(1.9+3.4*pressure))
 const rock=receivingRoll(a,leg,side,lateral,frame)
 const brace=receive*clamp(((knee[0]-leg[2])*lateral-.85)/6)
 const settle=clamp((lift-.3)/6.3)
 const swing=receive*settle*settle*(3-2*settle)
 const bend=clamp((leg[2]-knee[0])*lateral/9)
 const fall=(.41+.14*bend-articulation.pitch)*swing
 // A planted heel may already be pitched by the outgoing run.
 // Drive one total angle through the transition into the dribble.
 // As the heel comes up, show the rubber beneath the cuff. Blend back
 // into the pass pose before this grounded bearing is released.
 const peel=frame.peel
 const release=peel && peel.sign===side*a.dir ?
   clamp(lift/2.8)*clamp((peel.at+.18-frame.time)/.095):0
 const press=Math.max(.24*brace,.51*rock)
 const weightOnPad=padWeight(frame,a)
 const flexion=(release>0?Math.max(.26*release,articulation.pitch):articulation.pitch)+fall+Math.max(0,press-articulation.pitch)*loaded*weightOnPad
 const dorsiflex=Math.max(0,flexion)*span*loaded
 // An advancing foot can clear its own floor even when its projected
 // sole is still below the far foot. Measure the clearance in that plane.
 const advancing=a.action==='cross'||a.action==='dribble'||a.action==='run'
 const lead=cut&&cut.side!==side&&back?cut.amount*(1-span*span):0
 const freeStep=advancing&&roll==null&&!frame.attitude.airborne?
   clamp((lift-.18)/(2.32-1.19*lead))*Math.max(lead,clamp((x-4)/10)):0
 const float=Math.max(0,.264-flexion)*freeStep*freeStep*(3-2*freeStep)
 const angle=(flexion+float)*span
 const pitch=padPitch(frame.attitude,side*a.dir,angle,dorsiflex)
 const scale=aim*(.94+.06*span)
 // Straight on, the toe stays down as the tongue rises. From behind,
 // the heel peels up to expose the tread instead of flattening the boot.
 const slope=Math.max(0,Math.sin(flexion+float))
 const forward=Math.max(slope*weight,Math.min(slope,.56*articulation.footLoad))*depth
 const drop=(4.95+2.05*pressure)*Math.max(0,forward)+2.86*rest*Math.max(depth,0)
 const reveal=Math.max((6.3+1.05*pressure)*Math.max(0,-forward)*(1-.9*span*span),
   lead*clamp((lift-.12)/1.49)*1.35,back?release*(1-span)*1.5:0,back?swing*(1.55+.9*(1-span)):0)
 const sole=soleProfile(span,drop)
 const anchor=pitch>0?sole.outside:sole.inside
 const sin=Math.sin(pitch),cos=Math.cos(pitch)
 const support=Math.max(0,anchor*sin-sole.bevel*cos,sole.toeEdge*sin-(1.08+sole.bevel)*cos,
   sole.heelEdge*sin-(.91+sole.bevel)*cos)+drop*cos
 // Keep the contact patch still while the heel rolls. Once clear, the
 // ankle carries the whole shoe instead of orbiting a virtual floor point.
 const offset=-(anchor*(1-cos)+(pressure?(1-weight)*drop*sin:0))/Math.max(.1,cos)
 const seatX=-heelSeat*span
 if(!foot.pivot&&!activeScreenTurn.has(a)&&roll==null)end=[leg[2]-k*scale*seatX,end[1]]
 const project=(u:number,v:number):Point=>[end[0]+k*scale*((u-offset)*cos-v*sin),end[1]+k*(u*sin+v*cos-support-.28)]
 const collar=project(seatX,-6.1)
 const dxSeat=leg[2]-collar[0]
 const carryX=dxSeat*weight
 const limit=Math.max(0,clearance+lift)-Math.max(0,reveal*cos-2*span*sin-support)*k
 const stride=held&&clearance<1.5
 const carryY=Math.min(stride?0:(leg[3]+plane-collar[1])*weight,limit)
 end=[end[0]+carryX,end[1]+carryY]
 collar[0]+=carryX
 collar[1]+=carryY
 const tension=a.action==='run'?clamp((span-.58)/.35)*Math.max(0,Math.hypot(leg[0]-collar[0],leg[1]-collar[1])-21.65):0
 const seat=1.45*Math.tanh(tension/1.6)
 const ankle=seat?project(seatX+seat,-6.1):collar
 const flow=stridePelvis(a)
 // Keep the contact patch on the floor as the heel leaves. Rotate the
 // instep about the metatarsals, relax it once the shoe leaves the ground.
 const hinge=2.64*span
 const push=clamp(((knee[0]-leg[2])*across-4.35)/10.6)
 const leanOver=a.action==='cross'?push:0
 const strideFlex=flow&&profile&&!foot.slide?forefootFlex(a,x,lift,pitch)*(1-weight):0
 const flex=Math.max(strideFlex,(angle-pitch)*1.05,(span+.85*(1-span)*rest)*loaded*.554*leanOver)
 if(flex>0){
   const u=seatX+seat-hinge
   const pivot=project(hinge,0)
   const tilt=pitch+flex
   ankle[0]=pivot[0]+k*scale*(u*Math.cos(tilt)+6.1*Math.sin(tilt))
   ankle[1]=pivot[1]+k*(u*Math.sin(tilt)-6.1*Math.cos(tilt))
 }
 // As the other leg opens, keep the support knee on the toe side of
 // the painted hip-to-collar line without moving the planted shoe.
 if (side === 1 && profile && lateral > .85 && a.view === 'front' &&
     (a.action === 'catch' || a.action === 'dribble') && a.left[0] < -8 && a.left[2] < -7 && end[1] > -19) {
   const [hx,hy] = hip
   const dx = ankle[0]-hx, dy = ankle[1]-hy
   if (dy > 10 && dx > 0) {
     const d = Math.hypot(dx,dy)
     const bend = ((knee[0]-hx)*dy-(knee[1]-hy)*dx)/d
     if (bend < 1.45) {
       const along = ((knee[0]-hx)*dx+(knee[1]-hy)*dy)/d
       const mid = along+clamp((1.45-bend)/4.5)*(.475*d-along)
       knee[0] = hx+(dx*mid+dy*1.45)/d
       knee[1] = hy+(dy*mid-dx*1.45)/d
     }
   }
 }
 // On a wide catch, keep the loaded knee on the toe side of the painted hip-to-ankle line.
 if (side === -1 && lateral > .55 && a.view === 'front' && a.action === 'catch' &&
     leg[0] < -12 && leg[2] < -14 && end[1] > -2.4 && Math.abs(leg[4]) < .1 && a.right[4] < -.2) {
   const [hx,hy] = hip
   const dx = ankle[0]-hx, dy = ankle[1]-hy, d = Math.hypot(dx,dy)
   if (dx < -8 && dy > 18) {
     const bend = ((knee[0]-hx)*dy-(knee[1]-hy)*dx)/d
     if (bend < 0) {
       const mid = d*.49
       knee[0] = hx+(dx*mid+dy*.95)/d
       knee[1] = hy+(dy*mid-dx*.95)/d
     }
   }
 }

 const source=(a as Tracked)[keyedSource]??a
 const sourceLeg=side===1?source.right:source.left
 if(id==='dani')betweenKnee(sourceLeg,knee,ankle,side,a.hip,a.twist,lateral)
 guardKnee(a,side,knee,ankle,lateral,hero)
 if(id==='mina'&&side<0)minaKnee(sourceLeg,knee,ankle,a.hip,a.twist,lateral)
 denialKnee(source,side,knee,ankle,lateral,hero)
 if (id==='dani' && side===-1) standKnee(sourceLeg,knee,ankle,a.hip,a.twist,lateral)
 if(a.action==='run'||(side===1&&profile&&aim===1&&end[1]<-4&&amaraSwing.has(leg))){
   const dx=knee[0]-ankle[0],dy=knee[1]-ankle[1],d=Math.hypot(dx,dy)
   if(d>21.65){
     const hx=side*(spec?.width??(id==='val'?24:id==='amara'?25.5:id==='dani'?23:22.5))*.225*a.twist,hy=a.hip+1
     const thigh=Math.hypot(knee[0]-hx,knee[1]-hy)
     const upper=profile?thigh:Math.max(22,thigh)
     const ax=ankle[0]-hx,ay=ankle[1]-hy,h=Math.hypot(ax,ay)
     const lower=Math.max(h-upper,21.65+.4*Math.tanh((d-21.65)/.4))
     const px=ankle[0]+dx*lower/d,py=ankle[1]+dy*lower/d
     if(Math.hypot(px-hx,py-hy)<=upper){
       knee[0]=px;knee[1]=py
     }else if(h>.01){
       const mid=(upper*upper-lower*lower+h*h)/(2*h)
       const pole=ax*(leg[1]-hy)-ay*(leg[0]-hx)<0?-1:1
       const bend=pole*Math.sqrt(Math.max(0,upper*upper-mid*mid))
       knee[0]=hx+(ax*mid-ay*bend)/h;knee[1]=hy+(ay*mid+ax*bend)/h
     }
   }
 }
 if(flow&&profile&&!foot.slide&&Math.abs(lateral)>.73)alignStrideKnee(hip,knee,ankle,aim)
 if(foot.pivot)fitPivotKnee(hip,knee,ankle,a.view==='side' && profile && lateral>.8)
 // Clip only the old shoe. The source sock, seam and alternate leg remain.
 const h=width*tile.image.height/tile.image.width
 const sx=(.36-tile.x)*width*-side,sy=(.702-tile.y)*h
 const vx=ankle[0]-knee[0],vy=ankle[1]-knee[1]
 c.save()
 c.translate(...knee)
 c.rotate(Math.atan2(vy,vx))
 c.scale(Math.hypot(vx,vy)/Math.hypot(sx,sy),1)
 c.rotate(-Math.atan2(sy,sx))
 c.scale(-side,1)
 const sock=['ish','mina','dani','camille','jiyeon','luana','saran','jade','nadege','kira','roxy','soraia'].includes(id)
 if(sock){
   c.drawImage(tile.image,0,0,tile.image.width,tile.image.height*.58,-tile.x*width,-tile.y*h,width,h*.505)
   // Dani's old tongue starts just below the sock. End the crop
   // above the ink so the articulated collar is the only dark edge.
   c.drawImage(tile.image,0,tile.image.height*.58,tile.image.width,tile.image.height*(id==='dani'?.103:.124),-tile.x*width,(.50-tile.y)*h,width,h*.204)
 }else c.drawImage(tile.image,0,0,tile.image.width,tile.image.height*.704,-tile.x*width,-tile.y*h,width,h*.704)
 join?.shin(c,ankle,sock)
 c.restore()
 // Only a forward stride marked on the final leg can roll into the
 // rear outsole. Receiving pivots and ordinary deliveries retain their
 // own art. The continuity pass may have copied the tagged leg.
 const strideStep=frame.actionCam&&back&&a.view==='back'&&(a.action==='run'||a.action==='dribble')&&
   !frame.attitude.airborne&&!frame.attitude.backstep&&!foot.pivot&&!foot.slide&&!frame.cut&&!pressure&&
   !frame.turned&&!activeScreenTurn.has(a)&&(!frame.receive||frame.receive.retreat)&&roll==null
   ? runShoe(leg)??runShoe(sourceLeg) : undefined
 const running=runPlate(strideStep,frame.elevation,span,Math.min(lift,plane-end[1])/k,
   clamp((knee[0]-ankle[0])*aim/6,-1,1),receive)
 study?.feet.set(leg, { knee: [knee[0],knee[1]], ankle, pitch, yaw, span,
   pad:project(4.32*span,drop), toe:project(sole.outside,drop-sole.bevel), heel:project(sole.inside,drop-sole.bevel) })
 const [main,trim,light,shadow]=palettes[id]
 c.save();c.lineCap=c.lineJoin='round'
 c.translate(...project(0,0));c.scale(k*scale,k);c.rotate(pitch)
 if(flex>0){
   c.save()
   c.translate(hinge,0);c.rotate(flex);c.translate(-hinge,0)
 }
 function shape(d:string,col:string|null,stroke=0,line=ink){
 let p=paths.get(d)
 if(!p){p=new Path2D(d);paths.set(d,p)}
 if(col){c.fillStyle=col;c.fill(p)}
 if(stroke){c.strokeStyle=line;c.lineWidth=stroke;c.stroke(p)}
 }
 // A separate cuff overlaps the ankle inside the high-top. Keep the long
 // red and shorter dark sock tied to Val's left/right as she turns.
 c.save()
 const ax=seatX+seat,ay=-6.1
 const right=paintedRight??(side*a.dir===(a.view==='back'?1:-1))
 const dx=knee[0]-ankle[0],dy=knee[1]-ankle[1]
 // Extend the last band of the source sock down into the shoe. The
 // rim of the open heel cup is painted over this, never against its edge.
 const axis=-pitch-flex+Math.atan2(dx/scale,-dy)
 const lean=Math.sin(axis)
 const sleeve=width/(Math.abs(scale)*k)
 const reflect=-side*aim
 const mid=ax+lean*1.28+reflect*.073*sleeve
 const high=ay-1.32*Math.cos(axis)
 const seam=reflect*sleeve*.93
 c.save()
 if(id==='dani') {
   // Continue the final band along the same axis as the painted shin.
   const img=tile.image
   c.translate(ax,ay);c.rotate(axis);c.scale(reflect,1)
   c.drawImage(img,0,img.height*.659,img.width,img.height*.025,-.36*sleeve,-.16,sleeve,2.95)
 }else c.transform(seam,.33*lean*seam,ax-.26*lean-mid,-3.16-high,mid,high)
 if(id==='val'||id==='amara'){
   c.fillStyle=id==='val'?(right?'#d4131c':'#31091e'):'#123c31'
   c.fillRect(-.224,0,.45,1)
 }else if(id!=='dani'){
   const img=tile.image
   c.drawImage(img,0,img.height*.663,img.width,img.height*.033,-.434,0,1,1)
 }
 c.restore()
 c.translate(ax,ay);c.rotate(axis)
 if(id==='val'){
 const length=Math.min(right?8.8:7.6,Math.hypot(dx,dy)*.62)
 c.scale(1,length/8)
 shape('M-1.57 1L-1.87 -6.8L-2.04 -7.8Q0 -7.38 2.04 -7.8L1.87 -6.8L1.57 1Z',right?'#d4131c':'#31091e',.32)
 shape('M-1.9 -7.45Q0 -7.05 1.9 -7.45L1.82 -6.8Q0 -6.42 -1.82 -6.8Z',light)
 shape('M-1.81 -6.62Q0 -6.2 1.81 -6.62L1.8 -6.03Q0 -5.65 -1.8 -6.03Z',ink)
 shape('M-1.78 -5.91Q0 -5.55 1.78 -5.91L1.76 -5.49Q0 -5.12 -1.76 -5.49Z',light)
 shape('M-1.62 -5.4L-1.05 -4.9L-.58 0L-1.55 0Z',shadow)
 }else if(id==='amara'){
 shape('M-1.5 1L-1.65 -3.68L1.62 -3.68L1.5 1Z','#123c31')
 shape('M-.71 -3.55L-.71 -.45',null,.22,gold)
 }
 c.restore()
 if(flex>0)c.restore()
 const turning=frame.actionCam&&!cut&&(a.action==='cross'||!!peel||!!frame.receive?.retreat)
 // The heel counter shortens into the same ankle as its underside
 // becomes visible. Leave the physical ankle and calf socket in place.
 if(running && running.height>.01){
   const rise=Math.min(4.1,running.height*.40)
   const narrow=Math.min(.35,running.rock*Math.min(.22,running.height*.06)+running.height*.032)
   c.save()
   c.translate(seatX*narrow,-rise)
   c.scale(1-narrow,1-rise/6.1)
 }
 drawSneaker(c,id,main,trim,light,shadow,span,back,drop,running?reveal*(1-running.amount):reveal,lean,seat,flex,hinge,sole,
   rest*Math.max(0,depth),receive,rock*loaded,turning)
 if(running && running.height>.01){
   c.restore()
   drawRunnerTread(c,running,id==='dani'?trim:shadow,light)
 }
 c.restore()
 return true
}







// Correct the drawn toe without changing the next stride yaw history.
export function openGuardFeet(a: Tracked) {
  const frame = a[footFrame];
  if (!frame)
    return;
  a[footFrame] = { ...frame, feet: frame.feet.map((foot, i) => {
      const side = i ? 1 : -1, leg = i ? a.right : a.left;
      if (Math.cos(foot.yaw) > -.40 || side * Math.sin(foot.yaw) * a.dir >= 0 || side * leg[0] < 8 ||
        side * (leg[0] - (5.4 * side * a.twist + leg[2]) * .5) < .3)
        return foot;
      return { ...foot, yaw: -foot.yaw };
    }) };
}
