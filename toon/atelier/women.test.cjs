const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {Vector3,ShaderMaterial,MeshBasicMaterial} from 'three';
  export {createHead} from '../heads';
  export {cast} from '../heads/cast';
  export {athlete,isMens} from '../roster';
  export {createCircuitHead} from '../../circuit/heads';
  export {recruitHead} from '../../circuit/recruits/portrait';
  export {profiles} from '../../circuit/recruits/profiles';
  export {valSurface} from './valSurface';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {ShaderMaterial,MeshBasicMaterial,createHead,createCircuitHead,
  recruitHead,cast,isMens,profiles,valSurface}=mod.exports;

function blink(head,material,id){
  const face=head.root.children.find(m=>m.name.endsWith(' face'));
  const {position:p,color,headArt}=face.geometry.attributes;
  const neutral=p.array.slice(),palette=color.array.slice();
  const draw=acting=>head.update(0,0,0,0,0,0,acting);
  const painted=material.isShaderMaterial;
  const white=[];
  for(let i=0;i<p.count;i++)if(headArt.getZ(i)===-5)white.push(i);
  assert.equal(white.length,painted?2*49*11:0,id+' lid grids');
  const version=p.version;
  draw({gazeX:.8,gazeY:-.4});
  if(painted){
    const {x,y}=material.uniforms.gaze.value;
    assert.ok(x>0&&y<0,id+' shader gaze');
    assert.equal(p.version,version,id+' uploaded a mesh for a painted glance');
    assert.deepEqual(p.array,neutral,id+' changed the face for a painted glance');
  }else{
    assert.notDeepEqual(p.array,neutral,id+' unlit iris did not turn');
  }
  for(const blink of [0,.5,1]){
    draw({effort:.72,focus:.53,blink,gazeX:-1,gazeY:1});
    assert.ok(p.array.every(Number.isFinite),id);
    if(!painted)continue;
    const {x,y}=material.uniforms.gaze.value;
    assert.ok(x<0&&y>0,id+' gaze');
    if(blink!==1)continue;
    const seen=new Map();
    for(const i of white){
      const col=p.getX(i),row=p.getY(i);
      if(seen.has(col))assert.ok(Math.abs(row-seen.get(col))<.00001,id+' open eyelid');
      seen.set(col,row);
    }
  }
  assert.notDeepEqual(p.array,neutral,id);
  draw({});
  assert.deepEqual(p.array,neutral,id);
  assert.deepEqual(color.array,palette,id);
  return p;
}

function check(make,id,skin,painted=true){
  const material=painted?new ShaderMaterial({uniforms:{portraitMask:{value:1}}}):new MeshBasicMaterial();
  const head=make(id,skin,material);
  try{
    const p=blink(head,material,id);
    const {points}=valSurface();
    const size=painted?(material.uniforms.eyeSize?.value??1):p.getZ(0)/points[0][2];
    assert.ok(size>.9&&size<1.15,id+' size');
    // Include both halves, the bridge and the complete back of the head.
    // A simple bounding box would miss a changed jaw or eye socket.
    let error=0;
    for(let i=0;i<points.length;i++)for(let k=0;k<3;k++)
      error=Math.max(error,Math.abs(p.array[3*i+k]-size*points[i][k]));
    assert.ok(error<.000002,id+' head distortion '+error);
    if(!painted)return;
    const {leftDye,rightDye,starLight}=material.uniforms;
    if(id==='ish')assert.notEqual(leftDye.value.getHex(),rightDye.value.getHex());
    if(id==='tala')assert.equal(starLight.value,1);
    return size;
  }finally{
    head.dispose();
    head.root.traverse(o=>o.geometry?.dispose());
    material.dispose();
  }
}

const proWomen=['aya','bia','anika','suki','mara','nia','ines','yuna'];

test('Pro eyes stay seated on Val’s surface and retain her opening through the blink',()=>{
  function openings(id){
    const {skin}=mod.exports.athlete(id);
    const material=new ShaderMaterial({uniforms:{portraitMask:{value:1}}});
    const head=createHead(id,skin,material);
    try{
      const {position,headArt}=head.root.children.find(m=>m.name.endsWith(' face')).geometry.attributes;
      const scale=material.uniforms.eyeSize?.value??1;
      const {x:dx,y:dy}=material.uniforms.eyeOffset?.value??{x:0,y:0};
      const {depth}=valSurface(),points=[];
      for(const blink of [0,.5,1]){
        head.update(0,0,0,0,0,0,{blink});
        for(let i=0;i<position.count;i++)if(headArt.getZ(i)===-5){
          const x=position.getX(i)/scale,y=position.getY(i)/scale,z=position.getZ(i)/scale;
          const relief=z-depth(x,y);
          assert.ok(relief>0&&relief<.085,id+' eye off surface');
          const u=x-Math.sign(x)*dx;
          points.push(u);
          // The crest stays fixed while the corner angles vary.
          if(Math.abs(Math.abs(u)-2.291)<1e-5)points.push(y-dy);
        }
      }
      return points;
    }finally{head.root.traverse(o=>o.geometry?.dispose());head.dispose();material.dispose();}
  }
  const val=openings('val');
  assert.ok(val.length>0);
  for(const id of proWomen){
    check(createHead,id,mod.exports.athlete(id).skin);
    const points=openings(id);
    assert.equal(points.length,val.length,id);
    assert.ok(points.every((v,i)=>Math.abs(v-val[i])<1e-5),id);
  }
});

test('Pro loose hair moves with a turn and returns to its rest pose on rewind',()=>{
  for(const id of [...proWomen,'marcel','isaiah','lennox','elias','trey','mateo','quinn']){
    const body=mod.exports.athlete(id);
    assert.equal(body.id,id);
    const material=new ShaderMaterial({uniforms:{portraitMask:{value:1}}});
    const head=createHead(id,body.skin,material);
    function sample(t){
      head.update(t,t?1:0,t?4:0,t ? .4 : 0);
      head.root.updateMatrixWorld(true);
      const points=[],v=new mod.exports.Vector3();
      for(const mesh of head.root.children)if(mesh.isSkinnedMesh){
        for(let i=0;i<mesh.geometry.attributes.position.count;i+=13)
          points.push(...mesh.getVertexPosition(i,v).toArray());
      }
      assert.ok(points.length&&points.every(Number.isFinite),id);
      return points;
    }
    try{
      const rest=sample(0);
      assert.ok(sample(.3).some((v,i)=>Math.abs(v-rest[i])>.001),id);
      assert.deepEqual(sample(0),rest,id);
    }finally{head.dispose();material.dispose();}
  }
});

test('Live women keep the captain sculpture and animated eyelids',()=>{
  const {cuts}=valSurface();
  assert.ok(cuts.every(c=>c.every(Number.isFinite)));
  const ids=Object.keys(cast).filter(id=>!isMens(id));
  assert.ok(ids.includes('val')&&ids.length>=18);
  for(const id of ids)check(createHead,id,cast[id].base);
});

test('recruit women keep the same sculpture and lid animation',()=>{
  const ids=Object.keys(profiles).filter(id=>!profiles[id].mens);
  assert.ok(ids.includes('ren')&&ids.length>=38);
  assert.ok(profiles.trip.mens&&profiles.relay.mens);
  for(const id of ids){
    if(id==='flip')continue; // Sealed hood coverage lives in opponents.test.cjs.
    const scale=check(recruitHead,id,profiles[id].skin);
    if(id==='ren')assert.equal(scale,.99);
  }
});

test('original opponent women keep the same sculpture and lid animation',()=>{
  for(const id of ['ren','rin','streamer','blackout']){
    const scale=check(createCircuitHead,id,'#C78463');
    if(id==='ren')assert.equal(scale,.99);
  }
});

test('unlit Live portraits use the same surface with a moving iris mesh',()=>{
  check(createHead,'ish',cast.ish.base,false);
  check(createHead,'tala',cast.tala.base,false);
});

test('unlit recruit portrait retains the same surface',()=>{
  check(recruitHead,'hana',profiles.hana.skin,false);
});

test('unlit opponent portrait retains the same surface',()=>{
  check(createCircuitHead,'rin','#FDD4B7',false);
});
