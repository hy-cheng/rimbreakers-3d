const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Quaternion,Vector3} from 'three';
    export {createNaturalGait,createBrakeStep,createForwardDrive,createRunLean} from './actions/naturalGait';
    export {profiles} from '../../playerProfiles';
    export {gameAthlete} from './size';
    export {Joint,hipY,kneeY,ankleY} from '../toon/mesh';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const id of ['mina','malik'])for(const sign of [-1,1]){
  test(`${id} heading ${sign} | rear thigh, support, slow dribble and reversal`,async()=>{
    const {Vector3,Quaternion,Joint,profiles,gameAthlete,createNaturalGait,createBrakeStep,hipY,kneeY,ankleY}=await rig;
    const heights=Object.values(profiles).map(p=>p[0]);
    assert.equal(profiles[id][0],id==='mina'?Math.min(...heights):Math.max(...heights));
    const b=gameAthlete(profiles[id][2]??id),dt=1/60,origin=new Vector3();
    assert.equal(b.id,id);
    const heading=sign===1?0:Math.PI;
    function pose(){
      const p=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading)}));
      p[Joint.LThigh].at.set(5,48,0);
      p[Joint.RThigh].at.set(-5,48,0);
      p[Joint.LFoot].at.set(5,18,-21*sign);
      p[Joint.RFoot].at.set(-5,ankleY,7*sign);
      return p;
    }
    let jogExtension;
    for(const speed of [.8,3,5.4]){
      const gait=createNaturalGait(b);
      for(let tick=0;tick<12;tick++){
        const p=pose(),step={cycle:.40,duty:.2,weight:1};
        origin.z+=sign*speed*dt/b.unit;
        gait.sample(p,origin,0,.2,speed,0,dt,false,true,false,step,[],true,speed>5,false);
        const at=j=>p[j].at;
        const left=at(Joint.LFoot).clone(),right=at(Joint.RFoot).clone();
        gait.finishSwing(p,dt,false,speed>5?1:0);
        assert.deepEqual(at(Joint.RFoot),right);
        if(speed<1)assert.deepEqual(at(Joint.LFoot),left);
        else if(tick===11){
          const knee=at(Joint.LShin);
          assert.ok(knee.z*sign < -6);
          if(speed===3)jogExtension=knee.z;
          else {
            assert.ok(knee.z*sign<jogExtension*sign-1,'push past the ordinary jog before folding');
            assert.ok(at(Joint.LFoot).distanceTo(at(Joint.LThigh))>48);
          }
          assert.ok(Math.abs(knee.distanceTo(at(Joint.LThigh))-(hipY-kneeY))<1e-6);
          assert.ok(Math.abs(knee.distanceTo(at(Joint.LFoot))-(kneeY-ankleY))<1e-6);
        }
      }
    }
    // The advancing knee leads a tucked ankle on arrival. Its support
    // stays put as the pelvis passes, including a late strike under the hip.
    for(const depth of [21,-1]){
      const gait=createNaturalGait(b);
      let strike;
      for(let tick=0;tick<10;tick++){
        const p=pose(),step={cycle:tick<7?.85:tick===7?.93:.01,duty:.2,weight:1};
        p[Joint.LFoot].at.set(5,ankleY,depth*sign);
        origin.z+=sign*5.4*dt/b.unit;
        gait.sample(p,origin,0,.2,5.4,0,dt,false,true,false,step,[],true,true,false);
        gait.finishSwing(p,dt,false,1);
        gait.driveStep(p,origin,1,false,dt);
        if(tick<7)continue;
        const ankle=p[Joint.LFoot].at;
        assert.ok((p[Joint.LShin].at.z-ankle.z)*sign>0);
        strike??=ankle.z+origin.z;
        assert.ok(Math.abs(ankle.z+origin.z-strike)<1e-5);
      }
    }
    // Sample complete strides, including when swing wraps through zero.
    // Each shoe should leave the ground once, clear the rear leg and
    // recover without a second low hover or a jump across the hips.
    {
      const gait=createNaturalGait(b),speed=id==='mina'?6.7:5.45;
      const stepTicks=id==='mina'?15:18;
      const last=[null,null],high=[false,false],lifts=[0,0],strikes=[];
      for(let tick=0;tick<stepTicks*10;tick++){
        const p=pose(),step={cycle:tick/(2*stepTicks),duty:.22,weight:1};
        origin.z+=sign*speed*dt/b.unit;
        gait.sample(p,origin,0,.22,speed,0,dt,false,true,false,step,[],true,true,false);
        gait.finishSwing(p,dt,false,1);
        gait.driveStep(p,origin,1,false,dt);
        if(tick===stepTicks*4){lifts.fill(0);strikes.length=0;}
        for(const [i,foot] of [Joint.LFoot,Joint.RFoot].entries()){
          const point=p[foot].at.clone().add(origin);
          if(tick>=stepTicks*4)assert.ok(point.distanceTo(last[i])*b.unit<.28,'continuous heel recovery');
          last[i]=point;
          if(!high[i]&&point.y>18){high[i]=true;lifts[i]++;}
          if(high[i]&&point.y<7){high[i]=false;strikes.push(i);}
        }
      }
      for(const count of lifts)assert.equal(count,3);
      assert.ok(strikes.length>=5);
      for(let i=1;i<strikes.length;i++)assert.notEqual(strikes[i-1],strikes[i]);
    }
    const brake=createBrakeStep(b);
    let anchor;
    origin.setScalar(0);
    for(let tick=0;tick<27;tick++){
      const speed=3.65-tick*.29,p=pose();
      origin.z+=speed*sign*dt/b.unit;
      const load=brake.load(Math.abs(speed),heading+(speed<0?Math.PI:0),dt,true);
      brake.body(p[0].at,p[2].rotation,load);
      // The driver lowers the pelvis before placing the thigh sockets.
      p[Joint.LThigh].at.y=45-4.4*load;
      p[Joint.LThigh].at.z=p[0].at.z;
      brake.plant(p,origin);
      if(tick>=12&&tick<=15){
        const at=p[Joint.LFoot].at.clone().add(origin);
        anchor??=at;
        assert.ok(at.distanceTo(anchor)<1e-6);
      }
      if(tick===20)assert.ok(new Vector3(0,1,0).applyQuaternion(p[2].rotation).z*sign<-.25);
    }
  });
}

test('drive rises over five steps and settles on braking or closeout',async()=>{
  const {createForwardDrive,createRunLean,Joint,Vector3,Quaternion}=await rig;
  for(const dt of [1/30,1/60,1/120])for(const heading of [0,.82,Math.PI]){
    const effort=createForwardDrive(),lean=createRunLean();
    const ahead=new Vector3(Math.sin(heading),0,Math.cos(heading));
    const yaw=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading);
    let phase=0;
    function sample(speed,alignment,sprint,closing=false,contact=true){
      const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:yaw.clone()}));
      const at=j=>pose[j].at;
      at(Joint.Head).set(0,34,12).applyQuaternion(yaw);
      at(Joint.RShin).set(3,-15,20).applyQuaternion(yaw);
      at(Joint.LShin).set(-3,-18,-12).applyQuaternion(yaw);
      at(Joint.LFoot).set(-4,-39,-29).applyQuaternion(yaw);
      const planted=at(Joint.LFoot).clone();
      const {thrust:weight,surge}=effort(speed,alignment,dt,!closing,sprint,phase,contact);
      lean(pose,speed,heading,dt,!closing,sprint,3,weight,surge,closing);
      assert.deepEqual(at(Joint.LFoot),planted);
      return [weight,at(Joint.Head).dot(ahead)-at(Joint.RShin).dot(ahead),surge];
    }
    assert.equal(sample(3,1,false)[0],0);
    // A swinging lead leg must not trigger the shoulder drop.
    for(let i=0;i<Math.round(.3/dt);i++){
      const [,lead,surge]=sample(6,1,true,false,false);
      assert.ok(lead<0);
      assert.equal(surge,-.35);
    }
    sample(1,1,false,true);
    for(let i=1;i<=Math.round(2/dt);i++){
      phase=i*dt*4*Math.PI;
      const [weight,lead,surge]=sample(Math.min(6,3+i*dt*15),1,true);
      if(i*dt>=.35)assert.equal(weight,1);
      if(i*dt<.2)assert.ok(surge<0);
      if(i*dt>=.57&&i*dt<.67)assert.ok(lead>2);
      if(i*dt>=1.3){assert.equal(surge,0);assert.ok(lead<0);}
      if(i*dt<.1)assert.ok(weight<.3);
    }
    for(let i=1;i<=Math.round(.45/dt);i++)sample(Math.max(1,6-i*dt*15),1,false);
    assert.equal(sample(1,1,false)[0],0);
    for(const alignment of [0,-1])assert.deepEqual(effort(6,alignment,dt,true,true,phase,true),{thrust:0,surge:0});
    assert.deepEqual(effort(6,1,dt,false,true,phase,true),{thrust:0,surge:0});
    for(let i=0;i<Math.round(.5/dt);i++)sample(6,1,true);
    assert.ok(sample(6,1,true,true)[1]>0);
    for(let i=0;i<Math.round(.5/dt);i++)sample(6,1,true,true);
    assert.ok(sample(6,1,true,true)[1]<-7);
  }
});
