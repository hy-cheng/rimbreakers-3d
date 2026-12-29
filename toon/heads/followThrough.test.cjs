const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {MeshBasicMaterial,Vector3} from 'three';
  export {recruitHead} from '../../circuit/recruits/portrait';
  export {recruitBody} from '../../circuit/recruits/profiles';
  export {liveInertia} from '../../play/inertia';
  export {smooth} from '../mesh';
  export {rest,yawPitch} from '../rig';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {MeshBasicMaterial,Vector3,recruitHead,recruitBody,liveInertia,smooth,rest,yawPitch}=mod.exports;

// Accelerate, bend through a cut and plant at frame 84. The old rigid
// brush could jump nearly 12 units in a single frame *after* the stop.
for(const [id,height,count] of [['bly',76,1],['nae',71,1],['paloma',75,2],['odette',80,1]]){
  test(id+' carries through both turns and settles without kicking back',()=>{
    const b=recruitBody(id,height),material=new MeshBasicMaterial();
    const head=recruitHead(id,b.skin,material);
    try{
      const lengths=head.root.children.filter(m=>m.isSkinnedMesh&&
        m.skeleton.bones[0].name===(id==='odette'?'fall 0':'Plait root'));
      assert.equal(lengths.length,count,id);
      for(const direction of [-1,1])checkTurn(lengths,direction);
    }finally{
      head.dispose();
      head.root.traverse(o=>o.geometry?.dispose());
      material.dispose();
    }

    function checkTurn(lengths,direction){
      const air=liveInertia(),origin=new Vector3();
      const tips=lengths.map(m=>{
        const p=m.geometry.attributes.position;
        let end=0;
        for(let i=1;i<p.count;i++)if(p.getY(i)<p.getY(end))end=i;
        return {m,end,previous:new Vector3(),range:0,peak:0,late:0};
      });
      let last=0;
      for(let i=0;i<=204;i++){
        const speed=.96*smooth(i/30)*(1-smooth((i-72)/12));
        const yaw=direction*1.15*smooth((i-36)/36),q=yawPitch(yaw),pose=rest(b);
        for(const joint of pose){
          joint.at.applyQuaternion(q);
          joint.rotation.copy(q);
        }
        origin.addScaledVector(new Vector3(Math.sin(yaw),0,Math.cos(yaw)),speed*7.4/.019/60);
        const {hair}=air.sample(pose,origin,i/60,speed);
        head.update(i/60,hair.pace,60*(yaw-last),0,0,0,{effort:speed},pose,hair);
        last=yaw;
        head.root.updateMatrixWorld(true);
        for(const tip of tips){
          const point=tip.m.getVertexPosition(tip.end,new Vector3());
          if(!i)tip.first=point.clone();
          tip.range=Math.max(tip.range,tip.first.distanceTo(point));
          const step=tip.previous.distanceTo(point);
          if(i>84&&step>tip.peak){tip.peak=step;tip.frame=i;}
          if(i>144)tip.late=Math.max(tip.late,step);
          tip.previous.copy(point);
        }
      }
      for(const [i,{range,peak,frame,late}] of tips.entries()){
        const label=id+' braid '+i+' turn '+direction;
        assert.ok(range>7,label+' lost its swing '+range);
        assert.ok(peak<5,label+' post-plant kick '+peak+' at '+frame);
        assert.ok(late<.5,label+' late rebound '+late);
      }
    }
  });
}
