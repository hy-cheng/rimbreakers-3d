const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createMomentClock} from './momentClock';
    export {momentFor} from './moment';
    export {CourtCamera} from '../court';
    export {Joint as J,v} from '../toon/mesh';
    export {Quaternion} from 'three';
    export {soleHeight} from '../toon/shoes';
    export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createMomentClock,momentFor,CourtCamera,J,v,Quaternion,soleHeight,A,P,F}=mod.exports;

function court(reduced=false,owner=0){
  const cam=new CourtCamera(),clock=createMomentClock(reduced),ball=v(9,2.2,0);
  const players=Array.from({length:6},(_,index)=>({
    index,team:index<3?0:1,id:String(index),x:index<3?8:-8,y:0,z:0,vx:index<3?1:-1,vy:0,
    actionId:A.Run,actionFlags:0,actionAge:0,actionSpan:1,actionPartner:-1,actionPhase:0,
    ultReady:false,ultName:'Dunk of Death',meter:0,dunks:0
  }));
  const actors=players.map(p=>{
    const pose=[];
    for(const j of [J.LFoot,J.RFoot]){
      pose[j]={at:v(j===J.LFoot?-8:9,soleHeight(0),0),rotation:new Quaternion()};
    }
    return {b:{unit:.02},frame:{pose,origin:v(p.x/.02,0,0)}};
  });
  function step(i,fields={},actor={},left=0,right=.1){
    const p={...players[owner],...actor};
    const s={players:players.map(q=>q.index===owner?p:q),owner,team:p.team,phase:P.Carry,courtLen:24,
      live:i/60,rimInset:1.5,score:[0,0],...fields};
    const pose=actors[owner].frame.pose;
    pose[J.LFoot].at.y=soleHeight(0)+left/.02;
    pose[J.RFoot].at.y=soleHeight(0)+right/.02;
    const before=JSON.stringify(s);
    const m=clock.sample(cam,s,actors,ball);
    assert.equal(before,JSON.stringify(s),'mutated the simulation');
    assert.equal(momentFor(cam),m);
    return m;
  }
  return {step,cam,clock};
}
const tell={phase:P.Tell,playDuration:.24,playElapsed:.2333};
const dunk={phase:P.Dunk,dunkClip:'ProtectedDunk',dunkTakeoff:.18,playDuration:1,playElapsed:0,ultimate:true};
const leap={actionId:A.UltimateExec,actionPartner:3,actionFlags:F.Airborne|F.Ultimate};
const inbound={phase:P.Inbound,owner:3,score:[2,0]};

test('a paid approach is quiet, and the tell, jump, score and visible landing are one event',()=>{
  const {step}=court();
  assert.equal(step(0,{}, {ultReady:true,meter:100}),undefined);
  assert.equal(step(1,{caller:0,banner:'DUNK OF DEATH'}),undefined);
  const {id,charge}=step(2,tell);
  assert.ok(charge>.95);
  const windup=step(3,dunk,leap);
  assert.equal(windup.id,id);assert.equal(windup.charge,charge);
  assert.equal(windup.partner,3);
  const takeoff=step(4,dunk,leap,.08,.21);
  assert.equal(takeoff.launchAge,0);
  assert.equal(takeoff.launch.x,7.84);
  assert.equal(takeoff.hitAge,-1);
  step(5,dunk,leap,.5,.42);
  const hit=step(6,inbound,{dunks:1},.52,.45);
  assert.equal(hit.hitAge,0);assert.equal(hit.landAge,-1);
  assert.ok(hit.focus.equals(hit.rim));assert.equal(hit.id,id);
  assert.equal(step(7,inbound,{dunks:1},.21,.31).hitAge,1);
  assert.equal(step(8,inbound,{dunks:1},.12,.08).landAge,-1);
  const contact=step(9,inbound,{dunks:1},.12,.002);
  assert.equal(contact.landAge,0);assert.equal(contact.landing.x,8.18);
  assert.equal(contact.hitAge,3);
});

test('a missed, cancelled, blocked or unrelated score never strikes the basket',()=>{
  for(const [fields,p] of [
    [{phase:P.Loose,rimHit:true},{}],[{phase:P.Pass},{}],
    [{...inbound,blocked:true},{dunks:1}],[inbound,{}],
    [{phase:P.Inbound,score:[0,2]},{dunks:1}]
  ]){
    const {step}=court();
    step(1,dunk);step(2,dunk,leap,.2,.21);
    assert.equal(step(3,fields,p).hitAge,-1);
    assert.equal(step(4,inbound,{dunks:1}).hitAge,-1);
  }
});

test('pause, redraw, rewind, jump cut and disposal leave no duplicate or stale event',()=>{
  const {step,cam,clock}=court();
  step(20,dunk);step(21,inbound,{dunks:1});
  assert.equal(step(21,{...inbound,paused:true},{dunks:1}).hitAge,0);
  assert.equal(step(21,inbound,{dunks:1}).hitAge,0);
  assert.equal(step(22,inbound,{dunks:1}).hitAge,1);
  assert.equal(step(15),undefined);
  step(16,dunk);assert.equal(step(130),undefined);
  step(131,dunk);clock.reset();
  assert.equal(momentFor(cam),undefined);
});

test('the tier belongs to this attempt, including a poster awarded after takeoff',()=>{
  const {step}=court();
  assert.equal(step(0),undefined);
  assert.equal(step(1,{},{actionId:A.Layup_R}).strength,.05);
  assert.equal(step(2,{},{actionId:A.Layup_R,layContest:2}).strength,.15);
  const plain=step(3,{phase:P.Dunk,dunkClip:'Dunk_D'},{actionId:A.Dunk_OneHand});
  assert.equal(plain.strength,.30);assert.equal(plain.kind,'dunk');
  assert.equal(step(4,{phase:P.Dunk,dunkClip:'Power_Drop_Step'}).strength,.50);
  const poster=step(5,{phase:P.Dunk,dunkClip:'Power_Drop_Step',dunkPoster:true});
  assert.equal(poster.strength,.75);assert.equal(poster.poster,true);
  assert.equal(step(6,dunk).strength,1);
});

test('signature kinds have no invented defender and mirror the rim',()=>{
  for(const [name,kind] of [['Dunk of Death','death'],['Between the Legs Dunk','between'],['Under Both Legs','under']]){
    const {step}=court(true,3);
    const m=step(1,{...dunk,caller:3},{ultName:name});
    assert.equal(m.kind,kind);assert.equal(m.reduced,true);
    assert.equal(m.rim.x,-10.5);assert.equal(m.partner,-1);
  }
});

test('the post fake is not a shot. The up-and-under and retreat use their own release ticks',()=>{
  const {step}=court();
  const post={actionId:A.PumpFake,actionFlags:F.Signature,ultName:'BBQ Chicken'};
  assert.equal(step(1,{},{...post,actionSpan:124/60}),undefined);
  assert.equal(step(2,{},{...post,actionSpan:159/60}).kind,'shake');
  assert.equal(step(3,{phase:P.Shot},{actionId:A.HookShot}).hitAge,0);
  for(const name of ['Between the Legs Stepback','Shammgod','Spin Out']){
    const {step}=court();
    const shot={phase:P.Shot,ultimate:true},actor={ultName:name,actionId:A.UltimateExec,actionFlags:F.Ultimate};
    assert.equal(step(1,tell,actor).hitAge,-1);
    assert.equal(step(2,shot,{...actor,actionAge:123/60}).hitAge,-1);
    assert.equal(step(3,shot,{...actor,actionAge:124/60}).hitAge,0);
  }
});

test('a counter owns the reaction at contact. A buff requires an observed spend',()=>{
  const {step}=court();
  step(8,dunk,leap);
  const stop={actor:3,victim:0,age:.14,hit:.15,duration:.6,contactX:7,contactY:-1,contactZ:2};
  const counter=step(9,{phase:P.Dunk,blocked:true,stop});
  assert.equal(counter.defense,true);
  assert.equal(counter.owner,3);assert.equal(counter.partner,0);assert.equal(counter.dunk,false);
  assert.equal(counter.hitAge,-1);
  const hit=step(10,{blocked:true,stop:{...stop,age:.16}});
  assert.equal(hit.hitAge,0);assert.deepEqual(hit.focus.toArray(),[7,2,-1]);
  const buff=court();
  assert.equal(buff.step(1,{},{ultName:'Overdrive',meter:100,ultReady:true}),undefined);
  assert.equal(buff.step(2,{},{ultName:'Overdrive'}).hitAge,0);
  assert.equal(buff.step(3,{},{ultName:'Overdrive'}).hitAge,1);
});

test('camera kick is local, redraw-safe, finished at +24 and disabled for reduced motion',()=>{
  for(const reduced of [false,true]){
    const {step,cam}=court(reduced);
    cam.resize(1280,720);
    const base=cam.lens.projectionMatrix.clone();
    step(1,dunk);step(2,inbound,{dunks:1});
    const frame=()=>{cam.ultimateFocus({},-1,Infinity);return cam.lens.projectionMatrix.clone();};
    const kick=frame();
    assert.equal(kick.equals(base),reduced);assert.ok(kick.equals(frame()));
    for(let t=3;t<=26;t++)step(t,inbound,{dunks:1});
    assert.ok(frame().equals(base));
  }
});

test('Orbital holds its trail until the apex and ignores the short retreat hop',()=>{
  const {step}=court();
  const p={ultName:'Orbital Three',actionId:A.UltimateExec,actionFlags:F.Ultimate|F.Airborne};
  const shot={phase:P.Shot,ultimate:true,playTakeoff:4/60,playApex:18/60,playDuration:1.25};
  const id=step(0,tell,p).id;
  for(let i=1;i<=19;i++){
    const z=i===2?.11:i<5?0:.12*(i-4);
    const m=step(i,{...shot,playElapsed:i/60},{...p,z},z,z);
    assert.equal(m.id,id);
    assert.equal(m.launchAge,i<5?-1:i-5);
    assert.equal(m.hitAge,i<18?-1:i-18);
    assert.equal(m.dunk,false);
  }
});

test('High Arc follows a paid elevated fade, never a regular fade with the same loadout',()=>{
  const {step}=court();
  const actor={ultName:'High Arc',actionId:A.Fadeaway,ultReady:true,meter:100};
  assert.equal(step(0,{},actor),undefined);
  assert.equal(step(1,{},actor),undefined);
  const paid={...actor,ultReady:false,meter:0};
  assert.equal(step(2,{},paid).launchAge,-1);
  const m=step(3,{},{...paid,z:.08},.15,.09);
  assert.equal(m.name,'High Arc');assert.equal(m.launchAge,0);
  assert.deepEqual(m.launch.toArray(),[7.84,0,0]);
  assert.equal(m.hitAge,-1);
  assert.equal(step(4,{phase:P.Shot},paid,.45,.42).hitAge,0);
});
