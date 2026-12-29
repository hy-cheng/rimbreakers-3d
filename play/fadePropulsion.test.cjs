const {test}=require('node:test')
const assert=require('node:assert/strict')
const api={exports:{}}
new Function('module',require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createOneLegFade} from './actions/oneLegFade'
    export {createFadeRise} from './fadeRise'
    export {v,legJoint,hipY,ankleY} from '../toon/mesh'
    export {soleHeight} from '../toon/shoes'
    export {EWebAction as A,PlayPhase as P} from '../../sim/types'
    export {Quaternion} from 'three'
  `},bundle:true,platform:'node',format:'cjs',write:false
}).outputFiles[0].text)(api)
const {createOneLegFade,v,legJoint,hipY,ankleY,soleHeight,A,P,Quaternion}=api.exports

// Unit geometry only. Across a mirrored retreat the pressure shoe must
// stay grounded, then follow the hip without saturating the IK chain.
for(const side of [-1,1])test('fade pressure shoe rolls and leaves with its hip at 60 Hz '+side,()=>{
  const rise=api.exports.createFadeRise(),sample=createOneLegFade(),leg=-side,dt=1/60
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}))
  pose[legJoint(leg)+2].at.set(leg*7,soleHeight(0),-20)
  const s={owner:0,phase:P.Carry},p={index:0,actionId:A.Fadeaway,scoreStyle:3,actionSerial:1,actionSpan:1.1}
  let last=0
  for(let i=0;i<=12;i++){
    const lift=.016*Math.max(0,i-6)**2,origin=v(0,0,i*.65)
    p.actionAge=.167+i*dt;p.actionPhase=p.actionAge/p.actionSpan
    sample.capture(pose,p,side,false,origin)
    const beat=sample(s,p,side,v,lift,dt,false,undefined,false,{heldS:p.actionAge,load:0})
    const foot={at:v(leg*8,0,-3),pin:v(),rise:0,pitch:0}
    beat.sole(leg,foot,origin)
    const jump=lift/.024,anchor=v(leg*7,0,0)
    foot.at.y=soleHeight(foot.pitch)+foot.rise+jump
    const top=beat.propel(leg,foot,origin,anchor,50+jump-beat.drop,jump)
    // Ground clearance is in the court frame, after the production rise offset.
    const gap=foot.at.y-soleHeight(foot.pitch)+(rise(p,lift,false,false)??0)/.024
    if(!lift)assert.ok(Math.abs(gap)<1e-8)
    if(i>6)assert.ok(gap>last)
    assert.ok(foot.at.distanceTo(anchor.setY(top))<hipY-ankleY-.009)
    last=gap
  }
})

for(const leg of [-1,1])test('AF34 airborne receiver brakes ahead of the belt at 60 Hz '+leg,()=>{
  for(const unit of [.019216624,.0247326912]){
    const sample=createOneLegFade(unit),dt=1/60,side=-leg,j=legJoint(leg)
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}))
    pose[j+2].at.set(leg*9,ankleY+12,-22)
    const s={owner:0,phase:P.Carry},p={index:0,actionId:A.Fadeaway,scoreStyle:3,
      actionSerial:1,actionSpan:1.1,vx:0,vy:5,faceX:0,faceY:1}
    let post
    for(let i=0;i<=17;i++){
      p.actionAge=i*dt;p.actionPhase=p.actionAge/p.actionSpan
      const origin=v(0,0,.44*(1-(1-Math.min(1,i/12))**2)/unit)
      sample.capture(pose,p,side,false,origin)
      const lift=i===17?.016:0
      const beat=sample(s,p,side,v,lift,dt,false,undefined,false,
        {heldS:p.actionAge,load:0,waitS:0,reachS:0,waiting:false})
      const shoe={at:v(),pin:v(),rise:0,pitch:0}
      beat.sole(leg,shoe,origin)
      pose[j].at.set(leg*6,44+lift/unit,0)
      pose[j+2].at.copy(shoe.at).setY(soleHeight(shoe.pitch)+shoe.rise+lift/unit)
      pose[j+2].rotation.setFromAxisAngle(v(1,0,0),shoe.pitch)
      beat.support(pose,origin)
      const f=pose[j+2],toe=v(0,-ankleY,7.36).applyQuaternion(f.rotation).add(f.at).add(origin)
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(f.rotation).y)
      const gap=f.at.y-soleHeight(pitch)
      if(i===10)post=toe
      if(i>=10&&!lift){
        assert.ok(Math.abs(gap)<1e-6)
        assert.ok(Math.hypot(toe.x-post.x,toe.z-post.z)<1e-6)
        assert.ok(f.at.z>0)
      }
      if(lift)assert.ok(gap>0)
    }
  }
})

test('AF34 keeps ordinary fades and low or paid receiving steps on their authored tracks',()=>{
  function step(unit,clearance,waitS,vy,style){
    const sample=createOneLegFade(unit),origin=v(),leg=1,side=-1
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}))
    pose[legJoint(leg)+2].at.set(9,ankleY+clearance,-20)
    const p={index:0,actionId:A.Fadeaway,scoreStyle:style,actionSerial:1,
      actionSpan:1.1,actionAge:0,actionPhase:0,vx:0,vy,faceX:0,faceY:1}
    sample.capture(pose,p,side,false,origin)
    const beat=sample({phase:P.Carry,owner:0},p,side,v,0,1/60,false,undefined,false,
      {waiting:false,heldS:0,waitS,reachS:0,load:0})
    if(!beat)return
    const f={at:v(),pin:v(),rise:0,pitch:0}
    beat.sole(leg,f,origin)
    p.actionAge=.1;p.actionPhase=.1/1.1
    sample({phase:P.Carry,owner:0},p,side,v,0,1/60,false,undefined,false,
      {waiting:false,heldS:.1,waitS,reachS:0,load:0}).sole(leg,f,origin)
    return f.at.toArray()
  }
  assert.equal(step(.02,10,0,5,0),undefined)
  for(const args of [[0,0,5],[12,.1,5],[12,0,1],[12,0,-5]])
    assert.deepEqual(step(.02,...args,3),step(0,...args,3))
})

test('AF34 ordinary release keeps finite clearance with partial player data at 60 Hz',()=>{
  function sample(...peers){
    const p={index:0,x:0,y:0,actionId:A.Fadeaway,scoreStyle:3,actionAge:.9,
      actionPhase:.8,actionSpan:1.27,actionFlags:2,actionSerial:1,z:1}
    const beat=createOneLegFade(.02)({phase:P.Shot,owner:0,players:[p,...peers]},p,-1,v,1,1/60,false)
    assert.ok(Number.isFinite(beat.pitch)&&Number.isFinite(beat.drop))
    return [beat.pitch,beat.drop]
  }
  const near={index:1,x:.5,y:0},partial={index:2}
  assert.deepEqual(sample(partial),sample())
  assert.deepEqual(sample(partial,near),sample(near))
  assert.notDeepEqual(sample(near),sample())
})
