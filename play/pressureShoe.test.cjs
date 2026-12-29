const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const api={};
new Function('module',buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPressureCut} from './actions/pressureCut';
  export {Joint,v,legJoint} from '../toon/mesh';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false}).outputFiles[0].text)(api);
const {createPressureCut,Joint,v,legJoint,Quaternion}=api.exports;

test('a low pressure split passes inside the raised receiving shoe on either side',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const unit=.0192,cut=createPressureCut({unit});
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const k=legJoint(-side),j=legJoint(side);
    pose[Joint.Hip].at.y=35;
    pose[k].at.set(-side*5,35,0);
    pose[j].at.set(side*5,35,0);
    pose[k+1].at.set(-side*11,19,15);
    pose[j+1].at.set(side*13,16,17);
    pose[k+2].at.set(-side*9,10,-10.5);
    pose[j+2].at.set(side*20,4.3,-5);
    const feet=[-1,1].map(s=>({pin:pose[legJoint(s)+2].at,rise:0,planted:s===side}));
    const p={pose:'Carry_Split',faceX:0,faceY:1,x:0,y:0,vx:0,vy:1.5,actionPhase:.985};
    const move=cut({players:[],ballX:.35*side,ballY:0},p,side,1/hz,false,true,v(1),v(0,0,1),feet);
    const ball=v(0,.149072/unit,0);
    move.settle(pose,v(),ball);
    const toe=pose[k+2].at.clone().add(v(0,-2,7));
    assert.ok(ball.distanceTo(toe)*unit>.149072+2.75*unit);
    assert.equal(ball.y,.149072/unit);
    assert.equal(pose[k+2].at.y,10);
  }
});
