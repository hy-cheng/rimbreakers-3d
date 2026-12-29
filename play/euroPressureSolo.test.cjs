const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createDriver} from './driver';
  export {outgoingBall} from './flight';
  export {gameAthlete,gameBallRadius} from './size';
  export {fingerPads} from '../toon/grip';
  export {digitIndex,fingerPath,Joint} from '../toon/mesh';
  export {Vector3} from 'three';
`},bundle:true,platform:'node',write:false});
const lib={exports:{}};
new Function('module','exports','require',code.outputFiles[0].text)(lib,lib.exports,require);
const m=lib.exports;

// Measure each pad against the final displayed sphere, independently of
// the driver's logical contact flag and the defender's own pose.
function gap(f,world,b,h){
  const palm=f.pose[h===1?m.Joint.LPalm:m.Joint.RPalm];
  const centre=world.clone().multiplyScalar(1/b.unit).sub(f.origin);
  const pad=new m.Vector3(0,-3.69,0).applyQuaternion(palm.rotation).add(palm.at);
  let min=pad.distanceTo(centre)-1.15;
  m.fingerPads.forEach((pads,index)=>{
    const path=m.fingerPath(h,index);
    pads.forEach((radius,k)=>{
      const bone=f.pose[m.digitIndex(h,index)+k];
      const dir=path[k+1].clone().sub(path[k]).applyQuaternion(bone.rotation);
      const t=Math.max(0,Math.min(1,centre.clone().sub(bone.at).dot(dir)/dir.lengthSq()));
      min=Math.min(min,bone.at.clone().addScaledVector(dir,t).distanceTo(centre)-radius);
    });
  });
  return min*b.unit-m.gameBallRadius;
}

function check(hz,side,body,speed,dist,angle,face,warm){
  const b=m.gameAthlete(body),opponent=m.gameAthlete('jade');
  const driver=m.createDriver(b),guard=m.createDriver(opponent),flight=m.outgoingBall();
  const p={id:body,index:0,team:side>0?0:1,x:6*side,y:0,z:0,vx:side*speed,vy:0,
    faceX:side*Math.cos(face),faceY:side*Math.sin(face),pose:'None',actionSide:-side,
    actionPartner:-1,actionSerial:1,actionFlags:0,actionSpan:1.1,hold:0,air:0,stun:0,
    down:0,lay:0,crossAge:0,hand:side,shotCue:0,dribble:0,dribblePhase:0,actionId:27};
  const d={...p,id:'jade',team:1-p.team,index:1,faceX:-side,faceY:0,actionId:11,actionPartner:0};
  const s={players:dist?[p,d]:[p],owner:0,actor:0,team:p.team,courtLen:28,courtWid:15,rimInset:1.5,
    possessionId:0,phase:1,ballY:-.23,freeze:0,human:p.team,playElapsed:0,playDuration:1};
  for(let i=warm?-Math.round(.33*hz):0;i<.79*p.actionSpan*hz;i++){
    const t=i/hz,age=t-.79*p.actionSpan;
    p.x=side*(6+t*speed);
    d.x=p.x+dist*side*Math.cos(angle);
    d.y=dist*side*Math.sin(angle);
    p.actionId=t<0?5:27;
    p.actionSerial=t<0?1:2;
    p.actionAge=Math.max(0,t);
    d.actionAge=t;
    d.actionPhase=p.actionPhase=p.actionAge/p.actionSpan;
    p.air=Math.max(0,age+.27);
    p.z=1.28*Math.max(0,1-((age-.12)/.39)**2);
    d.air=Math.max(0,age+.15);
    d.z=Math.max(0,.7*(1-(age/.25)**2));
    Object.assign(s,{live:1+t,ballZ:1.8+p.z,ballX:p.x+side*.23});
    const f=driver.sample(s,p),world=f.ball.clone().multiplyScalar(b.unit);
    const actors=[{b,frame:f}];
    if(dist)actors.push({b:opponent,frame:guard.sample(s,d)});
    flight.apply(s,world,f.contact,actors);
    if(p.actionPhase<=.23)continue;
    assert.equal(f.contact,true);
    const l=gap(f,world,b,1),r=gap(f,world,b,-1);
    const separation=p.actionPhase<.605?Math.max(l,r):Math.min(l,r);
    assert.ok(separation<=0,JSON.stringify({hz,side,body,speed,dist,angle,face,warm,t,l,r}));
  }
}
for(const hz of [60,120,144])for(const side of [-1,1]){
  test(`Euro draw and guide peel, ${hz} Hz side ${side}`,()=>{
    for(const warm of [false,true])for(const dist of [0,.67])
      check(hz,side,'malik',1,dist,0,0,warm);
    check(hz,side,'malik',2,.67,0,0,true);
    for(const angle of [-.45,.45])check(hz,side,'mina',2,.72,angle,-angle,true);
  });
}
