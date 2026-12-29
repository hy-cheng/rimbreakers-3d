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

for(const [id,first] of [[8,307],[50,409]])for(const wait of [24,64]){
  test('post fake to shot at 60 Hz, roster '+id+', second press +'+wait,async()=>{
    const sim=new WasmSimClient(),cam=new CourtCamera(),ball=v();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert(sim.mod._sim_init());
    sim.startMatch(1,false,300,3,false,[id,10,7,11,21,24]);
    sim.setFirstStep(true);
    cam.setCameraMode('broadcast');
    cam.resize(960,540);
    let cast,prev=0,head;
    const f=[];
    for(let i=1;i<=first+wait+51;i++){
      const k=i-first,run=i>120&&k<=-49;
      const held=run?16:i<=120||k>=wait+27?0:k<0||k>=2&&k<wait?131072:131073;
      const s=sim.stepRaw({moveX:run?1:0,moveY:run?.08:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
        held,pressed:held&~prev,released:prev&~held,chord:0,analog:true,keyboard:false,teamSize:3,dt:1/60});
      prev=held;
      if(k< -48)continue;
      cast??=createPerformance(s,()=>({}));
      cast.sample(cam,s,s.live,ball);
      if(k<0)continue;
      const {frame:{pose,origin},b:{unit}}=cast.actors[0],p=s.players[0];
      const at=j=>pose[j].at.clone().add(origin).multiplyScalar(unit);
      const front=j=>v(0,0,1).applyQuaternion(pose[j].rotation).setY(0).normalize();
      const gap=j=>at(j).y-unit*soleHeight(-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y));
      const flex=j=>at(j+1).sub(at(j)).angleTo(at(j+2).sub(at(j+1)))*180/Math.PI;
      if(k>=2&&k<=wait+35){
        assert.ok(head.angleTo(pose[Joint.Head].rotation)<.11,'head snap T'+i);
        assert.ok(front(Joint.Chest).angleTo(front(Joint.Head))<1,'neck twist T'+i);
      }
      head=pose[Joint.Head].rotation.clone();
      f.push({a:p.actionId,release:p.actionFlags&2,hip:at(Joint.Hip).y,ball:ball.y,
        chest:front(Joint.Chest),pivot:gap(7),step:gap(14),turn:flex(5),drive:flex(12)});
    }
    assert.equal(f[2].a,A.PumpFake);
    assert.equal(f[wait].a,A.ShotGather);
    assert.ok(f[wait+51].release);
    for(let i=15;i<=wait+17;i++)assert.ok(Math.abs(f[i].pivot)<.01,'pivot off floor '+i);
    for(let i=wait+17;i<=wait+30;i++)assert.ok(Math.abs(f[i].step)<.01,'lost second plant '+i);
    if(wait===24)return;
    for(const i of [15,58]){
      assert.ok(f[i].ball-f[33].ball>.85);
      assert.ok(f[i].chest.angleTo(f[33].chest)>1.35);
    }
    assert.ok(f[33].turn-f[52].turn>22&&f[52].hip-f[33].hip>.15);
    assert.ok(f[43].step>.07&&f[76].step>.09);
    assert.ok(f[81].drive>95&&f[96].drive<30&&f[96].hip-f[81].hip>.4);
    assert.ok(f[96].step>.04&&f[96].pivot>.04);
  });
}
