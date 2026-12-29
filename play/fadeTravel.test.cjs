const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createFadeTravel} from './fadeTravel';
    export {Joint} from '../toon/mesh';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {Vector3} from 'three';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,createFadeTravel,Joint,CourtCamera,WasmSimClient,Vector3}=mod.exports;

// Side Fade gameplay pair. Pump first to spend the live dribble, then
// hold the lateral direction together with the shot, never a flick.
for(const [player,side] of [[8,-1],[50,1]])test('side fade carries across release and descent at 60 Hz '+player,async()=>{
  const sim=new WasmSimClient(),camera=new CourtCamera(),ball=new Vector3();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert(sim.mod._sim_init());
  sim.startMatch(1,false,300,3,false,[player,player===8?10:8,7,11,26,24]);
  sim.setFirstStep(true);
  camera.setCameraMode('broadcast');
  camera.resize(960,540);
  let cast,prev=0,prior,from;
  for(let i=1;i<=271;i++){
    const run=i>=62&&i<=169,shoot=i>=207&&i<=242;
    const held=run?16:shoot||i>=170&&i<=172?1:0;
    const s=sim.stepRaw({moveX:run?1:shoot?-.28167*side:0,moveY:shoot?.9595*side:0,
      rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,held,pressed:held&~prev,
      released:prev&~held,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    prev=held;
    if(i<117)continue;
    cast??=createPerformance(s,()=>({}));
    cast.sample(camera,s,s.live,ball);
    if(i<207)continue;
    const p=s.players[0],{frame:f,b:{unit}}=cast.actors[0];
    const at=j=>f.pose[j].at.clone().add(f.origin).multiplyScalar(unit);
    const hip=at(Joint.Hip).z*side;
    assert.equal(p.actionId,35);
    if(i===228)from=hip;
    if(i>=229&&i<=266){
      assert.ok(hip>prior&&hip-prior<.035,'unexpected lateral stop or jump T'+i);
      const gap=Math.min(at(Joint.RPalm).distanceTo(ball),at(Joint.LPalm).distanceTo(ball));
      if(i<243)assert.ok(f.contact&&gap<.225,'lost grip T'+i);
      if(i===243)assert.ok(!f.contact&&gap<.35&&hip-from>.18,'release');
    }
    if(i===271){
      assert.ok(p.z<.00001);
      assert.ok(hip-from>.43);
      assert.ok(Math.hypot(p.x-f.origin.x*unit,p.y-f.origin.z*unit)<.001);
    }
    prior=hip;
  }
});

test('a blocked side fade settles without a snap, straight retreats stay on the live path',()=>{
  const sample=createFadeTravel(),p={actionId:35,actionFlags:0,team:0,x:0,y:0,actionSerial:1};
  const s={courtLen:24,rimInset:1.5};
  const tick=()=>sample(s,p,1/60,false);
  for(let i=0;i<8;i++){
    p.actionAge=i/60;p.x-=.04;
    assert.deepEqual(tick(),{x:0,y:0});
  }
  p.actionSerial++;
  for(let i=0;i<8;i++){p.actionAge=i/60;p.y+=.05;tick();}
  const lag=tick().y;
  assert.ok(lag>.15);
  s.blocked=true;
  assert.ok(Math.abs(tick().y-lag)<.07);
  for(let i=0;i<8;i++)tick();
  assert.equal(tick().y,0);
});
