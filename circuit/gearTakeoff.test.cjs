const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearTakeoff} from './gearTakeoff';
export {takeoffsFor} from '../3d/takeoffWave';
export {Joint as J,v} from '../toon/mesh';
export {soleHeight} from '../toon/shoes';
export {Quaternion} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createGearTakeoff,takeoffsFor,J,v,soleHeight,Quaternion}=mod.exports;
const unit=.02,height=t=>Math.max(0,3.1*t/60-4.905*(t/60)**2);
const cue=(age,more={})=>({id:'overdrive',slot:3,tier:3,age,duration:60,phase:'launch',serial:1,...more});

function court(){
  const gear=createGearTakeoff(),cam={};
  const paint=(tick,z,cues,{x=tick*.05,reduced=false,view=cam,...fields}={})=>{
    const actors=Array.from({length:6},(_,i)=>{
      const pose=[];
      pose[J.LFoot]={at:v(6,soleHeight(0)),rotation:new Quaternion()};
      pose[J.RFoot]={at:v(-6,soleHeight(0)+3),rotation:new Quaternion()};
      return {b:{unit},frame:{pose,origin:v(x/unit,(i===3?z:0)/unit,i/unit)}};
    });
    const s={live:20+tick/60,ot:0,phase:1,paused:false,players:[],...fields};
    const before=JSON.stringify([s,actors,cues]);
    gear.sample(view,s,actors,cues,reduced);
    assert.equal(JSON.stringify([s,actors,cues]),before,'mutated its input');
    return takeoffsFor(view)?.fronts??[];
  };
  return {gear,cam,paint};
}

test('a sprint, other gear and an ordinary jump never fire',()=>{
  const c=court();
  for(let t=0;t<40;t++){
    const z=height(t-5);
    assert.equal(c.paint(t,z,[cue(t,{phase:'trigger',duration:Infinity}),cue(t,{id:'frequentFlyer'}),cue(t,{id:'runway'})]).length,0);
  }
});

test('one front leaves the last planted shoe and outlives the cue',()=>{
  const c=court(),ages=[];
  for(let t=0;t<5;t++)assert.equal(c.paint(t,0,[]).length,0);
  for(let t=5;t<60;t++){
    const [f]=c.paint(t,height(t-4),t<20?[cue(t-5)]:[]);
    if(!f)continue;
    ages.push(f.age);
    assert.equal(f.slot,3);assert.equal(f.at.y,0);
    assert(Math.abs(f.at.x-(4*.05+6*unit))<1e-9,'not the plant '+f.at.x);
  }
  assert.deepEqual(ages,Array.from({length:42},(_,i)=>i));
});

test('the blast waits for the sole, and a cue that never leaves is quiet',()=>{
  const c=court();c.paint(0,0,[]);
  for(let t=1;t<4;t++)assert.equal(c.paint(t,.02,[cue(t-1)]).length,0);
  assert.equal(c.paint(4,.06,[cue(3)])[0].age,0);
  const d=court();d.paint(0,0,[]);d.paint(1,.02,[cue(0)]);
  assert.equal(d.paint(2,.2,[]).length,0);
});

test('a finish drawn airborne before its cue fires under the current shoe',()=>{
  const c=court();c.paint(0,0,[]);
  for(let t=1;t<15;t++)assert.equal(c.paint(t,.2,[]).length,0);
  const [f]=c.paint(15,.3,[cue(0)]);
  assert.equal(f.age,0);assert.equal(f.at.y,0);
  assert(Math.abs(f.at.x-(15*.05+6*unit))<1e-9);
});

test('pauses hold, slower displays keep the same clock and the horn lets it finish',()=>{
  const fast=court(),slow=court();
  for(let t=0;t<=16;t++){
    const args=[t,height(t-4),t>=5?[cue(t-5)]:[]];
    const a=fast.paint(...args);
    if(t%4)continue;
    const b=slow.paint(...args);
    assert.deepEqual(b.map(f=>f.age),a.map(f=>f.age),'tick '+t);
  }
  for(let i=0;i<3;i++)assert.equal(fast.paint(16,.3,[cue(11)],{paused:true})[0].age,11);
  let n=0;
  while(fast.paint(16,.3,[],{phase:7}).length)assert(++n<42);
  assert.equal(n,30);
});

test('a second jump fires again, once',()=>{
  const c=court();let starts=0;
  for(let t=0;t<100;t++){
    const jump=t%50,cues=jump>=5?[cue(jump-5,{serial:1+(t>=50)})]:[];
    if(c.paint(t,height(jump-4),cues)[0]?.age===0)starts++;
  }
  assert.equal(starts,2);
});

test('seeks, overtime, camera switches and late joins never invent a takeoff',()=>{
  for(const [tick,more] of [[2,{}],[60,{}],[12,{ot:1}],[12,{view:{}}]]){
    const c=court();c.paint(0,0,[]);
    for(let t=5;t<12;t++)c.paint(t,height(t-4),[cue(t-5)]);
    assert(takeoffsFor(c.cam));
    for(let i=0;i<3;i++)assert.equal(c.paint(tick+i,.3,[cue(7+i)],more).length,0);
    assert.equal(takeoffsFor(c.cam),undefined);
  }
});

test('reduced motion is passed on, and dispose clears the camera',()=>{
  const c=court();c.paint(0,0,[]);
  assert.equal(c.paint(1,.1,[cue(0)],{reduced:true})[0].reduced,true);
  c.gear.dispose();
  assert.equal(takeoffsFor(c.cam),undefined);
});
