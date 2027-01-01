const test=require('node:test'),assert=require('node:assert/strict');
const result=require('esbuild').buildSync({entryPoints:[__dirname+'/index.ts'],platform:'node',bundle:true,write:false});
const mod={};
new Function('module','require',result.outputFiles[0].text)(mod,require);
for(const bare of [false,true])test(bare?'Bare mannequin':'Dressed mannequin',()=>{
 const model=mod.exports.build(bare);
 model.updateMatrixWorld();
 let low=Infinity,high=-Infinity,faces=0;
 const names=[];
 model.traverse(m=>{
  if(!m.isMesh||m.name==='Silhouette')return;
  names.push(m.name);
  const {position,normal}=m.geometry.attributes;
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite),m.name);
  faces+=(m.geometry.index?.count??position.count)/3;
  m.geometry.computeBoundingBox();
  const b=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
  low=Math.min(low,b.min.y);high=Math.max(high,b.max.y);
 });
 console.log({low,high,faces});
 const anatomy=model.getObjectByName('Anatomy').geometry;
 assert.ok(anatomy.attributes.position.count>5000);
 assert.deepEqual(anatomy.attributes.position.array,new Float32Array(require('./anatomy.json').points));
 assert.equal(!!model.getObjectByName('Silver crown'),!bare);
 assert.ok(anatomy.index.array.every(i=>i<anatomy.attributes.position.count));
 assert.ok(Math.abs(low)<10&&high>920&&high<965);
});
