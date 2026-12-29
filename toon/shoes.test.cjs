const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {MeshBasicMaterial,Vector3} from 'three';
  export {soleHeight} from './shoes';
  export {ankleY,legJoint} from './mesh';
  export {rest,yawPitch} from './rig';
  export {athlete,signatureKit} from './roster';
  export {athleteKit} from './kit';
  export {default as cuts} from './cuts.json';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {MeshBasicMaterial,Vector3,athlete,
  signatureKit,athleteKit,cuts,rest,ankleY,legJoint,soleHeight,yawPitch}=mod.exports;

// Free run at 60 Hz. Mina T144-149 and Malik T144-150, then a clear swing.
const plants={
  mina:[[7.4,0],[9.1,0],[10.9,0],[14.2,0],[21.6,0],[33.7,.009]],
  malik:[[8.1,0],[9.4,0],[10.8,0],[13.3,0],[17.7,0],[26.3,.003],[36.2,.017]]
};
for(const [id,steps] of Object.entries(plants))test(id+' rolls through the loaded toe and unfolds in flight',()=>{
  const b=athlete(id),pose=rest(b),material=new MeshBasicMaterial();
  const paint={fill:material,bodyInk:material,cloth:()=>material};
  const kit=athleteKit(b,paint,signatureKit(id),cuts.dani,()=>new Map());
  try{
    for(const side of [-1,1]){
      const mesh=kit.garments.get((side===1?'Left':'Right')+' shoe / shoe');
      const toe=kit.joints.find(j=>j.name===(side===1?'toe1-1.L':'toe1-1.R'));
      const inverse=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(toe)];
      const foot=pose[legJoint(side)+2],point=new Vector3(),p=mesh.geometry.attributes.position;
      for(const [degrees,lift] of [[0,0],...steps,[65,.15],[0,0]]){
        const pitch=degrees*Math.PI/180;
        foot.rotation.copy(yawPitch(side*1.2,pitch));
        foot.at.y=soleHeight(pitch)+lift/b.unit;
        const snapshot=JSON.stringify(pose);
        kit.apply(pose);
        kit.root.updateMatrixWorld(true);
        assert.equal(JSON.stringify(pose),snapshot);
        const planted=new Vector3(side*b.hip,0,7.36).applyMatrix4(inverse).applyMatrix4(toe.matrixWorld);
        const anchor=new Vector3(0,-ankleY,7.36).applyQuaternion(foot.rotation).add(foot.at);
        assert.ok(Math.hypot(planted.x-anchor.x,planted.z-anchor.z)<1e-6);
        const bend=-toe.rotation.x;
        if(lift>.06||!pitch)assert.ok(Math.abs(bend)<1e-6);
        else assert.ok(bend>.35*pitch&&bend<.7*pitch);
        let low=Infinity,tip=0;
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i);
          if(point.y>2.4)continue;
          const y=mesh.applyBoneTransform(i,point).y;
          low=Math.min(low,y*b.unit);
          if(p.getZ(i)>10.3){
            const rigid=new Vector3(p.getX(i)-side*b.hip,p.getY(i)-ankleY,p.getZ(i))
              .applyQuaternion(foot.rotation).add(foot.at);
            tip=Math.max(tip,(y-rigid.y)*b.unit);
          }
        }
        assert.ok(Math.abs(low-lift)<.0005,'floor '+low+' target '+lift);
        if(degrees>30&&lift<.02)assert.ok(tip>.004,'tip '+tip);
        if(lift>.06)assert.ok(tip<1e-5);
      }
      kit.root.position.y=.1;
      foot.rotation.copy(yawPitch(0,.5));
      foot.at.y=soleHeight(.5);
      kit.apply(pose);
      assert.ok(Math.abs(toe.rotation.x)<1e-6,'whole player is airborne');
      kit.root.position.y=0;
    }
  }finally{kit.dispose();material.dispose();}
});
