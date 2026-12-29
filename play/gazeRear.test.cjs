// Compare fresh stage replay outputs from the same complete driver tapes.
// RB_GAZE_REPLAYS points to private <case>.v6.gz and <case>.v8.gz pairs.
// Neither file is an input to the other renderer.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {Quaternion}=require('three');
const dir=process.env.RB_GAZE_REPLAYS;

function peak(rows,landing){
  let last,maximum=0;
  for(const row of rows){
    const head=new Quaternion().fromArray(row.q[4]);
    if(last&&row.i>=landing)maximum=Math.max(maximum,last.angleTo(head));
    last=head;
  }
  return maximum;
}

test('rear gaze crossing reduces the return peak without moving the play',{skip:!dir},()=>{
  const files=fs.readdirSync(dir).filter(name=>name.endsWith('.v6.gz'));
  assert.ok(files.length);
  const read=name=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,name))));
  for(const name of files){
    const before=read(name),after=read(name.replace(/\.v6\.gz$/,'.v8.gz'));
    assert.equal(before.build.inputs,after.build.inputs);
    assert.equal(before.rows.length,after.rows.length);
    assert.equal(before.rows[0].i,-1);
    for(const [n,a] of before.rows.entries()){
      const b=after.rows[n];
      for(const key of ['i','world','owner','phase','contact','flags','actionId','actionSide','actionAge','actionPhase','scoreStyle','pose'])
        assert.deepEqual(b[key],a[key],name+' '+a.i+' '+key);
      for(let j=0;j<a.q.length;j++){
        if(a.i>=before.landing&&(j===3||j===4))continue;
        assert.deepEqual(b.joints[j],a.joints[j]);
        assert.deepEqual(b.q[j],a.q[j]);
      }
    }
    assert.ok(peak(after.rows,after.landing)<peak(before.rows,before.landing),name);
  }
});

// For differential runs put the pre-change driver alongside driver.ts in
// a disposable checkout and set RB_GAZE_BASE to that file's absolute path.
const base=process.env.RB_GAZE_BASE;
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createDriver} from './driver';
  export {createDriver as original} from ${JSON.stringify(base||'./driver')};
  export {gameAthlete} from './size';
  export {EWebAction as A, PlayPhase as P, WebActionFlags as F} from '../../sim/types';
`},bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createDriver,original,gameAthlete,A,P,F}=mod.exports;

function trace(side,hz,exit,loose=false,seek=false){
  const driver=createDriver(gameAthlete('malik')),control=original(gameAthlete('malik'));
  const team=side>0?0:1;
  const p={id:'malik',index:0,team,x:8*side,y:0,z:0,vx:0,vy:0,faceX:side,faceY:0,
    pose:'None',actionSide:-side,actionPartner:-1,actionSerial:1,actionFlags:0,actionSpan:1.12,
    hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:side,shotCue:0,dribble:0,dribblePhase:0};
  const s={players:[p],owner:0,team,courtLen:28,courtWid:15,rimInset:1.5,possessionId:1,
    phase:P.Carry,ballX:p.x,ballY:-.23,ballZ:1,live:0,freeze:0,human:team};
  function compare(allowHead){
    const a=control.sample(s,p),b=driver.sample(s,p);
    assert.ok(a.ball.equals(b.ball)&&a.origin.equals(b.origin));
    assert.equal(a.contact,b.contact);
    assert.equal(a.guided,b.guided);
    for(let j=0;j<a.pose.length;j++){
      assert.ok(a.pose[j].at.equals(b.pose[j].at));
      if(!allowHead||j!==3&&j!==4)assert.ok(a.pose[j].rotation.equals(b.pose[j].rotation));
    }
    const q=b.pose[4].rotation.clone();
    assert.ok(driver.sample(s,p).pose[4].rotation.equals(q));
    return [q,a.pose[4].rotation.clone()];
  }
  if(exit){
    let last,prior,peak=0,stockPeak=0;
    for(let i=-3;i<=1.55*hz;i++){
      const t=i*60/hz,shot=t>=37,idle=t>=exit,age=Math.max(0,t/60),el=Math.max(0,(t-37)/60);
      p.actionId=i<0?A.Dribble:idle?A.Idle:A.ScoopLayup;
      p.actionSerial=i<0?1:idle?3:2;
      p.scoreStyle=i<0||idle?0:2;
      p.actionFlags=shot&&!idle?F.ReleasePassed:0;
      p.actionAge=idle?(t-exit)/60:age;
      p.actionPhase=Math.min(1,p.actionAge/p.actionSpan);
      p.actionSide=idle?0:-side;
      p.pose=i<0||idle?'None':'OB_Reverse';
      p.lay=shot?0:Math.min(.18,age*.6);
      p.z=shot?.62*Math.max(0,1-(el/.355)**2):.62*Math.sin(Math.max(0,t-18)*Math.PI/38);
      s.phase=shot?P.Shot:P.Carry;
      s.playElapsed=el;s.playDuration=.8;s.live=1+i/hz;s.ballZ=shot?2.4:1;
      if(shot){s.ballX=p.x-side*.35;s.ballY=(t-65)*.08;}
      if(loose&&idle){s.phase=P.Loose;s.owner=-1;}
      if(el>=s.playDuration){s.phase=P.Carry;s.owner=-1;}
      const [q,stock]=compare(t>=59&&el<s.playDuration);
      if(t>=59){
        peak=Math.max(peak,last.angleTo(q)*hz);
        stockPeak=Math.max(stockPeak,prior.angleTo(stock)*hz);
      }
      prior=stock;
      last=q;
    }
    if(base)assert.ok(peak<stockPeak/2,'rear crossing vs original '+[peak,stockPeak]);
    // Forced early interruption also drops the remaining authored spot.
    if(!loose)assert.ok(peak<7,'uninterrupted return rad/s '+peak);
    else assert.ok(peak/hz<Math.PI/30,'interrupted return exceeds six degrees');
    return;
  }
  Object.assign(p,{faceX:0,faceY:1,x:0,actionId:A.Idle,scoreStyle:0,actionSpan:1,
    fuel:100,maxFuel:100,meter:0,maxMeter:100,reach:0,lock:0,stance:0,palm:0,planted:false,
    sprinting:false,chain:0,shotGradeAge:-1});
  Object.assign(s,{teamSize:1,playerCount:2,selected:0,hasRebound:false,reboundX:0,reboundY:0,
    time:30,clock:18,actor:-1,score:[0,0]});
  s.players.push({...p,team:1-team,index:1,id:'teo',x:5,y:5});
  for(let i=0;i<=hz*.85;i++){
    const t=i/hz,q=t-.5;
    s.live=t+1;p.actionAge=t;p.actionPhase=t;s.phase=P.Loose;s.owner=-1;
    s.ballX=side*.30;s.ballY=.15+3*q;s.ballZ=.18+.62*Math.abs(Math.cos(6*q));
    if(q>=0){
      p.actionId=A.Dribble;p.actionAge=q;p.actionPhase=q;p.actionSerial=2;
      p.vy=Math.min(4,10*q);p.y+=p.vy/hz;p.sprinting=true;
      s.phase=P.Carry;s.owner=0;s.ballY=p.y+.15;
    }
    compare(q<0);
    if(seek&&i===Math.floor(.24*hz)){
      driver.reset();control.reset();
      compare(true);
      s.live-=.01;
      compare(true);
    }
  }
}

test('spin returns through early and normal Idle without a rear snap',()=>{
  for(const hz of [60,120,144])for(const side of [-1,1]){
    for(const exit of [67,70])trace(side,hz,exit);
    trace(side,hz,64,true);
  }
});
test('loose ball into accelerating dribble preserves all positions, contacts and pickup rotations',{skip:!base},()=>{
  for(const hz of [60,120,144])for(const side of [-1,1])for(const seek of [false,true])trace(side,hz,0,false,seek);
});
