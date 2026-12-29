const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

// Use the final shoes in world space. The side push is applied AFTER
// the stride solver and can otherwise hide a good braking plant.
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {Joint} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {CourtCamera} from '../court';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {Vector3} from 'three';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,Joint,soleHeight,CourtCamera,WasmSimClient,Vector3}=mod.exports;

async function play(player,route){
  const free=route==='run',defense=route==='shuffle';
  const sim=new WasmSimClient(),camera=new CourtCamera(),ball=new Vector3();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert(sim.mod._sim_init());
  sim.startMatch(defense||free?7:1,false,300,3,false,[player,10,7,11,21,24]);
  sim.setFirstStep(true);
  camera.setCameraMode('broadcast');
  camera.resize(960,540);
  let cast;
  const result=[];
  let previous=0;
  for(let i=1;i<=(free?217:defense?274:225);i++){
    const sign=i<=120?0:i<=(defense?173:185)?1:-1;
    const run=Number(i>100&&i<=190);
    const held=free?16*run:!defense&&sign?16:0;
    const s=sim.stepRaw({moveX:free?-.97*run:defense?0:.96*sign,moveY:free?.242*run:defense?(i>240?0:sign):-.28*sign,
      rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,held,pressed:held&~previous,
      released:previous&~held,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
    previous=held;
    if(i<(free?71:89))continue;
    cast??=createPerformance(s,()=>({}));
    cast.sample(camera,s,s.live,ball);
    const {frame:{pose,origin},b}=cast.actors[0];
    const feet=[Joint.RFoot,Joint.LFoot].map(j=>{
      const at=pose[j].at.clone().add(origin).multiplyScalar(b.unit);
      const pitch=-Math.asin(new Vector3(0,0,1).applyQuaternion(pose[j].rotation).y);
      return {at,gap:at.y-soleHeight(pitch)*b.unit};
    });
    const front=j=>new Vector3(0,0,1).applyQuaternion(pose[j].rotation);
    const face=front(Joint.Head);
    result[i]={feet,owner:s.owner,...s.players[0],face,neck:pose[Joint.Head].at.distanceTo(pose[Joint.Neck].at),
      chest:front(Joint.Chest).setY(0).normalize(),belt:front(Joint.Hip).setY(0).normalize()};
  }
  return result;
}

for(const player of [8,50]){
  test('sprint reversal keeps the loaded tread during the turn, player '+player,async()=>{
    const rows=await play(player,'cut');
    assert.equal(rows[190].owner,0);
    assert.ok(rows[185].vx>5&&rows[225].vx< -3);
    const support=player===8?0:1;
    const mark=rows[190].feet[support].at;
    for(let i=190;i<=196;i++){
      const {at,gap}=rows[i].feet[support];
      assert.ok(gap<.012&&Math.hypot(at.x-mark.x,at.z-mark.z)<.045,'lost braking shoe T'+i);
    }
    assert.ok(rows[202].feet[1-support].gap<.012,'late weight transfer');
  });
  test('defensive start, reversal and stop avoid dragging a flat shoe, player '+player,async()=>{
    const rows=await play(player,'shuffle');
    assert.equal(rows[121].owner,3);
    assert.ok(rows[160].vy>1&&rows[220].vy< -2);
    for(let i=180;i<=215;i++)
      assert.ok(Math.abs(rows[i].face.y-rows[i-1].face.y)<.06,'abrupt nod on shuffle T'+i);
    for(const [from,to] of [[121,128],[174,181],[253,266]]){
      for(let i=from;i<=to;i++)for(const foot of [0,1]){
        const a=rows[i-1].feet[foot],b=rows[i].feet[foot];
        if(Math.max(a.gap,b.gap)>.012)continue;
        assert.ok(Math.hypot(a.at.x-b.at.x,a.at.z-b.at.z)<.05,'shoe slid T'+i);
      }
    }
  });
  test('off-ball run keeps the scan continuous as play crosses behind, player '+player,async()=>{
    const rows=await play(player,'run');
    assert.equal(rows[135].owner,3);
    assert.ok(rows[145].vx< -4);
    let twist=0,look=0;
    for(let i=101;i<=190;i++){
      const {face,neck,chest,belt}=rows[i];
      assert.ok(face.angleTo(rows[i-1].face)<.16,'head snapped at T'+i);
      assert.ok(Math.abs(neck-rows[100].neck)<1e-5,'neck stretched at T'+i);
      twist=Math.max(twist,chest.angleTo(belt));
      look=Math.max(look,face.clone().setY(0).angleTo(chest));
    }
    assert.ok(twist>.15&&look>.25,'belt, chest and head should turn independently');
  });
}
