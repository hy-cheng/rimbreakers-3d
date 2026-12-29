const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createHeldEntry} from './actions/heldEntry';
    export {v,hipY} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {Quaternion} from 'three';
    export {EWebAction as A} from '../../sim/types';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('60 Hz held fade loads on receipt of a small hop and leaves the grip intact',async()=>{
  const {createHeldEntry,v,soleHeight,Quaternion,A}=await rig;
  for(const unit of [.01844931,.020167925,.02473269])for(const side of [-1,1]){
    for(const mode of ['hop','flat','oneWay','changed','style','disabled','dribble','cold']){
      const apply=createHeldEntry(unit);
      let sink=0,roll=0;
      for(let i=mode==='cold'?5:0;i<30;i++){
        const skip=mode==='flat'?0:([.005,.018,.033,.042,.033,.018,.005][i-3]??0);
        const z=mode==='oneWay'&&i>=3?.12:i>=22?.068+(i-22)*.12:skip;
        const p={actionId:mode==='dribble'?A.Dribble:A.Fadeaway,actionSerial:mode==='changed'&&i>=8?2:1,
          shotCue:1,actionAge:i/60,actionSpan:1.1,scoreStyle:mode==='style'?1:0,z};
        const origin=v(side*i*.3,z/unit,0);
        const pose=Array.from({length:19},()=>({at:v(),rotation:new Quaternion()}));
        pose[0].at.y=49;
        for(const j of [5,12]){
          const x=j===5?-5:5;
          pose[j].at.set(x,49,0);
          pose[j+1].at.set(x,27,10);
          pose[j+2].at.set(x*2-origin.x,soleHeight(0),0);
          pose[j+3].at.set(x,71,0);
          pose[j+4].at.set(x,60,8);
          pose[j+5].at.set(x,69,17);
        }
        const before=JSON.stringify(pose),lengths=()=>[5,6,8,9,12,13,15,16].map(k=>pose[k].at.distanceTo(pose[k+1].at));
        const old=lengths();
        apply(p,pose,origin,1/60,mode!=='disabled');
        if(mode!=='hop'||i<=10||i>=27)assert.equal(JSON.stringify(pose),before);
        for(const j of [10,17])assert.deepEqual(pose[j],{at:v(j===10?-5:5,69,17),rotation:new Quaternion()});
        for(const [k,len] of lengths().entries())assert.ok(Math.abs(len-old[k])<1e-6);
        for(const j of [7,14]){
          const angle=2*Math.atan2(pose[j].rotation.x,pose[j].rotation.w);
          assert.ok(Math.abs(pose[j].at.y-soleHeight(angle))<1e-6);
          if(i<22&&j===(side<0?7:14))roll=Math.max(roll,angle);
        }
        if(i>=22)assert.equal(pose[0].at.y,49);
        sink=Math.max(sink,(49-pose[0].at.y)*unit);
      }
      if(mode==='hop')assert.ok(Math.abs(sink-(55.1-4.3)*unit*.065)<.002&&roll>.1,JSON.stringify({unit,side,sink,roll}));
    }
  }
});
