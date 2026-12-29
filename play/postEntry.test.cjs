const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const api={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {Vector3,Quaternion} from 'three';
  export {createStrideTransfer} from './actions/naturalGait';
  export {rest} from '../toon/rig';
  export {Joint,ankleY} from '../toon/mesh';
  export {soleHeight} from '../toon/shoes';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(api);
const {Vector3,Quaternion,createStrideTransfer,rest,Joint,ankleY,soleHeight}=api.exports;

test('a backdown accepts the raised heel on the existing support, then frees it on interruption',()=>{
  for(const side of [1,-1])for(const hz of [60,120,144]){
    const b={unit:.02,hip:5,shoulder:8},step=createStrideTransfer(b);
    const root=new Vector3(),j=side>0?Joint.LFoot:Joint.RFoot;
    function sample(angle,active){
      const pose=rest(b);
      for(const [index,s] of [[Joint.RFoot,-1],[Joint.LFoot,1]]){
        pose[index-2].at.set(5*s,44,0);
        pose[index-1].at.set(7*s,24,11);
        pose[index].at.set(10*s,ankleY+(index===j&&!angle?0:6),-3);
        pose[index].rotation.copy(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle));
      }
      step(pose,root,1/hz,active,{running:!angle,backdown:!!angle,heading:0,driving:false,speed:.45});
      const shoe=pose[j],dir=new Vector3(0,0,1).applyQuaternion(shoe.rotation);
      const pitch=-Math.asin(dir.y);
      const mark=new Vector3(0,-ankleY,7.36).applyQuaternion(shoe.rotation).add(shoe.at).setY(0);
      return {mark,gap:shoe.at.y-soleHeight(pitch)};
    }
    const plant=sample(0,true);
    for(let i=1;i<=Math.ceil(hz*.18);i++){
      const at=sample(side*i*3/hz,true);
      assert.ok(Math.abs(at.gap)<1e-5);
      assert.ok(at.mark.distanceTo(plant.mark)<1e-5);
    }
    assert.ok(sample(.6*side,false).gap>0);
  }
});
