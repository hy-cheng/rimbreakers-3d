const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {MeshBasicMaterial} from 'three';
  export {Sculpt} from '../heads/sculpt';
  export {atelierFace} from './face';
  export {valSurface} from './valSurface';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {MeshBasicMaterial,Sculpt,atelierFace,valSurface}=mod.exports;

test('Val has one closed head with a continuous forehead and recessed eye sockets',()=>{
  const {points,index,normals,depth}=valSurface();
  const edges=new Set();
  for(let i=0;i<index.length;i+=3){
    for(let j=0;j<3;j++){
      const a=index[i+j],b=index[i+(j+1)%3];
      assert.ok(points[a]&&a!==b);
      const key=a*points.length+b;
      assert.ok(!edges.has(key),'duplicate directed edge '+a+' to '+b);
      edges.add(key);
    }
  }
  for(const k of edges){
    assert.ok(edges.has((k%points.length)*points.length+Math.floor(k/points.length)),'open seam');
  }
  assert.equal(points.length-edges.size/2+index.length/3,2);
  assert.ok(points.every(p=>p.every(Number.isFinite)));
  assert.ok(normals.every(n=>Math.abs(Math.hypot(...n)-1)<.001));
  const brow=depth(0,-.52),bridge=depth(0,-1.92),tip=depth(0,-3.75);
  assert.ok(Math.abs(brow-bridge)<.19);
  assert.ok(tip-bridge>.62&&tip-bridge<1.17);
  // The far pupil must still be visible at 40 degrees. At 75 the bridge
  // alone must block it, with no angle-dependent opacity or cutoff.
  const pupil=depth(2.174,-1.919)+.058;
  const hidden=yaw=>bridge>pupil+2.174/Math.tan(yaw*Math.PI/180);
  assert.equal(hidden(40),false);
  assert.equal(hidden(75),true);
});

test('Val closes both eyes fully and recovers the neutral pose, including the unlit fallback',()=>{
  for(const painted of [false,true]){
    const face=new Sculpt(),material=new MeshBasicMaterial();
    atelierFace(face,'#FFCEAB',painted);
    const {mesh,act}=face.finish(material,'Val');
    try {
      const {position,color,headArt}=mesh.geometry.attributes;
      const resting=position.array.slice(),tones=color.array.slice();
      const white=[];
      for(let i=0;i<position.count;i++)if(headArt.getZ(i)===-5)white.push(i);
      assert.equal(white.length>0,painted);
      for(const effort of [0,.5,1])for(const focus of [0,1])for(const blink of [0,.5,1]){
        act({focus,blink,effort,gazeX:1,gazeY:-1});
        assert.ok(position.array.every(Number.isFinite));
        if(painted&&blink===1){
          const byX=new Map();
          for(const i of white){
            const x=position.getX(i), y=position.getY(i);
            if(byX.has(x))assert.ok(Math.abs(byX.get(x)-y)<.00001);
            byX.set(x,y);
          }
        }
      }
      assert.notDeepEqual(position.array,resting);
      act({});
      assert.deepEqual(position.array,resting);
      assert.deepEqual(color.array,tones);
    }finally{
      mesh.geometry.dispose();
      material.dispose();
    }
  }
});
