const {test}=require('node:test')
const assert=require('node:assert/strict')
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createBrakeStep,createStrideTransfer,createSidePush} from './actions/naturalGait'
    export {rest,reach,yawPitch} from '../toon/rig'
    export {v,Joint,hipY,kneeY,ankleY} from '../toon/mesh'
    export {soleHeight} from '../toon/shoes'
    export {gameAthlete} from './size'
    export {fadePickup} from './actions/fadePickup'
    export {EWebAction as A,PlayPhase as P} from '../../sim/types'
  `},bundle:true,platform:'node',write:false,format:'esm'
})
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

// Synthetic braking stride. The lead shoe may become available after the
// pressure clock starts. The outgoing toe starts lifting at 100 ms.
function stride(m,side,hz,delay,waiting,angle=.67,lateral=false){
  const {createBrakeStep,createStrideTransfer,rest,reach,yawPitch,v,Joint,hipY,kneeY,ankleY,soleHeight,gameAthlete}=m
  const b=gameAthlete('malik'),u=b.unit,brake=createBrakeStep(b),transfer=createStrideTransfer(b)
  const push=lateral&&m.createSidePush(b)
  const dt=1/hz,travel=-side*angle,line=v(Math.sin(travel),0,Math.cos(travel))
  const lead=side<0?Joint.RThigh:Joint.LThigh,rear=side<0?Joint.LThigh:Joint.RThigh
  const decel=lateral?27:22,start=3.55-decel*dt/2,rows=[]
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
  for(let i=-Math.ceil(.08*hz);i<=Math.floor((lateral?.29:.22)*hz);i++){
    const t=i*dt,signed=start-decel*t,speed=Math.min(5,Math.abs(signed))
    const heading=travel+(signed<0?Math.PI:0)
    const origin=line.clone().multiplyScalar((start*t-decel*t*t/2)/u)
    let pose=rest(b)
    const load=brake.load(speed,heading,dt,true)
    for(const j of [lead,rear]){
      const sign=j===lead?side:-side
      const hip=pose[j].at.set(sign*b.hip,45-6*load,0)
      const lift=j===lead?.078*smooth((t-delay+.03)/.03)*(1-smooth((t-.06)/.105)):.09*smooth((t-.10)/.055)
      const shoe=v(sign*8,soleHeight(0)+lift/u,0)
      if(j===rear)shoe.sub(origin)
      pose[j+2].at.copy(reach(pose,j,hip,shoe,v(0,0,1).applyQuaternion(yawPitch(.35*side)),hipY-kneeY,kneeY-ankleY,v(1,0,0)))
      pose[j+2].rotation.copy(yawPitch(side*(.55-.9*smooth((t-.082)/.060))))
    }
    const measure=j=>{
      const foot=pose[j+2],hip=pose[j].at
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y)
      return {pitch,knee:pose[j+1].at.clone().add(origin).multiplyScalar(u),low:(foot.at.y-soleHeight(pitch))*u,
        radius:Math.hypot(foot.at.x-hip.x,foot.at.z-hip.z)*u,
        at:foot.at.clone().add(origin).multiplyScalar(u).toArray()}
    }
    const before=measure(lead)
    brake.plant(pose,origin,0,waiting(t))
    const brakeFoot=measure(lead)
    const receivingLeg=brake.receivingLeg()
    const cutting=lateral&&t>=.12
    const direction=cutting?side*Math.PI/2:heading
    transfer(pose,origin,dt,true,{heading:direction,speed,running:lateral&&t<.08,driving:false,
      receivingLeg,stepping:cutting,braking:brake.checking()||load>.05,
      settling:true,dribbling:true})
    const afterStride=measure(lead)
    const source=pose
    if(push)pose=push(pose,origin,dt,true,true,speed,direction,0,receivingLeg)
    brake.remember(pose,origin,dt,!!waiting(t))
    rows.push({t,owned:receivingLeg===lead,pushed:pose!==source,afterStride,before,brakeFoot,lead:measure(lead),rear:measure(rear)})
  }
  return rows
}

for(const side of [-1,1])for(const hz of [60,120,144])for(const delay of [0,.09]){
  test('waiting cross-body brake '+side+' at '+hz+' swing delay '+delay,async()=>{
    const rows=stride(await rig,side,hz,delay,()=>true).filter(r=>r.t>=0)
    const first=rows.find(r=>r.before.low>.022)
    assert.ok(first && first.t>=delay-.03)
    assert.ok(Math.abs(first.before.radius-first.brakeFoot.radius)<1e-6,'selection must not spend elapsed swing')
    assert.ok(rows.some(r=>r.lead.pitch<-.08 && r.lead.low<.001),'heel strike')
    assert.ok(rows.some(r=>r.rear.pitch>.02),'pressure rolls over the rear toe')
    for(let i=1;i<rows.length;i++){
      const step=rows[i].lead.knee.distanceTo(rows[i-1].lead.knee)
      assert.ok(step*hz<8,'knee must follow the swing through a heading reversal')
    }
    for(const r of rows){
      assert.ok(Math.min(r.lead.low,r.rear.low)<.001,'no unsupported transfer')
      assert.ok(r.lead.low>-.001 && r.rear.low>-.001)
      assert.ok(r.lead.radius<.4,'receive under the stopping hip')
      if(r.t>.145)assert.ok(r.lead.low<.001,'retain contact through handover')
    }
  })
}

test('ordinary, straight and withdrawn pickup keep ordinary brake targets',async()=>{
  const m=await rig
  const run=(gate,angle)=>stride(m,-1,60,.09,gate,angle)
  const normal=run(()=>undefined)
  assert.deepEqual(run(()=>false),normal)
  assert.deepEqual(run(()=>true,-.67),run(()=>false,-.67))
  assert.deepEqual(run(()=>true,0),run(()=>false,0))
  assert.deepEqual(run(t=>t>.12),normal,'no retroactive pickup')
  const cancelled=run(t=>t<.11)
  assert.ok(normal.some((r,i)=>Math.abs(r.brakeFoot.radius-cancelled[i].brakeFoot.radius)>.1))
  normal.forEach((r,i)=>{
    if(r.t>=.11)assert.deepEqual(cancelled[i].brakeFoot,r.brakeFoot)
  })
})

test('only a live waiting return crossing the far hip redirects the braking shoe',async()=>{
  const m=await rig
  const state={possessionId:1,phase:m.P.Carry,owner:0,ballX:1,ballY:1,ballZ:.6}
  const pickup={waiting:true,follow:false,load:.4,waitS:.06,reachS:0,readS:0,heldS:0,extraS:0,gripZ:0}
  const player={index:0,x:1,y:1,z:0,hold:0,actionId:m.A.Dribble,fadePickup:pickup}
  const live=(s,p)=>()=>m.fadePickup(s,p)?.waiting
  const hip=m.gameAthlete('malik').hip
  // The initial shoe is eight units wide. At selection the ordinary mark
  // relative to the predicted stop has signed width 8*(1-s*s)-26*s.
  const boundary=(Math.sqrt(26**2+32*(8+hip))-26)/16
  for(const side of [-1,1]){
    const run=(s,gate)=>stride(m,side,60,0,gate,Math.asin(s))
    const active=live(state,player)
    const near=boundary-.001,far=boundary+.001
    assert.deepEqual(run(near,active),run(near,()=>false))
    assert.notDeepEqual(run(far,active),run(far,()=>false))
    const normal=run(.618,()=>false)
    for(const gate of [live({...state,owner:1},player),live({...state,paused:true},player),
      live(state,{...player,hold:.1}),live(state,{...player,fadePickup:undefined})]){
      assert.deepEqual(run(.618,gate),normal)
    }
    const rows=run(.618,active)
    // Check both sides of the velocity reversal, including the grounded
    // handoff after heel strike. No camera, roster tick or result cue.
    const turn=rows.filter(r=>r.t>=.1 && r.t<=.2)
    assert.ok(turn.length>4)
    for(const [i,r] of turn.entries()){
      assert.ok(Math.min(r.lead.low,r.rear.low)<.001)
      assert.ok(r.lead.radius<.4)
      if(i)assert.ok(r.lead.knee.distanceTo(turn[i-1].lead.knee)<.12)
    }
    assert.ok(turn.at(-1).lead.low<.001)
  }
})

for(const side of [-1,1])for(const hz of [60,120,144]){
  test('lateral re-drive respects cross-body receipt '+side+' at '+hz,async()=>{
    const m=await rig
    const run=gate=>stride(m,side,hz,0,gate,Math.asin(.618),true)
    const rows=run(()=>true)
    assert.ok(rows.some(r=>r.owned&&r.t>.16))
    for(const r of rows.filter(r=>r.owned)){
      assert.deepEqual(r.afterStride,r.brakeFoot)
      assert.deepEqual(r.lead,r.brakeFoot)
      assert.ok(Math.min(r.lead.low,r.rear.low)<.001)
    }
    // The opposite leg must still receive the lateral step in time to
    // support the returning shoe. Muting the entire push loses this tread.
    assert.ok(rows.some(r=>r.owned&&r.pushed&&r.t>.19&&r.rear.low<.001))
    assert.ok(rows.some(r=>!r.owned&&r.t>.236&&r.pushed))
    for(const r of rows.filter(r=>r.t>.236))assert.ok(Math.min(r.lead.low,r.rear.low)<.001)
    const cancelled=run(t=>t<.17)
    assert.ok(cancelled.some(r=>r.t>.17&&!r.owned&&r.pushed))
    assert.ok(run(()=>false).some(r=>r.pushed))
  })
}
