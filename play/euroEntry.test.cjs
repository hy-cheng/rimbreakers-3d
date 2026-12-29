const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const source=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createEuroEntry} from './actions/euroEntry';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  export {soleHeight} from '../toon/shoes';
  export {v,Joint,legJoint,hipY,kneeY,ankleY} from '../toon/mesh';
  export {yawPitch} from '../toon/rig';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={exports:{}};
new Function('exports','module','require',source.outputFiles[0].text)(mod.exports,mod,require);
const {createEuroEntry,A,P,soleHeight,v,Joint,legJoint,hipY,kneeY,ankleY,yawPitch}=mod.exports;

// Synthetic approach. A standing leg sends its partner through for a
// gather support. In flight the advancing leg must brake without replanting.
function approach(side,brake,hz){
  const unit=.019,dt=1/hz,origin=v(),ball=v(0,13),entry=createEuroEntry(unit);
  const s={phase:P.Carry,live:0,owner:1,possessionId:3};
  const p={actionId:A.Dribble,actionSide:brake?side:-side,index:1,actionSerial:2,
    vx:0,vy:4,faceX:0,faceY:1};
  const pose=Array.from({length:57},()=>({at:v(0,45),rotation:yawPitch()}));
  const j=legJoint(side),k=legJoint(-side);
  pose[j].at.x=5*side;
  pose[k].at.x=-5*side;
  pose[j+2].at.set(5*side,soleHeight(0)+(brake?5:14),brake?5:-17);
  pose[k+2].at.set(-5*side,soleHeight(0)+(brake?13:0),-7);
  function sample(init=false){return entry(s,p,pose,origin,ball,7,dt,init);}
  assert.equal(sample(),pose);
  if(hz>60){
    s.live+=dt;
    ball.y=20;
    assert.equal(sample(),pose);
  }
  p.actionId=A.EuroStep;
  p.actionSerial++;
  p.actionSide=-p.actionSide;
  function advance(time){
    s.live+=dt;
    origin.z+=dt*p.vy/unit;
    p.actionPhase=time*(brake?1:.48);
    return sample();
  }
  return {pose,s,p,j,advance,origin,sample};
}
for(const side of [-1,1])for(const brake of [true,false])for(const hz of [60,120,144]){
  test(`Euro entry side ${side} brake ${brake} at ${hz}Hz`,()=>{
    const {pose,j,advance,origin,s}=approach(side,brake,hz);
    const source=JSON.stringify(pose);
    let planted;
    for(let i=1;i<=.16*hz;i++){
      const frame=advance(i/hz),foot=frame[j+2];
      assert.notEqual(frame,pose);
      assert.deepEqual(frame[Joint.LPalm],pose[Joint.LPalm]);
      assert.deepEqual(frame[Joint.Hip],pose[Joint.Hip]);
      assert(Math.abs(frame[j].at.distanceTo(frame[j+1].at)-(hipY-kneeY))<1e-6);
      assert(Math.abs(frame[j+1].at.distanceTo(foot.at)-(kneeY-ankleY))<1e-6);
      if(i/hz<.09)continue;
      const {x,y,z,w}=foot.rotation;
      assert(Math.abs(foot.at.y-soleHeight(Math.asin(2*(x*w-y*z))))<1e-6);
      const toe=v(0,-ankleY,7.36).applyQuaternion(foot.rotation).add(foot.at).add(origin).setY(0);
      planted??=toe;
      assert(toe.distanceTo(planted)<1e-6);
    }
    assert.equal(JSON.stringify(pose),source);
    s.owner=4;
    assert.equal(advance(.17),pose);
    s.owner=1;
    assert.equal(advance(.18),pose);
  });
}
test('Euro entry requires a continuous hand change and an observed preceding stride',()=>{
  for(const invalidate of [({s})=>s.possessionId++,({p})=>p.actionSerial++,({p})=>p.actionSide*=-1,
    ({s})=>s.stop=true,({sample})=>sample(true)]){
    const ctx=approach(1,true,60);
    invalidate(ctx);
    assert.equal(ctx.advance(.016),ctx.pose);
  }
});

// Synthetic long stride, with the incoming shoe behind a taller runner.
// Compare peak speed with the distance actually covered by the ankle.
for(const side of [-1,1])for(const hz of [60,120,144]){
  test(`Euro rear swing side ${side} at ${hz}Hz carries speed into a quiet pin`,()=>{
    const unit=.024,dt=1/hz,origin=v(),ball=v(0,10),entry=createEuroEntry(unit);
    const s={phase:P.Carry,live:0,owner:1,possessionId:1};
    const p={actionId:A.Dribble,actionSide:-side,index:1,actionSerial:2,
      vx:0,vy:5.3,faceX:0,faceY:1};
    const pose=Array.from({length:57},()=>({at:v(0,43),rotation:yawPitch()}));
    const j=legJoint(side),k=legJoint(-side);
    pose[j].at.x=5*side;
    pose[k].at.x=-5*side;
    pose[j+2].at.set(4*side,soleHeight(1)+17,-22);
    pose[j+2].rotation.copy(yawPitch(0,1));
    pose[k+2].at.set(-5*side,soleHeight(0),-5);
    const sample=()=>entry(s,p,pose,origin,ball,6,dt,false);
    assert.equal(sample(),pose);
    p.actionId=A.EuroStep;
    p.actionSerial++;
    p.actionSide=side;
    let max=0,last=pose[j+2].at.clone(),start=last.clone(),pin,elapsed;
    for(let i=1;i<=.18*hz;i++){
      s.live=i*dt;
      p.actionPhase=s.live*.34;
      origin.z=s.live*p.vy/unit;
      const frame=sample(),foot=frame[j+2],pos=foot.at.clone().add(origin);
      const {x,y,z,w}=foot.rotation;
      const gap=pos.y-soleHeight(Math.asin(2*(x*w-y*z)));
      assert(gap>=-1e-6);
      if(!pin){
        max=Math.max(max,pos.distanceTo(last)/dt);
        if(gap<1e-6){pin=pos;elapsed=s.live;}
      }else assert(pos.distanceTo(pin)<1e-6);
      last=pos;
    }
    assert(pin);
    assert(max<1.22*start.distanceTo(pin)/elapsed);
  });
}
