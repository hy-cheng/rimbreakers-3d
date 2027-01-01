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
  const pass=createPlayerMotion(scene),blur=scene.getObjectByName('Player motion blur');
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
    const m={age,id:1,owner:0,kind:'dunk',dunk:true,strength:1,power:1,launchAge:age,hitAge:-1,landAge:-1,...opts};
    frame.origin.x=x/actors[0].b.unit;
    pass.sample(m,actors);pass.prepare(renderer,camera,m,actors);
    return blur.visible;
  }
  return {...s,pass,blur,renderer,original,sample,camera};
}

test('only the moving player is rendered into the blur, behind solid figures',()=>{
  const {blur,pass,renderer,original,other,hidden,sample,scene}=rig();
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
  pass.dispose();
  assert.ok(!scene.getObjectByName('Player motion blur'));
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

// Run at 6 m/s and measure the exposed chest travel in metres.
function run(kind,ticks,opts={},r=rig()){
  let seen=false;
  for(let i=0;i<=ticks;i++)seen=r.sample(i,i*.1,{kind,...opts});
  const {rect,track,gain,taps}=r.blur.material.uniforms;
  const q=track.value[1],sx=r.camera.projectionMatrix.elements[0]/6;
  return {...r,seen,travel:q.z*2*rect.value.z/sx,gain:gain.value,taps:taps.value,rect:rect.value,sx,q};
}
test('defensive Ultimates trail farther and stronger than offense while ordinary dunks stay unchanged',()=>{
  const near=(a,b,e)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
  const dunk=run('dunk',12),ult=run('death',12),stop=run('ultimate',12,{defense:true,dunk:false});
  assert.ok(dunk.seen&&ult.seen&&stop.seen);
  near(dunk.travel,.4*.92,.015);near(ult.travel,.6*.92,.03);near(stop.travel,1*.92,.03);
  near(dunk.gain,.4,1e-6);assert.equal(dunk.taps,10);
  assert.equal(ult.taps,15);near(ult.gain,.42,1e-6);
  assert.equal(stop.taps,25);near(stop.gain,.70,1e-6);
  // Spacing between blur taps must not grow, or the body repeats.
  for(const trail of [ult,stop])assert.ok(trail.travel/trail.taps<=dunk.travel/dunk.taps*1.01);
  // The whole tail stays inside the crop with room for the body.
  assert.ok((ult.q.x+.4*ult.q.z-ult.q.z)*2*ult.rect.z/ult.sx>.45);
  assert.equal(ult.renderer.draws,11,'one small player render per drawn tick');
  for(const kind of ['between','under','shake','stepback','ultimate'])
    assert.equal(run(kind,12,{dunk:false}).taps,15,kind);
});

test('Ultimate trails span takeoff and rebuild after a cut without streaking',()=>{
  const r=run('death',10,{launchAge:-1});
  assert.ok(r.seen);
  assert.ok(r.sample(11,1.1,{kind:'death',launchAge:0}));
  r.pass.reset();
  assert.equal(r.sample(12,-1,{kind:'death'}),false,'camera cut');
  assert.equal(r.sample(13,-.9,{kind:'death'}),false);
  assert.equal(r.sample(14,-.8,{kind:'death'}),true);
  assert.equal(r.sample(3,-.7,{kind:'death'}),false,'rewind');
  assert.equal(run('dunk',10,{launchAge:-1}).seen,false);
  assert.equal(run('death',10,{reduced:true}).seen,false);
});

test('a still Ultimate has no trail and a whipping hand cannot streak past the body',()=>{
  const r=rig();
  for(let i=0;i<12;i++)assert.equal(r.sample(i,0,{kind:'shake'}),false);
  for(let i=0;i<12;i++){
    r.frame.pose[J.RPalm].at.x=i*10;
    r.sample(12+i,0,{kind:'shake'});
  }
  const {track,rect}=r.blur.material.uniforms,sx=r.camera.projectionMatrix.elements[0]/6;
  assert.ok(r.blur.visible);
  assert.ok(track.value[3].z*2*rect.value.z/sx<=.5501);
});

test('the Ultimate trail eases out after contact, landing or a lost play',()=>{
  for(const ending of [i=>({hitAge:i}),i=>({landAge:i}),i=>({power:1-i/6})]){
    const r=run('death',12);
    let gain=r.gain+1e-9;
    for(let i=0;i<6;i++){
      assert.equal(r.sample(13+i,1.3+i*.1,{kind:'death',...ending(i)}),true);
      assert.ok(r.blur.material.uniforms.gain.value<=gain);
      gain=r.blur.material.uniforms.gain.value;
    }
    assert.ok(gain<.11);
    assert.equal(r.sample(19,1.9,{kind:'death',...ending(6)}),false);
  }
});

test('joining after a strike never flashes a trail',()=>{
  const r=rig();
  for(let i=0;i<9;i++)assert.equal(r.sample(i,i*.1,{kind:'ultimate',dunk:false,hitAge:i}),false);
  assert.equal(r.renderer.draws,0);
});

test('playback has no activation flame or heat object',()=>{
  const {scene,sample}=rig(),before=scene.children.length;
  for(let i=0;i<=14;i++)sample(i,.04*i,{kind:'death',launchAge:-1});
  assert.equal(scene.children.length,before);
  assert.ok(!scene.getObjectByName('Activation heat'));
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

test('a moving boost can trail the first stride, idle or sustained buffs stay clear',()=>{
  for(const name of ['Overdrive','Second Wind']){
    const r=rig(),still=rig();
    for(let i=0;i<=25;i++){
      const m={kind:'ultimate',dunk:false,name,hitAge:i};
      assert.equal(still.sample(i,0,m),false);
      assert.equal(r.sample(i,.1*i,m),i>=2&&i<24);
    }
  }
});

test('Ultimate exposure builds over the first four moving samples',()=>{
  const r=rig();
  const gain=[];
  for(let i=0;i<8;i++){
    const drew=r.sample(i,i*.14,{kind:'death'});
    gain.push(drew?r.blur.material.uniforms.gain.value:0);
  }
  assert.ok(gain[2]>0&&gain[2]<.15);
  for(let i=3;i<=5;i++)assert.ok(gain[i]>gain[i-1]);
  assert.ok(Math.abs(gain[5]-gain[7])<.00001);
});

function dash(count=2){
  const r=rig(),models=[r.actors[0]];
  while(models.length<count){
    const s=stage();r.scene.add(s.actors[0].model.group);models.push(s.actors[0]);
  }
  const drawn=[];
  r.renderer.render=scene=>{
    const seen=scene.children.filter(o=>o.visible&&o!==r.light);
    assert.equal(seen.length,1,'only one athlete in the blur');
    drawn.push(models.findIndex(a=>a.model.group===seen[0]));
  };
  function tick(t,x,m,state={}){
    for(const a of models)a.frame.origin.x=x/a.b.unit;
    r.pass.sample(m,models,{live:t/60,phase:P.Carry,players:[],...state});
    r.pass.prepare(r.renderer,r.camera,m,models);
    return r.blur.visible;
  }
  return {...r,models,drawn,tick,gain:()=>r.blur.material.uniforms.gain.value};
}
const moment=(age,opts={})=>({age,id:1,owner:0,kind:'death',dunk:true,strength:1,power:1,launchAge:age,hitAge:-1,landAge:-1,...opts});

test('a Blow-By trails only the cued player for .4 seconds on either team',()=>{
  for(const player of [0,4]){
    const r=dash(6),run=t=>r.tick(t,(t-30)*.1);
    for(let t=0;t<20;t++)assert.equal(run(t),false,'uncued sprint');
    // A second success after the first must start with a clean history.
    for(const start of [20,46]){
      r.drawn.length=0;
      r.pass.blowBy(player);
      const gains=[];
      for(let t=start;t<start+26;t++)gains.push(run(t)?r.gain():0);
      const on=gains.map((g,i)=>g>0?i+1:0).filter(Boolean);
      assert.equal(on[0],3);assert.equal(on.at(-1),23);assert.equal(on.length,21);
      assert.ok(r.drawn.length===21&&r.drawn.every(i=>i===player));
      const peak=Math.max(...gains),top=gains.indexOf(peak);
      assert.ok(peak>.2&&peak<=.3+1e-9,`${peak}`);
      assert.ok(gains[2]<peak*.3&&gains[22]<peak*.1,'soft ends');
      for(let i=3;i<23;i++)assert.ok(i<=top?gains[i]>=gains[i-1]:gains[i]<=gains[i-1]+1e-9);
      assert.ok(r.blur.material.depthTest);
    }
  }
});

test('a Blow-By needs body travel and ignores camera pans and dribbling hands',()=>{
  const r=dash();
  r.tick(0,0);r.pass.blowBy(0);
  for(let t=1;t<24;t++){
    r.camera.position.x=t*.1;r.camera.updateMatrixWorld(true);
    r.frame.pose[J.RPalm].at.x=t%2*20;
    assert.equal(r.tick(t,0),false);
  }
});

test('redraws and pauses hold a Blow-By without spending it',()=>{
  const r=dash();
  r.tick(0,0);r.pass.blowBy(1);
  for(let t=1;t<=8;t++)r.tick(t,t*.1);
  const gain=r.gain();
  for(let i=0;i<40;i++){
    assert.equal(r.tick(8,.8),true);
    assert.equal(r.tick(8,.8,undefined,{paused:true}),true);
    assert.equal(r.gain(),gain);
  }
  for(let t=9;t<=23;t++)assert.equal(r.tick(t,t*.1),true);
  assert.equal(r.tick(24,2.4),false);
});

test('reset, rewind, seek, teleport and dead play end a Blow-By for good',()=>{
  for(const [name,cut] of Object.entries({
    reset:r=>{r.pass.reset();return 9;},rewind:r=>{r.tick(4,.9);return 5;},
    seek:r=>{r.tick(20,.9);return 21;},teleport:r=>{r.tick(9,3);return 10;},
    inbound:r=>{r.tick(9,.9,undefined,{phase:P.Inbound});return 10;},
    final:r=>{r.tick(8,.8,undefined,{phase:P.Final});return 9;},
  })){
    const r=dash();
    r.tick(0,0);r.pass.blowBy(0);
    for(let t=1;t<=8;t++)r.tick(t,t*.1);
    assert.ok(r.blur.visible,name);
    const next=cut(r);
    assert.equal(r.blur.visible,false,name);
    for(let i=0;i<30;i++)assert.equal(r.tick(next+i,1+i*.1),false,name);
  }
  const r=dash();
  r.tick(40,0);r.pass.blowBy(0);
  for(let t=10;t<30;t++)assert.equal(r.tick(t,t*.1),false,'rewind before the first sample');
});

test('reduced motion ignores the Blow-By cue',t=>{
  const original=globalThis.matchMedia;
  t.after(()=>{if(original)globalThis.matchMedia=original;else delete globalThis.matchMedia;});
  globalThis.matchMedia=()=>({matches:true});
  const r=dash();
  r.pass.blowBy(0);
  for(let t=0;t<24;t++)assert.equal(r.tick(t,t*.1),false);
  assert.equal(r.drawn.length,0);
});

test('an Ultimate or drawn dunk replaces a Blow-By with its unchanged trail',()=>{
  for(const kind of ['death','dunk']){
    const base=dash(),cued=dash();
    for(const r of [base,cued]){
      r.tick(0,0);
      if(r===cued)r.pass.blowBy(1);
      for(let t=1;t<=8;t++)r.tick(t,t*.1);
    }
    assert.ok(cued.blur.visible);
    for(let t=9;t<=30;t++){
      const m=moment(t-9,{kind,power:t<18?1:0});
      const a=base.tick(t,t*.1,m),b=cued.tick(t,t*.1,m);
      // The Blow-By holds until an ordinary dunk has a trail to draw.
      if(kind==='dunk'&&t<11)continue;
      assert.equal(b,a);
      assert.equal(a,t>=11&&t<18);
      if(a){
        assert.equal(cued.drawn.at(-1),0);
        const p=base.blur.material.uniforms,q=cued.blur.material.uniforms;
        for(const key of ['gain','taps','track','rect'])assert.deepEqual(q[key].value,p[key].value);
      }
    }
  }
  const r=dash();
  r.tick(0,0,moment(0));r.pass.blowBy(1);
  for(let t=1;t<24;t++)r.tick(t,t*.1,moment(t));
  assert.ok(r.drawn.length&&r.drawn.every(i=>i===0),'cue during an Ultimate');
});

test('a weak layup moment leaves the Blow-By trail alone',()=>{
  const r=dash();
  r.tick(0,0);r.pass.blowBy(1);
  for(let t=1;t<=23;t++)assert.equal(r.tick(t,t*.1,moment(t,{kind:'layup',dunk:false,strength:.05})),t>=3);
  assert.ok(r.drawn.every(i=>i===1));
});
