const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createBallSmear} from './ballSmear';
  export {gameBallRadius as radius} from './height';
  export {PlayPhase as P,EWebAction as A} from '../../sim/types';
  export {PerspectiveCamera,Scene,Vector2,Vector3 as V} from 'three';
`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createBallSmear,radius,P,A,PerspectiveCamera,Scene,Vector2,V}=mod.exports;

function fixture(){
  const scene=new Scene(),media={matches:false},trail=createBallSmear(scene,media),quad=scene.children[0];
  const lens=new PerspectiveCamera(40,16/9,.1,100);
  lens.position.z=7;
  lens.updateMatrixWorld();
  const cam={mode:'2k',getCameraMode(){return this.mode;},lens};
  const frame={pose:Array.from({length:19},()=>({at:new V(0,2,0)})),origin:new V()};
  const shutter=new Vector2();
  const draw=(opacity=1)=>trail.prepare(cam,opacity,shutter);
  function sample(t,x,options={},y=0,z=0){
    const players=(options.players??[{x:0,y:0},{x:0,y:0}]).map(p=>({actionId:A.Dribble,...p}));
    trail.sample(cam,{live:t/60,phase:P.Carry,owner:0,...options,players},
      new V(x,y,z),frame,1);
    return draw();
  }
  return {draw,sample,media,frame,trail,scene,quad,cam,shutter,u:quad.material.uniforms};
}
test('seams soften along the actual stroke and recover on a stop, cut or hidden ball',()=>{
  const {sample,frame,shutter,cam,u,draw}=fixture();
  frame.throughLegs=true;
  sample(1,0,{},.8);
  sample(2,.11,{},.69);
  assert.ok(shutter.x<0&&shutter.y>0);
  assert.ok(shutter.length()>.35&&shutter.length()<.67);
  assert.ok(shutter.clone().normalize().dot(u.axis.value)>.9999);
  draw(0);
  assert.equal(shutter.length(),0);
  draw();
  assert.ok(shutter.length()>.35);
  cam.mode='sideline';
  draw();
  assert.equal(shutter.length(),0);
  sample(3,.24,{},.59);
  sample(4,.36,{},.55);
  assert.ok(shutter.length()>.1);
  sample(5,.36,{},.55);
  assert.equal(shutter.length(),0);
});
test('a fast free ball leaves one depth-tested exposure and keeps the gear opacity on redraw',()=>{
  const {sample,draw,u,quad,trail,scene}=fixture();
  assert.equal(sample(1,0),1);
  assert.equal(sample(2,radius*1.7),.5);
  assert.ok(quad.visible&&quad.material.depthTest&&!quad.material.depthWrite&&!quad.material.toneMapped);
  assert.ok(u.axis.value.x<-.999&&Math.abs(u.axis.value.y)<1e-5);
  assert.ok(Math.abs(u.span.value-1.7)<1e-5);
  const gain=u.gain.value;
  for(let i=0;i<3;i++){
    assert.equal(draw(.4),.2);
    assert.equal(u.gain.value,gain*.4);
  }
  assert.equal(draw(0),0);
  assert.equal(quad.visible,false);
  assert.equal(sample(3,radius*1.85),1);
  trail.dispose();
  assert.equal(scene.children.length,0);
});
test('the short stick stroke gets a lighter exposure than a full-speed crossover',()=>{
  for(const side of ['L','R']){
    const {sample,quad,u}=fixture();
    const actionId=side==='L'?A.Crossover_L:A.Crossover_R;
    const input={players:[{x:0,y:0,actionId,pose:'OB_DoubleCross_'+side}]};
    sample(1,0);
    sample(2,.05,input);
    assert.equal(quad.visible,false);
    sample(3,.15,input);
    assert.ok(quad.visible&&u.gain.value>.20&&u.gain.value<.45);
    sample(4,.35,input);
    assert.ok(u.gain.value>.7);
    sample(5,.45);
    assert.equal(quad.visible,false);
  }
});
test('through-leg strokes read at walking speed while ordinary bounces and catching fingers stay clean',()=>{
  const {sample,frame,u,quad}=fixture();
  sample(1,0);
  sample(2,.1);
  assert.equal(quad.visible,false,'ordinary dribble');
  frame.throughLegs=true;
  sample(3,.2);
  assert.ok(quad.visible&&u.gain.value>.7&&u.span.value>.75,'short visible release either side of the shin');
  sample(4,.44);
  assert.ok(u.gain.value>.86&&u.span.value<=2.2);
  frame.pose[10].at.set(.62,radius+.008,0);
  sample(5,.62);
  assert.equal(quad.visible,false,'back in the hand');
  frame.pose[10].at.set(0,2,0);
  sample(6,.63);
  assert.equal(quad.visible,false,'a stationary split has no trail');
  sample(7,.72,{},radius);
  sample(8,.72,{},radius+.11);
  assert.ok(quad.visible&&u.span.value<=.11/radius+.001,'shutter stops at the floor');
});
test('a pan, runner translation, approaching the lens and a held ball produce no false trail',()=>{
  const {cam,frame,sample,quad}=fixture();
  sample(1,0);
  cam.lens.position.x=2;cam.lens.updateMatrixWorld();
  sample(2,0);
  assert.equal(quad.visible,false);
  cam.lens.position.x=0;cam.lens.updateMatrixWorld();
  sample(3,0,{},0,.25);
  assert.equal(quad.visible,false);
  sample(4,.25,{players:[{x:.25,y:0}]},0,.25);
  assert.equal(quad.visible,false);
  frame.pose[10].at.set(.48,radius+.008,.25);
  sample(5,.48,{players:[{x:.25,y:0}]},0,.25);
  assert.equal(quad.visible,false);
  frame.pose.push({at:new V(.72,radius+.006,.25)});
  sample(6,.72,{players:[{x:.25,y:0}]},0,.25);
  assert.equal(quad.visible,false);
});
test('possession, impact, pauses, cuts, seeks and reduced motion clear the exposure',()=>{
  for(const event of [{owner:1},{phase:P.Pass},{freeze:1},{rimHit:true},{paused:true},
    {blocked:true},{stop:1},{oop:true},{ultimate:true},{players:[{x:0,y:0,air:1}]},
    ...[A.ShotGather,A.PassChest,A.CatchBall].map(actionId=>({players:[{x:0,y:0,actionId}]}))]){
    const {sample,quad}=fixture();
    sample(1,0);sample(2,.24);
    assert.ok(quad.visible);
    sample(3,.48,event);
    assert.equal(quad.visible,false);
    sample(4,.72);
    assert.equal(quad.visible,false);
  }
  const {cam,sample,quad,media,trail}=fixture();
  sample(1,0);
  for(const [t,x] of [[3,.24],[2,0],[3,.76],[4,.25]]){
    sample(t,x);
    assert.equal(quad.visible,false);
  }
  cam.mode='sideline';
  assert.equal(sample(5,.49),1);
  assert.ok(sample(6,.73)<1);
  media.matches=true;
  assert.equal(sample(7,.97),1);
  media.matches=false;
  assert.equal(sample(8,1.21),1);
  assert.ok(sample(9,1.45)<1);
  trail.reset();
  assert.equal(quad.visible,false);
});
test('fractional playback shortens the stroke and repeated draws preserve its direction',()=>{
  const {sample,u,draw,quad}=fixture();
  sample(1,0);
  sample(2,.25);
  const first=u.span.value;
  sample(2.6,.4);
  assert.ok(quad.visible&&u.span.value<first);
  const fraction=u.span.value;
  draw();sample(2.6,.4);
  assert.equal(u.span.value,fraction);
  sample(3.6,.18);
  assert.ok(u.axis.value.x>.999);
});
