const {test}=require('node:test');
const assert=require('node:assert/strict');
const {build}=require('esbuild');
const api=build({stdin:{resolveDir:__dirname,contents:`
  export {createPostDeflection} from './actions/postDeflection';
  export {createFadeRise} from './fadeRise';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {ScoreStyle as S} from './actions/scoringStyle';
  export {bindPoints,v} from '../toon/mesh';
  export {blendPose} from '../toon/bridge';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false,
  plugins:[{name:'sides',setup(b){
    b.onLoad({filter:/toon[\\/]roster\.ts$/},()=>({contents:'export const sides=[-1,1]'}));
  }}]}).then(({outputFiles})=>{
    const m={};
    new Function('module',outputFiles[0].text)(m);
    return m.exports;
  });

test('released post deflection keeps one lift and no new attack at native 60 Hz',async()=>{
  const {createPostDeflection,createFadeRise,A,P,F,S,bindPoints,v,Quaternion,blendPose}=await api;
  const unit=.021,rise=createFadeRise();
  const exit=createPostDeflection(unit,blendPose,(pose,side,to,turn)=>{
    const hand=pose[side===1?17:10];
    hand.at.copy(to);
    hand.rotation.premultiply(turn);
  });
  const shot={index:0,actionId:A.Fadeaway,actionSerial:21,scoreStyle:S.PostTurn,
    actionFlags:F.ReleasePassed,z:1.265306};
  const walk={index:0,faceX:1,faceY:0,actionId:A.Walk,actionSerial:22,actionFlags:0,z:1.253878};
  const live={owner:0,possessionId:1,phase:P.Shot};
  const loss={...live,phase:P.Loose,actor:4,blocked:true};
  const pose=z=>bindPoints({hip:5,shoulder:10}).map(at=>({at:at.add(v(0,z/unit)),rotation:new Quaternion()}));
  const last=pose(shot.z),fresh=pose(walk.z);
  for(const invalid of [{owner:1},{possessionId:2},{actor:0},{blocked:false},{stop:true}]){
    exit.begin(live,shot,last,false);
    assert.equal(exit.begin({...loss,...invalid},walk,last,false),false);
    assert.equal(exit.fit(fresh),fresh);
  }
  exit.begin(live,shot,last,false);
  assert.equal(exit.begin(loss,walk,last,true),false);
  assert.equal(exit.begin(live,shot,last,false),false);
  const prev=shot.z+rise(shot,shot.z,true,false);
  for(let t=0;t<16;t++){
    const blocked=exit.begin({...loss,freeze:Math.max(0,.24-t/60)},walk,last,false);
    assert.ok(blocked);
    const y=walk.z+rise(walk,walk.z,false,false,blocked);
    assert.ok(prev>y&&prev-y<.01);
    exit.fit(fresh).forEach(({at},i)=>assert.ok(at.distanceTo(fresh[i].at)<1e-10));
  }
  // Native 60 Hz descent after the C25 deflection stop. Exercise the
  // half-turn ambiguity by allowing the live target to cross vertical.
  assert.equal(exit.begin(live,shot,last,true),false);
  const raised=pose(shot.z);
  const axis=v(0,0,1);
  for(const j of [8,15])for(const k of [j,j+1,j+2]){
    raised[k].rotation.setFromAxisAngle(axis,Math.PI);
    if(k>j)raised[k].at.y=2*raised[j].at.y-raised[k].at.y;
  }
  assert.ok(exit.begin(loss,walk,raised,false));
  let prevPose=exit.fit(fresh);
  const descent=[1.239184,1.221225,1.200001,1.175511,1.147756,1.116736,1.082450,1.044899,
    1.004083,.960001,.912654,.862042,.808165,.751022,.690614,.626941,.560002,.489798,.416328,
    .339594,.259594,.176328,.089798,.000002];
  for(const z of descent){
    assert.ok(exit.begin(loss,{...walk,z},last,false));
    const target=pose(z);
    for(const j of [8,15])for(const k of [j,j+1,j+2])target[k].rotation.setFromAxisAngle(axis,.1*(z-.7));
    const fitted=exit.fit(target);
    for(const j of [10,17]){
      assert.ok(fitted[j].rotation.angleTo(prevPose[j].rotation)<.32);
      assert.ok(fitted[j].at.distanceTo(prevPose[j].at)*unit<.24);
    }
    prevPose=fitted;
    for(const j of [5,8,12,15])for(const k of [j,j+1]){
      const link=a=>a[k].at.distanceTo(a[k+1].at);
      assert.ok(Math.abs(link(fitted)-link(last))<.001);
    }
  }
  assert.equal(exit.begin(loss,{...walk,z:0},last,false),false);
  assert.equal(exit.fit(fresh),fresh);
});
