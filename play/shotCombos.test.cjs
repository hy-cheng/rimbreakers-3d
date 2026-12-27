const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createShotCombos,shotComboNames} from './actions/shotCombos';
    export {createReaction} from './actions/react';
    export {gameAthlete,gameBallRadius} from './size';
    export {PlayPhase as P,EWebAction as A,WebActionFlags as F} from '../../sim/types';
    export {rest} from '../toon/rig';
    export {v,digitIndex,fingerPath} from '../toon/mesh';
    export {fingerPads} from '../toon/grip';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina_takahashi','malik']){
  test(id+' | five setups, paired bites and release',async()=>{
    const {createShotCombos,shotComboNames,createReaction,gameAthlete,gameBallRadius,P,A,F,rest,v,digitIndex,fingerPath,fingerPads}=await rig;
    const b=gameAthlete(id),u=b.unit,apply=createShotCombos(b);
    const phrases=new Set();
    for(const ultName of shotComboNames){
      const p={index:0,id,ultName,team:0,x:0,y:0,actionId:A.UltimateExec,actionFlags:F.Ultimate};
      const q={index:1,team:1,x:0,y:1,vx:0,vy:0,z:0,faceX:0,faceY:-1,actionId:A.DefenderBite,
        actionAge:.3,actionSpan:.867,actionPhase:.35,actionPartner:0,actionFlags:F.Ultimate};
      const s={players:[p,q],owner:0,caller:0,ballX:0,ballY:.3,ballZ:1};
      let floors=0,wide=0,low=Infinity,plant,pull,catchHip,lastHip;
      for(let i=0;i<=124;i++){
        p.actionAge=i/60;p.z=Math.max(0,.7*(1-((i-124)/16)**2));
        s.ultimate=i>=45;s.phase=s.ultimate?P.Shot:P.Tell;
        const f={pose:rest(b),origin:v(),ball:v(0,1/u,.3/u),contact:false,guided:false};
        apply(s,p,f,0,gameBallRadius/u,!i);
        if(ultName==='Shammgod'){
          if(i===20)assert.ok(!f.contact&&f.ball.z>50&&f.ball.x>45,'throw beyond the stride');
          if(i===44)assert.ok(f.pose[10].at.distanceTo(f.ball)<15&&f.pose[17].at.distanceTo(f.ball)>50,'opposite hand takes over');
          const hip=f.pose[0].at;
          const left=f.pose[14].at,right=f.pose[7].at;
          if(i===72){catchHip=hip.clone();plant=left.clone();}
          if(i>=72&&i<=102)assert.ok(Math.hypot(left.x-plant.x,left.z-plant.z)*u<.01,'left launch slides at '+i);
          if(i>=84&&i<=110)assert.ok(right.y>9,'extra right step at '+i);
          if(i===100)assert.ok(right.y-left.y>12,'drive the free knee');
          if(i===88)assert.ok(catchHip.y-hip.y>5&&catchHip.x-hip.x>4,'load the exit leg through the catch');
          if(i>88&&i<=108)assert.ok(hip.y>lastHip,'continuous rise at '+i);
          lastHip=hip.y;
          if(i===122)assert.ok(f.pose[2].at.z<f.pose[0].at.z-2,'fade away above the hips');
        }
        if(i>=28&&i<=80){
          const left=f.pose[14].at,right=f.pose[7].at,hip=f.pose[0].at;
          wide=Math.max(wide,left.distanceTo(right));
          low=Math.min(low,hip.y);
          if(ultName==='Spin Out'&&i>=40&&i<=56){
            plant??=left.clone();
            assert.ok(left.distanceTo(plant)*u<.01);
          }
          if(ultName==='Shammgod'){
            if(i===44)pull={x:f.ball.x,hip:hip.x};
            if(i===50){
              assert.ok(pull.x-f.ball.x>26);
              assert.ok(pull.hip-hip.x>9);
              assert.ok(left.x>hip.x+24);
            }
          }
        }
        if(i===98){
          const cue=createReaction()(s,q,true,1/60,false);
          assert.equal(cue.side,ultName==='Wrong Way'?1:-1);
          phrases.add(cue.phrase);
        }
        assert.ok(f.ball.y*u>=gameBallRadius-.001);
        if(f.ball.y*u<=gameBallRadius+.001)floors++;
        if(i===124)assert.ok(!f.contact&&f.guided);
        if(i>=102&&i<124){
          assert.ok(f.contact);
          let gap=Infinity;
          for(const side of [-1,1])for(let finger=0;finger<5;finger++){
            const path=fingerPath(side,finger);
            fingerPads[finger].forEach((pad,k)=>{
              const j=f.pose[digitIndex(side,finger)+k];
              const tip=path[k+1].clone().sub(path[k]).applyQuaternion(j.rotation).add(j.at);
              gap=Math.min(gap,(tip.distanceTo(f.ball)-pad)*u-gameBallRadius);
            });
          }
          assert.ok(Math.abs(gap)<.025,ultName+' '+i+' gap '+gap);
        }
      }
      assert.ok(wide>55&&low<=30,ultName+' stance '+wide+' height '+low);
      assert.ok(floors>=2,ultName);
    }
    assert.equal(phrases.size,5);
  });
}
