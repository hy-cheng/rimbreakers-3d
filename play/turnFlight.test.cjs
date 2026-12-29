const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createTurnFlight} from './turnFlight';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {Vector3} from 'three';`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',code.outputFiles[0].text)(mod);
const {createTurnFlight,A,P,F,S,Vector3}=mod.exports;

// Test the socket translation in isolation. No rig or camera.
function shot(team,actionId,scoreStyle,hz=60){
  const dt=1/hz,sign=team?-1:1;
  const p={team,actionId,scoreStyle,actionSerial:7,actionFlags:0};
  const s={owner:0,players:[p,{...p}],possessionId:2,phase:P.Carry,ballZ:3.2,
    playDuration:.92,courtLen:24,rimInset:1.5};
  const held=new Vector3(6*sign,3.7,-1.8),last=held.clone();
  const flight=createTurnFlight();
  flight.apply(s,held,last,dt,true,-1);
  s.phase=P.Shot;p.actionFlags=F.ReleasePassed;
  function free(i,step=dt,grip=i===1?0:-1,shift){
    s.playElapsed=i*dt;
    const raw=new Vector3(sign*(6.3+4.5*i*dt),3.3+6.8*i*dt,-1.5+1.6*i*dt);
    if(shift)raw.add(shift);
    const ball=raw.clone();
    const handled=flight.apply(s,ball,last,step,false,grip);
    last.copy(ball);
    return {raw,ball,handled};
  }
  return {s,p,free,held,flight};
}

for(const [id,style] of [[A.Fadeaway,S.PostTurn],[A.StepBack,S.BetweenRetreat]]){
  for(const team of [0,1])test('release and rejoin '+style+' team '+team,()=>{
    const tracks=[];
    for(const hz of [60,120]){
      const {free,held}=shot(team,id,style,hz),track=[];
      let prior=held;
      for(let i=1;i<=hz/3;i++){
        const {raw,ball}=free(i);
        if(i===1){
          const aim=new Vector3(team?-10.5:10.5,0,0).sub(held).setY(0);
          const v=ball.clone().sub(held).setY(0);
          assert(v.dot(aim)>0&&v.cross(aim).length()<1e-10);
        }
        assert(ball.y>prior.y);
        assert((ball.x-prior.x)*(team?-1:1)>0);
        if(i/hz>.25)assert.deepEqual(ball,raw);
        prior=ball;
        if(i%(hz/60)===0)track.push(ball);
      }
      tracks.push(track);
    }
    tracks[0].forEach((v,i)=>assert(v.distanceTo(tracks[1][i])<.02));
  });
}

function rawOnly({raw,ball}){assert.deepEqual(ball,raw);}
test('other styles and untagged releases fall through',()=>{
  for(const style of [undefined,S.Ordinary,S.OneLegFade,S.RunningHook,S.SpinLayup,S.BetweenRetreat])
    assert.equal(shot(0,A.Fadeaway,style).free(1).handled,false);
  rawOnly(shot(0,A.StepBack,S.PostTurn).free(1));
});
test('no stale correction across interruptions, handoffs or seeks',()=>{
  for(const interrupt of [
    x=>x.flight.reset(), x=>x.s.owner=1, x=>x.s.possessionId++, x=>x.p.actionSerial++,
    x=>x.p.stun=1, x=>x.p.down=true, x=>x.s.blocked=true, x=>x.s.rimHit=true,
    x=>x.s.stop=true, x=>x.s.freeze=1, x=>x.s.paused=true, x=>x.s.phase=P.Pass,
    x=>x.p.actionFlags=0, x=>x.p.scoreStyle=0
  ])for(const i of [1,2]){
    const x=shot(0,A.StepBack,S.BetweenRetreat);
    if(i===2)x.free(1);
    interrupt(x);
    rawOnly(x.free(i));
    rawOnly(x.free(i+1));
  }
  for(const dt of [-.01,.05,Infinity])rawOnly(shot(0,A.Fadeaway,S.PostTurn).free(1,dt));
  rawOnly(shot(0,A.Fadeaway,S.PostTurn).free(1,1/60,1));
  const x=shot(0,A.Fadeaway,S.PostTurn);
  x.free(1);rawOnly(x.free(3));rawOnly(x.free(4));
});
test('a live path change passes through without steering back to either wrist',()=>{
  const a=shot(0,A.Fadeaway,S.PostTurn),b=shot(0,A.Fadeaway,S.PostTurn);
  a.free(1);b.free(1);
  const shift=new Vector3(-.035,.022,.04);
  const correction=a.free(2).ball;
  const moved=b.free(2,1/60,-1,shift).ball;
  assert(moved.distanceTo(correction.add(shift))<1e-12);
  // An observed missed release or a new sequence must not restart in flight.
  const c=shot(1,A.StepBack,S.BetweenRetreat);
  rawOnly(c.free(3,1/60,0));
  rawOnly(c.free(4));
  const d=shot(0,A.StepBack,S.BetweenRetreat);
  d.free(1);d.s.owner=1;rawOnly(d.free(2));
  d.s.owner=0;rawOnly(d.free(3));
});

test('unknown possession or shot clocks discard the grip until a new carry',()=>{
  const dt=1/60;
  for(const field of ['possessionId','playElapsed','playDuration']){
    for(const value of [undefined,NaN,Infinity,-Infinity]){
      for(const stage of field==='possessionId'?['carry','release','flight']:['release','flight']){
        const {s,p,held,flight,free}=shot(0,A.Fadeaway,S.PostTurn);
        const raw=new Vector3(6.4,3.4,-1.5);
        const apply=(contact,grip)=>{
          const ball=raw.clone();
          const handled=flight.apply(s,ball,held,dt,contact,grip);
          assert.deepEqual(ball,raw);
          assert.equal(handled,!contact&&grip>=0);
        };
        if(stage==='flight')assert.equal(free(1).handled,true);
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

// Launch-only probes. No prediction is supplied by the presence of a defender.
function movingArc(style,team,hz,range,hand,rise,offset,defender=true){
  const dt=1/hz,sign=team?-1:1,flight=createTurnFlight();
  const p={team,index:0,actionId:A.Fadeaway,scoreStyle:style,actionSerial:7,actionFlags:0};
  const guard={team:1-team,index:1,actionId:A.Block,actionPartner:0};
  const s={owner:0,players:defender?[p,guard]:[p],possessionId:1,phase:P.Carry,ballZ:3.2,
    courtLen:24,rimInset:1.5,playDuration:.92};
  const velocity=new Vector3(...hand);
  velocity.x*=sign;
  const prev=new Vector3(sign*(10.5-range),2.9,0);
  const before=prev.clone().addScaledVector(velocity,-dt);
  flight.apply(s,before,before,dt,true,-1);
  flight.apply(s,prev,before,dt,true,0);
  s.phase=P.Shot;p.actionFlags=F.ReleasePassed;
  const samples=[];
  for(let i=1;i*dt<.34;i++){
    const t=s.playElapsed=i*dt;
    const raw=new Vector3(sign*(10.5-(range-offset[0])*(1-t/s.playDuration)),
      2.9+offset[1]+rise*t-(rise-(.15-offset[1])/s.playDuration)*t*t/s.playDuration,offset[2]*(1-t/s.playDuration));
    const ball=raw.clone();
    flight.apply(s,ball,prev,dt,false,i===1?0:-1);
    const next=ball.clone().sub(prev).multiplyScalar(hz);
    assert.ok(next.x*sign>0&&next.y>0&&next.length()<18);
    if(t>=.30)assert.deepEqual(ball,raw);
    samples.push({ball,change:next.distanceTo(velocity),speed:next.length()});
    velocity.copy(next);prev.copy(ball);
  }
  return samples;
}

for(const style of [S.OneLegFade,S.PostTurn]){
  test('steep and shallow exits deliver the largest impulse at separation '+style,()=>{
    for(const team of [0,1])for(const hz of [60,120,144]){
      for(const args of [
        [3.4,[1.5,2,1],7.8,[.15,.38,.15]],
        [4.6,[1,1.8,-1.5],8,[.18,.5,-.3]],
        [6.7,[2.3,2.2,0],7,[.34,.4,.1]],
        [10,[2.8,2.4,-.1],4.4,[.25,.02,.15]]
      ]){
        const track=movingArc(style,team,hz,...args);
        assert.deepEqual(track,movingArc(style,team,hz,...args,false));
        assert.ok(track.slice(1).every(r=>r.change<track[0].change));
      }
    }
  });
  test('descending hand yields an upward launch below the full arc speed '+style,()=>{
    for(const team of [0,1])for(const hz of [60,120,144]){
      const track=movingArc(style,team,hz,10,[-1,-3,-1],7,[.3,.45,0]);
      assert.ok(track[0].speed<10/.92);
      assert.ok(track.slice(1).every(r=>r.change<track[0].change));
    }
  });
}

test('descending post near the launch height gains more speed at separation than in flight',()=>{
  // The hand is dropping almost vertically. The shot already has a
  // horizontal socket offset, but little or no height registration.
  for(const hz of [60,120,144])for(const team of [0,1])for(const sign of [-1,1]){
    const range=4.8;
    const path=movingArc(S.PostTurn,team,hz,range,[0,-2.6,0],7.6,[.26,0,sign*.25]);
    const first=path[0],held=new Vector3((team?-1:1)*(10.5-range),2.9,0);
    const launch=first.ball.clone().sub(held).multiplyScalar(hz);
    // With a near-vertical grip there is no sideways throw to inherit.
    // The launch speed already covers the horizontal range budget.
    assert.ok(first.speed>=range/.92);
    assert.ok(launch.y>0&&Math.abs(launch.z)<Math.abs(launch.x));
    const peak=Math.max(...path.map(p=>p.speed));
    assert.ok(peak-first.speed<first.speed-2.6);
    assert.ok(path.slice(1).every(p=>p.change<first.change));
  }
});
