const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearContact} from './gearContact';
export {rest} from '../toon/rig';
export {athlete} from '../toon/roster';
export {fitCourtHeight} from '../play/height';
export {Joint} from '../toon/mesh';
export {EWebAction as A} from '../../sim/types';
export {Scene,Vector3} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require','document','Path2D',outputFiles[0].text)(mod,require,{createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>({})})})},class {});
const {createGearContact,rest,athlete,fitCourtHeight,Joint,A,Scene,Vector3}=mod.exports;

const ids=['noFly','pickpocket','butterfingers','mobileWall','bigPost','tooSmall','happyFeet','personalSpace',
  'spinCycle','sideStepper','fadeOnly','cloudWalker','frontcourt','pitStop','secondServing','rollGod','heatCheck'];
const spots=[[0,0],[3,1],[-3,2],[0,.8],[4,4],[-4,4]];
// Six stock bodies. The activated hand sweeps and the shooter retreats.
function play(tick,change={}){
  const actors=spots.map(([x,y],index)=>{
    const b=fitCourtHeight(athlete(index%2?'malik':'tala')),pose=rest(b);
    const floor={index,team:index<3?0:1,x,y,z:0,vx:0,vy:0,faceX:0,faceY:1,actionId:0,actionPartner:-1};
    if(!index){
      const k=Math.min(1,tick/12);
      floor.y-=k*.8;floor.vy=-3;
      for(const j of [Joint.RPalm,Joint.RFingers])pose[j].at.set(-25+40*k,92-20*k,24);
    }
    const origin=new Vector3(floor.x/b.unit,0,floor.y/b.unit);
    return {b,floor,frame:{pose,origin},model:{}};
  });
  return {state:{live:10+tick/60,owner:-1,players:actors.map(a=>a.floor),...change},actors,ball:new Vector3(9,1,9)};
}
const cue=(id,age,more={})=>({id,slot:0,tier:2,age,duration:36,phase:'trigger',serial:7,...more});
function stage(){
  const scene=new Scene(),fx=createGearContact(scene),mesh=scene.children[0];
  const read=()=>['puff','look','flow'].map(n=>Array.from(mesh.geometry.attributes[n].array.slice(0,mesh.geometry.instanceCount*4)));
  const step=(id,t,more,change)=>{const s=play(t,change);fx.sample(s.state,s.actors,s.ball,[cue(id,t,more)],false);return read();};
  return {scene,fx,mesh,read,step};
}
const puffs=([p,l,f])=>Array.from({length:p.length/4},(_,i)=>({x:p[4*i],y:p[4*i+1],z:p[4*i+2],size:p[4*i+3],
  alpha:l[4*i+1],tone:l[4*i+2],dx:f[4*i],dy:f[4*i+1],dz:f[4*i+2],stretch:f[4*i+3]}));
const run=(id,end,more,change)=>{const s=stage();let out;for(let t=0;t<=end;t++)out=s.step(id,t,more,change);s.fx.dispose();return puffs(out);};
const mean=(list,key)=>list.reduce((n,o)=>n+o[key],0)/list.length;

test('each activation is visible, finite, near its player and gone by its own duration',()=>{
  for(const id of ids)for(const duration of [18,36,60]){
    const s=stage();let peak=0;
    for(let t=0;t<duration;t++){
      const list=puffs(s.step(id,t,{duration}));
      for(const o of list){
        assert.ok(Object.values(o).every(Number.isFinite),id);
        assert.ok(o.y>=0&&o.y<2.3&&Math.hypot(o.x,o.z)<2.2,id+' '+JSON.stringify(o));
        assert.ok(o.size>.02&&o.size<.4&&o.alpha<=.85,id);
      }
      peak=Math.max(peak,list.reduce((n,o)=>n+o.alpha,0));
      // No visible air may be cut off on the last tick.
      if(t===duration-1)assert.ok(list.every(o=>o.alpha<.06),id+' ends at '+duration);
    }
    assert.ok(peak>2,id+' peak '+peak);
    s.step(id,duration,{duration});
    assert.equal(s.mesh.visible,false);
    s.fx.dispose();
  }
});
test('a held or repeated tick does not restart or advance the air',()=>{
  for(const id of ids){
    const s=stage();let held;
    for(let t=0;t<=9;t++)held=s.step(id,t);
    for(let n=0;n<4;n++)assert.deepEqual(s.step(id,9,{}, {paused:true}),held,id);
    const next=s.step(id,10),plain=stage();let straight;
    for(let t=0;t<=10;t++)straight=plain.step(id,t);
    assert.deepEqual(next,straight,id);
    s.fx.dispose();plain.fx.dispose();
  }
});
test('reset and rewind replay the same result',()=>{
  for(const id of ids){
    const s=stage();let first,again;
    for(let t=0;t<=12;t++)first=s.step(id,t);
    for(let t=0;t<=12;t++)again=s.step(id,t);
    assert.deepEqual(again,first,id);
    s.fx.reset();assert.equal(s.mesh.visible,false);
    for(let t=0;t<=12;t++)again=s.step(id,t);
    assert.deepEqual(again,first,id);
    s.fx.dispose();
  }
});
test('other phases, another artist’s gear, missing poses and reduced motion stay clear',()=>{
  const s=stage(),f=play(5);
  const show=(c,reduced=false)=>{s.fx.sample(f.state,f.actors,f.ball,[c],reduced);return s.mesh.visible;};
  for(const phase of ['launch','post','shot','pass'])assert.equal(show(cue('noFly',5,{phase})),false);
  for(const id of ['overdrive','afterburner','diesel','headStart','frequentFlyer','runway','oneWay','highRise',
    'ghostPass','airMail','captainHook','glassArtist'])assert.equal(show(cue(id,5)),false,id);
  assert.equal(show(cue('mobileWall',5)),true);
  assert.equal(show(cue('mobileWall',5),true),false);
  f.actors[0].frame=undefined;
  assert.equal(show(cue('mobileWall',5)),false);
  s.fx.dispose();
});
test('the physical motions keep their own direction and height',()=>{
  // The player retreats toward negative z, so kicked powder goes forward.
  for(const id of ['personalSpace','sideStepper','fadeOnly'])assert.ok(mean(run(id,12),'dz')>.5,id);
  for(const id of ['mobileWall','bigPost','personalSpace','sideStepper','spinCycle'])
    assert.ok(Math.max(...run(id,10).map(o=>o.y))<.65,id);
  for(const id of ['noFly','pickpocket','secondServing','rollGod'])assert.ok(mean(run(id,8),'y')>.5,id);
  assert.ok(mean(run('frontcourt',20),'dy')>.9);
  assert.ok(mean(run('secondServing',8),'dy')<-.8);
});
test('a screen bursts where the teammate hit the defender',()=>{
  for(const id of ['mobileWall','rollGod']){
    const s=stage(),f=play(0);
    Object.assign(f.actors[3].floor,{actionId:A.ScreenHit,actionPartner:1,x:3,y:1.7});
    for(let t=0;t<=6;t++)s.fx.sample(f.state,f.actors,f.ball,[cue(id,t)],false);
    const list=puffs(s.read());
    assert.ok(Math.abs(mean(list,'x')-3)<.35,id);
    f.actors[3].floor.actionId=0;
    s.fx.sample(f.state,f.actors,f.ball,[cue(id,7)],false);
    assert.ok(Math.abs(mean(puffs(s.read()),'x')-3)<.35,id+' stays');
    s.fx.dispose();
  }
});
test('a carried ball stays clean',()=>{
  const s=stage();
  for(const id of ['secondServing','pickpocket','butterfingers','heatCheck'])for(let t=0;t<30;t++){
    const f=play(t,{owner:0}),a=f.actors[0];
    f.ball.copy(a.frame.pose[Joint.RFingers].at).add(a.frame.origin).multiplyScalar(a.b.unit);
    s.fx.sample(f.state,f.actors,f.ball,[cue(id,t)],false);
    for(const o of puffs(s.read()))assert.ok(Math.hypot(o.x-f.ball.x,o.y-f.ball.y,o.z-f.ball.z)>.16,id);
  }
  s.fx.dispose();
});
test('sustained recovery continues, then releases cleanly',()=>{
  for(const id of ['frontcourt','pitStop']){
    const s=stage(),seen=[];
    for(let t=0;t<180;t++)seen.push(puffs(s.step(id,t,{duration:180})).reduce((n,o)=>n+o.alpha,0));
    assert.ok(seen.slice(20,140).every(n=>n>1),id);
    assert.ok(seen[179]<.1,id);
    s.fx.dispose();
  }
});
test('a full floor stays in one bounded depth-tested draw',()=>{
  const s=stage(),f=play(8);
  s.fx.sample(f.state,f.actors,f.ball,f.actors.flatMap((_,slot)=>ids.map((id,i)=>cue(id,8,{slot,serial:i}))),false);
  assert.equal(s.scene.children.length,1);
  assert.ok(s.mesh.geometry.instanceCount<=180);
  assert.equal(s.mesh.material.depthTest,true);assert.equal(s.mesh.material.depthWrite,false);
  s.fx.dispose();assert.equal(s.scene.children.length,0);
});
// Recorded 60 Hz heights in metres: a block hand, and a fade with its gather hop.
const reach=[2.04,2.12,2.25,2.32,2.51,2.70,2.89,3.06,3.21,3.34,3.44,3.49,3.55,3.59,3.61,3.62,3.61,3.58,
  3.53,3.43,3.30,3.14,2.99,2.83,2.66,2.48,2.30,2.11,1.91,1.56,1.33,1.21,1.19,1.24,1.37,1.51];
const hop=[0,0,.005,.018,.033,.042,.033,.018,.005,0,0,0,0,0,0,0,0,0,0,0,0,.068,.236,.391,.532,.661,.778,
  .883,.976,1.058,1.124,1.179,1.222,1.253,1.273,1.28];
function replay(id,ticks,pose,duration=ticks){
  const s=stage(),out=[];
  for(let t=0;t<ticks;t++){
    const f=play(t),a=f.actors[0];pose(a,t);
    s.fx.sample(f.state,f.actors,f.ball,[cue(id,t,{duration})],false);out.push(puffs(s.read()));
  }
  s.fx.dispose();return out;
}
const air=list=>list.reduce((n,o)=>n+o.alpha,0);
test('the block accent opens at the top of the reach, never along the way up',()=>{
  const block=(a,t)=>{for(const j of [Joint.RPalm,Joint.RFingers])a.frame.pose[j].at.set(10,reach[t]/a.b.unit,20);};
  const frames=replay('noFly',36,block),top=Math.max(...reach);
  // The wing has its own fixed streak. The wake varies with hand speed.
  const wing=frames.map(l=>l.filter(o=>Math.abs(o.stretch-1.2)<1e-5));
  const first=wing.findIndex(l=>l.length);
  assert.ok(reach[first]>top-.2,'opens at '+first);
  for(const t of [13,14,15,16])assert.ok(Math.abs(mean(wing[t],'y')-top)<.3&&air(wing[t])>1,'tick '+t);
  assert.ok(Math.min(...wing.flat().map(o=>o.y))>top-.45);
  // The wake still climbs with the hand from the first ticks.
  assert.ok(frames[6].length>3&&air(frames[6])>.8);
});
test('the block air stays on the hand and is gone as soon as it falls',()=>{
  // The recorded hand peaks on tick 15. Tick 19 is T2921 in that game.
  const block=(a,t)=>{for(const j of [Joint.RPalm,Joint.RFingers])a.frame.pose[j].at.set(10,reach[t]/a.b.unit,20);};
  const peak=reach.indexOf(Math.max(...reach));
  for(const duration of [36,54]){
    const frames=replay('noFly',Math.min(duration,reach.length),block,duration);
    const wing=frames.map(l=>l.filter(o=>Math.abs(o.stretch-1.2)<1e-5));
    assert.ok(air(wing[peak])>2,'full at the peak');
    assert.ok(air(wing[peak+2])<.6*air(wing[peak])&&air(wing[peak+3])<.25*air(wing[peak]),'drops at once');
    for(let t=peak;t<peak+4;t++)for(const o of wing[t])
      assert.ok(o.y-reach[t]<.05&&reach[t]-o.y<.3,'on the hand at '+t);
    for(const l of frames.slice(peak+4))assert.equal(l.length,0,'clear for '+duration);
  }
});
test('the fade keeps its gather light and saves the tall plume for takeoff',()=>{
  const jump=(a,t)=>{const z=hop[Math.min(t,hop.length-1)];a.floor.z=z;a.frame.origin.y=z/a.b.unit;};
  const launch=21;
  for(const duration of [36,54]){
    const frames=replay('fadeOnly',duration,jump);
    const high=l=>Math.max(0,...l.filter(o=>o.alpha>.05).map(o=>o.y));
    const early=frames.slice(0,launch),late=frames.slice(launch+1);
    assert.ok(Math.max(...early.map(high))<.2,'light gather');
    assert.ok(Math.max(...late.map(high))>.4,'tall plume '+duration);
    assert.ok(Math.max(...late.map(air))>2*Math.max(...early.map(air)));
    assert.ok(air(frames[launch+4])>2,'visible at once');
    // It stays on the court where the shoe was, in front of the retreat.
    for(const o of frames[launch+6])assert.ok(o.y<.7&&o.z>-1.1);
    assert.ok(mean(frames[launch+6],'dz')>.5);
    const sides=frames[launch+6].map(o=>Math.sign(o.dx));
    assert.ok(sides.includes(1)&&sides.includes(-1),'split');
    assert.ok(frames.at(-1).every(o=>o.alpha<.06),'clear by '+duration);
  }
});
