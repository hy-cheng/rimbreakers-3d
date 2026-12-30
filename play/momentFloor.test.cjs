const {test}=require('node:test');
const assert=require('node:assert/strict');
const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createMomentFloor} from './momentFloor';
  export {PerspectiveCamera,Vector3,Vector4} from 'three';`},bundle:true,platform:'node',write:false,logLevel:'silent'});
const mod={};
new Function('module','require',code.outputFiles[0].text)(mod,require);
const {createMomentFloor,PerspectiveCamera,Vector3,Vector4}=mod.exports;

function camera(at,look){
  const lens=new PerspectiveCamera(43,16/9,6,240);
  lens.position.set(...at);lens.lookAt(...look);
  lens.updateMatrixWorld();lens.updateProjectionMatrix();
  return {width:1280,height:720,lens,project(x,y,z=0){
    const p=new Vector4(x,z,y,1).applyMatrix4(lens.matrixWorldInverse).applyMatrix4(lens.projectionMatrix);
    return {x:640*(1+p.x/p.w),y:360*(1-p.y/p.w),scale:360*lens.projectionMatrix.elements[5]/p.w/42};
  }};
}
const side=camera([8,20,30],[8,0,0]);
function canvas(){
  const out={points:[],ops:[],fills:0,depth:0};
  const point=(op,x,y)=>{assert.ok(Number.isFinite(x)&&Number.isFinite(y));out.points.push([x,y]);out.ops.push([op,x,y]);};
  return Object.assign(out,{save(){out.depth++;},restore(){out.depth--;},beginPath(){},closePath(){},
    moveTo:(x,y)=>point('m',x,y),lineTo:(x,y)=>point('l',x,y),
    ellipse(x,y,r){assert.ok(r>=0&&r<40);point('e',x,y);},
    fill(){assert.ok(out.globalAlpha<=1);out.fills++;out.ops.push([out.fillStyle,out.globalAlpha]);}});
}
const paint=(f,cam=side)=>{const c=canvas();f.draw(c,cam);assert.equal(c.depth,0);return c;};
const state=tick=>({live:20+tick/60,courtLen:24,courtWid:14});
// Plant, jump on 12, hit on 45, land on 66. The left shoe arrives first.
function moment(kind,tick,patch={}){
  const y=tick<12?0:Math.max(0,Math.sin((tick-12)/54*Math.PI)),x=Math.min(9.4,7+Math.max(0,tick-12)*.05);
  return {id:4,kind,owner:0,partner:-1,team:0,name:'',strength:1,color:'#FF452E',dunk:true,poster:false,reduced:false,
    age:tick,charge:Math.min(1,tick/12),progress:tick/66,launchAge:tick<12?-1:tick-12,hitAge:tick<45?-1:tick-45,
    landAge:tick<66?-1:tick-66,origin:new Vector3(x,0,0),direction:new Vector3(1,0,0),ball:new Vector3(),focus:new Vector3(),
    power:1,rim:new Vector3(10.5,3.05,0),feet:[new Vector3(x,y,-.12),new Vector3(x,y+(tick>12&&tick<72?.1:0),.12)],
    launch:new Vector3(7,0,0),landing:new Vector3(9.4,0,0),...patch};
}
const run=(f,kind,from,to,patch)=>{for(let i=from;i<=to;i++)f.sample(state(i),moment(kind,i,patch));};

test('each signature stays finite, bounded and clears itself',()=>{
  for(const kind of ['death','between','under','shake','stepback','ultimate','dunk','layup']){
    const f=createMomentFloor();
    for(let i=0;i<=120;i++){f.sample(state(i),moment(kind,i));paint(f);}
    assert.ok(paint(f).fills>0,kind);
    for(let i=121;i<=620;i++)f.sample(state(i),undefined);
    assert.equal(paint(f).fills,0,kind);
  }
});

test('beats fire once and paused or repeated paints do not change the floor',()=>{
  const f=createMomentFloor(),g=createMomentFloor();
  run(f,'death',0,80);
  for(let i=0;i<=80;i++)for(let n=0;n<3;n++)g.sample(state(i),moment('death',i));
  assert.deepEqual(paint(f).ops,paint(f).ops);
  assert.deepEqual(paint(g).ops,paint(f).ops);
});

test('changing venue clears old paint without replaying either shoe contact',()=>{
  const f=createMomentFloor();
  run(f,'death',0,95);
  const a={...side,venueId:'finals'},b={...side,venueId:'streetcourt'};
  assert.ok(paint(f,a).fills>0);
  assert.equal(paint(f,b).fills,0);
  f.sample(state(96),moment('death',96));
  assert.equal(paint(f,b).fills,0);
});

test('a grounded counter marks its supporting shoe once, even without a jump',()=>{
  const f=createMomentFloor();
  const strike={...moment('ultimate',0),dunk:false,hitAge:0,launchAge:-1,landAge:-1,reduced:true};
  f.sample(state(0),strike);
  const drawn=paint(f);
  assert.ok(drawn.fills>0);
  f.sample(state(0),strike);
  assert.deepEqual(paint(f).ops,drawn.ops);
});

test('nothing appears before its beat and a miss has no scoring scar',()=>{
  const f=createMomentFloor();
  run(f,'death',0,11);
  assert.equal(paint(f).fills,0);
  const made=createMomentFloor(),miss=createMomentFloor();
  run(made,'death',0,75);run(miss,'death',0,75,{hitAge:-1});
  assert.ok(paint(miss).fills>0&&paint(miss).points.length<paint(made).points.length*.8);
});

test('rewind, long seek and reset clear history',()=>{
  for(const go of [f=>f.sample(state(-60),undefined),f=>f.sample(state(400),undefined),f=>f.reset()]){
    const f=createMomentFloor();
    run(f,'death',0,80);go(f);
    assert.equal(paint(f).fills,0);
  }
});

test('repeated plays keep a fixed budget',()=>{
  const f=createMomentFloor();
  let most=0;
  for(let n=0;n<12;n++)for(let i=0;i<90;i++){
    f.sample(state(n*90+i),moment('death',i,{id:n}));
    if(i%10===0)most=Math.max(most,paint(f).points.length);
  }
  assert.ok(most<9000,'points '+most);
});

test('marks stop at the apron and never project through the lens',()=>{
  const f=createMomentFloor();
  run(f,'death',0,80,{landing:new Vector3(11.9,0,0)});
  const edge=side.project(12.25,-7.25).x,near=side.project(12.25,7.25).x;
  for(const [op,x] of paint(f).ops)if(op==='l')assert.ok(x<=Math.max(edge,near)+.1);
  // Stand beside the floor marks, looking away and then straight across them.
  for(const [at,look] of [[[7,1.5,0],[-12,1,0]],[[5,2,0],[12,0,0]],[[9,6.3,0],[12,0,0]]]){
    const c=paint(f,camera(at,look));
    for(const [x,y] of c.points)assert.ok(Math.abs(x)<8000&&Math.abs(y)<8000);
  }
});

test('reduced motion has no thrown dust or grit',()=>{
  const f=createMomentFloor();
  for(let i=0;i<100;i++){
    f.sample(state(i),moment('under',i,{reduced:true}));
    assert.ok(!paint(f).ops.some(o=>o[0]==='e'));
  }
});
