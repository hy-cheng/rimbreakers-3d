const test=require('node:test');
const assert=require('node:assert/strict');
const {Vector3}=require('three');
const dir=process.env.RB_BETWEEN_C5;
const read=name=>JSON.parse(require('node:zlib').gunzipSync(
  require('node:fs').readFileSync(require('node:path').join(dir,name+'.gz'))));

// Same complete startup and displayed samples as betweenPickup.test.cjs.
for(const key of ['between260','between323','betweenKira']){
  test('receiving support '+key,{skip:!dir},()=>{
    const {rows,entry,slot}=read(key+'-action-driver.json');
    const player=i=>rows[Math.floor(i)-rows[0].i].state.players[slot];
    const carry=rows.find(r=>r.i>entry&&player(r.i).actionId===5).i;
    const shot=rows.find(r=>r.i>carry&&player(r.i).actionId===26).i;
    for(const rate of ['native','half']){
      const samples=read(key+'-'+rate);
      const floor=samples.find(r=>r.i>=entry&&r.world[1]<=rows[Math.floor(r.i)-rows[0].i].radius+1e-6);
      assert.ok(floor.i<carry&&samples.at(-1).i>shot+12);
      for(const {i,joints} of samples){
        if(i<floor.i||i>shot+12)continue;
        const at=j=>new Vector3().fromArray(joints[j]);
        const {faceX,faceY}=player(i);
        const lateral=new Vector3(faceY,0,-faceX);
        assert.ok(at(14).sub(at(7)).dot(lateral)>0,rate+' reversed stance '+i);
        if(i<carry)continue;
        for(const ankle of [7,14]){
          const a=at(ankle),k=at(ankle-1),h=at(ankle-2);
          // Compare against this leg's own reach, independent of player scale.
          assert.ok(a.distanceTo(h)<.99*(a.distanceTo(k)+k.distanceTo(h)),rate+' locked knee '+i);
        }
      }
    }
  });
}
