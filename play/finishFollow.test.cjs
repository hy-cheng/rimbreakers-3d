'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {Vector3}=require('three');
const bundle=buildSync({
  stdin:{resolveDir:__dirname,contents:[
    "export {createFinishFollow,bounce} from './finishFollow'",
    "export {createRimRattle} from './rimRattle'",
    "export {gameBallRadius} from './height'",
    "export {basketDelayTicks} from './basketTiming'",
    "export {PlayPhase as P} from '../../sim/types'"
  ].join('\n')},platform:'node',format:'cjs',bundle:true,write:false,external:['three'],
});
const api={exports:{}};
new Function('module','require',bundle.outputFiles[0].text)(api,require);
const {P,bounce,gameBallRadius,createFinishFollow,createRimRattle,basketDelayTicks}=api.exports;
const shot={live:300,ot:0,time:0,phase:P.Shot,owner:3,team:1,made:true,perfect:false,
  score:[14,12],ballX:-10.48,ballY:.013,ballZ:3.10,courtLen:24,rimInset:1.5,
  playElapsed:.916666,playDuration:.92,players:[{x:-9.7,y:-1.3}]};

function court(){
  const follow=createFinishFollow(),rim=createRimRattle(),camera={};
  return s=>{
    const p=new Vector3(s.ballX,s.ballZ,s.ballY);
    rim.sample(camera,s,p);
    follow.sample(s,p);
    return {p};
  };
}
for(const [kind,patch] of [
  ['long rattle',{}],['short rattle',{playDuration:.58,playElapsed:.56}],
  ['swish',{perfect:true}],['dunk',{phase:P.Dunk}],
]){
  test(kind+' clears on the cue, then falls under gravity, bounces and rolls through the break',()=>{
    const sample=court(),before={...shot,...patch};
    const ticks=basketDelayTicks(before);
    sample(before);
    const take=[];
    for(let i=0;i<=198;i++){
      const final={...before,phase:P.Final,score:[14,14],finishAge:i/60,
        ballX:-10.5,ballY:0,ballZ:Math.max(.12,3.05-3*i/60-4.905*(i/60)**2)};
      const draw=sample(final);
      assert.ok(draw.p.equals(sample({...final}).p),'repeat paint');
      assert.ok(draw.p.y>=gameBallRadius,'floor at '+i);
      take.push(draw.p);
    }
    assert.equal(take.findIndex(b=>b.y+gameBallRadius<3.05),ticks);
    for(let t=ticks+2;t<=ticks+17;t++){
      const a=take[t-2].y-2*take[t-1].y+take[t].y;
      assert.ok(Math.abs(a*3600+9.81)<1e-7,'fall at '+t);
    }
    const peaks=take.filter((b,i)=>i>36&&i<198&&b.y>take[i-1].y&&b.y>take[i+1].y&&b.y>gameBallRadius+.005);
    assert.ok(peaks.length>=4,'rebound count '+peaks.length);
    for(let j=1;j<peaks.length;j++)assert.ok(peaks[j].y<peaks[j-1].y);
    assert.ok(take[198].distanceTo(take[160])>.02,'still rolling at the handoff');
    const inbound={...before,phase:P.Inbound,playElapsed:0,time:60,ot:1,ballZ:1.3,
      ballX:12.6,ballY:1.4,score:[14,14],message:'OVERTIME'};
    for(let i=0;i<10;i++){
      const {p}=sample({...inbound,live:300+i/60,playElapsed:i/60,ballX:12.6-.05*i});
      assert.deepEqual(p.toArray(),[12.6-.05*i,1.3,1.4],'new inbound on first frame');
    }
  });
}

test('late join, dismissed shot and a cut never invent a ball flight',()=>{
  const hold={...shot,phase:P.Final,finishAge:.6,score:[14,14]};
  for(const prior of [null,{...shot,blocked:true},{...shot,stop:{}},{...shot,live:295}]){
    const sample=court();
    if(prior)sample(prior);
    const {p}=sample(hold);
    assert.equal(p.y,shot.ballZ);
  }
  const sample=court();
  sample(shot);
  assert.equal(sample({...hold,score:shot.score,finishAge:0}).p.y,shot.ballZ);
  assert.equal(sample({...hold,score:shot.score}).p.y,shot.ballZ);
  assert.equal(sample({...shot,phase:P.Carry,live:20}).p.y,shot.ballZ);
  assert.equal(bounce(6,3.05,-3).height,gameBallRadius);
});
