const {test}=require('node:test');
const assert=require('node:assert/strict');
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createBetweenRise,createBetweenFlight} from './betweenRise';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {Vector3} from 'three';`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module',code.outputFiles[0].text)(mod);
const {createBetweenRise,createBetweenFlight,A,P,F,S,Vector3}=mod.exports;
const shot=()=>({team:0,actionId:A.StepBack,actionSerial:3,actionPhase:.58,
  actionSpan:2.149,actionFlags:0,scoreStyle:S.BetweenRetreat});

test('the retreat hop and ordinary shots retain the original rise',()=>{
  const rise=createBetweenRise();
  for(const patch of [{actionPhase:.23},{actionSpan:.4},{actionId:A.Crossover_L},
    {scoreStyle:S.Ordinary},{actionId:A.Fadeaway},{actionFlags:F.Signature},{actionFlags:F.Ultimate}])
    assert.equal(rise({...shot(),...patch},.25,false,false),undefined);
  for(const span of [2.149,2.216]){
    const p={...shot(),actionSpan:span};
    const top=rise(p,1.28,true,false);
    assert.ok(1.28+top.offset>.75&&1.28+top.offset<.81);
    assert.deepEqual(rise(p,1.28,false,false),top);
    p.actionId=A.Idle;
    assert.ok(rise(p,.36,false,false).offset<0);
    rise(p,0,false,false);
    assert.equal(rise(p,.15,false,false),undefined);
    rise(shot(),1,false,false);
    assert.equal(rise(p,.4,true,false),undefined);
    assert.equal(rise(shot(),1,false,true),undefined);
  }
});

for(const dt of [1/60,1/120,1/144,.000001])test('bounded release and interruption '+dt,()=>{
  const flight=createBetweenFlight(),p=shot();
  const s={owner:0,players:[p],phase:P.Carry,possessionId:5,ballZ:3.25,
    courtLen:24,rimInset:1.5,playDuration:.92};
  const last=new Vector3(.4,2.91,-3),raw=new Vector3(.73,3.37,-2.6);
  const launch=()=>{
    s.phase=P.Carry;p.actionFlags=0;
    flight.apply(s,last,last,dt,true,-1);
    s.phase=P.Shot;p.actionFlags=F.ReleasePassed;s.playElapsed=1/60;
  };
  for(const patch of [{blocked:true},{stop:true},{freeze:1},{rimHit:true},{possessionId:6}]){
    launch();
    const ball=raw.clone();
    flight.apply({...s,...patch},ball,last,dt,false,0);
    assert.deepEqual(ball,raw);
  }
  launch();
  const first=raw.clone();
  flight.apply(s,first,last,dt,false,0);
  assert.ok(first.y>last.y&&first.distanceTo(last)<18*dt);
  s.playElapsed+=dt;
  const next=raw.clone();
  flight.apply({...s,blocked:true},next,first,dt,false,-1);
  assert.deepEqual(next,raw);
  launch();
  p.actionSerial++;
  flight.apply(s,next,last,dt,false,0);
  assert.deepEqual(next,raw);
  // A new held sample can arm the same action after an interruption.
  launch();
  const resumed=raw.clone();
  flight.apply(s,resumed,last,dt,false,0);
  assert.deepEqual(resumed,first);
  s.playElapsed+=dt;
  assert.equal(flight.apply({...s,players:[{...p,scoreStyle:S.Ordinary}]},next,resumed,dt,false,-1),false);
  flight.apply(s,next,resumed,dt,false,-1);
  assert.deepEqual(next,raw);
  launch();
  flight.reset();
  flight.apply(s,next,last,dt,false,0);
  assert.deepEqual(next,raw);
});

// Full startup, six athletes, performance passes and weighted hand vertices.
// Optional private Chromium rows from the C5 adapter, never generated fixtures.
const dir=process.env.RB_BETWEEN_RISE;
for(const key of ['between260','between323','betweenKira'])for(const hz of [60,120,144])
  test(key+' loaded set through recovery '+hz,{skip:!dir},()=>{
    const read=name=>JSON.parse(require('node:zlib').gunzipSync(
      require('node:fs').readFileSync(require('node:path').join(dir,name+'.gz'))));
    const a=read('ref'+key+hz),b=read('new'+key+hz);
    const tape=read('qa/'+key+'-action-driver.json');
    const {release,landing,slot}=tape;
    assert.equal(a.length,b.length);
    const length=(x,k)=>new Vector3(...x.j[k]).distanceTo(new Vector3(...x.j[k+1]));
    let peak=0,free=false;
    for(let i=0;i<b.length;i++){
      const x=b[i],p=tape.rows[Math.floor(x.i)-tape.rows[0].i].state.players[slot];
      assert.equal(x.i,a[i].i);
      assert.equal(x.contact,a[i].contact);
      if(x.i<release-32)assert.deepEqual(x,a[i]);
      if(x.i<release-27||p.actionId!==A.StepBack)continue;
      for(const k of [5,6,8,9,12,13,15,16])
        assert.ok(Math.abs(length(x,k)-length(a[i],k))<1e-5);
      peak=Math.max(peak,...x.feet);
      if(x.i>=landing)assert.ok(Math.min(...x.feet)<.004);
      for(const pads of x.pads)if(pads)assert.ok(Math.min(...pads)>0);
      if(x.i>=release-24&&x.i<landing){
        const j=p.actionSide===1?9:16;
        const ray=k=>new Vector3(...x.j[k+1]).sub(new Vector3(...x.j[k]));
        assert.ok(ray(j).angleTo(ray(j+1))<Math.PI/2);
        if(x.i<release){
          const guide=j===9?16:9;
          assert.ok(ray(guide).angleTo(ray(guide+1))<Math.PI/2);
        }
      }
      if(x.i<release){
        assert.ok(x.contact&&Math.abs(Math.min(...x.fingers))<.012);
      }else if(!free){
        const last=b[i-1];
        assert.ok(!x.contact&&x.world[1]>last.world[1]);
        assert.ok(new Vector3(...x.world).distanceTo(new Vector3(...last.world))<18*(x.i-last.i)/60);
        free=true;
      }
    }
    assert.ok(free&&peak>.72&&peak<.84);
  });

test('Between launch requires a known continuous possession, including zero',()=>{
  for(const hz of [60,120,144]){
    const dt=1/hz;
    function sample(from,to,interrupt=false){
      const f=createBetweenFlight(),p=shot(),last=new Vector3(.4,2.91,-3);
      const s={owner:0,players:[p],phase:P.Carry,ballZ:3.25,
        courtLen:24,rimInset:1.5,playDuration:.92};
      if(from!==undefined)s.possessionId=from;
      f.apply(s,last,last,dt,true,-1);
      if(interrupt)p.actionSerial++;
      p.actionFlags=F.ReleasePassed;
      const raw=new Vector3(.73,3.37,-2.6),ball=raw.clone();
      f.apply({...s,phase:P.Shot,playElapsed:dt,possessionId:to},ball,last,dt,false,0);
      return ball.distanceTo(raw);
    }
    assert.ok(sample(0,0)>0);
    assert.equal(sample(0,0),sample(7,7));
    assert.equal(sample(0,0,true),0);
    for(const id of [undefined,NaN,Infinity,-Infinity]){
      assert.equal(sample(id,id),0);
      assert.equal(sample(id,0),0);
      assert.equal(sample(0,id),0);
    }
    assert.equal(sample(0,1),0);
  }
});
