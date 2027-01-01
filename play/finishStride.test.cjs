const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createFinishStride} from './finishStride';
    export {createFinishReaction} from './finishReaction';
    export {createPerformance} from './performance';
    export {createMomentActing} from './momentActing';
    export {createMomentClock} from './momentClock';
    export {createRimRattle} from './rimRattle';
    export {createSoloClearance} from './soloClearance';
    export {refitLimb} from './pushOff';
    export {finishFrame} from '../../broadcast/tape';
    export {gameAthlete} from './size';
    export {legJoint,v} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {rest} from '../toon/rig';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createFinishStride,createFinishReaction,createPerformance,createMomentActing,createMomentClock,createRimRattle,
  createSoloClearance,refitLimb,finishFrame,gameAthlete,legJoint,v,soleHeight,rest,CourtCamera,WasmSimClient,A,P}=mod.exports;
const copy=pose=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
const bones=[0,1,2,3,5,6,8,9,10,12,13,15,16,17];
const gap=(a,b)=>Math.max(...a.map((j,n)=>Math.max(j.at.distanceTo(b[n].at),...j.rotation.toArray().map((x,k)=>Math.abs(x-b[n].rotation.toArray()[k])))));
const pitch=q=>-Math.asin(Math.max(-1,Math.min(1,v(0,0,1).applyQuaternion(q).y)));
const clearance=(f,u,h)=>{
  const shoe=f.pose[legJoint(h)+2];
  return (shoe.at.y+f.origin.y-soleHeight(pitch(shoe.rotation)))*u;
};
const lengths=(a,b,at)=>{
  for(const j of bones)assert.ok(Math.abs(a[j].at.distanceTo(a[j+1].at)-b[j].at.distanceTo(b[j+1].at))<1e-5,at+' bone '+j);
};

// Six standing players. `lift` hangs one shoe behind its own hip, `jump`
// takes the whole body off the floor.
function stage(options={}){
  const ids=['malik','mina_takahashi','val_kovacs','dani_reyes','camille_laurent','luana_ferraz'];
  const spots=[[7,0],[5,3],[2,-3],[7.4,-1.6],[4,1],[-4,0]];
  const bodies=ids.map(gameAthlete),pass=createFinishStride();
  const players=ids.map((id,index)=>({id,index,team:index<3?0:1,x:spots[index][0],y:spots[index][1],z:0,vx:0,vy:0,
    faceX:0,faceY:1,air:0,stun:0,down:0,points:0,dunks:0,actionId:A.Run,actionPartner:-1,actionFlags:0,
    ...options.players?.[index]}));
  const before={phase:P.Shot,score:[4,5],time:0,live:20,ot:0,owner:0,team:0,made:true,perfect:true,blocked:false,rimHit:false,
    paused:false,playDuration:.9,playElapsed:.9,courtLen:24,courtWid:14,rimInset:1.5,players,...options.before};
  const final={...before,phase:P.Final,score:[6,5],live:before.live+1/60,...options.final};
  const lift=options.lift??{1:.4,4:.25};
  const show=(s,actors)=>{
    actors??=bodies.map((b,k)=>{
      const pose=rest(b),src=rest(b);
      for(const j of pose)j.at.y-=5;
      for(const h of [-1,1]){
        const leg=legJoint(h),shoe=pose[leg+2];
        shoe.at.copy(src[leg+2].at);
        if(h===1&&lift[k]){
          shoe.at.y+=lift[k]/b.unit;shoe.at.z-=8;
          shoe.rotation.setFromAxisAngle(v(1,0,0),.9);
        }
        refitLimb(src,pose,leg,0);
      }
      return {b,frame:{pose,origin:v(players[k].x/b.unit,(options.jump?.[k]??0)/b.unit,players[k].y/b.unit),
        contact:!!options.contact?.[k],guided:false,expression:{}}};
    });
    const raw=actors.map(a=>a.frame),saved=raw.map(f=>copy(f.pose)),state=JSON.stringify(s);
    pass.apply(s,actors);
    assert.equal(JSON.stringify(s),state,'edited the match');
    raw.forEach((f,k)=>assert.equal(gap(f.pose,saved[k]),0,'edited the incoming pose'));
    return {actors,raw,moved:actors.map((a,k)=>gap(a.frame.pose,raw[k].pose)>1e-9)};
  };
  const hold=(tick,actors,extra)=>show({...final,finishAge:tick/60,...extra},actors);
  return {before,final,show,hold,pass,bodies};
}
function moved(t,from=0){
  let any=false;
  for(let k=from;k<=120;k++)any||=t.hold(k).moved.some(Boolean);
  return any;
}

test('hanging shoes land early and only those players move',()=>{
  const t=stage();
  t.show(t.before);
  assert.ok(!t.show(t.final).moved.some(Boolean),'moved before the hold supplied an age');
  assert.ok(!t.hold(0).moved.some(Boolean),'the first held frame changed');
  const down={};
  for(let k=1;k<=190;k++){
    const r=t.hold(k);
    for(const i of [0,2,3,5])assert.ok(!r.moved[i],'moved a planted player '+i);
    for(const i of [1,4]){
      const f=r.actors[i].frame,raw=r.raw[i],u=t.bodies[i].unit,at=i+' at '+k;
      lengths(raw.pose,f.pose,at);
      assert.ok(f.origin.equals(raw.origin));
      assert.equal(f.pose[legJoint(-1)+2].at.distanceTo(raw.pose[legJoint(-1)+2].at),0,'support '+at);
      assert.deepEqual(f.pose[legJoint(-1)+2].rotation.toArray(),raw.pose[legJoint(-1)+2].rotation.toArray(),'support '+at);
      const c=clearance(f,u,1);
      assert.ok(c>-1e-6,'through the floor '+at);
      if(c<.002)down[i]??=k;
      else assert.ok(!down[i],'lifted again '+at);
    }
  }
  assert.ok(down[1]>=12&&down[1]<=34&&down[4]>=10&&down[4]<=down[1],JSON.stringify(down));
});

test('only a shot for the lead or the tie at the horn finishes a stride',()=>{
  const none=(name,options,play=t=>{t.show(t.before);t.show(t.final);})=>{
    const t=stage(options);
    play(t);
    assert.ok(!moved(t),name);
  };
  none('made flag without a score',{final:{score:[4,5]}});
  none('extended lead',{before:{score:[6,5]},final:{score:[8,5]}});
  none('basket that leaves them behind',{before:{score:[2,5]},final:{score:[4,5]}});
  none('time remaining',{final:{time:.4}});
  none('dunk',{before:{phase:P.Dunk}});
  none('loose ball',{before:{phase:P.Loose}});
  none('skipped time',{final:{live:21}});
  none('wrong period',{final:{ot:1}});
  none('joined after the horn',{},t=>t.show(t.final));
  none('caught up late',{},t=>{t.show(t.before);t.hold(60);});
  none('reset at the horn',{},t=>{t.show(t.before);t.pass.reset();t.show(t.final);});
  const tie=stage({before:{score:[3,5]},final:{score:[5,5],live:20}});
  tie.show(tie.before);
  assert.ok(moved(tie),'a tying basket');
});

test('jumps, falls and both planted shoes are left alone',()=>{
  const t=stage({lift:{1:.4,2:.4,3:.4},jump:{1:.3,4:.3},players:{2:{down:1},3:{actionId:A.AnkleBroken}}});
  t.show(t.before);
  assert.ok(!moved(t));
  // The same jumper finishes the step once the driver has landed them.
  const options={jump:{1:.3},lift:{1:.4}},land=stage(options);
  land.show(land.before);
  let first=0;
  for(let k=0;k<=80;k++){
    options.jump[1]=Math.max(0,.3-k*.015);
    if(land.hold(k).moved[1]&&!first)first=k;
  }
  assert.ok(first>20&&first<26,'started '+first);
});

test('a leaning or ball-holding player keeps both hands and the torso',()=>{
  const t=stage({contact:{4:true},players:{1:{actionId:A.BoxPinned,actionPartner:5,x:5,y:3},5:{x:5.5,y:3}}});
  t.show(t.before);
  for(let k=0;k<=150;k++){
    const r=t.hold(k);
    for(const i of [1,4])for(const j of r.raw[i].pose.keys()){
      if(j>=legJoint(1)&&j<=legJoint(1)+2)continue; // the stepping leg
      assert.ok(r.actors[i].frame.pose[j].at.distanceTo(r.raw[i].pose[j].at)<1e-9,i+' joint '+j+' at '+k);
    }
    if(k===150)for(const i of [1,4])assert.ok(clearance(r.actors[i].frame,t.bodies[i].unit,1)<.002);
  }
});

test('redraws, pauses and rewinds are safe',()=>{
  const run=()=>{
    const t=stage();
    t.show(t.before);
    let r;
    for(let k=0;k<=18;k++)r=t.hold(k);
    return {t,r,poses:r.actors.map(a=>copy(a.frame.pose))};
  };
  const {t,r,poses}=run(),same=(actors,name)=>actors.forEach((a,k)=>assert.ok(gap(a.frame.pose,poses[k])<1e-6,name+' '+k));
  same(t.hold(18).actors,'fresh redraw');
  // Pause and the first sample after it return the frames already finished.
  for(const extra of [{paused:true},{paused:true},{}])same(t.hold(18,r.actors,extra).actors,'pause');
  const later=t.hold(19).actors,straight=run().t.hold(19).actors;
  later.forEach((a,k)=>assert.ok(gap(a.frame.pose,straight[k].frame.pose)<1e-6,'resumed '+k));
  // A slow frame completes the step instead of dropping the shoe back.
  const slow=run().t.hold(60);
  assert.ok(clearance(slow.actors[1].frame,t.bodies[1].unit,1)<.002);
  assert.ok(!t.hold(5).moved.some(Boolean),'rewound');
  assert.ok(!moved(t,6),'restarted after a rewind');
});

// Recorded AI games: a winner with two hanging runners, and a tie with one.
for(const [name,seed,ticks,tie,least] of [['winner',56,1234,false,2],['tie into overtime',64,1200,true,1]])
  test('real '+name+' ends on two shoes under the finish reaction',async()=>{
    const sim=new WasmSimClient();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert.ok(sim.mod._sim_init());
    const cam=new CourtCamera(),ball=v();
    cam.setCameraMode('broadcast');cam.resize(960,540);
    const clock=createMomentClock(false),acting=createMomentActing(),rattle=createRimRattle(),clear=createSoloClearance();
    const stride=createFinishStride(),reaction=createFinishReaction();
    let cast,last,before=sim.startMatch(seed,true,20,3,false,[50,10,7,11,24,8]);
    const begun=new Set();
    let hanging=0;
    const sample=(s,k)=>{
      cast??=createPerformance(s,()=>({}));
      cast.sample(cam,s,s.live,ball);rattle.sample(cam,s,ball);
      const m=clock.sample(cam,s,cast.actors,ball);
      clear.apply(s,cast.actors,m);acting.apply(s,cast.actors,m);
      const raw=cast.actors.map(a=>({pose:copy(a.frame.pose),origin:a.frame.origin.clone()}));
      stride.apply(s,cast.actors);
      const mid=cast.actors.map(a=>copy(a.frame.pose));
      reaction.apply(s,cast.actors,ball);
      const now=cast.actors.map((a,i)=>{
        const u=a.b.unit,f=a.frame,at=name+' '+i+' at '+k,air=[-1,1].map(h=>clearance(raw[i],u,h));
        const side=air[0]>air[1]?-1:1,free=legJoint(side)+2,support=legJoint(-side)+2;
        if(gap(raw[i].pose,mid[i])>1e-9){assert.ok(k>0,'early '+at);begun.add(i);}
        assert.ok(f.origin.equals(raw[i].origin),at);
        lengths(raw[i].pose,f.pose,at);
        if(!begun.has(i))return;
        assert.ok(f.pose[support].at.distanceTo(raw[i].pose[support].at)<1e-9,'support '+at);
        for(const h of [-1,1])assert.ok(clearance(f,u,h)>-1e-6,'sole '+at);
        const shoe=f.pose[free].at.clone().add(f.origin).multiplyScalar(u);
        if(last?.[i])assert.ok(shoe.distanceTo(last[i])*60<3.2,'shoe speed '+at);
        if(k===170){
          assert.ok(clearance(f,u,side)<.002,'still hanging '+at);
          assert.ok(shoe.distanceTo(f.pose[support].at.clone().add(f.origin).multiplyScalar(u))>.18,'crossed shoes '+at);
          if(air[side===-1?0:1]>.2)hanging++;
        }
        return shoe;
      });
      last=now;
    };
    let next;
    for(let i=0;i<=ticks;i++){
      next=sim.stepRaw({moveX:0,moveY:0,held:0,pressed:0,released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
        chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
      if(i===ticks)break;
      if(i>ticks-90)sample(next,-1);
      before=next;
    }
    const final=tie?{...before,score:next.score,time:0,phase:P.Final}:next;
    assert.ok(final.phase===P.Final&&final.score.join()!==before.score.join(),'the recorded ending moved');
    for(let k=0;k<=170;k++)sample(finishFrame(final,k*1000/60,'made'),k);
    assert.ok(hanging>=least,'the recorded strides moved '+hanging);
  });
