const {buildSync}=require('esbuild');
const {test}=require('node:test');
const assert=require('node:assert/strict');
test('loose hair moves relative to the scalp',()=>{
  const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
    export {Vector3,MeshBasicMaterial} from 'three';
    export {createHead} from './index';
    export {isMens} from '../roster';
    export {cast} from './cast';
    export {profiles} from '../../circuit/recruits/profiles';
    export {recruitHead} from '../../circuit/recruits/portrait';
    export {createCircuitHead} from '../../circuit/heads';
  `},bundle:true,write:false,platform:'node',format:'cjs'});
  const mod={};
  new Function('module',outputFiles[0].text)(mod);
  const {Vector3,MeshBasicMaterial,createHead,cast,isMens,profiles,recruitHead,createCircuitHead}=mod.exports;
  const material=new MeshBasicMaterial();
  function check(id,head){
    const parts=head.root.children.filter(m=>m.isSkinnedMesh);
    if(id==='kira'||id==='lark'){
      const required=id==='kira'?'Bow':'bob 0';
      assert.ok(parts.some(m=>m.skeleton.bones[0].name===required),id+' missing '+required);
    }
    for(const mesh of parts){
      const root=mesh.skeleton.bones[0].name;
      if(/^(Crown|Fringe)/.test(root))continue;
      const p=mesh.geometry.attributes.position;
      // Sample both forked hems separately and the lowest point on each hairpiece.
      for(const side of root==='Bow'?[-1,1]:[0]){
        let tip=-1;
        for(let i=0;i<p.count;i++){
          if(side*p.getX(i)<0)continue;
          if(tip<0||p.getY(i)<p.getY(tip))tip=i;
        }
        assert.ok(tip>=0,id+' '+root);
        const samples=[0,.15,.3,.45].map(time=>{
          head.update(time,.8,0,0);
          head.root.updateMatrixWorld(true);
          if(root==='Bow'){
            const knot=mesh.getVertexPosition(0,new Vector3());
            assert.ok(knot.distanceTo(new Vector3().fromBufferAttribute(p,0))<1e-4);
          }
          return mesh.getVertexPosition(tip,new Vector3());
        });
        const travel=Math.max(...samples.flatMap(a=>samples.map(b=>a.distanceTo(b))));
        assert.ok(travel>(root==='Bow'?1.5:id==='lark'?1:.05),id+' '+root+' '+travel);
      }
    }
    head.dispose();
  }
  for(const id of Object.keys(cast).filter(id=>!isMens(id)))check(id,createHead(id,cast[id].base,material));
  for(const [id,p] of Object.entries(profiles))if(!p.mens)check(id,recruitHead(id,p.skin,material));
  for(const id of ['mimic','streamer','blackout','ren','rin','specs'])check(id,createCircuitHead(id,'#FFDAC8',material));
});
