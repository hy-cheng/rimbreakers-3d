const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createFinishFlight} from './finishFlight';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {Vector3} from 'three';`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',code.outputFiles[0].text)(mod);
const {createFinishFlight,A,P,F,S,Vector3}=mod.exports;

// Exercise just the flight boundary with explicit world-space inputs.
function release(actionId=A.EuroStep,scoreStyle=S.Ordinary,team=0,hz=60,range=.4,height=2.7){
  const dt=1/hz,dir=team?-1:1,goal=dir*10.5,radius=.149072;
  const p={team,actionId,scoreStyle,actionSerial:3,actionFlags:0};
  const s={owner:0,players:[p,{...p}],possessionId:2,phase:P.Carry,
    playDuration:.58,courtLen:24,rimInset:1.5};
  const held=new Vector3(goal-dir*range*.6,height,-range*.8);
  const last=held.clone(),velocity=new Vector3(dir,1,.5);
  const flight=createFinishFlight(radius);
  for(const grip of [-1,0])flight.apply(s,held,last,velocity,dt,true,grip);
  assert.deepEqual(last,held);
  s.phase=P.Shot;
  p.actionFlags=F.ReleasePassed;
  function sample(i,step=dt,contact=false,grip=i===1?0:-1){
    const t=s.playElapsed=i*dt,k=1-t/s.playDuration;
    const raw=new Vector3(goal-dir*k*.6,2.25+1.25*Math.sin(Math.PI*t/s.playDuration),-.2*k);
    const ball=raw.clone();
    const handled=flight.apply(s,ball,last,velocity,step,contact,grip);
    last.copy(ball);
    return {ball,raw,handled};
  }
  return {s,p,sample,held,flight};
}

for(const [id,style] of [[A.EuroStep,S.Ordinary],[A.ScoopLayup,S.SpinLayup],[A.HookShot,S.RunningHook]]){
  for(const [range,height] of [[.32,2.94],[.47,2.68],[1.35,2.55]]){
    test('matched time, both ends and rejoin '+id+' at '+height,()=>{
      let reference;
      for(const team of [0,1])for(const hz of [60,120]){
        const {sample,held}=release(id,style,team,hz,range,height);
        const track=[];
        let last=held,velocity;
        for(let i=1;i<=hz/2;i++){
          const {ball,raw,handled}=sample(i);
          if(i===1)assert(handled&&ball.y>held.y);
          if(i/hz>=.4)assert.deepEqual(ball,raw);
          const v=ball.clone().sub(last).multiplyScalar(hz);
          if(velocity)assert(v.distanceTo(velocity)*hz<100,'free acceleration');
          velocity=v;last=ball;
          if(!(i%(hz/60)))track.push([team?-ball.x:ball.x,ball.y,ball.z]);
        }
        if(reference)track.forEach((point,i)=>point.forEach((x,k)=>assert(Math.abs(x-reference[i][k])<1e-9)));
        else reference=track;
      }
    });
  }
}

test('ordinary scoops, hooks and unrelated actions keep their existing blend',()=>{
  for(const id of [A.ScoopLayup,A.HookShot,A.Jumper,A.StepBack,A.Fadeaway]){
    for(const style of [0,S.OneLegFade,S.PostTurn,S.BetweenRetreat]){
      const {ball,raw,handled}=release(id,style).sample(1);
      assert(!handled);assert.deepEqual(ball,raw);
    }
  }
});
function unchanged({ball,raw}){assert.deepEqual(ball,raw);}
test('never borrow a grip or resume after losing the shot',()=>{
  for(const interrupt of [
    x=>x.s.owner=1,x=>x.s.possessionId++,x=>x.p.actionSerial++,x=>x.p.actionId=A.Idle,
    x=>x.s.blocked=true,x=>x.s.rimHit=true,x=>x.s.stop=true,x=>x.s.freeze=1,
    x=>x.p.down=true,x=>x.p.stun=1,x=>x.s.paused=true,x=>x.s.phase=P.Loose,
    x=>x.s.phase=P.Inbound,x=>x.s.phase=P.Pass,x=>x.flight.reset()
  ])for(const i of [1,3]){
    const x=release();
    for(let n=1;n<i;n++)x.sample(n);
    interrupt(x);
    unchanged(x.sample(i));unchanged(x.sample(i+1));
  }
  const x=release();
  x.sample(1);unchanged(x.sample(2,1/60,true));unchanged(x.sample(3));
  for(const dt of [-.01,.05,Infinity])unchanged(release().sample(1,dt));
  unchanged(release().sample(1,1/60,false,1));
  const cut=release();
  cut.sample(1);unchanged(cut.sample(4));unchanged(cut.sample(5));
});

test('never bridge across style changes or a late first shot sample',()=>{
  const x=release(A.HookShot,S.RunningHook);
  x.sample(1);x.p.scoreStyle=S.Ordinary;
  unchanged(x.sample(2));x.p.scoreStyle=S.RunningHook;unchanged(x.sample(3));
  unchanged(release().sample(5,1/60,false,0));
  const y=release();
  y.sample(1);y.s.blocked=true;unchanged(y.sample(2));
  y.s.blocked=false;unchanged(y.sample(3));
});

test('unknown possession or shot clocks discard the grip until a new carry',()=>{
  const dt=1/60;
  for(const field of ['possessionId','playElapsed','playDuration']){
    for(const value of [undefined,NaN,Infinity,-Infinity]){
      for(const stage of field==='possessionId'?['carry','release','flight']:['release','flight']){
        const {s,p,held,flight,sample}=release();
        const raw=new Vector3(10,2.4,-.2);
        const apply=(contact,grip)=>{
          const ball=raw.clone();
          const handled=flight.apply(s,ball,held,new Vector3(),dt,contact,grip);
          assert.deepEqual(ball,raw);
          assert.equal(handled,!contact&&grip>=0);
        };
        if(stage==='flight')assert.equal(sample(1).handled,true);
        s.playElapsed=stage==='flight'?2*dt:dt;
        const valid=s[field];
        if(value===undefined)delete s[field];
        else s[field]=value;
        if(stage==='carry'){
          s.phase=P.Carry;
          p.actionFlags=0;
          apply(true,0);
          s.phase=P.Shot;
          p.actionFlags=F.ReleasePassed;
        }
        apply(false,stage==='flight'?-1:0);
        s[field]=valid;
        s.playElapsed=dt;
        apply(false,0);
      }
    }
  }
});

test('high Euro leaves on the measured tangent and returns to the live drop',()=>{
  for(const team of [0,1]){
    const dir=team?-1:1;
    let reference;
    for(const hz of [60,120,144]){
      const dt=1/hz,goal=dir*10.5;
      const p={team,actionId:A.EuroStep,actionFlags:0,actionSerial:1};
      const s={owner:0,players:[p],possessionId:1,phase:P.Carry,
        playDuration:.58,courtLen:24,rimInset:1.5};
      const flight=createFinishFlight(.149);
      const last=new Vector3(goal-dir,3.22,.49),incoming=new Vector3(dir*.65,3.4,-1.36);
      for(const grip of [-1,0])flight.apply(s,last,last,incoming,dt,true,grip);
      s.phase=P.Shot;p.actionFlags=F.ReleasePassed;
      let prior=incoming.clone(),descending=false;
      const track=[];
      for(let i=1;i<=hz/2;i++){
        const t=s.playElapsed=i*dt,k=1-t/s.playDuration;
        const raw=new Vector3(goal-dir*1.03*k,2.25+1.25*Math.sin(Math.PI*t/.6),.025*k);
        const ball=raw.clone();
        const handled=flight.apply(s,ball,last,prior,dt,false,i===1?0:-1);
        const velocity=ball.clone().sub(last).multiplyScalar(hz);
        if(i===1){
          assert.ok(handled);
          assert.ok(velocity.distanceTo(incoming)<.2);
        }
        assert.ok(velocity.distanceTo(prior)*hz<45);
        assert.ok(Math.hypot(ball.x-goal,ball.z)<Math.hypot(last.x-goal,last.z));
        if(descending)assert.ok(ball.y<=last.y);
        if(ball.y<last.y)descending=true;
        if(t>=.4)assert.deepEqual(ball,raw);
        if(i%(hz/12)===0)track.push(ball.toArray());
        prior=velocity;last.copy(ball);
      }
      assert.ok(descending);
      if(reference)track.forEach((v,i)=>v.forEach((x,k)=>assert.ok(Math.abs(x-reference[i][k])<1e-9)));
      else reference=track;
    }
  }
});

test('high bridge requires continuous Euro control and ends at interruption',()=>{
  for(const [id,style] of [[A.ScoopLayup,S.SpinLayup],[A.HookShot,S.RunningHook]]){
    const x=release(id,style,0,60,1,3.2);
    assert.equal(x.sample(1).handled,false);
  }
  for(const interrupt of [x=>x.s.blocked=true,x=>x.s.rimHit=true,x=>x.s.owner=1,
    x=>x.p.actionSerial++,x=>x.flight.reset()]){
    const x=release(A.EuroStep,S.Ordinary,0,60,1,3.2);
    assert.ok(x.sample(1).handled);
    interrupt(x);
    unchanged(x.sample(2));unchanged(x.sample(3));
  }
  const x=release(A.EuroStep,S.Ordinary,0,60,1,3.2);
  x.sample(1);unchanged(x.sample(4));
  const y=release(A.EuroStep,S.Ordinary,0,60,1,3.2);
  y.flight.reset();y.s.phase=P.Carry;y.p.actionFlags=0;
  y.sample(0,1/60,true,-1);
  y.s.phase=P.Shot;y.p.actionFlags=F.ReleasePassed;
  assert.equal(y.sample(1).handled,false);
});
