const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');

function study(enabled) {
  const result = buildSync({
    stdin: {resolveDir:__dirname, contents: [
      "export {Scene, MeshBasicMaterial, Color, Vector3} from 'three'",
      "export {Sculpt} from '../toon/heads/sculpt'",
      "export {Tailor} from '../toon/mesh'",
      "export {tailor} from '../toon/atelier/tailor'",
      "export {plait} from '../circuit/recruits/central/plait'",
      "export {faceContour} from './contour'",
      "export {createPaint} from '../toon/paint'",
      "export {EWebAction as A, PlayPhase as Phase} from '../../sim/types'",
      "export {greenhouse, makeImpacts} from './active'",
      enabled ? "import './impacts'" : '',
    ].join('\n')},
    bundle:true,write:false,platform:'node',format:'cjs',metafile:true,
    define: enabled ? {__RIM_GREENHOUSE__:'true'} : {},
  });
  const mod={};
  new Function('module','require',result.outputFiles[0].text)(mod,require);
  return {...mod.exports, inputs:Object.keys(result.metafile.inputs)};
}
const {Sculpt, Scene, Color, MeshBasicMaterial, Vector3, Tailor, tailor, plait, A, Phase, createPaint, makeImpacts, faceContour} = study(true);

test('the ordinary entry leaves the preview and particle dependency out',()=>{
  const stock=study(false);
  assert.equal(stock.greenhouse,false);
  assert.equal(stock.makeImpacts,undefined);
  assert.ok(!stock.inputs.some(p=>p.includes('nixie-fx')));
  for(const factory of [stock.createPaint, createPaint]){
    const paint=factory(),portrait=paint.portrait();
    for(const shader of [paint.ink,paint.fill,portrait]){
      assert.equal(shader.fragmentShader.includes('#define GREENHOUSE 1'),factory===createPaint);
      assert.deepEqual(shader.defaultAttributeValues.lockFlow,[0,0,0,0]);
    }
    portrait.dispose();paint.dispose();
  }
});

test('sweeps close across the shared vertex, honour the painted crest and leave adjacent gear untagged',()=>{
  const h=new Sculpt(),cols=16,rows=32,span=cols*(rows+1);
  for(let n=0;n<2;n++){
    h.ribbon(cols,rows,.32,undefined,[.375,.046,.028]);
    h.grid(cols,rows,(u,v)=>({p:[Math.sin(2*Math.PI*u)+3*n,v,Math.cos(2*Math.PI*u)],c:'#a23b66'}),true);
  }
  h.oval([0,0,0],[.5,.5,.5],'#ffe229');
  const {mesh}=h.finish(new MeshBasicMaterial(),'Hair and jewellery');
  const a=mesh.geometry.attributes.lockFlow;
  assert.equal(a.count,mesh.geometry.attributes.position.count);
  assert.equal(a.itemSize,4);
  assert.equal(a.normalized,true);
  assert.ok(a.array instanceof Uint8Array);
  assert.notEqual(a.getW(0),a.getW(span));
  assert.ok(a.getZ(12*cols)>.9);
  assert.ok(a.getZ(0)<.5);
  for(let j=0;j<=rows;j++){
    const i=cols*j;
    assert.equal(a.getW(i),a.getW(0));
    assert.ok(Math.abs(a.getY(i)-j/rows)<.003);
    assert.ok(Math.abs(a.getX(i)-a.getX(i+cols-1))<.2);
    assert.equal(a.getZ(i+cols/2),0);
  }
  assert.ok(a.array.subarray(span*8).every(v=>v===0));
  mesh.geometry.dispose();mesh.material.dispose();
});

test('each braid keeps its own distant pigment, even with two different dyes on one head',()=>{
  const h=new Sculpt(),tones=['#D3E1C6','#381B25','#CC6C80','#121421'];
  for(const base of tones)plait(h,[[0,5,0,.8],[0,2.4,.1,.53],[0,0,.4,.1]],[0,0,1],
    {base,light:'#FBE1A8',edge:'#211133',return:'#5e464e',gloss:.13},2);
  const {mesh}=h.finish(new MeshBasicMaterial(),'Side plaits');
  const {lockFlow:f,headArt:a}=mesh.geometry.attributes;
  const count=f.count/tones.length;
  tones.forEach((tone,j)=>{
    const expected=new Color(tone).toArray();
    for(let i=j*count;i<(j+1)*count;i++){
      assert.ok(a.getX(i)<0);
      assert.equal(f.getW(i),0);
      for(let c=0;c<3;c++)assert.ok(Math.abs(f.getComponent(i,c)**2-expected[c])<.005);
    }
  });
  mesh.geometry.dispose();mesh.material.dispose();
});

test('the stitch follows a sloping waistband and closes once across either kind of atlas seam',()=>{
  for(const printed of [true,false]){
    const m=new Tailor(),width=48,height=12;
    if(printed)m.print=(_p,_n,u,v)=>[u,v];
    m.grid(Array.from({length:height+1},(_,y)=>Array.from({length:width},(_,x)=>{
      const a=x*2*Math.PI/width;
      return new Vector3(7*Math.sin(a),56+.2*y+.48*Math.cos(a),4*Math.cos(a));
    })),'#782619',true,false,'rib');
    const geometry=m.finish();
    const garments=new Map([['Jersey and shorts / belt',{geometry}]]);
    tailor({profile:{id:'jade'},root:{name:'jade'},garments});
    const {tailoring}=geometry.attributes;
    for(let row=1;row<height;row++){
      const offset=6*width*row;
      const left=geometry.index.getX(offset),right=geometry.index.getX(offset+6*(width-1)+1);
      assert.equal(left!==right,printed);
      for(const i of [left,right,geometry.index.getX(offset+width*3)]){
        const dist=Math.abs(Math.min(row,height-row)-2);
        assert.ok(Math.abs(tailoring.getZ(i)-.055-(dist===0?.108:0))<1e-6);
        assert.ok(Math.abs(tailoring.getY(i)-(dist===1?.068:0))<1e-6);
      }
    }
    geometry.dispose();
  }
});

test('a second ink pass shares expression buffers and omits only completely painted triangles',()=>{
  const h=new Sculpt();
  h.grid(4,4,(u,v)=>({p:[u,v,0],c:'#452135',art:u<.5?[1,0,-4]:[.2,1,0]}));
  const {mesh}=h.finish(new MeshBasicMaterial(),'Face');
  const g=mesh.geometry, initial=g.index.array.slice();
  const edge=faceContour(g);
  assert.notEqual(edge,g);
  for(const key of ['position','normal','color','headArt'])assert.equal(edge.attributes[key],g.attributes[key]);
  // One painted column, one mixed column and two skin columns.
  assert.equal(edge.index.count,4*3*6);
  assert.deepEqual(g.index.array,initial);
  let disposed=0;
  edge.addEventListener('dispose',()=>disposed++);
  g.dispose();
  assert.equal(disposed,1);
  mesh.material.dispose();
});

function frame(t,values={},player={}){
  return {live:t/60,paused:false,owner:0,players:[{
    actionId:0,actionSerial:1,actionPhase:0,shotGradeAge:-1,...player
  }],phase:Phase.Carry,blocked:false,ballX:4,ballY:12,ballZ:1.32,...values};
}

test('isolated wave keeps the lit floor, suppresses rim sparks and restores Storm on replay',()=>{
  const scene=new Scene(),paint=createPaint(),ball=new Vector3(4,3,5);
  const preview={style:'storm',slot:0,fire:true,waveOnly:true};
  scene.userData.greenhouse={light:paint.flare,preview};
  const fx=makeImpacts(scene),[floor,hit,,ult]=scene.children;
  const dunk={age:1,launchAge:-1,hitAge:0,dunk:true,rim:ball};
  fx.sample(dunk,frame(1),ball);
  assert.ok(!floor.visible&&!hit.visible&&ult.visible&&ult.children[0].visible&&!ult.children[1].visible);
  for(let i=2;i<=18;i++)fx.sample(undefined,frame(i),ball);
  assert.ok(paint.flare.waveRadius.value>0);
  fx.reset();
  preview.fire=true;preview.waveOnly=false;
  fx.sample(dunk,frame(1),ball);
  assert.ok(hit.visible&&ult.children[1].visible);
  fx.dispose();paint.dispose();
});

test('gear activations select eight distinct court shapes and recycle their geometry',()=>{
  const scene=new Scene(),paint=createPaint(),gear={cues:[],reduced:false};
  scene.userData.greenhouse={light:paint.flare,gear};
  const fx=makeImpacts(scene),item=scene.children[2],ball=new Vector3(1,2,3);
  const mesh=item.children[1],buffer=mesh.geometry.attributes.position;
  let t=1;
  const seen=new Set();
  for(const [id,style] of Object.entries({happyFeet:'sweep',airMail:'strike',frequentFlyer:'burst',
    noFly:'claw',mobileWall:'bell',highRise:'bloom',spinCycle:'sunwheel',overdrive:'storm'})){
    const cue={id,slot:0,age:0,serial:t,tier:3,phase:id==='airMail'?'pass':'trigger',duration:90};
    gear.cues=[cue];
    for(;cue.age<72;cue.age++){
      ball.y=2+.01*cue.age;
      fx.sample(undefined,frame(t++,{},{x:1,y:3,z:0}),ball);
      if(cue.age===10){
        assert.equal(item.name,'Greenhouse / '+style);
        assert.ok(item.visible&&paint.flare.flareTint.value.some(x=>x>0));
        assert.equal(mesh.geometry.attributes.position,buffer);
        const count=mesh.geometry.drawRange.count;
        assert.ok(count>0&&count<=mesh.geometry.index.count);
        const xyz=buffer.array.slice(0,count+6);
        assert.ok(xyz.every(Number.isFinite));
        seen.add(JSON.stringify(xyz.slice(0,24)));
      }
    }
    assert.equal(item.visible,false);
  }
  assert.equal(seen.size,8);
  fx.dispose();paint.dispose();
  assert.equal(scene.children.length,0);
});

test('a shot waits for release, and an Ultimate only slams on a confirmed hit',()=>{
  const scene=new Scene(),paint=createPaint(),gear={cues:[],reduced:false};
  scene.userData.greenhouse={light:paint.flare,gear};
  const fx=makeImpacts(scene),[,,item,ult]=scene.children,ball=new Vector3(1,2,3);
  const cue={id:'fadeOnly',slot:0,age:0,serial:1,tier:2,phase:'shot',duration:Infinity};
  gear.cues=[cue];
  fx.sample(undefined,frame(1),ball);
  assert.equal(item.visible,false);
  cue.age=40;
  fx.sample(undefined,frame(2,{phase:Phase.Shot}),ball);
  assert.equal(item.name,'Greenhouse / strike');
  const m={id:3,name:'Dunk of Death',kind:'death',owner:0,hitAge:-1,launchAge:-1,
    age:0,dunk:true,launch:new Vector3(2,0,3),rim:new Vector3(4,3,5)};
  const sample=t=>fx.sample(m,frame(t,{},{x:1,y:2,z:0}),ball);
  sample(3);
  assert.match(ult.name,/bloom$/);
  m.launchAge=0;m.age++;sample(4);
  assert.match(ult.name,/sunwheel$/);
  m.launchAge++;m.hitAge=0;m.age++;sample(5);
  assert.match(ult.name,/storm$/);
  const floor=ult.children[0],wave=floor.material.uniforms.waveOrigin.value;
  assert.equal(wave.x,m.rim.x);
  assert.equal(wave.y,-m.rim.z);
  assert.equal(wave.z,0);
  const far=Math.hypot(floor.scale.x/2+Math.abs(wave.x),floor.scale.y/2+Math.abs(wave.y));
  for(let i=1;i<=63;i++){
    const previous=wave.z;
    m.hitAge++;m.age++;sample(5+i);
    assert.ok(wave.z>=previous);
    assert.equal(paint.flare.waveRadius.value,wave.z);
  }
  assert.ok(wave.z>far);
  gear.reduced=true;m.age++;sample(69);
  assert.ok(!item.visible&&!ult.visible&&paint.flare.flareTint.value.every(x=>x===0));
  fx.dispose();paint.dispose();
});

test('the perfect release follows the rendered ball, does not run twice and recycles the same two batches',()=>{
  const scene=new Scene(),fx=makeImpacts(scene),[floor,hit]=scene.children;
  const leather=new Vector3(.11,2.54,-.99);
  const points=hit.children[1].geometry, offsets=points.attributes.anchor;
  const release=()=>frame(11,{phase:Phase.Shot},{shotGradeAge:0,shotGradeTag:'PERFECT!'});
  function launch(){
    fx.sample(undefined,frame(10));
    const s=release();
    fx.sample(undefined,s,leather);
    assert.ok(hit.visible&&!floor.visible);
    assert.match(hit.name,/clean$/);
    assert.deepEqual(hit.position.toArray(),leather.toArray());
    assert.ok(points.instanceCount>0&&points.instanceCount<=24);
    const copy=offsets.array.slice(0,points.instanceCount*4),version=offsets.version;
    assert.ok(copy.every(Number.isFinite));
    fx.sample(undefined,s,leather);
    fx.sample(undefined,release(),leather);
    fx.sample(undefined,frame(12,{paused:true}));
    assert.equal(offsets.version,version);
    return copy;
  }
  const first=launch();
  for(let t=12;t<=37;t++)fx.sample(undefined,frame(t));
  assert.ok(!hit.visible&&!floor.visible);
  fx.reset();
  assert.deepEqual(launch(),first);
  assert.equal(scene.children.length,2);
  assert.equal(hit.children[1].geometry.attributes.anchor,offsets);
  fx.sample({reduced:true},frame(12));
  assert.ok(!hit.visible&&!floor.visible);
  const released=[];
  for(const group of scene.children)for(const child of group.children){
    for(const obj of [child.material,child.geometry])obj.addEventListener('dispose',()=>released.push(obj));
  }
  fx.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(new Set(released).size,8);
  assert.equal(released.length,8);
});

test('ordinary shots stay clear, then a single crossover and a block use separate anchors',()=>{
  const scene=new Scene(),fx=makeImpacts(scene),[floor,hit]=scene.children;
  fx.sample(undefined,frame(1));
  fx.sample(undefined,frame(2,{phase:Phase.Shot},{shotGradeTag:'EARLY',shotGradeAge:0}));
  assert.ok(!hit.visible&&!floor.visible);
  const step={actionId:A.Crossover_L,actionSerial:44,x:3,y:7};
  fx.sample(undefined,frame(3,{}, {...step,actionPhase:.43}));
  fx.sample(undefined,frame(4,{}, {...step,actionPhase:.5}));
  assert.match(floor.name,/cut$/);
  assert.deepEqual(floor.position.toArray(),[3,.026,7]);
  fx.sample(undefined,frame(5,{blocked:true}));
  assert.match(hit.name,/stop$/);
  assert.deepEqual(hit.position.toArray(),[4,1.32,12]);
  fx.sample(undefined,frame(6,{blocked:true}));
  assert.ok(hit.children[0].material.uniforms.age.value>0);
  fx.sample(undefined,frame(22));
  assert.ok(!hit.visible&&!floor.visible);
  fx.sample({age:16,dunk:true,kind:'dunk',hitAge:0,rim:new Vector3(1,3,4)},frame(23));
  assert.match(hit.name,/rim$/);
  assert.deepEqual(hit.position.toArray(),[1,3,4]);
  fx.sample(undefined,frame(2));
  assert.ok(!hit.visible&&!floor.visible);
  fx.dispose();
});
