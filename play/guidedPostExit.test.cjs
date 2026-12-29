const assert=require('node:assert/strict');
const {test}=require('node:test');
const api={};
new Function('module',require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createGuidedPostExit,createPostReturn} from './actions/postBounce';
  export {v} from '../toon/mesh';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';`},
  platform:'node',bundle:true,write:false}).outputFiles[0].text)(api);
const {createGuidedPostExit,createPostReturn,v,A,P}=api.exports;
const even=.016666412353515625,odd=.016666889190673828;
const guide=Object.freeze({guided:true,contact:false});
const grip=Object.freeze({guided:false,contact:true});

function approach(side=1){
  const p={index:0,z:0,id:'owner',actionId:A.Dribble,actionSerial:18};
  const s={phase:P.Carry,players:[p],owner:0,possessionId:1};
  const exit=createGuidedPostExit();
  const start=v(side*7.201052,.579412,-1.679299);
  const end=v(side*7.281184,.461198,-1.647901);
  exit.sample(s,v(side*7.120920,.689069,-1.710698),even,false,guide);
  exit.sample(s,start,odd,false,guide);
  Object.assign(p,{actionId:A.PostBackDown,actionSerial:19,actionAge:1/60});
  return {p,s,exit,start,end};
}

test('a guided descending dribble uses the last displayed segment once, without a grip',()=>{
  for(const side of [-1,1]){
    const {p,s,exit,start,end}=approach(side);
    const run=createPostReturn(),radius=.149072;
    p.actionId=A.Dribble;p.actionSerial--;
    run(s,start,v(),v(),radius,odd,false);
    p.actionId=A.PostBackDown;p.actionSerial++;
    const speed=exit.sample(s,end,even,true,grip);
    assert.ok(speed.distanceTo(end.clone().sub(start).divideScalar(odd))<1e-10);
    let prev=end;
    const path=[];
    for(const [i,[x,y,z]] of [[7.374431,.688497,-1.572362],[7.338932,.793085,-1.520409],
      [7.303909,.863170,-1.481070],[7.280092,.893963,-1.474698]].entries()){
      const ball=v(side*x,y,z);
      run(s,ball,prev,speed,radius,i%2?odd:even,true);
      path.push(ball);prev=ball;
    }
    assert.ok(path[0].y<end.y&&path[0].x*side>end.x*side);
    assert.ok(path[1].y<path[0].y&&Math.abs(path[2].y-radius)<.00001);
    assert.ok(path[3].y>path[2].y&&path[3].y-path[2].y<path[1].y-path[2].y);
    assert.equal(exit.sample(s,end,odd,true,grip),undefined);
  }
});

test('post handoff rejects interrupted, unrelated, rising and stale observations',()=>{
  for(const change of [
    ({s})=>s.possessionId++,({p})=>p.id='replacement',({p})=>p.actionSerial++,
    ({p})=>p.actionId=A.CatchBall,({p})=>p.actionId=A.PassChest,
    ({s})=>s.phase=P.Loose,({s})=>s.phase=P.Pass,({p})=>p.actionAge=.2,
    ({s,p})=>{s.owner=1;s.players[1]={...p,index:1};},
    ({end})=>end.y=.7,({end})=>end.x=NaN,({exit})=>exit.reset(),
    ...['paused','stop','freeze','blocked','oop','ultimate'].map(k=>({s})=>s[k]=true)
  ]){
    const f=approach();change(f);
    assert.equal(f.exit.sample(f.s,f.end,even,true,grip),undefined);
  }
  for(const dt of [0,-1,Infinity,NaN,.1]){
    const {s,end,exit}=approach();
    assert.equal(exit.sample(s,end,dt,true,grip),undefined);
  }
  for(const frame of [guide,undefined,{contact:false,guided:false}]){
    const {s,end,exit}=approach();
    assert.equal(exit.sample(s,end,even,false,frame),undefined);
  }
});

test('a pass, catch or missing guide cannot seed the descending stroke',()=>{
  for(const action of [A.PassChest,A.CatchBall,A.Dribble]){
    const {exit,s,p,start,end}=approach();
    p.actionId=action;p.actionSerial=18;
    exit.sample(s,start,odd,false,action===A.Dribble?{contact:false,guided:false}:guide);
    p.actionId=A.PostBackDown;p.actionSerial=19;
    assert.equal(exit.sample(s,end,even,true,grip),undefined);
  }
});

test('the height jump alone cannot arm the post return',()=>{
  const {s,p,start,end}=approach();
  const run=createPostReturn(),ball=v(7.374431,.688497,-1.572362),target=ball.clone();
  p.actionId=A.Dribble;p.actionSerial=18;
  run(s,start,v(),v(),.149072,odd,false);
  p.actionId=A.PostBackDown;p.actionSerial=19;
  run(s,ball,end,end.clone().sub(start).divideScalar(odd),.149072,even,false);
  assert.ok(ball.equals(target));
});

// The observer restarts on entry. Its first sample cannot supply dt.
// The independent flight clock and displayed dribble history are continuous.
test('post entry follows live possession across an observation restart only',()=>{
  for(const interrupt of ['none','owner','possession','reset','serial','gap','unguided']){
    const exit=createGuidedPostExit();
    const p={index:0,id:'carrier',actionId:A.Dribble,actionSerial:18,z:0};
    const s={owner:0,players:[p],phase:P.Carry,possessionId:1};
    let last=Math.fround(305/60);
    const step=(tick,shown,frame)=>{
      const live=Math.fround(tick/60),dt=live-last;
      last=live;
      return exit.sample(s,shown,dt,frame.contact,frame);
    };
    step(306,v(7.120920,.689069,-1.710698),guide);
    if(interrupt==='serial')p.actionSerial--;
    step(307,v(7.201052,.579412,-1.679299),
      interrupt==='unguided'?{contact:false,guided:false}:guide);
    // No observer history is passed to the flight resolver.
    if(interrupt==='reset')exit.reset();
    if(interrupt==='owner'){s.owner=1;s.players[1]={...p,index:1};}
    if(interrupt==='possession')s.possessionId++;
    Object.assign(s.players[s.owner],{actionId:A.PostBackDown,actionSerial:19,actionAge:1/60});
    const result=step(interrupt==='gap'?309:308,v(7.281184,.461198,-1.647901),grip);
    if(interrupt==='none'){
      // The measured centres are rounded to a micrometre.
      assert.ok(result.distanceTo(v(4.807856,-7.092708,1.883894))<.0001);
    }else assert.equal(result,undefined,interrupt);
  }
});

function activeReturn(){
  const {s,p,start,end,exit}=approach();
  const run=createPostReturn(),radius=.149072;
  p.actionId=A.Dribble;p.actionSerial=18;
  run(s,start,v(),v(),radius,odd,false);
  p.actionId=A.PostBackDown;p.actionSerial=19;
  const speed=exit.sample(s,end,even,true,grip);
  const first=v(7.374431,.688497,-1.572362);
  run(s,first,end,speed,radius,even,true);
  assert.ok(Math.abs(first.y-.359881)<.00001);
  const target=v(7.338932,.793085,-1.520409);
  function next(){
    const ball=target.clone();
    run(s,ball,first,first.clone().sub(end).divideScalar(even),radius,odd,true);
    return ball;
  }
  return {s,p,next,target};
}

test('a live post return ends immediately if possession alone changes or disappears',()=>{
  assert.ok(Math.abs(activeReturn().next().y-.255836)<.00001);
  for(const id of [2,0,undefined]){
    const {s,next,target}=activeReturn();
    s.possessionId=id;
    assert.ok(next().equals(target),String(id));
    s.possessionId=1;
    assert.ok(next().equals(target),'restoring the old id must not revive the arc');
  }
});

test('a broken post cannot resume on an immediate return to the same slot and serial',()=>{
  for(const change of [
    (s,p)=>{s.players[1]={...p,index:1};s.owner=1;},
    (s,p)=>p.actionSerial++,(s,p)=>p.actionId=A.CatchBall,
    s=>s.phase=P.Loose,...['paused','freeze','stop','blocked'].map(k=>s=>s[k]=true)
  ]){
    const {s,p,next,target}=activeReturn();
    const original={...s},player={...p};
    change(s,p);
    assert.ok(next().equals(target));
    Object.assign(s,original);Object.assign(p,player);
    assert.ok(next().equals(target));
  }
});

test('a pending drop cannot cross possessions but a fresh stroke can arm immediately',()=>{
  const {s,p,start,end}=approach();
  const run=createPostReturn(),speed=end.clone().sub(start).divideScalar(odd);
  for(const fresh of [false,true]){
    p.actionId=A.Dribble;p.actionSerial++;
    run(s,start,v(),v(),.149072,odd,true);
    if(!fresh)s.possessionId++;
    p.actionId=A.PostBackDown;p.actionSerial++;
    const target=v(7.374431,.688497,-1.572362),ball=target.clone();
    run(s,ball,end,speed,.149072,even,true);
    if(fresh)assert.ok(ball.y<end.y);
    else assert.ok(ball.equals(target));
  }
});
