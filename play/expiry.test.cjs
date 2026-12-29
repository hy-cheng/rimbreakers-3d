'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {Vector3: V, Quaternion: Q} = require('three');
const {buildSync} = require('esbuild');
const fs = require('node:fs');

// Keep roster data out of this geometry test. The shoe helper only needs
// anatomical side order. Fail if the renderer changes that convention.
const sides = fs.readFileSync(require.resolve('../toon/roster.ts'),'utf8');
assert.match(sides,/export const sides = \[-1, 1\] as const/);
const bundle = buildSync({
  stdin:{resolveDir:__dirname, contents:`
    export {createExpiry} from './expiry';
    export {Joint as J} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},
  bundle:true, platform:'node', format:'cjs', write:false,
  external:['three','*/roster','*/playerProfiles','*/wardrobe','*/fabric','*/trim','*/heads']
});
const mod = {exports:{}};
new Function('module','require',bundle.outputFiles[0].text)(mod,id=>{
  if(id.endsWith('/roster'))return {sides:[-1,1]};
  if(id.endsWith('/playerProfiles'))return {profiles:{}};
  if(['wardrobe','fabric','trim','heads'].includes(id.split('/').pop()))return {};
  if(id==='three')return require(id);
  throw Error('Unexpected runtime dependency '+id);
});
const {createExpiry,J,A,P,soleHeight} = mod.exports;
const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' vs '+b);
const same = (a,b)=>near(a.distanceTo(b),0);
const axis = new V(1,0,0);
const pivot = new V(-10,77,0);
function frame(y=0,angle=0){
  const pose = Array.from({length:57},(_,j)=>({at:new V(j%7,60+j/3,8),rotation:new Q()}));
  pose[J.RArm].at.copy(pivot);
  pose[J.LArm].at.set(10,77,0);
  for(const [i,j] of [J.RFoot,J.LFoot].entries()){
    const pitch = i ? -.15 : .24;
    pose[j].rotation.setFromAxisAngle(axis,pitch);
    pose[j].at.set(i?6:-6,soleHeight(pitch)+i*2,0);
  }
  const origin = new V(20,y,-10);
  const ball = new V(10,8,20).applyAxisAngle(axis,angle).add(pivot).add(origin);
  return {pose,origin,ball,contact:y>0,guided:false};
}
function setup(slot=0,actionId=A.Jumper){
  const actors = [0,1].map(i=>({b:{unit:i ? .018 : .022},frame:frame()}));
  const player = {actionId,actionSerial:7,z:1};
  const s = {players:[{},{}],owner:slot,phase:P.Carry,live:0,clock:.08,blocked:false};
  s.players[slot]=player;
  const actor=actors[slot],u=actor.b.unit,ball=new V(),fx=createExpiry();
  const apply=()=>fx.apply(s,actors,ball);
  function carry(t,y,angle=0){
    s.live=t;
    actor.frame=frame(y,angle);
    ball.copy(actor.frame.ball).multiplyScalar(u);
    apply();
  }
  // The stage supplies a fresh ordinary frame and ball before each pass.
  function inbound(t,changes={}){
    Object.assign(s,{phase:P.Inbound,owner:1-slot,message:'SHOT CLOCK',live:t},changes);
    const raw=actor.frame=frame();
    ball.set(4,1,3);
    apply();
    return raw;
  }
  function untouched(t,changes){
    const raw=inbound(t,changes);
    assert.ok(raw===actor.frame,"unexpected replacement at "+t);
    same(ball,new V(4,1,3));
  }
  return {s,actor,actors,player,u,fx,apply,carry,inbound,untouched,ball};
}

for(const hz of [60,120,144])for(const slot of [0,1]){
  test('covered handoff '+hz+' Hz, outgoing slot '+slot,()=>{
    const {carry,actor,actors,s,inbound,untouched,ball,u}=setup(slot,
      slot?A.Fadeaway:A.ShotGather);
    const dt=1/hz;
    carry(-dt,50-2*dt/u,-2*dt);
    carry(0,50);
    const held=actor.frame,other=actors[1-slot].frame;
    const snapshot=JSON.stringify(held);
    for(let n=1;n<=1+Math.ceil(.14*hz);n++){
      const t=n/hz;
      if(t-dt>=.14){untouched(t);break;}
      const raw=inbound(t);
      const f=actor.frame,coast=.065*(1-Math.exp(-t/.065));
      assert.notStrictEqual(f,raw);
      assert.strictEqual(actors[1-slot].frame,other);
      assert.deepEqual(raw,frame());
      assert.equal(f.contact,false);
      near(f.origin.y,50+(2*coast-4.905*t*t)/u);
      const turn=new Q().setFromAxisAngle(axis,2*coast);
      const rotate=v=>v.clone().sub(pivot).applyQuaternion(turn).add(pivot);
      same(f.ball,rotate(held.ball.clone().sub(held.origin)).add(f.origin));
      same(ball,f.ball.clone().multiplyScalar(u));
      for(const [j,bone] of held.pose.entries()){
        const out=f.pose[j];
        assert.notStrictEqual(out.at,bone.at);
        assert.notStrictEqual(out.rotation,bone.rotation);
        if(j<J.RArm||j>=J.LThigh&&j<J.LArm)assert.deepEqual(out,bone);
        else{
          same(out.at,rotate(bone.at));
          near(Math.abs(out.rotation.dot(bone.rotation.clone().premultiply(turn))),1);
          near(out.at.clone().add(f.origin).distanceTo(f.ball),
            bone.at.clone().add(held.origin).distanceTo(held.ball));
        }
      }
      assert.equal(JSON.stringify(held),snapshot);
      const seen=ball.clone();
      inbound(t,{paused:true});
      same(ball,seen);
      assert.deepEqual(actor.frame,f);
      s.paused=false;
    }
    untouched(.3);
  });
}

test('invalid carry and interrupted inbound consume history',()=>{
  for(const change of [{clock:.101},{blocked:true},{owner:-1}]){
    const x=setup();x.carry(0,50);Object.assign(x.s,change);x.apply();x.untouched(.01);
  }
  for(const change of [{stun:1},{down:1},{z:0},{actionId:A.Idle}]){
    const x=setup();x.carry(0,50);Object.assign(x.player,change);x.apply();x.untouched(.01);
  }
  const x=setup();x.carry(0,50);x.actor.frame.contact=false;x.apply();x.untouched(.01);
  for(const change of [{phase:P.Pass},{message:'OUT'},{owner:0}]){
    const y=setup();y.carry(0,50);y.inbound(.01);y.untouched(.02,change);y.untouched(.03);
  }
  for(const t of [-1,0,.051]){
    const y=setup();y.carry(0,50);y.untouched(t);
  }
  for(const started of [true,false]){
    const y=setup();y.carry(0,50);if(started)y.inbound(.01);y.fx.reset();y.untouched(.02);
  }
});

test('serial boundary, seek and long carry gaps discard velocity',()=>{
  for(const t of [-1,.06,.01]){
    const x=setup();x.carry(0,10);
    if(t===.01)x.player.actionSerial++;
    x.carry(t,50);x.inbound(t+.01);
    near(x.actor.frame.origin.y,50-4.905*.01**2/x.u);
  }
});

test('tiny positive interval caps translation and swing; pitched soles stop at floor',()=>{
  const x=setup();x.carry(-1e-9,20,-.1);x.carry(0,1);x.apply();
  for(const t of [.001,.04,.1]){
    x.inbound(t);
    const f=x.actor.frame,c=.065*(1-Math.exp(-t/.065));
    near(f.origin.y,Math.max(0,1-(6*c+4.905*t*t)/x.u));
    near(f.pose[J.RArm].rotation.x,Math.sin(2*c));
    for(const j of [J.RFoot,J.LFoot]){
      const foot=f.pose[j],pitch=-Math.asin(new V(0,0,1).applyQuaternion(foot.rotation).y);
      assert.ok(f.origin.y+foot.at.y>=soleHeight(pitch)-1e-9);
    }
  }
});

test('an ordinary carry in another slot cannot inherit the covered actor',()=>{
  const x=setup();
  x.carry(0,40);
  x.inbound(.01);
  x.untouched(.02,{phase:P.Carry,message:''});
  x.untouched(.03);
});

test('a non-finite shot clock is not evidence of imminent expiry',()=>{
  const x=setup();
  x.s.clock=NaN;
  x.carry(0,50);
  x.untouched(.01);
});

test('a non-finite sample time cannot poison the display ball',()=>{
  const x=setup();
  x.carry(0,50);
  x.inbound(NaN);
  assert.ok(Number.isFinite(x.ball.lengthSq()));
});

test('block first signalled on the turnover cancels the pending display',()=>{
  const x=setup();
  x.carry(0,50);
  x.untouched(.01,{blocked:true});
});

test('accept the inbound reset once, then stop on a new possession or action',()=>{
  for(const interrupt of [
    x=>x.s.possessionId++,
    x=>x.player.actionSerial++,
    x=>x.player.actionId=A.Jumper,
    x=>x.s.players[1].actionSerial++,
    x=>x.s.players[1].actionId=A.ShotGather,
    x=>x.s.blocked=true,
    x=>x.s.clock=Infinity,
    x=>x.s.clock=-1
  ]){
    const x=setup();
    x.s.possessionId=8;
    x.carry(0,50);
    x.s.possessionId++;
    x.s.clock=24;
    Object.assign(x.player,{actionId:A.Idle,actionSerial:8,z:0});
    Object.assign(x.s.players[1],{actionId:A.Idle,actionSerial:3});
    for(const t of [.01,.02]){
      const raw=x.inbound(t);
      assert.notStrictEqual(x.actor.frame,raw);
    }
    interrupt(x);
    x.untouched(.03);
    Object.assign(x.s,{clock:24,blocked:false,possessionId:9});
    Object.assign(x.player,{actionId:A.Idle,actionSerial:8});
    Object.assign(x.s.players[1],{actionId:A.Idle,actionSerial:3});
    x.untouched(.04);
  }
});

test('missing or replaced cast cancels the wipe without touching the next ball',()=>{
  for(const slot of [0,1])for(const replacement of ['missing','frame','swap']){
    const x=setup();
    x.carry(0,50);
    x.inbound(.01);
    const prior=x.actors[slot];
    x.actors[slot]=replacement==='missing'?undefined:
      replacement==='frame'?{b:prior.b}:{...prior,frame:frame()};
    x.s.live=.02;
    x.ball.set(2,3,4);
    const before=x.actors[slot]?.frame;
    x.apply();
    same(x.ball,new V(2,3,4));
    assert.strictEqual(x.actors[slot]?.frame,before);
    x.actors[slot]=prior;
    x.untouched(.03);
  }
});
