const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {Vector3,Quaternion}=require('three');
const {buildSync}=require('esbuild');
// Standalone renderer checks use only these public action/flag values.
// For capture tests take the enum table directly from the driver sidecar.
const types={EWebAction:{Dribble:5,EuroStep:27,ScoopLayup:39,HookShot:40},
  PlayPhase:{Carry:1},WebActionFlags:{ReleasePassed:2,Ultimate:64}};
const code=buildSync({entryPoints:[require.resolve('./actions/gatherEntry.ts')],
  external:['three','../../../sim/types'],bundle:true,platform:'node',write:false}).outputFiles[0].text;
function load(enums){
  const mod={};
  new Function('module','require',code)(mod,k=>k.endsWith('/sim/types')?enums:require(k));
  return mod.exports.createGatherEntry;
}
const make=load(types);
test('reject untagged, interrupted, discontinuous and non-owner transitions before reading a pose',()=>{
  const s={owner:0,phase:1,possessionId:1},p={index:0,actionId:5,actionSerial:8,actionSide:-1};
  const frame={contact:true,guided:false,get pose(){assert.fail('read stale pose')}};
  for(const [state,player,dt=1/60,reset=false] of [
    [{},{actionId:39,scoreStyle:1}],[{},{actionId:40,scoreStyle:0}],[{},{actionId:28}],
    [{owner:1},{}],[{possessionId:2},{}],[{phase:4},{}],[{freeze:1},{}],[{stop:{}},{}],
    [{blocked:true},{}],[{paused:true},{}],[{},{actionSide:0}],[{},{actionFlags:2}],
    [{},{actionFlags:64}],[{},{actionAge:.2}],[{},{actionSerial:13}],[{}, {},.05],
    [{},{},-1/60],[{},{},1/60,true]]){
    const g=make(.02);
    g.begin(s,p,frame,1/60,true);
    g.begin({...s,...state},{...p,actionId:27,actionSerial:9,actionAge:0,...player},frame,dt,reset);
    assert.equal(g.active,false);
  }
});

// Optional matched, original trace pair. No private fixtures in the repo.
// GATHER_DRIVER=...-driver.json.gz GATHER_STAGE=....json.gz node --test play/gatherEntry.test.cjs
const {GATHER_DRIVER,GATHER_STAGE}=process.env;
if(GATHER_DRIVER||GATHER_STAGE){
  const read=f=>JSON.parse(gunzipSync(readFileSync(f)));
  const d=read(GATHER_DRIVER),a=read(GATHER_STAGE),create=load(d.enums);
  assert.deepEqual(d.build,a.build);
  assert.equal(a.entry,d.entry);
  const {unit}=a.body;
  const at=i=>a.rows[i-a.rows[0].i];
  function frame(r,mirror){
    const vec=([x,y,z])=>new Vector3(mirror?-x:x,y,z).divideScalar(unit);
    const origin=vec(r.root);
    const pose=r.joints.map((xyz,k)=>{
      const [x,y,z,w]=r.quats[k];
      return {at:vec(xyz).sub(origin),rotation:new Quaternion(x,mirror?-y:y,mirror?-z:z,w)};
    });
    if(mirror)for(let j=5;j<12;j++)[pose[j],pose[j+7]]=[pose[j+7],pose[j]];
    return {pose,origin,ball:vec(r.world),contact:r.contact,guided:false};
  }
  // A held same-hand hook enters with the dribble ball already in
  // the palm. Exercise the receiver on measured pre-entry endpoints.
  const start=d.rows[d.entry-d.rows[0].i].state.players[d.slot];
  const socket=(f,j)=>new Vector3(0,-3.74,a.radius/unit+1.15)
    .applyQuaternion(f.pose[j+2].rotation).add(f.pose[j+2].at).add(f.origin);
  const incoming=frame(at(a.entry-1),false);
  if(start.actionId===d.enums.EWebAction.HookShot&&start.scoreStyle===1&&incoming.contact&&
      socket(incoming,start.actionSide>0?8:15).distanceTo(incoming.ball)<.05){
    test('seated running hook follows the displayed ball through shoulder travel',()=>{
      for(const mirror of [false,true])for(const hz of [60,120,144]){
        const g=create(unit);
        let f=frame(at(a.entry-3),mirror),checked=0;
        for(let i=a.entry-2;i<=a.entry+6;i++){
          const s=d.rows[i-d.rows[0].i].state,p={...s.players[d.slot]};
          if(mirror)p.actionSide*=-1;
          // Split only the receiver clock, ending on the recorded sample.
          let left=1/60;
          while(left>1e-9){
            const dt=i<a.entry?left:Math.min(left,1/hz);
            g.begin(s,p,f,dt,false);
            f=frame(at(i),mirror);
            if(g.active){
              const j=p.actionSide>0?8:15;
              g.finish(f,a.radius/unit);
              const wrist=f.pose[j+2].at,elbow=f.pose[j+1].at,shoulder=f.pose[j].at;
              const goal=wrist.clone().add(f.ball).sub(socket(f,j));
              assert.ok(Math.abs(wrist.distanceTo(elbow)-13.65)<1e-6);
              assert.ok(Math.abs(elbow.distanceTo(shoulder)-14.25)<1e-6);
              if(goal.distanceTo(shoulder)<14.25+13.65-.003){
                assert.ok(wrist.distanceTo(goal)<1e-5,'palm lost the ball');
                checked++;
              }
            }
            left-=dt;
          }
        }
        assert.ok(checked>0);
      }
    });
  }
  // Exercise the helper on measured endpoints. Split only the transition
  // clock, never the production sidecar or the six-player replay.
  function sample(mirror,parts,interrupt,short=false){
    const g=create(unit),result=[];
    let f=frame(at(a.entry-3),mirror);
    let last;
    for(let i=a.entry-2;i<=a.entry+8;i++){
      const s=d.rows[i-d.rows[0].i].state,p={...s.players[d.slot]};
      if(mirror)p.actionSide*=-1;
      if(short&&i>=a.entry)p.actionSpan=.7;
      const count=i<a.entry?1:parts;
      for(let k=0;k<count;k++){
        if(i===a.entry+2&&interrupt==='serial')p.actionSerial++;
        g.begin(s,p,f,1/(60*count),i===a.entry+2&&interrupt==='reset');
        f=frame(at(i),mirror);
        if(g.active)g.finish(f,a.radius/unit);
      }
      const angles=[8,15].map(j=>{
        const palm=f.pose[j+2].rotation;
        return {palm:palm.clone(),relative:f.pose[j+1].rotation.clone().invert().multiply(palm)};
      });
      // Regression bounds for the measured transition and handoff, not
      // limits applied by the animation or a substitute for film review.
      if(!interrupt&&!short&&i>=a.entry&&i<=a.entry+7){
        for(let k=0;k<2;k++){
          assert.ok(angles[k].palm.angleTo(last.angles[k].palm)<.55,'wrist snap '+i);
          assert.ok(angles[k].relative.angleTo(last.angles[k].relative)<.85,'relative snap '+i);
        }
        assert.ok(f.ball.distanceTo(last.ball)*unit<.28,'ball step '+i);
      }
      last={angles,ball:f.ball.clone()};
      if(i<a.entry)continue;
      const live=i-a.entry<(interrupt?2:short?5:p.actionId===39?7:6);
      assert.equal(g.active,live,'window '+i);
      const points=[];
      for(const j of mirror?[15,8]:[8,15]){
        for(const k of [j+1,j+2]){
          const bone=f.pose[k],v=bone.at.clone();
          if(live)assert.ok(Math.abs(v.distanceTo(f.pose[k-1].at)-(k===j+1?14.25:13.65))<1e-6);
          if(mirror)v.x*=-1;
          points.push(...v.toArray());
          const q=bone.rotation;
          assert.ok(Math.abs(q.length()-1)<1e-6);
          const axis=new Vector3(0,0,1).applyQuaternion(q);
          if(mirror)axis.x*=-1;
          points.push(...axis.toArray());
        }
      }
      if(mirror)f.ball.x*=-1;
      result.push(...points,...f.ball.toArray());
      if(mirror)f.ball.x*=-1;
    }
    return result;
  }
  test('measured endpoints agree across reflection and two half steps',()=>{
    const base=sample(false,1);
    for(const check of [sample(true,1),sample(false,2),sample(true,2)])
      assert.ok(check.every((x,i)=>Math.abs(x-base[i])<1e-6));
  });
  test('active transition cancels on restart or seek',()=>{
    sample(false,1,'serial');sample(true,1,'reset');
    if(at(a.entry).actionId===27)sample(false,1,null,true);
  });
}

test('compressed Euro turns from the last dribble and returns the arms before the plant',()=>{
  const s={owner:0,phase:1,possessionId:1};
  const dribble={index:0,actionId:5,actionSerial:1,actionSide:-1};
  const pickup={index:0,actionId:27,actionSerial:2,actionSpan:2.7};
  // Exercise the receiver only. The authored arms are deliberately far
  // from the incoming orientation, with the ball still out of reach.
  function frame(turn){
    const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:new Quaternion()}));
    for(const j of [8,15]){
      pose[j+1].at.set(0,-14.25,0);
      pose[j+2].at.set(0,-14.25,13.65);
      pose[j+2].rotation.setFromAxisAngle(new Vector3(0,1,0),turn);
    }
    return {pose,origin:new Vector3(),ball:new Vector3(0,-35,35),contact:true,guided:false};
  }
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const g=make(.02),dt=1/hz,j=side>0?17:10;
    let f=frame(0),previous=f.pose[j].rotation.clone();
    g.begin(s,dribble,f,dt,true);
    for(let i=1;i<=Math.ceil(.12*hz);i++){
      const age=3*i*dt,phase=age/pickup.actionSpan;
      g.begin(s,{...pickup,actionSide:side,actionAge:age,actionPhase:phase},f,dt,false);
      f=frame(2*side);
      assert.equal(g.active,phase<.11);
      if(g.active)g.finish(f,7);
      const palm=f.pose[j].rotation;
      assert.ok(previous.angleTo(palm)/dt<26);
      assert.ok(Math.abs(f.pose[j].at.distanceTo(f.pose[j-1].at)-13.65)<1e-6);
      assert.deepEqual(f.ball.toArray(),[0,-35,35]);
      previous.copy(palm);
    }
    assert.ok(previous.angleTo(frame(2*side).pose[j].rotation)<1e-6);
  }
});

test('only a fresh Euro inherits the extra action clock advance',()=>{
  const s={owner:0,phase:1,possessionId:1};
  const p={index:0,actionId:5,actionSerial:1,actionSide:1};
  for(const change of [{contact:false},{guided:true}]){
    const f={contact:true,guided:false,...change,get pose(){assert.fail('loose pickup')}};
    const g=make(.02);
    g.begin(s,p,f,1/60,true);
    g.begin(s,{...p,actionId:27,actionSerial:2,actionAge:.05,actionPhase:.018},f,1/60,false);
    assert.equal(g.active,false);
  }
  for(const change of [{actionId:40,scoreStyle:1},{actionId:39,scoreStyle:2},
    {actionId:39,scoreStyle:0},{actionPhase:.08},{actionAge:.1},{actionSerial:3}]){
    const f={contact:true,guided:false,get pose(){assert.fail('unexpected pickup')}};
    const g=make(.02);
    g.begin(s,p,f,1/60,true);
    g.begin(s,{...p,actionId:27,actionSerial:2,actionAge:.05,actionPhase:.018,...change},f,1/60,false);
    assert.equal(g.active,false);
  }
});

test('tagged spin keeps a seated guide outside the ball and leaves a distant bounce free',()=>{
  const unit=.02,r=7;
  const state={owner:0,phase:1,possessionId:1};
  const dribble={index:0,actionId:5,actionSerial:1};
  const spin={index:0,actionId:39,scoreStyle:2,actionSerial:2,actionSpan:.88};
  function frame(ball){
    const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:new Quaternion()}));
    for(const j of [8,15]){
      pose[j+1].at.set(0,-14.25,0);
      pose[j+2].at.set(0,-14.25,13.65);
    }
    return {pose,origin:new Vector3(),ball:ball.clone(),contact:true,guided:false};
  }
  for(const side of [-1,1])for(const hz of [60,120,144])for(const held of [true,false]){
    const g=make(unit),dt=1/hz,j=side>0?15:8;
    const start=new Vector3(0,-14.25-3.74,13.65+r+1.15);
    if(!held)start.set(-side*30,-45,35);
    let f=frame(start);
    g.begin({...state,ballZ:start.y*unit},dribble,f,dt,true);
    for(let step=1;step/hz<=.065;step++){
      const age=step*dt,ball=start.clone();
      ball.y+=age*180;
      g.begin({...state,ballZ:ball.y*unit},{...spin,actionSide:side,actionAge:age,
        actionPhase:age/spin.actionSpan},f,dt,false);
      assert.ok(g.active);
      f=frame(ball);
      g.finish(f,r);
      const [shoulder,elbow,wrist]=f.pose.slice(j,j+3);
      assert.ok(Math.abs(elbow.at.distanceTo(wrist.at)-13.65)<1e-6);
      assert.ok(Math.abs(elbow.at.distanceTo(shoulder.at)-14.25)<1e-6);
      if(held){
        const socket=new Vector3(0,-3.74,r+1.2).applyQuaternion(wrist.rotation).add(wrist.at);
        assert.ok(socket.distanceTo(f.ball)<.01,'guide crossed the rising ball');
      }else{
        assert.ok(wrist.at.distanceTo(f.ball)>r+4);
        assert.ok(wrist.at.distanceTo(shoulder.at)<27.8,'elbow locked on unreachable ball');
      }
    }
  }
});

test('Spin guide leads forward in chest space and drops its reach on pause',()=>{
  const state={owner:0,phase:1,possessionId:1,ballZ:.2};
  const dribble={index:0,actionId:5,actionSerial:1};
  for(const side of [-1,1])for(const yaw of [0,Math.PI/2])for(const hz of [60,120,144]){
    const chest=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw);
    const local=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(chest);
    const frame=()=>{
      const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:chest.clone()}));
      for(const j of [8,15]){
        pose[j+1].at.copy(local(0,-14.25,0));
        pose[j+2].at.copy(local(0,-27.9,0));
      }
      return {pose,origin:new Vector3(),ball:local(0,-62,8.2),contact:true,guided:false};
    };
    const g=make(.02),dt=1/hz,spin={...dribble,actionId:39,scoreStyle:2,
      actionSide:side,actionSerial:2,actionSpan:.88,actionAge:dt,actionPhase:dt/.88};
    let f=frame();
    g.begin(state,dribble,f,dt,true);
    g.begin(state,spin,f,dt,false);
    f=frame();
    g.finish(f,7);
    const guide=f.pose[side>0?17:10].at;
    assert.ok(guide.dot(local(0,0,1))>0,'reach should lead toward the front');
    assert.ok(guide.dot(local(side,0,0))>0,'stay outside the hip');
    g.begin({...state,paused:true},spin,f,dt,false);
    assert.equal(g.active,false);
    g.begin(state,{...spin,actionAge:2*dt,actionPhase:2*dt/.88},f,dt,false);
    assert.equal(g.active,false,'resume must not recapture the old dribble');
  }
});

test('a free Spin across the body leads with the far hand only when both wrists are clear',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144])for(const r of [6.6,7.8]){
    const unit=.149072/r,dt=1/hz,state={owner:0,phase:1,possessionId:1,ballZ:0};
    const dribble={index:0,actionId:5,actionSerial:1};
    const guide=side>0?15:8,first=23-guide;
    function sample(gap){
      const frame=()=>{
        const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:new Quaternion()}));
        for(const j of [guide,first]){
          pose[j].at.set((j===guide?side:-side)*10,60,0);
          pose[j+1].at.copy(pose[j].at).y-=14.25;
          pose[j+2].at.copy(pose[j].at).y-=27.9;
        }
        return {pose,origin:new Vector3(),ball:new Vector3(-side*24,0,20),contact:true,guided:false};
      };
      const g=make(unit);
      let f=frame();
      f.pose[first+2].at.copy(f.ball).y+=gap;
      f.pose[first+1].at.copy(f.pose[first+2].at).y+=13.65;
      f.pose[first].at.copy(f.pose[first+1].at).y+=14.25;
      g.begin(state,dribble,f,dt,true);
      for(let i=1;i<=Math.round(hz/30);i++){
        const age=i*dt;
        g.begin({...state,ballZ:age*5},{...dribble,actionId:39,actionSerial:2,
          actionSide:side,scoreStyle:2,actionPhase:age,actionAge:age},f,dt,false);
        f=frame();
        f.ball.y=age*250;
        assert.ok(g.active);
        g.finish(f,r);
      }
      const [s,e,w]=f.pose.slice(guide,guide+3);
      assert.ok(Math.abs(e.at.distanceTo(w.at)-13.65)<1e-6);
      assert.ok(Math.abs(e.at.distanceTo(s.at)-14.25)<1e-6);
      return {at:w.at,ball:f.ball};
    }
    const held=sample(r+2),near=sample(r+3),free=sample(28);
    assert.deepEqual(held,near);
    assert.deepEqual(free.ball,near.ball);
    assert.ok(free.at.z>near.at.z,'start the free reach forward');
  }
});

test('a receiving Spin palm stays with a reachable seat through the handback',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144])for(const r of [6.6,7.8]){
    const unit=.149072/r,dt=1/hz,g=make(unit);
    const state={owner:0,phase:1,possessionId:1,ballZ:0};
    const dribble={index:0,actionId:5,actionSerial:1};
    const guide=side>0?15:8,first=23-guide;
    const socket=new Vector3(0,3.74,-r-1.2);
    function frame(incoming){
      const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:new Quaternion()}));
      for(const j of [first,guide]){
        const w=pose[j+2].at;
        if(incoming)w.set(j===guide?side*64:-side*21,0,0);
        else w.copy(socket);
        pose[j+1].at.copy(w).add(new Vector3(0,10,-9.5));
        pose[j].at.copy(w).add(new Vector3(0,23,-4));
      }
      return {pose,ball:new Vector3(),origin:new Vector3(),contact:true,guided:false};
    }
    let f=frame(true);
    g.begin(state,dribble,f,dt,true);
    for(let i=1;i<=Math.ceil(8*hz/60);i++){
      const age=i*dt;
      g.begin(state,{...dribble,actionId:39,actionSerial:2,actionSide:side,
        scoreStyle:2,actionPhase:age,actionAge:age},f,dt,false);
      f=frame(false);
      if(!g.active){assert.ok(age>=8/60-1e-6);break;}
      g.finish(f,r);
      if(age>=.11){
        const [s,e,w]=f.pose.slice(guide,guide+3);
        assert.ok(w.at.distanceTo(socket)<.5,'keep a close wrist on the incoming socket');
        assert.ok(Math.abs(e.at.distanceTo(w.at)-13.65)<1e-6);
        assert.ok(Math.abs(e.at.distanceTo(s.at)-14.25)<1e-6);
      }
    }
  }
});
