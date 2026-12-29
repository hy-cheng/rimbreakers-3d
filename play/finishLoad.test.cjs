// Pass the full native 60 Hz donor and trial observations in tape order.
// These are private QA inputs, never embedded in the renderer.
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const paths=process.argv.slice(2);
const distance=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]))*1000;
const sub=(a,b)=>a.map((x,k)=>x-b[k]);
const len=v=>Math.hypot(...v)*1000;
const shots=[
  ['diagonal block',432,342,372],
  ['tight make',392,null,357],
  ['tight block',412,354,383]
];
const inputs=paths.length>=2?paths.slice(0,2).map(p=>JSON.parse(fs.readFileSync(p,'utf8'))):null;
for(const [index,[name,count,hit,ground]] of shots.entries()){
  test('native finish load / '+name,{skip:!inputs},()=>{
    const [base,trial]=inputs.map(data=>data[index]);
    assert.equal(base.length,count);
    assert.equal(trial.length,count);
    const changed=[];
    let depth=0,peakStep=0,peakAccel=0;
    for(let n=0;n<count;n++){
      const a=base[n],b=trial[n],tick=n-1;
      for(const key of ['b','flags','sole'])assert.deepEqual(a[key],b[key]);
      for(const key of ['p','q'])for(let slot=0;slot<6;slot++){
        if(slot!==3||tick<ground-2||tick>ground+10||hit!==null&&tick>=hit&&tick<hit+15)
          assert.deepEqual(a[key][slot],b[key][slot]);
      }
      const p=a.p[3],q=b.p[3],delta=sub(q[0],p[0]);
      if(!len(delta))continue;
      changed.push(tick);
      assert.ok(!b.flags[3].some(Boolean));
      assert.ok(delta[1]<0&&delta[0]===0&&delta[2]===0);
      depth=Math.max(depth,len(delta));
      const offset=i=>sub(trial[i].p[3][0],base[i].p[3][0]);
      const step=i=>sub(offset(i),offset(i-1));
      peakStep=Math.max(peakStep,len(step(n)));
      peakAccel=Math.max(peakAccel,distance(step(n),step(n-1)));
      for(let j=0;j<p.length;j++){
        if(![5,6,12,13].includes(j))assert.deepEqual(a.q[3][j],b.q[3][j]);
        if(j===7||j===14)assert.deepEqual(p[j],q[j]);
        else if(j!==6&&j!==13)assert.ok(distance(sub(q[j],p[j]),delta)<1e-8);
      }
      for(const j of [5,6,12,13]){
        assert.ok(Math.abs(distance(p[j],p[j+1])-distance(q[j],q[j+1]))<1e-8);
        assert.ok(distance(p[j],q[j])<30);
      }
    }
    assert.deepEqual(changed,Array.from({length:13},(_,i)=>ground-2+i));
    assert.ok(depth>10&&depth<12&&peakStep<2.8&&peakAccel<1.5);
    for(const pair of [[9,16],[10,17]]){
      const peaks=[base,trial].map(rows=>{
        let travel=0,acc=0;
        for(let i=ground-9;i<=ground+15;i++)for(const j of pair){
          const v=k=>sub(rows[k].p[3][j],rows[k-1].p[3][j]);
          travel=Math.max(travel,len(v(i)));
          acc=Math.max(acc,distance(v(i),v(i-1)));
        }
        return [travel,acc];
      });
      assert.ok(peaks[1][0]<=peaks[0][0]+1e-8);
      assert.ok(peaks[1][1]<=peaks[0][1]+.25);
      console.log(name,pair,peaks);
    }
    console.log(name,{depth,peakStep,peakAccel});
  });
}

// Instrumentation line labels differ between builds. Compare every output
// field separately from those internal labels, including every joint.
test('ordinary layups, box-out, finger roll and scoop stay exact',{skip:paths.length!==4},()=>{
  const [donor,trial]=paths.slice(2).map(p=>JSON.parse(fs.readFileSync(p,'utf8')));
  const lengths=[352,382,397,407];
  for(const set of [donor,trial])assert.deepEqual(set.map(r=>r.length),lengths);
  for(const [i,rows] of donor.entries())for(const [n,row] of rows.entries()){
    for(const k of ['p','q','flags','sole','b'])assert.deepEqual(trial[i][n][k],row[k]);
  }
});
