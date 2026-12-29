const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createDriver} from './driver';
  export {gameAthlete} from './size';
  export {armJoint} from '../toon/mesh';
  export {EWebAction as A, PlayPhase as P, WebActionFlags as F} from '../../sim/types';
`},bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createDriver,gameAthlete,armJoint,A,P,F}=mod.exports;

for(const id of ['mina_takahashi','malik']){
  test(id+' standalone stepback uses the captured shot without a crossover',()=>{
    const body=gameAthlete(id),stock=createDriver(body),captured=createDriver(body);
    for(let i=0;i<=105;i++){
      const age=i/60,free=i>=77,span=2.149333;
      const p={id,index:0,team:0,x:6-Math.min(1,Math.max(0,(i-13)/20))*1.18,y:0,
        z:Math.max(0,.135*(1-((i-23)/10)**2),1.28*(1-((i-79)/26)**2)),
        vx:0,vy:0,faceX:1,faceY:0,pose:free?'Jumper':'None',actionId:A.StepBack,
        actionSerial:2,actionPartner:-1,actionSide:-1,actionAge:age,actionSpan:span,actionPhase:age/span,
        actionFlags:free?F.ReleasePassed:0,hold:free?0:Math.max(age,1e-8),shotCue:free?0:1,
        hand:1,scoreStyle:0,air:0,lay:0,crossAge:0,stun:0,down:0,dribble:0,dribblePhase:0};
      const s={players:[p],phase:free?P.Shot:P.Carry,team:0,owner:0,live:age,courtLen:28,courtWid:15,
        rimInset:1.5,ballX:p.x+.4,ballY:-.2,ballZ:1.18+p.z,freeze:0,human:0};
      const a=stock.sample(s,p),b=captured.sample(s,{...p,scoreStyle:5});
      assert.equal(p.scoreStyle,0);
      assert.deepEqual(a.ball,b.ball);
      for(const j of [0,7,14,10,17])assert.deepEqual(a.pose[j],b.pose[j]);
    }
  });
}

function sampleRun(action,style,side,hz,interrupt=false,onRelease){
  const driver=createDriver(gameAthlete('malik'));
  const team=side>0?0:1;
  const p={id:'malik',index:0,team,x:8*side,y:0,z:0,vx:0,vy:0,faceX:side,faceY:0,
    pose:'None',actionSide:-side,actionPartner:-1,actionSerial:1,actionFlags:0,
    actionSpan:action===A.StepBack?2.15:action===A.HookShot?.74:1.12,
    hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:side,shotCue:0,dribble:0,dribblePhase:0};
  const s={players:[p],owner:0,team,courtLen:28,courtWid:15,rimInset:1.5,
    phase:P.Carry,ballX:p.x,ballY:-.23,ballZ:1,live:0,freeze:0,human:team};
  const release=action===A.HookShot?28:action===A.StepBack?77:37;
  const frames=[];
  let prior;
  for(let i=-2;i<=Math.ceil(p.actionSpan*hz);i++){
    const tick=i*60/hz,age=Math.max(0,i/hz),shot=tick>=release;
    p.actionId=i<0?(action===A.Fadeaway?A.PostBackDown:A.Dribble):action;
    if(i>=0&&style!==undefined)p.scoreStyle=style;
    p.actionAge=age;p.actionPhase=Math.min(1,age/p.actionSpan);
    p.actionFlags=shot?F.ReleasePassed:0;
    p.hold=action===A.Fadeaway&&i>=0?.35:0;
    s.phase=shot?P.Shot:P.Carry;s.live=(i+2)/hz;
    if(action===A.ScoopLayup&&i>=0){
      p.lay=shot?0:Math.min(.18,.18*tick/18);
      p.z=shot?.62*Math.max(0,1-((tick-release)/22)**2):
        .62*Math.sin(Math.max(0,tick-18)/(release-18)*Math.PI/2);
    }
    if(interrupt&&tick===20){
      s.stop={kind:'rip',victim:0,age:0,hit:.1};p.stun=1;
    }
    if(interrupt&&tick>20){
      delete s.stop;delete p.scoreStyle;p.stun=0;p.actionSerial=2;
      p.actionId=A.Idle;p.actionFlags=0;p.lay=p.z=0;s.phase=P.Carry;
      if(tick===22)driver.reset();
    }
    if(onRelease&&action===A.ScoopLayup)p.pose='OB_Reverse';
    if(onRelease&&tick===release)onRelease(s,p,driver);
    const f=driver.sample(s,p);
    if(onRelease){
      const wrist=f.pose[armJoint(side)+2].rotation;
      if(tick===release)return prior.angleTo(wrist);
      prior=wrist.clone();
      continue;
    }
    const snapshot=()=>f.pose.flatMap(j=>[...j.at.toArray(),...j.rotation.toArray()]).concat(f.ball.toArray());
    const values=snapshot();
    assert.ok(values.every(Number.isFinite),'finite pose and ball at '+tick);
    if(style===1&&!interrupt&&i>=0){
      const wrist=f.pose[armJoint(side)+2].rotation;
      if(prior)assert.ok(prior.angleTo(wrist)<=16/hz+1e-5,'hook wrist at '+tick);
      prior=wrist.clone();
    }
    if(style===5&&!interrupt){
      const wrist=f.pose[armJoint(side)+2].rotation;
      if(tick===release)assert.ok(prior.angleTo(wrist)<.02,'first free retreat wrist');
      prior=wrist.clone();
    }
    if(tick===release||tick===15){
      s.paused=true;s.freeze=1;
      assert.equal(driver.sample(s,p),f);
      assert.deepEqual(snapshot(),values);
      s.paused=false;s.freeze=0;
    }
    frames.push(values);
  }
  return frames;
}

for(const hz of [60,120])for(const side of [-1,1]){
  test('scoring driver handoffs '+side+' at '+hz+' Hz',()=>{
    for(const [action,style] of [[A.HookShot,1],[A.ScoopLayup,2],[A.Fadeaway,3],
        [A.Fadeaway,4],[A.StepBack,5],[A.EuroStep,0]]){
      const ordinary=sampleRun(action,undefined,side,hz);
      assert.deepEqual(sampleRun(action,0,side,hz),ordinary);
      if(style)assert.notDeepEqual(sampleRun(action,style,side,hz),ordinary);
      sampleRun(action,style,side,hz,true);
    }
  });
}

for(const hz of [60,120])for(const side of [-1,1]){
  test('release history follows ordinary scoops and yields on changed retreats '+side+' at '+hz,()=>{
    const arc=(action,style,change)=>sampleRun(action,style,side,hz,false,change);
    const stun=(_,p)=>{p.stun=1;};
    const serial=(_,p)=>{p.actionSerial++;};
    const reset=(_,p,driver)=>driver.reset();
    const blocked=s=>{s.blocked=true;};
    const unchanged=()=>{};
    for(const style of [undefined,0]){
      const normal=arc(A.ScoopLayup,style,unchanged);
      assert.ok(normal<.02);
      for(const change of [stun,blocked,serial])
        assert.ok(Math.abs(arc(A.ScoopLayup,style,change)-normal)<1e-6);
      assert.ok(arc(A.ScoopLayup,style,reset)>.02);
    }
    assert.ok(arc(A.StepBack,5,unchanged)<.02);
    for(const change of [stun,blocked,serial,reset,(_,p)=>{delete p.scoreStyle;},
        (_,p)=>{p.scoreStyle=0;},(_,p)=>{p.scoreStyle=3;}]){
      assert.ok(arc(A.StepBack,5,change)>.02,'stale retreat wrist survived '+change);
    }
  });
}
