const {test}=require('node:test');
const assert=require('node:assert/strict');
const m={};
const build=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createSplitPress} from './actions/splitPress';
    export {ScoreStyle} from './actions/scoringStyle';
    export {EWebAction,PlayPhase} from '../../sim/types';
    export {armJoint,digitIndex,v} from '../toon/mesh';
    export {Quaternion} from 'three';
  `},bundle:true,write:false,platform:'node',format:'cjs',
  nodePaths:require.resolve.paths('three')
});
new Function('module',build.outputFiles[0].text)(m);
const {createSplitPress,ScoreStyle,EWebAction,PlayPhase,armJoint,digitIndex,v,Quaternion}=m.exports;

// A geometric fixture, in rig units. Tilt the forearm across an open palm.
function sample(side,room,style=ScoreStyle.Ordinary,actionId=EWebAction.Dribble){
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  const a=armJoint(side),start=digitIndex(side,0);
  pose[a].at.set(-side*12,16,-3);
  pose[a+1].at.set(-side*12,4,0);
  for(let i=0;i<19;i++)pose[start+i].at.set(side*(Math.floor(i/4)-2),-3-i%4,1);
  const frame={pose,origin:v(),contact:true,guided:false};
  const state={phase:PlayPhase.Carry,live:0,owner:0,possessionId:1,
    players:[{actionId,pose:'Carry_Split',actionSide:-side,scoreStyle:style}]};
  const press=createSplitPress(),unit=.02,r=7.5,ball=v(0,0,r+room);
  press.apply(state,frame,v(0,unit,ball.z*unit),unit,r*unit);
  state.live=1/60;
  press.apply(state,frame,ball.clone().multiplyScalar(unit),unit,r*unit);
  return {pose,out:frame.pose,ball,a,start};
}
for(const side of [-1,1]){
  test('Outgoing split preserves open hand and segments '+side,()=>{
    const {pose,out,ball,a,start}=sample(side,2.5);
    assert.notEqual(out,pose);
    for(const j of [a,a+1]){
      const length=p=>p[j].at.distanceTo(p[j+1].at);
      assert.ok(Math.abs(length(out)-length(pose))<1e-8);
    }
    for(let j=start;j<start+19;j++)
      assert.ok(Math.abs(out[j].at.distanceTo(ball)-pose[j].at.distanceTo(ball))<1e-8);
    assert.deepEqual(out[armJoint(-side)+2],pose[armJoint(-side)+2]);
  });
  test('Heel lifts around the pad, not through it '+side,()=>{
    const {pose,out,ball,a,start}=sample(side,1);
    assert.ok(out[a+2].at.distanceTo(ball)>pose[a+2].at.distanceTo(ball));
    const gap=p=>p[start+7].at.distanceTo(ball);
    assert.ok(Math.abs(gap(out)-gap(pose))<1e-8);
  });
  test('Authored crossover and Between retain their grips '+side,()=>{
    for(const args of [[ScoreStyle.BetweenRetreat],[ScoreStyle.Ordinary,EWebAction.Crossover_L],
        [ScoreStyle.Ordinary,EWebAction.Crossover_R]]){
      const {out,pose}=sample(side,1,...args);
      assert.equal(out,pose);
    }
  });
}
