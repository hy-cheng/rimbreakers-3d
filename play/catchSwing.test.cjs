const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Euler,Quaternion,Vector3} from 'three';
    export {createCatchSwing} from './actions/catchSwing';
    export {EWebAction as A} from '../../sim/types';
    export {profiles} from '../../playerProfiles';
    export {gameAthlete,gameBallRadius} from './size';
    export {armLength,foreLength,shoulderY} from '../toon/mesh';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('manual, seal, immediate shot, interrupted and ordinary threat',async()=>{
  const {A,createCatchSwing}=await rig;
  const sample=createCatchSwing();
  for(const catchIntent of [undefined,0,1,2]){
    assert.equal(sample({actionId:A.CatchBall,catchIntent},1,0,true,true),undefined);
  }
  const p={actionId:A.CatchBall,catchIntent:3};
  for(const actionId of [A.ShotGather,A.PassChest,A.Dribble,A.TT_Jab_L]){
    assert.ok(sample(p,1,0,true,true));
    assert.equal(sample({...p,actionId},1,.1,false,true),undefined);
    assert.equal(sample({actionId:A.TT_Hold},1,.2,false,true),undefined);
  }
  assert.equal(sample(p,1,0,false,false),undefined);
});

for(const id of ['mina','malik'])for(const side of [-1,1]){
  test(`${id} hand ${side} | open, sweep under both hands, recover once`,async()=>{
    const {A,createCatchSwing,profiles,gameAthlete,gameBallRadius,armLength,foreLength,shoulderY,
      Vector3,Quaternion,Euler}=await rig;
    const b=gameAthlete(profiles[id][2]??id),r=gameBallRadius/b.unit;
    const sample=createCatchSwing(),v=(...args)=>new Vector3(...args);
    const ball=[],lift=[];
    for(let tick=0;tick<=48;tick++){
      const p={actionId:tick<10?A.CatchBall:A.TT_Hold,catchIntent:tick<20?3:0};
      const swing=sample(p,tick<10?side:-side,tick/60,tick===0,true);
      if(tick>=27){assert.equal(swing,undefined);continue;}
      const chest=new Quaternion().setFromEuler(new Euler(swing.pitch,swing.turn,swing.roll,'YXZ'));
      const centre=v(0,72-swing.drop,0),local=v(11.8*side,-9.2,15.4).applyQuaternion(chest).add(centre);
      swing.pocket(local,centre,chest);
      ball.push(local);
      assert.equal(swing.step(side,v(),0,v),0);
      const foot=v(-10*side,0,0);
      lift.push(swing.step(-side,foot,0,v));
      if(tick===14)assert.ok(foot.x*side<=-19);
      if(swing.weight>.9)for(const arm of [-1,1]){
        const shoulder=v(arm*b.shoulder,shoulderY-72,0).applyQuaternion(chest).add(centre);
        const normal=v(-arm,.02,.4).normalize(),fingers=v(.24*arm,.42,1).normalize();
        fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        const wrist=local.clone().addScaledVector(normal,-r-1.15).addScaledVector(fingers,-3.74);
        const reach=shoulder.distanceTo(wrist);
        assert.ok(reach<armLength+foreLength+1,`tick ${tick} arm ${arm} reach ${reach}`);
      }
    }
    assert.ok(ball[7].x*side>9&&ball[18].x*side<-8&&ball[26].x*side>10);
    assert.ok(ball[13].y<ball[0].y-16);
    assert.ok(Math.max(...lift)>3.5&&lift[14]===0);
  });
}
