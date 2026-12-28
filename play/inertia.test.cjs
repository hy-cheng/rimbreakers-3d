const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {Quaternion} from 'three';
  export {Joint,v} from '../toon/mesh';
  export {liveInertia} from './inertia';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {Joint,v,Quaternion,liveInertia}=mod.exports;
const pose=Array.from({length:Joint.Head+1},(_,i)=>({at:v(0,i*16,0),rotation:new Quaternion()}));

test('hair eases through a sudden plant independently of redraws and frame rate',()=>{
  const at100ms=[];
  for(const hz of [30,60,120]){
    const track=liveInertia(),origin=v();
    let last=track.sample(pose,origin,0,.78).hair.pace;
    for(let i=1;i<=hz;i++){
      const sample=track.sample(pose,origin,i/hz,0);
      assert.equal(track.sample(pose,origin,i/hz,.78),sample);
      const {pace}=sample.hair;
      assert.ok(0<=pace&&pace<=last);
      if(i===1)assert.ok(pace>.5&&pace<.78);
      if(i===hz/10)at100ms.push(pace);
      last=pace;
    }
    assert.equal(last,0);
  }
  assert.ok(at100ms[0]>.1&&at100ms[0]<.35);
  assert.ok(Math.max(...at100ms)-Math.min(...at100ms)<1e-10);
});

test('speed affects only the airflow and a cut, seek or reset clears its history',()=>{
  const track=liveInertia(),reference=liveInertia(),origin=v();
  for(let i=0;i<90;i++){
    origin.set(.02*i*i,0,3*Math.sin(i/12));
    const frame=track.sample(pose,origin,i/60,i<45?1:0);
    const control=reference.sample(pose,origin,i/60);
    assert.deepEqual(frame.hair.near,control.hair.near);
    assert.deepEqual(frame.hair.far,control.hair.far);
    assert.deepEqual(frame.cloth,control.cloth);
  }
  assert.equal(track.sample(pose,origin,0,.9).hair.pace,.9);
  assert.equal(track.sample(pose,origin,1,0).hair.pace,0);
  origin.x+=100;
  assert.equal(track.sample(pose,origin,1.01,.8).hair.pace,.8);
  track.reset();
  assert.equal(track.sample(pose,origin,1.01,.25).hair.pace,.25);
});
