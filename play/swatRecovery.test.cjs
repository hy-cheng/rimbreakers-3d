const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createSwat} from './swat';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {bindPoints,armJoint,digitIndex,v} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',code.outputFiles[0].text)(mod);
const {createSwat,A,P,F,S,bindPoints,armJoint,digitIndex,v,Quaternion}=mod.exports;

function jump(side,hz,style,interrupt=false){
  const swat=createSwat(),b={unit:.02,shoulder:8.25,hip:4.84};
  const owner={index:0,team:0,actionId:A.Fadeaway,scoreStyle:style};
  const p={index:1,team:1,actionId:A.Block,actionPartner:0,actionFlags:F.ContactActive,
    air:.2,z:1,x:0,y:0,faceX:0,faceY:1,actionSerial:4};
  const s={players:[owner,p],phase:P.Shot,owner:0,actor:1,playElapsed:.05,live:1,
    possessionId:3,ballX:.4*side,ballY:.1,ballZ:2.13,reboundX:0,reboundY:0};
  const rot=new Quaternion().setFromAxisAngle(v(0,1,1).normalize(),1.9*side);
  const j=armJoint(-side),f=digitIndex(-side,0);
  function step(resume=false){
    s.live+=1/hz;
    const pose=bindPoints(b).map(at=>({at,rotation:new Quaternion()}));
    // Incoming free-arm swing and roll change when hit stop ends.
    if(resume){
      const root=pose[j].at.clone();
      for(let k=j;k<f+19;k++)if(k<j+4||k>=f){
        pose[k].at.sub(root).applyQuaternion(rot).add(root);
        pose[k].rotation.copy(rot);
      }
    }
    const world=v(s.ballX,s.ballZ,s.ballY);
    swat.apply(s,[{b},{b,frame:{pose,origin:v(),contact:false}}],world);
    return {pose,world};
  }
  step();
  if(interrupt)s.possessionId++;
  Object.assign(s,{phase:P.Loose,blocked:true,playElapsed:0,freeze:.2});
  owner.actionId=A.Idle;
  p.actionSerial++;
  const impact=step(),hold=step();
  s.freeze=0;
  s.playElapsed=1/hz;
  p.air+=1/hz;
  const exit=step(true);
  for(let n=2;n<=Math.ceil(.18*hz);n++){
    s.playElapsed=n/hz;
    p.air=.2+s.playElapsed;
    step(true);
  }
  return {j,f,impact,hold,exit,end:step(true),rot};
}
test('credited one-leg tip preserves free-arm pole and palm through resume on either side',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const {j,f,impact,hold,exit,end,rot}=jump(side,hz,S.OneLegFade);
    const normal=jump(side,hz,S.Ordinary);
    assert.deepEqual(impact,normal.impact);
    assert.deepEqual(hold,normal.hold);
    assert.deepEqual(exit.world,normal.exit.world);
    assert.deepEqual(jump(side,hz,S.OneLegFade,true).exit,normal.exit);
    for(const k of [j,j+1,j+2,f+2]){
      assert.ok(hold.pose[k].rotation.angleTo(exit.pose[k].rotation)<.2);
      assert.ok(end.pose[k].rotation.angleTo(rot)<1e-6);
    }
    for(const [a,b] of [[j,j+1],[j+1,j+2],[j+2,f+2]]){
      const span=({pose})=>pose[a].at.distanceTo(pose[b].at);
      assert.ok(Math.abs(span(exit)-span(hold))<1e-8);
    }
  }
});
