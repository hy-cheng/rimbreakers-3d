const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,Vector3} from 'three';
  export {rest} from '../rig';
  export {athlete,signatureKit} from '../roster';
  export {athleteKit} from '../kit';
  export {default as cuts} from '../cuts.json';
  export {Sculpt} from '../heads/sculpt';
  export {jewelry} from './jewelry';
  export {gearMotion} from './gear';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,Vector3,athlete,
  signatureKit,athleteKit,cuts,rest,Sculpt,jewelry,gearMotion}=mod.exports;
const air={near:[.32,-.30,.75,-.28],far:[.72,.38,.56,-.45]};

test('loose clothing takes inertia without moving the pose or support bones',()=>{
  const b=athlete('val'),pose=rest(b),original=JSON.stringify(pose);
  const material=new MeshBasicMaterial();
  const paint={fill:material,bodyInk:material,cloth:()=>material};
  const kit=athleteKit(b,paint,signatureKit('val'),cuts.val,()=>new Map());
  const sample=wind=>{
    kit.apply(pose,wind);
    kit.root.updateMatrixWorld(true);
    assert.equal(JSON.stringify(pose),original);
    const joints=kit.slots.map(i=>kit.joints[i].matrixWorld.toArray());
    const layers={};
    for(const [name,part] of kit.garments){
      const panel=name.split(' / ')[1];
      if(!['shorts','hood','jacket','shoe'].includes(panel))continue;
      const points=layers[panel]??=[];
      for(let i=0;i<part.geometry.attributes.position.count;i+=7){
        points.push(part.getVertexPosition(i,new Vector3()));
      }
    }
    return {joints,layers};
  };
  try{
    const start=sample(),moving=sample(air);
    assert.deepEqual(start.joints,moving.joints);
    for(const panel of ['shorts','hood','jacket','shoe']){
      const points=start.layers[panel];
      assert.ok(points?.length,panel);
      const peak=points.reduce((d,p,i)=>Math.max(d,p.distanceTo(moving.layers[panel][i])),0);
      if(panel==='shoe')assert.equal(peak,0);
      else assert.ok(peak>.05&&peak<3,panel+' travel '+peak);
    }
    assert.deepEqual(sample(air),moving);
    assert.deepEqual(sample(),start);
  }finally{
    kit.dispose();
    material.dispose();
  }
});

test('a pendant rotates from its stud, survives a face upload and returns to rest',()=>{
  const form=new Sculpt(),material=new MeshBasicMaterial(),pivot=[4,-4,0];
  form.oval(pivot,[.2,.2,.2],'#FFDA90');
  const finish=form.pendant(pivot);
  form.oval([4,-5,0],[.46,.7,.1],'#FFDA90');
  finish();
  const {mesh}=form.finish(material,'Earring');
  try{
    const swing=jewelry([mesh]),{position:p,normal:n}=mesh.geometry.attributes;
    const pos=p.array.slice(),normals=n.array.slice(),cut=mesh.geometry.userData.pendants[0].start;
    const draw=()=>swing(.67,.94,.31,.12,air);
    draw();
    const turned=p.array.slice();
    const version=p.version;
    draw();
    assert.equal(p.version,version);
    assert.deepEqual(turned.subarray(0,cut),pos.subarray(0,cut));
    assert.notDeepEqual(turned,pos);
    p.array.set(pos);
    p.needsUpdate=true;
    draw();
    assert.deepEqual(p.array,turned);
    swing(0,0,0,0);
    assert.deepEqual(p.array,pos);
    assert.deepEqual(n.array,normals);
  }finally{
    mesh.geometry.dispose();
    material.dispose();
  }
});

test('a sewn ribbon keeps its pin, length and normals through repeated offscreen updates',()=>{
  // A dark fixed panel and a split ribbon share one geometry and ink.
  const g=new BufferGeometry();
  const p=new Float32BufferAttribute([0,50,1, 1,50,1, 1,51,1, 0,60,2, -.5,46,2, .5,46,2],3);
  const n=new Float32BufferAttribute(new Array(6).fill([0,0,1]).flat(),3);
  g.setAttribute('position',p);
  g.setAttribute('normal',n);
  g.setIndex([0,1,2,3,4,5]);
  g.addGroup(0,3,0);
  g.addGroup(3,3,1);
  g.userData.panels=['fixed','ribbon'];
  try{
    const apply=gearMotion({profile:{},garments:new Map([['Accessories',{geometry:g}]])});
    const pos=p.array.slice(),normals=n.array.slice();
    for(let i=0;i<60;i++)apply(i%2?air:{near:air.far,far:air.near});
    for(const buffer of [p,n])assert.deepEqual(buffer.updateRanges,[{start:12,count:6}]);
    assert.deepEqual(p.array.subarray(0,12),pos.subarray(0,12));
    assert.deepEqual(n.array.subarray(0,12),normals.subarray(0,12));
    assert.notDeepEqual(p.array,pos);
    assert.notDeepEqual(n.array,normals);
    for(const j of [4,5]){
      const end=new Vector3().fromBufferAttribute(p,j);
      const pin=new Vector3(pos[3*j],60,2),normal=new Vector3().fromBufferAttribute(n,j);
      assert.ok(Math.abs(end.distanceTo(pin)-14)<1e-5);
      assert.ok(Math.abs(normal.length()-1)<1e-6);
      assert.ok(Math.abs(end.sub(pin).dot(normal))<1e-5);
    }
    const version=p.version;
    apply(air);
    assert.equal(p.version,version);
    apply();
    assert.deepEqual(p.array,pos);
    assert.deepEqual(n.array,normals);
  }finally{
    g.dispose();
  }
});
