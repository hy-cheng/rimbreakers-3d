const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const api={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostTurn} from './actions/postTurn';
  export {Joint,v} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(api);
const {createPostTurn,Joint,v,Quaternion}=api.exports;
function setup(){
  const p={index:0,team:0,x:0,y:0,z:0,actionId:5,actionSerial:1,faceX:0,faceY:1,
    scoreStyle:4,actionAge:0,actionPhase:0,hold:0};
  const pose=Array.from({length:57},()=>({rotation:new Quaternion(),at:v()}));
  pose[Joint.LArm].at.x=10;
  pose[Joint.RArm].at.x=-10;
  return {p,pose,s:{phase:1,owner:0,players:[p]}};
}
test('the pocket clears the shoulder on either side and leaves room for a close guard',()=>{
  function path(side,distance){
    const {p,s,pose}=setup(),run=createPostTurn();
    s.players.push({team:1,x:distance,y:0});
    p.actionId=47;run(s,p,pose,1/60);
    p.actionId=35;p.hold=.17;
    const ball=v();
    run(s,p,pose,1/60).pocket(ball,v(),new Quaternion(),side);
    return ball;
  }
  const a=path(1,1),b=path(-1,1);
  assert.ok(a.x===-b.x&&a.z===b.z&&a.x>11);
  assert.ok(a.z>path(1,.5).z);
});

test('a large ball relative to reach travels under and beyond the shoulder only in open space',()=>{
  function sample(side,unit,phase,space){
    const {p,s,pose}=setup(),run=createPostTurn();
    s.players.push({team:1,x:space,y:0});
    const step=()=>run(s,p,pose,1/60,undefined,v(),undefined,unit);
    p.actionId=47;step();
    p.actionId=35;p.hold=.19;step();
    p.actionPhase=phase/2;p.actionAge=.55*phase;
    const ball=v();
    step().pocket(ball,v(),new Quaternion(),side);
    return ball;
  }
  for(const side of [-1,1]){
    const delta=(phase,space)=>sample(side,.019,phase,space).sub(sample(side,.022,phase,space));
    const open=delta(.48,1),near=delta(.48,.65);
    assert.ok(open.z>near.z&&near.z>0&&open.y<near.y&&near.y<0);
    assert.equal(open.x,0);
    for(const phase of [.12,.48,.9]){
      assert.equal(delta(phase,.5).length(),0);
      if(phase!==.48)assert.equal(delta(phase,1).length(),0);
    }
  }
});
