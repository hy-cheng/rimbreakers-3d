const assert=require('node:assert/strict');
const {test}=require('node:test');
const rig=require('./v2Rig.cjs');

test('running exchange keeps support until native lift on either side',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const swing of [7,14]){
    const b=gameAthlete(id),dt=1/60;
    for(const actionId of [A.Floater,swing===7?A.Layup_R:A.Layup_L]){
      const load=createFinishStep(b),lift=actionId===A.Floater?9:4;
      for(let i=-2;i<=lift;i++){
        const pose=rest(b),origin=v(0,0,i*4*dt/b.unit);
        for(const j of [7,14]){
          pose[j].rotation.identity();
          pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/b.unit;
        }
        const before=pose[10].at.clone();
        load.apply({actionId:i<0?A.Dribble:actionId,actionSerial:1,vx:0,vy:4,z:i===lift?.06:0},
          pose,origin,dt,i<lift,true);
        assert.deepEqual(pose[10].at,before);
        if(i<0)continue;
        const low=[7,14].map(j=>{
          const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y);
          return (pose[j].at.y-soleHeight(pitch))*b.unit;
        });
        assert.ok(i<lift?Math.abs(Math.min(...low))<.001:Math.min(...low)>.001,
          JSON.stringify({id,swing,actionId,i,low}));
      }
    }
  }
});
test('a special style never inherits the running plant',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  const b=gameAthlete('malik'),load=createFinishStep(b);
  for(let i=0;i<3;i++){
    const pose=rest(b);
    pose[7].at.y=soleHeight(0)+12;
    pose[14].at.y=soleHeight(0);
    const before=JSON.stringify(pose);
    load.apply({actionId:i===2?A.Floater:A.Dribble,scoreStyle:i===2?3:0,vx:0,vy:4,z:0},
      pose,v(0,0,4*i),1/60,true,true);
    assert.equal(JSON.stringify(pose),before);
  }
});

// No animation tapes required. Use the shipping dimensions and actual roster.
test('native gather stays on its own side and drops the plan at boundaries',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const swing of [7,14]){
    const b=gameAthlete(id),dt=1/60;
    for(const boundary of ['cold','release','freeze','serial','style','other','land','timeout']){
      const step=createFinishStep(b);
      function tick(i,eligible=true,action=A.Floater,serial=4,air=false,style=0){
        const pose=rest(b),origin=v(0,0,i*dt*4/b.unit);
        for(const j of [7,14])pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/b.unit;
        const before=JSON.stringify(pose);
        step.apply({actionId:i<0?A.Dribble:action,actionSerial:serial,vx:0,vy:4,z:air?.1:0,
          ...(style?{scoreStyle:style}:{})},pose,origin,dt,!air,eligible);
        assert.ok(pose[7].at.x<pose[14].at.x);
        for(const j of [5,6,7,12,13,14])assert.ok(Math.abs(pose[j].rotation.length()-1)<1e-10);
        return JSON.stringify(pose)!==before;
      }
      if(boundary==='cold'){assert.equal(tick(0),false);continue;}
      tick(-2);tick(-1);assert.equal(tick(0),true);
      if(boundary==='timeout'){
        for(let i=1;i<=8;i++)assert.equal(tick(i,true,A.Floater,4,true),i<8);
        continue;
      }
      if(boundary==='land'){
        assert.ok(tick(1,true,A.Floater,4,true));assert.equal(tick(2),false);continue;
      }
      assert.equal(tick(1,!['release','freeze'].includes(boundary),
        boundary==='other'?A.Idle:A.Floater,boundary==='serial'?5:4,false,boundary==='style'?3:0),false);
      assert.equal(tick(2),false);
    }
  }
});

test('forward exchange preserves side and uses the short ankle arc across the yaw seam',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const swing of [7,14]){
    const b=gameAthlete(id),step=createFinishStep(b),dt=1/60;
    const yaw=Math.PI-.02,axis=v(Math.sin(yaw),0,Math.cos(yaw)),up=v(0,1,0);
    const lateral=v(axis.z,0,-axis.x);
    let previous;
    for(let i=-2;i<=16;i++){
      const pose=rest(b),origin=axis.clone().multiplyScalar(i*dt*4/b.unit);
      for(const joint of pose){
        joint.at.applyAxisAngle(up,yaw);
        joint.rotation.setFromAxisAngle(up,yaw);
      }
      for(const j of [7,14]){
        pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/b.unit;
        pose[j].rotation.setFromAxisAngle(up,-yaw);
      }
      step.apply({actionId:i<0?A.Dribble:A.Floater,actionSerial:8,
        vx:4*axis.x,vy:4*axis.z,z:i>=9?.06:0},pose,origin,dt,i<9,true);
      for(const j of [6,7]){
        const width=pose[j+7].at.clone().sub(pose[j].at).dot(lateral)*b.unit;
        assert.ok(width>.12,[id,i,j,width]);
      }
      if(previous)for(const j of [7,14]){
        assert.ok(previous[j].rotation.angleTo(pose[j].rotation)<.8);
        const heading=v(0,0,1).applyQuaternion(pose[j].rotation).setY(0).normalize();
        assert.ok(heading.dot(axis)>.99);
      }
      previous=pose;
    }
  }
});

test('a short receipt carries the descending shoe through lift without a false plant',async()=>{
  const {createFinishStep,rest,v,soleHeight,gameAthlete,A}=await rig;
  const b=gameAthlete('malik'),dt=1/60;
  for(const press of [false,true]){
    const load=createFinishStep(b);
    let last;
    for(let i=-2;i<=1;i++){
      const pose=rest(b),origin=v(0,0,i*6*dt/b.unit);
      for(const j of [7,14]){
        pose[j].rotation.identity();
        pose[j].at.y=soleHeight(0)+(j===7?.14:.20-.04*(i+1))/b.unit;
      }
      const before=JSON.stringify(pose),shot=press&&i>=0;
      load.apply({actionId:shot?A.Layup_L:A.Dribble,actionSerial:shot?2:1,
        vx:0,vy:6,z:shot&&i===1?.005:0},pose,origin,dt,!shot||i===0,true);
      if(!shot)assert.equal(JSON.stringify(pose),before);
      const shoe=pose[14].at.clone().add(origin).multiplyScalar(b.unit);
      if(shot){
        assert.ok(shoe.y>soleHeight(0)*b.unit+.001);
        assert.ok(shoe.z-last.z>.025);
      }
      last=shoe;
    }
  }
});

test('scoop receipt needs a descending shoe and a current running approach',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  assert.ok(Number.isInteger(A.ScoopLayup));
  for(const id of ['mina_takahashi','malik'])for(const foot of [7,14]){
    const b=gameAthlete(id),dt=1/60;
    for(const mode of ['receive','rising','slow','style','freeze','air']){
      const step=createFinishStep(b);
      const speed=mode==='slow'?3:5;
      const vx=(foot===7?1:-1)*speed*.6,vy=speed*.8;
      for(let i=-2;i<=2;i++){
        const pose=rest(b),origin=v(vx*i,0,vy*i).multiplyScalar(dt/b.unit);
        // Give both legs room to flex before the descending shoe lands.
        for(const joint of pose)joint.at.y-=8;
        for(const j of [7,14]){
          const start=j===foot?.16:.22;
          const low=i<0?start+(mode==='rising'?-.035:.035)*(-1-i):.06;
          pose[j].at.y=soleHeight(0)+low/b.unit;
        }
        const before=JSON.stringify(pose);
        const airborne=i===0&&mode==='air';
        step.apply({actionId:i<0?A.Dribble:A.ScoopLayup,actionSerial:i<0?1:2,
          vx,vy,z:airborne?.03:0,...(i===0&&mode==='style'?{scoreStyle:2}:{})},
          pose,origin,dt,!airborne,!(i===0&&mode==='freeze'));
        if(i<0||mode!=='receive'){
          assert.equal(JSON.stringify(pose),before);
          continue;
        }
        assert.notEqual(JSON.stringify(pose),before);
        assert.ok(pose[7].at.x<pose[14].at.x);
        const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[foot].rotation).y);
        const low=(pose[foot].at.y-soleHeight(pitch))*b.unit;
        if(i===0)assert.ok(low>.001);
        else assert.ok(Math.abs(low)<.001,[id,foot,i,low]);
      }
    }
  }
});

// Isolate a cross-cut while the pelvis still faces forward. The first
// airborne sample formerly brought Malik's ankle centres within 21 mm.
test('diagonal running transfer keeps both shins in order across the yaw seam',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
    for(const yaw of [0,Math.PI-.02])for(const degrees of [30,45,60]){
      const b=gameAthlete(id),dt=1/60,up=v(0,1,0),across=v(1).applyAxisAngle(up,yaw);
      const angle=yaw-side*degrees*Math.PI/180;
      const travel=v(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(6);
      const swing=side<0?7:14;
      for(const actionId of [side<0?A.Layup_R:A.Layup_L,A.Floater]){
        const step=createFinishStep(b),lift=actionId===A.Floater?9:4;
        for(let i=-2;i<lift+8;i++){
          const pose=rest(b),origin=travel.clone().multiplyScalar(i*dt/b.unit);
          for(const joint of pose){
            joint.at.applyAxisAngle(up,yaw);
            joint.rotation.setFromAxisAngle(up,yaw);
          }
          for(const j of [7,14])pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/b.unit;
          const prior=pose[10].at.clone();
          step.apply({actionId:i<0?A.Dribble:actionId,actionSerial:1,vx:travel.x,vy:travel.z,
            z:i>=lift?.06:0},pose,origin,dt,i<lift,true);
          assert.deepEqual(pose[10].at,prior);
          if(i<0)continue;
          for(const j of [6,7]){
            const delta=pose[j+7].at.clone().sub(pose[j].at);
            assert.ok(delta.dot(across)>0&&delta.length()*b.unit>.1,[id,side,degrees,i,j]);
          }
          for(const j of [7,14]){
            const pitch=-Math.asin(v(0,0,1).applyQuaternion(pose[j].rotation).y);
            assert.ok((pose[j].at.y-soleHeight(pitch))*b.unit>=-.001);
          }
        }
      }
    }
  }
});

test('60 Hz running floater receives under the moving pelvis and rolls without an ankle jump',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  for(const id of ['nour_el_sayed','malik'])for(const swing of [7,14]){
    const b=gameAthlete(id),step=createFinishStep(b),dt=1/60,speed=4.78;
    let previous;
    for(let i=-2;i<=8;i++){
      const pose=rest(b),origin=v(0,0,i*speed*dt/b.unit);
      for(const j of [7,14]){
        pose[j].rotation.identity();
        pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.32:0):.06)/b.unit;
        if(i<0)pose[j].at.z=(j===swing?-.30+.04*(i+1):-.16)/b.unit;
      }
      const wrist=pose[10].at.clone();
      step.apply({actionId:i<0?A.Dribble:A.Floater,actionSerial:i<0?1:2,
        vx:0,vy:speed,z:0},pose,origin,dt,true,true);
      const foot=pose[swing],world=foot.at.clone().add(origin).multiplyScalar(b.unit);
      assert.deepEqual(pose[10].at,wrist);
      if(i>=0)assert.ok(world.distanceTo(previous)<.235,[id,swing,i,world.distanceTo(previous)]);
      if(i===4)assert.ok((foot.at.z-pose[0].at.z)*b.unit>=-.015,[id,swing]);
      if(i>=4){
        const pitch=-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y);
        assert.ok(Math.abs(foot.at.y-soleHeight(pitch))*b.unit<.001);
        if(i===8)assert.ok(pitch>.25);
      }
      previous=world;
    }
  }
});

test('60 Hz floater keeps a straight incoming shin clear of the loaded knee on turn-in',async()=>{
  const {A,gameAthlete,rest,createFinishStep,v,soleHeight}=await rig;
  const b=gameAthlete('mina_takahashi'),dt=1/60,speed=4.78368;
  for(const side of [-1,1])for(const noise of [0,-1e-8,1e-8]){
    const step=createFinishStep(b),swing=side>0?14:7,post=21-swing;
    const origin=v();
    for(let i=-2;i<=4;i++){
      const angle=i<0?0:side*Math.PI/4;
      const vx=speed*Math.sin(angle),vy=speed*Math.cos(angle);
      origin.addScaledVector(v(vx,0,vy),dt/b.unit);
      const pose=rest(b),yaw=Math.min(45,14*Math.max(0,i))*side*Math.PI/180;
      for(const joint of pose){
        joint.rotation.setFromAxisAngle(v(0,1,0),yaw);
        joint.at.y-=9;
        joint.at.applyQuaternion(joint.rotation);
      }
      for(const j of [7,14]){
        pose[j].at.y=soleHeight(0)+(i<0?(j===swing?.22:0):.06)/b.unit;
        if(i<0)pose[j-1].at.x+=noise;
      }
      step.apply({actionId:i<0?A.Dribble:A.Floater,actionSerial:i<0?1:2,
        vx,vy,z:0},pose,origin,dt,true,true);
      if(i<0)continue;
      const shin=pose[swing].at.clone().sub(pose[swing-1].at);
      const gap=pose[post-1].at.clone().sub(pose[swing-1].at);
      gap.addScaledVector(shin,-Math.min(1,Math.max(0,gap.dot(shin)/shin.lengthSq())));
      assert.ok(gap.length()*b.unit>.14,[side,noise,i,gap.length()*b.unit]);
      const shoe=pose[i<4?post:swing];
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
      assert.ok(Math.abs(shoe.at.y-soleHeight(pitch))*b.unit<.001);
    }
  }
});
