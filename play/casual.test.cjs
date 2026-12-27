const assert=require('node:assert/strict');
const {test}=require('node:test');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Vector3} from 'three';
    export {createIdleHandle,createSlowCut} from './actions/slowCut';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
async function sample(id,gap,lane=-.3,sign=1,speed=2){
  const {A,P,Vector3,createIdleHandle,createSlowCut}=await rig;
  const b={id,unit:.02},p={team:0,index:0,pose:'None',x:0,y:0,vx:0,vy:0,faceX:0,faceY:1,actionId:A.Dribble};
  const s={owner:0,players:[p,{team:1,x:gap,y:0}],phase:P.Carry,ballX:lane,ballY:.3};
  const x=new Vector3(1,0,0),z=new Vector3(0,0,1);
  const idle=createIdleHandle(b),walk=createSlowCut(b);
  const depth=[],rest=[],active=[],pitch=[];
  for(let i=0;i<140;i++){
    p.actionPhase=(i%50)/50;
    if(i===132)p.actionId=A.ShotGather;
    const ball=new Vector3(sign*18,25,16);
    idle(s,p,1/60,!i,ball,x,z);
    assert.equal(ball.y,25);
    depth.push(ball.z*.02);
    rest.push(ball.x*sign);
  }
  p.actionId=A.Dribble;
  for(let i=0;i<100;i++){
    s.live=i/60;
    p.actionPhase=(i%50)/50;
    p.vy=.6*speed;
    p.vx=(i<28||i>=78?.8:-.8)*speed;
    if(i===30&&gap===3)s.players[1].x=1.9;
    const step=walk(s,p,-1,speed,i===0,1/60,true,x,z,[]);
    active.push(!!step?.automatic);
    pitch.push(step?.pitch);
  }
  return {rest,active,pitch,depth};
}
for(const sign of [-1,1])test('planted rhythm follows both lows and yields to pickup '+sign,async()=>{
  const {rest,depth}=await sample('kira',4,-.3,sign);
  assert.equal(rest[25],18);
  assert.ok(rest[75]<-22&&rest[125]>22);
  assert.equal(rest[132],18);
  for(const low of [50,100]){
    assert.ok(Math.abs(depth[low])<.1);
    assert.ok(Math.abs(rest[low])<1);
    assert.ok(rest[low-5]*rest[low+5]<0);
  }
});
test('ordinary handle and guarded player keep the ordinary dribble',async()=>{
  for(const [id,gap] of [['malik',4],['kai',1.8]]){
    const {rest,active}=await sample(id,gap);
    assert.ok(rest.every(x=>x===18)&&!active.some(Boolean));
  }
});
test('a walking turn needs a hand change and cannot repeat on the next cut',async()=>{
  const {active}=await sample('kai',4);
  assert.ok(active[38]&&!active[88]);
  assert.ok(!(await sample('kai',4,-.36)).active.some(Boolean));
});
test('guard arriving during plant cannot change the load mid-step',async()=>{
  const a=await sample('kira',3),b=await sample('kira',4);
  assert.deepEqual(a.pitch.slice(28,34),b.pitch.slice(28,34));
});

test('brisk change of direction can split, running stays in stride',async()=>{
  assert.ok(!(await sample('kai',4,-.3,1,.75)).active.some(Boolean));
  assert.ok((await sample('kai',4,-.3,1,3.2)).active[38]);
  assert.ok(!(await sample('kai',4,-.3,1,3.5)).active.some(Boolean));
});
for(const sign of [-1,1])test('steer the ball inward as the leg opens '+sign,async()=>{
  const {A,P,Vector3,createSlowCut}=await rig;
  const p={team:0,index:0,pose:'None',x:0,y:0,faceX:0,faceY:1,actionId:A.Dribble};
  const s={owner:0,players:[p],phase:P.Carry,ballZ:1,ballY:.32};
  const x=new Vector3(1,0,0),z=new Vector3(0,0,1);
  const walk=createSlowCut({id:'kira',unit:.02});
  const path=[];
  for(let i=0;i<43;i++){
    p.actionPhase=(i%40)/40;
    s.live=i/60;
    p.vy=2.15;
    p.vx=sign*(i<15?1.6:-1.6);
    s.ballX=sign*(i<29?.36:.30);
    const step=walk(s,p,sign,2.7,!i,1/60,true,x,z,[]);
    const ball=new Vector3(18*sign,50,16);
    step?.pocket(ball);
    if(step?.automatic&&i>=37){
      for(const leg of [-1,1]){
        const goal=new Vector3(leg*9,0,6);
        const original=goal.clone();
        assert.equal(step.step(leg,goal,0),0);
        assert.deepEqual(goal,original);
      }
    }
    path.push([sign*ball.x,ball.y,!!step?.automatic]);
  }
  assert.ok(path[24][0]<path[15][0]&&path[24][1]<path[15][1]);
  assert.ok(!path[24][2]&&path[29][2]);
  assert.ok(path[29][0]>0&&path[40][0]===0&&path[42][0]<0);
});
