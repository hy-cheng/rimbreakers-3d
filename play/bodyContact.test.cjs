const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createBodyContact} from './bodyContact';
    export {gameAthlete} from './size';
    export {Joint as J,digitIndex,v} from '../toon/mesh';
    export {rest} from '../toon/rig';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
    export {Line3} from 'three';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createBodyContact,createPerformance,gameAthlete,rest,CourtCamera,WasmSimClient,A,P,J,v,digitIndex,Line3}=mod.exports;
const distance=(point,start,end)=>new Line3(start,end).closestPointToPoint(point,true,v()).distanceTo(point);

// Sample the production cast from tip-off. Both cases have an approach,
// a collision and the next step, with no dependency on a future pose.
async function run(lineup,cpu,end,inspect){
  const sim=new WasmSimClient(),cam=new CourtCamera(),ball=v();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert.ok(sim.mod._sim_init());
  sim.startMatch(1,cpu,300,3,false,lineup);
  sim.setFirstStep(true);
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast;
  for(let i=1;i<=end;i++){
    const drive=!cpu&&i>120;
    const s=sim.stepRaw({moveX:drive?.995:0,moveY:drive?.10:0,held:drive?16:0,pressed:drive&&i===121?16:0,
      released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,chord:0,analog:!cpu,keyboard:false,teamSize:3,dt:1/60});
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const joint=(slot,j)=>{
      const {b,frame}=cast.actors[slot];
      return frame.pose[j].at.clone().add(frame.origin).multiplyScalar(b.unit);
    };
    inspect(i,s,joint,ball,cast,cam);
  }
}

test('a sprint into a closeout folds the dribble arm and loads the defender',async()=>{
  await run([50,10,7,11,24,8],false,180,(i,s,at,ball)=>{
    if(i<159)return;
    assert.equal(s.owner,0);
    if(i<=162){
      assert.equal(s.players[5].actionId,A.Closeout);
      const trunk=[at(5,J.Hip),at(5,J.Neck)];
      assert.ok(distance(at(0,J.RPalm),...trunk)>.18,'wrist through jersey at '+i);
      assert.ok(distance(at(0,digitIndex(-1,2)+3),...trunk)>.11,'hand through jersey at '+i);
    }
    if(i===165)assert.ok(at(5,J.Hip).y<.80,'guard did not take the weight');
    if(i===167)assert.ok(at(0,J.RPalm).distanceTo(ball)<.23,'late dribble return');
  });
});

test('a floater and a missed block pass on separate shoulders without losing the release',async()=>{
  await run([8,10,7,50,11,24],true,1008,(i,s,at,ball,cast,cam)=>{
    if(i<980||i>996)return;
    assert.equal(s.players[3].actionId,A.Floater);
    assert.equal(s.players[0].actionId,A.Block);
    assert.equal(s.blocked,false);
    const head=at(3,J.Head),elbow=at(0,J.LFore),wrist=at(0,J.LPalm);
    assert.ok(head.distanceTo(at(0,J.Head))>.36,'heads overlap at '+i);
    assert.ok(distance(head,elbow,wrist)>.21,'arm through head at '+i);
    assert.ok(distance(elbow,at(3,J.Neck),head)>.16,'elbow through neck at '+i);
    assert.ok(distance(wrist,at(3,J.Hip),at(3,J.Neck))>.18,'wrist through torso at '+i);
    assert.ok(distance(at(0,J.Hip),at(3,J.LArm),at(3,J.LFore))>.13,'free arm through guard at '+i);
    if(i<=985)assert.ok(at(3,J.RPalm).distanceTo(ball)<.23);
    if(i>=983&&i<=994)assert.ok(Math.abs(at(0,J.RPalm).distanceTo(ball)-.34)<.035);
    if(i===986){
      assert.equal(s.phase,P.Shot);
      const paused=ball.clone();
      cast.sample(cam,{...s,paused:true},s.live,ball);
      assert.ok(head.equals(at(3,J.Head))&&paused.equals(ball));
      cast.sample(cam,s,s.live,ball);
      assert.ok(head.equals(at(3,J.Head))&&paused.equals(ball));
    }
  });
});

function pair(){
  const pass=createBodyContact();
  const bodies=['mina_takahashi','malik'].map(gameAthlete);
  return function step(i,gap,opts={}){
    const actors=bodies.map((b,index)=>({b,frame:{pose:rest(b),expression:{effort:0},
      origin:v(index*gap,0,0).divideScalar(b.unit)}}));
    const original=actors.map(a=>a.frame);
    const players=bodies.map((_,index)=>({index,team:index,x:index*gap,y:0,z:0,vx:0,vy:0,faceX:index?-1:1,faceY:0,
      actionId:index?A.Contest:A.Dribble,actionPartner:-1,actionFlags:0}));
    Object.assign(players[0],opts.offense);
    Object.assign(players[1],opts.defense);
    const s={players,team:0,owner:0,phase:P.Carry,live:i/60,...opts.game};
    const state=JSON.stringify(s),ball=v(0,1,-.3);
    pass.apply(s,actors,ball);
    assert.equal(JSON.stringify(s),state);
    assert.ok(ball.equals(v(0,1,-.3)));
    for(const [slot,{frame}] of actors.entries()){
      const src=original[slot].pose,out=frame.pose;
      for(const j of [J.RFoot,J.LFoot]){
        const drift=src[j].at.distanceTo(out[j].at);
        assert.ok(drift<1e-9,'support shoe moved '+drift+' rig units');
      }
      for(const j of [0,1,2,3,5,6,8,9,12,13,15,16]){
        const span=p=>p[j].at.distanceTo(p[j+1].at);
        assert.ok(Math.abs(span(src)-span(out))<1e-5,'changed bone '+j);
      }
    }
    return actors.map((a,j)=>a.frame!==original[j]);
  };
}
test('one impulse carries across a gather and respects an authored stagger',()=>{
  const step=pair();
  step(1,.83);
  assert.deepEqual(step(2,.62),[true,true]);
  const shot={offense:{actionId:A.ShotGather},defense:{actionId:A.Stun,stun:.15}};
  assert.deepEqual(step(3,.62,shot),[true,false]);
  for(let i=4;i<26;i++)step(i,.62,shot);
  assert.deepEqual(step(26,.62),[false,false]);
  step(27,1.02);
  assert.deepEqual(step(28,.62),[true,true]);
  assert.deepEqual(step(1,.62),[false,false]);
});
test('a stationary defender, distant closeout, screen, teammate or scripted collision cannot start a bump',()=>{
  for(const options of [{game:{blocked:true}},{game:{stop:{}}},{game:{ultimate:true}},{game:{oop:true}},
    {defense:{team:0}},{defense:{actionId:A.ScreenHit}},{offense:{actionId:A.PostBackDown}}]){
    const step=pair();step(1,.83);
    assert.deepEqual(step(2,.62,options),[false,false]);
  }
  const step=pair();step(1,1.4);
  assert.deepEqual(step(2,.95),[false,false]);
  const still=pair();still(1,.62);
  assert.deepEqual(still(2,.62),[false,false]);
});
