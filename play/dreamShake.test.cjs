const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {createPostTurn} from './actions/postTurn';
    export {Quaternion} from 'three';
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

test('only an established backdown sells a fake and an interruption cancels it',()=>{
  const {createPostTurn,Quaternion}=mod.exports;
  for(const [actionId,ticks,expected] of [
    [A.PostBackDown,11,false],[A.PostBackDown,12,true],[A.ElbowSeal,18,false]
  ]){
    const turn=createPostTurn(),s={owner:0,phase:1};
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const p={index:0,z:0,actionId,actionAge:ticks/60,actionPhase:0,hold:0,faceX:0,faceY:1};
    const step=()=>turn(s,p,pose,1/60);
    step();
    Object.assign(p,{actionId:A.Fadeaway,scoreStyle:4,actionAge:0});
    for(let t=0;t<=15;t++){
      p.hold=t/60;
      const phase=step();
      if(t===15)assert.equal(phase.show,Number(expected));
    }
    s.owner=1;
    assert.equal(step(),undefined);
    s.owner=0;
    assert.equal(step(),undefined);
  }
});


// Seed 1, human slot zero. Back down outside hook range for twelve
// ticks or longer, then hold shoot. The fake belongs to the grounded
// pickup. It cannot steal time from release or the live pivot.
for(const [id,press,release] of [[8,259,307],[50,372,424]]){
  test('60 Hz Dream Shake sells high, ducks and releases once for '+id,async()=>{
    const sim=new WasmSimClient();
    sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
    assert(sim.mod._sim_init());
    sim.startMatch(1,false,300,3,false,[id,10,7,11,21,24]);
    sim.setFirstStep(true);
    const cam=new CourtCamera(),ball=v();
    cam.setCameraMode('broadcast');
    cam.resize(960,540);
    let cast,held=0,previous,peak=-Infinity,low=Infinity,highHip,lowHip;
    const post=1<<17;
    for(let t=1;t<=release+2;t++){
      const k=t-press,run=t>100&&t<=(id===8?230:300);
      const next=run?16:t<=100||k>=40?0:k<0?post:post|1;
      const curve=id===50&&run;
      const s=sim.stepRaw({
        moveX:t<=100||k>=0?0:curve&&t>275?.7:1,moveY:curve?(t<=275?.44:-.69):0,
        rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
        held:next,pressed:next&~held,released:held&~next,chord:0,
        analog:true,keyboard:false,teamSize:3,dt:1/60
      });
      held=next;
      if(k< -60)continue;
      cast??=createPerformance(s,()=>({}));
      cast.sample(cam,s,s.live,ball);
      const {frame:{pose,origin},b:{unit}}=cast.actors[0];
      const y=j=>(pose[j].at.y+origin.y)*unit;
      const face=pose[Joint.Head].rotation;
      if(k===-1)assert.equal(s.players[0].actionId,A.PostBackDown);
      if(k>=0&&k<=23){
        assert.equal(s.players[0].actionId,A.Fadeaway);
        assert.ok(face.angleTo(previous)<.13,'head snapped at '+t);
        if(k>=11){
          for(const j of [19,38]){
            const gap=Math.min(...pose.slice(j,j+19).map(q=>q.at.clone().add(origin).multiplyScalar(unit).distanceTo(ball)));
            assert.ok(gap<.18,'lost grip at '+t);
          }
        }
        const gap=j=>y(j)-unit*soleHeight(-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y));
        assert.ok(Math.min(gap(Joint.LFoot),gap(Joint.RFoot))<.025,'early lift at '+t);
        if(k<=16)peak=Math.max(peak,ball.y-y(Joint.Head));
        if(k>=20)low=Math.min(low,ball.y-y(Joint.Head));
        if(k===15)highHip=y(Joint.Hip);
        if(k===21)lowHip=y(Joint.Hip);
      }
      previous=face.clone();
      if(k>=0&&t<=release)assert.equal(!!(s.players[0].actionFlags&2),t===release,'release at '+t);
    }
    assert.ok(peak>-.03&&peak-low>.4&&highHip-lowHip>.045,'missing fake and reload');
  });
}
