const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {buildSync}=require('esbuild');

// Exercise the same private roll and rigid hand transport as the driver.
const source=readFileSync(join(__dirname,'driver.ts'),'utf8');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,loader:'ts',
  contents:source+'\nexport {splitRoll,carryPalm};'},
  bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {splitRoll,carryPalm}=mod.exports;
const {Vector3,Quaternion}=require('three');

test('pad contact, completed withdrawal and aligned hands retain the original roll',()=>{
  for(const load of [0,.1,.35,.7,1]){
    for(const room of [-2,0,.42])assert.equal(splitRoll(load,room,-.8),.32*load);
    assert.equal(splitRoll(load,12,.85),.32*load);
  }
  assert.equal(splitRoll(0,12,-.8),0);
});

test('separation unwinds a bent hand progressively on both sides without moving its socket',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const wrist=side===1?17:10,start=side===1?38:19;
    const fingers=new Vector3(0,-1,0),fore=new Vector3(.8*side,.6,0);
    const swing=new Quaternion().setFromUnitVectors(fingers,fore);
    let previous=0;
    for(let i=0;i<=hz;i++){
      const room=.42+6*i/hz;
      const roll=splitRoll(.35,room,fingers.dot(fore));
      assert.ok(roll>=previous&&roll<1);
      previous=roll;
      const pose=Array.from({length:57},(_,k)=>({
        at:new Vector3(side*k,-k,k/2),rotation:new Quaternion()
      }));
      const pivot=pose[wrist].at.clone(),before=pose.map(j=>j.at.clone());
      const delta=new Quaternion().slerp(swing,roll);
      carryPalm(pose,side,pivot,delta);
      assert.deepEqual(pose[wrist].at,pivot);
      for(const [k,j] of pose.entries()){
        if(k===wrist||k===wrist+1||k>=start&&k<start+19){
          assert.ok(j.at.distanceTo(before[k].sub(pivot).applyQuaternion(delta).add(pivot))<1e-9);
          assert.ok(1-j.rotation.dot(delta)<1e-9);
        }else assert.deepEqual(j.at,before[k]);
      }
    }
    assert.ok(previous>.32*.35);
  }
});
