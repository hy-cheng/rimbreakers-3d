const {test}=require('node:test');
const assert=require('node:assert/strict');
// Sample the real effect at 60 Hz. No WebGL, arena or game is needed.
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export * from './gearBall';
export {Scene,Vector3} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createGearBall,ballLook,recipes,Scene,Vector3}=mod.exports;

const shot={id:'towerShot',slot:1,tier:2,age:0,duration:Infinity,phase:'shot',serial:5};
function setup(t){
  const scene=new Scene(),fx=createGearBall(scene),mesh=scene.children[0];
  t.after(()=>fx.dispose());
  const u=mesh.material.uniforms,path=u.path.value;
  const play=(tick,at,cues,{reduced=false,phase=4}={})=>
    fx.sample({live:5+tick/60,phase},[],new Vector3(...at),cues,reduced);
  const tail=()=>path.reduce((n,p)=>Math.max(n,p.distanceTo(path[0])),0);
  return {scene,fx,mesh,u,path,play,tail};
}
const along=k=>[k*.12,2,0];

test('the first shot tick is already burning and each tier burns more',t=>{
  const {mesh,u,play,fx,tail}=setup(t),seen=[];
  for(const tier of [1,2,3]){
    fx.reset();
    play(0,[0,1,0],[{...shot,tier}],{phase:1});
    assert(mesh.visible);assert(u.alpha.value>.8);assert(u.life.value>5);
    assert.equal(tail(),0);
    for(let k=1;k<=20;k++)play(k,along(k),[{...shot,tier,age:k}]);
    seen.push([u.count.value,u.life.value,u.width.value,u.embers.value,u.pull.value*u.life.value]);
  }
  for(let i=0;i<5;i++)assert(seen[0][i]<seen[1][i]&&seen[1][i]<seen[2][i],'measure '+i);
});

test('history stays in world space at 30, 60 and 120 Hz and on repeated draws',t=>{
  const {path,play,fx}=setup(t);
  for(const step of [2,1,.5]){
    fx.reset();
    for(let k=0;k<=20;k+=step){play(k,along(k),[{...shot,age:k}]);play(k,along(k),[{...shot,age:k}]);}
    for(let i=0;i<=20;i++)assert(Math.abs(path[i].x-(20-i)*.12)<1e-5,step+' tick '+i);
  }
});

test('a teleport, new owner, new serial or rewind never drags the old trail',t=>{
  const {mesh,path,play,fx,tail}=setup(t);
  const warm=()=>{fx.reset();for(let k=0;k<=12;k++)play(k,along(k),[{...shot,age:k}]);assert(tail()>1);};
  const cases=[
    [13,[9,1,3],{...shot,age:13}],
    [13,along(13),{...shot,slot:4,age:0}],
    [13,along(13),{...shot,serial:6,age:0}],
    [13,along(13),{...shot,phase:'pass',id:'ghostPass',age:0}],
    [5,along(5),{...shot,age:5}],
    [40,along(13),{...shot,age:40}],
  ];
  for(const [tick,at,cue] of cases){
    warm();play(tick,at,[cue]);
    assert(mesh.visible);assert.equal(tail(),0);
    assert(path[0].distanceTo(new Vector3(...at))<1e-5);
  }
});

test('the release tail fades in six ticks and dies on a relocated ball',t=>{
  const {mesh,u,play,fx}=setup(t),alpha=[];
  for(let k=0;k<20;k++)play(k,along(k),[{...shot,age:k}]);
  for(let k=20;k<27;k++){play(k,along(k),[{...shot,age:k,duration:26}]);alpha.push(mesh.visible?u.alpha.value:0);}
  for(let i=1;i<alpha.length;i++)assert(alpha[i]<alpha[i-1]);
  assert.equal(alpha.at(-1),0);
  fx.reset();
  for(let k=0;k<22;k++)play(k,along(k),[{...shot,age:k,duration:k<20?Infinity:26}]);
  for(let k=22;k<26;k++){play(k,[-8,1,2],[{...shot,age:k,duration:26}]);assert(!mesh.visible);}
  play(27,[-8,1,2],[{...shot,age:0,serial:6}]);
  assert(mesh.visible);
});

test('the strongest live bonus wins without restarting the shared fire',t=>{
  const {u,play,tail}=setup(t),strong={...shot,id:'snipers',tier:3,serial:9};
  for(let k=0;k<12;k++)play(k,along(k),[{...shot,age:k}]);
  play(12,along(12),[{...shot,age:12},{...strong,age:0}]);
  assert.equal(u.count.value,recipes.fire.tiers[2].count);assert(tail()>1);
  play(13,along(13),[{...strong,age:13,duration:16},{...shot,slot:2,tier:1,serial:12,age:0}]);
  assert.equal(u.count.value,recipes.fire.tiers[0].count);assert.equal(tail(),0);
});

test('each pass keeps its own physical effect',t=>{
  const {mesh,u,play,fx}=setup(t),modes=new Set();
  for(const [id,look] of [['ghostPass','vapor'],['airMail','condensation'],['rollGod','slipstream'],['outlet','slipstream']]){
    assert.equal(ballLook({id,phase:'pass'}),look);
    fx.reset();
    for(let k=0;k<8;k++)play(k,along(k),[{...shot,id,phase:'pass',age:k}],{phase:3});
    assert(mesh.visible);assert.equal(u.mode.value,recipes[look].mode);modes.add(u.mode.value);
  }
  assert.equal(modes.size,3);
  assert.equal(ballLook({id:'ghostPass',phase:'trigger'}),undefined);
});

test('reduced motion, unrelated cues and disposal leave nothing on the court',()=>{
  const scene=new Scene(),fx=createGearBall(scene),mesh=scene.children[0];
  const play=(k,cues,reduced)=>fx.sample({live:k/60,phase:4},[],new Vector3(...along(k)),cues,reduced);
  play(0,[shot],true);assert(!mesh.visible);
  play(1,[shot],false);assert(mesh.visible);
  play(2,[shot],true);assert(!mesh.visible);
  play(3,[shot],false);assert(mesh.visible);
  play(4,[{...shot,phase:'post'}],false);assert(!mesh.visible);
  const g=mesh.geometry;
  assert(g.index.count/3*g.instanceCount<15000);
  let freed=0;
  mesh.geometry.addEventListener('dispose',()=>freed++);mesh.material.addEventListener('dispose',()=>freed++);
  fx.dispose();assert.equal(freed,2);assert.equal(scene.children.length,0);
});

test('every uniform stays finite through a full held shot and flight',t=>{
  const {u,play}=setup(t);
  for(let k=0;k<80;k++){
    const s=Math.max(0,k-26)/60,at=k<26?[0,1+k*.05,0]:[7.2*s,2.3+5.6*s-4.9*s*s,0];
    play(k,at,[{...shot,tier:3,age:k}],{phase:k<26?1:4});
    for(const [name,{value}] of Object.entries(u))
      for(const n of typeof value==='number'?[value]:[value].flat().flatMap(v=>v.toArray()))assert(Number.isFinite(n),name+' '+k);
    assert(Math.abs(u.wake.value.length()-1)<1e-6);
  }
});

test('a climbing crown survives a shot straight down the lens and grows by tier',t=>{
  const {u,play,fx,mesh}=setup(t),tall=[];
  const limits=mesh.geometry.attributes.part,licks=[];
  for(let i=0;i<limits.count;i++)if(limits.getX(i)>2.1&&limits.getX(i)<2.5)licks.push(limits.getY(i));
  for(const tier of [1,2,3]){
    fx.reset();
    let low=Infinity;
    // Rise, apex and fall, all directly away along z.
    for(let k=0;k<=70;k++){
      const s=k/60;
      play(k,[0,2.3+5.6*s-4.9*s*s,-7.2*s],[{...shot,tier,age:k}]);
      assert(mesh.visible);
      assert(licks.length>=u.crown.value.x&&u.crown.value.x>=3);
      low=Math.min(low,u.crown.value.y);
    }
    tall.push([u.crown.value.x,low]);
  }
  assert(tall[0][1]>1.2,'the smallest flame clears the leather');
  for(let i=0;i<2;i++)assert(tall[0][i]<tall[1][i]&&tall[1][i]<tall[2][i],'crown '+i);
});

test('passes never grow a flame crown and Ghost Pass starts at its thickest',t=>{
  const {u,play,fx}=setup(t);
  for(const id of ['ghostPass','airMail','outlet']){
    fx.reset();
    const alpha=[];
    for(let k=0;k<24;k++){
      play(k,along(k),[{...shot,id,tier:3,phase:'pass',age:k}],{phase:3});
      assert.equal(u.crown.value.x,0);alpha.push(u.alpha.value);
    }
    if(id==='ghostPass'){
      for(let k=0;k<6;k++)assert(alpha[k]>1.5*alpha[20],'early tick '+k);
      assert.equal(alpha[20],recipes.vapor.tiers[2].alpha);
    }else assert(alpha.every(a=>a===alpha[0]));
  }
});
