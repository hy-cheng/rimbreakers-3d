const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {build}=require('esbuild');

// Expose the private pose closure in this test bundle only.
const api=build({stdin:{resolveDir:__dirname,contents:`
  export {postDownstroke} from './swat';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {bindPoints,v} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false,
  plugins:[{name:'held-miss',setup(b){
    b.onLoad({filter:/play[\\/]swat\.ts$/},a=>({loader:'ts',contents:readFileSync(a.path,'utf8')+'\nexport {postDownstroke};'}));
  }}]}).then(({outputFiles})=>{
    const m={};
    new Function('module',outputFiles[0].text)(m);
    return m.exports;
  });

test('late held post miss unwinds both arms through release at 60 Hz',async()=>{
  const {postDownstroke,A,P,S,bindPoints,v,Quaternion}=await api;
  const b={hip:5,shoulder:10,height:1.9,unit:.019};
  const frame=()=>({origin:v(),pose:bindPoints(b).map(at=>({at,rotation:new Quaternion()}))});
  const source={team:0,z:.8,actionId:A.Fadeaway,scoreStyle:S.PostTurn};
  const live={players:[source],owner:0,possessionId:8,phase:P.Carry,live:1};
  const rival={b,frame:frame()};
  const jump={team:1,actionId:A.Block,actionPartner:0,actionSerial:65535,z:.16,air:.48};
  const idle={...jump,actionId:A.Idle,actionSerial:0,actionPartner:-1,air:0,z:0,lock:.3};
  function begin(lead){
    const step=postDownstroke(),last=frame();
    const arm=lead===1?15:8;
    const at=last.pose[arm].at.clone(),raise=new Quaternion().setFromAxisAngle(v(1,0,0),2.65);
    for(let k=arm;k<=arm+3;k++){
      last.pose[k].at.sub(at).applyQuaternion(raise).add(at);
      last.pose[k].rotation.copy(raise);
    }
    step(live,jump,last,b,rival,lead,false);
    return {step,previous:last.pose};
  }
  for(const side of [-1,1]){
    let {step,previous}=begin(side);
    for(let tick=1;tick<=20;tick++){
      const next=frame(),raw=frame();
      const state={...live,live:1+tick/60,phase:tick<12?P.Carry:P.Shot};
      step(state,idle,next,b,rival,undefined,false);
      const pose=next.pose;
      for(const j of [0,5,6,7,12,13,14])assert.deepEqual(pose[j],raw.pose[j]);
      for(const j of [8,15]){
        for(let k=j;k<j+2;k++){
          const length=p=>p[k].at.distanceTo(p[k+1].at);
          assert.ok(Math.abs(length(pose)-length(raw.pose))<1e-9);
        }
        assert.ok(pose[j+2].at.distanceTo(previous[j+2].at)*b.unit<.24);
      }
      if(tick>=18)assert.deepEqual(pose,raw.pose);
      previous=pose;
    }
  }
  // A moving Idle sleeve crosses the quaternion hemisphere boundary
  // relative to the last Block sample. It must not reverse mid-return.
  const roll=postDownstroke(),first=frame();
  roll(live,jump,first,b,rival,-1,false);
  let q=first.pose[9].rotation;
  for(let tick=1;tick<=18;tick++){
    const next=frame();
    next.pose[9].rotation.setFromAxisAngle(v(0,1,0),Math.PI+(tick-8)*.03);
    roll({...live,live:1+tick/60},idle,next,b,rival,undefined,false);
    assert.ok(q.angleTo(next.pose[9].rotation)<.45);
    q=next.pose[9].rotation;
  }
  for(const [s,p] of [[{blocked:true},{}],[{freeze:.1},{}],[{possessionId:9},{}],
      [{players:[{...source,scoreStyle:S.Ordinary}]},{}],[{}, {palm:.35}],
      [{},{actionPartner:0}],[{},{lock:0}],[{},{z:.1}],[{},{actionId:A.Walk}]]){
    const {step}=begin(-1),next=frame();
    step({...live,live:1+1/60,...s},{...idle,...p},next,b,rival,undefined,false);
    assert.deepEqual(next.pose,frame().pose);
    step({...live,live:1+2/60},idle,next,b,rival,undefined,false);
    assert.deepEqual(next.pose,frame().pose);
  }
});
