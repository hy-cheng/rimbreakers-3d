const assert=require('node:assert/strict');
const test=require('node:test');
const {buildSync}=require('esbuild');

test('running hook keeps the incoming toe planted and returns the raised shoe to facing',async()=>{
  const bundle=buildSync({stdin:{resolveDir:__dirname,contents:`
    export {hookStride,hookReturn,hookLandingYaw} from './actions/hookStride';
    export {v,legJoint,ankleY,hipY,kneeY} from '../toon/mesh';
    export {yawPitch} from '../toon/rig';
    export {soleHeight} from '../toon/shoes';
  `},platform:'node',bundle:true,format:'esm',write:false});
  const {hookStride,hookReturn,hookLandingYaw,v,legJoint,ankleY,hipY,kneeY,yawPitch,soleHeight}=
    await import('data:text/javascript,'+encodeURIComponent(bundle.outputFiles[0].text));

  // Geometry-only checks at different sampling intervals. No game clocks or inputs.
  for(const side of [-1,1])for(const planted of [-1,1])for(const hz of [60,120,144]){
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch(0)}));
    const j=legJoint(planted);
    pose[0].at.y=46;
    pose[j].at.y=46;
    pose[j+2].at.y=ankleY;
    pose[legJoint(-planted)+2].at.y=ankleY+9;
    const stride=hookStride(pose,v(),side,1);
    assert.equal(stride.transfer(side),side!==planted);
    assert.equal(stride.load(50,0),4);
    assert.equal(stride.load(50,.14),0);
    for(let n=0;n/hz<.12;n++){
      const t=n/hz,root=v(0,0,40*t);
      stride.finish(pose,root,t);
      const foot=pose[j+2];
      const toe=v(0,-ankleY,7.36).applyQuaternion(foot.rotation).add(foot.at).add(root);
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y);
      assert.ok(Math.abs(toe.z-7.36)<1e-6,'pivot on the same forefoot');
      assert.ok(Math.abs(foot.at.y-soleHeight(pitch))<1e-6);
      assert.ok(Math.abs(pose[j+1].at.distanceTo(pose[j].at)-(hipY-kneeY))<1e-6);
      assert.ok(Math.abs(pose[j+1].at.distanceTo(foot.at)-(kneeY-ankleY))<1e-6);
    }
    // Across the yaw wrap, the landing shoe must take the short way
    // around and remain at rest once aligned.
    const facing=side*(Math.PI-.18),heading=-side*(Math.PI-.16);
    assert.equal(hookLandingYaw(heading,facing,.625,1/hz),heading);
    assert.equal(hookLandingYaw(facing,facing,.81,1/hz),facing);
    const yawed=hookLandingYaw(heading,facing,.81,1/hz);
    assert.ok(side*(heading-yawed)>0&&Math.abs(heading-yawed)<.34);
    const whole=hookLandingYaw(heading,facing,.81,1/60);
    const half=hookLandingYaw(heading,facing,.81,1/120);
    assert.ok(Math.abs(hookLandingYaw(half,facing,.81,1/120)-whole)<1e-10);
    const step=v(0,0,12);
    stride.collect(planted,step,v(0,0,1),.2);
    if(planted===side){
      assert.equal(step.z,12,'leave the normal incoming stride alone');
    }else{
      assert.ok(step.z>0&&step.z<12,'collect the returning post under the hip');
      // Ground the other shoe and sample fresh leg targets. The short
      // return must end before the loaded heel starts to roll.
      pose[legJoint(side)+2].at.y=ankleY;
      let swung=false;
      for(let n=0;n/hz<=.37;n++){
        const t=n/hz,foot=pose[j+2],tip=Math.max(0,t-.27)*3;
        foot.at.set(0,soleHeight(tip),step.z);
        foot.rotation.copy(yawPitch(0,tip));
        stride.finish(pose,v(),t);
        const angle=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y);
        const gap=foot.at.y-soleHeight(angle);
        if(t>.11&&t<.19&&gap>.2)swung=true;
        if(t>=.21){
          assert.ok(Math.abs(gap)<1e-6,'ground the replant through the press');
          const tread=v(0,-ankleY,7.36).applyQuaternion(foot.rotation).add(foot.at);
          assert.ok(Math.abs(tread.z-step.z-7.36)<.04,'roll over the planted toe');
        }
      }
      assert.ok(swung,'clear the shoe during transfer');
    }
    const goal=v(side*8,0,13),prior=goal.clone(),yaw=side*1.2;
    hookReturn(goal,side,yaw,.62);
    assert.ok(goal.equals(prior),'preserve the knee through release');
    hookReturn(goal,side,yaw,.9);
    assert.ok(goal.distanceTo(v(side*9,0,side*4).applyQuaternion(yawPitch(yaw)))<1e-6);
  }
});
