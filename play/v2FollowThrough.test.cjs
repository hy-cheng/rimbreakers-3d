// Offline V2 60 Hz comparison. Pass the two complete driver observation
// files (reference then trial). No test tape or host assets in source.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const load=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const dist=(a,b)=>1000*Math.hypot(...a.map((x,i)=>x-b[i]));
const configs=[
  {count:432,start:342,end:349,actors:[3]},
  {count:392,start:369,end:379,actors:[2,0]},
  {count:412,start:354,end:361,actors:[3]}
];
// Supply paths explicitly so ordinary test discovery needs no private data.
const args=process.argv.slice(2);
require('node:test').test('V2 native deflections and missed reach',{skip:args.length!==2},()=>{
const [base,candidate]=args.map(load);
assert.equal(base.length,3);
assert.equal(candidate.length,3);
configs.forEach(({count,start,end,actors},index)=>{
  const before=base[index],after=candidate[index];
  assert.equal(before.length,count);
  assert.equal(after.length,count);
  const changed=[];
  let lengthError=0;
  for(let i=0;i<count;i++){
    const a=before[i],b=after[i],tick=i-1;
    assert.deepEqual(a.b,b.b);
    assert.deepEqual(a.flags,b.flags);
    let change=false;
    for(let slot=0;slot<6;slot++){
      const x=a.p[slot],y=b.p[slot];
      for(let j=0;j<x.length;j++){
        const allowed=actors.includes(slot)&&tick>=start&&tick<=end&&
          (slot===3?[5,6,7,12,13,14].includes(j):j>=8&&j<=11||j>=19&&j<=37);
        if(!allowed){
          assert.deepEqual(y[j],x[j],[tick,slot,j].join('/'));
          assert.deepEqual(b.q[slot][j],a.q[slot][j]);
        }else if(dist(x[j],y[j])>1e-6)change=true;
      }
      for(const j of [5,6,12,13,8,9,15,16]){
        lengthError=Math.max(lengthError,Math.abs(dist(x[j],x[j+1])-dist(y[j],y[j+1])));
      }
    }
    if(change)changed.push(tick);
  }
  if(index===1){
    // Distance to the upper arm segment, excluding sleeve thickness.
    for(const row of after.slice(start+1,end+2)){
      const p=row.p[2],a=p[8],u=p[9].map((x,i)=>x-a[i]);
      const dot=(x,y)=>x.reduce((n,v,i)=>n+v*y[i],0);
      const t=Math.max(0,Math.min(1,dot(u,row.b.map((x,i)=>x-a[i]))/dot(u,u)));
      assert.ok(dist(row.b,a.map((x,i)=>x+t*u[i]))>149.072+50);
    }
  }
  assert.equal(changed[0],start);
  assert.equal(changed.at(-1),end);
  assert.ok(lengthError<1e-8);
  for(const slot of actors){
    const ids=slot===3?[6,7,13,14]:[9,10,28];
    const metrics=[before,after].map(rows=>ids.map(j=>{
      const steps=rows.slice(start+1,end+3).map((r,k)=>dist(r.p[slot][j],rows[start+k].p[slot][j]));
      return [steps[0],Math.max(...steps)];
    }));
    console.log({slot,start,end,ids,lengthError},JSON.stringify(metrics));
    assert.ok(metrics[1][1][1]<metrics[0][1][0]*.5);
    assert.ok(metrics[1][2][1]<metrics[0][2][1]);
    if(slot===3)assert.ok(metrics[1][3][1]<metrics[0][3][1]);
  }
});
});

const rig=require('./v2Rig.cjs');
require('node:test').test('paired missed reach unwinds once and releases by 200 ms',async()=>{
  const {A,P,rest,gameAthlete,v,createSwat}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const arm of [8,15]){
    for(const mode of ['normal','cold','reset','unrelated','serial','contact']){
      const swat=createSwat(),b=gameAthlete(id),world=v(5,4,0);
      const players=[{index:0,team:0,actionId:mode==='unrelated'?A.Idle:A.Floater,z:.4},
        {index:1,team:1,actionPartner:0,actionId:A.Block,actionSerial:1,z:.6,air:.2}];
      for(let i=mode==='cold'?1:0;i<=13;i++){
        if(i===1&&mode==='reset')swat.reset();
        if(i===1&&mode==='serial')players[1].actionSerial++;
        const actors=players.map(()=>({b,frame:{pose:rest(b),origin:v(),ball:v(),contact:false}}));
        const pose=actors[1].frame.pose;
        if(!i){
          const q=pose[arm].rotation.setFromAxisAngle(v(1,0,0),1);
          for(const j of [arm+1,arm+2])pose[j].at.sub(pose[arm].at).applyQuaternion(q).add(pose[arm].at);
        }
        if(i&&mode==='contact')actors[1].frame.contact=true;
        const s={players,owner:0,live:i/60,phase:i?P.Inbound:P.Shot,actor:-1};
        const before=rest(b);
        swat.apply(s,actors,world);
        if(!i)continue;
        const angle=pose[arm].rotation.angleTo(before[arm].rotation);
        const t=Math.min(1,i/12);
        assert.ok(Math.abs(angle-(mode==='normal'?1-t*t*(3-2*t):0))<1e-6,[mode,i,angle]);
        for(const j of [arm,arm+1])assert.ok(Math.abs(pose[j].at.distanceTo(pose[j+1].at)-
          before[j].at.distanceTo(before[j+1].at))<1e-8);
        for(const j of [0,5,6,7,12,13,14,arm===8?15:8])assert.deepEqual(pose[j],before[j]);
        const snapshot=JSON.stringify(actors);
        swat.apply(s,actors,world);
        assert.equal(JSON.stringify(actors),snapshot);
        assert.deepEqual(world.toArray(),[5,4,0]);
      }
    }
  }
});

require('node:test').test('credited block preserves airborne tuck during hit stop and retires it at native ticks',async()=>{
  const {A,P,F,rest,gameAthlete,v,createSwat}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const j of [5,12]){
    const b=gameAthlete(id),swat=createSwat(),world=v(0,3,0);
    const players=[{index:0,team:0,actionId:j===5?A.Layup_R:A.Layup_L,z:.45},
      {index:1,team:1,actionId:A.Block,actionSerial:2,actionPartner:0,z:.5,air:.2,actionFlags:F.ContactActive}];
    for(let i=0;i<=10;i++){
      const actors=players.map(()=>({b,frame:{pose:rest(b),origin:v(),ball:v(),contact:false}}));
      const pose=actors[0].frame.pose,base=rest(b);
      if(!i){
        const q=pose[j].rotation.setFromAxisAngle(v(1,0,0),.8);
        for(const k of [j+1,j+2])pose[k].at.sub(pose[j].at).applyQuaternion(q).add(pose[j].at);
      }
      const state={players,owner:0,actor:1,live:i/60,phase:i?P.Loose:P.Shot,blocked:i>0,
        freeze:i>0&&i<5,playElapsed:Math.max(0,(i-4)/60),playDuration:.5,
        reboundX:0,reboundY:0,ballX:0,ballY:0};
      swat.apply(state,actors,world);
      if(!i)continue;
      const t=Math.min(1,i/60/.135);
      assert.ok(Math.abs(pose[j].rotation.angleTo(base[j].rotation)-.8*(1-t*t*(3-2*t)))<1e-6);
      for(const k of [j,j+1])assert.ok(Math.abs(pose[k].at.distanceTo(pose[k+1].at)-
        base[k].at.distanceTo(base[k+1].at))<1e-8);
      assert.ok(pose[7].at.x<pose[14].at.x);
      for(const k of [0,8,9,10,15,16,17])assert.deepEqual(pose[k],base[k]);
      assert.ok(world.toArray().every(Number.isFinite));
    }
  }
});
