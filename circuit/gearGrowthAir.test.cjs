const {test}=require('node:test');
const assert=require('node:assert/strict');
// Clock, lifecycle and isolation only. The refraction itself needs WebGL and
// is checked on recorded play.
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {airStrength,airTicks,createGrowthAir} from './gearGrowthAir';
export {Group,Scene,Vector3} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require','document',outputFiles[0].text)(mod,require,{createElement:()=>({getContext:()=>({})})});
const {airStrength,airTicks,createGrowthAir,Group,Scene,Vector3}=mod.exports;
const curve=(tier,left=Infinity,from=0,reduced=false)=>
  Array.from({length:61},(_,t)=>airStrength(t,left-t,from,tier,reduced));

test('the air moves with the surge, grades by tier and lies still at full size',()=>{
  const tiers=[1,2,3].map(t=>curve(t));
  for(const run of tiers){
    assert.equal(run[0],0);
    assert.ok(run.slice(airTicks).every(x=>x===0));
    for(let i=1;i<61;i++)assert.ok(Math.abs(run[i]-run[i-1])<.32,'pop at '+i);
    assert.ok(run.indexOf(Math.max(...run))<16);
  }
  for(let t=1;t<airTicks;t++)assert.ok(tiers[0][t]<tiers[1][t]&&tiers[1][t]<tiers[2][t]);
});
test('reduced motion, a full-size re-entry and an early exit stay quiet',()=>{
  assert.ok(curve(3,Infinity,0,true).every(x=>x===0));
  assert.ok(curve(3,Infinity,1).every(x=>x===0));
  const cut=curve(3,18);
  assert.ok(cut.slice(18).every(x=>x===0));
  for(let t=7;t<18;t++)assert.ok(cut[t]<=cut[t-1]);
});
test('one hidden-by-default pass follows its athlete and is fully removed',()=>{
  const scene=new Scene(),group=new Group(),air=createGrowthAir();
  const actor={model:{group},b:{unit:.02}},frame={origin:new Vector3(),pose:[]};
  air.show(actor,frame,3,8,1);
  scene.add(group);
  assert.equal(scene.children.length,1);
  air.show(actor,frame,3,8,0);
  assert.equal(scene.children.length,1);
  air.show(actor,frame,3,8,1);air.show(actor,frame,3,9,1);
  const pass=scene.children[1];
  assert.equal(scene.children.length,2);
  assert.ok(pass.visible&&!pass.material.transparent&&!pass.material.depthWrite);
  // Goal depth is -10, exhaust -9 and the athletes, hands and ball 0 or more.
  assert.ok(pass.renderOrder>-10&&pass.renderOrder<-9);
  assert.equal(group.children.length,0);
  air.show(actor,frame,3,40,0);assert.equal(pass.visible,false);
  air.show(actor,frame,3,9,1);air.hide(actor.model);assert.equal(pass.visible,false);
  air.show(actor,frame,3,9,1);air.reset();assert.equal(pass.visible,false);
  air.dispose();
  assert.deepEqual(scene.children,[group]);
});
