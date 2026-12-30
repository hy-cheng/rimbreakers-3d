const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createArenaLight,createCastLight,momentUniforms} from '../3d/momentLight';
  export {createMomentInk} from './momentInk';
  export {Mesh,MeshStandardMaterial,Scene,ShaderMaterial,PerspectiveCamera,Vector3} from 'three';
`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createArenaLight,createCastLight,momentUniforms,createMomentInk,Mesh,MeshStandardMaterial,
  Scene,ShaderMaterial,PerspectiveCamera,Vector3}=mod.exports;
const m={id:7,kind:'death',strength:1,power:1,age:66,progress:.65,focus:new Vector3(10,3.05,0),
  hitAge:-1,landAge:-1,launchAge:23,dunk:true,charge:1,reduced:false,color:'#ff4825'};

function panel(root,name,material){
  const mesh=new Mesh(undefined,material);
  mesh.name=name;root.add(mesh);
  return material;
}
function uniforms(material){
  const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'};
  material.onBeforeCompile(shader);
  return shader.uniforms;
}
test('the shoe and ball can light the floor while the glass waits for the made dunk',()=>{
  const arena=createArenaLight(),scene=new Scene();
  const glass=panel(scene,'Goal_placed',new MeshStandardMaterial());
  glass.name='SA_Glass';
  const deck=panel(scene,'Hardwood',new MeshStandardMaterial());
  arena.mount(scene);
  const pane=uniforms(glass),wood=uniforms(deck);
  const value=u=>u.momentGlow.value.w;
  assert.ok(arena.update(m)<1);
  assert.ok(value(wood)>0);
  assert.equal(value(pane),0);
  const after=hitAge=>{arena.update({...m,hitAge});return value(pane);};
  assert.ok(after(0)>after(2));
  assert.equal(after(1),after(0));
  assert.equal(after(27),0);
  assert.ok(value(wood)>0);
  assert.equal(arena.update(undefined),1);
  assert.equal(value(wood),0);assert.equal(value(pane),0);
  arena.update({...m,dunk:false,hitAge:0});
  assert.equal(value(pane),0);
});

test('cast light is local, shared by clones, and clears when the cast resets',()=>{
  const root=new Scene(),material=panel(root,'jersey',new ShaderMaterial({uniforms:momentUniforms()}));
  const second=panel(root,'shoes',material.clone());
  const light=createCastLight(root);
  const snap=reduced=>[0,1,2].map(hitAge=>{
    light.update({...m,reduced,hitAge});
    const a=material.uniforms,b=second.uniforms;
    assert.ok(a.momentGlow.value.equals(b.momentGlow.value));
    assert.deepEqual(a.momentAt.value.toArray().slice(0,3),m.focus.toArray());
    return a.momentGlow.value.w;
  });
  const normal=snap(false),quiet=snap(true);
  assert.equal(normal[0],normal[1]);assert.ok(normal[1]>normal[2]);
  assert.equal(quiet[0],quiet[2]);assert.ok(quiet[0]<normal[0]);
  light.dispose();
  assert.equal(material.uniforms.momentGlow.value.w,0);
  assert.equal(second.uniforms.momentDip.value,0);
});

test('ribbon history is bounded, disappears at contact, and never moves into the player layer',()=>{
  const scene=new Scene(),ink=createMomentInk(scene);
  const cam={lens:new PerspectiveCamera(),project:()=>({x:20,y:20,scale:0})};
  cam.lens.position.set(0,3,8);
  const frame=(age,hitAge=-1,reduced=false)=>{
    const item={...m,age,hitAge,reduced,ball:new Vector3(.1*age,2,.4)};
    ink.sample(item,[]);ink.draw({},cam,item);
  };
  for(let i=0;i<50;i++)frame(i);
  assert.equal(scene.children.length,3);
  for(const strip of scene.children){
    assert.ok(strip.visible);
    assert.equal(strip.material.depthTest,true);
    assert.equal(strip.material.depthWrite,false);
    assert.equal(strip.geometry.drawRange.count,66);
    assert.ok(strip.geometry.getAttribute('position').array.every(Number.isFinite));
    const shader={vertexShader:'#include <project_vertex>'};
    strip.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/gl_Position\.z=gl_Position\.w/);
  }
  frame(50,0);
  assert.ok(scene.children.every(strip=>!strip.visible));
  ink.reset();
  for(let i=0;i<20;i++)frame(i,-1,true);
  assert.ok(scene.children.every(strip=>!strip.visible));
  ink.dispose();
  assert.equal(scene.children.length,0);
});
