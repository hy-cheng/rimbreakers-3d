const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const actions=join(__dirname,'actions');
const source=readFileSync(join(actions,'pressureCut.ts'),'utf8');
const result=require('esbuild').buildSync({
  stdin:{resolveDir:actions,loader:'ts',contents:source+`
    export {pressureSupport,soleHeight,Joint,v};
    export {reach as leg} from '../../toon/rig';
    export {Quaternion} from 'three';`},
  bundle:true,write:false,platform:'node',nodePaths:require.resolve.paths('three')
});
const mod={};
new Function('module',result.outputFiles[0].text)(mod);
const {pressureSupport,soleHeight,Joint,v,leg,Quaternion}=mod.exports;

// Geometric inputs only. The two pre-transfer swing arcs share a brief
// unsupported overlap. The settling leg must carry the passing leg.
for(const side of [-1,1])for(const unit of [.0192,.021]){
  test('Pressure tread handoff '+side+' at '+unit,()=>{
    const support=pressureSupport(unit),floor=soleHeight(0);
    const gaps=[[0,13],[0,11],[0,9],[0,8],[3,7],[3,6],[0,5],[0,4],[0,3],
      [0,2],[0,1],[3,1],[3,1],[0,0],[0,0],[1,0],[3,0],[5,0],[6,0]];
    const stance=side<0?Joint.RFoot:Joint.LFoot,other=side<0?Joint.LFoot:Joint.RFoot;
    let previous=false,departures=0,received=false;
    for(const [i,[a,b]] of gaps.entries()){
      const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
      const origin=v(0,0,i*1.4),across=v(1);
      pose[Joint.Hip].at.y=42;
      for(const [k,s,h] of [[stance,side,a],[other,-side,b]]){
        const root=v(s*5,42,0);
        const target=v(s*11,floor+h,k===other?0:Math.min(-3,-20-i)+(i>=6?15:0));
        pose[k].at.copy(leg(pose,k-2,root,target,v(0,0,1),23,27.8,across));
      }
      const before=pose[stance].at.clone();
      support.apply(pose,origin,across,2.5,1/60);
      const g=k=>(pose[k].at.y-floor)*unit;
      for(const k of [stance,other]){
        assert.ok(g(k)>=-1e-7);
        assert.ok(Math.abs(pose[k-2].at.distanceTo(pose[k-1].at)-23)<1e-7);
        assert.ok(Math.abs(pose[k-1].at.distanceTo(pose[k].at)-27.8)<1e-7);
      }
      assert.ok(Math.min(g(stance),g(other))<=.001);
      if(i<15){
        const up=g(stance)>.001;
        if(up&&!previous)departures++;
        previous=up;
        if(up&&b>0&&g(other)<=.001)received=true;
      }
      if(i===gaps.length-1)assert.deepEqual(pose[stance].at,before);
    }
    assert.equal(departures,1);
    assert.ok(received);
  });
}
