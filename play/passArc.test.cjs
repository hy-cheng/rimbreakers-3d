const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Vector3} from 'three';
    export {createPassArc} from './actions/passArc';
    export {EWebAction as A,WebActionFlags as F,PlayPhase as P} from '../../sim/types';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

async function pass({side=1,total=.545,manual=false,source,grip=true}={}){
  const {A,F,P,Vector3,createPassArc}=await rig;
  const arc=createPassArc(),v=(...a)=>new Vector3(...a);
  const player={index:0,team:0,x:0,y:0,vx:0,vy:0,faceX:side,faceY:0,
    actionId:source??A.PassChest,actionPartner:1,actionFlags:F.ReleasePassed,actionAge:0,actionPhase:0};
  const receiver={...player,index:1,x:14*total*side,faceX:-side,actionId:0,actionPartner:0};
  const defender={...player,index:2,team:1,x:4*side,y:8,actionId:0};
  const players=[player,receiver,defender];
  const actors=players.map(()=>({b:{height:2,unit:1},frame:{contact:false,guided:false,
    origin:v(),pose:Array.from({length:57},()=>({at:v(10,10,10)}))}}));
  const s={players,phase:P.Carry,owner:0,team:0,possessionId:1,human:manual?0:-1,
    live:0,playElapsed:0,playDuration:total,ballX:0,ballY:0,ballZ:1.35};
  actors[0].frame.contact=grip;
  arc.apply(s,actors,v(.4*side,1.432,.4));
  actors[0].frame.contact=false;
  s.phase=P.Pass;
  function frame(t,offset=0){
    s.live=s.playElapsed=t;
    s.ballX=14*t*side;
    const original=v(s.ballX,s.ballZ,s.ballY+offset),shown=original.clone();
    arc.apply(s,actors,shown);
    return {original,shown};
  }
  return {arc,s,actors,player,receiver,defender,frame};
}

test('free flight follows the release and a bounded gravity arc on both ends and clocks',async()=>{
  for(const side of [-1,1])for(const hz of [60,120])for(const span of [.2,.5,1]){
    const {frame}=await pass({side,total:span+.045});
    const lift=Math.min(.44,9.81*span*span/8);
    for(let i=1;i<=Math.round(hz*span);i++){
      const t=i/hz,u=t/span,{shown}=frame(t);
      assert.ok(Math.abs(shown.y-(1.432+4*lift*u*(1-u)))<1e-8);
      assert.ok(Math.abs(shown.z-.4*(1-u))<1e-8);
      assert.ok(Math.abs(shown.x-side*(.4+(14*(span+.045)-.76-.4)*u))<1e-8);
      assert.deepEqual(frame(t).shown,shown);
    }
  }
});

test('the original hand socket wins at contact and remains in control afterwards',async()=>{
  const {A}=await rig;
  for(const manual of [true,false]){
    const {receiver,actors,frame}=await pass({manual});
    for(let i=1;i<=21;i++)frame(i/60);
    receiver.actionId=A.CatchBall;
    receiver.actionPhase=.2;
    receiver.actionAge=.04;
    actors[1].frame.contact=true;
    const open=frame(22/60);
    assert.notDeepEqual(open.shown,open.original);
    actors[1].frame.pose[19].at.set(14*23/60,1.5,0);
    for(const i of [23,24,25]){
      const {original,shown}=frame(i/60);
      assert.deepEqual(shown,original);
    }
  }
});

test('a defender entering the lane releases the visual correction before the turnover',async()=>{
  const {P}=await rig;
  const {s,defender,frame}=await pass();
  for(let i=1;i<=7;i++)frame(i/60);
  const clear=frame(8/60);
  assert.notDeepEqual(clear.shown,clear.original);
  defender.x=3.6;defender.y=.5;
  let offset=clear.shown.distanceTo(clear.original);
  for(let i=9;i<=12;i++){
    const {original,shown}=frame(i/60);
    assert.ok(shown.distanceTo(original)<offset);
    offset=shown.distanceTo(original);
  }
  assert.equal(offset,0);
  s.phase=P.Loose;s.owner=-1;
  const loose=frame(13/60);
  assert.deepEqual(loose.shown,loose.original);
});

test('after a screen the pass continues from the cleared side without a second hook',async()=>{
  const {defender,frame}=await pass();
  defender.team=0;defender.x=1.1;defender.y=.3;
  const z=[];
  for(let i=1;i<=30;i++)z.push(frame(i/60,i<=6 ? .85 : 0).shown.z);
  assert.equal(z[2],.85);
  assert.ok(z[6]>.65);
  for(let i=6;i<z.length;i++){
    assert.ok(z[i]<=z[i-1]&&z[i-1]-z[i]<.06);
  }
  assert.ok(Math.abs(z.at(-1))<1e-8);
});

test('protected throws and specialized launch poses keep their own paths',async()=>{
  const {A,F}=await rig;
  for(const key of [A.PassBounce,A.PassLob,A.JumpPass,A.InboundPass]){
    const {player,frame}=await pass();
    player.actionId=key;
    const {shown,original}=frame(1/60);
    assert.deepEqual(shown,original);
  }
  for(const options of [{total:.14},{grip:false},{source:A.Dribble},{source:A.PostBackDown},
    {flags:0},{flags:F.ReleasePassed|F.Airborne},{flags:F.ReleasePassed|F.Signature},{flags:F.ReleasePassed|F.Ultimate}]){
    const {player,frame}=await pass(options);
    player.actionId=A.PassChest;
    player.actionFlags=options.flags??player.actionFlags;
    const {shown,original}=frame(1/60);
    assert.deepEqual(shown,original);
  }
});

test('a cut, seek, interruption or new owner cannot inherit a previous arc',async()=>{
  const {P}=await rig;
  for(const change of [{owner:1},{possessionId:2},{stop:true},{oop:true},{freeze:true},
    {phase:P.Shot},{paused:true},{ultimate:true},{blocked:true},{rimHit:true},
    {rewind:true},{skip:true},{reset:true},{retarget:true},{guided:true}]){
    const {arc,actors,s,player,frame}=await pass();
    for(let i=1;i<=6;i++)frame(i/60);
    if(change.reset)arc.reset();
    if(change.retarget)player.actionPartner=2;
    if(change.guided)actors[1].frame.guided=true;
    Object.assign(s,change);
    const {original,shown}=frame(change.rewind ? .05 : change.skip ? .3 : 7/60);
    assert.deepEqual(shown,original);
  }
});
