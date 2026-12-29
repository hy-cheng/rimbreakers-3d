const {test}=require('node:test');
const assert=require('node:assert/strict');
// Exercise the real skinned meshes without loading the game, arena or WebGL.
// Canvas drawing commands only generate textures, which these tests don't sample.
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {recruitHead} from './recruits/portrait';
export {profiles} from './recruits/profiles';
export {MeshBasicMaterial} from 'three';
export {createCircuitPlayers} from './opponents';
export {makeModel} from '../toon/rig';
export {createPaint} from '../toon/paint';
export {uniform} from '../toon/roster';
export {default as cuts} from '../toon/cuts.json';
`},external:["../play/cast"],bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>ctx)});
const document={createElement:()=>({getContext:()=>ctx})};
new Function('module','require','document','Path2D',outputFiles[0].text)(mod,id=>id==="../play/cast"?{}:require(id),document,class {constructor(){return ctx}});
const {createCircuitPlayers,createPaint,makeModel,cuts,uniform}=mod.exports;

test('Underground ink stays on home slots and preserves rig, identity and signed kit',()=>{
  const paint=createPaint();
  const plan=[null,'kitt','ren',null,'kitt','ren'];
  const regular=createCircuitPlayers(plan).appearance;
  const alternate=createCircuitPlayers(plan,{underground:true}).appearance;
  const players=['val','dani','dani','val','dani','ren'];
  try{
    for(const [index,id] of players.entries()){
      const p={index,id,team:index>=3?1:0};
      const b=regular.fit(p);
      assert.deepEqual(alternate.fit(p),b);
      const outfit=app=>app.dress(b,p,paint)??makeModel(b,uniform(p.team),paint,id==='val'?cuts.val:cuts.dani);
      const plain=outfit(regular),street=outfit(alternate);
      try{
        assert.equal(street.group.name,plain.group.name);
        assert.deepEqual([...street.garments.keys()],[...plain.garments.keys()]);
        const compare=(a,b)=>{
          const left=a.geometry.attributes,right=b.geometry.attributes;
          for(const key of ['position','skinIndex','skinWeight','uv'])
            assert.deepEqual(left[key]?.array,right[key]?.array);
          return left.color.array.some((v,i)=>v!==right.color.array[i]);
        };
        assert.equal(compare(plain.body,street.body),index<3,'slot '+index);
        for(const [name,part] of plain.garments){
          const changed=compare(part,street.garments.get(name));
          if(index>=3||!/ \/ (arm|cuff)$|shoulder join$/.test(name))assert(!changed,name);
        }
      }finally{plain.dispose();street.dispose();}
    }
  }finally{paint.dispose();}
});

test('Trip and Relay have twin and quad night optics plus matching rear indicators',()=>{
  const {recruitHead,profiles,MeshBasicMaterial}=mod.exports;
  const material=new MeshBasicMaterial();
  for(const [id,n] of [['trip',2],['relay',4]]){
    const head=recruitHead(id,profiles[id].skin,material);
    try{
      const glass=head.root.userData.optics;
      assert.equal(glass.filter(p=>p.z>0).length,n);
      assert.equal(glass.filter(p=>p.z<0).length,n);
      for(const {x,y,z,r} of glass)assert.ok(Number.isFinite(x+y+z)&&r>0);
    }finally{head.dispose()}
  }
  material.dispose();
});

test('Mimic teammates have a sealed hood without exposed eyes or hair',()=>{
  const {recruitHead,profiles,MeshBasicMaterial}=mod.exports;
  const material=new MeshBasicMaterial();
  for(const id of ['flip','facet']){
    const head=recruitHead(id,profiles[id].skin,material);
    assert.deepEqual(head.root.children.map(c=>c.name),[id+' stretch hood']);
    assert.ok(head.root.children[0].geometry.attributes.position.array.every(Number.isFinite));
    head.root.children[0].geometry.dispose();
    head.dispose();
  }
  material.dispose();
});
