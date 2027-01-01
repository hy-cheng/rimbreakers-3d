const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {Mesh,MeshBasicMaterial,Uint8BufferAttribute} from 'three';
  export {Tailor,v} from './mesh';
  export {Sculpt} from './heads/sculpt';
  export {courtDetail} from './courtDetail';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {courtDetail,Tailor,v,Sculpt,Mesh,MeshBasicMaterial,Uint8BufferAttribute}=mod.exports;

const active=g=>g.index.array.subarray(g.drawRange.start,g.drawRange.start+g.drawRange.count);
function sheet(g,sign=1){
  const a=active(g),p=g.attributes.position;
  let area=0;
  for(let i=0;i<a.length;i+=3){
    const u=a[i],v=a[i+1],w=a[i+2];
    const cross=(p.getX(v)-p.getX(u))*(p.getY(w)-p.getY(u))-
      (p.getX(w)-p.getX(u))*(p.getY(v)-p.getY(u));
    assert.ok(sign*cross>0,'reversed or degenerate triangle');
    area+=cross/2;
  }
  assert.ok(Math.abs(sign*area-1)<1e-5,'lost or overlapping area');
}
test('court and portrait share the same skin, contour, winding and complete silhouette',()=>{
  for(const flip of [false,true]){
    const sculpt=new Sculpt();
    sculpt.grid(31,19,(u,t)=>({p:[u,t,0],c:'#E87E27'}),false,flip);
    const {mesh}=sculpt.finish(new MeshBasicMaterial(),'Fringe');
    const g=mesh.geometry,indices=g.index.array.slice(),pos=g.attributes.position;
    const edge=new Mesh(g,mesh.material);
    mesh.add(edge);
    const select=courtDetail(mesh);
    const index=g.index;
    select(320);
    assert.deepEqual(active(g),indices);
    select(140);
    assert.equal(g,edge.geometry);
    assert.equal(g.attributes.position,pos);
    assert.ok(active(g).length<indices.length*.4);
    sheet(g,flip?-1:1);
    // Small camera oscillations do not cause the detail to flicker.
    const count=g.drawRange.count;
    select(285);
    assert.equal(g.drawRange.count,count);
    select(440);
    select(285);
    assert.deepEqual(active(g),indices);
    assert.equal(g.index,index);
    g.dispose();mesh.material.dispose();
  }
});

test('a thin painted lock boundary survives the court index reduction',()=>{
  const sculpt=new Sculpt();
  sculpt.grid(16,16,(u,t)=>({p:[u,t,0],c:'#9c405b'}));
  const {mesh}=sculpt.finish(new MeshBasicMaterial(),'Swept lock');
  const g=mesh.geometry;
  const flow=new Uint8BufferAttribute(new Uint8Array(17*17*4),4,true);
  const crest=7*17;
  for(let i=0;i<17;i++)flow.setZ(crest+i,1);
  g.setAttribute('lockFlow',flow);
  const select=courtDetail(mesh);
  const source=active(g).slice();
  select(170);
  const retained=new Set(active(g));
  assert.ok(retained.size<17*17);
  assert.ok([...retained].some(i=>i>crest&&i<crest+16),'lost the lock crest');
  sheet(g);
  select(600);
  assert.deepEqual(active(g),source);
  g.dispose();mesh.material.dispose();
});

function garment(name,build){
  const m=new Tailor();
  build(m);
  const g=m.finish();
  g.clearGroups(); // kit.piece creates a single material per fitted panel
  const mesh=new Mesh(g,new MeshBasicMaterial());
  mesh.name=name;
  const source=g.index.array.slice();
  const select=courtDetail(mesh);
  select(130);
  const retained=new Set(active(g));
  assert.ok(retained.size<g.attributes.position.count);
  select(420);
  assert.deepEqual(active(g),source);
  g.dispose();mesh.material.dispose();
  return {retained,g};
}
const grid=(y,h=16)=>Array.from({length:h+1},(_,j)=>
  Array.from({length:17},(_,i)=>v(i/16,y+j/h,0)));

test('both sides of fabric dye splits, folds and small tags remain connected',()=>{
  const {retained,g}=garment('shirt',m=>{
    const rows=grid(3);
    rows[7].forEach(p=>p.z=.18);
    m.grid(rows,(_,j)=>j<3?'#111111':'#EEEEEE',false);
    m.grid([[v(1,0),v(2,0)],[v(1,1),v(2,1)]],'#123456',false);
  });
  const p=g.attributes.position;
  const at=y=>[...retained].filter(i=>p.getY(i)===y);
  assert.ok(at(3+7/16).length>=9);
  assert.equal(new Set(at(3+3/16).map(i=>g.attributes.color.getX(i))).size,2);
  assert.equal(at(0).length+at(1).length,4);
});

test('court draw includes every support point through the raised toe',()=>{
  const {retained,g}=garment('Left shoe / shoe',m=>{
    m.grid(grid(.33),'#AF2C72',false);
    m.grid(grid(3),'#563490',false);
  });
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<1.5)assert.ok(retained.has(i));
});
