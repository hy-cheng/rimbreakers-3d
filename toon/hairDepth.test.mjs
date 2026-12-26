// node src/render/toon/hairDepth.test.mjs from Web
import assert from 'node:assert/strict';
import {BufferGeometry, Float32BufferAttribute, Group, Mesh} from 'three';
import {hairDepth} from './hairDepth.ts';

function lock(x,y,z,finish=.16) {
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([x-1,y+1,z, x,y-1,z, x+1,y+1,z],3));
  g.setAttribute('headArt',new Float32BufferAttribute([.2,0,finish, .2,0,finish, .2,0,finish],3));
  return new Mesh(g.setIndex([0,1,2]));
}
const at=(t,x,y)=>{
  const {data,width,height}=t.image;
  return data[Math.floor((y+2)*height/8)*width+Math.floor((x+6)*width/12)]/25.5;
};
const head=new Group();
head.add(lock(0,1,5),lock(-2,1,-4),lock(2,0,6,.65));
const bare=hairDepth(head);
assert(!bare.image.data.some(x=>x),'Face, nape and spectacles must leave a bare brow clear');
const bang=lock(-2,1,6);
head.add(bang,lock(-2,1,4));
const left=hairDepth(head);
assert.equal(at(left,-2,1),6);
assert.equal(at(left,2,1),0);
assert.equal(at(left,-2,-.2),0);
head.remove(bang);
head.add(lock(2,1,6));
const right=hairDepth(head);
assert.equal(at(right,-2,1),4);
assert.equal(at(right,2,1),6);
assert.equal(at(right,0,1),0);
assert.equal(at(left,2,1),0,'One portrait cannot replace another portrait’s depth');
for(const t of [bare,left,right])t.dispose();
console.log('Passed bare crown, depth order, asymmetric bangs and independent portraits.');
