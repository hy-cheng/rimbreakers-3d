const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createFadeRise} from './fadeRise';
  export {createTurnFlight} from './turnFlight';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {planMotion} from '../2d/anticipation';
  export {Vector3} from 'three';`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',code.outputFiles[0].text)(mod);
const {createFadeRise,createTurnFlight,A,P,F,S,planMotion,Vector3}=mod.exports;
const shooter=scoreStyle=>({actionId:A.Fadeaway,scoreStyle,actionSerial:7,actionFlags:0,team:0});

test('only the two moving fades replace the ordinary boost',()=>{
  const rise=createFadeRise();
  for(const style of [undefined,S.Ordinary,S.RunningHook,S.SpinLayup,S.BetweenRetreat])
    assert.equal(rise(shooter(style),.6,false,false),undefined);
  for(const actionId of [A.Jumper,A.ShotGather,A.EuroStep,A.Dunk_Tomahawk,A.StepBack])
    assert.equal(rise({...shooter(S.OneLegFade),actionId},.6,false,false),undefined);
  for(const actionFlags of [F.Signature,F.Ultimate])
    assert.equal(rise({...shooter(S.OneLegFade),actionFlags},.6,false,false),undefined);
});

for(const style of [S.PostTurn,S.OneLegFade]){
  test('toe extension, crest, interrupted landing and fresh takeoff '+style,()=>{
    const rise=createFadeRise(),p=shooter(style);
    const height=z=>z+(rise(p,z,false,false)??0);
    assert.equal(height(0),0);
    const path=[0,.016,.064,.144,.256,.38,.496,.604].map(height);
    const steps=path.slice(1).map((y,i)=>y-path[i]);
    assert.ok(steps.every((v,i)=>v>0&&(!i||v<=steps[i-1]+1e-6)));
    const top=height(1.28);
    assert.ok(top>.75&&top<.83);
    p.actionFlags=F.ReleasePassed;
    assert.equal(height(1.28),top);
    const falling=height(.64);
    assert.equal(falling,top/2);
    assert.equal(.64+rise(p,.64,true,false),falling);
    p.actionId=A.Idle;
    assert.equal(height(.32),falling/2);
    p.actionId=A.Down;
    assert.equal(height(.16),falling/4);
    assert.equal(height(0),0);
    assert.equal(rise(p,.16,false,false),undefined);
    Object.assign(p,shooter(style));
    height(.6);
    p.actionSerial++;
    assert.equal(height(.016),path[1]);
    assert.equal(rise(p,.3,false,true),undefined);
    assert.equal(rise({...p,actionId:A.Idle},.3,false,false),undefined);
  });

  function launch(hz,team,swat,velocity){
    const flight=createTurnFlight(),dt=1/hz,sign=team?-1:1;
    const p={...shooter(style),team,index:0};
    const guard={team:1-team,index:1,actionId:A.Block,actionPartner:0,actionSerial:2};
    const s={players:[p,guard],phase:P.Carry,owner:0,possessionId:1,live:0,ballZ:3.27,
      playDuration:.92,courtLen:24,rimInset:1.5};
    const prev=new Vector3(4*sign,2.86,-.3);
    if(velocity){
      const before=prev.clone().addScaledVector(velocity,-dt);
      flight.apply(s,before,before,dt,true,-1);
      flight.apply(s,prev,before,dt,true,0);
    }else flight.apply(s,prev,prev,dt,true,-1);
    p.actionFlags=F.ReleasePassed;
    s.phase=P.Shot;
    if(swat)planMotion(s,[{state:{...s,freeze:1,live:swat,players:[p,
      {...guard,actionSerial:3,actionFlags:F.ContactActive}]}}]);
    function step(i){
      const t=s.playElapsed=i*dt;
      const raw=new Vector3(sign*(4.28+7*t),s.ballZ+7*t-5*t*t,-.12+.1*t);
      const ball=raw.clone();
      flight.apply(s,ball,prev,dt,false,i===1?0:-1);
      prev.copy(ball);
      return {raw,ball};
    }
    return {s,p,step,flight};
  }
  for(const team of [0,1])test('low socket and live rejoin '+style+' end '+team,()=>{
    const tracks=[60,120].map(hz=>{
      const {step}=launch(hz,team),track=[];
      let y=2.86;
      for(let i=1;i<=hz/3;i++){
        const {raw,ball}=step(i);
        assert.ok(ball.y>y);
        if(i===1)assert.ok(ball.y<3.05);
        if(i/hz>=.23)assert.deepEqual(ball,raw);
        if(i%(hz/60)===0)track.push(ball);
        y=ball.y;
      }
      return track;
    });
    tracks[0].forEach((v,i)=>assert.ok(v.distanceTo(tracks[1][i])<.02));
    const block=launch(60,team,.10);
    for(let i=1;i<=7;i++){
      const {ball,raw}=block.step(i);
      if(i===7)assert.deepEqual(ball,raw);
    }
  });
  for(const team of [0,1])test('moving grip tangent '+style+' end '+team,()=>{
    const sign=team?-1:1,v=new Vector3(2.6*sign,2.3,.1);
    const paths=[60,120,144].map(hz=>{
      const track=[],moving=launch(hz,team,undefined,v);
      const cold=launch(hz,team),block=launch(hz,team,.10,v);
      let prior=new Vector3(4*sign,2.86,-.3);
      for(let i=1;i<=hz/3;i++){
        const {ball,raw}=moving.step(i),stock=cold.step(i).ball;
        const speed=ball.clone().sub(prior).multiplyScalar(hz);
        assert.ok(speed.y>0&&sign*speed.x>0);
        if(i===1){
          assert.ok(speed.y>v.y&&speed.x*sign>2.6);
          assert.ok(speed.distanceTo(v)<stock.sub(prior).multiplyScalar(hz).distanceTo(v));
        }
        if(i/hz>=.30)assert.deepEqual(ball,raw);
        const swat=block.step(i);
        if(i/hz>.11)assert.deepEqual(swat.ball,raw);
        if(i%(hz/12)===0)track.push(ball);
        prior=ball;
      }
      return track;
    });
    for(const track of paths.slice(1))
      track.forEach((p,i)=>assert.ok(p.distanceTo(paths[0][i])<.01));
    for(const interrupt of [x=>x.flight.reset(),x=>x.s.paused=true,x=>x.s.blocked=true,
      x=>x.s.stop=true,x=>x.p.actionSerial++,x=>x.s.owner=1,x=>x.s.rimHit=true]){
      const x=launch(120,team,undefined,v);
      x.step(1);interrupt(x);
      const {ball,raw}=x.step(2);
      assert.deepEqual(ball,raw);
    }
  });
  test('turn flight yields to authority and cannot resume '+style,()=>{
    for(const stop of [x=>x.s.blocked=true,x=>x.s.freeze=1,x=>x.s.paused=true,
      x=>x.s.stop=true,x=>x.s.rimHit=true,x=>x.p.actionSerial++,x=>x.p.down=true,
      x=>x.p.scoreStyle=0,x=>x.s.owner=1,x=>x.p.actionId=A.Idle]){
      const x=launch(60,0);
      x.step(1);stop(x);
      for(const i of [2,3]){
        const {ball,raw}=x.step(i);
        assert.deepEqual(ball,raw);
      }
    }
  });
}

for(const style of [S.OneLegFade,S.PostTurn])test('socket registration is not launch speed '+style,()=>{
  const intervals=[.0001,.001,.004,.00694,1/144,.00833,1/120,1/60,.01667];
  for(const dt of intervals)for(const axis of ['x','y','z'])for(const sign of [-1,1])
    for(const heldJump of [false,true])for(const height of [2.9,3.2]){
      const p=shooter(style),flight=createTurnFlight();
      const s={owner:0,players:[p],possessionId:1,phase:P.Carry,ballZ:3.2,
        courtLen:24,rimInset:1.5,playDuration:.92};
      const prev=new Vector3(4,height,0),heldDt=heldJump?dt:1/60;
      const before=prev.clone().addScaledVector(new Vector3(2.4,2.4,0),-heldDt);
      if(heldJump)before[axis]+=sign*.1;
      flight.apply(s,before,before,heldDt,true,-1);
      flight.apply(s,prev,before,heldDt,true,0);
      p.actionFlags=F.ReleasePassed;s.phase=P.Shot;
      let t=0;
      for(let i=0;t<.33;i++){
        const step=i?[1/144,1/120,1/60][i%3]:dt;
        s.playElapsed=t+=step;
        const raw=new Vector3(4.25+7*t,3.2+7*t-5*t*t,-.1);
        raw[axis]+=sign*.1;
        const ball=raw.clone();
        flight.apply(s,ball,prev,step,false,i?-1:0);
        const speed=ball.distanceTo(prev)/step;
        assert.ok(ball.y>prev.y&&speed<18,'unstable launch '+[dt,axis,sign,heldJump,i,speed]);
        if(t>=.30)assert.deepEqual(ball,raw);
        prev.copy(ball);
      }
    }
});

test('partial release, fast clock, live deflection and stale first sample',()=>{
  for(const style of [S.OneLegFade,S.PostTurn])for(const dt of [1/60,1/120,1/144]){
    const first=(age,change=0)=>{
      const flight=createTurnFlight(),p=shooter(style);
      const s={players:[p],owner:0,possessionId:2,phase:P.Carry,ballZ:3,
        playDuration:.42,courtLen:24,rimInset:1.5};
      const held=new Vector3(8,2.85,0),prev=new Vector3(8-2*dt,2.85-2*dt,0);
      flight.apply(s,prev,prev,dt,true,-1);
      flight.apply(s,held,prev,dt,true,0);
      p.actionFlags=F.ReleasePassed;s.phase=P.Shot;s.playElapsed=age;
      const raw=new Vector3(8.1+5*age,3.1+5*age,0);
      const out=raw.clone();
      flight.apply(s,out,held,dt,false,0);
      if(age>dt){assert.deepEqual(out,raw);return;}
      assert.ok(out.distanceTo(held)<=age*10+1e-10&&out.y>=held.y);
      s.playElapsed+=dt;
      const next=raw.clone().add(new Vector3(5*dt,5*dt,change));
      flight.apply(s,next,out,dt,false,-1);
      assert.ok(next.distanceTo(out)<dt*18+Math.abs(change));
      return next;
    };
    for(const age of [0,.0001,dt/2,dt]){
      const normal=first(age),deflected=first(age,.04);
      assert.ok(deflected.sub(normal).distanceTo(new Vector3(0,0,.04))<1e-10);
    }
    first(.1);
  }
});

test('a released one-leg rise stays on the measured arc through turnover and running',()=>{
  const p={...shooter(S.OneLegFade),z:1.28,actionFlags:F.ReleasePassed};
  const rise=createFadeRise(),offset=rise(p,p.z,true,false);
  assert.ok(offset<0);
  for(const actionId of [A.Walk,A.Jog,A.Run,A.Sprint]){
    Object.assign(p,{actionId,actionFlags:0,scoreStyle:0,actionSerial:p.actionSerial+1});
    for(let i=0;i<6;i++)assert.equal(rise(p,p.z,false,false),offset*(p.z/1.28));
    p.z/=2;
  }
  assert.equal(rise({...p,z:0},0,false,false),undefined);
  assert.equal(rise(p,p.z,false,false),undefined);
  for(const change of [{z:0},{actionFlags:0},{scoreStyle:S.PostTurn},{z:NaN}]){
    const gather={...shooter(S.OneLegFade),z:.75,actionFlags:F.ReleasePassed,...change};
    rise(gather,.75,true,false);
    assert.equal(rise(p,p.z,false,false),undefined);
  }
  rise({...shooter(S.OneLegFade),z:.75,actionFlags:F.ReleasePassed},.75,true,false);
  assert.equal(rise(p,p.z,true,false),undefined);
});
