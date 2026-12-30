const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createMomentActing} from './momentActing';
    export {createMomentClock} from './momentClock';
    export {gameAthlete} from './size';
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
const {createPerformance,createMomentActing,createMomentClock,gameAthlete,rest,CourtCamera,WasmSimClient,A,P,J,armJoint,legJoint,v}=mod.exports;
const copy=pose=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
const bones=[0,1,2,3,5,6,8,9,10,12,13,15,16,17];
const headRate=6.45/60+1e-4;

function inspect(raw,out,name){
  for(const j of bones)
    assert.ok(Math.abs(raw[j].at.distanceTo(raw[j+1].at)-out[j].at.distanceTo(out[j+1].at))<1e-5,name+' bone '+j);
  for(const j of out)assert.ok(Number.isFinite(j.at.lengthSq()+j.rotation.lengthSq()),name);
}

// Six standing players around the right rim. Slot 0 finishes.
function stage(options={}){
  const ids=['malik','mina_takahashi','val_kovacs','dani_reyes','camille_laurent','luana_ferraz'];
  const spots=[[10,0],[8,2.6],[2,-3],[8.4,-1.4],[7.6,.6],[-9,0]];
  const bodies=ids.map(gameAthlete),pass=createMomentActing();
  const players=ids.map((id,index)=>({id,index,team:index<3?0:1,x:spots[index][0],y:spots[index][1],z:0,vx:0,vy:0,
    faceX:1,faceY:0,air:0,stun:0,down:0,actionId:A.Idle,actionFlags:0,...options.players?.[index]}));
  const rim=v(10.5,3.05,0);
  const step=(i,hitAge,extra={})=>{
    const s={live:i/60,players,owner:0,team:0,phase:hitAge<0?P.Dunk:P.Inbound,ballX:10.5,ballY:0,ballZ:hitAge<0?3.1:1,...extra.state};
    const m={id:1,kind:'death',owner:0,partner:-1,team:0,strength:1,dunk:true,reduced:false,age:i,charge:1,
      progress:hitAge<0?.7:1,launchAge:i,hitAge,landAge:-1,ball:v(s.ballX,s.ballZ,s.ballY),focus:rim.clone(),rim,...extra.moment};
    const actors=extra.actors??bodies.map((b,k)=>{
      const turn=v(0,1,0),q=new (rest(b)[0].rotation.constructor)().setFromAxisAngle(turn,Math.PI/2);
      const pose=rest(b);
      for(const j of pose){j.at.applyQuaternion(q);j.rotation.copy(q);}
      return {b,frame:{pose,origin:v(players[k].x/b.unit,0,players[k].y/b.unit),expression:{focus:0,effort:0,blink:0,gazeX:0,gazeY:0},contact:false,guided:false}};
    });
    const raw=actors.map(a=>a.frame),saved=raw.map(f=>copy(f.pose));
    pass.apply(s,actors,extra.clear?undefined:m);
    if(!extra.actors)raw.forEach((f,k)=>f.pose.forEach((j,n)=>assert.ok(j.at.equals(saved[k][n].at),'edited the driver pose')));
    return {s,m,actors,raw,saved};
  };
  return {step,pass};
}
const height=f=>v(0,0,1).applyQuaternion(f.pose[J.Head].rotation).y;

test('nearby witnesses look up, flinch away and settle over planted shoes',()=>{
  const {step}=stage();
  let raised=0,lean=0,far=0,last;
  for(let i=0;i<=190;i++){
    const r=step(i,i<40?-1:i-40,{clear:i>130});
    r.actors.forEach(({frame},k)=>{
      inspect(r.raw[k].pose,frame.pose,k+' at '+i);
      for(const h of [-1,1])assert.ok(frame.pose[legJoint(h)+2].at.distanceTo(r.raw[k].pose[legJoint(h)+2].at)<1e-9);
      if(last)assert.ok(last[k].pose[J.Head].rotation.angleTo(frame.pose[J.Head].rotation)<=headRate,'head '+k+' at '+i);
    });
    if(i===38)raised=height(r.actors[3].frame);
    const shift=k=>r.raw[k].pose[J.Neck].at.x-r.actors[k].frame.pose[J.Neck].at.x;
    lean=Math.max(lean,shift(3));far=Math.max(far,Math.abs(shift(5)));
    last=r.actors.map(a=>a.frame);
    if(i===190)r.actors.forEach((a,k)=>assert.equal(a.frame,r.raw[k],'did not release '+k));
  }
  assert.ok(raised>.25,'eyes stayed down '+raised);
  assert.ok(lean>4,'no visible flinch '+lean);
  assert.ok(far<.2,'far backcourt flinched '+far);
});

test('a miss never flinches and authored, busy and paired players are left alone',()=>{
  const miss=stage();
  for(let i=0;i<90;i++){
    const r=miss.step(i,-1,{clear:i>45});
    assert.ok(Math.abs(r.actors[3].frame.pose[J.Hip].at.y-r.raw[3].pose[J.Hip].at.y)<1e-9);
  }
  const {step}=stage({players:{3:{actionId:A.Down,down:1},1:{actionId:A.CelebrateScore}}});
  for(let i=0;i<48;i++){
    const r=step(i,i<40?-1:i-40,{moment:{partner:4}});
    for(const k of [1,3,4])assert.equal(r.actors[k].frame,r.raw[k]);
  }
});

test('pause and redraw repeat the finished pose exactly',()=>{
  const {step}=stage();
  let r;
  for(let i=0;i<=48;i++)r=step(i,i<40?-1:i-40);
  const shown=r.actors.map(a=>copy(a.frame.pose));
  const same=actors=>actors.forEach((a,k)=>a.frame.pose.forEach((j,n)=>
    assert.ok(j.at.distanceTo(shown[k][n].at)<1e-9&&j.rotation.angleTo(shown[k][n].rotation)<1e-6)));
  step(48,8,{actors:r.actors,state:{paused:true}});same(r.actors);
  same(step(48,8).actors);
});

test('the cleared inbounder recoils after the hit and keeps both supports',()=>{
  const {step}=stage();
  let moved=0;
  for(let i=0;i<=70;i++){
    const hit=i<40?-1:i-40;
    const r=step(i,hit,{moment:{partner:3},state:{owner:i<40?0:3}});
    const before=r.raw[3].pose,after=r.actors[3].frame.pose;
    for(const j of [J.LFoot,J.RFoot])assert.ok(before[j].at.equals(after[j].at));
    if(i<=41)assert.equal(r.actors[3].frame,r.raw[3]);
    if(i>=43&&i<=51)moved=Math.max(moved,before[J.Head].at.distanceTo(after[J.Head].at));
  }
  assert.ok(moved>1.5,'the reaction never reached the defender');
});

test('a real poster holds the grip, bones, supports and head limit',async()=>{
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert.ok(sim.mod._sim_init());
  sim.startMatch(11,true,120,3,false,[50,10,7,11,24,8]);
  const cam=new CourtCamera(),ball=v(),pass=createMomentActing(),clock=createMomentClock(false);
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast,prior,snap=0,hit=false;
  for(let i=0;i<1240;i++){
    const s=sim.stepRaw({moveX:0,moveY:0,held:0,pressed:0,released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
      chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    if(i<1000)continue;
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const m=clock.sample(cam,s,cast.actors,ball),leather=ball.clone();
    // Drivers reuse their frame. Keep this tick for the next comparison.
    const raw=cast.actors.map(a=>({pose:copy(a.frame.pose),origin:a.frame.origin.clone()}));
    pass.apply(s,cast.actors,m);
    assert.ok(ball.equals(leather));
    hit||=!!m?.dunk&&m.hitAge>=0;
    const out=cast.actors.map((a,k)=>{
      const pose=copy(a.frame.pose),from=raw[k],u=a.b.unit;
      inspect(from.pose,pose,k+' at '+i);
      for(const h of [-1,1]){
        const foot=legJoint(h)+2,palm=armJoint(h)+3;
        if((from.pose[foot].at.y+from.origin.y)*u<.14)assert.ok(from.pose[foot].at.distanceTo(pose[foot].at)<1e-9);
        if(from.pose[palm].at.clone().add(from.origin).multiplyScalar(u).distanceTo(ball)<.29)
          assert.ok(from.pose[palm].at.distanceTo(pose[palm].at)*u<1e-6,'grip '+k+' at '+i);
      }
      if(prior){
        const speed=p=>prior[k][p][J.Head].rotation.angleTo((p==='raw'?from.pose:pose)[J.Head].rotation);
        assert.ok(speed('out')<=Math.max(headRate,speed('raw')+1e-4),'head '+k+' at '+i);
      }
      if(m?.dunk&&m.hitAge>=0&&k===m.owner)snap=Math.max(snap,from.pose[J.Chest].rotation.angleTo(pose[J.Chest].rotation));
      return {raw:from.pose,out:pose};
    });
    prior=out;
  }
  assert.ok(hit&&snap>.18,'no shoulder snap '+snap);
});
