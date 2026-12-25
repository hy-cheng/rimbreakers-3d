// The 139-unit hoop is ten feet tall. Curves must be seekable in either direction.
export const extraRise = 139 / 10
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=u=>u*u*(3-2*u)
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const profiles=new WeakMap()
export function flight(keys,t,floorDrop){
  let p=profiles.get(keys)
  if(!p){
    const max=Math.max(...keys.map(k=>k[1]))
    const tops=keys.filter(k=>k[1]===max)
    const dip=time=>{const k=keys.find(row=>row[0]===time);return Math.max(k[12],k[16])-48}
    p={peak:max+extraRise,at:(tops[0][0]+tops.at(-1)[0])/2,start:dip(.15),end:dip(.93)}
    profiles.set(keys,p)
  }
  if(t<=.15||t>=.93)return floorDrop-48
  if(t<p.at)return p.peak-(p.peak-p.start)*((t-p.at)/(p.at-.15))**2
  if(t<.72)return p.peak-(p.peak-36)*smooth((t-p.at)/(.72-p.at))
  return 36+(p.end-36)*((t-.72)/.21)**2
}
export function grips(a,b,u){
  const active=(k,s)=>Number(k[6]===s||k[6]===0)
  return [-1,1].map(s=>mix(active(a,s),active(b,s),smooth(u)))
}
// Keep a consistent bend direction through the shoulder line. Soften lockout.
export function elbow([sx,sy],wx,wy,side,pole){
  let dx=wx-sx,dy=wy-sy
  const d=Math.hypot(dx,dy)
  const len=Math.min(d,36)
  if(d>36){dx*=36/d;dy*=36/d}
  const direction=pole??(Math.atan2(dy,dx)+side*Math.PI/2)
  const px=Math.cos(direction),py=Math.sin(direction)
  const dot=Math.abs(px*dx+py*dy)/2
  const h=Math.max(0,Math.sqrt(Math.max(0,17**2-(len/2)**2+dot*dot))-dot)
    *smooth(clamp((34-len)/6,0,1))
  return [sx+dx*.5+px*h,sy+dy*.5+py*h,sx+dx,sy+dy]
}
// Interpolate thigh direction and knee flexion separately, preserving kicks.
export function leg(a,b,u,side,twist){
  const root=5.4*twist*side
  function polar(k){
    const j=side<0?9:13
    const x=k[j]-5.4*k[3]*side,y=k[j+1]-1
    const dx=k[j+2]-k[j],dy=k[j+3]-k[j+1]
    const thigh=Math.atan2(y,x)
    return [thigh,clamp(angle(Math.atan2(dy,dx)-thigh),-2.28,2.28),
      clamp(Math.hypot(x,y),16,25),clamp(Math.hypot(dx,dy),17,25)]
  }
  const l=polar(a),r=polar(b)
  const theta=l[0]+angle(r[0]-l[0])*u, shin=theta+mix(l[1],r[1],u)
  const thigh=mix(l[2],r[2],u),calf=mix(l[3],r[3],u)
  const x=root+thigh*Math.cos(theta),y=1+thigh*Math.sin(theta)
  return [x,y,x+calf*Math.cos(shin),y+calf*Math.sin(shin)]
}


// The wrist may cross the shoulder in projection. Carry the elbow around the
// fold using the surrounding directions, independent of frame order or FPS.
export function makePoles(samples,side){
  const angles=samples.map(([sx,sy,,,x,y])=>Math.hypot(x-sx,y-sy)<14?null:
    Math.atan2(y-sy,x-sx)+side*Math.PI/2)
  let i=0
  while(i<angles.length){
    if(angles[i]!==null){i++;continue}
    const begin=i-1
    while(i<angles.length&&angles[i]===null)i++
    const from=angles[begin]??angles[i]??Math.PI/2
    const delta=angle((angles[i]??from)-from)
    for(let k=begin+1;k<i;k++)angles[k]=from+delta*(k-begin)/(i-begin)
  }
  return t=>{
    const x=t*(angles.length-1),j=Math.floor(x)
    return angles[j]+angle((angles[j+1]??angles[j])-angles[j])*(x-j)
  }
}
