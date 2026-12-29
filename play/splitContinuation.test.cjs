const {test}=require('node:test')
const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const {Vector3,Quaternion}=require('three')

// Exercise the actual entry with a small advancing, planted-foot fixture.
// The leading source foot keeps this test independent of the shoe catalogue.
const A={Dribble:5,Crossover_L:22,Crossover_R:23,StepBack:26}
const types={EWebAction:A,PlayPhase:{Carry:1},WebActionFlags:{ContactActive:1}}
const bundle=buildSync({absWorkingDir:__dirname,entryPoints:['actions/splitEntry.ts'],
  bundle:true,platform:'node',format:'cjs',write:false,
  external:['three','../../../sim/types','../../toon/shoes']})
const mod={exports:{}}
new Function('module','require',bundle.outputFiles[0].text)(mod,name=>{
  if(name.endsWith('/sim/types'))return types
  if(name.endsWith('/toon/shoes'))return {}
  return require(name)
})

function warm(side,hz,fromStart=false,serial=9){
  const sample=mod.exports.createSplitEntry(.018)
  const s={live:0,owner:0,phase:1,possessionId:4}
  const p={index:0,x:0,y:0,faceX:0,faceY:1,z:0,actionFlags:1,actionSide:fromStart?-side:side,
    actionId:A.Dribble,actionSerial:serial-1,crossAge:0}
  const stroke=p.stroke={owner:0,source:-side,position:{x:0,y:.25},velocity:{x:0,y:0},
    velocityValid:true,vz:-1,splitActive:false,splitStarted:false,received:false,
    splitFloor:false,settled:false}
  function advance(stage,age,z,phase=age*6){
    s.live+=1/hz
    Object.assign(stroke,{stage,age,z,phase,hand:stage===3||stage===4?-side:stage===7?side:0})
    const pose=Array.from({length:57},(_,i)=>({at:new Vector3(i%3,52-i%5,i%4),rotation:new Quaternion()}))
    pose[side<0?7:14].at.z=8
    const ball=new Vector3(0,52-s.live*10,0)
    const frame={pose,ball,origin:new Vector3(),contact:true,guided:false}
    sample(s,p,frame,1/hz,.15,true,side)
    if(stage===undefined)return pose[0].at.y!==52
    return Math.abs(ball.y*.018-z)<1e-8
  }
  advance(3,0,.94)
  advance(3,1/hz,.92)
  Object.assign(p,{actionId:side<0?A.Crossover_L:A.Crossover_R,actionSerial:serial,actionSide:side,
    pose:side<0?'OB_Between_L':'OB_Between_R',scoreStyle:5,crossAge:.02})
  Object.assign(stroke,{splitStarted:true,splitActive:true})
  assert.ok(advance(1,0,.3))
  if(fromStart)return {p,s,stroke,advance}
  stroke.splitStarted=false
  assert.ok(advance(2,0,.2))
  assert.ok(advance(4,0,.68))
  Object.assign(p,{actionId:A.Dribble,pose:'None',scoreStyle:0,actionSerial:10,actionSide:-side,crossAge:.30})
  return {p,s,stroke,advance}
}

for(const side of [-1,1])for(const hz of [60,120,144]){
  test('split survives Dribble side relabel '+side+' at '+hz,()=>{
    const {p,stroke,advance}=warm(side,hz)
    assert.ok(advance(4,1/hz,.72))
    p.crossAge=0
    assert.ok(advance(5,0,.56))
    stroke.splitFloor=true
    assert.ok(advance(6,0,.16))
    stroke.received=true
    assert.ok(advance(7,0,.55))
  })
  test('unrelated Dribble cannot inherit or rearm '+side+' at '+hz,()=>{
    for(const cut of ['cold','serial','source','owner','possession','inactive','clock']){
      const {p,s,stroke,advance}=warm(side,hz)
      if(cut!=='cold')assert.ok(advance(4,1/hz,.72))
      if(cut==='cold')p.crossAge=0
      if(cut==='serial')p.actionSerial++
      if(cut==='source')stroke.source=side
      if(cut==='owner')s.owner=1
      if(cut==='possession')s.possessionId++
      if(cut==='inactive')stroke.splitActive=false
      assert.equal(advance(4,cut==='clock'?0:2/hz,.75),false,cut)
      s.owner=0
      p.crossAge=.32
      stroke.source=-side
      stroke.splitActive=true
      assert.equal(advance(5,0,.55),false,cut)
    }
  })
}

for(const side of [-1,1])for(const hz of [60,120,144]){
  test('stroke authority across floor and receipt '+side+' at '+hz,()=>{
    for(const early of [false,true]){
      const {p,stroke,advance}=warm(side,hz)
      assert.ok(advance(4,1/hz,.72))
      assert.ok(advance(5,0,.56))
      p.crossAge=0
      p.actionSerial++
      p.actionSide=side
      stroke.splitFloor=true
      assert.ok(advance(6,0,.16))
      assert.ok(advance(6,0,.16)) // observer held for a second display sample
      stroke.splitFloor=false
      const shoot=()=>Object.assign(p,{actionId:A.StepBack,scoreStyle:5,actionSpan:2.14,
        actionPhase:0,actionAge:0,stepSupportS:0})
      if(early)shoot()
      assert.ok(advance(6,1/hz,.23))
      stroke.received=true
      if(!early)p.actionSerial++
      assert.ok(advance(7,0,.55))
      if(!early)shoot()
      assert.ok(advance(7,1/hz,.6))
    }
  })
  test('observer rollback is distinct from an action loop '+side+' at '+hz,()=>{
    const {advance}=warm(side,hz)
    assert.ok(advance(4,1/hz,.72,.1))
    assert.ok(advance(4,1/hz,.72,.1))
    assert.equal(advance(4,2/hz,.75,.05),false)
    assert.equal(advance(5,0,.55),false)
  })
  test('floor cannot revive a cancelled split '+side+' at '+hz,()=>{
    for(const cut of ['owner','possession','source','unrelated','inactive','restart','observerOwner','stage']){
      const {p,s,stroke,advance}=warm(side,hz)
      assert.ok(advance(4,1/hz,.72))
      assert.ok(advance(5,0,.56))
      if(cut==='owner')s.owner=-1
      if(cut==='possession')s.possessionId++
      if(cut==='source')stroke.source=side
      if(cut==='unrelated')p.actionId=6
      if(cut==='inactive')stroke.splitActive=false
      if(cut==='restart')stroke.splitStarted=true
      if(cut==='observerOwner')stroke.owner=1
      if(cut!=='unrelated')p.actionSerial++
      p.crossAge=0
      assert.equal(advance(cut==='restart'?1:cut==='stage'?2:6,0,.16),false,cut)
      Object.assign(stroke,{source:-side,owner:0,splitActive:true,splitStarted:false})
      s.owner=0
      p.actionId=A.Dribble
      assert.equal(advance(7,0,.55),false,cut)
    }
  })
}

// Controller transition fixtures, not measured poses. Offsets are 60 Hz
// samples from command. Mirror the source independently of the action side.
const routes=[
  // rise, Dribble, grip, throw, floor, receipt, shot, settled, lift, free
  [2,18,9,19,25,30,35,38,48,112],
  [3,18,10,20,26,31,27,39,40,104],
  [11,24,26,36,42,47,27,55,48,104],
  [13,25,26,36,42,47,27,55,48,104],
]
function sequence(side,hz,route,cut='',wrap=0){
  const [rise,stride,grip,send,floor,catchAt,shot,settle,lift,free]=route
  const delayed=shot<send
  const first=delayed?7:9
  const {p,s,stroke,advance}=warm(side,hz,true,first)
  const walk=free+53,loose=delayed?159:free+55
  const end=delayed?190:walk+13
  let finished=false
  for(let i=1;i<=Math.ceil(end*hz/60);i++){
    const tick=Math.floor(i*60/hz),time=i/hz
    const stage=tick<rise?1:tick<grip?2:tick<send?4:tick<floor?5:
      tick<catchAt?6:tick<settle?7:tick===settle?0:undefined
    const start=[settle,0,rise,0,grip,send,floor,catchAt][stage]??settle
    const age=(tick-start)/60
    Object.assign(stroke,{splitStarted:tick===0,splitActive:tick<settle,
      received:tick===grip||tick===catchAt,splitFloor:tick===floor,settled:tick===settle})
    p.crossAge=tick<26?time:0
    p.actionSerial=first
    if(tick>=stride){
      Object.assign(p,{actionId:A.Dribble,actionSerial:first+1,scoreStyle:0,pose:'None',
        actionSide:tick<catchAt?-side:side,actionFlags:128})
      if(tick>=floor+wrap)p.actionSerial++
      if(!delayed)p.actionPhase=tick<floor+wrap?.997971:.038349
      else if(tick===stride)p.actionPhase=stride===24?.48431:.48777
      else if(tick===26)p.actionPhase=stride===24?.54382:.51732
    }
    if(tick>=shot){
      const actionAge=time-shot/60
      Object.assign(p,{actionId:A.StepBack,scoreStyle:5,actionSerial:first+(delayed?2:3),
        actionAge,actionSpan:2.14,actionPhase:actionAge/2.14,
        stepSupportS:delayed?Math.min(.117333397,Math.max(0,actionAge-.216)):0,
        actionFlags:(tick>=lift&&tick<lift+20||tick>=lift+32?8:0)|(tick>=free?2:0)})
    }
    if(tick>=free)s.phase=4
    if(tick>=free+29)p.actionFlags=2
    if(tick>=walk)Object.assign(p,{actionId:1,actionSerial:delayed?10:13,actionSide:0,
      actionFlags:128,scoreStyle:0})
    if(tick>=loose)s.phase=6
    if((delayed&&tick>=166)||(!delayed&&shot<catchAt&&tick>=163)){
      s.owner=4
      s.possessionId=5
    }
    if(!delayed&&shot>catchAt&&tick>=177)Object.assign(p,{actionId:2,actionSerial:14})
    if(tick>settle){
      delete p.stroke
      if(cut==='newShot')p.actionSerial++
      if(cut==='rewind')p.actionAge=0
      if(cut==='lost')s.owner=-1
      if(cut==='epoch')s.possessionId++
      if(cut==='malformed')p.stroke={}
      if(cut==='null')p.stroke=null
      if(cut==='inactive')p.stroke={...stroke,stage:2,settled:false,splitActive:false,hand:0}
    }
    if(cut==='noEdge'&&tick===settle)delete p.stroke
    const on=advance(stage,age,.51)
    if(tick<settle)assert.ok(on,'active '+tick)
    if(tick===settle+1){
      assert.equal(on,!cut,'after settlement '+cut)
      if(cut)return
    }
    if(tick>settle){
      if(!on)finished=true
      if(finished||tick>=free)assert.equal(on,false,'stale return '+tick)
    }
  }
}
for(const side of [-1,1])for(const hz of [60,120,144]){
  test('controller timing and support '+side+' at '+hz,()=>{
    for(const route of routes)sequence(side,hz,route)
    for(const wrap of [-1,1])sequence(side,hz,routes[0],'',wrap)
  })
  test('settled recovery requires the same shot '+side+' at '+hz,()=>{
    for(const cut of ['newShot','rewind','lost','epoch','malformed','null','inactive','noEdge'])
      sequence(side,hz,routes[0],cut)
  })
}
