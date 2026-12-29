const {test}=require('node:test');
const assert=require('node:assert/strict');
const mod={};
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createBetweenFlight} from './betweenRise';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {Vector3} from 'three';`},bundle:true,platform:'node',write:false});
new Function('module',code.outputFiles[0].text)(mod);
const {createBetweenFlight,A,P,F,S,Vector3}=mod.exports;

function launch(dt){
  const flight=createBetweenFlight();
  const p={team:0,actionId:A.StepBack,scoreStyle:S.BetweenRetreat,actionSpan:2,
    actionSerial:3,actionFlags:0};
  const s={owner:0,players:[p],possessionId:7,phase:P.Carry,ballZ:3.15,
    playDuration:.91,courtLen:24,rimInset:1.5};
  const grip=new Vector3(4,3,-1.6),raw=new Vector3(4.25,3.28,-1.2);
  flight.apply(s,grip,grip,dt,true,-1);
  s.phase=P.Shot;s.playElapsed=1/60;p.actionFlags=F.ReleasePassed;
  const first=raw.clone();
  flight.apply(s,first,grip,dt,false,0);
  return {flight,p,s,grip,raw,first};
}

for(const dt of [1/120,1/144,1e-6])test('sub-tick registration at '+dt,()=>{
  const {flight,s,raw,first,grip}=launch(dt);
  const next=raw.clone();next.x+=dt;
  const shown=next.clone();
  flight.apply(s,shown,first,dt,false,-1);
  assert.ok(shown.distanceTo(first)>0);
  assert.ok(shown.distanceTo(first)<=2*first.distanceTo(grip)+1e-10);
  assert.ok(shown.distanceTo(next)>.1);
  const tip=next.clone();
  flight.apply({...s,phase:P.Loose,blocked:true},tip,shown,dt,false,-1);
  assert.deepEqual(tip,next);
  s.playElapsed+=dt;
  flight.apply(s,tip,shown,dt,false,-1);
  assert.deepEqual(tip,next);
});

test('unchanged raw samples hold still, full-tick stalls expire',()=>{
  const dt=1/144,{flight,s,first,raw}=launch(dt);
  for(let k=1;k<=3;k++){
    const shown=raw.clone();
    flight.apply(s,shown,first,dt,false,-1);
    assert.deepEqual(shown,k<3?first:raw);
  }
});

test('invalid continuity never spends a prior correction',()=>{
  const dt=1/120;
  for(const patch of [{possessionId:8},{freeze:1},{paused:true},{playElapsed:.01},
      {playElapsed:Infinity},{blocked:true},{rimHit:true}]){
    const {flight,s,raw,first}=launch(dt);
    const shown=raw.clone();
    flight.apply({...s,...patch},shown,first,dt,false,-1);
    assert.deepEqual(shown,raw);
  }
  for(const gap of [1/60,.08,0,-.01,NaN]){
    const {flight,s,raw,first}=launch(dt);
    const shown=raw.clone();
    flight.apply(s,shown,first,gap,false,-1);
    assert.deepEqual(shown,raw);
  }
});

test('after a duplicate, either a resumed or caught-up clock keeps the shot',()=>{
  const dt=1/120;
  for(const advance of [dt,2*dt,4*dt]){
    const {flight,s,raw,first}=launch(dt);
    const duplicate=raw.clone();
    flight.apply(s,duplicate,first,dt,false,-1);
    assert.deepEqual(duplicate,first);
    s.playElapsed+=advance;
    const shown=raw.clone();
    flight.apply(s,shown,duplicate,dt,false,-1);
    if(advance===4*dt)assert.deepEqual(shown,raw);
    else assert.ok(shown.distanceTo(first)<.1);
  }
});
