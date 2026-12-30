const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {pathToFileURL}=require('node:url');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPlayerMotion} from './playerMotion';
  export {createFootDust} from './footDust';
  export {Joint as J,v} from '../toon/mesh';
  export {soleHeight} from '../toon/shoes';
  export {PlayPhase as P,EWebAction as A} from '../../sim/types';
  export {Group,AmbientLight,Quaternion,Scene,PerspectiveCamera} from 'three';
`},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},bundle:true,platform:'node',write:false});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createPlayerMotion,createFootDust,J,v,soleHeight,P,A,Group,AmbientLight,Quaternion,Scene,PerspectiveCamera}=mod.exports;

function stage(){
  const scene=new Scene(),light=new AmbientLight(),other=new Group(),hidden=new Group();
  const model={group:new Group()},unit=.02;
  scene.add(light,model.group,other,hidden);
  hidden.visible=false;
  const pose=Array.from({length:19},()=>({at:v(0,60,0),rotation:new Quaternion()}));
  pose[J.Head].at.y=91;
  pose[J.Chest].at.y=73;
  pose[J.RArm].at.x=-10;pose[J.LArm].at.x=10;
  pose[J.LFoot].at.set(10,soleHeight(0)+10,0);
  pose[J.RFoot].at.set(-10,soleHeight(0),0);
  const frame={pose,origin:v()};
  const actors=[{model,b:{unit},frame}];
  return {scene,actors,frame,other,hidden,light};
}
function rig(){
  const s=stage(),{scene,actors,frame,light}=s;
  const camera=new PerspectiveCamera(45,16/9,.1,100);
  camera.position.set(0,1,6);camera.updateMatrixWorld(true);
  const pass=createPlayerMotion(scene),blur=scene.getObjectByName('Player motion blur'),heat=scene.getObjectByName('Activation heat');
  const original={};
  const renderer={
    draws:0,target:original,getRenderTarget(){return this.target;},setRenderTarget(t){this.target=t;},
    render(view,lens){
      assert.notEqual(this.target,original);
      assert.notEqual(lens,camera);
      const items=view.children.filter(o=>o.visible);
      assert.equal(items.length,2);
      assert.ok(items.includes(actors[0].model.group)&&items.includes(light));
      this.draws++;
    }
  };
  function sample(age,x,opts={}){
    const m={age,id:1,owner:0,dunk:true,strength:1,power:1,launchAge:age,hitAge:-1,landAge:-1,...opts};
    frame.origin.x=x/actors[0].b.unit;
    pass.sample(m,actors);pass.prepare(renderer,camera,m,actors);
    return blur.visible;
  }
  return {...s,pass,blur,heat,renderer,original,sample,camera};
}

test('only the moving player is rendered into the blur, behind solid figures',()=>{
  const {blur,pass,heat,renderer,original,other,hidden,sample,scene}=rig();
  assert.equal(sample(0,0),false);assert.equal(sample(1,.1),false);
  assert.equal(sample(2,.2),true);
  assert.equal(renderer.draws,1);
  assert.equal(renderer.target,original);
  assert.equal(other.visible,true);assert.equal(hidden.visible,false);
  assert.ok(blur.material.depthTest&&!blur.material.depthWrite);
  const gain=blur.material.uniforms.gain.value;
  assert.ok(gain>0&&gain<=.4);
  for(let n=0;n<5;n++)assert.equal(sample(2,.2),true);
  assert.equal(blur.material.uniforms.gain.value,gain);
  assert.equal(sample(3,.3,{hitAge:0}),false);
  assert.equal(heat.visible,false);
  pass.dispose();
  assert.ok(!scene.getObjectByName('Player motion blur')&&!scene.getObjectByName('Activation heat'));
});

test('the player pass restores visibility and the framebuffer on a render failure',()=>{
  const {renderer,original,other,hidden,sample,blur}=rig();
  sample(0,0);sample(1,.1);
  renderer.render=()=>{throw Error('context lost');};
  assert.throws(()=>sample(2,.2),/context lost/);
  assert.equal(renderer.target,original);
  assert.ok(other.visible&&!hidden.visible&&!blur.visible);
});

test('camera pans, seeks and cuts never generate a body trail',()=>{
  const {sample,camera,renderer,pass,blur,actors}=rig();
  for(let i=0;i<8;i++){
    camera.position.x=i*.2;camera.updateMatrixWorld(true);
    assert.equal(sample(i,0),false);
  }
  assert.equal(renderer.draws,0);
  assert.equal(sample(8,1.4),false,'teleport');
  assert.equal(sample(9,1.5),false);
  assert.equal(sample(10,1.6),true);
  assert.equal(sample(26,1.9),false,'seek');
  assert.equal(sample(4,1.7),false,'rewind');
  assert.equal(sample(5,1.9,{id:2}),false,'new event');
  assert.equal(sample(6,2,{id:2,reduced:true}),false);
  assert.equal(sample(7,2.2,{strength:.15}),false);
  assert.equal(sample(8,2.3,{power:.3}),false);
  pass.sample(undefined,actors);
  assert.equal(blur.visible,false);
});

test('heat is brief and rooted on the back of a newly activated Ultimate',()=>{
  const {sample,heat,pass}=rig();
  const start={activated:true,launchAge:-1};
  for(let i=0;i<=14;i++){
    assert.equal(sample(i,.04*i,start),false);
    assert.equal(heat.visible,i>0&&i<12);
    if(heat.visible){
      assert.ok(heat.position.z<0);
      assert.ok(Math.abs(heat.position.x-.04*i)<1e-7);
      assert.ok(heat.material.uniforms.heat.value>0&&heat.material.uniforms.heat.value<=1);
    }
  }
  for(const flags of [{activated:false},{reduced:true},{launchAge:0}]){
    pass.reset();sample(3,0,{...start,...flags});assert.equal(heat.visible,false);
  }
  pass.reset();assert.equal(heat.visible,false);
});

function skid(reduced=false){
  const {scene,actors,frame}=stage(),dust=createFootDust(scene,reduced);
  const mesh=scene.getObjectByName('Shoe dust');
  function tick(t,vx,change={},state={}){
    const player={index:0,x:0,y:0,z:0,vx,vy:0,actionId:A.Dribble,...change};
    dust.sample({live:t/60,phase:P.Carry,players:[player],...state},actors);
    return mesh.visible;
  }
  return {mesh,dust,frame,tick};
}
test('a hard first step leaves one short wisp at the last loaded sole',()=>{
  const {mesh,tick,frame,dust}=skid();
  for(let i=0;i<4;i++)assert.equal(tick(i,.8+i*.4),false);
  frame.origin.x=8;frame.origin.y=7;
  assert.equal(tick(4,2.4),true);
  const {position,impulse}=mesh.geometry.attributes;
  assert.ok(Math.abs(position.getX(0)+.2)<1e-6);
  assert.ok(Math.abs(position.getZ(0)-.067)<1e-6);
  assert.equal(impulse.getX(0),-1);
  assert.equal(impulse.getZ(0),4);
  const version=impulse.version;
  tick(4,8);tick(5,8,{}, {paused:true});
  assert.equal(mesh.material.uniforms.tick.value,4);
  frame.origin.y=0;
  for(let t=5;t<=27;t++)assert.equal(tick(t,t<10?1:2.7),t<27);
  assert.equal(impulse.version,version,'early second puff');
  for(let t=28;t<=43;t++)tick(t,t<41?1:2.7);
  assert.equal(impulse.getZ(0),41);
  assert.equal(tick(1,2),false,'rewind');
  dust.dispose();assert.equal(mesh.parent,null);
});

test('no dust on coasting, braking, air, discontinuities or reduced motion',()=>{
  for(const [name,run] of Object.entries({
    coast:i=>[3],brake:i=>[5-i*.7],turn:i=>i<2?[3]:[0,{vy:3}],
    air:i=>[1+i*.4,{air:.15,z:.15}],slow:i=>[1+i*.15],
    cut:i=>[1+i*.4,{x:i===3?3:0}],down:i=>[1+i*.4,{down:true}],
    inbound:i=>[1+i*.4,{}, {phase:P.Inbound}],reduced:i=>[1+i*.4],noSupport:i=>[1+i*.4],
  })){
    const {tick,frame}=skid(name==='reduced');
    if(name==='noSupport')frame.origin.y=10;
    for(let i=0;i<=5;i++)assert.equal(tick(i,...run(i)),false,name);
  }
  const {tick}=skid();
  for(let i=0;i<=4;i++)tick(i,1+i*.4);
  assert.equal(tick(60,4),false);
});
