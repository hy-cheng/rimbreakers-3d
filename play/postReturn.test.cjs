const assert=require('node:assert/strict');
const {test}=require('node:test');
const api={};
new Function('module',require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostReturn} from './actions/postBounce';
  export {v,Joint} from '../toon/mesh';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';`},
  platform:'node',bundle:true,write:false}).outputFiles[0].text)(api);
const {createPostReturn,v,Joint,A,P}=api.exports;
const radius=.149072;
function fixture(hz){
  const p={index:0,actionSerial:1,actionId:A.Dribble,z:0};
  const s={players:[p],owner:0,phase:P.Carry};
  const pose=Array.from({length:57},()=>({at:v()}));
  pose[Joint.LArm].at.x=10;
  pose[Joint.RArm].at.x=-10;
  const run=createPostReturn();
  const step=(prev,velocity,ball,dt=1/hz)=>{
    run(s,ball,prev,velocity,radius,dt,true,{b:{unit:.02},frame:{pose,origin:v()}});
    return ball;
  };
  step(v(),v(),v());
  return {s,p,step};
}
test('a descending post entry keeps the incoming tangent and loses vertical speed at one floor',()=>{
  for(const hz of [60,120,144])for(const side of [-1,1]){
    const {step,p}=fixture(hz);
    p.actionId=A.PostBackDown;
    const target=v(side*.35,.8,.24);
    let prev=v(side*.4,.46,.1),velocity=v(side*4,-7,2);
    const path=[prev];
    for(let i=0;i<Math.ceil(.24*hz);i++){
      const ball=step(prev,velocity,target.clone());
      velocity=ball.clone().sub(prev).multiplyScalar(hz);
      assert.ok(ball.y>=radius-1e-8);
      path.push(ball);
      prev=ball;
    }
    const floor=path.findIndex(x=>Math.abs(x.y-radius)<1e-8);
    assert.ok(floor>0&&path.filter(x=>Math.abs(x.y-radius)<1e-8).length===1);
    assert.ok((path[1].x-path[0].x)*side*hz>2);
    const ratio=(path[floor+1].y-radius)/(path[floor-1].y-radius);
    assert.ok(ratio>.70&&ratio<.82);
    assert.ok(prev.equals(target));
  }
});
test('a low already rebounding uses the prior stroke and cancels on interruption',()=>{
  for(const hz of [60,120,144])for(const stop of ['paused','blocked','freeze','stop']){
    const {s,p,step}=fixture(hz);
    step(v(0,.25),v(0,-7),v());
    step(v(0,radius),v(0,-2),v());
    p.actionId=A.PostBackDown;
    const target=v(.25,.85,.2),start=v(0,.18),speed=v(2,1,1);
    const first=step(start,speed,target.clone());
    assert.ok((first.y-start.y)*hz<5.5&&first.y>start.y);
    s[stop]=true;
    assert.ok(step(first,speed,target.clone()).equals(target));
    s[stop]=false;
    assert.ok(step(first,speed,target.clone()).equals(target));
  }
});
