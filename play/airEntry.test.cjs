const assert=require('node:assert/strict');
const {test}=require('node:test');
const rig=require('./v2Rig.cjs');
test('running layup starts above court on either side without borrowing a plant',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  for(const id of ['nour_el_sayed','malik'])for(const side of [-1,1]){
    for(const style of [0,2]){
      const b=gameAthlete(id),load=createFinishStep(b),dt=1/60;
      let previous;
      for(let i=-2;i<=8;i++){
        const pose=rest(b),origin=v(0,0,(i<0?6*i:i)/60/b.unit);
        const z=i<0?0:.04+i*.06;
        for(const j of [7,14]){
          const sign=(j===7?1:-1)*side;
          pose[j].rotation.identity();
          pose[j].at.z=sign*(i<0?-.32:.30)/b.unit;
          pose[j].at.y=soleHeight(0)+(.09+z)/b.unit;
        }
        const original=JSON.stringify(pose);
        load.apply({actionId:i<0?A.Dribble:side<0?A.Layup_L:A.Layup_R,
          actionSerial:i<0?1:2,vx:0,vy:i<0?6:1,z,scoreStyle:i<0?0:style},
          pose,origin,dt,i<0,true);
        if(style||i<0||i>=7)assert.equal(JSON.stringify(pose),original);
        const feet=[7,14].map(j=>pose[j].at.clone().add(origin).multiplyScalar(b.unit));
        if(!style&&i>=0)feet.forEach((f,j)=>{
          assert.ok(f.y>soleHeight(0)*b.unit+.001);
          assert.ok(f.distanceTo(previous[j])<.25);
        });
        previous=feet;
      }
    }
  }
});
