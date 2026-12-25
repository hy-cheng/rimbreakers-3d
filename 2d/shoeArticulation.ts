import type { Action } from './poseBlend'
import type { Leg } from './body'
import { clamp } from './ink'

const angle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
function smooth(t:number) {
  const u=clamp(t)
  return u*u*(3-2*u)
}

type Roll={x:number;y:number;pitch:number;free:number;root:number}
export interface ShoeMotion {
  heading:number
  previous?:number
  display?:number
  turn?:number
  pushed?:boolean
  camera:number
  turnout:number
  drive:number
  backstep:boolean
  floor:number
  height:number
  rise:number
  airborne:boolean
  lob:boolean
  dt:number
  prior?:Roll[]
  painted:Roll[]
}

// Steering comes from one ground-plane axis per player. Looking behind while
// running must not send one foot around the back and its mate around the front.
// A defender sliding on the balls of the feet still faces the action.
export function shoeMotion(
  prior:ShoeMotion|undefined,dt:number,look:number,travel:number,speed:number,action:Action,
  camera:number,floor:number,height:number,jumping:boolean,wide:number,lob:boolean
):ShoeMotion {
  const turn=angle(travel-look)
  // Retain a defensive backpedal when the movement label changes at jogging
  // speed. A runner who only turns to look over a shoulder keeps running.
  const backstep=action==='guard'||action==='contest'||
    (action==='run'&&!!prior?.backstep&&Math.cos(turn)<-.1)
  const drive=backstep?0:action==='run'?smooth((speed-1.55)/2.45):
    action==='dribble'?smooth((speed-1.05)/2.55):
    action==='release'&&height<.015 ? .34*smooth((speed-1.7)/2.85) : 0
  const across=Math.abs(Math.sin(look))
  const shift=backstep ? .16*smooth((speed-.7)/2)*Math.sin(turn) : 0
  const target=drive>=1?travel:look+drive*turn+shift
  // Carry a prior ground direction through a turn of the camera. Only the
  // athlete's own change of direction consumes a step of the turn.
  const start=prior?(prior.display??prior.heading)+angle(camera-prior.camera):target
  const delta=angle(target-start)
  const maxTurn=dt*(lob?15:7.2+5.3*drive+2.6*clamp(speed/4))
  const heading=angle(start+clamp(delta,-maxTurn,maxTurn))
  const open=backstep ? .245 : jumping ? .12 : .17
  const flare=(open+.085*wide)*(1-.73*drive)*(1-.42*across)
  const turnout=prior?prior.turnout+(flare-prior.turnout)*clamp(dt*17):flare
  const velocity=prior&&dt>0?(height-prior.height)/dt:0
  const rise=prior?prior.rise+(clamp(velocity/4,-1,1)-prior.rise)*clamp(dt*22):0
  const airborne=jumping||height>.025||!!prior?.airborne&&height>.003
  return {heading,camera,turnout,drive,backstep,floor,height,rise,airborne,lob,dt,
    pushed:action==='release'&&prior?.pushed,
    previous:prior?start:undefined,prior:prior?.painted,painted:[]}
}

// The simulation faces the rim for an entire finish. Follow the keyed
// hip rotation on the three finishes that turn the legs away from it.
export function dunkHeading(name:string,t:number,look:number,dir:number) {
  if(name==='Spin_360')return look-dir*Math.PI*2*clamp((t-.28)/.4)
  if(name!=='Reverse_Two'&&name!=='Power_Drop_Step')return
  // In the trailing camera turn past the heel first. Through the side
  // camera a reverse crosses the toe line instead.
  const back=Math.cos(look)<0
  const swept=Math.min(Math.PI,Math.abs(look)+Math.PI-.72,2*Math.PI-Math.abs(look)-.72)
  const phase=name==='Reverse_Two'?smooth((t-.16)/.26):1-smooth((t-.14)/.28)
  return look+dir*(back?1:-1)*swept*phase
}

// On a lob the receiver spots the ball over one shoulder. Use the bend of
// the supporting legs, which turn through the catch before the head does.
export function lobHeading(a:{view:string;twist:number;hip:number;dir:number;left:Leg;right:Leg},m:ShoeMotion) {
  const z=m.height
  if(a.view==='back'&&z<=.04)return
  const bend=(leg:Leg,hx:number)=>{
    const dx=leg[2]-hx,dy=leg[3]-a.hip-1
    return ((leg[0]-hx)*dy-(leg[1]-a.hip-1)*dx)/Math.max(5,Math.hypot(dx,dy))
  }
  const w=5.35*a.twist
  const left=bend(a.left,-w),right=bend(a.right,w)
  // The shoulders can reach profile while the legs are still split front-on.
  // Wait for the trailing knee to tuck in before turning both shoes across.
  const split=smooth((Math.min(-left,right)-1.25)/6.75)
  if(a.view==='side'&&z>.04){
    const near=Math.cos(m.previous??m.heading)<0?-1:1
    return a.dir*(Math.PI*.5-near*1.51*split)
  }
  const across=.94*Math.tanh((left+right)/16)*a.dir*(1-.85*split)
  const toe=Math.asin(across)
  return a.view==='back'?Math.PI-toe:toe
}

// Turning a foot outward shifts it toward its own side of the image both
// when facing the viewer and when facing away. Converge on the running line
// during a crossover, even as the ankles pass one another.
export function shoeHeading(m:ShoeMotion,side:number,dir:number,separation:number,left?:number,right?:number) {
  let heading=m.heading
  if(left!=null&&right!=null){
    // A keyed pivot can replace an entire stride drawing at once. Carry the
    // centre direction around the turn so neither toe jumps across a heel.
    const split=angle(right-left)
    const target=left+.5*split
    const limit=(m.turn==null?15:20)*m.dt
    heading=m.previous==null?target:m.previous+clamp(angle(target-m.previous),-limit,limit)
  }
  m.display=heading
  return heading+side*dir*m.turnout*Math.cos(heading)*clamp(separation/14,-1,1)
}

type Body={dir:number;y?:number;scale?:number;action?:Action;left:Leg;right:Leg}
export function shoePitch(m:ShoeMotion,a:Body,side:number,leg:Leg,lateral:number,endY:number,sliding:boolean,roll?:number,pressure=0) {
  const [kx,ky,x,y,angle]=leg
  const lift=Math.max(0,-endY)
  const local=Math.max(lift,-5-y)
  const root=a.y==null||!a.scale?m.height*34:(m.floor-a.y)/a.scale
  // The illustrated jumper has a continuous rise even when the underlying
  // shot state skips directly to its peak. Read velocity from that rise.
  const lastRoot=m.prior?.[0]?.root??m.prior?.[1]?.root
  const rise=m.pushed&&lastRoot!=null&&m.dt>0?clamp((root-lastRoot)/(m.dt*120),-1,1):m.rise
  const free=m.airborne||a.action==='dunk'||a.action==='block'||a.action==='rebound'||a.action==='release'
  // A rim hang lowers the body root before the legs drop out of the tuck.
  // A planted step still has one ankle at floor height.
  const tuck=a.action==='dunk'?Math.max(0,-6-Math.max(a.left[3],a.right[3])):0
  const jump=free?smooth((root+tuck)/(m.pushed?6.5:11)):0
  const aim=Math.sign(lateral)||1
  const across=Math.abs(lateral)
  const bend=Math.atan2((kx-x)*lateral,Math.max(1,y-ky))
  const trailing=clamp((-x*lateral-6)/16)
  const recovery=smooth((local-.4)/7)
  const moving=a.action==='run'||a.action==='dribble'
  const shuffle=m.backstep||sliding&&m.drive<.45
  const drive=moving&&!shuffle?trailing:0
  const rollOff=drive*(.36+.14*recovery)
  const planted=roll??clamp(1.14*angle*aim*across+rollOff,-.18,shuffle ? .21 : .58)
  const swing=clamp(.07+.51*bend+.15*recovery+.15*drive+.14*(1-across),-.22,1.05)
  const step=planted+(swing-planted)*recovery
  // Extension lags the bent knee. The trailing instep continues the line
  // of the calf at lift, then unwinds as the forefoot approaches the floor.
  const dip=clamp(.41+.39*bend+.13*recovery+.09*rise+.05*trailing,.24,1.15)
  // Between the last push and free flight, keep the foot pointed.
  const footLoad=m.pushed?pressure+((rise<0 ? .66 : 1)-pressure)*smooth(root/2.5):0
  const base=footLoad>0?Math.max(step,footLoad*.56):step
  let pitch=base+(dip-base)*jump
  let carry=Math.max(jump,recovery)
  const slot=side*a.dir>0?1:0
  // Preserve the same physical ankle across a change of drawing slots.
  // The previous sample contains numbers only, never a chain of poses.
  const px=x*a.dir
  let prev=m.prior?.[slot]
  const other=m.prior?.[1-slot]
  if(prev&&other&&Math.abs(prev.x-px)+Math.abs(prev.y-y)>8 &&
     Math.hypot(other.x-px,other.y-y)+5<Math.hypot(prev.x-px,prev.y-y))prev=other
  if(prev&&m.dt>0&&m.dt<.075){
    const cap=m.dt*(11+2*m.drive)
    const delta=pitch-prev.pitch
    if(Math.abs(delta)>.67*cap){
      pitch=prev.pitch+Math.sign(delta)*cap*(.67+.33*Math.tanh((Math.abs(delta)/cap-.67)/.33))
    }
    carry=prev.free+clamp(carry-prev.free,-m.dt*23,m.dt*18)
  }
  m.painted[slot]={x:px,y,pitch,free:carry,root}
  return {pitch,free:carry,jump,footLoad}
}
