const assert=require('node:assert/strict');
const {test}=require('node:test');
const rig=require('./v2Rig.cjs');

// Standalone driver boundary probe with the observed native lift and
// release offsets from floater entry. No recorded pose data required.
test('60 Hz supported push yields, rises and clears before release',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  const rise=[0.01598089374601841, 0.09674353152513504, 0.17585085332393646, 0.25194939970970154, 0.32373687624931335, 0.38998526334762573, 0.4495607316493988, 0.5014443397521973, 0.5447479486465454, 0.5787307620048523, 0.6028112769126892, 0.6165775656700134, 0.6200000047683716];
  for(const swing of [7,14])for(const active of [true,false]){
    const body=gameAthlete('nour_el_sayed'),step=createFinishStep(body);
    const hips=[],dt=1/60,lift=9,release=21;
    for(let i=-2;i<=release;i++){
      const pose=rest(body),z=i<lift?0:rise[i-lift];
      const origin=v(0,z,i*4*dt).multiplyScalar(1/body.unit);
      for(const j of [7,14]){
        pose[j].rotation.identity();
        pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/body.unit;
      }
      // Bent elbows give room to carry both wrists without changing reach.
      for(const j of [9,16])pose[j].at.z-=5;
      const original=JSON.stringify(pose),before=JSON.parse(original);
      step.apply({actionId:i<0?A.Dribble:A.Floater,actionSerial:i<0?1:2,
        vx:0,vy:4,z,scoreStyle:i>=0&&!active?3:0},pose,origin,dt,i<lift,i<release);
      if(!active||i<0||i>=16)assert.equal(JSON.stringify(pose),original);
      for(const j of [10,17,19,38])assert.deepEqual(JSON.parse(JSON.stringify(pose[j])),before[j]);
      if(!active||i<0)continue;
      hips[i]=(pose[0].at.y+origin.y)*body.unit;
      const lows=[7,14].map(j=>{
        const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y);
        return (pose[j].at.y+origin.y-soleHeight(pitch))*body.unit;
      });
      assert.ok(i<lift?Math.abs(Math.min(...lows))<.001:Math.min(...lows)>.001);
    }
    if(active){
      assert.ok(hips[6]<hips[4]-.02);
      assert.ok(hips[6]<hips[7]&&hips[7]<hips[8]&&hips[8]<hips[lift]);
    }
  }
});

test('60 Hz floater unwinds the load through toe-off on either leg',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  const body=gameAthlete('nour_el_sayed'),dt=1/60;
  for(const swing of [7,14]){
    const step=createFinishStep(body),hips=[];
    // Start in stride, then use the measured vertical travel through lift.
    const heights=[.015980894,.096743532,.175850853,.2519494];
    for(let i=-2;i<9+heights.length;i++){
      const pose=rest(body),z=heights[i-9]??0;
      const origin=v(0,z,4*i*dt).multiplyScalar(1/body.unit);
      for(const j of [7,14]){
        pose[j].rotation.identity();
        pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/body.unit;
      }
      for(const j of [9,16])pose[j].at.z-=5;
      const restY=pose[0].at.y;
      step.apply({actionId:i<0?A.Dribble:A.Floater,actionSerial:i<0?1:2,
        vx:0,vy:4,z,scoreStyle:0},pose,origin,dt,!z,true);
      hips[i]=z+(pose[0].at.y-restY)*body.unit;
    }
    assert.ok(hips[6]<-.08,'preserve supported compression');
    assert.ok(hips[8]-hips[7]>.025,'extend during support');
    assert.ok(hips[9]-hips[8]>.04,'continue through lift');
    for(let i=10;i<hips.length;i++){
      assert.ok(Math.abs(hips[i]-2*hips[i-1]+hips[i-2])<.04,'avoid a late velocity step');
    }
  }
});
