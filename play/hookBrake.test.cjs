const test=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {hookStride} from './actions/hookStride';
  export {v,legJoint,hipY,kneeY,ankleY} from '../toon/mesh';
  export {yawPitch} from '../toon/rig';
  export {soleHeight} from '../toon/shoes';
`},platform:'node',external:['three'],bundle:true,write:false}).outputFiles[0].text;
const mod={};
new Function('module','require',code)(mod,require);
const {v,yawPitch,legJoint,hookStride,soleHeight,hipY,kneeY,ankleY}=mod.exports;
test('passing leg bears the braking load before launch on either side',()=>{
  for(const side of [-1,1])for(const transfer of [false,true]){
    const leg=transfer?-side:side,free=-leg,k=legJoint(free);
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch(0)}));
    for(const s of [-1,1]){
      const j=legJoint(s);
      pose[j].at.set(s*5,43,0);
      pose[j+2].at.set(s*6,s===leg?8:20,s===leg?-26:-7);
    }
    pose[0].at.y=43;
    const step=1/60/.74;
    const stride=hookStride(pose,v(),side,1,step);
    const toe=[];
    for(let i=0;i<9;i++){
      const root=v(0,0,5+4*i-.2*i*i);
      pose[k+2].at.set(6*free,10,-14);
      pose[k+2].rotation.identity();
      stride.finish(pose,root,i*step);
      const [hip,knee,foot]=pose.slice(k,k+3);
      assert(Math.abs(knee.at.distanceTo(hip.at)-(hipY-kneeY))<1e-5);
      assert(Math.abs(foot.at.distanceTo(knee.at)-(kneeY-ankleY))<1e-5);
      if(i>=3){
        const pitch=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y);
        assert(Math.abs(foot.at.y-soleHeight(pitch))<1e-5);
        toe.push(v(0,-ankleY,7.36).applyQuaternion(foot.rotation).add(foot.at).add(root));
      }
    }
    assert(toe.every(t=>Math.hypot(t.x-toe[0].x,t.z-toe[0].z)<.65),'support drift');
  }
});

for(const side of [-1,1])test('airborne hook heel follows the hip through foot transfer '+side,()=>{
  const j=legJoint(side),k=legJoint(-side),step=1/60/.74;
  const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch(0)}));
  pose[0].at.y=43;
  pose[j].at.set(side*5,43,0);
  pose[k].at.set(-side*5,43,0);
  pose[j+2].at.set(side*6,8,-26);
  pose[k+2].at.set(-side*6,20,-7);
  const stride=hookStride(pose,v(),side,1,step);
  let minClearance=Infinity;
  for(let i=0;i<9;i++){
    const root=v(0,0,5+4*i-.2*i*i);
    for(const n of [j,k]){
      pose[n+2].at.set(n===j?side*6:-side*6,10,-14);
      pose[n+2].rotation.identity();
    }
    stride.finish(pose,root,i*step);
    const [hip,knee,foot]=pose.slice(j,j+3).map(q=>q.at);
    assert.ok(Math.abs(knee.distanceTo(hip)-(hipY-kneeY))<1e-6);
    assert.ok(Math.abs(foot.distanceTo(knee)-(kneeY-ankleY))<1e-6);
    // The free leg must not bottom out at reach()'s straight-chain clamp.
    assert.ok(hip.distanceTo(foot)<hipY-ankleY-.009-1e-8,'trailing leg saturated at '+i);
    minClearance=Math.min(minClearance,foot.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(pose[j+2].rotation).y)));
  }
  assert.ok(minClearance>0,"airborne heel touched down before transfer");
});
