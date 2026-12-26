// From Web run node --test src/render/play/runLine.test.cjs.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');

// Load the same solver, two-bone rig, and support profile as the game.
// Keep the bundle in memory so the test does not write to the app.
test('straight recovery through braking, change of direction and lift',async()=>{
  const {outputFiles}=buildSync({
    stdin:{resolveDir:__dirname,contents:`
      export {Quaternion,Vector3} from 'three';
      export {createRunLine} from './plant.ts';
      export {hipY, kneeY, ankleY, Joint} from '../toon/mesh.ts';
      export {soleHeight} from '../toon/shoes.ts';
    `},
    bundle:true,write:false,platform:'node',format:'esm'
  });
  const {Quaternion,Vector3,createRunLine,hipY,kneeY,ankleY,Joint,soleHeight}=await import(
    'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

  const dt=1/60, body={unit:.02};
  const limbs=[Joint.RThigh,Joint.LThigh];
  const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);

  // A 60 cm guard stance, moving along the positive Z axis. Vary the
  // pitch and facing while preserving exactly the same ground clearance.
  function step(sample,{heading=0,travel=heading,pitch=0,width=15,lift=7,
                        weight=1,speed=6,elapsed=dt,reset=false}={}){
    const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion()}));
    const up=new Vector3(0,1,0),forward=new Quaternion().setFromAxisAngle(up,heading);
    pose[Joint.Hip].at.y=51;
    const raw=[];
    for(const j of limbs){
      const side=j===Joint.LThigh?1:-1,shoe=pose[j+2];
      pose[j].at.set(4*side,51,0).applyQuaternion(forward);
      shoe.at.set(side*width,soleHeight(pitch)+lift,7*side).applyQuaternion(forward);
      shoe.rotation.setFromAxisAngle(new Vector3(1,0,0),pitch).premultiply(forward);
      raw.push({at:shoe.at.clone(),q:shoe.rotation.clone()});
    }
    sample(pose,travel,speed,weight,elapsed,reset);
    const across=new Vector3(1,0,0).applyQuaternion(forward);
    return limbs.map((j,i)=>{
      const shoe=pose[j+2],delta=shoe.at.clone().sub(raw[i].at);
      assert.deepEqual(shoe.rotation,raw[i].q);
      eq(delta.y,0);
      if(delta.lengthSq()){
        eq(pose[j].at.distanceTo(pose[j+1].at),hipY-kneeY);
        eq(pose[j+1].at.distanceTo(shoe.at),kneeY-ankleY);
        assert.ok(pose[j+1].at.clone().sub(pose[j].at).applyQuaternion(forward.clone().invert()).z>0);
      }
      return {delta,across:Math.abs(shoe.at.dot(across))};
    });
  }
  const unchanged=pair=>pair.forEach(({delta})=>eq(delta.lengthSq(),0));
  for(const heading of [0,Math.PI,.88,-.88]){
    const line=createRunLine(body);
    unchanged(step(line,{heading,reset:true,lift:0}));
    // A change of intent cannot reposition a shoe already on the floor.
    unchanged(step(line,{heading,lift:0}));
    unchanged(step(line,{heading,width:5.6}));
    for(let i=0;i<8;i++)step(line,{heading,pitch:.37});
    const at=step(line,{heading,lift:0});
    for(const {across} of at)assert.ok(across>=4&&across<5);
    // With a defensive post immediately after landing, do not rotate
    // the offset with the chest, even when the heel rolls just above the court.
    for(const lift of [0,.4,0]){
      const post=step(line,{heading,travel:heading+.9,speed:2,weight:0,lift});
      post.forEach(({delta},i)=>eq(delta.distanceTo(at[i].delta),0));
    }
    for(let i=0;i<10;i++)step(line,{heading,weight:0});
    unchanged(step(line,{heading,weight:0}));
    // A replay seek starts from the authored pose.
    for(let i=0;i<5;i++)step(line,{heading});
    unchanged(step(line,{heading,elapsed:.2}));
  }

  const lateral=createRunLine(body);
  unchanged(step(lateral,{reset:true}));
  for(let i=0;i<10;i++)unchanged(step(lateral,{heading:.12*(i+1)}));
});
