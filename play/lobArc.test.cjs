const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Vector3} from 'three';
    export {createLobArc} from './actions/lobArc';
    export {relayAim,relayTurn} from './actions/relayCatch';
    export {createAlleySteps} from './actions/alleySteps';
    export {rest} from '../toon/rig';
    export {gameBallRadius} from './size';
    export {Joint} from '../toon/mesh';
    export {EWebAction as A,WebActionFlags as F,PlayPhase as P} from '../../sim/types';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

async function throwLob({team=0,range=7,frames=48,dunk=true,height=1.4,feed=3.26}={}){
  const {A,F,P,Vector3,createLobArc}=await rig;
  const side=team?-1:1,end=(10.5-.68)*side,from=end-range*side;
  const arc=createLobArc(),v=(...xyz)=>new Vector3(...xyz);
  const passer={index:0,team,x:from,y:0,actionId:A.PassLob,actionPartner:1,actionFlags:F.ReleasePassed};
  const runner={index:1,team,x:7*side,y:0,faceX:side,faceY:0,
    actionId:dunk?A.Dunk_AlleyOop:A.Sprint,actionPartner:0};
  const actors=[{}, {b:{unit:1,height:2}}];
  const s={players:[passer,runner],team,phase:dunk?P.Dunk:P.Pass,owner:dunk?1:0,
    possessionId:3,playDuration:dunk?1.6:frames/60,dunkCatch:dunk?1.1:0,courtLen:24,rimInset:1.5};
  const origin=v(from+.32*side,height,.21);
  let shown=origin;
  function sample(i,{contact=false,valid=true,grip=i===1?0:-1,ball,z}={}){
    const u=i/frames;
    s.live=i/60;
    // Animation time changes rate at takeoff. Flight progresses uniformly.
    s.playElapsed=dunk?(u<.5?.8*u:.4+1.4*(u-.5)):s.live;
    // Simulate the native relay, including the launch-height cap.
    const relay=3.88-(Math.sqrt(3.88-1.35)*(1-u)-Math.sqrt(3.88-feed)*u)**2;
    z??=dunk?Math.min(relay,1+i*16/60):1.35;
    s.ballX=from+range*side*u;s.ballY=0;s.ballZ=z;
    const raw=ball??v(s.ballX,z,0),out=raw.clone();
    arc.apply(s,out,shown,valid?1/60:0,contact,grip,actors);
    shown=out;
    return {raw,out};
  }
  return {arc,actors,s,passer,runner,origin,sample,v};
}

test('lob leaves the palm, clears one crest and descends to a fixed point on both ends',async()=>{
  for(const team of [0,1])for(const [range,frames,height] of [[2,38,1.38],[6,46,1.38],[8,51,1.85],[11,51,1.38]]){
    const {s,sample,origin,runner,v}=await throwLob({team,range,frames,height});
    const path=[origin],side=team?-1:1;
    for(let i=1;i<frames;i++){
      if(i===6)runner.x+=.7*side;
      const {out}=sample(i);
      assert.ok((out.x-path.at(-1).x)*side>0);
      assert.ok(out.distanceTo(path.at(-1))<.36);
      path.push(out);
    }
    const top=Math.max(...path.map(p=>p.y)),at=path.findIndex(p=>p.y===top);
    assert.ok(top>=3.9&&top<4.6&&at>frames*.5&&at<frames*.72);
    for(let i=1;i<path.length;i++)assert.equal(path[i].y>path[i-1].y,i<=at);
    const socket=v(9.82*side,3.26,0);
    assert.ok(path.at(-1).distanceTo(socket)<.29);
    assert.deepEqual(sample(frames,{contact:true,ball:socket}).out,socket);
    assert.equal(s.owner,1);
  }
});

test('the descent keeps the jumper’s actual feed height through the last free tick',async()=>{
  for(const feed of [3.14,3.26,3.316,3.376]){
    const {sample,s,v}=await throwLob({feed});
    const path=[];
    for(let i=1;i<=48;i++){
      if(i===48)s.dunkCatch+=.003;
      path.push(sample(i).out);
    }
    for(let i=34;i<path.length;i++)assert.ok(path[i].y<path[i-1].y);
    assert.ok(Math.abs(path.at(-1).y-feed)<1e-6);
    const socket=v(9.82,feed-.001,0);
    assert.ok(path.at(-1).distanceTo(sample(49,{ball:socket,contact:true}).out)<.002);
  }
});

test('identical throws share the same flight even when the dunk is going to miss',async()=>{
  const {P}=await rig,hit=await throwLob(),miss=await throwLob();
  hit.s.made=true;miss.s.made=false;
  for(let i=1;i<48;i++)assert.deepEqual(miss.sample(i).out,hit.sample(i).out);
  miss.s.phase=P.Loose;
  const loose=miss.v(9.81,3.26,.02);
  assert.deepEqual(miss.sample(48,{ball:loose}).out,loose);
  assert.deepEqual(miss.sample(49,{ball:miss.v(9.76,3.29,.05)}).out,miss.v(9.76,3.29,.05));
});

test('the turning receiver opens early as the low feed clears the forehead on either end',async()=>{
  const {F,relayTurn}=await rig;
  for(const team of [0,1]){
    const {s,runner,sample,origin,v}=await throwLob({team,range:8,frames:50,feed:3.152});
    s.dunkClip='Dunk_B';
    const side=team?-1:1,forehead=v(9.51*side,3.42,-.06);
    let last=origin;
    for(let i=1;i<50;i++){
      const {out}=sample(i);
      assert.ok(side*(out.x-last.x)>0);
      assert.ok(out.distanceTo(forehead)>.28);
      if(i>34)assert.ok(out.y<last.y);
      last=out;
    }
    assert.ok(last.distanceTo(v(9.82*side,3.152,0))<.2);
    assert.ok(relayTurn(s,runner,-1)>0);
    assert.equal(relayTurn(s,runner,-1),-relayTurn(s,runner,1));
    for(const change of [{stop:{}},{blocked:true},{rimHit:true},{ultimate:true},{dunkClip:'Dunk_F'}])
      assert.equal(relayTurn({...s,...change},runner,-1),0);
    assert.equal(relayTurn(s,{...runner,actionFlags:F.TwoHanded},-1),0);
    assert.ok(!relayTurn({...s,playElapsed:s.dunkCatch+.3},runner,-1));
  }
});

test('the far shoulder starts turning toward the rim before the ball crosses the chest',async()=>{
  const {relayAim}=await rig;
  for(const team of [0,1]){
    const {s,runner}=await throwLob({team});
    const side=team?-1:1,facing=-side*.8;
    Object.assign(runner,{actionSide:side,z:1});
    Object.assign(s,{dunkClip:'Dunk_B',playElapsed:s.dunkCatch-.18});
    assert.ok(Math.abs(relayAim(s,runner,facing)-side*Math.PI/2)<1e-6);
    assert.equal(relayAim(s,{...runner,actionSide:-side},facing),facing);
    assert.equal(relayAim(s,{...runner,z:0},facing),facing);
    for(const change of [{blocked:true},{stop:{}},{ultimate:true},{dunkClip:'Dunk_E'},
      {playElapsed:s.dunkCatch-.55},{playElapsed:s.dunkCatch+.5}])
      assert.equal(relayAim({...s,...change},runner,facing),facing);
  }
});

test('an overhead cross-body lob starts the turn earlier without twisting the chest or moving a planted runner',async()=>{
  const {relayAim,relayTurn,F}=await rig;
  for(const team of [0,1]){
    const {s,runner}=await throwLob({team});
    const side=team?-1:1,facing=-side*.8;
    Object.assign(runner,{actionSide:side,z:.25});
    Object.assign(s,{dunkClip:'Dunk_F',playElapsed:s.dunkCatch-.54});
    const early=side*relayAim(s,runner,facing);
    assert.ok(early>-.8&&early<0);
    assert.equal(relayAim({...s,dunkClip:'Dunk_B'},runner,facing),facing);
    assert.equal(relayAim(s,{...runner,z:0},facing),facing);
    assert.equal(relayAim(s,{...runner,actionSide:-side},facing),facing);
    assert.equal(relayAim(s,{...runner,actionFlags:F.TwoHanded},facing),facing);
    s.playElapsed=s.dunkCatch-.3;
    assert.ok(Math.abs(relayAim(s,runner,facing)-side*Math.PI/2)<1e-6);
    assert.equal(relayTurn(s,runner,-1),0);
    for(const change of [{stop:{}},{blocked:true},{ultimate:true}])
      assert.equal(relayAim({...s,...change},runner,facing),facing);
  }
});

test('the last live stride is counted once, with no run past the plant or backward jump',async()=>{
  const {P,createAlleySteps,rest,Joint}=await rig;
  for(const team of [0,1]){
    const {s,runner,v}=await throwLob({team});
    const run=createAlleySteps(),sign=team?-1:1,b={height:2.1,unit:.021,hip:4.84,shoulder:10};
    const actor={b},cast=[{},actor];
    const plant=8.49,speed=8.28,entry=7.05+speed/60;
    runner.vx=sign*speed;runner.vy=0;
    s.dunkTakeoff=1/3;
    let last;
    for(let i=-1;i<=21;i++){
      s.live=4+i/60;
      s.phase=i<=0?P.Carry:P.Dunk;
      s.owner=i<=0?0:1;
      s.playElapsed=i/60;
      const x=i<=0?7.05+i*speed/60:entry+(plant-entry)*i/20;
      runner.x=sign*x;
      actor.frame={pose:rest(b),origin:v(runner.x/b.unit,0,0)};
      run.apply(s,cast);
      run.remember(s,cast);
      const hip=x+sign*actor.frame.pose[Joint.Hip].at.x*b.unit;
      assert.ok(Math.abs(hip-x)<.18,'stay with the running receiver');
      if(i>0)assert.ok(hip>=last&&hip-last<.18,'advance through liftoff');
      if(i===20)assert.ok(Math.abs(hip-plant)<1e-5);
      last=hip;
    }
  }
});

test('a release without a live stride runs all the way to its own plant',async()=>{
  const {P,createAlleySteps,rest,Joint}=await rig;
  // Step per tick and leftover velocity at recorded releases. The cutter can
  // still carry speed across the lane, away from it, or straight down it.
  for(const [name,step,velocity] of [
    ['Poster T15587',[.0798,-.0729],[1.276,-1.766]],
    ['Dunk46 T2715',[.0646,.0884],[4.662,2.001]],
    ['away from the run',[-.0382,.0730],[2.294,-2.516]],
    ['straight down the run',[.0798,-.0729],[4.433,-4.050]],
    ['standing',[.1308,-.0006],[0,0]]
  ])for(const sign of [1,-1]){
    const {s,runner,v}=await throwLob({team:sign<0?1:0});
    const run=createAlleySteps(),b={height:2.1,unit:.021,hip:4.84,shoulder:10};
    const actor={b},cast=[{},actor],rate=.0225,ticks=24;
    runner.vx=sign*velocity[0];runner.vy=velocity[1];
    s.dunkTakeoff=rate*(ticks-.4);
    const from=v(sign*7.076,0,3.131);
    let last;
    for(let i=-1;i<=ticks+2;i++){
      s.live=4+i/60;
      s.phase=i<=0?P.Carry:P.Dunk;
      s.owner=i<=0?0:1;
      s.playElapsed=Math.max(0,i)*rate;
      const at=i<=0?from.clone().add(v(runner.vx*i/60,0,runner.vy*i/60)):
        from.clone().add(v(sign*step[0]*i,0,step[1]*i));
      runner.x=at.x;runner.y=at.z;
      actor.frame={pose:rest(b),origin:at.clone().multiplyScalar(1/b.unit)};
      run.apply(s,cast);
      run.remember(s,cast);
      const hip=at.clone().addScaledVector(actor.frame.pose[Joint.Hip].at,b.unit).setY(0);
      assert.ok(hip.distanceTo(at)<.18,name+' leaves the receiver at '+i);
      if(last)assert.ok(hip.distanceTo(last)<.2,name+' jumps at '+i);
      last=hip;
    }
  }
});

test('a loose rim feed clears a real head overlap and never seeks the receiver',async()=>{
  const {P,Joint,gameBallRadius}=await rig;
  const {arc,s,runner,actors,v,sample}=await throwLob({feed:3.152});
  s.dunkClip='Dunk_B';
  for(let i=1;i<48;i++)sample(i);
  s.phase=P.Loose;
  runner.z=1.1;
  const pose=[],head=v(9.45,3.4,.1);
  pose[Joint.Head]={at:head};
  actors[1].frame={pose,origin:v(),contact:false};
  let shown=v(9.82,3.152,0);
  for(const [i,offset] of [.33,.26,.19,.25,.32,.45].entries()){
    const raw=head.clone().add(v(offset,0,0)),out=raw.clone();
    s.playElapsed=i/60;
    arc.apply(s,out,shown,1/60,false,-1,actors);
    assert.ok(Math.abs(out.distanceTo(head)-Math.max(offset,gameBallRadius+.13))<1e-6);
    if(offset>.3)assert.deepEqual(out,raw);
    assert.equal(s.phase,P.Loose);
    assert.equal(actors[1].frame.contact,false);
    shown=out;
  }
});

test('late layup cue blends in, tip keeps its change of direction and original bounce',async()=>{
  const {A,P,gameBallRadius}=await rig;
  const {sample,s,runner,v}=await throwLob({dunk:false,height:1.62});
  let previous;
  for(let i=1;i<=44;i++){
    if(i===21)runner.actionId=A.Layup_L;
    const {out}=sample(i,{z:3.88-2.53*(1-i/31)**2});
    if(previous)assert.ok(previous.distanceTo(out)<.32);
    previous=out;
  }
  assert.ok(previous.y<2.85&&previous.y>2.25);
  s.phase=P.Loose;
  const tip=sample(45,{ball:v(s.ballX-.03,s.ballZ-.02,.04)}).out;
  assert.ok(tip.x<previous.x&&tip.z>previous.z&&tip.y<previous.y&&tip.distanceTo(previous)<.1);
  for(let i=46;i<=70;i++)sample(i,{ball:v(9,3-(i-46)*.11,.2)});
  for(const [i,y] of [gameBallRadius,.24,.32].entries()){
    const ball=v(9,y,.21);
    assert.deepEqual(sample(71+i,{ball}).out,ball);
  }
});

test('an early steal descends to the confirmed grip without a delayed snap',async()=>{
  const {A,P,Joint}=await rig;
  for(const end of [38,46]){
    const {sample,actors,s,runner,v}=await throwLob({dunk:false});
    runner.actionId=A.Layup_R;
    const defender={index:2,team:1,x:8.9,y:.1,actionId:A.Contest,pose:'None'};
    s.players.push(defender);
    const pose=[];
    pose[Joint.Head]={at:v(9,1.9,1)};
    actors.push({b:{unit:1},frame:{contact:false,pose,origin:v()}});
    let previous;
    for(let i=1;i<end;i++)previous=sample(i,{z:3.88-2.53*(1-i/31)**2}).out;
    // A contested pass stays aloft until there is a real turnover.
    assert.ok(previous.y>2);
    s.owner=2;s.team=1;s.phase=P.Carry;s.possessionId++;
    actors[2].frame.contact=true;
    defender.pose='Pass_Intercept';
    const pocket=v(previous.x+.6,1.35,previous.z-.3);
    for(let i=end;i<end+9;i++){
      const {out}=sample(i,{contact:true,ball:pocket});
      assert.ok(previous.distanceTo(out)<.33);
      assert.ok(out.distanceTo(pocket)<=previous.distanceTo(pocket));
      previous=out;
    }
    assert.deepEqual(previous,pocket);
    const next=v(9,.6,.4);
    assert.deepEqual(sample(end+9,{contact:true,ball:next}).out,next);
  }
});

test('a stalled loose sample keeps moving until an actual arm crosses it',async()=>{
  const {A,P,Joint,gameBallRadius}=await rig;
  const paths=[];
  for(const reach of ['wide','close','swept']){
    const {sample,s,actors,runner,v}=await throwLob({dunk:false});
    runner.actionId=A.Layup_L;
    for(let i=1;i<43;i++)sample(i,{z:3.5});
    const end=sample(43,{z:3.5}).out;
    s.phase=P.Loose;
    const raw=v(s.ballX,3.5,0);
    const pose=[];
    const arm=end.clone().add(v(0,-.42,0));
    for(const k of [Joint.RFore,Joint.RPalm,Joint.LFore,Joint.LPalm])pose[k]={at:arm};
    s.players.push({index:2,team:1,actionId:A.Block,air:.05,z:.4});
    actors.push({b:{unit:1},frame:{pose,origin:v(),contact:false}});
    const loose=sample(44,{ball:raw}).out;
    assert.ok(loose.x>end.x&&loose.y<end.y&&loose.distanceTo(end)<.2);
    arm.copy(loose).add(v(0,reach==='swept'?.10:-.12,reach==='wide'?1:0));
    paths.push(sample(45,{ball:raw.clone().add(v(.04,-.03,0))}).out);
    const bounce=v(10,gameBallRadius,1);
    assert.deepEqual(sample(46,{ball:bounce}).out,bounce);
  }
  assert.equal(paths[0].x,paths[1].x);
  assert.equal(paths[0].z,paths[1].z);
  assert.ok(paths[1].y>paths[0].y&&paths[1].y-paths[0].y<.24);
  assert.deepEqual(paths[1],paths[2]);
});

test('both mirrored steal grips stay on the palm side of the face',async()=>{
  const {A,P,Joint,gameBallRadius}=await rig;
  for(const side of [-1,1]){
    const {sample,s,actors,runner,v}=await throwLob({dunk:false});
    runner.actionId=A.Layup_R;
    let previous;
    for(let i=1;i<43;i++)previous=sample(i,{z:3.3}).out;
    const head=previous.clone().add(v(0,-.5,0)),pose=[];
    pose[Joint.Head]={at:head};
    pose[Joint.RPalm]={at:head.clone().add(v(.2*side,0,0))};
    pose[Joint.LPalm]={at:head.clone().add(v(-.55*side,0,0))};
    actors.push({b:{unit:1},frame:{contact:true,pose,origin:v()}});
    s.players.push({index:2,team:1,pose:'Pass_Intercept'});
    s.owner=2;s.team=1;s.phase=P.Carry;s.possessionId++;
    const pocket=head.clone().add(v(.12*side,0,0));
    for(let i=43;i<=46;i++)previous=sample(i,{contact:true,ball:pocket}).out;
    assert.ok((previous.x-head.x)*side>gameBallRadius+.12);
    assert.ok(previous.distanceTo(pose[Joint.RPalm].at)<gameBallRadius);
    s.players[2].pose='None';
    assert.deepEqual(sample(47,{contact:true,ball:pocket}).out,pocket);
  }
});

test('short lobs do not pull a low throw up to an offered hand',async()=>{
  const {A,Joint}=await rig;
  for(const low of [true,false]){
    const {actors,sample,runner,v}=await throwLob({dunk:false,frames:14,range:2});
    runner.actionId=A.CatchBall;
    const path=[];
    for(let i=1;i<=9;i++)path.push(sample(i,{z:low?1.35:Math.min(3,1+i*.265)}).out.y);
    const pose=[];
    pose[Joint.RPalm]=pose[Joint.LPalm]={at:v(9.5,1.55,0)};
    actors[1].frame={pose,origin:v(),contact:true};
    if(low)assert.ok(Math.max(...path)<1.6);
    else{
      assert.ok(Math.max(...path)>1.8);
      assert.ok(sample(10,{contact:true,ball:v(9.5,2.55,0)}).out.y<path.at(-1));
    }
    const pocket=v(9.5,1.64,0);
    assert.deepEqual(sample(11,{contact:true,ball:pocket}).out,pocket);
  }
});

test('only a witnessed lob release starts a flight, and interruptions cancel it',async()=>{
  const {A,P,F}=await rig;
  for(const change of [{actionId:A.PassChest},{actionId:A.PassBounce},{actionId:A.JumpPass},
    {actionFlags:0},{actionFlags:F.ReleasePassed|F.TwoHanded},{actionFlags:F.ReleasePassed|F.Signature},
    {actionFlags:F.ReleasePassed|F.Airborne},{actionPartner:-1}]){
    const {sample,passer}=await throwLob({dunk:false});
    Object.assign(passer,change);
    const {out,raw}=sample(1);assert.deepEqual(out,raw);
  }
  for(const change of [{owner:0},{possessionId:4},{phase:P.Shot},{phase:P.Pass},{stop:true},
    {blocked:true},{paused:true},{freeze:1},{ultimate:true},{rimHit:true},{oop:true},
    {dunkClip:'BlindGlassLob'},{reset:true},{seek:true},{guided:true},{rewind:true},{missing:true}]){
    const {arc,s,actors,sample}=await throwLob();
    if(!change.missing)for(let i=1;i<=10;i++)sample(i);
    Object.assign(s,change);
    if(change.reset)arc.reset();
    if(change.guided)actors[1].frame={guided:true};
    const {raw,out}=sample(change.rewind?4:11,{valid:!change.seek});
    assert.deepEqual(out,raw);
  }
});
