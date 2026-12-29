const assert=require('node:assert/strict');
const test=require('node:test');
const {buildSync}=require('esbuild');

test('60 Hz running hook returns the airborne post before release without shifting the tread',async()=>{
  const bundle=buildSync({stdin:{resolveDir:__dirname,contents:`
    export {runningHook} from './actions/runningHook';
    export {legJoint,v,armJoint} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {yawPitch} from '../toon/rig';
  `},platform:'node',bundle:true,format:'esm',write:false});
  const {runningHook,legJoint,v,armJoint,soleHeight,yawPitch}=await import('data:text/javascript,'+
    encodeURIComponent(bundle.outputFiles[0].text));
  for(const side of [-1,1])for(const yaw of [0,Math.PI])for(const clear of [0,12]){
    const last=yawPitch(yaw),q=yawPitch(yaw),post=legJoint(-side),lead=legJoint(side);
    const forward=v(0,0,1).applyQuaternion(q);
    const travel=[];
    for(let i=0;i<=44;i++){
      const pose=Array.from({length:57},()=>({at:v(),rotation:q.clone()}));
      const held=i<28,t=i/60/.74;
      const hook=runningHook({phase:held?1:4,owner:0,courtLen:28,rimInset:1.5},
        {index:0,team:0,x:9,y:1,z:0,actionId:40,actionSide:-side,scoreStyle:1,
          actionSpan:.74,actionAge:i/60,actionPhase:t,actionFlags:held?0:2},.02);
      const hip=pose[post].at.set(0,46,0),knee=pose[post+1].at.set(0,25,8).applyQuaternion(q);
      const shoe=pose[post+2].at.set(0,soleHeight(0),-12).applyQuaternion(q);
      const before=shoe.clone(),a=hip.distanceTo(knee),b=knee.distanceTo(shoe);
      pose[armJoint(side)+2].at.set(side*4,-16,12).applyQuaternion(q);
      const other=JSON.stringify(pose.slice(lead,lead+3));
      hook.finish(pose,last,1/60,!i,held,v(0,0,17),v(0,clear,0),6);
      assert.equal(JSON.stringify(pose.slice(lead,lead+3)),other);
      assert.ok(Math.abs(hip.distanceTo(knee)-a)<1e-6&&Math.abs(knee.distanceTo(shoe)-b)<1e-6);
      if(!clear||t<=.50||t>=.84)assert.deepEqual(shoe,before);
      const delta=shoe.clone().sub(before);
      assert.ok(Math.abs(delta.dot(v(1,0,0).applyQuaternion(q)))<1e-6);
      travel.push(delta.dot(forward));
    }
    if(clear)assert.ok(travel[28]>travel[25]&&travel[25]>0&&travel[34]<travel[28]);
  }
});
