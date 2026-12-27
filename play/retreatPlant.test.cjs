const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Quaternion,Vector3} from 'three';
    export {createRetreatPlant} from './actions/retreatPlant';
    export {gameAthlete} from './size';
    export {Joint,hipY,kneeY,ankleY} from '../toon/mesh';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina','malik'])for(const sign of [1,-1]){
  test(`${id} court ${sign} | retain the forward plant, pull the bounce back on the live hand`,async()=>{
    const {Quaternion,Vector3,createRetreatPlant,gameAthlete,Joint,hipY,kneeY,ankleY}=await rig;
    const b=gameAthlete(id),dt=1/60;
    assert.equal(b.id,id);
    for(const hand of [1,-1]){
      const move=createRetreatPlant(b);
      const tick=(speed,enabled=true)=>move.sample(0,sign*speed,0,sign,dt,enabled,new Quaternion());
      for(let n=14;n>=0;n--)assert.equal(tick(.25*n),0);
      const thigh=hand>0?Joint.RThigh:Joint.LThigh;
      const origin=new Vector3();
      for(let i=0;i<=30;i++){
        const load=tick(-1);
        const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),sign<0?Math.PI:0)}));
        pose[thigh].at.set(0,hipY-12,0);
        pose[thigh+2].at.set(0,ankleY,17*sign);
        origin.z=-sign*i*.30;
        move.finish(pose,origin);
        const ball=new Vector3(14*sign*hand,7,16*sign);
        move.pocket(ball,hand,7);
        assert.equal(ball.y,7);
        if(i===4){
          const foot=pose[thigh+2].at;
          assert.ok(Math.abs(foot.z+origin.z-17*sign)<1e-5);
          assert.ok(Math.abs(foot.distanceTo(pose[thigh+1].at)-(kneeY-ankleY))<1e-5);
          assert.ok(Math.abs(pose[thigh].at.distanceTo(pose[thigh+1].at)-(hipY-kneeY))<1e-5);
        }
        if(i===13){
          assert.ok(load>2 && ball.z*sign<0 && ball.x*sign*hand>14);
          // The live renderer can carry its last guided socket forward.
          const guided=ball.clone();
          for(let frame=0;frame<12;frame++)move.pocket(guided,hand,7);
          assert.ok(guided.distanceTo(ball)<1e-5);
        }
        if(i===30)assert.equal(ball.z,16*sign);
      }
    }
  });
}

test('neutral stop, sideways exit, existing backpedal and possession loss keep their own bounce',async()=>{
  const {Quaternion,Vector3,createRetreatPlant,gameAthlete}=await rig;
  for(const mode of ['stop','side','backpedal','lost']){
    const move=createRetreatPlant(gameAthlete('mina'));
    const ball=new Vector3(18,9,12),copy=ball.clone();
    for(let i=-14;i<20;i++){
      const speed=mode==='backpedal'?-1:i<0?-i*.25:mode==='stop'?0:-1;
      const side=mode==='side'&&i>=0;
      assert.equal(move.sample(side?1:0,side?0:speed,0,1,1/60,mode!=='lost'||i<0,new Quaternion()),0);
      move.pocket(ball,1,7);
      assert.deepEqual(ball,copy);
    }
  }
});
