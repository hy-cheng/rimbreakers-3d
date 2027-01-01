const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createMomentFloor} from './momentFloor';
  export {createMomentClock} from './momentClock';
  export {createPerformance} from './performance';
  export {dreamShakeUltimate} from './actions/dreamShakeUltimate';
  export {gameAthlete} from './size';
  export {Joint,v} from '../toon/mesh';
  export {soleHeight} from '../toon/shoes';
  export {CourtCamera} from '../court';
  export {WasmSimClient} from '../../sim/wasmClient';
  export {Vector3} from 'three';`},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false,logLevel:'silent'});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createMomentFloor,createMomentClock,createPerformance,dreamShakeUltimate,gameAthlete,Joint,v,soleHeight,
  CourtCamera,WasmSimClient,Vector3}=mod.exports;

// The uploaded instances, exactly as the GPU reads them.
function marks({mesh}){
  if(!mesh.visible)return [];
  const {slip,wear}=mesh.geometry.attributes;
  return Array.from({length:mesh.geometry.instanceCount},(_,i)=>{
    const [ax,az,bx,bz]=slip.array.slice(i*4,i*4+4),[born,life,alpha,seed]=wear.array.slice(i*4,i*4+4);
    for(const n of [ax,az,bx,bz,born,life,alpha,seed])assert.ok(Number.isFinite(n));
    const length=Math.hypot(bx-ax,bz-az);
    assert.ok(length>.02&&length<.52,'length '+length);
    assert.ok(alpha>0&&alpha<=.6);
    return {ax,az,bx,bz,x:(ax+bx)/2,z:(az+bz)/2,born,life,alpha,seed,length};
  });
}
const uploads=({mesh})=>mesh.geometry.attributes.slip.version;
const near=(list,x,z,r=.2)=>list.some(p=>Math.hypot(p.x-x,p.z-z)<r);
const state=(tick,vx=3)=>({live:20+tick/60,courtLen:24,courtWid:14,players:[{vx,vy:0}]});
// Plant, jump on 12, hit on 45. The left shoe lands on 66, the right on 72.
function moment(kind,tick,patch={}){
  const air=(end)=>tick<12||tick>=end?0:Math.sin((tick-11)/(end-11)*Math.PI)*.9;
  const x=Math.min(9.4,7+Math.max(0,tick-12)*.05);
  return {id:4,kind,owner:0,partner:-1,team:0,name:'',strength:1,color:'#FF452E',dunk:true,poster:false,reduced:false,
    age:tick,charge:Math.min(1,tick/12),progress:tick/66,launchAge:tick<12?-1:tick-12,hitAge:tick<45?-1:tick-45,
    landAge:tick<66?-1:tick-66,origin:new Vector3(x,0,0),direction:new Vector3(1,0,0),ball:new Vector3(),focus:new Vector3(),
    power:1,rim:new Vector3(10.5,3.05,0),feet:[new Vector3(x,air(66),-.16),new Vector3(x,air(72)+(tick<12?.3:0),.16)],
    launch:new Vector3(7,0,-.16),landing:new Vector3(9.4,0,-.16),...patch};
}
const run=(f,kind,from,to,patch)=>{for(let i=from;i<=to;i++)f.update(state(i),moment(kind,i,patch));};

test('takeoff and landing marks wait for their shoe, then clear without an idle draw',()=>{
  const f=createMomentFloor();
  assert.equal(f.mesh.visible,false);
  run(f,'death',0,11);
  assert.equal(marks(f).length,0);
  run(f,'death',12,65);
  assert.equal(marks(f).length,1);
  assert.ok(near(marks(f),7,-.16));
  run(f,'death',66,71);
  assert.equal(marks(f).length,2);
  assert.ok(near(marks(f),9.4,-.16)&&!near(marks(f),9.4,.16,.1),'the second shoe is still up');
  run(f,'death',72,90);
  assert.equal(marks(f).length,3);
  assert.ok(near(marks(f),9.4,.16));
  const count=uploads(f);
  for(let i=91;i<500;i++)f.update(state(i),undefined);
  assert.equal(uploads(f),count,'an old mark was uploaded again');
  for(let i=500;i<700;i++)f.update(state(i),undefined);
  assert.equal(f.mesh.visible,false);
});

test('a two-foot jump marks both supports',()=>{
  const f=createMomentFloor();
  for(let i=0;i<=20;i++){
    const m=moment('dunk',i);
    m.feet[1].y=m.feet[0].y;
    f.update(state(i),m);
  }
  assert.equal(marks(f).length,2);
  assert.ok(near(marks(f),7,-.16)&&near(marks(f),7,.16));
});

test('pause, repeated paints and a second court give the same floor',()=>{
  const f=createMomentFloor(),g=createMomentFloor();
  run(f,'death',0,80);
  for(let i=0;i<=80;i++)for(let n=0;n<3;n++)g.update(state(i),moment('death',i));
  assert.deepEqual(marks(g),marks(f));
  const count=uploads(f);
  f.update({...state(80),paused:true},moment('death',80));
  assert.equal(uploads(f),count);
});

test('skipped ticks keep the clock age, and an old beat never appears',()=>{
  const f=createMomentFloor();
  for(const i of [0,6,11,17,40,60,70])f.update(state(i),moment('death',i));
  const list=marks(f);
  assert.ok(near(list,7,-.16)&&near(list,9.4,-.16));
  assert.ok(Math.abs(list[0].born-(1200+12))<.01);
  const g=createMomentFloor();
  run(g,'death',40,60);
  assert.equal(marks(g).length,0);
});

test('unload, rewind and a long seek clear the floor and cannot replay a contact',()=>{
  for(const [go,at] of [[f=>f.reset(),14],[()=>{},-200],[()=>{},400]]){
    const f=createMomentFloor();
    run(f,'death',0,14);
    assert.equal(marks(f).length,1);
    go(f);
    const s=at===14?state(15):state(at);
    // The observer can still be holding the previous moment.
    f.update(s,moment('death',15));
    assert.equal(marks(f).length,0);
    f.update({...s,live:s.live+1/60},moment('death',16));
    assert.equal(marks(f).length,0);
  }
  // A replay from the start marks its own contacts again.
  const f=createMomentFloor();
  run(f,'death',0,80);run(f,'death',0,80);
  assert.equal(marks(f).length,3);
  f.update(undefined,undefined);
  assert.equal(f.mesh.visible,false);
});

test('a miss leaves lighter landings and never adds a mark, and layups leave none',()=>{
  const made=createMomentFloor(),miss=createMomentFloor(),lay=createMomentFloor();
  run(made,'death',0,80);run(miss,'death',0,80,{hitAge:-1});run(lay,'layup',0,80,{dunk:false,strength:.15});
  assert.equal(marks(miss).length,marks(made).length);
  assert.ok(marks(miss)[1].alpha<marks(made)[1].alpha);
  assert.equal(marks(lay).length,0);
});

test('repeated plays stay inside one fixed buffer',()=>{
  const f=createMomentFloor(),{array}=f.mesh.geometry.attributes.slip;
  let most=0;
  for(let n=0;n<14;n++)for(let i=0;i<90;i++){
    const shift=n*.3-2;
    const m=moment('death',i,{id:n+1});
    for(const p of [...m.feet,m.launch,m.landing])p.z+=shift;
    f.update(state(n*90+i),m);
    most=Math.max(most,marks(f).length);
  }
  assert.ok(most>8&&most<=16);
  assert.equal(f.mesh.geometry.attributes.slip.array,array);
});

test('marks only darken or lift the lit court and stay behind solid objects',()=>{
  const {material,renderOrder}=createMomentFloor().mesh;
  assert.ok(material.depthTest&&!material.depthWrite&&material.transparent&&!material.toneMapped);
  assert.ok(renderOrder<0);
  assert.equal(material.blendSrc,208); // destination color
  assert.equal(material.blendDst,205); // one minus source alpha
  assert.equal(material.blendDstAlpha,201);
});

for(const id of ['mina_takahashi','malik'])for(const hand of [-1,1]){
  test(id+' Dream Shake rubs one spot under the pivot shoe, side '+hand,()=>{
    const f=createMomentFloor(),b=gameAthlete(id),forward=v();
    let planted;
    for(let t=0;t<=95;t++){
      const {pose}=dreamShakeUltimate(b,t,hand);
      const feet=[Joint.LFoot,Joint.RFoot].map(j=>{
        const pitch=-Math.asin(Math.max(-1,Math.min(1,forward.set(0,0,1).applyQuaternion(pose[j].rotation).y)));
        const p=pose[j].at.clone();p.y-=soleHeight(pitch);
        return p.multiplyScalar(b.unit);
      });
      f.update(state(t,0),moment('shake',t,{dunk:false,feet,launchAge:-1,landAge:-1,hitAge:-1}));
      const list=marks(f);
      if(list.length&&!planted){
        planted=true;
        assert.ok(feet.some(p=>p.y<.09&&Math.hypot(p.x-list[0].x,p.z-list[0].z)<.21),'under the shoe');
      }
    }
    assert.ok(planted);
    assert.equal(marks(f).length,1);
  });
}

// Real match, skeleton and event clock. watch runs once per rendered tick.
async function play(from,to,start,watch){
  const sim=new WasmSimClient();
  sim.mod=await (await import('../../../public/sim/rimbreakers_sim.mjs')).default();
  assert.ok(sim.mod._sim_init());
  start(sim);
  const cam=new CourtCamera(),ball=v(),clock=createMomentClock(false);
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast;
  for(let i=0;i<to;i++){
    const s=sim.stepRaw({moveX:0,moveY:0,held:0,pressed:0,released:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
      chord:0,analog:false,keyboard:false,teamSize:3,dt:1/60});
    if(i<from)continue;
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    watch(s,clock.sample(cam,s,cast.actors,ball));
  }
}

test('a real dunk marks the planted shoes and each landing',async()=>{
  const f=createMomentFloor();
  let seen=0,launched=false,landed=false;
  await play(1000,1240,sim=>sim.startMatch(11,true,120,3,false,[50,10,7,11,24,8]),(s,m)=>{
    f.update(s,m);
    const list=marks(f);
    // Every new mark is within a shoe length of a sole or the clock's contact.
    for(const p of list.slice(seen))
      assert.ok([...m.feet,m.launch,m.landing].some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.21));
    if(m?.dunk&&m.launchAge>=0&&!launched){launched=true;assert.ok(near(list,m.launch.x,m.launch.z));}
    if(m?.dunk&&m.landAge>=0&&!landed){landed=true;assert.ok(near(list,m.landing.x,m.landing.z));}
    seen=list.length;
  });
  assert.ok(launched&&landed);
  assert.ok(seen>=2&&seen<=8,'marks '+seen);
});

test('the real stepback leaves one brake under each shoe',async()=>{
  const f=createMomentFloor();
  let brakes,feet;
  await play(4750,4925,sim=>{
    sim.startMatch(1,true,300,3,false,[8,10,7,50,11,24],false,[6,0,0,6,0,0]);sim.setFirstStep(true);
  },(s,m)=>{
    f.update(s,m);
    if(m?.kind!=='stepback'||m.launchAge>=0)return;
    if(m.age<70)assert.equal(marks(f).length,0,'marked an ordinary step');
    if(m.age===95){brakes=marks(f);feet=m.feet.map(p=>p.clone());}
  });
  assert.equal(brakes?.length,2);
  for(const p of feet)assert.ok(near(brakes,p.x,p.z,.25));
});
