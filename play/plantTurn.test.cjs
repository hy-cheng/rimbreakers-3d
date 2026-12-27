const assert=require('node:assert/strict');
const test=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Quaternion,Vector3} from 'three';
    export {createPlant} from './plant';
    export {profiles} from '../../playerProfiles';
    export {gameAthlete} from './size';
    export {soleHeight} from '../toon/shoes';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina','malik'])for(const sign of [-1,1]){
  test(id+' idle turn '+sign+' keeps the stance open',async()=>{
    const {Vector3,Quaternion,createPlant,profiles,gameAthlete,soleHeight}=await rig;
    const b=gameAthlete(profiles[id][2]??id),plant=createPlant(b),floor=soleHeight(0);
    const up=new Vector3(0,1,0),origin=new Vector3();
    let lifted=false;
    for(let i=0;i<70;i++){
      const yaw=sign*Math.min(1.95,Math.max(0,i-10)*.12);
      const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(up,yaw)}));
      const axis=new Vector3(1,0,0).applyAxisAngle(up,yaw);
      for(const side of [-1,1]){
        const j=side<0?5:12;
        pose[j].at.set(5*side,48,0).applyAxisAngle(up,yaw);
        pose[j+2].at.set(9*side,floor,4*side).applyAxisAngle(up,yaw);
      }
      plant(pose,origin,0,false,1/60,i===0,-1,false,true);
      const r=pose[7].at,l=pose[14].at;
      const width=l.clone().sub(r).dot(axis);
      assert.ok(width>0,'crossed at '+i);
      assert.ok(Math.abs(Math.min(l.y,r.y)-floor)<.001,'lost support at '+i);
      if(i<10||i>55)assert.ok(Math.max(l.y,r.y)<floor+.001,'unstable at rest');
      if(Math.max(l.y,r.y)>floor+1)lifted=true;
    }
    assert.ok(lifted);
  });
}
