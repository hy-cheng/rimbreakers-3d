const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const api={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostFinish} from './actions/postFinish';
  export {createBase} from '../toon/femaleBase';
  export {armJoint,bindPoints,digitIndex,v} from '../toon/mesh';
  export {grip} from '../toon/grip';
  export {Quaternion,MeshBasicMaterial} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(api);
const {createPostFinish,createBase,armJoint,bindPoints,digitIndex,v,grip,Quaternion,MeshBasicMaterial}=api.exports;

function sampleCurl(side,hz){
  const finish=createPostFinish();
  return free=>finish(side,new Quaternion(),v(0,-13.65),v(),v(0,0,9),v(1),1,free,1/hz).curl;
}

test('post fingers close at the same rate through the free handoff',()=>{
  for(const hz of [60,120,144]){
    const sample=sampleCurl(-1,hz);
    assert.equal(sample(undefined),.22);
    let last=.22;
    for(let i=0;i<hz*.06;i++){
      const curl=sample(i/hz);
      assert.ok(curl>=last&&curl-last<=5.51/hz);
      last=curl;
    }
    assert.equal(last,.47);
    assert.equal(sample(undefined),.22);
  }
});

test('D10 Jade T2506-08 shooting pads and mirrored fit retain the last touch',()=>{
  // Court ball minus wrist, in the measured wrist frame and binding units.
  // Hold the wrist fixed to isolate the effect of distal joint flexion.
  const centers=[[-.00006,-3.74018,8.91741],[.45265,-7.91694,9.75171],[.68595,-13.58858,10.33958]];
  const unit=.019216624,radius=.149072/unit;
  const body={id:'jade',shoulder:7.2447375,hip:4.52743,build:.87815,muscle:.9207975,skin:'#ffffff'};
  const fill=new MeshBasicMaterial(),base=createBase(body,{fill});
  const mesh=base.parts.get('athlete'),{skinIndex,skinWeight}=mesh.geometry.attributes;
  const pose=bindPoints(body).map(at=>({at,rotation:new Quaternion()}));
  for(const side of [-1,1]){
    const sample=sampleCurl(side,60),vertices=[];
    for(let i=0;i<skinIndex.count;i++){
      let k=0;
      for(let j=1;j<4;j++)if(skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k))k=j;
      const bone=base.drive[skinIndex.getComponent(i,k)];
      if(bone>=digitIndex(side,1)&&bone<digitIndex(side,3))vertices.push(i);
    }
    function gap(i,curl){
      const center=v(...centers[i]);
      center.x*=-side;
      grip(pose,armJoint(side),v(),v(0,-1),v(0,0,1),curl,i?.36:.76,i?undefined:{center,radius});
      base.apply(pose);
      base.root.updateMatrixWorld(true);
      let distance=Infinity;
      const p=v();
      for(const index of vertices)distance=Math.min(distance,mesh.getVertexPosition(index,p).distanceTo(center));
      return (distance-radius)*unit*1000;
    }
    assert.ok(Math.abs(gap(0,sample(undefined))+.6)<.3);
    assert.ok(Math.abs(gap(1,.47)+7.8)<.3);
    const parting=gap(1,sample(0));
    assert.ok(parting>-1.5&&parting<1);
    assert.ok(gap(2,sample(.02))>40);
  }
  base.dispose();
  fill.dispose();
});
