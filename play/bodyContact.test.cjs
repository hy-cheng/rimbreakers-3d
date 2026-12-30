const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createShieldFinish} from './contestedFinish';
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

// Record the incoming catch as well as the release. Starting at the
// jump loses the defender's planted foot and the line of the closeout.
const crossing=require('./fixtures/airContact.cjs');

function floaterState(i){
  const [ballX,ballY,ballZ,x,y,z,vx,vy,faceX,faceY,age,flags,gx,gy,gz,dx,dy,fx,fy,guardAge,guardFlags]=crossing[i-943];
  const pass=i<953,shot=i>=986,block=i>=975,contest=i<954;
  const players=['mina_takahashi','val_kovacs','dani_reyes','malik','camille_laurent','soraia_vance']
    .map((id,index)=>({id,index,team:index<3?0:1,x:2*index-4,y:4,z:0,vx:0,vy:0,faceX:1,faceY:0,
      pose:'None',air:0,lay:0,down:0,stun:0,hand:0,lock:0,hold:0,dribble:0,dribblePhase:0,
      shotCue:0,shotGradeAge:-1,actionId:A.Idle,actionSerial:1,actionAge:0,actionPhase:0,
      actionSide:0,actionPartner:-1,actionFlags:0,actionSpan:1}));
  const span=i<963?.405:shot?53/60:.88,guardSpan=contest?28/60:block?.5:1.044;
  Object.assign(players[3],{x,y,z,faceX,faceY,vx,vy,pose:shot?'Layup_R':'Pass_Chest',
    actionAge:age,actionPhase:age/span,actionSpan:span,actionFlags:flags},i<963?{
    actionId:A.CatchBall,actionSide:-1,actionPartner:5,catchIntent:3
  }:{
    actionSerial:2,actionId:A.Floater,actionSide:1,actionPartner:shot?0:-1,
    lay:shot?0:age,shotCue:shot?0:2,shotProgress:Math.min(.87719,age/.38),shotGradeAge:shot?(i-986)/60:-1});
  Object.assign(players[0],{x:gx,y:gy,z:gz,faceX:fx,faceY:fy,vx:dx,vy:dy,air:block?guardAge:0,
    actionId:contest?A.Contest:block?A.Block:A.Closeout,actionSerial:contest?1:block?3:2,
    actionPartner:pass?5:3,actionSide:contest||block?1:0,actionAge:guardAge,
    actionSpan:guardSpan,actionPhase:guardAge/guardSpan,actionFlags:guardFlags});
  return {players,teamSize:3,live:i/60,team:1,owner:pass?5:3,passTarget:pass?3:-1,actor:3,
    phase:pass?P.Pass:shot?P.Shot:P.Carry,made:shot,blocked:false,freeze:0,human:-1,selected:-1,
    courtLen:24,courtWid:15,rimInset:1.5,ballX,ballY,ballZ};
}

function run(first,last,stateAt,inspect){
  const cam=new CourtCamera(),ball=v();
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast;
  for(let i=first;i<=last;i++){
    const s=stateAt(i);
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
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert.ok(sim.mod._sim_init());
  sim.startMatch(1,false,300,3,false,[50,10,7,11,24,8]);
  sim.setFirstStep(true);
  run(1,180,i=>{
    const drive=i>120;
    return sim.stepRaw({moveX:drive?.995:0,moveY:drive?.10:0,held:drive?16:0,pressed:i===121?16:0,
      released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
  },(i,s,at,ball)=>{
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

test('a floater and a missed block pass on separate shoulders without losing the release',()=>{
  run(943,1001,floaterState,(i,s,at,ball,cast,cam)=>{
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

function pair(reverse=false){
  const pass=createBodyContact();
  const bodies=['mina_takahashi','malik'].map(gameAthlete);
  if(reverse)bodies.reverse();
  return function step(i,gap,opts={}){

    const actors=bodies.map((b,index)=>({b,frame:{pose:rest(b),expression:{effort:0},
      origin:v(index*gap,0,0).divideScalar(b.unit)}}));
    if(opts.inspect)actors[0].frame.guided=true;
    const original=actors.map(a=>a.frame);
    const players=bodies.map((_,index)=>({index,team:index,x:index*gap,y:0,z:0,vx:0,vy:0,faceX:index?-1:1,faceY:0,
      actionId:index?A.Contest:A.Dribble,actionPartner:-1,actionFlags:0}));
    Object.assign(players[0],opts.offense);
    Object.assign(players[1],opts.defense);
    const s={players,team:0,owner:0,phase:P.Carry,live:i/60,...opts.game};
    const state=JSON.stringify(s),ball=v(0,1,-.3);
    pass.apply(s,actors,ball);
    assert.equal(JSON.stringify(s),state);
    if(opts.inspect)opts.inspect(actors,original,ball);
    else assert.ok(ball.equals(v(0,1,-.3)));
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
  for(let i=4;i<26;i++)assert.deepEqual(step(i,.62,shot),[true,false]);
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

for(const [name,roster,start,gather,dx,dy,minLean,maxLean] of [
  ['Mina',[8,10,7,11,50,24],120,246,.995,.10,17,20],
  // The straight sprint now meets Mina after takeoff. Angle into her
  // lane so this remains a grounded contact test.
  ['Malik',[50,10,7,11,24,8],80,215,Math.sqrt(.99),-.10,3,7]
]){
  test(name+' braces through the gather, releases on balance and absorbs the return',async()=>{
    const sim=new WasmSimClient();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert.ok(sim.mod._sim_init());
    sim.startMatch(1,false,300,3,false,roster);
    sim.setFirstStep(true);
    let last=0,release=0,land=0,impactHeight=0,peak=0,recovered=false;
    run(1,355,i=>{
      const held=i<=start||i>=gather+22?0:i<gather?16:1;
      const pressed=held&~last,released=last&~held;
      last=held;
      return sim.stepRaw({moveX:held?dx:0,moveY:held?dy:0,held,pressed,released,
        rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    },(i,s,at,ball)=>{
      if(i<gather)return;
      const p=s.players[0],axis=at(0,J.Head).sub(at(0,J.Hip));
      const lean=Math.atan2(Math.hypot(axis.x,axis.z),axis.y)*180/Math.PI;
      if(i===gather)assert.equal(p.actionId,A.ShotGather);
      if(i<gather+19)peak=Math.max(peak,lean);
      if(!release&&p.actionId===A.Jumper){
        release=i;
        assert.ok(lean>=minLean&&lean<=maxLean+.001,'tilt at release '+lean);
        assert.ok(at(0,J.RPalm).distanceTo(ball)<.315,'ball left early');
      }
      if(release&&!land&&p.z<=.01){
        land=i;
        impactHeight=at(0,J.Hip).y;
      }
      if(land&&i===land+6){
        assert.ok(lean>5&&lean<13,'landing lean '+lean);
        assert.ok(impactHeight-at(0,J.Hip).y>.1,'stiff landing');
      }
      if(land&&i===land+20){
        assert.ok(lean<6,'did not recover');
        recovered=true;
      }
    });
    assert.ok(peak>12&&release&&land&&recovered);
  });
}

test('a grounded pickup inside a finish carries the bump, a clean lane stays clear',()=>{
  for(const actionId of [A.Layup_L,A.Layup_R,A.Floater,A.ScoopLayup,A.HookShot]){
    const close=pair(),open=pair();
    for(let i=1;i<=28;i++){
      const opts={offense:{actionId,z:i<10?0:.4}};
      const contact=close(i,i===1?.83:.62,opts);
      if(i===28)assert.deepEqual(contact,[true,true]);
      assert.deepEqual(open(i,i===1?1.24:1.1,opts),[false,false]);
    }
  }
});

test('a defender riding the hip carries pressure past the bump into the next gather',()=>{
  const step=pair();
  step(1,.83);
  for(let i=2;i<=37;i++)assert.deepEqual(step(i,.62),[true,true]);
  for(let i=38;i<=53;i++)assert.deepEqual(step(i,.62,{offense:{actionId:A.ShotGather}}),[true,true]);
  assert.deepEqual(step(54,.62,{game:{blocked:true}}),[false,false]);
});

// Six live slots, human ballhandler. Use the actual moving shot clock,
// including a button release before the ball has left the hand.
for(const [name,roster,take,start,cut,dy,x,y,shoot,button,first,release] of [
  ['reverse',[50,10,7,11,21,24],1,105,257,.45,.9483070766687368,-.31735420012975163,354,1,354,376],
  ['hang',[8,10,7,11,50,24],2,111,241,.29,.9519896459468349,-.3061302239407603,370,1,370,392],
  ['contact',[50,10,7,11,8,24],3,105,257,.37,.920814856526544,-.39,351,1,351,374],
  ['scoop',[50,10,7,11,24,8],4,75,247,.38,.8919036273240003,-.45222551848197456,298,1,303,326]
]){
  test(name+' finish retains the chosen gather, eyes and release at 60 Hz',async()=>{
    const sim=new WasmSimClient();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert.ok(sim.mod._sim_init());
    sim.startMatch(1,false,300,3,false,roster);
    sim.setFirstStep(true);
    let last=0,progress=-1,head;
    run(1,release+3,i=>{
      const held=i<=start||i>=shoot+30?0:i<shoot?16:button;
      const pressed=held&~last,released=last&~held;
      last=held;
      return sim.stepRaw({moveX:held?(i<=cut?1:x):0,moveY:held?(i<=cut?dy:y):0,held,pressed,released,
        rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    },(i,s,at,ball,cast)=>{
      if(i<first)return;
      const p=s.players[0],f=cast.actors[0].frame;
      if(i<release){
        assert.equal(p.layContest,take);
        assert.ok(p.layProgress>progress&&p.layProgress<=1);
        progress=p.layProgress;
        if(i>first+3)assert.ok(Math.min(at(0,J.RPalm).distanceTo(ball),at(0,J.LPalm).distanceTo(ball))<.28);
      }else{
        assert.equal(p.layContest,undefined);
        if(i===release)assert.equal(s.phase,P.Shot);
      }
      if(head)assert.ok(head.angleTo(f.pose[J.Head].rotation)<.11,'head turn T'+i);
      head=f.pose[J.Head].rotation.clone();
    });
  });
}

test('the pressure shoulder stays inside and reach advantage limits the lean',()=>{
  for(const tall of [false,true])for(const open of [-1,1]){
    const pass=mod.exports.createShieldFinish();
    const bodies=(tall?['malik','mina_takahashi']:['mina_takahashi','malik']).map(gameAthlete);
    const p={index:0,team:0,x:0,y:0,faceX:1,faceY:0,actionSerial:2,actionId:A.Layup_R,layContest:tall?3:2};
    const guard={index:1,team:1,x:.54,y:-open*.32};
    const s={players:[p,guard],owner:0,phase:P.Carry,courtLen:24,rimInset:1.5};
    let low,release;
    for(let tick=1;tick<=24;tick++){
      s.live=tick/60;
      p.layProgress=tick/25;
      if(tick===13)guard.y*=-1; // crossing underneath must not switch the ball back
      const actors=bodies.map(b=>({b,frame:{contact:true,pose:rest(b),origin:v()}}));
      const ball=v(.28,1.4,0),before=actors[0].frame.pose,u=bodies[0].unit;
      pass.apply(s,actors,ball);
      const pose=actors[0].frame.pose;
      for(const j of [J.RFoot,J.LFoot])assert.ok(pose[j].at.equals(before[j].at));
      if(tick===17){
        const trunk=pose[J.Head].at.clone().sub(pose[J.Hip].at);
        const lean=trunk.angleTo(v(0,1,0))*180/Math.PI;
        assert.ok(tall?lean<9:lean>31&&lean<=35.001);
        assert.ok(open*trunk.z>0&&open*ball.z>.3);
        low=ball;
      }
      if(tick>=17){
        const hand=pose[open>0?J.RPalm:J.LPalm].at;
        assert.ok(hand.clone().multiplyScalar(u).distanceTo(ball)<.19);
        release=ball;
      }
    }
    assert.ok(release.y>low.y+.3);
  }
});

test('drive recoil draws back one bounce and loads the smaller athlete on either side',()=>{
  for(const reverse of [false,true]){
    const step=pair(reverse),head=[0,0],hips=[0,0],nod=[0,0];
    let pull=0;
    for(let i=1;i<=26;i++){
      step(i,i===1?.83:.62,{inspect(actors,before,ball){
        assert.equal(ball.y,1);
        assert.equal(ball.z,-.3);
        pull=Math.max(pull,-ball.x);
        if(i>=23)assert.equal(ball.x,0);
        for(const [k,{frame,b}] of actors.entries()){
          const at=j=>Math.abs(frame.pose[j].at.x-before[k].pose[j].at.x)*b.unit;
          head[k]=Math.max(head[k],at(J.Head));
          hips[k]=Math.max(hips[k],at(J.Hip));
          nod[k]=Math.max(nod[k],frame.pose[J.Head].rotation.angleTo(before[k].pose[J.Head].rotation));
        }
      }});
    }
    const small=reverse?1:0;
    assert.ok(head[small]>.2&&hips[small]>.1);
    assert.ok(nod[small]>.1&&nod[small]<.4);
    assert.ok(head[small]>head[1-small]);
    assert.ok(reverse?pull<.12:pull>.22);
  }
});
