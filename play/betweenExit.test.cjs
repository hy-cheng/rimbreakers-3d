const {test}=require('node:test');
const assert=require('node:assert/strict');
const {build}=require('esbuild');

// The articulation helper only needs the two anatomical sides, not a lineup.
const api=build({stdin:{resolveDir:__dirname,contents:`
  export {createBetweenExit} from './betweenRise';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {bindPoints,v} from '../toon/mesh';
  export {blendPose} from '../toon/bridge';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false,
  plugins:[{name:'sides',setup(b){
    b.onLoad({filter:/toon[\\/]roster\.ts$/},()=>({contents:'export const sides=[-1,1]'}));
  }}]}).then(({outputFiles})=>{
    const m={};
    new Function('module',outputFiles[0].text)(m);
    return m.exports;
  });

for(const hz of [60,120,144])test('blocked retreat completes its roll then rejoins Idle at '+hz,async()=>{
  const {createBetweenExit,A,P,F,S,bindPoints,v,Quaternion,blendPose}=await api;
  const pose=y=>bindPoints({hip:5,shoulder:10}).map(at=>({at:at.add(v(0,y,0)),rotation:new Quaternion()}));
  const shot={index:0,z:1,actionId:A.StepBack,actionSpan:2.2,actionPhase:.63,
    scoreStyle:S.BetweenRetreat,actionFlags:F.ReleasePassed};
  const live={owner:0,possessionId:2,phase:P.Shot};
  const block={...live,phase:P.Loose,blocked:true,actor:1};
  const idle={...shot,actionId:A.Idle,actionSerial:9};
  const high=pose(8),low=pose(0),dt=1/hz;
  let rolls=0;
  const exit=createBetweenExit(blendPose,()=>rolls++);
  const take=(s,p,f=low,reset=false)=>exit(s,p,f,dt,reset,false,50,1,v(1,0,0));
  assert.equal(take(block,idle),low);
  for(const invalid of [{possessionId:3},{possessionId:NaN},{actor:0},{blocked:false},{stop:true}]){
    assert.equal(take(live,shot,high),high);
    assert.equal(take({...block,...invalid},idle),low);
    assert.equal(take(block,idle),low);
  }
  take(live,shot,high);
  assert.equal(take(block,idle,low,true),low);
  take(live,shot,high);
  assert.equal(take(block,{...idle,actionId:A.Block}),low);
  take(live,shot,high);
  let y=high[2].at.y;
  for(let i=1;i<=Math.ceil(.3*hz);i++){
    const result=take(block,idle);
    assert.ok(result[2].at.y<=y&&y-result[2].at.y<48*dt);
    if(i===1)assert.ok(result[2].at.y<y);
    if(i*dt>=.29)assert.equal(result,low);
    y=result[2].at.y;
  }
  assert.ok(rolls>0);
  assert.equal(high[2].at.y-low[2].at.y,8);
});
