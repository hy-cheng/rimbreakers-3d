const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {fadePickup,outsideThigh,returnSocket} from './actions/fadePickup';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
    export {v,legJoint} from '../toon/mesh';`},
  platform:'node',bundle:true,write:false
});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {fadePickup,outsideThigh,returnSocket,A,P,v,legJoint}=mod.exports;

function stroke(){
  const s={possessionId:1,phase:P.Carry,owner:3,ballX:1.4,ballY:-.6,ballZ:.99};
  const p={index:3,x:1,y:-.3,z:0,hold:0,actionId:A.Dribble};
  const a={waiting:true,load:.8,waitS:.12,reachS:0,readS:0,heldS:0,extraS:0,
    gripZ:0,follow:false,gripOffset:{x:.43,y:-.29},palmVelocity:{x:-1,y:2},palmVz:1.4};
  return {s,p,a};
}

test('a waiting return is not a catch or a forecast',()=>{
  const {s,p,a}=stroke();
  assert.equal(fadePickup(s,p),undefined);
  p.fadePickup=a;
  const point=v(10,15,7),old=point.clone();
  returnSocket(fadePickup(s,p),s,p,point,.02,7);
  assert.deepEqual(point,old);
  assert.equal(p.hold,0);
  for(const key of ['stop','blocked','ultimate','oop','paused']){
    assert.equal(fadePickup({...s,[key]:true},p),undefined);
  }
  assert.equal(fadePickup({...s,owner:0},p),undefined);
  assert.equal(fadePickup(s,{...p,z:.2}),undefined);
  assert.equal(fadePickup(s,{...p,actionId:A.Jumper}),undefined);
});

for(const sign of [-1,1])test('take the already integrated sample once '+sign,()=>{
  const {s,p,a}=stroke();
  s.ballX*=sign;s.ballY*=sign;p.x*=sign;p.y*=sign;
  Object.assign(p,{actionId:A.Fadeaway,scoreStyle:3,hold:.12,fadePickup:a});
  Object.assign(a,{waiting:false,gripZ:.956,readS:.12,extraS:.04});
  const point=v(12,45,21),old=point.clone();
  for(const unit of [.019,.024]){
    returnSocket(fadePickup(s,p),s,p,point,unit,.149/unit);
    assert.ok(point.distanceTo(v(.4*sign,.99,-.3*sign).multiplyScalar(1/unit))<1e-10);
  }
  a.heldS=.16;
  returnSocket(a,s,p,point.copy(old),.02,7);
  assert.deepEqual(point,old);
  for(const key of ['load','waitS','reachS','heldS','readS','extraS','palmVz','gripZ']){
    assert.equal(fadePickup(s,{...p,fadePickup:{...a,[key]:NaN}}),undefined);
  }
  assert.equal(fadePickup(s,{...p,scoreStyle:4}),undefined);
  assert.equal(fadePickup({...s,phase:P.Shot},p),undefined);
  a.follow=true;
  assert.equal(fadePickup(s,p),undefined);
});

test('outside leg room is mirrored, horizontal and local to a low return',()=>{
  for(const side of [-1,1]){
    const j=legJoint(side),pose=[];
    for(let i=0;i<3;i++)pose[j+i]={at:v(5*side,52-23*i,0)};
    for(const y of [37,18]){
      const low=v(side*12,y,0);
      outsideThigh(pose,side,low,7);
      assert.ok(side*low.x>12);
      assert.equal(low.y,y);
    }
    const high=v(side*12,85,10),original=high.clone();
    outsideThigh(pose,side,high,7);
    assert.deepEqual(high,original);
  }
});
