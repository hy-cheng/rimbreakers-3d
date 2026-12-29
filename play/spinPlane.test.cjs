const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {Vector3:V,Quaternion:Q}=require('three');
const {outputFiles}=buildSync({entryPoints:[require.resolve('./actions/spinLayup.ts')],
  external:['three'],bundle:true,platform:'node',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {spinLayup}=mod.exports;

for(const h of [-1,1])test('60 Hz Spin transfers the tuck into a bent shooting arm, side '+h,()=>{
  const s={phase:1,owner:0};
  const p={index:0,scoreStyle:2,actionId:39,actionSide:-h,actionFlags:0,actionSpan:1.12,lay:.18};
  const radius=6.25;
  let joined=false,opened=false,previous;
  for(let tick=1;tick<28;tick++){
    p.z=.62*Math.sin(Math.PI*tick/56);
    const move=spinLayup(s,p,h,p.z/.02,0);
    const q=new Q().setFromAxisAngle(new V(0,1,0),move.ribs);
    const root=new V(h*10,5,0).applyQuaternion(q);
    const ball=new V();
    move.socket(ball,root,q,radius);
    const arm={target:new V(),fingers:new V(),normal:new V()};
    move.arm(h,root,q,ball,radius,arm,new V());
    const seat=arm.target.clone().add(root).addScaledVector(arm.fingers,4).addScaledVector(arm.normal,radius+1.2);
    if(move.guide<1){
      assert.ok(ball.distanceTo(seat)<1e-6,'palm and ball share a socket');
      if(move.guide>.85){
        joined=true;
        const offset=ball.clone().sub(root).applyQuaternion(q.clone().invert());
        assert.ok(offset.z>radius&&offset.z<3*radius,'carry inside the extended sweep');
        assert.ok(arm.target.length()<23,'elbow keeps flexion at hand exchange');
        assert.ok(ball.y-root.y-arm.target.y>radius*.5,'wrist supports the ball');
      }
      if(move.guide===0){
        opened=true;
        assert.ok(ball.y>previous,'open upward into release');
      }
    }
    previous=ball.y;
  }
  assert.ok(joined&&opened);
});
