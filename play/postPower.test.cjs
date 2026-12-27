const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export { createPostPower } from './actions/postPower';
    export { EWebAction as A, PlayPhase as P } from '../../sim/types';
  `},
  bundle:true,write:false,platform:'node',format:'cjs'
});
const mod={exports:{}};
new Function('module',outputFiles[0].text)(mod);
const {createPostPower,A,P}=mod.exports;
function matchup(big=true,side=1){
  const h={index:0,id:big?'malik':'mina_takahashi',team:0,actionId:A.PostBackDown,
    actionPhase:0,actionSide:side,actionPartner:1,x:0,y:0,faceX:1,faceY:0,z:0};
  const d={...h,index:1,id:big?'mina_takahashi':'malik',team:1,actionId:A.Contest,actionPartner:0,x:-.78};
  return {h,d,s:{players:[h,d],ballX:0,ballY:.24*side,phase:P.Carry,owner:0}};
}
const sample=(s,p)=>createPostPower()(s,p,1/60,true);

test('hip loads before impact and a smaller mark gives more ground later',()=>{
  const {h,d,s}=matchup();
  h.actionPhase=.32;
  const load=sample(s,h);
  h.actionPhase=.565;
  const drive=sample(s,h),brace=sample(s,d);
  h.actionPhase=.69;
  const give=sample(s,d);
  assert.ok(load.drop>drive.drop&&drive.depth<0&&load.depth>0);
  assert.ok(give.depth<brace.depth&&give.pitch<brace.pitch);
  const other=matchup(false);
  other.h.actionPhase=.69;
  assert.ok(give.depth<sample(other.s,other.d).depth);
  assert.ok(sample(other.s,other.h).depth>sample(s,h).depth);
  d.actionPartner=3;
  assert.equal(sample(s,d).stance,0);
});
test('both rigs mirror, repeat through serial changes and release on interruption',()=>{
  const a=matchup(),b=matchup(true,-1);
  for(const key of ['h','d']){
    const play=createPostPower(),mirror=createPostPower(),cycles=[];
    for(let i=0;i<108;i++){
      a.h.actionPhase=b.h.actionPhase=(i%36)/36;
      a.h.actionSerial=b.h.actionSerial=Math.floor(i/36);
      const x=play(a.s,a[key],1/60,i===0),y=mirror(b.s,b[key],1/60,i===0);
      cycles.push(x.depth);
      for(const k of ['depth','drop','pitch','stance'])assert.equal(x[k],y[k]);
      for(const k of ['turn','roll','split','lateral'])assert.ok(Math.abs(x[k]+y[k])<1e-6);
    }
    assert.ok(Math.abs(cycles[60]-cycles[96])<1e-6);
    a[key].air=1;
    assert.equal(play(a.s,a[key],1/60,false).stance,0);
    a[key].air=0;
  }
});
test('called post catch and its near assigned defender widen before receipt',()=>{
  const {s,h,d}=matchup();
  s.phase=P.Pass;s.owner=2;h.actionId=A.CatchBall;s.ballX=2.2;
  for(const intent of [0,2,3,undefined]){
    h.catchIntent=intent;
    assert.equal(sample(s,h).stance,0);
    assert.equal(sample(s,d).stance,0);
  }
  h.catchIntent=1;
  const seal=sample(s,h);
  assert.ok(seal.width>16&&sample(s,d).stance>0);
  h.actionId=A.ElbowSeal;
  assert.deepEqual(sample(s,h),seal);
  h.actionId=A.CatchBall;
  s.ballX=0;
  assert.ok(sample(s,h).drop<seal.drop);
  s.phase=P.Carry;s.owner=0;h.actionAge=.165;
  assert.equal(sample(s,h).drop,1.4);
  h.actionAge=.31;
  assert.ok(sample(s,h).drop>5);
  h.actionId=A.TT_Hold;h.actionAge=.18;
  assert.ok(sample(s,h).drop>5);
  h.actionId=A.ShotGather;
  assert.equal(sample(s,h).stance,0);
});

test('an unassigned moving defender braces only if nearest and facing the seal',()=>{
  const {s,h,d}=matchup();
  s.phase=P.Pass;s.owner=3;h.actionId=A.Idle;h.catchIntent=1;s.ballX=2;
  d.actionId=A.Jog;d.actionPartner=-1;
  const help={...d,index:2,x:-.93};
  s.players.push(help);
  assert.ok(sample(s,d).depth<0);
  assert.equal(sample(s,help).stance,0);
  help.actionPartner=0;
  assert.ok(sample(s,help).stance>0);
  assert.equal(sample(s,d).stance,0);
  help.faceX=-1;
  assert.equal(sample(s,help).stance,0);
  assert.ok(sample(s,d).stance>0);
  const small=matchup(false);
  small.s.phase=P.Pass;small.h.catchIntent=1;small.h.actionId=A.Idle;
  assert.ok(sample(s,d).depth<sample(small.s,small.d).depth);
});

test('the same two bodies brace differently when Core changes contact yield',()=>{
  const {h,d,s}=matchup();
  h.actionPhase=.69;
  h.postYield=0;
  const wall=sample(s,d);
  h.postYield=1;
  const moving=sample(s,d);
  assert.ok(moving.depth<wall.depth&&moving.pitch<wall.pitch);
  h.postYield=.5;
  assert.ok(sample(s,d).depth>moving.depth&&sample(s,d).depth<wall.depth);
});

test('idle defenders brace on contact and small defenders sit lower on the catch',()=>{
  const {h,d,s}=matchup();
  d.actionId=A.Idle;
  d.actionPartner=-1;
  h.actionPhase=.32;
  assert.ok(sample(s,d).stance>0);
  s.phase=P.Pass;
  h.actionId=A.ElbowSeal;
  h.catchIntent=1;
  s.ballX=2;
  const small=sample(s,d);
  d.id='teo';
  assert.ok(small.drop>sample(s,d).drop+2);
});
