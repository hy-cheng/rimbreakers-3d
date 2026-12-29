const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPushOff,createLanding} from './pushOff';
    export {soleHeight} from '../toon/shoes';
    export {v} from '../toon/mesh';
    export {Quaternion} from 'three';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},platform:'node',bundle:true,write:false
});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createPushOff,soleHeight,v,Quaternion,A,P}=mod.exports;

function landingFixture(unit){
  const landing=mod.exports.createLanding(),source=fixture(unit);
  return (tick,height,options={})=>{
    const {frame}=source.sample(0,A.Idle,{single:!options.pair});
    frame.origin.y=height/unit;
    frame.contact=!!options.held;
    frame.guided=!!options.guided;
    for(const j of [8,15]){
      frame.pose[j].at.set(0,70,0);
      frame.pose[j+1].at.set(0,56,6);
      frame.pose[j+2].at.set(0,60,18);
    }
    for(let k=19;k<57;k++){
      const palm=frame.pose[k<38?10:17];
      frame.pose.push({at:palm.at.clone().add(v(k*.01,2,-1)),rotation:new Quaternion()});
    }
    const actor={b:{unit},frame};
    const p={index:0,vx:options.speed??0,vy:options.forward??0,z:options.hang?0:height,down:options.down,
      actionId:options.action??(options.hang?A.Dunk_Tomahawk:A.ReboundGrab)};
    landing.apply({players:[p],live:1+tick/60},[actor]);
    const f=actor.frame;
    const world=(f,k)=>f.pose[k].at.clone().add(f.origin);
    if(options.held||options.guided){
      for(let k=19;k<57;k++)assert.ok(world(f,k).distanceTo(world(frame,k))<1e-6,'digit '+k+' left its palm');
    }
    for(const j of [5,12,...(options.held||options.guided?[8,15]:[])]){
      assert.ok(world(f,j+2).distanceTo(world(frame,j+2))<1e-6);
      for(const k of [j,j+1]){
        const length=f=>f.pose[k].at.distanceTo(f.pose[k+1].at);
        assert.ok(Math.abs(length(frame)-length(f))<1e-6);
      }
    }
    if(options.shift)return f.origin.clone().sub(frame.origin).multiplyScalar(unit);
    return (frame.origin.y-f.origin.y)*unit;
  };
}

test('impact follows visible touchdown through rim hangs and ball catches',()=>{
  for(const unit of [.018,.0247])for(const opts of [{hang:true},{held:true},{}]){
    const sample=landingFixture(unit);
    for(const [t,h] of [.85,.4,.16,0].entries())assert.equal(sample(t,h,opts),0);
    const depths=Array.from({length:26},(_,i)=>sample(i+4,0,opts));
    assert.ok(depths[5]>.14&&depths[5]>depths[0]&&depths[5]>depths[13]);
    assert.equal(depths.at(-1),0);
  }
});

test('a moving catch brakes over the first post and keeps every finger on the ball',()=>{
  for(const unit of [.018,.0247])for(const held of [true,false]){
    const sample=landingFixture(unit),opts={held,guided:!held,forward:2.5};
    sample(0,.85,opts);sample(1,.14,opts);sample(2,0,opts);
    const path=Array.from({length:26},(_,i)=>sample(3+i,0,{...opts,forward:-2.5,shift:true}));
    assert.ok(path[5].x<-.01&&path[5].z>.035&&path[5].z<.05);
    assert.ok(path[0].z<path[5].z&&path[14].z<path[5].z);
    assert.equal(path.at(-1).length(),0);
    const still=landingFixture(unit);
    still(0,.7);still(1,0,{pair:true});
    const center=still(2,0,{pair:true,shift:true});
    assert.equal(Math.hypot(center.x,center.z),0);
  }
});

test('a long airborne stride cannot arm the jump landing pass',()=>{
  for(const action of [A.Sprint,A.Cut,A.Run,A.Dribble,A.GuardShuffleL]){
    const sample=landingFixture(.0247);
    for(const [i,height] of [.06,.18,.22,.11,0,0,0,.15,.21,0,0,0].entries())
      assert.equal(sample(i,height,{hang:true,action,speed:6}),0);
  }
});

test('small hops soften less, moving landings recover sooner and falls cancel',()=>{
  function load(height,speed=0){
    const sample=landingFixture(.02);
    sample(0,height);sample(1,.06);sample(2,0,{speed});
    return Array.from({length:23},(_,i)=>sample(i+3,0,{speed}));
  }
  assert.ok(load(.15)[5]<load(.9)[5]);
  assert.ok(load(.9,5)[13]<load(.9)[13]);
  const sample=landingFixture(.02);
  sample(0,.6);sample(1,0);
  assert.ok(sample(2,0)>0);
  assert.equal(sample(3,0,{down:true}),0);
  assert.equal(sample(4,0),0);
  assert.equal(sample(0,0),0);
});

function fixture(unit){
  const push=createPushOff(),actor={b:{unit}};
  function sample(t,a,options={}){
    const z=t>0?.16*t-.005*t*t:0;
    const pose=Array.from({length:19},()=>({at:v(0,48,0),rotation:new Quaternion()}));
    for(const j of [5,12]){
      const x=j===5?-5:5;
      const y=soleHeight(0)+(j===12&&options.single?9:0)+(options.gap??0);
      const d=48-y,h=(23**2-27.8**2+d*d)/(2*d);
      pose[j].at.set(x,48,0);
      pose[j+1].at.set(x,48-h,Math.sqrt(23**2-h*h));
      pose[j+2].at.set(x,y,0);
    }
    const frame={pose,origin:v(0,z/unit,0),contact:!!options.contact};
    actor.frame=frame;
    const p={index:0,z,actionId:a,x:0,y:0,air:options.air??0,actionFlags:z>0?8:0};
    const state={players:[p],live:1+t/60,phase:P.Shot,ballX:options.close?.24:2,ballY:0,
      ballZ:options.height??1,owner:1,blocked:!!options.blocked};
    push.apply(state,[actor]);
    assert.equal(frame.pose[0].at.y,48);
    assert.equal(frame.origin.y,z/unit);
    const f=actor.frame;
    for(const j of [5,12]){
      const dist=k=>f.pose[k].at.distanceTo(f.pose[k+1].at);
      assert.ok(Math.abs(dist(j)-23)<1e-5&&Math.abs(dist(j+1)-27.8)<1e-5);
    }
    const shoe=f.pose[7],pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
    return {hip:(f.origin.y+f.pose[0].at.y)*unit,clearance:(shoe.at.y+f.origin.y-soleHeight(pitch))*unit,
      pitch,span:f.pose[5].at.distanceTo(shoe.at),frame,f};
  }
  return {sample,push};
}

test('a grounded block windup loads once and releases on the first airborne tick',()=>{
  for(const unit of [.018,.0247])for(const ticks of [6,9]){
    const {sample}=fixture(unit);
    const start=sample(-ticks,A.Idle);
    let last=start;
    for(let i=1;i<=ticks;i++){
      last=sample(i-ticks,A.Block,{air:i/60});
      assert.ok(Math.abs(last.clearance)<.001);
    }
    assert.ok(last.hip<start.hip-.05);
    const lift=sample(1,A.Block,{air:(ticks+1)/60});
    assert.equal(lift.frame.origin.y,lift.f.origin.y);
    assert.ok(lift.hip>last.hip&&lift.pitch>0);
  }
});
test('the descending rebound foot finishes its step without planting the free leg',()=>{
  const {sample}=fixture(.0247);
  sample(-1,A.Run,{single:true,gap:6});
  sample(0,A.Run,{single:true,gap:3.6});
  const hit=sample(1,A.ReboundGrab,{single:true});
  assert.ok(hit.clearance<.001);
  assert.ok(hit.f.pose[14].at.y-hit.f.pose[7].at.y>8);
  assert.ok(sample(5,A.ReboundGrab,{single:true}).span>49);
});
test('a running rebound can finish on the last supporting toe',()=>{
  const {sample}=fixture(.0247);
  sample(-2,A.Run,{single:true});
  sample(-1,A.Run,{single:true,gap:1.2});
  sample(0,A.Run,{single:true,gap:3.3});
  const toe=sample(1,A.ReboundGrab,{single:true});
  assert.ok(Math.abs(toe.clearance)<.001);
  assert.ok(toe.f.pose[14].at.y-toe.f.pose[7].at.y>8);
});
test('a high carom allows a push under the ball but a reachable ball keeps its deadline',()=>{
  for(const height of [1,3.5]){
    const {sample}=fixture(.0247);
    const opts={close:true,height};
    sample(-1,A.BoxOut,opts);
    const start=sample(0,A.BoxOut,opts);
    const lift=sample(1,A.Block,opts);
    if(height>3)assert.ok(lift.hip-start.hip<.06);
    else assert.equal(lift.frame.origin.y,lift.f.origin.y);
    const grip=sample(10,A.Block,opts);
    assert.equal(grip.frame.origin.y,grip.f.origin.y);
  }
});
test('a deflection keeps the swat height while the planted leg extends',()=>{
  const {sample}=fixture(.018);
  sample(0,A.Idle,{blocked:true});
  const lift=sample(1,A.Block,{blocked:true});
  assert.equal(lift.f.origin.y,lift.frame.origin.y);
  assert.ok(lift.span>49);
});
test('box-out settles the support shoe without pulling the raised heel onto the floor',()=>{
  const {sample}=fixture(.0247);
  sample(-1,A.Contest);
  const seated=sample(0,A.BoxOut,{gap:2,single:true});
  assert.ok(Math.abs(seated.clearance)<.001);
  assert.ok(seated.f.pose[14].at.y-seated.f.pose[7].at.y>8);
});
test('block and rebound load, roll over the tread, extend and merge at apex',()=>{
  for(const unit of [.018,.0247])for(const action of [A.Block,A.ReboundGrab]){
    const {sample}=fixture(unit);
    for(let t=-9;t<0;t++)sample(t,A.BoxOut);
    const start=sample(0,A.BoxOut);
    const rise=Array.from({length:13},(_,i)=>sample(i+1,action));
    assert.ok(start.hip<46*unit&&rise[0].hip<start.hip);
    assert.ok(rise[0].pitch<.02&&rise[2].pitch>.45);
    assert.ok(rise.slice(0,3).every(q=>Math.abs(q.clearance)<.001));
    assert.ok(rise.find(q=>q.clearance>.01).span>49&&rise[5].clearance>.04);
    assert.ok(rise.every((q,i)=>!i||q.hip-rise[i-1].hip<.225));
    assert.equal(rise[12].frame,rise[12].f);
  }
});

test('the post points down and stays long just after toe-off without pulling the swing leg',()=>{
  for(const unit of [.018,.0247]){
    const {sample}=fixture(unit);
    const single={single:true};
    sample(0,A.Contest,single);
    const rise=Array.from({length:11},(_,i)=>sample(i+1,A.Block,single));
    assert.ok(Math.abs(rise[3].pitch-.73)<.001);
    const peak=rise[5];
    assert.ok(rise[4].pitch>.82&&rise[4].span>50.3);
    const cap=65*Math.PI/180;
    assert.ok(peak.clearance>0&&Math.abs(peak.pitch-cap)<1e-6&&peak.span>50.3);
    assert.ok(rise.every(q=>q.pitch<=cap+1e-6&&q.clearance>=-1e-6));
    assert.deepEqual(peak.f.pose[14].rotation,peak.frame.pose[14].rotation);
    assert.ok(peak.f.pose[14].at.y+peak.f.origin.y-soleHeight(0)>9);
    assert.ok(rise[7].pitch<peak.pitch&&rise[10].pitch<.001);
  }
});
test('attacking jumps keep the carry, free knee and source pose intact',()=>{
  for(const action of [A.Jumper,A.HookShot,A.Dunk_OneHand,A.Dunk_TwoHand,A.Dunk_Windmill,
    A.Floater,A.Layup_L,A.Layup_R,A.Fadeaway,A.JumpPass,A.Putback]){
    const {sample,push}=fixture(.021);
    const opts={single:true,contact:true};
    sample(0,A.Dribble,opts);
    const {f,frame,span}=sample(4,action,opts);
    assert.ok(span>49);
    assert.deepEqual(f.origin,frame.origin);
    for(const k of [0,2,10,12,13,14,17])assert.deepEqual(f.pose[k],frame.pose[k]);
    push.reset();
    const next=sample(5,action,opts);
    assert.equal(next.frame,next.f);
  }
});
test('a closeout never pulls the trailing shoe across the floor during the press',()=>{
  const {sample}=fixture(.018);
  sample(0,A.Contest,{single:true});
  for(let t=1;t<=4;t++){
    const {f}=sample(t,A.Block,{single:true});
    const shoe=f.pose[14],pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
    assert.ok(shoe.at.y+f.origin.y-soleHeight(pitch)>8.99);
  }
});
