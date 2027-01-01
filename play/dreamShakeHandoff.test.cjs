const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createDreamShake} from './actions/dreamShake';
    export {dreamShakeUltimate,shakeTiming} from './actions/dreamShakeUltimate';
    export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
    export {gameAthlete,gameBallRadius} from './size';
    export {Joint,legJoint,v} from '../toon/mesh';
    export {rest} from '../toon/rig';
    export {soleHeight} from '../toon/shoes';
  `},bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createDreamShake,dreamShakeUltimate,shakeTiming,A,P,F,gameAthlete,gameBallRadius,Joint,legJoint,v,rest,soleHeight}=mod.exports;

const span=159,rate=(shakeTiming.release-shakeTiming.post)/span;
const land=span+Math.ceil((shakeTiming.land-shakeTiming.release)/rate);
const finish=span+Math.ceil((shakeTiming.end-shakeTiming.release)/rate);

// Seed 119, slot 2 from T9153. The scorer leaves the mark at 2 m/s while
// the shot is still in the air, and the ball reaches the rim 35 ticks later.
function play(id,side,{ends=span+35,then=()=>{},shotOnly=false}={}){
  const b=gameAthlete(id),take=createDreamShake(),mark=v(7.33,0,1.15),frames=[];
  const p={index:0,team:0,x:mark.x,y:mark.z,z:0,air:0,actionId:A.PumpFake,actionPartner:1,
    actionSide:side,actionSpan:span/60,actionFlags:F.Signature,ultName:'BBQ Chicken'};
  const other={index:1,team:1,x:9,y:3,z:0,air:0,actionId:A.Idle,actionFlags:0};
  const s={owner:0,phase:P.Carry,players:[p,other],courtLen:24,rimInset:1.5,playDuration:.58};
  for(let tick=140;tick<=finish+12;tick++){
    s.live=tick/60;
    if(tick<=span)p.actionAge=tick/60;
    if(tick>=span){
      s.phase=P.Shot;s.playElapsed=(tick-span)/60;
      p.actionId=A.HookShot;p.actionFlags=F.ReleasePassed;
      p.x=mark.x-Math.max(0,tick-span-10)*.035;
    }
    if(tick>=ends&&!shotOnly){
      s.phase=P.Loose;s.rimHit=true;p.actionId=A.Idle;p.actionFlags=0;
      then(s,tick-ends);
    }
    const origin=v(p.x,0,p.y).multiplyScalar(1/b.unit);
    const live={pose:rest(b),origin,contact:!!p.held};
    const raw=live.pose.map(q=>q.at.clone().add(origin).multiplyScalar(b.unit));
    const actors=[{b,frame:live}],ball=v(8,2,1),flight=ball.clone();
    take.apply(s,actors,ball,gameBallRadius);
    const {pose}=actors[0].frame;
    for(const q of pose)assert.ok(Number.isFinite(q.at.length()+q.rotation.length()));
    if(tick>=ends&&!shotOnly)assert.ok(ball.equals(flight),'ball moved at '+tick);
    frames[tick]={raw,at:pose.map(q=>q.at.clone().add(origin).multiplyScalar(b.unit)),
      gap:[-1,1].map(k=>{
        const foot=pose[legJoint(k)+2];
        return (foot.at.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y)))*b.unit;
      }),untouched:pose===live.pose};
  }
  return frames;
}
const move=(f,t,j)=>f[t].at[j].distanceTo(f[t-1].at[j]);
const body=[Joint.Hip,Joint.Chest,Joint.Head];

const endings={
  'loose ball':()=>{},
  'opponent rebound':(s,n)=>{if(n>=4){s.phase=P.Carry;s.owner=1;s.rimHit=false;}},
  inbound:s=>{s.phase=P.Inbound;s.made=true;s.rimHit=false;s.owner=1;},
};
for(const id of ['mina_takahashi','malik'])for(const side of [-1,1])for(const [name,then] of Object.entries(endings)){
  test(id+' settles from the scoop into '+name+' at 60 Hz, side '+side,()=>{
    const ends=span+35,f=play(id,side,{then}),shot=play(id,side,{shotOnly:true});
    // Nothing before the result changes.
    for(let t=140;t<ends;t++)for(const [j,q] of f[t].at.entries())assert.ok(q.equals(shot[t].at[j]));
    for(let t=ends;t<=finish+6;t++){
      for(const j of body)assert.ok(move(f,t,j)<.14,'body step '+move(f,t,j)+' at '+t);
      for(const k of [-1,1])assert.ok(move(f,t,legJoint(k)+2)<.2,'shoe step at '+t);
      assert.ok(Math.min(...f[t].gap)>-.03,'shoe under the floor at '+t);
    }
    // The gap to the live player only closes, and closes on time.
    const debt=t=>f[t].at[0].distanceTo(f[t].raw[0]);
    assert.ok(debt(ends)>.2);
    for(let t=ends+1;t<=finish;t++)assert.ok(debt(t)<=debt(t-1)+1e-9,'drifts away at '+t);
    assert.ok(f[finish+1].untouched);
  });
  if(name==='loose ball')test(id+' steps off the landing one shoe at a time, side '+side,()=>{
    const ends=span+35,f=play(id,side,{then});
    const lag=(t,k)=>f[t].at[legJoint(k)+2].distanceTo(f[t].raw[legJoint(k)+2]);
    const first=lag(finish-4,-1)<lag(finish-4,1)?-1:1;
    assert.ok(lag(finish-4,first)<.01&&lag(finish-4,-first)>.05);
    for(const k of [-1,1]){
      const i=k<0?0:1;
      assert.ok(Math.max(...f.slice(ends,finish).map(q=>q.gap[i]))>.03,'shoe never leaves the floor');
    }
  });
}

test('an early result finishes the authored landing first',()=>{
  const ends=span+12,f=play('malik',1,{ends}),shot=play('malik',1,{shotOnly:true});
  assert.ok(ends<land);
  for(let t=ends;t<land;t++)for(const [j,q] of f[t].at.entries())assert.ok(q.distanceTo(shot[t].at[j])<1e-9);
  for(let t=ends;t<=finish+2;t++)for(const j of body)assert.ok(move(f,t,j)<.15,'step at '+t);
});

for(const [name,then] of Object.entries({
  'jumps for the rebound':(s,n)=>{if(n>=2){s.players[0].actionId=A.ReboundGrab;s.players[0].air=.4;}},
  'has the ball back':(s,n)=>{if(n>=2){s.phase=P.Carry;s.rimHit=false;s.players[0].held=true;}},
}))test('the body is free within nine ticks when the scorer '+name,()=>{
  const ends=span+33,f=play('malik',-1,{ends,then});
  for(let t=ends;t<=ends+12;t++)for(const j of body)assert.ok(move(f,t,j)<.21,'step '+move(f,t,j)+' at '+t);
  assert.ok(!f[ends+3].untouched);
  for(let t=ends+10;t<=ends+12;t++)assert.ok(f[t].untouched,'still held at '+t);
});

test('a paired stop still takes over immediately',()=>{
  const ends=span+35,f=play('malik',1,{ends,then:s=>{s.stop={};}});
  assert.ok(f[ends].untouched);
});
