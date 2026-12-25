import { clamp, ink, type Ctx } from './ink'

// The ball of the foot supports the player. The toe box stays flat on the
// court while the rest rolls over that pad. Blend the quarter and vamp
// through the crease instead of cutting two overlapping shoe sprites.
// Profile measurements also drive the floor support in the leg pass.
export function soleProfile(f:number,drop:number) {
  // The heel cup and forefoot follow the long axis. When viewed end-on
  // these approach one another, while the outsole retains its full width.
  return {heel:-6.15*f,toe:6.56*f,heelEdge:-3.37-2.78*f,toeEdge:3.37+3.19*f,inside:-2.36-3.38*f,
    outside:2.36+2.79*f,bevel:(.58+.045*drop)*(1-f)}
}
export function drawSneaker(c:Ctx,id:string,main:string,trim:string,light:string,shade:string,
  f:number,rear:boolean,d:number,reveal:number,lean:number,seat:number,flex:number,hinge:number,
  profile:ReturnType<typeof soleProfile>,brace:number,receive=0,pressure=0,turning=false) {
  const mix=(front:number,side:number,back=front)=>side*f+(rear?back:front)*(1-f)
  const cos=Math.cos(flex)-1,sin=Math.sin(flex)
  // Perspective narrows the crease on a turned support foot. Stop
  // bending at the pad so the front tread keeps its full contact.
  const crease=1.45*Math.max(.03,1-brace*(1-f))
  // Only the tread folds at the narrow crease. If the tongue shares
  // that axis it turns back on itself, leaving spikes in the collar.
  const weight=(x:number,y:number)=>{
    const pad=clamp((hinge+crease-x)/(2*crease))
    const upper=clamp((-y-.65)/3.25)
    return pad+(clamp((profile.toeEdge-x)/(profile.toeEdge-1.12))-pad)*upper
  }
  const X=(x:number,y:number)=>flex?x+weight(x,y)*((x-hinge)*cos-y*sin):x
  const Y=(x:number,y:number)=>flex?y+weight(x,y)*((x-hinge)*sin+y*cos):y
  const start=(x:number,y:number)=>{c.beginPath();c.moveTo(X(x,y),Y(x,y))}
  const line=(x:number,y:number)=>c.lineTo(X(x,y),Y(x,y))
  const curve=(a:number,b:number,x:number,y:number)=>c.quadraticCurveTo(X(a,b),Y(a,b),X(x,y),Y(x,y))
  const stroke=(color:string,width:number)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  const fill=(color:string,width=0)=>{c.closePath();c.fillStyle=color;c.fill();if(width)stroke(ink,width)}
  const {heelEdge:heel,toeEdge:toe,inside,outside,bevel}=profile
  const narrow=turning?clamp(1-f/(rear?.17:.26)):0
  const endOn=narrow*narrow*(3-2*narrow)
  const angle=rear?receive*f:0
  const roll=rear?pressure*f:0
  const arch=angle*Math.max(roll,clamp(reveal))
  const cup=-3.35*f+seat*.58
  const collar=cup+lean*.64
  const tongue=mix(0,-1.09)+lean*.65+seat*.35
  const high=mix(-6.96,-6.81,-6.06)+Math.max(0,lean)*.41
  const cap=d-mix(2.93,2.69,2.5)
  const notch=mix(-5.02,-4.05,-5.23)
  // At the instant the axis crosses the camera, the visible end of
  // the rubber is almost symmetric. Keep the low point on that pad.
  const pad=2.47*f+((rear?profile.heel:profile.toe)-2.47*f)*endOn
  const footbed=()=>{
    curve(toe-.14,d-.05-bevel,outside,d-bevel)
    curve(mix(.95,3.43),d,pad,d-.05*f)
    // Keep a forefoot pad and a small recess under the midfoot.
    curve(mix(-.72,.31),d-.16*f-.48*arch,mix(-1.18,-1.42),d-bevel*.15-.53*f-.74*arch)
    curve(mix(-1.81,-3.54),d-bevel*.69-.80*f-.72*arch,inside,d-bevel)
    curve(heel+.39,d-.28-bevel,heel,d-.91-bevel)
  }
  // A rear view exposes the bottom surface in perspective. Join the
  // tread to both corners of the heel so it cannot float below the shoe.
  const tread=reveal*(1-angle)
  if(angle>0&&(reveal>.1||roll>.1)){
    // See the rounded heel pad and the front pad on opposite sides
    // of a short cut-out at the instep as the ankle swings forward.
    const rise=reveal*angle, heelDrop=Math.max(roll*1.68,rise), soleColor=id==='dani'?trim:shade
    start(heel-.05,-1.44)
    curve(heel-.22,heelDrop*.93,heel+1.73,heelDrop)
    curve(heel+4.26,heelDrop*1.08,heel+4.47,-1.40)
    fill(soleColor,.38)
    if(rise>.12){
      start(.15,-1.08)
      curve(.09,rise*.63,toe*.46,rise*.87)
      curve(toe-.34,rise*1.04,toe-.18,-1.29)
      fill(soleColor,.37)
    }
  }
  if(tread>.1){
    const left=heel+.35,right=toe-.74
    const mid=-.72*f
    start(left,-1.31)
    curve(left+.03,.78*tread,mid-.47,tread-.05)
    curve(right-.21,tread-.06,right,-1.19)
    fill(id==='dani'?trim:shade,.43)
    if(tread>.89){
      start(left+.88,tread*.07)
      curve(mid,tread*.45,right-.81,tread*.08)
      stroke(light,.31)
    }
  }
  // The cuff drops under the outside ankle. The tongue bends with the
  // shin instead of pointing straight up when the player leans.
  const back=rear?clamp((.76-f)/.56)*(1-.62*angle):0
  const face=rear?clamp((f-.42)*2.2+.47*angle):1
  start(heel,d-1.36-bevel)
  curve(heel-.17-.14*brace-.52*angle-.48*roll,-3.25+d*(.48-.17*brace),heel+.53+.78*brace+1.03*back-.42*roll,-4.63+.42*brace-.93*angle)
  curve(heel+.9+.51*brace,-5.46+.42*brace-1.4*angle,collar-mix(1.91,1.47,1.24),notch-.57+.39*back+.43*brace-.86*angle)
  curve(collar-mix(1.48,.69),notch+.46+.33*angle,collar+mix(-.86,.47),notch-.06)
  curve(tongue-1.10,high+.58+back,tongue-.57,high+.09+1.21*back+.77*brace)
  curve(tongue-.06*f,high-.32+1.23*back+.63*brace,tongue+mix(1.3,.62),high+.27+.69*back+.35*brace)
  curve(mix(2.82,1.3,2.02),-3.31+d*.49-1.27*back,mix(3,3.97)-.23*back,cap-.19)
  curve(toe+.12,cap-.18,toe,d-1.08-bevel)
  footbed()
  fill(main,.54)

  // Fade the side insert before the heel changes sides on a turn.
  const alpha=c.globalAlpha
  if(endOn)c.globalAlpha=alpha*(1-endOn)
  // Curved counter, saddle and mudguard.
  start(heel+.28+.44*brace,d-1.45-bevel-.62*brace)
  line(heel+.63+.7*brace,notch-.20+.72*brace)
  curve(collar-.24,notch+1.02,tongue-.44,notch-.16)
  line(tongue+.15,notch+.7)
  curve(cup+.54-1.8*brace,d-2.72,cup+1.36-2.64*brace,d-1.26)
  fill(id==='dani'?trim:shade)
  // Leave a shallow pocket in front of the sock. Only the small
  // upturned edge of the counter catches light as the heel rolls.
  start(heel+.54+.81*brace,notch-.33+.34*brace)
  curve(collar-.6,notch+.94,tongue-.54,notch-.69)
  line(tongue-.3,notch-.08)
  curve(collar-.4,notch+1.77,heel+.35+.74*brace,notch+.17+.31*brace)
  fill(id==='dani'?trim:ink)
  start(heel+.42+.81*brace,notch+.36+.34*brace)
  curve(collar-1.18,notch+1.68,collar+.46,notch+.84)
  curve(collar-.35,notch+1.76,heel+.52+.75*brace,notch+1.26+.31*brace)
  fill(light)
  if(face>0){
    c.globalAlpha=alpha*face
    start(mix(-2.93,1.06,2.61)-.75*brace,d-1.63)
    curve(mix(-2.35,2.72,2.69)-.55*brace,cap-.12,mix(.35,4.66,2.85),cap-.04)
    curve(toe-.35,cap+.05,toe-.21,d-1.07-bevel)
    line(mix(-2.79,1.35,2.66)-.64*brace,d-1.15)
    fill(id==='amara'?main:light)
  }
  if(back>0){
    // The heel, rather than the tongue, sits across the Achilles when
    // the player turns away. Hide the inner lace panel as it rotates.
    c.globalAlpha=alpha*back
    const tab=(cup-f)*(1-endOn)+(profile.heel+seat*.58)*endOn
    start(heel+.76,notch+.32)
    curve(tab,notch+.95,tab+2.05+.54*endOn,notch+.1+.22*endOn)
    curve(tab+2.9,notch+1.88,tab+2.0+.77*endOn,d-1.97-.46*endOn)
    curve(tab,d-1.54,heel+.36,d-2.49)
    fill(id==='dani'?trim:shade)
    start(tab-.45,notch+.56)
    line(tab+.38,notch+.54)
    line(tab+.30,d-2.51)
    curve(tab,d-2.20,tab-.35,d-2.51)
    fill(id==='dani'?main:trim)
  }
  if(face>0){
    c.globalAlpha=alpha*face
    start(tongue-.9,high+.24)
    line(tongue+.54,high+.27)
    line(mix(1.14,3.25),cap-.44+.2*endOn)
    line(mix(-1.12,1.39)-.74*brace,cap-.04-.2*endOn)
    fill(id==='dani'?trim:shade)
    const instep=2.55*f+(.51*profile.toe-2.55*f)*endOn
    for(let i=0;i<3;i++){
      const t=.14+i*.28
      const x=tongue+(instep-tongue)*t,y=high+.34+(cap-high-.65)*t
      const w=(1.16-.26*t+.25*brace)*face
      // Short diagonal laces wrap the tongue at alternating angles.
      const bend=(i===1?-.23:.25)*(1-f*.69)*(1-endOn)
      start(x-w,y+.14*f+bend)
      line(x+.06,y+.13)
      line(x+w,y-.29*f-bend)
      stroke(id==='dani'&&i!==0?main:light,i===0?.34:.39)
    }
  }
  if(angle>0){
    // Let the heel counter lap around the ankle as the tongue turns
    // away. A narrow saddle leaves the cup visible over the arch.
    c.globalAlpha=alpha*angle
    start(heel+.24,d-2.46)
    curve(heel-.18-.48*roll,-5.15,heel+1.12,notch-1.56)
    curve(cup-.02,notch-.22,cup+1.74,notch-.56)
    curve(cup+.43,notch+.22,cup-.05,d-3.18)
    curve(heel+1.06,d-2.56,heel+.24,d-2.46)
    fill(main)
    start(heel+.39,d-2.56)
    curve(cup+.2,d-3.61,cup+.62,notch-.18)
    curve(cup+1.25,notch+.31,cup+2.17,notch-.03)
    curve(cup+1.4,notch+.85,cup+.65,d-2.42)
    curve(cup-.62,d-2.33,heel+.39,d-2.56)
    fill(light)
  }
  c.globalAlpha=alpha
  // A slim, rolled welt over rubber. Only the forefoot and heel touch
  // the floor in profile, leaving air under the arch.
  start(heel,d-2.04-bevel)
  curve(mix(0,-3.51),d-1.46-1.10*f-.34*arch,mix(.7,-1.53),d-1.98-.29*f-.66*arch)
  curve(mix(2.08,2.84),d-.93-.44*f,toe,d-1.80-bevel)
  line(toe,d-1.06-bevel)
  footbed()
  fill(light,.29)
  start(heel,d-.96-bevel)
  curve(mix(0,-3.55),d-.54-.81*f-.31*arch,mix(.7,-1.59),d-.88-.30*f-.8*arch)
  curve(mix(2.08,2.94),d-.14-.34*f,toe,d-1.08-bevel)
  footbed()
  fill(id==='dani'?trim:shade,.35)
}
