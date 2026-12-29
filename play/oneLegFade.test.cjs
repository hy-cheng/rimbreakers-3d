const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createOneLegFade,oneLegApproach} from './actions/oneLegFade';
    export {fadePhase} from './actions/stepback';
    export {createPlant} from './plant';
    export {WebActionFlags as Flags} from '../../sim/types';
    export {gatherSocket} from './gather';
    export {v,armJoint,Joint} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {yawPitch} from '../toon/rig';
    export {Quaternion} from 'three';
  `},platform:'node',format:'esm',bundle:true,write:false
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

for(const h of [-1,1])for(const hz of [60,120])for(const cue of [.4,undefined]){
  test('one leg fade '+h+' at '+hz+' cue '+cue,async()=>{
    const {createOneLegFade,gatherSocket,v,armJoint,Joint,Quaternion}=await rig;
    const sample=createOneLegFade(),dt=1/hz;
    const p={index:0,actionId:35},s={owner:0,phase:1};
    const dir=(x,y,z)=>v(h*z,y,-h*x);
    const read=()=>sample(s,p,h,dir,lift,dt,false,cue);
    let lift=0;
    for(const scoreStyle of [undefined,0,4]){
      p.scoreStyle=scoreStyle;
      assert.equal(read(),undefined);
    }
    p.scoreStyle=3;
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const chest=pose[Joint.Chest],j=armJoint(h),last=[];
    let arc=0;
    for(let n=0;n<=1.25*hz;n++){
      const a=n*dt,shot=a>=.4;
      s.phase=shot?4:1;
      Object.assign(p,{actionAge:a,actionSpan:shot?.4+52/60:.8,actionPhase:a/.8,actionFlags:shot?2:0});
      lift=Math.max(0,Math.min(.5,(a-.2)*2.5,(.85-a)*3));
      const f=read(),goal=dir(h*11.6,0,0),rise=f.step(h,goal,1.8);
      if(n===hz/6){
        assert.ok(f.shift*h<0&&f.drop>2);
        assert.equal(f.step(-h,v(),3),0);
      }
      if(n===hz/5){
        // The knee leads the ascent while the opposite foot still bears weight.
        assert.ok(rise>0&&f.drop<1&&f.shift*h<0);
        assert.equal(f.step(-h,v(),3),0);
      }
      if(n===3*hz/10){
        // The support leg reaches down relative to the rising pelvis.
        assert.ok(f.step(-h,v(),0)<0&&rise>10);
      }
      if(n===hz/2)assert.ok(rise>10&&goal.dot(dir(0,0,1))>17);
      if(n===hz)assert.ok(rise<2);
      chest.rotation.setFromAxisAngle(v(0,1),h*Math.PI/2)
        .multiply(new Quaternion().setFromAxisAngle(v(1),-.42*Math.min(1,a/.4)));
      for(const side of [h,-h]){
        const k=armJoint(side);
        pose[k].at.copy(v(side*9,5.3).applyQuaternion(chest.rotation));
        pose[k+1].at.copy(pose[k].at).add(dir(side*4,-14,0));
        pose[k+2].at.copy(pose[k].at).add(dir(0,-19,11));
        pose[k+2].rotation.identity();
      }
      const ball=dir(8*h,-9,18);
      gatherSocket(s,p,pose,ball,h,!shot,undefined,6,cue);
      if(n===hz/3)assert.ok(ball.y>17);
      const before=ball.clone();
      f.arms(pose,ball,6,!shot);
      assert.ok(ball.equals(before));
      for(const k of [j,armJoint(-h)]){
        const q=pose[k+2].rotation;
        if(!shot&&k===j){
          const pad=v(0,-4).applyQuaternion(q).add(pose[k+2].at);
          assert.ok(Math.abs(pad.distanceTo(ball)-7.15)<1);
        }
        if(a<.999){
          const fore=pose[k+2].at.clone().sub(pose[k+1].at);
          assert.ok(fore.angleTo(v(0,-1).applyQuaternion(q))<=1.361);
        }
        if(last[k])arc=Math.max(arc,q.angleTo(last[k]));
        last[k]=q.clone();
        assert.ok(Math.abs(q.length()-1)<1e-6);
      }
      if(n===hz/2){
        const high=pose[j+2].at.y-pose[j].at.y;
        assert.ok(high>24&&pose[j+2].at.distanceTo(pose[j].at)>27);
      }
    }
    assert.ok(arc<=17*dt+.001,'wrist arc '+arc);
    s.blocked=true;
    assert.equal(read(),undefined);
  });
}

for(const h of [-1,1])for(const hz of [60,120])for(const release of [36,26]){
  test('moving entry '+h+' at '+hz+' release '+release,async()=>{
    const {createOneLegFade,v,armJoint,Joint,Quaternion,gatherSocket}=await rig;
    const sample=createOneLegFade(),dt=1/hz,pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const p={index:0,actionId:35,actionSerial:7,scoreStyle:3},s={owner:0,phase:1};
    const dir=(x,y,z)=>v(h*z,y,-h*x);
    const ball=v(),prev=[];
    let pocketReach=0,heldReach=0;
    function seed(angle){
      for(const side of [-1,1]){
        const j=armJoint(side);
        pose[j].at.copy(dir(9*side,5.3,0));
        for(let n=0;n<3;n++){
          const q=pose[j+n].rotation.setFromAxisAngle(v(side,.6,h).normalize(),angle);
          if(n<2)pose[j+n+1].at.set(0,n?-13.65:-14.25,0).applyQuaternion(q).add(pose[j+n].at);
        }
      }
    }
    seed(2.87);
    for(let n=0;n<=hz;n++){
      const t=n*60/hz,shot=t>=release,exit=t>=release+13;
      s.phase=shot?4:1;
      Object.assign(p,{actionId:exit?0:35,actionFlags:shot?2:0,actionAge:t/60,
        actionPhase:t/66,
        actionSpan:shot?(release+52)/60:1.10});
      sample.capture(pose,p,h,false);
      for(const side of [-1,1]){
        const j=armJoint(side);
        for(let k=j;k<=j+2;k++)prev[k]=pose[k].rotation.clone();
      }
      seed(0);
      const f=sample(s,p,-h,dir,Math.min(.48,Math.max(0,(t-22)*.04)),dt,false);
      if(exit){
        assert.equal(f,undefined);
        sample.exit(pose,dt,false);
      }else{
        assert.equal(f.hand,h);
        pose[Joint.Chest].rotation.setFromAxisAngle(v(0,1),h*Math.PI/2);
        ball.copy(dir(8*h,-9,18));
        gatherSocket(s,p,pose,ball,h,!shot,undefined,6);
        if(!shot)f.pickup(ball,v(),pose[Joint.Hip].at,false,365);
        f.arms(pose,ball,6,!shot);
        const arm=armJoint(h);
        const reach=pose[arm+2].at.distanceTo(pose[arm].at);
        if(release===36&&t===release-4)pocketReach=reach;
        if(release===36&&t===release+4)assert.ok(reach>heldReach,'finish through the release');
        if(release===36&&t===release-1){
          heldReach=reach;
          assert.ok(heldReach>pocketReach&&heldReach<27.9,'extend before separation without locking');
          assert.ok(prev[arm+2].angleTo(pose[arm+2].rotation)>1e-4,'wrist already rolling');
          const gap=side=>{
            const start=side<0?19:38;
            return Math.min(...pose.slice(start,start+19).map(x=>x.at.distanceTo(ball)))-6;
          };
          assert.ok(gap(h)<1,'shooting fingers retain the ball');
          assert.ok(gap(-h)>gap(h)+2,'guide clears before release');
        }
        if(t===release+11){
          const j=armJoint(h);
          assert.ok(pose[j+2].at.y-pose[j].at.y>23,'high release');
        }
      }
      for(const side of [-1,1]){
        const j=armJoint(side);
        for(let k=j;k<=j+2;k++){
          if(k===j+2){
            const fore=v(0,-1).applyQuaternion(pose[j+1].rotation);
            const bend=fore.angleTo(v(0,-1).applyQuaternion(pose[k].rotation));
            assert.ok(bend<=1.361,'bend '+bend+' tick '+t);
          }
          const arc=prev[k].angleTo(pose[k].rotation);
          assert.ok(arc<=17*dt+.001,'tick '+t+' joint '+k+' arc '+arc);
        }
        assert.ok(Math.abs(pose[j+2].at.distanceTo(pose[j+1].at)-13.65)<1e-5);
      }
    }
    for(const side of [-1,1])assert.ok(pose[armJoint(side)+2].rotation.angleTo(new Quaternion())<.001);
    p.actionId=35;
    for(const side of [h,-h]){
      p.actionSerial++;
      sample.capture(pose,p,side,false);
      assert.equal(sample(s,p,-side,dir,0,dt,false).hand,side);
    }
    s.blocked=true;
    assert.equal(sample(s,p,h,dir,0,dt,false),undefined);
  });
}

test('first sample inherits final arms across serials and opposing lanes',async()=>{
  const {createOneLegFade,v,armJoint,Quaternion}=await rig;
  const sample=createOneLegFade(),s={phase:1,owner:0};
  const p={index:0,actionId:35,scoreStyle:3,actionAge:0,actionSpan:1.1,actionPhase:0};
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  for(let n=0;n<64;n++){
    const h=n%2?1:-1,j=armJoint(h),dt=1/120;
    p.actionSerial=n;
    const fore=new Quaternion().setFromAxisAngle(v(Math.sin(n),h,Math.cos(n)).normalize(),n*.31);
    const palm=fore.clone().multiply(new Quaternion().setFromAxisAngle(v(1),Math.sin(n)*1.3));
    pose[j+1].rotation.copy(fore);
    pose[j+2].rotation.copy(palm);
    sample.capture(pose,p,h,false);
    pose[j+1].rotation.identity();
    pose[j+2].rotation.identity();
    const f=sample(s,p,-h,v,0,dt,false);
    assert.equal(f.hand,h);
    f.arms(pose,v(h*8,-9,18),6,true);
    assert.ok(palm.angleTo(pose[j+2].rotation)<=dt*17+.001);
    assert.ok(fore.angleTo(pose[j+1].rotation)<=dt*17+.001);
    const axis=v(0,-1).applyQuaternion(pose[j+1].rotation);
    assert.ok(axis.angleTo(v(0,-1).applyQuaternion(pose[j+2].rotation))<=1.361);
  }
});

test('cold T0 seeds from the incoming solve even with no prior timestamp',async()=>{
  const {createOneLegFade,v,armJoint,Quaternion}=await rig;
  const sample=createOneLegFade(),pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  const p={index:0,actionId:35,scoreStyle:3,actionAge:0,actionPhase:0,actionSpan:1.1,actionSerial:1};
  const j=armJoint(-1),q=new Quaternion().setFromAxisAngle(v(1,1,0).normalize(),2.8);
  for(let i=0;i<3;i++)pose[j+i].rotation.copy(q);
  sample.capture(pose,p,1,true);
  const fade=sample({owner:0,phase:1},p,-1,v,0,Infinity,true);
  assert.equal(fade.hand,-1);
  fade.arms(pose,v(9,-8,19),6,true);
  assert.ok(q.angleTo(pose[j+2].rotation)<=17/120+.001);
});

for(const h of [-1,1])for(const hz of [60,120]){
  test('fade support inherits, rolls and resets '+h+' at '+hz,async()=>{
    const {createOneLegFade,v,Joint,Quaternion}=await rig;
    const sample=createOneLegFade(),dt=1/hz;
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const p={index:0,actionId:35,scoreStyle:3,actionSerial:1,actionSpan:1.1,actionFlags:0};
    const s={owner:0,phase:1},origin=v(30,0,20);
    const support=h===1?Joint.RFoot:Joint.LFoot;
    pose[support].at.set(-h*9,4.3,-10);
    const pin=pose[support].at.clone().add(origin).setY(0);
    const foot={at:v(),pin:v(),pitch:0,rise:0};
    for(let n=0;n<=hz/3;n++){
      p.actionAge=n*dt;
      p.actionPhase=p.actionAge/p.actionSpan;
      sample.capture(pose,p,h,false,origin);
      origin.z-=40*dt;
      const f=sample(s,p,h,v,0,dt,false);
      foot.at.set(-h*8,0,-2);
      f.sole(-h,foot,origin);
      assert.ok(foot.pin.distanceTo(pin)<1e-6);
      assert.equal(foot.rise,0);
    }
    assert.ok(foot.pitch>.2,'heel lifts while the support remains loaded');
    assert.equal(sample(s,p,h,v,0,dt,false,undefined,true),undefined);
    origin.x+=200;
    sample.capture(pose,p,-h,true,origin);
    const seek=sample(s,p,-h,v,0,Infinity,true);
    seek.sole(h,foot,origin);
    assert.equal(seek.hand,-h);
    assert.ok(foot.pin.distanceTo(origin)<20,'no stale pin across a seek');
  });
}

test('short low return rises outside the knee without a forward kick',async()=>{
  const {createOneLegFade,v}=await rig;
  for(const h of [-1,1])for(const hz of [60,120,144]){
    const sample=createOneLegFade(),s={owner:0,phase:1};
    const p={index:0,actionId:35,scoreStyle:3,actionSerial:1,actionSpan:1.1,actionFlags:0};
    const hip=v(0,46,0),last=v(h*10,19,22);
    for(let i=0;i/hz<.05;i++){
      p.actionAge=i/hz;
      p.actionPhase=p.actionAge/p.actionSpan;
      const ball=v(h*12,60,17);
      const f=sample(s,p,h,v,0,1/hz,false);
      const speed=f.pickup(ball,last,hip,i===0,365);
      const delta=ball.sub(last).clampLength(0,speed/hz);
      assert.ok(delta.y>0&&Math.abs(delta.z)<delta.y/2);
      last.add(delta);
      assert.ok(last.z>17&&last.z<24);
    }
  }
});

for(const h of [-1,1]){
  test('low return rises in the shooting lane and cushions at the hip '+h,async()=>{
    const {createOneLegFade,v}=await rig;
    const run=(hz,height,dribbling,reset=false)=>{
      const sample=createOneLegFade(),s={owner:0,phase:1};
      const p={index:0,actionId:35,scoreStyle:3,actionSerial:1,actionSpan:1.1,actionFlags:0};
      const hip=v(0,46,0),last=v(16*h,height,30),path=[];
      for(let n=0;n<hz/6;n++){
        p.actionAge=n/hz;
        p.actionPhase=p.actionAge/p.actionSpan;
        const f=sample(s,p,h,v,0,1/hz,reset&&n===0);
        const ball=v(12*h,60,17);
        const speed=f.pickup(ball,last,hip,n===0&&dribbling,365);
        assert.equal(ball.y,60);
        last.add(ball.sub(last).clampLength(0,speed/hz));
        if((n+1)%(hz/60)===0)path.push({at:last.clone(),speed});
      }
      return path;
    };
    const a=run(60,22,true),b=run(120,22,true);
    assert.ok(h*a[0].at.x<16&&a[0].at.z>28);
    assert.ok(a[0].speed>365&&a[3].speed<365);
    assert.equal(a.at(-1).speed,365);
    for(const [k,x] of a.entries())assert.ok(x.at.distanceTo(b[k].at)<3,'split return '+k);
    for(const path of [run(60,45,true),run(60,22,false),run(60,22,true,true)])
      assert.ok(path.every(x=>x.speed===365));
  });
}

for(const hz of [60,120,144])test('finite fade clocks at '+hz,async()=>{
  const {createOneLegFade,v,Quaternion,armJoint}=await rig;
  const dt=1/hz,sample=createOneLegFade(),s={owner:0,phase:1};
  const p={index:0,actionId:35,actionSerial:7,scoreStyle:3,actionFlags:0,
    actionAge:.58,actionPhase:.52,actionSpan:1.1};
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  for(const h of [-1,1])pose[armJoint(h)].at.set(h*9,5,0);
  const ball=v(-8,36,16);
  sample(s,p,-1,v,1.2,dt,false).arms(pose,ball,6,true);
  s.phase=4;p.actionFlags=2;p.actionSpan=.6+52/60;
  const invalid=[NaN,Infinity,-Infinity,undefined,-1];
  for(let i=0;i<hz/3;i++){
    p.actionAge=.6+i*dt;
    s.playElapsed=invalid[i%invalid.length];
    sample.capture(pose,p,-1,false);
    sample(s,p,-1,v,1,dt,false,NaN).arms(pose,ball,6,false);
    assert.ok(pose.every(j=>Number.isFinite(j.at.lengthSq()+j.rotation.lengthSq())));
  }
  for(const key of ['actionSpan','actionAge','actionPhase'])for(const bad of [NaN,Infinity,undefined])
    assert.equal(sample(s,{...p,[key]:bad},-1,v,1,dt,false),undefined);
});

for(const h of [-1,1])for(const hz of [60,120,144]){
  test('blocked airborne fade yields to recovery '+h+' at '+hz,async()=>{
    const {createOneLegFade,v,armJoint,Quaternion}=await rig;
    const dt=1/hz,j=armJoint(h);
    const dir=(x,y,z)=>v(h*z,y,-h*x);
    function neutral(){
      const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
      for(const side of [-1,1]){
        const a=armJoint(side);
        pose[a].at.copy(dir(9*side,20,0));
        pose[a+1].at.copy(dir(9*side,6,1));
        pose[a+2].at.copy(dir(9*side,-7,4));
        pose[a-1].at.copy(dir(6*side,-40,2));
      }
      return pose;
    }
    function launch(released=true){
      const sample=createOneLegFade();
      const p={index:0,actionId:35,scoreStyle:3,actionAge:.46,actionSpan:1.27,
        actionPhase:.55,actionFlags:released?2:0,actionSerial:1,z:1,faceX:h,faceY:0,lock:.4};
      const s={live:1,playElapsed:.06,phase:released?4:1,owner:0,players:[p,{actionId:11}],possessionId:2};
      const pose=neutral();
      sample(s,p,h,dir,1,dt,false).arms(pose,v(),6,!released);
      Object.assign(s,{phase:6,blocked:true,actor:1,live:1+dt,freeze:.2});
      Object.assign(p,{actionId:0,actionSerial:2,actionFlags:128});
      sample.capture(pose,p,h,false);
      return {s,p,sample,pose};
    }
    // A live swat can switch the shooter to Walk without changing
    // elevation. An opposing sleeve rotation must not move either hand.
    for(const released of [true,false]){
      const {s,p,sample,pose}=launch(released);
      p.actionId=1;
      let prior=pose;
      for(let i=1;i<=Math.ceil(.3*hz);i++){
        s.live=1+i*dt;
        sample.capture(prior,p,h,false);
        assert.equal(sample.recover(s,p,dt,false),released);
        assert.equal(sample(s,p,h,dir,1,dt,false),undefined);
        const frame=neutral();
        if(!released)break;
        const q=frame[j].rotation;
        q.setFromAxisAngle(v(0,1,0),Math.PI*(i%2?.99:-.99));
        sample.exit(frame,dt,false);
        const old=v(0,-1).applyQuaternion(prior[j].rotation),axis=v(0,-1).applyQuaternion(q);
        const transported=new Quaternion().setFromUnitVectors(old,axis).multiply(prior[j].rotation);
        assert.ok(q.angleTo(transported)<=17*dt+1e-6);
        assert.ok(frame[j+2].at.distanceTo(prior[j+2].at)<300*dt);
        prior=frame;
      }
    }
    {
      const {s,p,sample}=launch();
      s.owner=1;
      s.players[1].actionPartner=p.index;
      for(const actionId of [1,2,3,4]){
        p.actionId=actionId;p.actionSerial++;s.live+=dt;
        assert.ok(sample.recover(s,p,dt,false));
        assert.equal(sample(s,p,h,dir,1,dt,false),undefined);
      }
      s.players[1].actionPartner=2;
      assert.equal(sample.recover(s,p,dt,false),false);
    }
    const {s,p,sample,pose}=launch();
    let prior=pose;
    for(let i=1;i<=Math.ceil(.6*hz);i++){
      s.live=1+i*dt;
      p.z=1-Math.max(0,(i*dt-.2)/.4);
      sample.capture(prior,p,h,false);
      assert.equal(sample.recover(s,p,dt,false),p.z>0);
      assert.equal(sample(s,p,h,dir,Math.max(0,p.z),dt,false),undefined);
      const frame=neutral();
      sample.exit(frame,dt,false);
      const palm=frame[j+2];
      assert.ok(palm.rotation.angleTo(prior[j+2].rotation)<17*dt);
      assert.ok(palm.at.distanceTo(prior[j+2].at)<300*dt);
      if(i===1)assert.ok(palm.at.distanceTo(pose[j+2].at)<1);
      prior=frame;
    }
    assert.deepEqual(prior,neutral());
    for(const change of [{owner:1},{stop:true},{possessionId:3},{blocked:false},{live:NaN}]){
      const {s,p,sample}=launch();
      assert.equal(sample.recover({...s,...change},p,dt,false),false);
    }
    for(const released of [false,true]){
      const {s,p,sample}=launch(released);
      assert.equal(sample.recover(s,p,dt,released),false);
    }
    for(const change of [{down:true},{actionSerial:3},{z:0},{actionId:11}]){
      const {s,p,sample}=launch();
      assert.ok(sample.recover(s,p,dt,false));
      sample(s,p,h,dir,1,dt,false);
      assert.equal(sample.recover(s,{...p,...change},dt,false),false);
      assert.equal(sample.recover(s,p,dt,false),false);
    }
  });
}

for(const hand of [-1,1])for(const hz of [60,120,144]){
  test('wide loaded fade tread rolls and leaves once '+hand+' at '+hz,async()=>{
    const {createOneLegFade,v,Joint,Quaternion,soleHeight,yawPitch}=await rig;
    for(const side of [hand,-hand])for(const early of [false,true]){
      const sample=createOneLegFade(),dt=1/hz,origin=v(17,0,31),yaw=.37*side;
      const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
      const j=side===1?Joint.LThigh:Joint.RThigh,foot=pose[j+2];
      pose[j].at.set(side*6,43,0);
      foot.at.set(side*22,soleHeight(.24),-2);
      foot.rotation.copy(yawPitch(yaw,.24));
      const p={index:0,actionId:35,scoreStyle:3,actionSerial:1,actionSpan:1.1,actionFlags:0};
      const s={owner:0,phase:1};
      function frame(lift){
        p.actionPhase=Math.min(.5,p.actionAge/p.actionSpan);
        sample.capture(pose,p,hand,false,origin);
        const f=sample(s,p,hand,v,lift,dt,false);
        f.sole(side,{at:v(),pin:v(),pitch:0,rise:0},origin);
        // Generic stance would pull the wide ankle back toward its hip.
        foot.at.set(side*9,soleHeight(.08)+lift,-5);
        foot.rotation.copy(yawPitch(0,.08));
        f.support(pose,origin);
        return foot.at.clone().add(origin);
      }
      let last=foot.at.clone().add(origin),lastPitch=.24,low=.24,high=.24;
      const until=early?.1:side===hand?.18:.27;
      for(let n=0;n<=Math.floor(hz*until);n++){
        p.actionAge=n*dt;
        const at=frame(0),toe=v(0,0,1).applyQuaternion(foot.rotation);
        const angle=-Math.asin(toe.y);
        low=Math.min(low,angle);high=Math.max(high,angle);
        const roll=.5*(last.y+at.y)*(angle-lastPitch);
        const slip=at.clone().sub(last).setY(0).addScaledVector(toe.setY(0).normalize(),-roll);
        assert.ok(slip.length()<.01,'rolling contact patch stays put');
        assert.ok(Math.abs(at.y-soleHeight(angle))<1e-6);
        assert.ok(Math.abs(pose[j].at.distanceTo(pose[j+1].at)-23)<1e-6);
        assert.ok(Math.abs(foot.at.distanceTo(pose[j+1].at)-27.8)<1e-6);
        last=at;lastPitch=angle;
        origin.z+=3*dt;
      }
      if(early){
        s.phase=4;p.actionFlags=2;
        for(let n=0;n<=Math.ceil(.18*hz);n++){
          s.playElapsed=n*dt;
          const at=frame(0);
          assert.ok(at.distanceTo(last)<110*dt,'short release handoff');
          last=at;
        }
        assert.equal(foot.at.x,side*9);
      }else{
        assert.ok(low<.2&&high>.26,'accept weight then drive the heel');
        // Descent during a late hold cannot recapture the old support.
        for(const lift of [.7,.18]){
          p.actionAge+=.25;
          frame(lift);
          assert.equal(foot.at.x,side*9);
        }
      }
    }
  });
}

for(const side of [-1,1])test('live fade carries the high set outside the brow '+side,async()=>{
  const {createOneLegFade,v,Quaternion,Joint,armJoint}=await rig;
  const p={index:0,actionId:35,scoreStyle:3,actionAge:.33,actionSpan:.8,actionPhase:.42};
  const s={owner:0,phase:1};
  const pickup={heldS:.33,load:0};
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  const head=pose[Joint.Head],r=7.76;
  head.at.set(3,16,-5);
  head.rotation.setFromAxisAngle(v(0,1),side*.8);
  const dir=(x,y,z)=>v(x,y,z).applyQuaternion(head.rotation);
  for(const h of [side,-side])pose[armJoint(h)].at.copy(dir(h*7,-12,0)).add(head.at);
  // Head-local nearest points on the fitted hood, with approach variation
  // along the contact normal. The deeper cases are geometry probes.
  for(const [x,y,z,a,b,c] of [[5.39,4.80,14.25,2.75,3.35,7.06],[5.78,13.13,9.97,2.48,6.33,4.73]]){
    const ball=dir(x*side,y,z).add(head.at),surface=dir(a*side,b,c).add(head.at);
    const inward=surface.clone().sub(ball).normalize();
    for(const depth of [0,1.5,3]){
      const point=ball.clone().addScaledVector(inward,depth),before=point.clone();
      const solve=createOneLegFade();
      solve(s,p,side,dir,.52,1/60,false,undefined,false,pickup).arms(pose,point,r,true);
      assert.ok(point.distanceTo(surface)>r+1.6);
      assert.ok(point.distanceTo(before)<depth+2.3,'keep the pocket close');
      const far=ball.clone().add(dir(0,8,3)),original=far.clone();
      solve(s,p,side,dir,.52,1/60,false,undefined,false,pickup).arms(pose,far,r,true);
      assert.deepEqual(far,original);
      const free=before.clone();
      solve({...s,phase:4},{...p,actionFlags:2},side,dir,.7,1/60,false).arms(pose,free,r,false);
      assert.deepEqual(free,before);
    }
  }
});

test('a loaded palm clears the ball when the forearm trails the rise',async()=>{
  const {createOneLegFade,v,armJoint,Quaternion,Joint}=await rig;
  const sample=createOneLegFade(),s={phase:1,owner:0};
  const p={index:0,actionId:35,scoreStyle:3,actionAge:.35,actionPhase:.318,actionSpan:1.1};
  const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
  const j=armJoint(1),dt=1/60,ball=v(11,15.38,10.21),r=6.03;
  // Rounded previous upper arm, forearm and wrist from the rising pocket.
  const prior=[[-.3798,.4952,.3384,.7043],[.8245,.1471,-.5076,-.2024],[.5988,.257,.7285,-.2113]];
  prior.forEach((q,i)=>pose[j+i].rotation.set(...q).normalize());
  pose[Joint.Head].at.set(-1,12,-7);
  const before=pose[j+2].rotation.clone();
  sample.capture(pose,p,1,false);
  const dir=(x,y,z)=>v(.192*x+.981*z,y,-.981*x+.192*z);
  sample(s,p,1,dir,.37,dt,false,undefined,false,{heldS:.2,load:0}).arms(pose,ball,r,true);
  const palm=pose[j+2],normal=v(0,0,1).applyQuaternion(palm.rotation);
  assert.ok(ball.clone().sub(palm.at).dot(normal)>r+1);
  assert.ok(before.angleTo(palm.rotation)<=17*dt+.001);
  assert.ok(Math.abs(pose[j+1].at.distanceTo(palm.at)-13.65)<1e-6);
});

test('a one-leg broadcast keeps the live clock when a release forecast arrives or changes',async()=>{
  const {oneLegApproach,fadePhase,Flags}=await rig;
  const p={actionId:35,scoreStyle:3,actionFlags:0};
  const other={vx:.4,vy:.8,seconds:.15,swatIn:.07,next:11};
  for(const hz of [60,120,144]){
    for(const forecast of [()=>undefined,()=>.6,t=>t<.3?undefined:.6,
      t=>t<.31?.6:t<.34?undefined:.72,()=>NaN,()=>.2]){
      let previous=0;
      for(let i=0;i<=hz*.65;i++){
        const age=i/hz,phase=age/1.1;
        const cue=Object.freeze({...other,fadeRelease:forecast(age)});
        const live=oneLegApproach(p,cue);
        assert.deepEqual(live,{...other,fadeRelease:undefined});
        const t=fadePhase(phase,age,1.1,false,live.fadeRelease);
        assert.ok(t>=previous&&t-previous<=1/(hz*1.1)+1e-12);
        assert.equal(t,Math.min(.5,phase));
        previous=t;
      }
    }
  }
  const cue=Object.freeze({...other,fadeRelease:.6});
  for(const change of [{scoreStyle:4},{scoreStyle:0},{actionId:34},{actionId:25},
    {actionFlags:Flags.Signature},{actionFlags:Flags.Ultimate}]){
    assert.equal(oneLegApproach({...p,...change},cue),cue);
  }
  assert.equal(oneLegApproach(p,other),other);
  assert.equal(oneLegApproach(p,undefined),undefined);
});

test('the free knee follows the facing basis through an oblique retreat',async()=>{
  const {createOneLegFade,oneLegApproach,Joint,v,Quaternion}=await rig;
  // Kinematic basis probes only. No recorded controller or ball is replaced.
  for(const hand of [-1,1])for(const degrees of [.2,7.4,38.7])for(const hz of [60,120,144]){
    const sample=createOneLegFade(),dt=1/hz,origin=v();
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const p={index:0,actionId:35,actionFlags:0,actionSerial:1,scoreStyle:3,actionSpan:1.1};
    const s={owner:0,phase:1};
    const j=hand<0?Joint.RFoot:Joint.LFoot;
    const yaw=.4*hand,course=yaw+Math.PI+degrees*Math.PI/180;
    const retreat=v(Math.sin(course),0,Math.cos(course));
    let oldRise=0,previous;
    for(let i=0;i<=Math.floor(.34*hz);i++){
      const age=i*dt;
      p.actionAge=age;p.actionPhase=age/p.actionSpan;
      const angle=yaw+.12*Math.PI/180*age/.34;
      const forward=v(Math.sin(angle),0,Math.cos(angle)),across=v(forward.z,0,-forward.x);
      const dir=(x,y,z)=>v(0,y).addScaledVector(across,x).addScaledVector(forward,z);
      if(!i)pose[j].at.copy(dir(hand*9,4,3));
      origin.addScaledVector(retreat,60*dt);
      sample.capture(pose,p,hand,!i,origin);
      const cue=oneLegApproach(p,age>.27?{fadeRelease:.6}:undefined);
      const f=sample(s,p,hand,dir,Math.max(0,age-.28),dt,!i,cue?.fadeRelease);
      const target=v(),rise=f.step(hand,target,0);
      if(age>.2){
        assert.ok(rise>=oldRise&&target.dot(forward)>0);
        assert.ok(Math.abs(target.dot(across)-10*hand)<1e-6);
      }
      const foot={at:target,pin:v(),pitch:0,rise};
      f.sole(hand,foot,origin);
      const point=foot.at.clone().add(origin);
      if(previous&&age>.2){
        const travel=point.distanceTo(previous);
        assert.ok(travel<400*dt,'sweep the shoe without resetting the stance');
      }
      previous=point;
      oldRise=rise;
    }
    assert.ok(oldRise>6);
  }
});

for(const hz of [60,120,144])for(const side of [-1,1]){
  test('one-leg receiving pin supersedes a contrary stride '+side+' at '+hz,async()=>{
    const {createPlant,v,Joint,Quaternion,soleHeight}=await rig;
    // Synthetic adversarial input to plant alone. Sweep an authored ankle
    // across the old contact, then leave the other foot clear at takeoff.
    // A second lock can project to the far side of the hip flexion annulus.
    const dt=1/hz,floor=soleHeight(0),j=side<0?Joint.RFoot:Joint.LFoot;
    for(const unit of [.019216624,.0247326912])for(const angle of [0,38.7]){
      const plant=createPlant({unit}),theta=angle*Math.PI/180;
      const axis=v(side*Math.sin(theta),0,Math.cos(theta));
      const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
      const origin=v(),speed=1.67;
      let prev;
      for(let i=0;i<=Math.ceil(.43*hz);i++){
        const t=i*dt,air=t>=.4,lift=air?.016/unit:0;
        origin.copy(axis).multiplyScalar(-t*speed/unit);
        const stride=17-34*Math.min(1,Math.max(0,(t-.05)/.28));
        for(const sign of [-1,1]){
          const k=sign===-1?Joint.RThigh:Joint.LThigh;
          pose[k].at.set(6*sign,50+lift,0);
          pose[k+2].at.set(6*sign,floor+lift+(sign===side?0:8),sign===side?stride:6);
        }
        const raw=pose[j].at.clone();
        plant(pose,origin,lift,false,dt,!i,-1,true,false,t>=.05?side:0);
        const world=pose[j].at.clone().add(origin);
        if(t>=.35){
          assert.ok(raw.distanceTo(pose[j].at)<1e-5,'one court anchor');
          assert.ok(prev.distanceTo(world)*unit<speed*dt+.017,'no stored correction at lift');
        }
        prev=world;
      }
    }
  });

  test('paid read leaves the receiving stride time to land '+side+' at '+hz,async()=>{
    const {createOneLegFade,v,Joint,Quaternion,soleHeight}=await rig;
    const dt=1/hz,hand=-side,s={phase:1,owner:0};
    const p={index:0,actionId:35,actionSerial:2,actionFlags:0,actionSpan:1.1,scoreStyle:3};
    const pose=Array.from({length:57},()=>({at:v(),rotation:new Quaternion()}));
    const foot=pose[side<0?Joint.RFoot:Joint.LFoot],floor=soleHeight(0);
    const sample=createOneLegFade(),origin=v(),pin=v(),theta=side*38.7*Math.PI/180;
    const retreat=v(Math.sin(theta),0,Math.cos(theta));
    foot.at.set(9*side,floor+6,17);
    const start=foot.at.clone();
    let last=start,planted;
    for(let i=0;i*dt<.134;i++){
      const heldS=i*dt;
      p.actionAge=.15+heldS;p.actionPhase=p.actionAge/p.actionSpan;
      sample.capture(pose,p,hand,false,origin);
      origin.addScaledVector(retreat,-dt*67);
      // Loss of optional pickup metadata cannot restart the sweep.
      const pickup=heldS<.04?{waiting:false,load:0,heldS}:undefined;
      const fade=sample(s,p,hand,v,0,dt,false,undefined,false,pickup);
      assert.equal(fade.receiving,side);
      const f={at:v(),pitch:0,pin,rise:0};
      fade.sole(side,f,origin);
      const at=f.at.clone().add(origin).setY(floor+f.rise);
      if(!i)assert.ok(at.distanceTo(start)<1e-6,'no displacement on incoming grip');
      assert.ok(at.distanceTo(last)<320*dt,'continuous intake');
      if(planted)assert.ok(at.distanceTo(planted)<1e-6,'no sliding after receipt');
      if(f.rise===0)planted=at;
      last=at;
    }
    assert.ok(planted&&planted.z<start.z,'receive before push');
    assert.equal(sample(s,p,hand,v,0,dt,false,undefined,true),undefined);
    assert.equal(sample(s,p,hand,v,0,dt,true,undefined,false,{heldS:0,load:0}).receiving,0);
  });
}
