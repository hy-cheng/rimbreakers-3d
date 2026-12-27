const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createOrbital} from './actions/orbital';
    export {gameAthlete,gameBallRadius} from './size';
    export {PlayPhase as P} from '../../sim/types';
    export {rest} from '../toon/rig';
    export {v,digitIndex,fingerPath,legJoint} from '../toon/mesh';
    export {fingerPads} from '../toon/grip';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
  test(`${id} hand ${side} | Orbital Three holds until apex and releases once`,async()=>{
    const {createOrbital,gameAthlete,gameBallRadius,P,rest,v,digitIndex,fingerPath,fingerPads,legJoint}=await rig;
    const b=gameAthlete(id),u=b.unit,apply=createOrbital(b);
    const p={index:0,id,actionSide:side,ultName:'Orbital Three'};
    const s={players:[p],owner:0,ultimate:true,phase:P.Shot,playTakeoff:.3,playApex:1.12,ballX:0,ballY:0};
    const f={pose:rest(b),origin:v(),ball:v()};
    let atRelease,ground;
    function sample(t,z){
      p.z=z;s.playElapsed=t;s.ballZ=2.2+z;
      f.contact=f.guided=false;
      f.ball.set(0,s.ballZ/u,0);
      apply(s,p,f,side*Math.PI/2,gameBallRadius/u,t===0);
    }
    sample(0,0);
    const ankle=f.pose[legJoint(side)+2].at;
    ground=ankle.y;
    sample(.15,0);
    assert.ok((ankle.y-ground)*u>.09);
    for(let i=0;i<=60;i++){
      const t=i/60;
      sample(.3+.82*t,1.5*t*(2-t));
      assert.ok(f.contact);
      let gap=Infinity;
      for(let finger=0;finger<5;finger++){
        const path=fingerPath(-side,finger);
        fingerPads[finger].forEach((pad,k)=>{
          const q=f.pose[digitIndex(-side,finger)+k];
          const tip=path[k+1].clone().sub(path[k]).applyQuaternion(q.rotation).add(q.at);
          gap=Math.min(gap,(tip.distanceTo(f.ball)-pad)*u-gameBallRadius);
        });
      }
      assert.ok(Math.abs(gap)<.02,`sample ${i} gap ${gap}`);
    }
    atRelease=f.ball.clone();
    s.ballX=.035;
    sample(1.123,1.5);
    assert.ok(!f.contact&&f.guided);
    assert.ok(f.ball.distanceTo(atRelease)*u<.05);
    sample(1.4,1.3);
    assert.ok(!f.contact&&!f.guided);
    p.ultName='Mirage';
    sample(.7,1);
    assert.ok(!f.contact&&!f.guided);
  });
}
