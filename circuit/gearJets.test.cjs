const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearJets} from './gearJets';
export {Joint as J,v} from '../toon/mesh';
export {Scene,Quaternion} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
// Each load resolves the device budget once, like the page does.
function load(window){
  const mod={};
  new Function('module','require','window',outputFiles[0].text)(mod,require,window);
  return mod.exports;
}
const desktop=load(undefined);
const phone=load({innerWidth:390,innerHeight:844,matchMedia:()=>({matches:true}),
  location:{search:''},localStorage:{getItem:()=>null}});
const unit=.02,all=['overdrive','afterburner','diesel','headStart','frequentFlyer','runway','oneWay'];

function court(lib=desktop){
  const {createGearJets,Scene,Quaternion,J,v}=lib;
  const scene=new Scene(),jets=createGearJets(scene),disposed=[];
  const add=scene.add.bind(scene);
  // Three adds several children by calling itself once for each.
  scene.add=(...list)=>{
    if(list.length===1)for(const part of [list[0].geometry,list[0].material])
      part.addEventListener('dispose',()=>disposed.push(part));
    return add(...list);
  };
  function frame(tick,{z=0,vx=0,slot=0,fields={},x=vx*tick/60}={}){
    const players=Array.from({length:6},(_,index)=>({index,team:+(index>2),x:0,y:index,z:0,vx:0,vy:0,faceX:1,faceY:0,air:0}));
    Object.assign(players[slot],{x,z,vx,air:+(z>0)});
    const actors=players.map(p=>{
      const pose=[];
      pose[J.Hip]={at:v(0,55),rotation:new Quaternion()};
      pose[J.LFoot]={at:v(6,4.3),rotation:new Quaternion()};
      pose[J.RFoot]={at:v(-6,4.3),rotation:new Quaternion()};
      return {b:{unit},floor:p,frame:{pose,origin:v(p.x/unit,p.z/unit,p.y/unit)}};
    });
    return {s:{live:20+tick/60,ot:0,phase:4,paused:false,players,...fields},actors};
  }
  function paint({s,actors},cues,reduced=false){
    const before=JSON.stringify([s,actors,cues]);
    jets.sample(s,actors,v(),cues,reduced);
    assert.equal(JSON.stringify([s,actors,cues]),before,'mutated its input');
  }
  const mesh=name=>scene.children.find(m=>m.name===name);
  const fire=()=>mesh('Gear exhaust'),smoke=()=>mesh('Gear smoke');
  const flames=()=>fire()?.visible?fire().geometry.instanceCount:0;
  // Births start above tick zero. An erased puff has no opacity.
  const puffs=()=>{
    const g=smoke()?.geometry;if(!g)return [];
    const {birth,trait}=g.attributes;
    return Array.from({length:birth.count},(_,i)=>i).filter(i=>trait.getX(i)>0)
      .map(i=>({x:birth.getX(i),y:birth.getY(i),z:birth.getZ(i),born:birth.getW(i)}));
  };
  return {scene,jets,frame,paint,fire,smoke,flames,puffs,disposed};
}
const height=t=>Math.max(0,3.1*t/60-4.905*(t/60)**2);
const cue=(id,age,extra={})=>({id,slot:0,tier:2,age,duration:60,phase:'launch',serial:1,...extra});
function jump(c,id='overdrive',to=60,extra){
  const lengths=[];
  for(let t=0;t<to;t++){
    c.paint(c.frame(t,{z:height(t)}),[cue(id,t,extra)]);
    lengths.push(c.flames()?c.fire().geometry.attributes.thrust.getW(0):0);
  }
  return lengths;
}

test('no cue, other gear and expired cues create no GPU resources',()=>{
  const c=court();
  c.paint(c.frame(0),[]);
  c.paint(c.frame(1),[cue('airMail',1),cue('overdrive',60),cue('overdrive',-1),cue('overdrive',3,{phase:'post'})]);
  assert.equal(c.scene.children.length,0);
  c.jets.reset();c.jets.dispose();
});

test('Rocket Soles burn from both treads, shrink to the apex and leave a trail',()=>{
  const c=court(),lengths=jump(c,'overdrive',13);
  assert.equal(c.flames(),2);
  const n=c.fire().geometry.attributes.nozzle,a=c.fire().geometry.attributes.thrust;
  for(let i=0;i<2;i++){
    // Inside the sole, 1.1 cm above the ground contact, pointing down.
    assert(Math.abs(n.getY(i)-(height(12)+.011))<1e-5);
    assert(Math.abs(Math.abs(n.getX(i))-.12)<1e-5);
    assert(a.getY(i)<-.99);
    assert(n.getY(i)+a.getY(i)*a.getW(i)>-.05,'jet passes through the court');
  }
  c.jets.reset();
  const full=jump(c);
  const peak=full.indexOf(Math.max(...full));
  assert(full[peak]>.35&&peak<14,'weak takeoff '+full[peak]+' at '+peak);
  for(let t=peak+1;t<60;t++)assert(full[t]<=full[t-1]+1e-6,'flared again at '+t);
  assert(full[15]<full[peak]&&full[22]===0);
  assert.deepEqual(lengths,full.slice(0,13));
  const trail=c.puffs();
  assert(trail.length>40);
  assert(Math.max(...trail.map(p=>p.y))>.35&&Math.min(...trail.map(p=>p.y))<.1);
});

test('all seven variants draw, and their looks are distinct',()=>{
  const looks=new Set();
  for(const id of all){
    const c=court();
    if(id==='frequentFlyer')jump(c,id,8);
    else for(let t=0;t<90;t++){
      c.paint(c.frame(t,{vx:6}),[cue(id,id==='headStart'?Math.min(t,8):t,{phase:'trigger',duration:200})]);
    }
    assert.equal(c.flames(),2,id);assert(c.puffs().length>3,id);
    const g=c.fire().geometry.attributes;
    looks.add([g.edge.getX(0),g.edge.getY(0),g.edge.getZ(0)].map(x=>x.toFixed(2)).join());
    if(id!=='frequentFlyer')assert(g.thrust.getX(0)<-.99,id+' is not behind the sprint');
    c.jets.dispose();
  }
  assert.equal(looks.size,7);
});

test('One Way keeps its heading, and a sprint exhaust stops with the player or in the air',()=>{
  const c=court(),go=(t,o,id)=>c.paint(c.frame(t,{vx:6,...o}),[cue(id,t,{phase:'trigger',duration:200})]);
  for(let t=0;t<6;t++)go(t,{},'oneWay');
  const turned=c.frame(6,{vx:6});Object.assign(turned.s.players[0],{vx:0,vy:6});
  c.paint(turned,[cue('oneWay',6,{phase:'trigger'})]);
  assert(c.fire().geometry.attributes.thrust.getX(0)<-.99);
  go(7,{vx:0,x:.6},'overdrive');assert.equal(c.flames(),0);
  go(8,{z:.3},'overdrive');assert.equal(c.flames(),0);
});

test('pauses and repeated paints hold, and dropped ticks keep the column continuous',()=>{
  const c=court();jump(c,'overdrive',8);
  const held=c.frame(7,{z:height(7)}),before=JSON.stringify(c.puffs());
  for(let i=0;i<5;i++)c.paint(held,[cue('overdrive',7)]);
  const paused=c.frame(7,{z:height(7),fields:{paused:true}});
  for(let i=0;i<5;i++)c.paint(paused,[cue('overdrive',7)]);
  assert.equal(JSON.stringify(c.puffs()),before);
  assert.equal(c.flames(),2);
  const smooth=court(),rough=court();
  jump(smooth,'overdrive',17);
  for(let t=0;t<17;t+=4)rough.paint(rough.frame(t,{z:height(t)}),[cue('overdrive',t)]);
  assert(Math.abs(smooth.puffs().length-rough.puffs().length)<=8);
});

test('the same inputs replay identically, and a rewind, seek or overtime clears old smoke',()=>{
  const c=court();jump(c);const first=JSON.stringify(c.puffs());
  c.jets.reset();assert.equal(c.puffs().length,0);assert(!c.smoke().visible&&!c.fire().visible);
  jump(c);assert.equal(JSON.stringify(c.puffs()),first);
  for(const [tick,fields] of [[3,{}],[90,{}],[61,{ot:1}]]){
    c.jets.reset();jump(c);
    c.paint(c.frame(tick,{fields}),[]);
    assert.equal(c.puffs().length,0,'kept smoke at '+tick);assert(!c.smoke().visible);
  }
  assert.equal(c.scene.children.length,2);
});

test('smoke expires, including after the final horn stops the clock',()=>{
  const c=court();jump(c,'overdrive',20);
  assert(c.smoke().visible);
  for(let i=0;i<80;i++)c.paint(c.frame(20,{fields:{phase:7}}),[]);
  assert(!c.smoke().visible&&!c.fire().visible);
});

test('a moved player never draws a streak between two places',()=>{
  const c=court();jump(c,'overdrive',6);
  c.paint(c.frame(6,{z:height(6),x:9}),[cue('overdrive',6)]);
  assert(c.puffs().every(p=>p.x<1||p.x>8));
});

test('reduced motion is empty and clears a trail already in the air',()=>{
  const c=court();
  c.paint(c.frame(0),[cue('overdrive',0)],true);assert.equal(c.scene.children.length,0);
  jump(c,'overdrive',10);
  c.paint(c.frame(10,{z:.4}),[cue('overdrive',10)],true);
  assert(!c.smoke().visible&&!c.fire().visible);assert.equal(c.puffs().length,0);
});

test('six players stay within two draws and a fixed budget, lower on phones',()=>{
  for(const [lib,cap] of [[desktop,320],[phone,144]]){
    const c=court(lib);
    for(let t=0;t<200;t++){
      const f=c.frame(t,{vx:6});
      for(const p of f.s.players)p.vx=6;
      c.paint(f,f.s.players.map(p=>cue('overdrive',t,{slot:p.index,phase:'trigger',duration:400})));
      assert(c.flames()<=12);
    }
    assert.equal(c.scene.children.length,2);
    assert.equal(c.smoke().geometry.instanceCount,cap);
    for(const m of c.scene.children){
      // Opaque queue, before every athlete. Goal depth is at -10.
      assert(m.renderOrder<0&&m.renderOrder>-10&&!m.material.transparent&&!m.material.depthWrite);
      for(const a of Object.values(m.geometry.attributes))assert(a.array.every(Number.isFinite));
    }
  }
});

test('dispose releases every resource once and later samples do nothing',()=>{
  const c=court();jump(c,'overdrive',10);
  c.jets.dispose();c.jets.dispose();
  assert.equal(c.disposed.length,4);assert.equal(c.scene.children.length,0);
  c.paint(c.frame(11),[cue('overdrive',11)]);assert.equal(c.scene.children.length,0);
});
