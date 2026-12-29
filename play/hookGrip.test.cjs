const test=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {Vector3,Quaternion}=require('three');
const code=buildSync({entryPoints:[require.resolve('./actions/gatherEntry.ts')],
  external:['three','../../../sim/types'],bundle:true,platform:'node',write:false}).outputFiles[0].text;
const types={EWebAction:{Dribble:5,EuroStep:27,ScoopLayup:39,HookShot:40},
  PlayPhase:{Carry:1},WebActionFlags:{ReleasePassed:2,Ultimate:64}};
const mod={};
new Function('module','require',code)(mod,k=>k.endsWith('/sim/types')?types:require(k));

test('running hook receives an offset dribble on the incoming hand during the turn',()=>{
  for(const side of [-1,1])for(const guide of [false,true]){
    const j=(side>0)!==guide?8:15;
    const r=6.4,dt=1/60,unit=.02;
    const g=mod.exports.createGatherEntry(unit);
    const state={owner:0,phase:1,possessionId:1,ballZ:.94};
    const p={index:0,actionId:5,actionSerial:1,actionSide:side};
    const socket=new Vector3(0,-3.74,r+1.15);
    function frame(x){
      const pose=Array.from({length:57},()=>({at:new Vector3(),rotation:new Quaternion()}));
      const ball=new Vector3(x,47,13);
      for(const arm of [8,15]){
        const shoulder=pose[arm].at.set(arm===8?-9:9,66,0);
        pose[arm+1].at.copy(shoulder).add(new Vector3(0,-12,-5));
        pose[arm+2].at.copy(ball).sub(socket);
      }
      return {pose,origin:new Vector3(),ball,contact:true,guided:false};
    }
    const incoming=frame(0);
    incoming.pose[j+2].at.z-=1;
    g.begin(state,p,incoming,dt,true);
    let f=incoming;
    for(let i=0;i<5;i++){
      g.begin(state,{...p,actionId:40,scoreStyle:1,actionSerial:2,
        actionAge:i*dt,actionPhase:i*dt/.74,actionSpan:.74},f,dt,false);
      assert(g.active);
      f=frame(9*side);
      g.finish(f,r);
      const [shoulder,elbow,palm]=f.pose.slice(j,j+3).map(q=>q.at);
      assert(Math.abs(shoulder.distanceTo(elbow)-14.25)<1e-6);
      assert(Math.abs(elbow.distanceTo(palm)-13.65)<1e-6);
      if(i===3)assert(palm.clone().add(socket.clone().applyQuaternion(f.pose[j+2].rotation))
        .distanceTo(f.ball)<.01,'receiving palm separated');
    }
  }
});
