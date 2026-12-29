const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const mod={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostKick} from './actions/postShot';
  export {bindPoints} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(mod);
const {createPostKick,bindPoints,Quaternion}=mod.exports;

for(const side of [-1,1])for(const apex of [.62,1.2])
test('Post kick carries the last clearance through hit stop at 60 Hz '+side+' '+apex,()=>{
  const kick=createPostKick(),p={index:0,team:0,x:0,y:0,faceX:1,faceY:0};
  const guard={index:1,team:1,x:.62,y:0};
  const s={players:[p,guard]};
  const pose=bindPoints({hip:5,shoulder:10}).map(at=>({at,rotation:new Quaternion()}));
  function fit(z,launch){
    p.z=z;
    const out=kick.fit(pose,s,p,1/60,launch,true);
    assert.equal(kick.previous(out),pose);
    for(const j of [0,1,2,3,4,8,9,10,15,16,17])assert.equal(out[j],pose[j]);
    return out;
  }
  fit(.06,side);
  fit(.1);
  guard.x=1;
  let last;
  for(let i=3;i<=30;i++)last=fit(apex*(1-(1-i/30)**2));
  s.blocked=true;
  for(let i=0;i<16;i++){
    guard.x=.5+i/30;
    const held=fit(apex);
    for(const j of [5,6,7,12,13,14]){
      assert.ok(held[j].at.distanceTo(last[j].at)<1e-10);
      assert.ok(1-Math.abs(held[j].rotation.dot(last[j].rotation))<1e-12);
    }
  }
  for(let i=1;i<=30;i++){
    const next=fit(apex*(1-(i/30)**2));
    for(const j of [5,6,12,13])
      assert.ok(Math.abs(next[j].at.distanceTo(next[j+1].at)-pose[j].at.distanceTo(pose[j+1].at))<1e-10);
    last=next;
  }
  assert.equal(last,pose);
  assert.equal(kick.fit(pose,s,p,1/60,undefined,false),pose);
});
