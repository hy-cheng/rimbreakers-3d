const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Quaternion,Vector3} from 'three';
    export {createDragEntry,dragShot} from './actions/dragShot';
    export {profiles} from '../../playerProfiles';
    export {gameAthlete,gameBallRadius} from './size';
    export {Joint} from '../toon/mesh';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
for(const id of ['mina','malik'])for(const side of [-1,1]){
  test(id+' drag shot '+side+' follows one bounce, two steps and pickup',async()=>{
    const {dragShot,Vector3,profiles,gameAthlete,gameBallRadius}=await rig;
    const body=gameAthlete(profiles[id][2]??id);
    const r=gameBallRadius/body.unit,dir=(x,y,z)=>new Vector3(x,y,z);
    const p={actionId:side===1?23:22,crossShotSide:side};
    const local=dir(18*side,39,20),floor=[],steps=[[],[]];
    for(let n=0;n<=24;n++){
      p.actionPhase=n/24;
      const d=dragShot(p,true);
      d.pocket(local,local.clone(),dir,r);
      if(local.y<r+.01)floor.push(n);
      assert.ok(local.y>=r);
      if(n===5)assert.ok(local.x*side>20);
      if(n===18)assert.ok(local.x*side<-20);
      const lifts=[-side,side].map((foot,i)=>{
        const goal=dir(foot*10,0,0);
        const h=d.step(foot,goal,0,dir);
        assert.ok(goal.x*foot>=9);
        if(h>1)steps[i].push(n);
        return h;
      });
      assert.ok(Math.min(...lifts)<1);
      assert.equal(d.both,n>=20);
    }
    assert.deepEqual(floor,[12]);
    assert.ok(steps[0].at(-1)<steps[1][0]);
    assert.equal(dragShot(p,false),undefined);
    assert.equal(dragShot({...p,crossShotSide:0},true),undefined);
    assert.equal(dragShot({...p,actionId:33},true),undefined);
  });
}

test('entering from a sprint keeps the descending heel and the opposite support',async()=>{
  const {createDragEntry,Quaternion,Vector3,Joint}=await rig;
  const enter=createDragEntry(),origin=new Vector3();
  const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion()}));
  pose[Joint.RThigh].at.set(-5,44,0);
  pose[Joint.LThigh].at.set(5,44,0);
  const trail=pose[Joint.RFoot].at,post=pose[Joint.LFoot].at;
  post.set(9,5,0);
  trail.set(-9,31,-25);
  enter(pose,origin,-1,1/60,true);
  trail.set(-9,25,-19);
  enter(pose,origin,-1,1/60,false);
  trail.set(-9,32,0);
  post.set(16,5,12);
  enter(pose,origin,1/24,1/60,false);
  assert.ok(trail.y<25&&trail.z<-10);
  assert.ok(post.distanceTo(new Vector3(9,5,0))<2);
  trail.set(-8,20,-3);
  enter(pose,origin,-1,1/60,false);
  assert.equal(trail.y,20);
});
