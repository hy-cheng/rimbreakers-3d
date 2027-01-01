'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createFinishLanding} from './finishLanding';
    export {createFinishReaction} from './finishReaction';
    export {createPerformance} from './performance';
    export {createRimRattle} from './rimRattle';
    export {finishFrame} from '../../broadcast/tape';
    export {soleHeight} from '../toon/shoes';
    export {Joint as J,armJoint,legJoint,v} from '../toon/mesh';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createFinishLanding,createFinishReaction,createPerformance,createRimRattle,finishFrame,soleHeight,J,armJoint,legJoint,v,
  CourtCamera,WasmSimClient,A,P,F}=mod.exports;

const player=(index,extra)=>({index,id:'p'+index,team:index<3?0:1,x:0,y:0,z:0,vx:0,vy:0,air:0,stun:0,down:0,points:0,dunks:0,
  pose:'None',actionId:A.Idle,actionSerial:4,actionAge:0,actionSpan:0,actionPhase:0,actionFlags:0,...extra});
const court=(players,extra)=>({phase:P.Loose,owner:0,live:20,time:0,score:[4,6],ot:1,courtLen:24,rimInset:1.5,
  ballX:10.45,ballY:-.02,ballZ:3.14,players:Array.from({length:6},(_,i)=>player(i,players[i])),...extra});

test('a retained tie takes the resolved dunk, and a real Final or a missed dunk is left alone',()=>{
  const dunk={z:.89,vx:6,vy:2,x:10.45,y:-.02,actionId:A.Dunk_Tomahawk,actionFlags:F.Airborne,pose:'Ultimate_Offense'};
  for(const slot of [2,4]){
    const s=court({[slot]:dunk},{phase:P.Final,owner:slot,dunkClip:'Dunk_Tomahawk',score:[6,6]}),saved=JSON.stringify(s);
    const p=createFinishLanding().sample(s).players[slot];
    assert.deepEqual([p.x,p.y,p.z,p.vx,p.vy,p.pose],[slot<3?10.5:-10.5,0,0,0,0,'Celebrate_Score']);
    assert.ok(p.actionFlags&F.ReleasePassed);
    assert.equal(p.actionSerial,4,'a new action would drop the grip');
    assert.equal(JSON.stringify(s),saved,'edited the match');
  }
  const real=court({},{phase:P.Final});
  assert.equal(createFinishLanding().sample(real),real);
  const blocked=court({2:{...dunk,z:0}},{phase:P.Final,owner:2,dunkClip:'Dunk_Tomahawk',blocked:true});
  assert.equal(createFinishLanding().sample(blocked),blocked);
});

test('a jumper caught by the horn finishes one arc on finishAge, including repeated draws',()=>{
  for(const [name,extra] of [['fall',{actionId:A.Walk,actionSpan:.9,actionAge:.02}],
    ['block',{actionId:A.Block,actionSpan:.5,actionAge:.22,air:.22}]]){
    const run=ages=>{
      const c=createFinishLanding();
      c.sample(court({1:{...extra,z:.58}},{live:20-1/60}));
      const last=court({1:{...extra,z:.6}});
      assert.equal(c.sample(last),last,'changed live play');
      return ages.map(age=>c.sample({...last,phase:P.Final,finishAge:age}));
    };
    const at=run(Array.from({length:121},(_,k)=>k/60)),z=at.map(s=>s.players[1].z);
    assert.equal(z[0],.6,name);
    assert.ok(Math.abs(z[1]-z[0]-.02)<.012,name+' lost its speed');
    const land=z.indexOf(0),top=z.indexOf(Math.max(...z));
    assert.ok(land>6&&land<45,name+' landed '+land);
    z.forEach((h,k)=>assert.ok(k<=top||h<=z[k-1],name+' rose again at '+k));
    assert.equal(at[land].players[1].actionId,A.Idle);
    assert.equal(at[land].players[1].air,0);
    assert.ok(at[120].live-20>1.99,'a stopped clock would freeze the landing');
    assert.equal(at[60].players[0].actionSerial,4,'touched a standing player');
    const redraw=run(at.slice(0,31).flatMap((_,k)=>k===6||k===30?[k/60,k/60]:[k/60]));
    assert.ok(Math.abs(redraw[7].players[1].z-z[6])<1e-9);
    assert.equal(redraw.at(-1).players[1].z,z[30]);
  }
});

test('a fall is not started for a player who is down, and a rewind repeats itself',()=>{
  const c=createFinishLanding(),s=court({3:{z:.4,down:1},1:{z:.4}});
  c.sample(s);
  const at=age=>c.sample({...s,phase:P.Final,finishAge:age}).players;
  assert.equal(at(.5)[3].z,.4);
  const early=at(.1)[1].z;
  at(1);
  assert.equal(at(.1)[1].z,early);
});

async function ending(seed){
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert.ok(sim.mod._sim_init());
  const states=[sim.startMatch(seed,true,20,3,false,[50,10,7,11,24,8])];
  for(let i=0;i<12000;i++){
    const before=states.at(-1),next=sim.stepRaw({moveX:0,moveY:0,held:0,pressed:0,released:0,rsX:0,rsY:0,
      fwdX:0,fwdY:-1,rightX:1,rightY:0,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    const tie=next.ot>before.ot&&next.score.join()!==before.score.join();
    if(next.phase!==P.Final&&!tie){states.push(next);if(states.length>150)states.shift();continue;}
    // The same credit the products copy on to the pose from before the reset.
    const final=!tie?next:{...before,score:next.score,time:0,phase:P.Final,players:before.players.map((p,k)=>
      ({...p,points:next.players[k].points,dunks:next.players[k].dunks}))};
    return {before,final,tie,states,made:next.score.join()!==before.score.join()};
  }
  assert.fail('no ending');
}

// Draw the last ticks and the hold. Heights are in metres.
function film({states,final,tie,made}){
  const cam=new CourtCamera(),ball=v(),rattle=createRimRattle(),reaction=createFinishReaction(),rows=[];
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast;
  const draw=(s,tick)=>{
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);rattle.sample(cam,s,ball);
    const raw=cast.actors.map(a=>a.frame);
    const row={tick,ball:ball.y,players:cast.actors.map(({b,frame:f})=>{
      const soles=[-1,1].map(h=>{
        const shoe=f.pose[legJoint(h)+2],nose=v(0,0,1).applyQuaternion(shoe.rotation).y;
        return (shoe.at.y+f.origin.y-soleHeight(-Math.asin(Math.max(-1,Math.min(1,nose)))))*b.unit;
      });
      const y=j=>(f.pose[j].at.y+f.origin.y)*b.unit;
      return {soles,low:Math.min(...soles),hip:y(J.Hip),hand:Math.max(y(armJoint(-1)+2),y(armJoint(1)+2)),
        head:f.pose[J.Head].rotation.clone(),neck:f.pose[J.Head].at.distanceTo(f.pose[J.Neck].at)};
    })};
    reaction.apply(s,cast.actors,ball);
    cast.actors.forEach((a,i)=>{row.players[i].reacting=a.frame!==raw[i];});
    rows.push(row);
  };
  states.forEach((s,i)=>draw(s,i-states.length));
  if(!tie)draw(final,-.5);
  for(let k=0;k<=170;k++)draw(finishFrame(final,k*1000/60,made?'made':undefined),k);
  return rows;
}

const wired=readFileSync(join(__dirname,'performance.ts'),'utf8');
test('performance runs both steps',()=>{
  assert.match(wired,/finishLanding\.sample\(finishClock\.sample\(state\)\)/);
  assert.match(wired,/finishLanding\.settle\(s,actors\)/);
});

// Re-recorded on the 57-tick Quick clock. Seed 454 now goes to overtime on a miss.
for(const [seed,tie,score] of [[1894,true,'2,2'],[100,true,'6,6'],[491,false,'2,0'],[1648,false,'2,0']])
  test('real dunk '+seed+(tie?' into overtime':' for the win')+' lands before anyone celebrates',async()=>{
    const end=await ending(seed),slot=end.before.owner;
    assert.equal(end.tie,tie);assert.equal(end.final.score.join(),score);
    assert.equal(end.before.phase,P.Dunk);
    const rows=film(end),hold=rows.filter(r=>r.tick>=0),me=hold.map(r=>r.players[slot]);
    // Still on the iron, then down once.
    assert.ok(me[4].hand>2.75,'let go of the rim early '+me[4].hand);
    const land=me.findIndex(p=>p.low<.01);
    assert.ok(land>=18&&land<=30,'landed '+land);
    me.forEach((p,k)=>{
      if(k&&k<=land)assert.ok(p.hip<=me[k-1].hip+.005,'floated up at '+k);
      if(k>=land)assert.ok(p.low<.02,'left the floor at '+k+' '+p.low);
      assert.ok(p.low>-.01,'through the floor at '+k);
    });
    assert.ok(me.slice(60).every(p=>Math.max(...p.soles)<.04&&p.hip>1),'did not stand up');
    const first=me.findIndex(p=>p.reacting);
    assert.ok(first>land&&first<land+15,'reaction '+first+' landing '+land);
    assert.ok(hold[first].ball<2.9,'ball still at the ring');
    // The chin used to flip 28 degrees in one tick as the ball went past.
    for(let k=1;k<=land;k++){
      const speed=me[k].head.angleTo(me[k-1].head)*60;
      assert.ok(speed<6.6,'head '+speed+' at '+k);
      assert.ok(Math.abs(me[k].neck-me[0].neck)<1e-3,'neck stretched at '+k);
    }
  });

// Seed 193 now goes to overtime. This horn still catches slot 1 airborne.
for(const [seed,slots] of [[73,[1]],[290,[2,5]],[80,[2,5]],[92,[1,5]]])
  test('real horn '+seed+' brings its jumpers down',async()=>{
    const end=await ending(seed),hold=film(end).filter(r=>r.tick>=0);
    assert.equal(end.tie,false);
    for(const i of slots){
      assert.ok(end.final.players[i].z>.2,'the recorded ending moved');
      const me=hold.map(r=>r.players[i]),land=me.findIndex(p=>p.low<.02);
      assert.ok(land>0&&land<45,i+' landed '+land);
      assert.ok(me.slice(land+3).every(p=>p.low<.03&&p.low>-.01),i+' left the floor again');
      assert.ok(Math.max(...me.at(-1).soles)<.05&&me.at(-1).hip>.85,i+' did not settle');
    }
    // A stopped match has nothing else moving off the floor.
    hold.at(-1).players.forEach((p,i)=>assert.ok(p.low<.05,'player '+i+' still up'));
  });

// A last-second three at the left hoop can resume behind the other baseline.
// Compare to a cold opening camera, so an eased pan cannot pass this test.
for(const mode of ['sideline','2k']){
  test(mode+' cuts to the new formation on the first OT frame',()=>{
    const camera=()=>{
      const cam=new CourtCamera();
      cam.setLiveBroadcast(true);cam.setCameraMode(mode);cam.resize(1280,720);
      return cam;
    };
    const before={team:0,owner:0,time:0,live:300,ot:0,score:[15,15],phase:P.Final,
      players:Array.from({length:6},(_,i)=>player(i,{x:-9+i*.4})),
      ballX:-10.8,ballY:.55,ballZ:.15,courtLen:24,courtWid:14};
    const after={...before,ot:1,live:300+1/60,phase:P.Inbound,time:60,team:1,owner:4,
      players:[-3,1,-1,6.5,12.6,6.5].map((x,i)=>player(i,{x,y:i===4?1.4:0})),
      ballX:12.43,ballY:1.42,ballZ:1.39};
    const cut=camera(),opening=camera();
    cut.update(before,1/60);
    cut.update(after,1/60);
    opening.update(after,1/60);
    const ball=cam=>cam.project(after.ballX,after.ballY,after.ballZ);
    const p=ball(cut),goal=ball(opening);
    assert.ok(Math.hypot(goal.x-p.x,goal.y-p.y)<.01,'old possession still affects framing');
    assert.ok(p.x>0&&p.x<1280&&p.y>0&&p.y<720,'inbound must be on camera');
  });
}
