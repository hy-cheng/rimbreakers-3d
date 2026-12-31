const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createFinishReaction} from './finishReaction';
    export {createPerformance} from './performance';
    export {createMomentActing} from './momentActing';
    export {createMomentClock} from './momentClock';
    export {createRimRattle} from './rimRattle';
    export {createSoloClearance} from './soloClearance';
    export {basketDelayTicks} from './basketTiming';
    export {finishFrame} from '../../broadcast/tape';
    export {gameAthlete,gameBallRadius} from './size';
    export {Joint as J,armJoint,legJoint,v} from '../toon/mesh';
    export {rest} from '../toon/rig';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createFinishReaction,createPerformance,createMomentActing,createMomentClock,createRimRattle,createSoloClearance,
  basketDelayTicks,finishFrame,gameAthlete,gameBallRadius,rest,CourtCamera,WasmSimClient,A,P,J,armJoint,legJoint,v}=mod.exports;
const copy=pose=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
const bones=[0,1,2,3,5,6,8,9,10,12,13,15,16,17];
const gap=(a,b)=>Math.max(...a.map((j,n)=>Math.max(j.at.distanceTo(b[n].at),j.rotation.angleTo(b[n].rotation))));

// Six standing players. Slot 0 shoots for home, three metres from the rim.
function stage(options={}){
  const ids=['malik','mina_takahashi','val_kovacs','dani_reyes','camille_laurent','luana_ferraz'];
  const spots=[[7,0],[5,3],[2,-3],[7.4,-1.6],[4,1],[-4,0]];
  const bodies=ids.map(gameAthlete),pass=createFinishReaction();
  const players=ids.map((id,index)=>({id,index,team:index<3?0:1,x:spots[index][0],y:spots[index][1],z:0,vx:0,vy:0,
    faceX:1,faceY:0,air:0,stun:0,down:0,points:0,dunks:0,actionId:A.Idle,actionPartner:-1,actionFlags:0,
    ...options.players?.[index]}));
  const before={phase:P.Shot,score:[4,5],time:0,live:20,ot:0,owner:0,team:0,made:true,perfect:true,blocked:false,rimHit:false,
    paused:false,playDuration:.9,playElapsed:.9,courtLen:24,courtWid:14,rimInset:1.5,players,...options.before};
  const final={...before,phase:P.Final,score:[6,5],live:before.live+1/60,
    players:players.map(p=>p.index?p:{...p,points:2}),...options.final};
  const show=(s,height=1.5,actors)=>{
    actors??=bodies.map((b,k)=>{
      const turn=new (rest(b)[0].rotation.constructor)().setFromAxisAngle(v(0,1,0),Math.PI/2),pose=rest(b);
      for(const j of pose){j.at.applyQuaternion(turn);j.rotation.copy(turn);}
      return {b,frame:{pose,origin:v(players[k].x/b.unit,(options.lift?.[k]??0)/b.unit,players[k].y/b.unit),
        contact:false,guided:false,expression:{}}};
    });
    const raw=actors.map(a=>a.frame),saved=raw.map(f=>copy(f.pose)),ball=v(10.5,height,0),state=JSON.stringify(s);
    pass.apply(s,actors,ball);
    assert.ok(ball.equals(v(10.5,height,0)),'moved the ball');
    assert.equal(JSON.stringify(s),state,'edited the match');
    raw.forEach((f,k)=>assert.equal(gap(f.pose,saved[k]),0,'edited the driver pose'));
    return {actors,raw,moved:actors.map((a,k)=>a.frame!==raw[k])};
  };
  const hold=(tick,height,actors,extra)=>show({...final,finishAge:tick/60,...extra},height,actors);
  return {before,final,show,hold,pass};
}
// The most any player moved over a full hold.
function moved(t,from=0){
  let any=false;
  for(let k=from;k<=200;k++)any||=t.hold(k).moved.some(Boolean);
  return any;
}

test('a buzzer winner waits for the basket, then the scorer, then the others',()=>{
  const t=stage(),first=Array(6).fill(Infinity),delay=basketDelayTicks(t.before);
  assert.ok(delay>0);
  t.show(t.before);
  assert.ok(!t.show(t.final).moved.some(Boolean),'reacted before the hold supplied an age');
  let top=-Infinity,late;
  for(let k=0;k<=190;k++){
    const r=t.hold(k);
    r.moved.forEach((m,i)=>{if(m)first[i]=Math.min(first[i],k);});
    top=Math.max(top,...[-1,1].map(h=>r.actors[0].frame.pose[armJoint(h)+2].at.y-r.raw[0].pose[J.Head].at.y));
    late=r;
  }
  assert.ok(first[0]>delay&&first[0]<=delay+2,'scorer '+first[0]);
  assert.ok(first[1]>=first[0]+10&&first[2]>=first[1]+8,'teammates '+first);
  assert.ok(first.slice(3).every(k=>k>first[0]),'opponents '+first);
  assert.ok(top>5,'no raised arm '+top);
  const up=f=>v(0,0,1).applyQuaternion(f.pose[J.Head].rotation).y;
  assert.ok(up(late.actors[3].frame)<-.25&&up(late.actors[0].frame)>-.12,'mood is not readable');
  for(const h of [-1,1])
    assert.ok(late.actors[4].frame.pose[armJoint(h)].at.y<late.raw[4].pose[armJoint(h)].at.y-1,'no sag');
});

test('a ball still at the ring keeps the whole court quiet',()=>{
  const t=stage();
  t.show(t.before);t.show(t.final);
  for(let k=0;k<30;k++)assert.ok(!t.hold(k,3.05-gameBallRadius+.01).moved.some(Boolean),'early at '+k);
  assert.ok(!t.hold(30,2.8).moved.some(Boolean));
  assert.ok(t.hold(31,2.7).moved[0]);
  const stuck=stage();
  stuck.show(stuck.before);
  for(let k=0;k<=80;k++)stuck.hold(k,3.2);
  assert.ok(!moved(stuck,81),'cheered a ball that never came through');
});

test('only a credited lead change or tie at the horn earns a reaction',()=>{
  const none=(name,options,play=t=>{t.show(t.before);t.show(t.final);})=>{
    const t=stage(options);
    play(t);
    assert.ok(!moved(t),name);
  };
  none('made flag without a score',{final:{score:[4,5]}});
  none('extended lead',{before:{score:[6,5]},final:{score:[8,5]}});
  none('basket that leaves them behind',{before:{score:[2,5]},final:{score:[4,5]}});
  none('time remaining',{final:{time:.4}});
  none('score from a rebound',{before:{phase:P.Loose}});
  none('score from the dribble',{before:{phase:P.Carry}});
  none('both scores change',{final:{score:[6,7]}});
  none('impossible jump in the score',{before:{score:[0,5]},final:{score:[6,5]}});
  none('skipped time',{final:{live:21}});
  none('wrong period',{final:{ot:1}});
  none('joined after the horn',{},t=>t.show(t.final));
  none('caught up late',{},t=>{t.show(t.before);t.hold(60);});
  none('reset at the horn',{},t=>{t.show(t.before);t.pass.reset();t.show(t.final);});
  const tie=stage({before:{score:[3,5]},final:{score:[5,5],live:20,players:stage().before.players}});
  tie.show(tie.before);
  assert.ok(moved(tie),'the overtime hold keeps its old box score');
});

test('a tie is smaller than a winner',()=>{
  const reach=(options)=>{
    const t=stage(options);
    t.show(t.before);
    let far=0,sag=0;
    for(let k=0;k<=190;k++){
      const r=t.hold(k),hand=j=>r.actors[0].frame.pose[j].at.y-r.raw[0].pose[J.Chest].at.y;
      far=Math.max(far,hand(armJoint(1)+2),hand(armJoint(-1)+2));
      sag=Math.max(sag,r.raw[3].pose[J.Head].at.y-r.actors[3].frame.pose[J.Head].at.y);
    }
    return {far,sag};
  };
  const win=reach(),tie=reach({before:{score:[3,5]},final:{score:[5,5]}});
  assert.ok(tie.far<win.far-15&&tie.sag<win.sag,JSON.stringify({win,tie}));
});

test('airborne, downed and leaning players keep what they were doing',()=>{
  const t=stage({lift:{4:.4},players:{4:{z:.4},3:{down:1},
    5:{actionId:A.BoxOut,actionPartner:1,x:5.5,y:3},1:{actionId:A.BoxPinned,actionPartner:5}}});
  t.show(t.before);
  for(let k=0;k<=190;k++){
    const r=t.hold(k);
    assert.ok(!r.moved[3]&&!r.moved[4]);
    if(!r.moved[5])continue;
    const j=armJoint(1),bend=f=>f.pose[j+2].at.distanceTo(f.pose[j].at);
    assert.ok(Math.abs(bend(r.actors[5].frame)-bend(r.raw[5]))<1e-6,'let go of the box-out');
  }
});

test('a scorer finishes the landing first',()=>{
  const options={lift:{0:.5}},t=stage(options);
  t.show(t.before);
  for(let k=0;k<40;k++)assert.ok(!t.hold(k).moved[0]);
  options.lift[0]=0;
  let first=0;
  for(let k=40;k<80;k++)if(t.hold(k).moved[0]){first=k;break;}
  assert.ok(first>=46&&first<50,'started '+first);
});

test('redraw and pause give one pose and a rewind gives none',()=>{
  const run=()=>{
    const t=stage();
    t.show(t.before);
    let r;
    for(let k=0;k<=70;k++)r=t.hold(k);
    return {t,r,poses:r.actors.map(a=>copy(a.frame.pose))};
  };
  const {t,r,poses}=run(),same=(actors,name)=>actors.forEach((a,k)=>assert.ok(gap(a.frame.pose,poses[k])<1e-6,name+' '+k));
  same(t.hold(70).actors,'fresh redraw');
  // The held frames themselves come back, with or without the pause flag.
  const state=(extra)=>({...t.final,finishAge:70/60,...extra}),ball=v(10.5,1.5,0);
  for(const extra of [{},{paused:true},{paused:true},{}]){t.pass.apply(state(extra),r.actors,ball);same(r.actors,'repeat');}
  assert.ok(!t.hold(40).moved.some(Boolean),'rewound');
  assert.ok(!moved(t,41),'restarted after a rewind');
  const skip=run().t;
  assert.ok(!skip.hold(110).moved.some(Boolean),'jumped');
});

// Recorded AI games: a rattled winner, a tie into overtime, and a dunk.
for(const [name,seed,ticks,tie] of [['three for the win',56,1234],['tie into overtime',64,1200,true],['dunk for the win',1648,1243]])
  test('real '+name+' holds supports, bones and head speed',async()=>{
    const sim=new WasmSimClient();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert.ok(sim.mod._sim_init());
    const cam=new CourtCamera(),ball=v();
    cam.setCameraMode('broadcast');cam.resize(960,540);
    const clock=createMomentClock(false),acting=createMomentActing(),rattle=createRimRattle(),clear=createSoloClearance();
    const pass=createFinishReaction();
    let cast,last,started=false,before=sim.startMatch(seed,true,20,3,false,[50,10,7,11,24,8]);
    const sample=(s,time)=>{
      cast??=createPerformance(s,()=>({}));
      cast.sample(cam,s,time,ball);rattle.sample(cam,s,ball);
      const m=clock.sample(cam,s,cast.actors,ball);
      clear.apply(s,cast.actors,m);acting.apply(s,cast.actors,m);
      const raw=cast.actors.map(a=>copy(a.frame.pose)),leather=ball.clone();
      const roots=cast.actors.map(a=>a.frame.origin.clone());
      pass.apply(s,cast.actors,ball);
      assert.ok(ball.equals(leather));
      const now=cast.actors.map((a,i)=>{
        const pose=copy(a.frame.pose),changed=gap(pose,raw[i])>1e-6,at=name+' '+i+' at '+s.finishAge;
        assert.ok(a.frame.origin.equals(roots[i]),at);
        if(changed){
          assert.ok(s.phase===P.Final&&s.finishAge*60+1e-4>=basketDelayTicks(before),'premature '+at);
          assert.ok(started||ball.y+gameBallRadius<3.05,'ball at the ring '+at);
          started=true;
        }
        for(const j of bones)assert.ok(Math.abs(raw[i][j].at.distanceTo(raw[i][j+1].at)-pose[j].at.distanceTo(pose[j+1].at))<1e-5,at+' bone '+j);
        for(const h of [-1,1]){
          const k=legJoint(h)+2;
          assert.ok(raw[i][k].at.distanceTo(pose[k].at)<1e-9&&raw[i][k].rotation.angleTo(pose[k].rotation)<1e-6,'shoe '+at);
        }
        if(last){
          const own=last[i].raw[J.Head].rotation.angleTo(raw[i][J.Head].rotation)*60;
          const shown=last[i].pose[J.Head].rotation.angleTo(pose[J.Head].rotation)*60;
          assert.ok(shown<=own+6.45,'head '+shown+' '+at);
        }
        return {raw:raw[i],pose};
      });
      last=now;
    };
    let next;
    for(let i=0;i<=ticks;i++){
      next=sim.stepRaw({moveX:0,moveY:0,held:0,pressed:0,released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
        chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
      if(i===ticks)break;
      if(i>ticks-90)sample(next,next.live);
      before=next;
    }
    const final=tie?{...before,score:next.score,time:0,phase:P.Final}:next;
    assert.ok(final.phase===P.Final&&final.score.join()!==before.score.join(),'the recorded ending moved');
    if(!tie)sample(final,final.live);
    for(let k=0;k<=190;k++)sample(finishFrame(final,k*1000/60,'made'),final.live);
    assert.ok(started,'nobody reacted');
  });
