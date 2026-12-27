const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Euler,Quaternion,Vector3} from 'three';
    export {createThreatStride} from './actions/triple150';
    export {createCatchSwing} from './actions/catchSwing';
    export {EWebAction as A,WebActionFlags as F} from '../../sim/types';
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
      if(tick>=33){assert.equal(swing,undefined);continue;}
      const chest=new Quaternion().setFromEuler(new Euler(swing.pitch,swing.turn,swing.roll,'YXZ'));
      const centre=v(0,72-swing.drop,0),local=v(11.8*side,-9.2,15.4).applyQuaternion(chest).add(centre);
      swing.pocket(local,centre,chest);
      ball.push(local);
      const rear=v();
      const rise=swing.step(side,rear,0,v);
      if(tick>=6)assert.equal(rise,0);
      const foot=v(-10*side,0,0);
      lift.push(swing.step(-side,foot,0,v));
      if(tick>=15){
        assert.ok((rear.x-foot.x)*side>=58);
        assert.ok(foot.z-rear.z>=16);
      }
      if(swing.weight>.9)for(const arm of [-1,1]){
        const shoulder=v(arm*b.shoulder,shoulderY-72,0).applyQuaternion(chest).add(centre);
        const normal=v(-arm,.02,.4).normalize(),fingers=v(.24*arm,.42,1).normalize();
        fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        const wrist=local.clone().addScaledVector(normal,-r-1.15).addScaledVector(fingers,-3.74);
        const reach=shoulder.distanceTo(wrist);
        assert.ok(reach<armLength+foreLength+1,`tick ${tick} arm ${arm} reach ${reach}`);
      }
    }
    assert.ok(ball[5].x*side>7&&ball[18].x*side<-8&&ball[32].x*side>10);
    assert.ok(ball[10].y<ball[0].y-13&&ball[10].y<ball[18].y-5);
    assert.ok(Math.max(...lift)>3.5&&lift[15]===0);
  });
}

for(const side of [-1,1])test('jab opens from and returns to wide catch '+side,async()=>{
  const {A,Vector3,createThreatStride}=await rig;
  const stride=createThreatStride(),v=(...args)=>new Vector3(...args);
  const start=v(side*29,0,12),foot=start.clone();
  for(let i=0;i<=24;i++){
    const hip=v(),p={actionId:side===1?A.TT_Jab_L:A.TT_Jab_R,actionSide:-side,actionPhase:i/24};
    const step=stride(p,side,v,hip,1/60,()=>{},!i,true);
    const goal=v(),pivot=v(-side*27,0,-5);
    assert.equal(step(-side,pivot,0,pivot),0);
    assert.deepEqual(pivot,v(-side*27,0,-5));
    const lift=step(side,goal,0,foot);
    assert.ok(goal.x*side>=29&&goal.z>=12);
    if(i===11){
      assert.equal(lift,0);
      assert.ok(goal.x*side>=39&&goal.z>=23&&hip.x*side>9);
    }
    foot.copy(goal);
  }
  assert.deepEqual(foot,start);
});

for(const side of [-1,1])test('gather keeps pivot while the jab foot returns '+side,async()=>{
  const {A,Vector3,createThreatStride}=await rig;
  const stride=createThreatStride(),v=(...args)=>new Vector3(...args);
  const jab={actionId:side===1?A.TT_Jab_L:A.TT_Jab_R,actionSide:-side,actionPhase:.45};
  const shot={actionId:A.ShotGather,shotCue:1};
  const foot=v(side*39,0,23),post=v(-side*27,0,-5);
  stride(jab,side,v,v(),1/60,()=>{},true,true)(side,v(),0,foot);
  for(let tick=0;tick<13;tick++){
    let blend=1;
    const step=stride(shot,side,v,v(),1/60,(_drop,_pitch,w)=>blend=w,false,true);
    const lead=v(),pivot=v();
    step(side,lead,0,foot);
    step(-side,pivot,0,post);
    if(tick===0)assert.deepEqual(lead,foot);
    if(tick<6){
      assert.deepEqual(pivot,post);
      assert.equal(blend,0);
    }
    if(tick===6)assert.ok(lead.x*side<12);
    if(tick===12)assert.ok(blend>.97&&pivot.x*side>-12);
  }
});

for(const side of [-1,1])test('first bounce keeps the rip stride until release '+side,async()=>{
  const {A,F,Vector3,createThreatStride}=await rig;
  const v=(...args)=>new Vector3(...args);
  const go={actionId:side===1?A.TT_Go_L:A.TT_Go_R,actionSide:-side,actionPhase:1};
  const bounce={actionId:A.Dribble,actionPhase:.37,actionFlags:F.Loop|F.ContactActive};
  for(const end of [{...bounce,actionFlags:F.ReleasePassed},{actionId:A.PassChest},{actionId:A.ShotGather}]){
    const stride=createThreatStride();
    stride(go,side,v,v(),1/60,()=>{},true,true);
    for(let tick=0;tick<10;tick++){
      const hip=v();
      const step=stride(tick<8?{...bounce,actionFlags:F.Loop}:bounce,side,v,hip,1/60,()=>{},false,true);
      assert.equal(typeof step,'function');
      assert.ok(hip.z>0,'the hips continue forward as the hand meets the ball');
    }
    const hip=v();
    assert.equal(stride(end,side,v,hip,1/60,()=>{},false,true),undefined);
    assert.equal(hip.z,0);
  }
});

test('the rip leaves the wide support on its court mark until the other shoe loads',async()=>{
  const {A,Vector3,createThreatStride}=await rig;
  const v=(...args)=>new Vector3(...args);
  for(const side of [-1,1]){
    const stride=createThreatStride(),foot=v(28*side,0,19),post=v(-31*side,0,-6);
    const p={actionId:side>0?A.TT_Go_L:A.TT_Go_R,actionSide:-side};
    const origin=v(15,0,-42),mark=foot.clone().add(origin);
    for(let i=0;i<7;i++){
      const goal=v(),behind=v();
      const step=stride({...p,actionPhase:i/14},side,v,v(),1/60,()=>{},i===0,true,origin);
      assert.equal(step(side,goal,0,foot),0);
      assert.deepEqual(goal.add(origin),mark);
      const rise=step(-side,behind,0,post);
      if(i===3)assert.ok(rise>4);
      origin.z+=1;
    }
  }
});
