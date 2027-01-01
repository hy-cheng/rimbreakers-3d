// Real 3v3 poses, including the late stride and shoe passes. The Quick
// crossover can look grounded in the source clip and still float in game.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {EWebAction as A} from '../../sim/types';
    export {Joint,v} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,CourtCamera,WasmSimClient,A,Joint,v,soleHeight}=mod.exports;

async function replay(first,shot,side=1){
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert(sim.mod._sim_init());
  sim.startMatch(1,false,300,3,false,[first,first===10?8:10,7,11,21,24]);
  sim.setFirstStep(true);
  const cam=new CourtCamera(),ball=v(),rows=[];
  cam.setCameraMode('broadcast');
  cam.resize(960,540);
  let held=0,cast;
  for(let t=1;t<=224;t++){
    const next=shot?(t>=166&&t<190?1:0):t===166?8:t>178?16:0;
    const s=sim.stepRaw({
      moveX:t<=120?0:t<166?.56:shot?0:.8,moveY:shot||t<166?0:.6*side,
      rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
      held:next,pressed:next&~held,released:held&~next,chord:0,
      analog:true,keyboard:false,teamSize:3,dt:1/60
    });
    held=next;
    if(t<120)continue;
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const {frame:{pose,origin},b:{unit}}=cast.actors[0],p=s.players[0];
    const foot=j=>{
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y);
      return (pose[j].at.y+origin.y-soleHeight(pitch))*unit;
    };
    const angle=j=>pose[j+1].at.clone().sub(pose[j].at)
      .angleTo(pose[j+2].at.clone().sub(pose[j+1].at))*180/Math.PI;
    const chest=pose[Joint.Chest].at.clone().add(origin).multiplyScalar(unit);
    const wrist=pose[Joint.RFore].rotation.clone().invert().multiply(pose[Joint.RPalm].rotation);
    const pad=Math.min(...pose.slice(19,38).map(j=>j.at.clone().add(origin).multiplyScalar(unit).distanceTo(ball)));
    rows[t]={action:p.actionId,ball:ball.y,hip:(pose[Joint.Hip].at.y+origin.y)*unit,
      wrist,pad,held:cast.actors[0].frame.contact,
      side:(chest.x-p.x)*p.faceY-(chest.z-p.y)*p.faceX,
      right:foot(Joint.RFoot),left:foot(Joint.LFoot),
      knee:angle(Joint.RThigh),elbow:angle(Joint.RArm)};
  }
  return rows;
}

test('Quick transfers support from the inside shoe to the outside before the drive',async()=>{
  for(const first of [8,50,10])for(const side of [-1,1]){
    const r=await replay(first,false,side);
    assert.equal(r[166].action,side>0?A.Crossover_R:A.Crossover_L);
    assert.equal(r[222].action,r[166].action);
    assert.equal(r[223].action,A.Dribble);
    // Sample the same source frames on the 57-tick Quick clock.
    for(const t of [176,209]){
      assert.ok(Math.abs(r[t].ball-.149)<.002&&r[t-1].ball>.22&&r[t+1].ball>.22,
        `#${first} T${t} single floor contact`);
    }
    for(let t=186;t<=201;t++){
      assert.ok(Math.min(r[t].left,r[t].right)<.02,`#${first} T${t} both shoes clear in the sell`);
    }
    const [lead,trail]=side>0?['left','right']:['right','left'];
    assert.ok(r[188][lead]>.035&&r[188][trail]<.02);
    assert.ok(r[196][trail]>.035&&r[196][lead]<.02);
    assert.ok(r[204].side*side>.18&&r[218].side*side<-.15,'chest crosses the stance');
  }
});

test('pull-up extends the support leg before the shooting elbow and the release',async()=>{
  for(const first of [8,50]){
    const r=await replay(first,true);
    assert.equal(r[166].action,A.ShotGather);
    assert.ok(r[178].hip<r[170].hip-.15&&r[178].knee>70);
    assert.ok(r[183].right<.02&&r[184].right>.04);
    assert.ok(r[184].knee<25&&r[184].elbow>85);
    assert.ok(r[194].elbow<25&&r[194].action===A.ShotGather);
    // Measure rotation relative to the forearm. The old roll crossed
    // 65 degrees in one tick despite a continuous elbow and ball path.
    for(let t=186;t<=213;t++){
      assert.ok(r[t-1].wrist.angleTo(r[t].wrist)<21*Math.PI/180,`#${first} wrist snap T${t}`);
      assert.equal(r[t].held,t<195);
      if(t<=194)assert.ok(r[t].pad>.145&&r[t].pad<.165,`#${first} grip T${t}`);
    }
    assert.ok(r[194].wrist.angleTo(r[204].wrist)>70*Math.PI/180);
    assert.ok(r[196].pad>r[194].pad+.15);
    assert.equal(r[195].action,A.Jumper);
  }
});
