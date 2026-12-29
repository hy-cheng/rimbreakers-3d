const test=require('node:test');
const assert=require('node:assert/strict');
const mod={};
new Function('module',require('esbuild').buildSync({
  entryPoints:[require.resolve('./passiveStroke.ts')],bundle:true,
  platform:'node',write:false
}).outputFiles[0].text)(mod);
const {createStrokeGate,passiveRate}=mod.exports;

// Contract probes only. No renderer history or fit claims.
function row(i,source=1){
  const phase=.5+i/30, attached=phase<.64;
  return {owner:1,source,hand:attached?source:0,stage:attached?3:1,
    age:(phase-(attached ? .36:.64))/2,phase,
    position:{x:i/20,y:0},z:1,velocity:{x:3,y:0},vz:0,
    velocityValid:true,received:false,settled:false,splitFloor:false,
    splitActive:false,splitStarted:false};
}
function send(g,i,{sign=1,missing=false,eligible=true,seat=true,id='actor',dt=1/60,
                  possession,serial=1,change={}}={}){
  const s={...row(i,sign),...change};
  return g.sample(missing?undefined:s,id,1,0, possession,serial,dt,eligible,seat,
    sign,s.position.x,s.position.y,s.z,s.phase%1,.5);
}
function armed(sign=1,seat=true){
  const g=createStrokeGate();
  for(let i=0;i<2;i++)assert.equal(send(g,i,{sign,seat}),undefined);
  return g;
}
test('both signs need consecutive seated proof, possession id can be absent',()=>{
  for(const sign of [-1,1]){
    assert.equal(send(armed(sign),2,{sign}).attached,true);
    assert.equal(send(armed(sign,false),2,{sign}),undefined);
  }
});
test('split flags take precedence even with ordinary stage',()=>{
  for(const change of [{splitActive:true},{splitStarted:true},{splitFloor:true},
      {settled:true},{received:true},{stage:4},{stage:9},{phase:2.9646},
      {age:0},{source:0},{velocityValid:false},{vz:NaN},{position:null}]){
    assert.equal(passiveRate({...row(2),...change}),undefined);
  }
  assert.equal(passiveRate(row(5)),2);
  assert.equal(passiveRate({...row(5),stage:2,age:.1,phase:.2}),2);
});
test('one dropout finishes at the next seat without attaching or rearming',()=>{
  for(const sign of [-1,1]){
    const g=armed(sign);
    assert.ok(send(g,2,{sign}));
    for(let i=3;i<=28;i++){
      const sample=send(g,i,{sign,missing:true,serial:i>=15?2:1});
      assert.equal(sample.attached,false);
      assert.ok(Math.abs(sample.phase-(.5+i/30)%1)<1e-10);
    }
    for(let i=29;i<55;i++)assert.equal(send(g,i,{sign,missing:true,serial:2}),undefined);
  }
});
test('invalid, interruption, identity and time breaks clear immediately',()=>{
  for(const opt of [{id:'other'},{possession:2},{dt:0},{dt:1},{eligible:false},
    {sign:-1},{serial:3},{change:{owner:2}},{change:{splitActive:true}},
    {change:{velocityValid:false}},{change:{phase:NaN}},{change:{velocity:{x:5,y:0}}}]){
    const g=armed();assert.ok(send(g,2));
    assert.equal(send(g,3,opt),undefined);
    assert.equal(send(g,4,{missing:true}),undefined);
  }
});
test('steering cannot establish an ordinary lane',()=>{
  const g=createStrokeGate();
  send(g,0);
  assert.equal(send(g,1,{change:{position:{x:0,y:.05},velocity:{x:0,y:3}}}),undefined);
  assert.equal(send(g,2),undefined);
});
test('untrusted phase, pressure loss, owner and repeat boundaries',()=>{
  const g=armed();
  assert.ok(send(g,2));
  assert.ok(g.same('actor',1,0,undefined,1));
  assert.ok(!g.same('actor',1,0,2,1));
  assert.ok(!g.same('other',1,0,undefined,1));
  assert.equal(send(g,3,{missing:true,change:{phase:NaN}}),undefined);
  assert.equal(send(g,4,{missing:true}),undefined);
  g.reset();
  assert.equal(g.same('actor',1,0,undefined,1),false);
});
test('after proof, missing observation follows current changing cadence only',()=>{
  const g=armed();
  assert.ok(send(g,2));
  const phase=.5+2/30+1.98/60;
  const x=g.sample(undefined,'actor',1,0,undefined,1,1/60,true,false,1,.15,0,1,phase,1/1.98);
  assert.equal(x.phase,phase);
  assert.equal(x.attached,false);
});

const {createStrokeStream}=mod.exports;
function payload(i,sign=1){
  const stroke=row(i,sign);
  const p={id:'guard',index:1,team:0,actionSerial:1,actionFlags:0,actionSide:sign,
    actionPhase:stroke.phase,actionSpan:.5,stroke,
    strokeMeta:{session:1,epoch:2,tick:i,completed:true,status:'valid'}};
  const s={live:i/60,ballX:i/20,ballY:0,ballZ:1,possessionId:1};
  return [p,s,1/60,true,true,sign];
}
function verified(sign=1){
  const stream=createStrokeStream();
  for(let i=0;i<=2;i++)assert.equal(!!stream.advance(...payload(i,sign)),i===2);
  return stream;
}
test('only a confirmed dropout may use the current physical center, never contact',()=>{
  for(const sign of [-1,1])for(const mode of ['invalid','unknown','jump','absent']){
    const stream=verified(sign),args=payload(3,sign);
    delete args[0].stroke;
    args[0].strokeMeta.status=mode==='invalid'?'invalid':'absent';
    if(mode==='unknown')delete args[0].strokeMeta;
    if(mode==='jump')args[1].ballX+=1;
    const result=stream.advance(...args);
    if(mode==='absent')assert.equal(result.attached,false);
    else assert.equal(result,undefined);
  }
  const g=armed();send(g,2);
  assert.equal(g.sample(undefined,'actor',1,0,undefined,1,1/60,true,false,1,1.15,0,1,.6,.5),undefined);
});
test('same-time redraw checks primitive snapshots even after in-place mutation',()=>{
  for(const mutate of [
    p=>p.stroke.source=-1,p=>p.stroke.hand=0,p=>p.stroke.velocityValid=false,
    p=>p.stroke.velocity.x=NaN,p=>p.stroke.position.x+=1,p=>delete p.stroke,
    p=>p.strokeMeta.epoch++,p=>p.strokeMeta.session++,p=>p.strokeMeta.tick++,
    p=>p.stroke.splitStarted=true,p=>p.actionFlags++,p=>p.actionSide=-1,
    (p,s)=>s.possessionId++,(p,s)=>s.ballZ+=.01]){
    const g=verified(),args=payload(3);
    assert.ok(g.advance(...args));
    assert.ok(g.repeat(args[0],args[1],true));
    mutate(...args);
    assert.equal(g.repeat(args[0],args[1],true),false);
    assert.equal(g.advance(...payload(4)),undefined);
  }
  {
    const g=verified(),[p,s]=payload(2);
    assert.equal(g.repeat(p,s,false),false);
  }
});
test('sessions, epochs, skipped or recycled ticks cannot inherit proof',()=>{
  for(const change of [{epoch:3},{session:2},{tick:2},{tick:4},{tick:NaN}]){
    const g=verified(),args=payload(3);
    Object.assign(args[0].strokeMeta,change);
    assert.equal(g.advance(...args),undefined);
  }
});
test('fractional observations do not consume a completed secant or establish proof',()=>{
  for(const hz of [120,144]){
    const g=verified();
    for(const sign of [0,1]){
      const args=payload(3);
      args[0].strokeMeta.completed=false;
      args[2]=1/hz;args[1].live=2/60+1/hz;
      args[1].ballX=.1+3/hz+sign*.002921;
      assert.equal(g.advance(...args),undefined);
    }
    const full=payload(3);full[2]=1/60-1/hz;
    assert.ok(g.advance(...full));
    const bad=payload(4);bad[0].stroke.velocity.x+=.002921*60;
    assert.equal(g.advance(...bad),undefined);
    const untagged=createStrokeStream();
    for(let i=0;i<5;i++){
      const a=payload(i);delete a[0].strokeMeta;
      a[1].live=i/hz;a[2]=1/hz;
      assert.equal(untagged.advance(...a),undefined);
    }
  }
});
test('ordinary receipt continues the rise once, never a split or duplicate event',()=>{
  for(const split of [true,false]){
    const g=verified();
    for(let i=3;i<28;i++){
      const a=payload(i),p=a[0],phase=p.actionPhase=(.5+i/30)%1;
      const stage=phase<.36?2:phase<.64?3:1;
      if(i>=15)p.actionSerial=2;
      Object.assign(p.stroke,{phase,stage,age:(phase-[0,.64,0,.36][stage])/2,hand:stage===3?1:0,
        received:i>=26,splitActive:split&&i===26});
      const b=g.advance(...a);
      if(i===26&&!split)assert.equal(b.attached,true);
      if(i===27||(i===26&&split))assert.equal(b,undefined);
    }
  }
});

test('each send needs its own two seated observations even on a straight run',()=>{
  for(const sign of [-1,1]){
    const g=verified(sign);
    let after=0,receipt=false;
    for(let i=3;i<=182;i++){
      const a=payload(i,sign),p=a[0],phase=p.actionPhase=((15+i)%30)/30;
      const stage=phase<.36?2:phase<.64?3:1;
      p.actionSerial=1+Math.floor((15+i)/30);
      Object.assign(p.stroke,{phase,stage,age:(phase-[0,.64,0,.36][stage])/2,hand:stage===3?sign:0,
        received:i%30===26});
      a[4]=false;
      const b=g.advance(...a);
      if(i===26)receipt=b?.attached;
      if(i>=29 && b)after++;
    }
    assert.ok(receipt);
    assert.equal(after,0);
  }
});
test('dropout lateral motion cannot borrow the bounce budget',()=>{
  const g=verified(),a=payload(3);
  delete a[0].stroke;a[0].strokeMeta.status='absent';
  a[1].ballY=.18;
  assert.equal(g.advance(...a),undefined);
});
test('fractional repeats retain native history and allow exactly one terminal promotion',()=>{
  for(const rate of [120,144]){
    const g=verified(),mid=payload(3);
    mid[0].strokeMeta.completed=false;
    mid[1].live=2/60+1/rate;mid[2]=1/rate;
    assert.equal(g.advance(...mid),undefined);
    assert.ok(g.repeat(mid[0],mid[1],true));
    const terminal=payload(3);
    terminal[0].strokeMeta.completed=false;terminal[2]=1/60-1/rate;
    assert.equal(g.advance(...terminal),undefined);
    assert.ok(g.repeat(terminal[0],terminal[1],true));
    terminal[0].strokeMeta.completed=true; terminal[2]=0;
    assert.ok(g.advance(...terminal));
    assert.ok(g.repeat(terminal[0],terminal[1],true));
    assert.ok(g.advance(...payload(4)));
  }
});
test('float clock quantization never relaxes a completed native secant',()=>{
  for(const offset of [600,1200,3600]){
    const g=createStrokeStream();
    for(let i=0;i<12;i++){
      const a=payload(i);a[1].live=Math.fround(offset+i/60);
      a[2]=a[1].live-Math.fround(offset+(i-1)/60);
      assert.equal(!!g.advance(...a),i>=2);
    }
    const bad=payload(12);bad[1].live=Math.fround(offset+12/60);
    bad[0].stroke.velocity.x+=.00011*60;
    assert.equal(g.advance(...bad),undefined);
  }
});

test('protected generic seat redraw requires an unchanged observation',()=>{
  for(const mutation of [
    p=>{p.strokeMeta.completed=undefined;},p=>{p.strokeMeta.status='invalid';},
    p=>{p.stroke.owner=2;},p=>{p.stroke.source=-1;}
  ]){
    const g=createStrokeStream(),a=payload(0);
    assert.equal(g.advance(...a),undefined);
    assert.ok(g.repeat(a[0],a[1],true));
    mutation(a[0]);
    assert.equal(g.repeat(a[0],a[1],true),false);
  }
});
test('a changed destination does not promote the fractional pose',()=>{
  const g=verified(),a=payload(3);
  a[0].strokeMeta.completed=false;
  assert.equal(g.advance(...a),undefined);
  a[0].strokeMeta.completed=true;
  a[1].ballX+=.02;
  assert.equal(g.terminal(a[0],a[1]),false);
  assert.equal(g.repeat(a[0],a[1],true),false);
});

// Same-time owner corrections must distinguish a legacy held socket from
// one already published alongside a completed native observation.
const driverApi={};
new Function('module',require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createDriver} from './driver';
    export {gameAthlete} from './size';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},bundle:true,platform:'node',write:false
}).outputFiles[0].text)(driverApi);
const {createDriver,gameAthlete,A,P}=driverApi.exports;
function dribble(i,sign){
  const t=i/60,phase=i/30,height=t=>.65-.48*Math.cos(t*Math.PI*4);
  const p={id:'malik',index:0,team:0,x:t*3,y:0,z:0,vx:3,vy:0,faceX:1,faceY:0,
    pose:'None',actionSide:-sign,actionPartner:-1,actionSerial:1,actionFlags:1,
    actionSpan:.5,hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:sign,shotCue:0,
    dribble:0,dribblePhase:phase,actionId:A.Dribble,scoreStyle:0,actionAge:t,actionPhase:phase};
  const s={players:[p],owner:0,actor:0,team:0,courtLen:28,courtWid:15,rimInset:1.5,
    possessionId:1,phase:P.Carry,ballX:p.x+.24,ballY:sign*.24,ballZ:height(t),live:1+t,freeze:0,human:0};
  const stage=phase<.36?2:3;
  const stroke={...row(i,sign),owner:0,phase,stage,hand:stage===3?sign:0,
    position:{x:s.ballX,y:s.ballY},age:(phase-(stage===3?.36:0))/2,z:s.ballZ,
    vz:60*(s.ballZ-height(t-1/60))};
  return {s,p,stroke};
}
test('legacy same-time redraw preserves the original held socket without observers',()=>{
  for(const sign of [-1,1]){
    const driver=createDriver(gameAthlete('malik'));
    for(let i=0;i<=15;i++){
      const {s,p}=dribble(i,sign),frame=driver.sample(s,p);
      if(i===15){
        assert.equal(frame.contact,true);
        s.owner=1;
        assert.equal(driver.sample(s,p),frame);
        assert.equal(frame.contact,true);
      }
    }
  }
});
test('protected and fitted strokes revoke on contradiction and stay revoked on restoration',()=>{
  for(const sign of [-1,1])for(const end of [15,17])for(const reason of ['owner','invalid','unavailable']){
    const b=gameAthlete('malik'),driver=createDriver(b),legacy=createDriver(b);
    for(let i=0;i<=end;i++){
      const {s,p,stroke}=dribble(i,sign),original=legacy.sample(s,p);
      const strokeMeta={session:'live',epoch:0,tick:i,completed:true,status:'valid'};
      Object.assign(p,{stroke,strokeMeta});
      const frame=driver.sample(s,p);
      if(i!==end)continue;
      assert.equal(frame.contact,true);
      assert.equal(frame.ball.equals(original.ball),end===15);
      assert.equal(driver.sample(s,p),frame);
      if(reason==='invalid')p.strokeMeta={...strokeMeta,status:'invalid'};
      else s.owner=1;
      if(reason==='unavailable'){delete p.stroke;delete p.strokeMeta;}
      for(const restore of [false,true]){
        if(restore){s.owner=0;Object.assign(p,{stroke,strokeMeta});}
        const next=driver.sample(s,p);
        assert.equal(next.contact,false);
        assert.equal(next.guided,false);
        assert.ok(next.ball.equals(original.ball));
      }
    }
  }
});
test('owner loss after observer withdrawal revokes until reset without arming a new grip',()=>{
  for(const sign of [-1,1]){
    const driver=createDriver(gameAthlete('malik'));
    for(let i=0;i<=15;i++){
      const {s,p,stroke}=dribble(i,sign);
      if(i<15)p.stroke=stroke;
      const seat=driver.sample(s,p);
      if(i!==15)continue;
      assert.equal(seat.contact,true);
      s.owner=1;
      assert.equal(driver.sample(s,p).contact,false);
      s.owner=0;
      assert.equal(driver.sample(s,p).contact,false);
      driver.reset();
      const fresh=driver.sample(s,p);
      assert.equal(fresh.contact,true);
      s.owner=1;
      assert.equal(driver.sample(s,p),fresh);
    }
  }
});
