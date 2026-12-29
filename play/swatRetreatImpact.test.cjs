// Companion to the missed-challenge tests. Point RB_C6_REPLAY at the
// offline performance adapter and RB_BETWEEN_QA at the original tapes.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {RB_C6_REPLAY:adapter,RB_BETWEEN_QA:dir}=process.env;

test('the rising retreat contest reaches a credited tip without a sleeve snap',{
  skip:!adapter&&'requires the six-slot performance replay adapter'
},async()=>{
  const {read,compile}=require(path.resolve(adapter));
  const replay=await compile(path.resolve(__dirname,'..'));
  for(const name of ['between','betweenLate']){
    const tape=read(path.join(dir,name+'-action-driver.json.gz'));
    const impact=tape.controls.block;
    assert.ok(impact>tape.release);
    const defender=tape.rows.find(row=>row.i===impact).state.actor;
    let prior,hit=false,angle=0,elbow=0,wrist=0;
    replay(tape,({i,state},frames,world)=>{
      if(i<tape.release-3||i>impact+1)return;
      const {pose,origin}=frames[defender];
      const current=pose.map(j=>({
        at:j.at.clone().add(origin).multiplyScalar(tape.bodies[defender].unit),
        rotation:j.rotation.clone()
      }));
      if(prior){
        for(const arm of [8,15]){
          for(const j of [arm,arm+1])
            angle=Math.max(angle,current[j].rotation.angleTo(prior[j].rotation));
          elbow=Math.max(elbow,current[arm+1].at.distanceTo(prior[arm+1].at));
          wrist=Math.max(wrist,current[arm+2].at.distanceTo(prior[arm+2].at));
        }
      }
      if(i===impact){
        assert.ok(state.blocked&&!frames[tape.slot].contact);
        const gap=Math.min(...current.slice(19).map(j=>j.at.distanceTo(world)));
        assert.ok(gap>.14&&gap<.21,'fingertip landmarks must meet the ball');
        hit=true;
      }
      prior=current;
    });
    assert.ok(hit);
    assert.ok(wrist<.14&&elbow<.14,'late reach '+wrist+' / '+elbow);
    assert.ok(angle<.45,'sleeve rotation '+angle);
  }
});
