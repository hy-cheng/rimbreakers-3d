const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createSoloClearance} from './soloClearance';
    export {gameAthlete} from './size';
    export {Joint as J,legJoint,v} from '../toon/mesh';
    export {rest} from '../toon/rig';
    export {soleHeight} from '../toon/shoes';
    export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createSoloClearance,gameAthlete,J,legJoint,v,rest,soleHeight,A,P,F}=mod.exports;
const copy=pose=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
const bones=[5,6,8,9,12,13,15,16];
const takeoff=10,land=70,hit=62;

// Slot 0 hangs on the iron. Slot 3 jumps from the side and Core brings the
// two together, as in the recorded solo finish. The end is a half turn.
function stage({end=1,ids=['malik','dani_reyes','luana_ferraz','val_kovacs','camille_laurent','soraia_vance'],change=()=>{}}={}){
  const bodies=ids.map(gameAthlete),pass=createSoloClearance();
  const sample=i=>{
    const t=Math.max(0,Math.min(1,(i-takeoff)/(hit-takeoff))),air=i>=takeoff&&i<land;
    const z=air?1.2*Math.sin(Math.PI*(i-takeoff+.5)/(land-takeoff)):0;
    const spot=[[8.6+1.44*t,-.3+.23*t],[2,4],[1,-4],[9.9+.27*t,1-1.04*t],[-3,3],[-3,-3]];
    const players=ids.map((id,index)=>({id,index,team:index<3?0:1,x:end*spot[index][0],y:end*spot[index][1],z:0,
      vx:0,vy:0,faceX:end,faceY:0,air:0,down:0,stun:0,actionId:A.Idle,actionFlags:0,actionSerial:1,actionAge:0,actionSpan:1,actionPartner:-1}));
    Object.assign(players[0],{z:1.4,actionId:A.UltimateExec,actionFlags:F.Airborne|F.Ultimate});
    if(air)Object.assign(players[3],{z,air:(i-takeoff+1)/60,vx:i<hit?end*.27*60/(hit-takeoff):0,vy:i<hit?-end*1.04*60/(hit-takeoff):0,
      actionId:A.Block,actionFlags:F.Airborne,actionSerial:7,actionAge:(i-takeoff+1)/60,actionSpan:1,actionPartner:0});
    const s={live:10+i/60,paused:false,players,owner:0,team:0,phase:i<hit?P.Dunk:P.Inbound,ultimate:i<hit,blocked:false,rimHit:false,
      dunkClip:i<hit?'ProtectedDunk':undefined,playElapsed:Math.max(0,i/60),playDuration:hit/60,ballX:end*10.5,ballY:0,ballZ:3};
    const m={id:1,kind:'death',owner:0,partner:-1,team:0,dunk:true,hitAge:i<hit?-1:i-hit,rim:v(end*10.5,3.05,0)};
    change(s,m,i);
    const actors=bodies.map((b,k)=>({b,floor:s.players[k],frame:{pose:rest(b),contact:false,guided:false,
      origin:v(s.players[k].x/b.unit,(k===0?1.4:s.players[k].z)/b.unit,s.players[k].y/b.unit)}}));
    return {s,m,actors};
  };
  const step=(i,held)=>{
    const r=held??sample(i),raw=r.actors.map(a=>a.frame),saved=raw.map(f=>[copy(f.pose),f.origin.clone()]);
    const state=JSON.stringify(r.s);
    pass.apply(r.s,r.actors,r.m);
    assert.equal(JSON.stringify(r.s),state,'edited the simulation');
    raw.forEach((f,k)=>{
      assert.ok(f.origin.equals(saved[k][1]),'edited the driver origin');
      f.pose.forEach((j,n)=>assert.ok(j.at.equals(saved[k][0][n].at)&&j.rotation.equals(saved[k][0][n].rotation),'edited the driver pose'));
    });
    return {...r,raw};
  };
  return {pass,step,sample};
}
const world=(a,j,f=a.frame)=>f.pose[j].at.clone().add(f.origin).multiplyScalar(a.b.unit);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sole=(a,j)=>{
  const y=v(0,0,1).applyQuaternion(a.frame.pose[j].rotation).y;
  return world(a,j).y-soleHeight(-Math.asin(y))*a.b.unit;
};
const feet=[legJoint(-1)+2,legJoint(1)+2];

const pairs=[['malik','val_kovacs'],['mina_takahashi','malik']];
for(const end of [1,-1])for(const [dunker,blocker] of pairs)
  test(blocker+' clears '+dunker+' in the air and walks back at the '+(end>0?'right':'left')+' rim',()=>{
    const {step}=stage({end,ids:[dunker,'dani_reyes','luana_ferraz',blocker,'camille_laurent','soraia_vance']});
    let last,shift=0,steps=[0,0],recoil=0;
    for(let i=0;i<=150;i++){
      const r=step(i),a=r.actors[3],raw=r.raw[3];
      for(const k of [0,1,2,4,5]){
        assert.equal(r.actors[k].frame,r.raw[k],'moved slot '+k);
        assert.equal(r.actors[k].floor,r.s.players[k]);
      }
      const hip=world(a,J.Hip),core=world(a,J.Hip,raw),off=hip.clone().sub(core),room=flat(hip,core);
      assert.ok(room<=.6+1e-9,'over the limit '+room);
      assert.ok(flat({x:a.floor.x,z:a.floor.y},{x:r.s.players[3].x+off.x,z:r.s.players[3].y+off.z})<1e-6,'disc left behind');
      if(i<takeoff)assert.equal(a.frame,raw,'moved off a grounded foot');
      if(i>takeoff&&i<land){
        assert.equal(a.frame.origin.y,raw.origin.y,'jump changed at '+i);
        for(const n of [J.Hip,J.RThigh,J.RFoot,J.LThigh,J.LFoot])
          assert.ok(a.frame.pose[n].at.distanceTo(raw.pose[n].at)<1e-9,'lower body shifted at '+i);
        // A free arm coming past the ear may move the ribs and head.
        // The eyes stay on target, both arms keep their authored reach.
        const pose=a.frame.pose;
        const delta=pose[J.Head].at.clone().sub(raw.pose[J.Head].at).multiplyScalar(a.b.unit);
        recoil=Math.max(recoil,delta.length());
        assert.ok(delta.dot(off)>=-1e-7,'braced toward the dunker at '+i);
        assert.ok(pose[J.Head].rotation.equals(raw.pose[J.Head].rotation),'snapped gaze at '+i);
        for(const k of [J.RArm,J.LArm,J.RPalm,J.LPalm,J.Head])
          assert.ok(Math.abs(pose[k].at.distanceTo(pose[J.Chest].at)-raw.pose[k].at.distanceTo(raw.pose[J.Chest].at))<1e-6,'reach changed at '+i);
      }
      if(i===hit){
        shift=room;
        const other=world(r.actors[0],J.Hip);
        assert.ok(flat(core,other)<.25,'the fixture has no overlap');
        assert.ok(flat(hip,other)>.5,'still inside '+flat(hip,other));
      }
      for(const j of bones)
        assert.ok(Math.abs(a.frame.pose[j].at.distanceTo(a.frame.pose[j+1].at)-raw.pose[j].at.distanceTo(raw.pose[j+1].at))<1e-6,'bone '+j+' at '+i);
      const now={off,feet:feet.map(j=>world(a,j)),high:feet.map(j=>sole(a,j))};
      if(last){
        assert.ok(off.distanceTo(last.off)<.05,'hips jump at '+i);
        if(i>land)feet.forEach((_,k)=>{
          const slide=flat(now.feet[k],last.feet[k]);
          if(now.high[k]<.004&&last.high[k]<.004)assert.ok(slide<.007,'planted shoe slid '+slide+' at '+i);
          if(now.high[k]>=.004&&last.high[k]<.004)steps[k]++;
        });
        if(i>land)assert.ok(Math.min(...now.high)<.004,'both shoes left the floor at '+i+' '+now.high);
      }
      last=now;
      if(i===150){assert.equal(a.frame,raw,'did not release');assert.equal(a.floor,r.s.players[3]);}
    }
    assert.ok(shift>.2,'never made room');
    assert.ok(recoil>.025&&recoil<.55,'missing or excessive brace '+recoil);
    assert.ok(steps.every(n=>n>=1),'no recovery steps '+steps);
  });

test('only an airborne opponent blocking the protected solo finish moves',()=>{
  const cases={
    'paired hurdle':(s,m)=>{m.partner=3;s.players[0].actionPartner=3;},
    'another signature':(s,m)=>{m.kind='under';},
    'an ordinary dunk':s=>{s.dunkClip='Dunk_Tomahawk';s.ultimate=false;},
    'a blocked shot':s=>{s.blocked=true;},
    'an active stop':s=>{s.stop={actor:3,victim:0};},
    'a teammate':s=>{s.players[3].team=0;},
    'a grounded contest':s=>{Object.assign(s.players[3],{z:0,air:0,actionId:A.Contest,actionFlags:0});},
    'an authored pair elsewhere':s=>{s.players[3].actionPartner=1;},
    'a jump that stays clear':s=>{s.players[3].x-=5;},
    'no highlight':(s,m)=>{m.kind='dunk';},
  };
  for(const [name,change] of Object.entries(cases)){
    const {step}=stage({change});
    for(let i=0;i<100;i++){const r=step(i);r.actors.forEach((a,k)=>assert.equal(a.frame,r.raw[k],name+' slot '+k));}
  }
});

test('pause and redraw repeat the picture in the air and on the way back',()=>{
  for(const stop of [35,land+14]){
    const plain=stage(),held=stage();
    let r;
    for(let i=0;i<=stop;i++){plain.step(i);r=held.step(i);}
    const shown=copy(r.actors[3].frame.pose),origin=r.actors[3].frame.origin.clone(),disc=r.actors[3].floor;
    const same=a=>{
      assert.ok(a.frame.origin.distanceTo(origin)<1e-9);
      a.frame.pose.forEach((j,n)=>assert.ok(j.at.distanceTo(shown[n].at)<1e-9));
      assert.ok(Math.hypot(a.floor.x-disc.x,a.floor.y-disc.y)<1e-9);
    };
    // Paused drivers return the old frame. The later acting pass may copy it.
    for(let n=0;n<5;n++){
      const a=r.actors[3];a.frame={...a.frame};
      held.step(stop,{s:{...r.s,paused:true},m:r.m,actors:r.actors});same(a);
    }
    same(held.step(stop).actors[3]);
    for(let i=stop+1;i<=150;i++){
      const a=plain.step(i).actors[3],b=held.step(i).actors[3];
      assert.ok(a.frame.origin.distanceTo(b.frame.origin)<1e-9,'resume differs at '+i);
      a.frame.pose.forEach((j,n)=>assert.ok(j.at.distanceTo(b.frame.pose[n].at)<1e-9));
    }
  }
});

test('reset, rewind and a cold seek carry nothing over',()=>{
  const one=stage(),two=stage();
  for(let i=0;i<=land+10;i++)one.step(i);
  one.pass.reset();
  let r=one.step(land+11);
  assert.equal(r.actors[3].frame,r.raw[3]);
  // Rewinding resets without being told.
  for(let i=0;i<=45;i++){
    const a=one.step(i).actors[3],b=two.step(i).actors[3];
    assert.ok(a.frame.origin.distanceTo(b.frame.origin)<1e-9,'rewind differs at '+i);
  }
  // Opening a replay in the middle of the jump shows the settled room at once.
  const cold=stage(),a=cold.step(45).actors[3];
  assert.ok(flat(world(a,J.Hip),{x:a.floor.x,z:a.floor.y})<.05);
  const next=cold.step(46);
  assert.ok(flat(world(next.actors[3],J.Hip),world(next.actors[3],J.Hip,next.raw[3]))>.2);
});
