const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createLandingTransfer} from './actions/landingTransfer';
  export {Vector3, Quaternion} from 'three';
  export {hipY,kneeY,ankleY} from '../toon/mesh';
  export {soleHeight} from '../toon/shoes';
`},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','require',code)(mod,require);
const {createLandingTransfer,Vector3:V,Quaternion:Q,hipY,kneeY,ankleY,soleHeight}=mod.exports;
const dt=1/60;
function stance(){
  const pose=Array.from({length:19},()=>({at:new V(),rotation:new Q()}));
  pose[0].at.y=50;
  for(const side of [-1,1]){
    const j=side<0?7:14;
    pose[j-2].at.set(side*5,50,0);
    pose[j-1].at.set(side*6,30,9);
    pose[j].at.set(side*8,ankleY,0);
  }
  return pose;
}
function gap({at,rotation}){
  return at.y-soleHeight(-Math.asin(new V(0,0,1).applyQuaternion(rotation).y));
}
test('unloaded solver passes the authored pose through',()=>{
  const transfer=createLandingTransfer(),pose=stance();
  assert.equal(transfer.fit(pose,new V(),dt),pose);
});
for(const swing of [7,14])test('60 Hz landing takes weight before the turn, leading ankle '+swing,()=>{
  const transfer=createLandingTransfer(),pose=stance(),origin=new V();
  const support=21-swing;
  const anchor=pose[support].at.clone();
  const original=pose[swing].at.clone();
  transfer.begin(50,35);
  assert.equal(transfer.fit(pose,origin,dt),pose);
  let last=original.clone(),lift=false,received=false;
  for(let tick=1;tick<=42;tick++){
    if(tick===4)pose[swing].at.y+=1;
    if(tick===6){
      pose[swing].at.setY(ankleY).z+=12;
      pose[support].at.z-=11;
    }
    const fitted=transfer.fit(pose,origin,dt);
    if(tick<=3)assert.ok(fitted[0].at.y<50);
    if(tick===6)assert.ok(fitted[swing].at.distanceTo(last)<pose[swing].at.distanceTo(last)/2);
    if(tick<25){
      for(const j of [7,14]){
        assert.ok(gap(fitted[j])>=-1e-7);
        assert.ok(Math.abs(fitted[j-2].at.distanceTo(fitted[j-1].at)-(hipY-kneeY))<1e-7);
        assert.ok(Math.abs(fitted[j].at.distanceTo(fitted[j-1].at)-(kneeY-ankleY))<1e-7);
      }
    }
    if(gap(fitted[swing])>.1)lift=true;
    if(lift&&gap(fitted[swing])<1e-7)received=true;
    if(!received)assert.ok(fitted[support].at.distanceTo(anchor)<1e-7);
    if(gap(fitted[support])>.1)assert.ok(received);
    last.copy(fitted[swing].at);
    if(tick===42)assert.equal(fitted,pose);
  }
  assert.ok(lift&&received);
  assert.equal(pose[0].at.y,50);
});
