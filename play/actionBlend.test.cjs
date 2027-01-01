// Measure the displayed, post-IK rig in the actual six-player match.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createBallSmear} from './ballSmear';
    export {checkLaunch} from './checks/launch';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
    export {Joint as J,v} from '../toon/mesh';
    export {gameBallRadius as radius} from './height';
    export {Scene} from 'three';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,createBallSmear,checkLaunch,CourtCamera,WasmSimClient,A,P,J,v,radius,Scene}=mod.exports;

async function replay(trio,slot,end,control,view='2k'){
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert(sim.mod._sim_init());
  sim.startMatch(1,false,300,3,false,[...trio,11,21,24]);
  sim.setFirstStep(true);
  const cam=new CourtCamera(),ball=v(),r=[];
  cam.setCameraMode(view);
  cam.resize(1920,1080);
  const exposure=createBallSmear(new Scene(),{matches:false});
  let last=0,cast;
  for(let tick=1;tick<=end;tick++){
    const input=control(tick),held=input.held??0;
    const s=sim.stepRaw({
      rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,moveX:0,moveY:0,...input,
      held,pressed:held&~last,released:last&~held,chord:0,
      analog:true,keyboard:false,teamSize:3,dt:1/60
    });
    last=held;
    cam.update(s,1/60);
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const p=s.players[slot],{frame,b:{unit}}=cast.actors[slot],{pose,origin}=frame;
    const at=j=>pose[j].at.clone().add(origin).multiplyScalar(unit);
    const chest=v(0,0,1).applyQuaternion(pose[J.Chest].rotation);
    const before=r[tick-1],tip=cam.project(ball.x,ball.z,ball.y);
    const tail=before?cam.project(before.ball.x+p.x-before.x,before.ball.z+p.y-before.y,before.ball.y):tip;
    const diameter=84*radius*tip.scale;
    exposure.sample(cam,s,ball,cast.actors[s.owner]?.frame,cast.actors[s.owner]?.b.unit??1);
    r[tick]={
      tick,live:s.live,active:!(s.paused||s.freeze||s.stop||p.down||p.stun),action:p.actionId,lift:p.z,
      joints:pose.slice(0,19).map((_,j)=>at(j).toArray()),
      feet:[J.RFoot,J.LFoot].map(j=>pose[j].rotation.toArray()),
      front:ball.clone().sub(at(J.Chest)).dot(chest),
      grip:Math.min(...pose.slice(19).map((_,j)=>at(j+19).distanceTo(ball)))-radius,
      ball:ball.clone(),owner:s.owner,phase:s.phase,x:p.x,y:p.y,split:!!frame.throughLegs,
      u:tip.x,w:tip.y,diameter,step:Math.hypot(tip.x-tail.x,tip.y-tail.y)/diameter,
      blur:1-exposure.prepare(cam,1)
    };
  }
  exposure.dispose();
  return r;
}

function checkStroke(r,first,last){
  for(let t=first;t<=last;t++){
    const a=r[t-1],b=r[t],c=r[t+1];
    // Measure the change in projected velocity in ball diameters per tick.
    // The impact is supposed to reverse direction at the floor.
    if(Math.min(a.ball.y,b.ball.y,c.ball.y)<radius+.06)continue;
    const bend=Math.hypot(a.u-2*b.u+c.u,a.w-2*b.w+c.w)/b.diameter;
    assert.ok(bend<.60,`T${t} path kink of ${bend} diameters`);
  }
}
test('walking and pressure splits expose the free stroke in both game cameras',async()=>{
  for(const camera of ['2k','sideline']){
    const walk=await replay([30,8,7],0,146,t=>t<=76?{}:t<=96?{moveX:.78}:
      {moveX:.78*.4,moveY:-.78*.91},camera);
    const exchange=walk.slice(117,138);
    assert.ok(exchange.every(q=>q.split));
    assert.ok(exchange.filter(q=>q.blur>.05).length>=7,'short stroke must read through the legs');
    checkStroke(walk,117,137);
    const fast=await replay([20,10,7],0,222,t=>t<=95?{}:t<=195?{moveX:1,held:16}:
      {moveX:.26,moveY:.85,held:16},camera);
    const split=fast.slice(196,214);
    assert.ok(split.every(q=>q.split&&q.owner===0));
    assert.deepEqual(split.filter(q=>q.ball.y<radius+.003).map(q=>q.tick),[204]);
    assert.ok(split.some(q=>q.blur>.50),'uncovered part of the bounce');
    assert.ok(Math.max(...split.map(q=>q.step))<.90,'ball must not jump a diameter');
    checkStroke(fast,197,212);
  }
});

test('stick cuts and Turbo crossovers keep a smooth free arc on either side of the bounce',async()=>{
  for(const [id,side,stick,turbo] of [[50,-1,true,true],[30,1,true,false],[8,-1,false,true],[10,1,false,true]]){
    const rows=await replay([id,id===10?8:10,7],0,225,t=>({
      moveX:t<=120?0:.9,moveY:t<166?0:.5*side,rsY:stick&&t>=166&&t<170?side:0,
      fwdX:1,fwdY:0,rightX:0,rightY:1,
      held:(!stick&&t===166?8:0)|((turbo?t>=125:t>178)?16:0)
    }));
    checkStroke(rows,166,224);
    assert.ok(rows.slice(166,212).some(q=>q.blur>.05));
  }
});

test('catch to return pass stays in front through the turn and meets the release hand',async()=>{
  for(const [trio,tap,press] of [[[10,7,8],127,142],[[10,7,50],127,143],[[10,8,7],127,161],[[10,8,7],134,169]]){
    const release=press+5;
    const r=await replay(trio,2,release+4,t=>({moveX:t>81?1:0,held:t===tap||t===press?2:0}));
    for(const q of r.slice(press-1,release+1)){
      assert.equal(q.owner,2);
      assert.equal(q.phase,q.tick===release?P.Pass:P.Carry);
      assert.ok(q.front>.15,`T${q.tick} behind the chest`);
      assert.ok(Math.abs(q.grip)<.025,`T${q.tick} grip gap ${q.grip}`);
      assert.equal(q.blur,0);
    }
    for(let t=press-4;t<press+2;t++){
      const delta=r[t-2].ball.clone().add(r[t].ball).addScaledVector(r[t-1].ball,-2);
      assert.ok(delta.length()<.20,`T${t} abrupt catch ${delta.length()}`);
    }
  }
});

test('pull-ups drive through the floor with a moving hold and the original release tick',async()=>{
  for(const [id,hold] of [[8,10],[8,33],[50,33],[50,45],[10,33],[10,60]]){
    const start=id===10?183:171,release=start+Math.min(53,Math.max(29,hold));
    const r=await replay([id,id===10?8:10,7],0,release+4,t=>({
      moveX:t>81&&t<start?1:0,held:t>=start&&t<start+hold?1:0
    }));
    assert.equal(r[start].action,A.ShotGather);
    assert.equal(r[release-1].action,A.ShotGather);
    assert.equal(r[release].action,A.Jumper);
    const {flags,jumps}=checkLaunch(r.slice(start-3));
    assert.deepEqual(flags,[]);
    assert.equal(jumps.length,1);
    const j=jumps[0];
    assert.equal(j.support,start+18);
    assert.ok(j.share>=.70&&j.peak>=.245&&j.knee<32&&j.extension<.05);
    if(id===8&&hold===33){
      // Recreate the old discontinuity by skipping the last loaded poses.
      // Check the angle across both bones, and never bridge a pause or seek.
      const load=r[start+15],straight={...r[j.clear],tick:load.tick+1,live:load.live+1/60};
      const snapped=checkLaunch([load,straight]).flags;
      assert.ok(snapped.some(f=>f.rule==='knee-snap'&&f.severity==='error'));
      assert.deepEqual(checkLaunch([load,{...straight,active:false}]).flags,[]);
      assert.deepEqual(checkLaunch([load,r[j.clear]]).flags,[]);
      const apex=r[start+29];
      const frozen=Array.from({length:4},(_,i)=>({...apex,tick:apex.tick+i,live:apex.live+i/60}));
      assert.ok(checkLaunch(frozen).flags.some(f=>f.rule==='frozen-flight'&&f.severity==='error'));
    }
  }
});
