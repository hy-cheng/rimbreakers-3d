const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Quaternion,Vector3} from 'three';
    export {createNaturalGait,createBrakeStep,createForwardDrive,createRunLean,drivePressure,createSupportExit,createStrideTransfer,createStartLoad,createSidePush,softPush} from './actions/naturalGait';
    export {createProtectDribble} from './actions/protectDribble';
    export {createDriveLane,createCatchRelease} from './actions/handles';
    export {createPullStep} from './actions/pullStep';
    export {createRunHandoff,createCatchLane} from './flight';
    export {applyDelivery,resetDelivery} from './actions/delivery';
    export {createContestLaunch,createDenyRoom,createPassBlock} from './actions/challengeRise';
    export {WebActionFlags as F} from '../../sim/types';
    export {createPlant} from './plant';
    export {createSetPick} from './setPick';
    export {rest,reach} from '../toon/rig';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
    export {profiles} from '../../playerProfiles';
    export {gameAthlete} from './size';
    export {createStrideClock,strideMode} from './stride';
    export {soleHeight} from '../toon/shoes';
    export {Joint,hipY,kneeY,ankleY,digitIndex,armJoint,armLength,foreLength} from '../toon/mesh';
  `},
  bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('rolling start stays continuous across 3.4 m/s and keeps the ground span',async()=>{
  const {createStrideClock,gameAthlete}=await rig;
  for(const id of ['mina_takahashi','malik']){
    const {height,unit}=gameAthlete(id);
    function run(speed,hz){
      const tick=createStrideClock(height);
      tick('run',false,1,speed,0,0,0,0,true,1.2);
      let phase=1.2;
      for(let i=0;i<hz;i++){
        const v=Math.min(7.2,speed+i*6/hz);
        const next=tick('run',true,1,v,v/unit/hz,0,0,1/hz,false,0);
        assert.ok(next.phase>phase);
        assert.ok(Math.abs(next.span*next.duty-43)<1e-6);
        phase=next.phase;
      }
      return phase;
    }
    assert.ok(Math.abs(run(3.39,60)-run(3.41,60))<.06);
  }
});

test('the heel drops before peak thigh drive and knee lift settles at speed',async()=>{
  const {Vector3,Joint,gameAthlete,createNaturalGait,rest,hipY,kneeY,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const hz of [60]){
    const b=gameAthlete(id),dt=1/hz,top=id==='malik'?5.9:7.24;
    // Replay two left strides with identical phase and a held sprint.
    // Reach full speed just before the first thigh peak, then hold it.
    const origin=new Vector3(),gait=createNaturalGait(b);
    const base=[{rise:0,pitch:0},{rise:0,pitch:0}],samples=[];
    for(let i=0;i<hz;i++){
      // The broadcast advances position at half ticks and holds velocity.
      const t=i*dt,speed=top-7*Math.max(0,.325-Math.floor(t*60)/60);
      const p=rest(b);
      p[Joint.LThigh].at.set(5,48,0);
      p[Joint.RThigh].at.set(-5,48,0);
      origin.z+=speed*dt/b.unit;
      gait.sample(p,origin,t*4*Math.PI,.24,speed,0,dt,false,true,false,undefined,base,false,true,false);
      gait.driveStep(p,origin,1,true,dt,false,false,1);
      const hip=p[Joint.LThigh].at,knee=p[Joint.LShin].at,foot=p[Joint.LFoot].at;
      if(t%.5<.12)continue;
      assert.ok(Math.abs(knee.distanceTo(hip)-(hipY-kneeY))<1e-6);
      assert.ok(Math.abs(knee.distanceTo(foot)-(kneeY-ankleY))<1e-6);
      const angle=Math.atan2(knee.z-hip.z,hip.y-knee.y)*180/Math.PI;
      samples.push({t,angle,y:foot.y});
    }
    const peak=(rows,key)=>rows.reduce((a,q)=>q[key]>a[key]?q:a);
    const start=peak(samples.filter(x=>x.t<.5),'angle');
    const steady=samples.filter(x=>x.t>=.5);
    const thigh=peak(steady,'angle'),heel=peak(steady,'y');
    assert.ok(thigh.angle>55&&thigh.angle<68);
    assert.ok(start.angle>thigh.angle+6&&start.angle<80);
    assert.ok(thigh.t-heel.t>.08&&thigh.t-heel.t<.15);
    assert.ok(heel.y-thigh.y>10);
  }
});

test('an off-ball pivot keeps the loaded toe down and releases it for a new action',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Quaternion,Joint,soleHeight,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),origin=new Vector3(),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot;
    const angle=.26;
    const sample=(yaw,freeRun)=>{
      const p=rest(b),foot=p[j];
      p[j-2].at.set(6*side,43,0);
      p[j-1].at.set(7*side,23,12);
      foot.at.set(10*side,soleHeight(angle),-7);
      foot.rotation.setFromAxisAngle(new Vector3(0,1,0),yaw)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle));
      transfer(p,origin,1/60,true,{running:true,heading:0,driving:false,stepping:true,freeRun,speed:3.1});
      return new Vector3(0,-ankleY,8).applyQuaternion(foot.rotation).add(foot.at);
    };
    const mark=sample(0,true);
    const turn=sample(.22*side,true);
    const next=sample(.22*side,false);
    assert.ok(turn.distanceTo(mark)*b.unit<.009);
    assert.ok(next.distanceTo(mark)*b.unit>.02);
  }
});

test('a last off-ball plant steps to the idle stance after the opposite shoe takes weight',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Joint,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),origin=new Vector3(),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    let peak=0,drift=0,previous,step=0;
    for(let i=0;i<26;i++){
      const p=rest(b);
      p[j-2].at.set(6*side,42,0);
      p[j-1].at.set(6*side,22,11);
      p[j].at.set(9*side,ankleY,i<13?-.16/b.unit:.16/b.unit);
      p[other].at.set(-9*side,ankleY,0);
      transfer(p,origin,1/60,true,{running:i===0,heading:Math.PI,driving:false,
        stepping:i<14,settling:true,freeRun:i<14,speed:Math.max(0,1.7-i*.12)});
      const foot=p[j].at;
      peak=Math.max(peak,(foot.y-ankleY)*b.unit);
      if(previous)step=Math.max(step,foot.distanceTo(previous)*b.unit);
      previous=foot;
      drift=Math.max(drift,Math.abs(p[other].at.y-ankleY)*b.unit);
    }
    assert.ok(peak>.035&&peak<.08);
    assert.ok(drift<.005);
    assert.ok(step<.16);
    assert.ok(Math.abs(previous.z*b.unit-.16)<1e-5);
  }
});

test('a grounded start loads the supporting knee before the first swing without disturbing contacts',async()=>{
  const {gameAthlete,rest,Joint,createStartLoad,soleHeight,hipY,kneeY,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const hz of [60])for(const stance of [-1,1]){
    const b=gameAthlete(id),load=createStartLoad(b),dt=1/hz;
    const pose=rest(b),support=stance===1?Joint.LThigh:Joint.RThigh;
    const free=stance===1?Joint.RThigh:Joint.LThigh;
    for(const j of [Joint.Hip,Joint.RThigh,Joint.LThigh])pose[j].at.y=46;
    for(const j of [support,free]){
      pose[j+2].at.set(j===support?stance*9:-stance*9,soleHeight(0),0);
    }
    const sample=(speed,eligible=true,grounded=true,route=false)=>load(pose,dt,grounded,eligible,speed,0,route);
    for(let i=0;i<hz/5;i++)assert.equal(sample(0),pose);
    let drop=0;
    for(let i=1;i<=hz/2;i++){
      if(i>hz/30)pose[free+2].at.y=soleHeight(0)+2;
      const step=sample(i*10*dt);
      if(i<=hz/30)assert.ok(step[Joint.Hip].at.y<46,'load while both shoes are down');
      if(i===hz/12){
        drop=46-step[Joint.Hip].at.y;
        assert.ok(drop>2&&drop<3);
        assert.ok(step[Joint.Hip].at.x*stance>0);
        assert.ok(Math.abs(step[support].at.distanceTo(step[support+1].at)-(hipY-kneeY))<1e-5);
        assert.ok(Math.abs(step[support+1].at.distanceTo(step[support+2].at)-(kneeY-ankleY))<1e-5);
      }
      for(const j of [Joint.RFoot,Joint.LFoot,Joint.RPalm,Joint.LPalm])assert.deepEqual(step[j],pose[j]);
      if(i>hz/4)assert.equal(step,pose);
    }
    sample(0);
    assert.equal(sample(1),pose,'one slow frame cannot restart the load');
    assert.notEqual(sample(1.2,true,true,true),pose,'a grounded route entry can take weight');
    assert.equal(sample(1.4,false),pose,'yield immediately to an authored gather');
    assert.equal(sample(1.6),pose);
    for(let i=0;i<hz/5;i++)sample(0);
    assert.equal(sample(.3,true,false),pose,'no priming in the air');
    assert.equal(sample(.5),pose);
    for(let i=0;i<hz/5;i++)sample(0);
    sample(.2);
    pose[Joint.Hip].at.y-=4;
    assert.equal(sample(.4),pose,'a deeper existing bend supplies its own load');
  }
});

test('side steps load the opposite shoe and alternate support independently of the bounce',async()=>{
  const {gameAthlete,rest,Vector3,Joint,createSidePush,soleHeight,hipY,kneeY,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const hz of [60])for(const direction of [-1,1]){
    const b=gameAthlete(id),push=createSidePush(b),origin=new Vector3(),dt=1/hz;
    const rear=direction>0?Joint.RThigh:Joint.LThigh;
    const lead=direction>0?Joint.LThigh:Joint.RThigh;
    const start=rest(b);
    for(const j of [Joint.Hip,Joint.RThigh,Joint.LThigh])start[j].at.y=46;
    for(const j of [rear,lead]){
      start[j+2].at.y=soleHeight(0);
      start[j+2].at.x=j===rear?-direction*7:direction*7;
    }
    const low=shoe=>shoe.at.y-soleHeight(Math.asin(-new Vector3(0,0,1).applyQuaternion(shoe.rotation).y));
    let loaded=0,extended=0,air=0;
    const posts=[];
    for(let i=1;i<=hz;i++){
      const speed=Math.min(3.6,i*10*dt);
      origin.x+=direction*speed*dt/b.unit;
      const pose=push(start,origin,dt,true,true,speed,direction*Math.PI/2,0);
      if(i<.09*hz)continue;
      assert.deepEqual(pose[Joint.RPalm],start[Joint.RPalm]);
      assert.deepEqual(pose[Joint.LPalm],start[Joint.LPalm]);
      const legs=[rear,lead];
      for(const j of legs){
        assert.ok(Math.abs(pose[j].at.distanceTo(pose[j+1].at)-(hipY-kneeY))<1e-5);
        assert.ok(Math.abs(pose[j+1].at.distanceTo(pose[j+2].at)-(kneeY-ankleY))<1e-5);
      }
      const post=legs.find(j=>low(pose[j+2])*b.unit<.003);
      if(post!==undefined&&post!==posts.at(-1))posts.push(post);
      air=post===undefined?air+dt:0;
      assert.ok(air<.085,'no long glide above the court');
      if(posts.length===1&&post===rear){
        const length=pose[rear].at.distanceTo(pose[rear+2].at);
        if(!loaded){
          loaded=length;
          assert.ok(pose[Joint.Hip].at.x*direction<-.5);
          assert.ok(pose[Joint.Hip].at.y<45);
        }
        extended=Math.max(extended,length);
      }
    }
    assert.deepEqual(posts.slice(0,3),[rear,lead,rear]);
    assert.ok(extended-loaded>2,'the planted leg extends before releasing');
    assert.equal(push(start,origin,dt,false,false,0,0,0),start);
    assert.equal(push(start,origin,dt,true,true,4,0,0),start);
  }
});

test('a lateral dribble or retreat keeps an open guard through the bounce on either hand',async()=>{
  const {createProtectDribble,gameAthlete,rest,Vector3,Joint,armJoint,armLength,foreLength,A,P}=await rig;
  const forward=new Vector3(0,0,1);
  for(const id of ['mina_takahashi','malik'])for(const hz of [60])for(const hand of [-1,1]){
    const b=gameAthlete(id),dt=1/hz,j=armJoint(-hand);
    const p={team:0,index:0,x:0,y:0,z:0,faceX:0,faceY:1,vx:0,vy:0,pose:'None',actionId:A.Dribble,actionFlags:0};
    const s={owner:0,phase:P.Carry,ballX:.36*hand,ballY:.2,players:[p],live:0};
    for(const angle of [-Math.PI/2,Math.PI/2,Math.PI*.75,Math.PI]){
      const guard=createProtectDribble(b);
      const speed=angle===Math.PI?2:3.65;
      let min=Infinity,max=-Infinity;
      for(let tick=0;tick<=hz/2;tick++){
        const pose=rest(b),wrist=pose[j+2],elbow=pose[j+1];
        s.live=tick*dt;s.ballZ=.55+.42*Math.cos(s.live*12);
        // The incoming free arm and bounce can be at opposite extremes.
        wrist.at.y+=Math.sin(s.live*12)*7;
        const working=pose[armJoint(hand)+2].at.clone();
        guard(s,p,pose,hand,forward,dt,!tick,speed,angle,true,1);
        assert.deepEqual(pose[armJoint(hand)+2].at,working);
        if(s.live<.18)continue;
        const relative=wrist.at.clone().sub(pose[Joint.Hip].at);
        min=Math.min(min,relative.y);max=Math.max(max,relative.y);
        assert.ok(relative.z>12&&relative.x*hand<0&&relative.y>3);
        assert.ok(Math.abs(pose[j].at.distanceTo(elbow.at)-armLength)<1e-5);
        assert.ok(Math.abs(elbow.at.distanceTo(wrist.at)-foreLength)<1e-5);
        assert.ok(new Vector3(0,-1,0).applyQuaternion(wrist.rotation).y<.05);
        assert.ok(wrist.rotation.angleTo(pose[j+3].rotation)<.06,'relaxed fingers');
      }
      assert.ok((max-min)*b.unit<.02,'the bounce does not drive the free wrist');
    }
  }
});

test('Val keeps the empty palm open as a face-up strafe changes dribble hands',async()=>{
  const {createProtectDribble,gameAthlete,rest,Vector3,armJoint,Joint,A,P}=await rig;
  const b=gameAthlete('val_kovacs'),forward=new Vector3(1,0,0);
  // Seed 1, Val in slot 0, no turbo. T164–180 and the mirrored return
  // around T247 cross the midline while the shoulders stay upcourt.
  for(const direction of [-1,1]){
    const guard=createProtectDribble(b);
    const p={team:0,index:0,x:0,y:0,z:0,faceX:1,faceY:0,vx:0,vy:direction*3.65,
      pose:'None',actionId:A.Dribble,actionFlags:0};
    const s={owner:0,phase:P.Carry,players:[p],ballX:.2};
    const path=[31,28,24,20,15,9,4,-1,-7,-12,-17,-22,-26,-30,-32,-35,-36];
    for(let i=-15;i<path.length;i++){
      const lane=(i<0?36:path[i])*.01,hand=i<9?direction:-direction;
      s.live=1+i/60;s.ballY=-direction*lane;s.ballZ=.16+2*Math.abs(lane);
      const pose=rest(b),j=armJoint(-hand),working=pose[armJoint(hand)+2].at.clone();
      pose[j+2].at.y+=12*Math.sin(i*.3);
      guard(s,p,pose,hand,forward,1/60,i===-15,3.65,direction*Math.PI/2,true,
        i<9?1:Math.min(1,(i-9)/7));
      assert.deepEqual(pose[armJoint(hand)+2].at,working);
      if(i<0)continue;
      assert.ok(pose[j+2].rotation.angleTo(pose[j+3].rotation)<.06,'closed fist at '+i);
      assert.ok(pose[j+2].at.y-pose[Joint.Hip].at.y<10,'arm pumps above guard at '+i);
    }
  }
});

test('turning into a lateral sprint or backcourt run does not pump the empty fist',async()=>{
  const {createProtectDribble,gameAthlete,rest,Vector3,armJoint,Joint,A,P}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const team of [0,1])for(const hand of [-1,1]){
    const b=gameAthlete(id),j=armJoint(-hand),attack=team?-1:1;
    for(const [x,y] of [[0,1],[0,-1],[-attack,0],[attack,0]]){
      const forward=new Vector3(x,0,y),guard=createProtectDribble(b);
      const p={team,index:0,x:0,y:0,z:0,faceX:x,faceY:y,vx:6*x,vy:6*y,
        pose:'None',actionId:A.Dribble,actionFlags:0};
      const s={owner:0,phase:P.Carry,players:[p],ballX:.36*hand*y,ballY:-.36*hand*x};
      for(let i=0;i<60;i++){
        s.live=i/60;s.ballZ=.58+.43*Math.cos(12*s.live);
        const pose=rest(b),wrist=pose[j+2];
        const up=new Vector3(0,1,0),yaw=Math.atan2(x,y);
        for(const joint of pose){
          joint.at.applyAxisAngle(up,yaw);
          joint.rotation.setFromAxisAngle(up,yaw);
        }
        wrist.at.y+=7*Math.sin(12*s.live);
        const before=wrist.at.clone();
        guard(s,p,pose,hand,forward,1/60,!i,6,0,true,1);
        if(i<12)continue;
        if(x===attack)assert.deepEqual(wrist.at,before);
        else{
          assert.ok(wrist.at.clone().sub(pose[Joint.Hip].at).dot(forward)>12);
          assert.ok(wrist.rotation.angleTo(pose[j+3].rotation)<.06);
        }
      }
    }
  }
});

test('the shield yields to a drive, a receiving hand and linked dribble moves',async()=>{
  const {createProtectDribble,gameAthlete,rest,Vector3,armJoint,A,P,F}=await rig;
  const b=gameAthlete('mina_takahashi'),forward=new Vector3(0,0,1);
  for(const hz of [60]){
    const guard=createProtectDribble(b),dt=1/hz;
    const p={team:0,index:0,x:0,y:0,z:0,faceX:0,faceY:1,vx:0,vy:0,pose:'None',actionId:A.Dribble,actionFlags:0};
    const s={owner:0,phase:P.Carry,live:0,ballX:-.36,ballY:.2,ballZ:1,players:[p]};
    function advance(angle=Math.PI/2,open=true,reset=false){
      const pose=rest(b);s.live+=dt;
      guard(s,p,pose,-1,forward,dt,reset,3.8,angle,open,1);
      return pose;
    }
    const hold=()=>{for(let tick=0;tick<hz/4;tick++)advance();};
    const same=pose=>assert.deepEqual(pose,rest(b));
    same(advance(0));
    hold();
    assert.ok(advance()[armJoint(1)+2].at.z>10);
    s.ballX=.18;s.ballZ=.22;
    same(advance());
    s.ballX=-.36;s.ballZ=1;
    for(const pose of ['Carry_Load','Carry_Retreat','Carry_Split','Carry_BackSplit']){
      p.pose=pose;same(advance());p.pose='None';
      for(let tick=0;tick<Math.floor(hz*.09);tick++)same(advance());
    }
    hold();
    assert.ok(advance()[armJoint(1)+2].at.z>10);
    for(let tick=0;tick<hz*.17;tick++)advance(0);
    same(advance(0));
    hold();p.actionFlags=F.TwoHanded;
    same(advance());p.actionFlags=0;
    same(advance(0));
    hold();same(advance(0,false));same(advance(0));
    hold();same(advance(0,true,true));same(advance(0));
  }
});

test('a guard opening into a drive moves throughout a split simulation tick',async()=>{
  const {createProtectDribble,gameAthlete,rest,Vector3,armJoint,A,P}=await rig;
  const b=gameAthlete('mina_takahashi'),forward=new Vector3(0,0,1);
  for(const hand of [-1,1]){
    const p={index:0,x:0,y:0,faceX:0,faceY:1,pose:'None',actionId:A.Dribble,actionFlags:0};
    const s={owner:0,phase:P.Carry,ballX:.36*hand,ballY:.2,ballZ:1,players:[p],live:0};
    for(const parts of [[1],[.5,.5],[.25,.25,.25,.25],[.4,.6]]){
      const guard=createProtectDribble(b);
      function sample(speed,fraction){
        const pose=rest(b),dt=fraction/60;
        s.live+=dt;
        guard(s,p,pose,hand,forward,dt,false,speed,0,true,1);
        return pose[armJoint(-hand)+2].at;
      }
      const start=sample(2.03,1);
      const path=parts.map(span=>sample(2.31,span));
      const target=sample(2.31,1),distance=target.distanceTo(start);
      assert.ok(distance>1);
      let prior=start;
      for(const [i,point] of path.entries()){
        const rate=point.distanceTo(prior)/(distance*parts[i]);
        assert.ok(rate>.7&&rate<1.3,'free wrist progress per subframe');
        prior=point;
      }
      assert.ok(prior.distanceTo(target)<1e-5);
    }
  }
});

test('a trailing running arm takes time to return to the guard on a hard brake',async()=>{
  const {createProtectDribble,gameAthlete,rest,reach,Vector3,Joint,armJoint,armLength,foreLength,A,P}=await rig;
  const forward=new Vector3(0,0,1),across=new Vector3(1,0,0);
  for(const id of ['mina_takahashi','malik'])for(const hz of [60])for(const hand of [-1,1]){
    const b=gameAthlete(id),guard=createProtectDribble(b),dt=1/hz,j=armJoint(-hand);
    const p={team:0,index:0,x:0,y:0,z:0,faceX:0,faceY:1,pose:'None',actionId:A.Dribble,actionFlags:0};
    const s={owner:0,phase:P.Carry,ballX:.36*hand,ballY:.2,ballZ:1,players:[p],live:0};
    let last;
    for(let tick=0;tick<=hz*.16;tick++){
      const pose=rest(b),hip=pose[Joint.Hip].at;
      const target=hip.clone().add(new Vector3(-hand*15,3,2));
      pose[j+2].at.copy(reach(pose,j,pose[j].at,target,new Vector3(-hand*.4,-1,-1),armLength,foreLength,across));
      s.live=tick*dt;
      guard(s,p,pose,hand,forward,dt,false,Math.max(1,2.75-13*s.live),0,true,1);
      const wrist=pose[j+2].at;
      if(last)assert.ok(last.distanceTo(wrist)*b.unit<dt*6.5,'avoid snapping to the guard as speed falls');
      if(tick===0)assert.ok(wrist.distanceTo(target)<1e-5);
      if(s.live>.14)assert.ok(wrist.z-hip.z>14,'the empty arm finishes the reach');
      last=wrist;
    }
  }
});

test('a braking dribble or help step keeps its support through the final landing',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Joint,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1])for(const dribbling of [true,false]){
    const b=gameAthlete(id),origin=new Vector3(),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    let previous,step=0,lift=0;
    for(let tick=0;tick<27;tick++){
      const p=rest(b);
      p[j-2].at.set(6*side,42,0);
      p[j-1].at.set(6*side,22,11);
      p[j].at.set(9*side,ankleY,(tick<13?-.14:.14)/b.unit);
      const gap=Math.max(0,Math.min(.075,(13-tick)*(dribbling?.017:.033)));
      p[other].at.set(-9*side,ankleY+gap/b.unit,0);
      const speed=Math.max(0,(dribbling?1.66:1.19)-tick*.1);
      transfer(p,origin,1/60,true,{running:!tick,heading:0,driving:false,speed,
        settling:true,stepping:!dribbling,dribbling});
      const shoe=p[j].at;
      if(previous)step=Math.max(step,shoe.distanceTo(previous)*b.unit);
      lift=Math.max(lift,(shoe.y-ankleY)*b.unit);
      if(tick===13)assert.ok(shoe.z*b.unit<-.09,'keep the post until the other shoe lands');
      previous=shoe;
    }
    assert.ok(step<.085&&lift>.02);
    assert.ok(Math.abs(previous.z*b.unit-.14)<1e-5);
  }
});

test('a braking dribbler rolls off the toe before lifting the heel into flight',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Joint,soleHeight}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),origin=new Vector3(),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    const pitch=.52;
    const step=(speed,lift)=>{
      const p=rest(b),foot=p[j];
      p[j-2].at.set(side*5,44,0);
      p[j-1].at.set(side*6,23,7);
      foot.at.set(side*8,soleHeight(pitch)+lift/b.unit,-12);
      foot.rotation.setFromAxisAngle(new Vector3(1,0,0),pitch);
      p[other].at.set(side*-8,soleHeight(0)+.34/b.unit,7);
      transfer(p,origin,1/60,true,{running:true,heading:0,speed,driving:false,dribbling:true});
      return (foot.at.y-soleHeight(pitch))*b.unit;
    };
    step(3.75,0);
    const first=step(3.55,.157);
    assert.ok(first>0&&first<.06);
    assert.ok(step(3.35,.22)>first);
  }
});

test('a grounded handoff inherits the existing run lean only once',async()=>{
  const {createRunLean,rest,gameAthlete,Joint}=await rig;
  const b=gameAthlete('mina_takahashi');
  for(const hz of [60]){
    const lean=createRunLean(),dt=1/hz;
    const step=(running,share)=>{
      const p=rest(b),start=p[Joint.Head].at.clone();
      lean(p,4,0,dt,running,true,3,running?.85:0,.35,!running,0,0,share);
      return p[Joint.Head].at.distanceTo(start)*b.unit;
    };
    for(let i=0;i<hz/5;i++)step(true,0);
    assert.ok(step(true,0)>.05);
    assert.ok(step(false,1)<1e-6,'the contest already has the lean');
    assert.ok(step(false,0)>.01,'the outstanding lean still decays through recovery');
  }
});

test('a low heel takes the opening push and leaves the floor without snapping back',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Joint,ankleY}=await rig;
  for(const id of ['mina_takahashi','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),origin=new Vector3(),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    const low=[.05,.032,.02,.016,.025,.06,.11];
    const shoes=low.map((lift,i)=>{
      const p=rest(b);
      p[j-2].at.set(6*side,42,0);
      p[j-1].at.set(6*side,22,11);
      p[j].at.set(9*side,ankleY+lift/b.unit,(i<5?0:-.095)/b.unit);
      p[other].at.set(-9*side,ankleY,0);
      transfer(p,origin,1/60,true,{running:true,heading:0,driving:true,
        stepping:true,freeRun:i<6,speed:3.1});
      return [(p[j].at.y-ankleY)*b.unit,p[j].at.z*b.unit];
    });
    for(const [lift,travel] of shoes.slice(2,5)){
      assert.ok(Math.abs(lift)<.005&&Math.abs(travel)<.005);
    }
    assert.ok(shoes[5][0]>.04&&shoes[5][1]<-.02&&shoes[5][1]>-.055);
    assert.ok(shoes[6][0]>.09&&shoes[6][1]<-.085);
  }
});

test('a route, catch, handle and finish inherit phase while reserving action hands',async()=>{
  const {A,createStrideClock,strideMode}=await rig;
  const clock=createStrideClock(1.82);
  const tick=mode=>clock(mode,true,1,6,5,0,0,1/60,false,0);
  for(let i=0;i<20;i++)tick('run');
  const running={...tick('run')};
  assert.equal(running.arms,1);
  const call={...tick(strideMode(A.CallForBall,true,true,false,1))};
  assert.equal(call.arms,0);
  assert.equal(call.sprint,1);
  let phase=call.phase;
  for(const a of [A.CatchBall,A.Dribble,A.Crossover_L,A.Spin_CW,A.PassChest,A.ShotGather,A.Floater,A.GuardStance]){
    const step=tick(strideMode(a,true,false,false,-1));
    assert.equal(step.arms,0);
    assert.equal(step.sprint,0);
    assert.ok(step.phase>phase&&step.phase-phase<.3);
    phase=step.phase;
  }
  assert.equal(strideMode(A.Sprint,false,false,false,-1),'action');
  assert.equal(strideMode(A.Sprint,true,false,true,-1),'action');
  assert.equal(clock('run',true,1,6,5,0,0,0,false,0).phase,phase);
  assert.equal(clock('run',true,1,6,0,0,0,-1,true,.7).phase,.7);
});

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

    // Start the dribble mid-step after a rip. Deliberately put the arm
    // clock half a cycle away from the actual supporting leg.
    for(const plantedLeft of [true,false]){
      const gait=createNaturalGait(b),plant=plantedLeft?Joint.LFoot:Joint.RFoot;
      const other=plantedLeft?Joint.RFoot:Joint.LFoot;
      origin.setScalar(0);
      const speed=3.9;
      let support;
      for(let tick=0;tick<4;tick++){
        const p=pose(),moving=tick>=2;
        p[plant].at.setY(ankleY).setZ((10-3*tick)*sign);
        p[other].at.setY(20).setZ(-29*sign);
        const step={cycle:plantedLeft?.42:.92,duty:.2,weight:1};
        origin.z+=sign*speed*dt/b.unit;
        gait.sample(p,origin,0,.2,speed,0,dt,false,moving,false,step,[],true,true,false);
        gait.driveStep(p,origin,moving?.8:0,moving,dt);
        if(tick===2)support=p[plant].at.z+origin.z;
        if(tick===3){
          assert.ok(Math.abs(p[plant].at.z+origin.z-support)<.01,'the first contact stays put');
          assert.ok(p[plant].at.y<10,'stay on the rip support');
          assert.ok(p[other].at.y>15,'keep the other heel in flight');
          assert.ok(p[other].at.z*sign<-15,'no leg swap at the first dribble');
        }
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
  for(const dt of [1/60])for(const heading of [0,.82,Math.PI]){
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
    let last=0,peak=0,peakAt=0;
    for(let i=1;i<=Math.round(2/dt);i++){
      phase=i*dt*4*Math.PI;
      const [weight,lead,surge]=sample(Math.min(6,3+i*dt*15),1,true);
      if(i*dt>=.35)assert.equal(weight,1);
      if(i*dt<.09)assert.ok(surge<0,'ease in after contact');
      if(i*dt>=.35&&i*dt<.48)assert.ok(lead>2);
      if(surge>peak){peak=surge;peakAt=i*dt;}
      if(i*dt>.39)assert.ok(surge<=last,'rise after the first drive without a second dip');
      last=surge;
      if(i*dt>=.74&&i*dt<.8)assert.ok(surge>0&&surge<.24,'already rising by step three');
      if(i*dt>=1.05){assert.equal(surge,0,'settle after four steps');assert.ok(lead<0);}
      if(i*dt<.1)assert.ok(weight<.3);
    }
    assert.ok(peakAt>.25&&peakAt<.39,'peak before the runner is at full stride');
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

test('inherit the loaded crossover and keep the release on the same foot',async()=>{
  const {createForwardDrive,createStrideTransfer,Vector3,Quaternion,Joint,gameAthlete}=await rig;
  for(const dt of [1/60]){
    const drive=createForwardDrive();
    drive(3.4,1,dt,false,false,0,false);
    const exit=drive(3.6,1,dt,true,true,.1,true,.72);
    assert.ok(exit.surge>.5,'keep the weight over the receiving leg');
    for(const id of ['mina','malik'])for(const sign of [-1,1]){
      const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
      const heading=sign>0?0:Math.PI;
      function step(z){
        const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading)}));
        for(const j of [Joint.LThigh,Joint.RThigh]){
          pose[j].at.set(0,47,0);
          pose[j+1].at.set(0,27,13*sign);
          pose[j+2].at.set(0,4.3,z*sign);
        }
        transfer(pose,origin,dt,true,{running:true,heading,driving:false});
        return pose[Joint.RFoot].at;
      }
      let prev=step(-15);
      for(let i=0;i<Math.round(.25/dt);i++){
        const next=step(14);
        assert.ok(next.distanceTo(prev)*b.unit<dt*(i?13:2),'no one-frame tread relocation');
        prev=next;
      }
      assert.ok(Math.abs(prev.z*sign-14)<.01,'finish the step');
    }
  }
});

test('a gaining stride tucks the airborne shoe without moving a wide plant',async()=>{
  const {createStrideTransfer,Vector3,Quaternion,Joint,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const heading=sign>0?0:Math.PI,dt=1/60;
    function pose(z,y){
      const p=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading)}));
      for(const j of [Joint.LThigh,Joint.RThigh]){
        p[j].at.set(0,44,0);
        p[j+1].at.set(0,29,17*sign);
        p[j+2].at.set(0,y,z*sign);
      }
      return p;
    }
    for(let i=0;i<4;i++){
      const p=pose(25,ankleY);
      transfer(p,origin,dt,true,{running:true,heading,driving:true});
      assert.equal(p[Joint.RFoot].at.z,25*sign,'a set shoe is not a forward kick');
    }
    for(let i=0;i<4;i++){
      const p=pose(25,12);
      transfer(p,origin,dt,true,{running:true,heading,driving:true});
      if(i===3)assert.ok((p[Joint.RShin].at.z-p[Joint.RFoot].at.z)*sign>0);
    }
    const interruption=pose(25,ankleY);
    transfer(interruption,origin,dt,false,{running:false,heading,driving:false});
    const jab=pose(25,12);
    transfer(jab,origin,dt,true,{running:true,heading,driving:false});
    assert.equal(jab[Joint.RFoot].at.z,25*sign,'discard the tuck on interruption');
  }
});

test('hold the corrected jog strike and lift the shoe when a cut changes its mark',async()=>{
  const {createStrideTransfer,Vector3,Quaternion,Joint,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const heading=sign>0?0:Math.PI;
    function step(z,lift,drive){
      const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading)}));
      for(const j of [Joint.LThigh,Joint.RThigh]){
        pose[j].at.set(0,42,0);
        pose[j+1].at.set(0,28,14*sign);
        pose[j+2].at.set(0,ankleY+lift,z*sign-origin.z);
      }
      transfer(pose,origin,dt,true,{running:true,heading,driving:drive});
      return pose[Joint.RFoot].at.clone().add(origin);
    }
    for(let i=0;i*dt<.1;i++)step(22,5,true);
    for(let i=1;i*dt<.05;i++)step(22,5*(1-i*dt/.05),true);
    const strike=step(22,0,true);
    assert.ok(strike.z*sign<20);
    for(let i=0;i*dt<.13;i++){
      origin.z+=sign*dt*2.6/b.unit;
      assert.ok(step(22,0,false).distanceTo(strike)*b.unit<.005,'keep the planted shoe while the knee unloads');
    }
    // A new action puts the target on the other side of the body.
    // Check the intervening flight and the subsequent stable landing.
    let high=0,last;
    for(let i=0;i*dt<.28;i++){
      last=step(-7,0,false);
      high=Math.max(high,(last.y-ankleY)*b.unit);
    }
    assert.ok(high>.07&&high<.12,'clear the floor through the transfer');
    assert.ok(Math.abs(last.z*sign+7)<.02);
    assert.ok(Math.abs(last.y-ankleY)<.02);
  }
});

test('rise after loading the running shoe at each cadence, independent of the bounce',async()=>{
  const {soleHeight,createNaturalGait,Vector3,Quaternion,Joint,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60])for(const carry of [true,false]){
    const b=gameAthlete(id),origin=new Vector3(),gait=createNaturalGait(b);
    const speed=id==='mina'?6.85:5.55,interval=id==='mina'?.221:.294;
    const heights=[],contacts=[];
    let previous,air=0,longest=0;
    for(let tick=0;tick*dt<10*interval;tick++){
      const clock=tick*dt/(2*interval);
      const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion()}));
      pose[Joint.Hip].at.y=48;
      for(const j of [Joint.LThigh,Joint.RThigh]){
        pose[j].at.set(0,48,0);
        pose[j+1].at.set(0,27,13);
        pose[j+2].at.set(0,ankleY,0);
      }
      origin.z+=dt*speed/b.unit;
      const step=carry?{cycle:clock,duty:.23,weight:1}:undefined;
      gait.sample(pose,origin,clock*2*Math.PI,.23,speed,0,dt,false,true,false,step,
        [{pitch:0,rise:0},{pitch:0,rise:0}],carry,true,false);
      const drop=gait.compress(pose,.6,carry,1,dt);
      gait.finishSwing(pose,dt,false,1);
      gait.driveStep(pose,origin,1,false,dt);
      if(tick*dt<4*interval)continue;
      heights.push(pose[Joint.Hip].at.y);
      assert.ok(previous===undefined||Math.abs(drop-previous)*b.unit<.07,'no sudden vertical displacement');
      previous=drop;
      const both=[Joint.LFoot,Joint.RFoot].every(j=>{
        const foot=pose[j],toe=new Vector3(0,0,1).applyQuaternion(foot.rotation);
        return (foot.at.y-soleHeight(-Math.asin(toe.y)))*b.unit>.0135;
      });
      if(air&&!both)contacts.push(heights.length-1);
      air=both?air+dt:0;longest=Math.max(air,longest);
    }
    assert.ok(contacts.length>=5,'every step has a landing');
    for(let i=1;i<contacts.length;i++){
      const a=contacts[i-1],span=contacts[i]-a;
      const load=Math.floor(span*.2),rise=Math.floor(span*.7);
      assert.ok((heights[a+rise]-heights[a+load])*b.unit>.02,'the waist crests after toe-off');
    }
    assert.ok(longest>0&&longest<interval*.7,'load and release every step');
  }
});

test('only a defender in the driving lane checks a runner at the end of the push',async()=>{
  const {drivePressure}=await rig;
  assert.equal(drivePressure(.8,0),1);
  let previous=1;
  for(let i=0;i<=20;i++){
    const distance=.8+i*.05;
    const weight=drivePressure(distance,0);
    assert.ok(weight<=previous&&previous-weight<.1);
    assert.equal(weight,drivePressure(distance,.16));
    assert.equal(drivePressure(distance,-.39),drivePressure(distance,.39));
    previous=weight;
  }
  assert.equal(previous,0);
  for(const flank of [-.75,.75])assert.equal(drivePressure(.68,flank),0);
  assert.equal(drivePressure(-.8,0),0);
});

test('finish a descending step when contact stops the runner',async()=>{
  const {createStrideTransfer,Vector3,Quaternion,Joint,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    function step(height,z,speed,live=true){
      const pose=Array.from({length:19},()=>({at:new Vector3(),rotation:new Quaternion()}));
      for(const j of [Joint.LThigh,Joint.RThigh]){
        pose[j].at.set(0,42,0);
        pose[j+1].at.set(0,23,13);
        pose[j+2].at.set(0,ankleY+(j===Joint.LThigh?height:.20)/b.unit,z/b.unit);
      }
      transfer(pose,origin,dt,live,{running:speed>1,heading:0,driving:false,speed});
      return pose[Joint.LFoot].at;
    }
    step(.082+dt*2,.03,4);
    step(.082,.03,4);
    let at;
    for(let i=0;i*dt<.14;i++){
      at=step(.18,.28,0);
      assert.ok(Math.abs(at.z*b.unit-.03)<.002,'keep the incoming post');
      if((i+1)*dt>.045)assert.ok(Math.abs(at.y-ankleY)<.01,'plant before the other heel arrives');
    }
    const reset=step(.15,.2,0,false);
    assert.ok(Math.abs(reset.z*b.unit-.2)<.001,'interrupt on a new clock');
  }
});

test('a roller keeps the planted shoe through receipt until the other leg lands',async()=>{
  const {createSetPick,rest,Joint,Vector3,A,P,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,pick=createSetPick();
    const p={index:0,team:0,actionId:A.ScreenSet,actionPartner:-1,actionAge:.3,
      x:0,y:0,z:0,vx:0,vy:0,faceX:0,faceY:1};
    const s={team:0,owner:1,phase:P.Carry,players:[p],live:0};
    const actor={b},j=side>0?Joint.LFoot:Joint.RFoot;
    function step(action,mark,lift,owned=false){
      const pose=rest(b);
      p.actionId=action;
      s.live+=dt;s.owner=owned?0:1;
      const other=side<0?Joint.LFoot:Joint.RFoot;
      pose[Joint.Hip].at.y=41;
      pose[j-2].at.set(side*5,41,0);
      pose[j-1].at.set(side*5,23,14);
      pose[j].at.set(side*10,soleHeight(0),mark/u);
      pose[other].at.set(-side*10,soleHeight(0)+lift/u,0);
      actor.frame={pose,origin:new Vector3(),contact:owned,guided:false};
      pick.apply(s,[actor]);
      return actor.frame.pose[j].at.z*u;
    }
    step(A.ScreenSet,0,0);
    const plant=step(A.ScreenRoll,0,.1);
    const target=plant+.17;
    for(let i=0;i*dt<.124;i++){
      const mark=step(A.CatchBall,target,.10,i*dt>.04);
      assert.ok(Math.abs(mark-plant)<.005,'catch and ownership share the last screen mark');
    }
    let finish;
    for(let i=0;i*dt<.15;i++)finish=step(A.CatchBall,target,0,true);
    assert.ok(Math.abs(finish-target)<.002,'transfer and open for the new drive');
  }
});

test('screen chase clears the braced setter without relocating either running shoe',async()=>{
  const {createSetPick,rest,Joint,Vector3,A,P,gameAthlete}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),pick=createSetPick();
    const actors=[{b},{b}];
    const players=[A.ScreenUnder,A.ScreenSet].map((actionId,index)=>({
      index,team:index,actionId,actionPartner:1-index,actionAge:1,
      x:0,y:0,z:0,vx:0,vy:0,faceX:0,faceY:index?-sign:sign
    }));
    const s={team:1,owner:2,phase:P.Carry,players,live:0};
    const world=(i,j)=>actors[i].frame.pose[j].at.clone().add(actors[i].frame.origin).multiplyScalar(b.unit);
    function step(gap){
      players[1].y=sign*gap;
      s.live+=dt;
      for(const p of players){
        const pose=rest(b);
        if(p.index===0)pose[Joint.Head].at.set(0,78,sign*.43/b.unit);
        actors[p.index].frame={pose,origin:new Vector3(0,0,p.y/b.unit)};
      }
      const feet=[Joint.RFoot,Joint.LFoot].map(j=>world(0,j));
      pick.apply(s,actors);
      assert.deepEqual([Joint.RFoot,Joint.LFoot].map(j=>world(0,j)),feet);
      return world(0,Joint.Head);
    }
    const free=step(1.6);
    for(let t=0;t<.55;t+=dt)step(Math.max(.62,1.6-3*t));
    assert.ok(world(0,Joint.Head).distanceTo(world(1,Joint.Head))>.29,'make room for both heads');
    for(let t=0;t<.55;t+=dt)step(.62+3*t);
    assert.ok(free.distanceTo(world(0,Joint.Head))<.003,'resume the run once clear');
    pick.reset();
    assert.deepEqual(step(1.6),free);
  }
});

test('a lateral stop waits for the outside shoe instead of reaching across the planted leg',async()=>{
  const {createBrakeStep,rest,Joint,gameAthlete,Vector3,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),brake=createBrakeStep(b),origin=new Vector3();
    const outside=sign>0?Joint.LFoot:Joint.RFoot,inside=sign>0?Joint.RFoot:Joint.LFoot;
    const heading=sign*Math.PI/2;
    brake.load(4,heading,dt,true);
    let extension=0;
    for(let i=0;i*dt<=.21;i++){
      const pose=rest(b);
      brake.load(Math.max(0,3.3-15*i*dt),heading,dt,true);
      for(const j of [inside,outside]){
        const side=j===outside?sign:-sign;
        pose[j-2].at.set(side*5,39,0);
        pose[j].at.set(side*9,ankleY+(j===inside||i*dt>=.025?4:0),0);
      }
      const held=pose[inside].at.clone();
      brake.plant(pose,origin,0);
      assert.deepEqual(pose[inside].at,held,'keep the inside leg on its own side');
      extension=Math.max(extension,pose[outside].at.x*sign);
    }
    assert.ok(extension>21,'the outside leg still reaches into the stop');
  }
});

test('take the first dribble on the wide catch support while the back leg recovers',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const front=sign>0?Joint.LFoot:Joint.RFoot,back=sign>0?Joint.RFoot:Joint.LFoot;
    const heading=sign>0?0:Math.PI;
    function step(receiving){
      const p=rest(b);
      for(const j of [front,back]){
        const side=j===Joint.LFoot?1:-1;
        p[j-2].at.set(5*side,38,0);
        p[j-1].at.set(10*side,22,13*sign);
        p[j].at.set((receiving?.17:.32)*side/b.unit,ankleY+(receiving?4:0),side*.18/b.unit);
      }
      transfer(p,origin,dt,true,{running:true,heading,driving:false,speed:1.2,receiving});
      return p;
    }
    const mark=step()[front].at.clone();
    let lift=0;
    for(let i=0;i*dt<.11;i++){
      origin.z+=dt*1.2*sign/b.unit;
      const p=step(i?'follow':'plant');
      assert.ok(p[front].at.clone().add(origin).distanceTo(mark)*b.unit<.002);
      lift=Math.max(lift,(p[back].at.y-ankleY)*b.unit);
    }
    assert.ok(lift>.044,'the trailing shoe clears the court');
    const next=step();
    assert.ok(next[front].at.clone().add(origin).distanceTo(mark)>0,'release on interruption');
  }
});

test('a spin can roll onto the toes without lifting the supporting tread or stretching the shin',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,ankleY,kneeY,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60])for(const sign of [-1,1]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const pivot=sign>0?Joint.RFoot:Joint.LFoot,free=sign>0?Joint.LFoot:Joint.RFoot;
    for(let i=0;i*dt<=.4;i++){
      const p=rest(b),load=Math.sin(Math.PI*i*dt/.4);
      p[pivot-2].at.set(-sign*6,42,0);
      p[pivot-1].at.set(-sign*8,23,8);
      p[pivot].at.set(-sign*12,ankleY+3.2*load,-20);
      p[free].at.set(sign*12,ankleY+6,12);
      transfer(p,origin,dt,true,{running:true,heading:0,driving:false,speed:1.9,pivoting:true});
      const toe=new Vector3(0,0,1).applyQuaternion(p[pivot].rotation);
      const pitch=-Math.asin(toe.y);
      const rise=(p[pivot].at.y-soleHeight(pitch))*b.unit;
      assert.ok(rise>=-1e-6&&rise<.008,'contact follows the curved outsole');
      if(load>.2){
        assert.ok(pitch>0);
        assert.ok(Math.abs(p[pivot].at.distanceTo(p[pivot-1].at)-(kneeY-ankleY))<1e-5);
      }
    }
  }
});

test('a descending foot finishes its landing when the new action sends it back up',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const step=h=>{
      const p=rest(b);
      p[Joint.RThigh].at.set(-5,43,0);
      p[Joint.RShin].at.set(-5,26,16);
      p[Joint.RFoot].at.set(-5,ankleY+h/b.unit,2);
      p[Joint.LFoot].at.set(5,ankleY+.24/b.unit,-6);
      transfer(p,origin,dt,true,{running:true,heading:0,driving:true,speed:3.3});
      return (p[Joint.RFoot].at.y-ankleY)*b.unit;
    };
    step(.029+dt*1.3);
    step(.029);
    let lowest=Infinity;
    for(let i=0;i*dt<.067;i++)lowest=Math.min(lowest,step(.08));
    assert.ok(lowest<.002,'take weight before leaving the ground again');
    for(let i=0;i*dt<.17;i++)step(.08);
    assert.ok(step(.08)>.07,'release back into the stride');
  }
});

test('the rear toe leaves its mark once the rolled heel starts a new swing',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    const origin=new Vector3(),across=new Vector3(1,0,0);
    function step(angle,forward){
      const p=rest(b),shoe=p[j];
      p[j-2].at.set(5*side,42,0);
      p[j-1].at.set(5*side,25,7);
      p[other].at.y=soleHeight(0)+.23/b.unit;
      shoe.at.set(5*side,soleHeight(angle),(-.37+forward)/b.unit);
      shoe.rotation.setFromAxisAngle(across,angle);
      transfer(p,origin,1/60,true,{running:true,stepping:true,driving:true,speed:3.5,heading:0});
      return (shoe.at.y-soleHeight(angle))*b.unit;
    }
    step(.32,0);
    assert.ok(step(.61,.01)<.01);
    step(.49,.13);
    assert.ok(step(.43,.20)>.03,'recover without waiting for a second strike');
  }
});

test('the dribble clears the fitted knee without moving the floor beat or changing a split',async()=>{
  const {createDriveLane,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),u=b.unit,origin=new Vector3(-21,0,56);
    const lane=createDriveLane(b,()=>{}),p=rest(b);
    const actor={actionId:side>0?A.Crossover_L:A.Crossover_R,actionPhase:.83,faceX:0,faceY:1};
    const knee=p[side>0?Joint.LShin:Joint.RShin].at;
    knee.set(side*.32/u,.71/u,.38/u);
    const through=knee.clone().add(origin);
    const sample=(pose,active=true)=>{
      const ball=through.clone();
      lane({...actor,pose},p,ball,origin,side,1/60,active,false);
      assert.equal(ball.y,through.y);
      return ball;
    };
    assert.ok((sample('OB_Quick_L').z-through.z)*u>.21);
    assert.deepEqual(sample('OB_Between_R'),through);
    assert.deepEqual(sample('OB_Behind_L'),through);
    assert.deepEqual(sample('OB_Quick_L',false),through);
    const spin={...actor,actionId:A.Spin_CW,actionPhase:.96};
    const exit=through.clone();
    lane(spin,p,exit,origin,side,1/60,true,true);
    assert.ok((exit.x-through.x)*side*u>.21);
    assert.equal(exit.y,through.y);
    const bounce=through.clone().setY(.15/u);
    lane({...actor,actionId:A.Dribble},p,bounce,origin,side,1/60,true,false);
    assert.equal(bounce.y,.15/u);
    assert.ok((bounce.x-through.x)*side*u>.21);
    assert.deepEqual(sample('OB_Between_L'),through,'cancel the old lane on a new move');
  }
});

test('changing stride midair cannot fold the shoe in one frame',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  const x=new Vector3(1,0,0),forward=new Vector3(0,0,1);
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    function poseAt(pitch){
      const p=rest(b);
      p[j-2].at.set(5*side,45,0);
      p[j-1].at.set(5*side,26,14);
      const shoe=p[j];
      shoe.at.set(5*side,soleHeight(pitch)+.21/b.unit,-8);
      shoe.rotation.setFromAxisAngle(x,pitch);
      transfer(p,origin,dt,true,{running:true,stepping:true,driving:true,speed:4.5,heading:0});
      return -Math.asin(forward.clone().applyQuaternion(shoe.rotation).y);
    }
    const start=poseAt(.19);
    let now=poseAt(1.04);
    assert.ok(now>start&&now-start<=16*dt+1e-6,'fold into the swing');
    for(let t=0;t<.10;t+=dt)now=poseAt(1.04);
    assert.ok(Math.abs(now-1.04)<1e-5,'finish the fold');
    const release=poseAt(.13);
    assert.ok(release<now&&now-release<=16*dt+1e-6,'unfold into the strike');
  }
});

test('a loaded drive rises into the gather without an upright first key',async()=>{
  const {createNaturalGait,rest,Joint,gameAthlete}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),gait=createNaturalGait(b);
    function rise(height,entry,grounded){
      const p=rest(b);
      p[Joint.Hip].at.y=height/b.unit;
      for(const side of [Joint.RThigh,Joint.LThigh])p[side].at.y=height/b.unit;
      gait.compress(p,0,true,0,dt,entry,grounded);
      return p[Joint.Hip].at.y*b.unit;
    }
    for(const target of [1,1.16]){
      let y=rise(.88,false,true);
      for(let n=0;n*dt<.22;n++){
        const next=rise(target,n===0,true);
        assert.ok(next>=y-1e-6&&next-y<=1.44*dt+1e-6,'the gather inherits the belt height');
        y=next;
      }
      assert.ok(Math.abs(y-target)<1e-5);
    }
    rise(.84,false,true);
    assert.ok(Math.abs(rise(1.05,true,false)-1.05)<1e-5,'never suppress a real takeoff');
  }
});

test('carry the scoop over a rising knee and blend out before the release',async()=>{
  const {createDriveLane,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,origin=new Vector3(4,0,-19),p=rest(b);
    const knee=p[side>0?Joint.LShin:Joint.RShin].at;
    knee.set(side*.21/u,.78/u,.34/u);
    const take=knee.clone().add(origin);
    take.y+=.084/u;
    const lane=createDriveLane(b,()=>{});
    let height=0,peak=0;
    for(let age=0;age<=.2;age+=dt){
      const ball=take.clone();
      lane({actionId:A.ScoopLayup,actionPhase:age,actionAge:age,faceX:0,faceY:1},p,ball,origin,side,dt,true,false);
      const lift=(ball.y-take.y)*u;
      assert.ok(lift>=0&&Math.abs(lift-height)<=4.35*dt+.0001);
      assert.equal(ball.x,take.x);
      assert.equal(ball.z,take.z);
      height=lift;
      peak=Math.max(peak,lift);
      if(age>=.13)assert.equal(lift,0,'back on the authored finish');
    }
    assert.ok(peak>.12,'bring the scoop over the knee');
  }
});

test('take weight before moving a landing mark on a screen recovery',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    function step(low,mark){
      const p=rest(b),shoe=p[j];
      p[j-2].at.set(5*side,42,0);
      p[j-1].at.set(5*side,25,14);
      p[other].at.y=soleHeight(0)+.26/u;
      shoe.at.set(5*side,soleHeight(0)+low/u,mark/u);
      transfer(p,origin,dt,true,{running:true,stepping:true,driving:true,speed:3.9,heading:0});
      return {z:shoe.at.z*u,height:(shoe.at.y-soleHeight(0))*u};
    }
    step(.019+dt*1.5,.16-.9*dt);
    const before=step(.019,.16);
    const landed=step(0,-.12);
    assert.ok(landed.height<.004,'the approaching shoe lands');
    assert.ok(Math.abs(landed.z-before.z)<.022,'the mark stays put on contact');
    for(let i=0;i*dt<.19;i++)step(.13,-.1);
    assert.ok(step(.13,-.1).height>.11,'support can release into the next stride');
  }
});

test('a preparation hop keeps its height while the outside shoe comes in',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    function step(mark,height,lift=0){
      const p=rest(b),shoe=p[j];
      p[j-2].at.set(5*side,42,0);
      p[j-1].at.set(5*side,25,14);
      shoe.at.set(side*mark/u,soleHeight(0)+lift/u,3);
      origin.y=height/u;
      transfer(p,origin,dt,height===0,{running:false,heading:0,driving:false,hopping:height>0});
      assert.ok(Math.abs((shoe.at.y-soleHeight(0))*u-lift)<.001);
      return shoe.at.x*side*u;
    }
    let x=step(.4,0);
    for(let i=0;i*dt<.13;i++){
      const y=step(.18,.04*Math.sin(Math.PI*(i*dt+.01)/.16));
      assert.ok(y<=x+.0001&&x-y<=2.55*dt+.0001,'move during the hop');
      x=y;
    }
    assert.ok(Math.abs(x-.18)<.001);
    assert.ok(Math.abs(step(.18,0)-x)<.001,'quiet landing');
    step(.40,0,.08);
    const swing=step(.15,.012,.08);
    assert.ok(.40-swing>dt*5,'finish the open swing while the other foot carries the hop');
    step(.40,0);
    const lifting=step(.15,.012,.08);
    assert.ok(.40-lifting<=dt*2.55+.0001,'a shoe just leaving the floor still starts from its mark');
  }
});

test('the planted toe rolls instead of snapping into a new crossover pitch',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    const x=new Vector3(1,0,0);
    function step(pitch){
      const p=rest(b),shoe=p[j];
      p[j-2].at.set(5*side,42,0);
      p[j-1].at.set(5*side,25,14);
      shoe.at.set(5*side,soleHeight(pitch),3);
      shoe.rotation.setFromAxisAngle(x,pitch);
      transfer(p,origin,dt,true,{running:true,heading:0,driving:false,speed:.34});
      const angle=-Math.asin(new Vector3(0,0,1).applyQuaternion(shoe.rotation).y);
      assert.ok((shoe.at.y-soleHeight(angle))*b.unit>=-.001);
      return angle;
    }
    const a=step(.14),roll=step(.77);
    assert.ok(roll>a&&roll-a<=16*dt+.0001);
  }
});

test('the inside shoe supports the first push across before the gather',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    function step(height,advance,support){
      const p=rest(b),shoe=p[j];
      p[j-2].at.set(5*side,42,0);
      p[j-1].at.set(5*side,25,14);
      shoe.at.set(.28*side/u,soleHeight(0)+height/u,advance/u);
      p[side>0?Joint.RFoot:Joint.LFoot].at.y=soleHeight(0)+.21/u;
      transfer(p,origin,dt,true,{running:true,heading:0,driving:false,speed:3.6,crossSupport:support});
      return shoe.at;
    }
    const plant=step(0,0,side);
    const drift=step(.045,.052,side).distanceTo(plant)*u;
    assert.ok(drift<.002,'hold through the drag step');
    let released;
    for(let i=0;i*dt<.05;i++)released=step(.13,.14,-side);
    assert.ok((released.y-soleHeight(0))*u>.06,'release for the gather');
  }
});

test('a single check on the way through does not trigger a second front plant',async()=>{
  const {createBrakeStep,gameAthlete}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60])for(const heading of [0,Math.PI]){
    const b=gameAthlete(id);
    function check(lane,speed){
      const brake=createBrakeStep(b);
      brake.load(4,heading,dt,true);
      brake.load(3.4,heading,dt,true);
      return brake.load(speed,lane,dt,true);
    }
    assert.equal(check(heading,3.4+dt*5),0,'still driving');
    assert.ok(check(heading,3.1)>0,'slowing down');
    assert.ok(check(heading+Math.PI,3.4+dt*5)>0,'turning back');
  }
});

test('the rear foot supports a collision while the other knee is still high',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    function step(speed,mark){
      const p=rest(b);
      p[j-2].at.set(side*5,42,0);
      p[j-1].at.set(side*5,24,13);
      p[j].at.set(side*5,soleHeight(0)+.008/b.unit,mark/b.unit);
      p[side>0?Joint.RFoot:Joint.LFoot].at.y=soleHeight(0)+.28/b.unit;
      transfer(p,origin,dt,true,{running:speed>1,heading:0,driving:false,speed});
      return p[j].at;
    }
    const plant=step(5,-.17);
    for(let i=0;i*dt<.085;i++){
      const foot=step(.12,.26);
      assert.ok(Math.abs(foot.z-plant.z)*b.unit<.002);
      assert.ok(Math.abs(foot.y-soleHeight(0))*b.unit<.006);
    }
  }
});

test('a running finish continues the airborne stride instead of replaying its push-off',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const front=side>0?Joint.LFoot:Joint.RFoot,rear=side<0?Joint.LFoot:Joint.RFoot;
    function step(time){
      const p=rest(b);
      for(const j of [front,rear]){
        const x=(j===front?side:-side)*5;
        p[j-2].at.set(x,43,0);
        p[j-1].at.set(x,24,13);
        const high=j===front?.17-time*1.7:.13+time;
        const target=j===front?.26:0;
        p[j].at.set(x,soleHeight(0)+(time<=0?high:target)/u,(j===front?.11:-.2)/u);
      }
      transfer(p,origin,dt,true,{running:time<=0,runningFinish:time===dt,heading:0,driving:false,speed:6});
      return [front,rear].map(j=>(p[j].at.y-soleHeight(0))*u);
    }
    step(-dt);
    const [from]=step(0);
    for(let i=1;i*dt<.11;i++){
      const [landing,heel]=step(i*dt);
      assert.ok(landing<from,'no second knee lift');
      assert.ok(heel>.08,'no second push from the rear foot');
    }
  }
});

test('the committed closeout step lands before the jog can lift that knee again',async()=>{
  const {createNaturalGait,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),gait=createNaturalGait(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot;
    const feet=[{pitch:0,rise:0},{pitch:0,rise:0}];
    let low=.5,landed=false;
    for(let i=0;i*dt<.315;i++){
      const p=rest(b),age=i*dt,press=age<.14;
      const phase=(.44+(side>0?0:.5)+1.8*age)*Math.PI*2;
      for(const foot of [Joint.LFoot,Joint.RFoot]){
        p[foot-2].at.set(foot===j?5:-5,45,0);
        p[foot-1].at.set(foot===j?5:-5,27,14);
        p[foot].at.set(foot===j?5:-5,soleHeight(0),0);
      }
      origin.z+=dt*3.25/b.unit;
      gait.sample(p,origin,phase,.22,3.25,0,dt,false,true,press,undefined,feet,false,false,false,0,press);
      // At the switch the jog key still has the heel folded.
      if(!press)p[j].at.set(5,soleHeight(0)+.24/b.unit,-9);
      gait.driveStep(p,origin,press?.62:0,true,dt,false,press);
      if(press)continue;
      const toe=new Vector3(0,0,1).applyQuaternion(p[j].rotation);
      const y=(p[j].at.y-soleHeight(-Math.asin(toe.y)))*b.unit;
      if(!landed)assert.ok(y<=low+.018,'complete the original downswing');
      low=y;
      if(y<.025)landed=true;
    }
    assert.ok(landed,'take weight on the arriving leg');
  }
});

test('keep the loaded hip under the first push, then allow the stride to rise',async()=>{
  const {createNaturalGait,rest,Joint,gameAthlete}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),gait=createNaturalGait(b);
    function step(y,speed,grounded=true){
      const pose=rest(b);
      pose[Joint.Hip].at.y=y/b.unit;
      const head=pose[Joint.Head].at.y;
      const drop=gait.compress(pose,0,false,0,dt,false,grounded,speed);
      assert.ok(Math.abs(pose[Joint.Head].at.y-head+drop)<1e-6);
      return pose[Joint.Hip].at.y*b.unit;
    }
    let y=step(.82,0);
    for(let n=0;n*dt<.12;n++){
      const lift=step(1,.23);
      assert.ok(lift>=y&&lift-y<=.23*dt+1e-6,'no upright key between the turn and the push');
      y=lift;
    }
    for(let n=0;n*dt<.22;n++)y=step(1,0);
    assert.ok(Math.abs(y-1)<1e-6);
    assert.ok(Math.abs(step(1.17,.23,false)-1.17)<1e-6,'the jump owns the height');
  }
});

test('open sideways on a running catch without reversing the lifted shoe',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const foot=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    function step(x,z,opening){
      const pose=rest(b);
      pose[foot-2].at.set(5*side,42,0);
      pose[foot-1].at.set(5*side,25,14);
      pose[foot].at.set(x*side/u,soleHeight(0)+.10/u,z/u);
      pose[other].at.set(-10*side,soleHeight(0),0);
      transfer(pose,origin,dt,true,{running:true,stepping:true,opening,speed:3.7,heading:0});
      return pose[foot].at.clone().multiplyScalar(u);
    }
    const prior=step(.16,.13,false);
    let after;
    for(let n=0;n*dt<.10;n++){
      after=step(.26,-.20,true);
      assert.ok(after.z>=prior.z-.002);
    }
    assert.ok(side*after.x>.23,'the receiving split can still widen');
    for(let n=0;n*dt<.20;n++)after=step(.22,-.12,false);
    assert.ok(after.z<-.10,'the turn releases the leg');
  }
});

test('a direct screen pass loads the other leg before moving the mark',async()=>{
  const {createSetPick,rest,Joint,Vector3,A,P,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,pick=createSetPick(),actor={b};
    const p={index:0,team:0,actionId:A.ScreenSet,actionPartner:-1,actionAge:.3,
      x:0,y:0,z:0,vx:0,vy:0,faceX:0,faceY:1};
    const s={team:0,owner:1,phase:P.Carry,players:[p],live:0};
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side<0?Joint.LFoot:Joint.RFoot;
    function step(action,mark,lift,free){
      const pose=rest(b);
      p.actionId=action;
      s.live+=dt;
      pose[Joint.Hip].at.y=41;
      pose[j-2].at.set(side*5,41,0);
      pose[j-1].at.set(side*5,23,14);
      pose[j].at.set(side*10,soleHeight(0)+lift/u,mark/u);
      pose[other].at.set(-side*10,soleHeight(0)+free/u,0);
      actor.frame={pose,origin:new Vector3(),contact:s.owner===0,guided:false};
      pick.apply(s,[actor],new Vector3(1,1,1));
      return actor.frame.pose[j].at.clone().multiplyScalar(u);
    }
    let post;
    for(let i=0;i*dt<.36;i++)post=step(A.ScreenSet,0,0,0);
    const target=post.z+.32;
    for(let i=0;i*dt<.125;i++){
      s.owner=i*dt>.056?0:1;
      const foot=step(A.CatchBall,target,0,i?.08:0);
      assert.ok(Math.abs(foot.z-post.z)<.004,'neither the pass nor ownership teleports the planted foot');
    }
    let finish;
    for(let i=0;i*dt<.15;i++){
      finish=step(A.CatchBall,target,.046,i?.038:0);
      const {at,rotation}=actor.frame.pose[other];
      const pitch=-Math.asin(new Vector3(0,0,1).applyQuaternion(rotation).y);
      if(i*dt<.036)assert.ok((at.y-soleHeight(pitch))*u<.006,'turn over the receiving shoe');
    }
    assert.ok(Math.abs(finish.z-target)<.003,'once the heel rises the foot can step through');
  }
});

test('a shot between the push and the floor finishes the last free dribble',async()=>{
  const {createPullStep,rest,Vector3,Joint,A,gameAthlete}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,origin=new Vector3(),radius=.125;
    const pull=createPullStep(b,()=>{}),p={actionId:A.Dribble,shotCue:1,actionSpan:.48};
    function step(y,touch=false){
      const pose=rest(b),ball=new Vector3(.39/u,y/u,.23/u);
      if(touch)pose[Joint.RPalm].at.copy(ball);
      pull.finish(p,pose,origin,ball,dt,true,radius);
      return ball.y*u;
    }
    step(.51+dt*5.4);
    step(.51);
    p.actionId=A.ShotGather;
    const path=[];
    for(let n=0;n*dt<.36;n++)path.push(step(1.3));
    assert.ok(path[0]<.51);
    const floor=Math.min(...path);
    assert.ok(Math.abs(floor-radius)<1e-6);
    assert.equal(path.filter(y=>Math.abs(y-radius)<1e-6).length,1);
    assert.ok(Math.abs(path.at(-1)-1.3)<1e-6);
    p.actionId=A.Dribble;
    step(.51+dt*5.4,true);
    step(.51,true);
    p.actionId=A.ShotGather;
    assert.ok(Math.abs(step(1.3)-1.3)<1e-6,'do not add a bounce to a secured pickup');
  }
});

test('finish a descending sprint step before slowing for the pass',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,trail=side>0?Joint.RFoot:Joint.LFoot;
    function step(height,speed){
      const p=rest(b),x=side*5;
      for(const j of [lead,trail]){
        p[j-2].at.set(j===lead?x:-x,42,0);
        p[j-1].at.set(j===lead?x:-x,24,11);
        p[j].at.set(j===lead?2*x:-2*x,soleHeight(0)+(j===lead?height:.19)/u,0);
      }
      transfer(p,origin,dt,true,{running:true,driving:true,speed,heading:0});
      return (p[lead].at.y-soleHeight(0))*u;
    }
    step(.11+dt*2,6.4);
    const last=step(.11,6.3);
    let low=last;
    for(let t=0;t<.06;t+=dt){
      low=step(.28,6-.2*t);
      assert.ok(low<last,'the new stride cannot lift the heel again');
    }
    assert.ok(low<.004,'the tread takes the load');
  }
});

test('gather a floater across the body without switching the returning lane in one frame',async()=>{
  const {createDriveLane,rest,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),lane=createDriveLane(b,()=>{}),origin=new Vector3(),u=b.unit;
    function step(age,x){
      const ball=new Vector3(side*x/u,1.02/u,.44/u);
      lane({actionId:A.Floater,actionPhase:age,actionAge:age,faceX:0,faceY:1},rest(b),ball,origin,side,dt,true,false);
      return ball.x*u*side;
    }
    const before=step(0,.4);
    const receiving=step(dt,-.08);
    assert.ok(before-receiving<.17&&receiving>0,'the ball continues around the same knee');
    let last=receiving;
    for(let t=dt*2;t<.14;t+=dt){
      const next=step(t,-.08);
      assert.ok(next<=last+1e-5&&last-next<dt*10,'ease across to the new grip');
      last=next;
    }
    assert.ok(Math.abs(last+.08)<1e-6,'the release owns the ball path');
  }
});

test('a change of pace on the loaded leg rolls over the toe without planting twice',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,trail=side>0?Joint.RFoot:Joint.LFoot;
    const axis=new Vector3();
    function step(time,lift=0){
      const p=rest(b),x=side*5;
      origin.z=(time*3.25-.06)/u;
      p[lead-2].at.set(x,42,0);
      p[lead-1].at.set(x,22,16);
      p[trail].at.y=soleHeight(0)+Math.max(.06,.36-time)/u;
      p[lead].at.set(x,soleHeight(0)+lift/u,Math.min(.32,time*4.9)/u-origin.z);
      transfer(p,origin,dt,true,{running:true,driving:true,heading:0,speed:Math.max(3.2,4.35-time*8)});
      const pitch=-Math.asin(axis.set(0,0,1).applyQuaternion(p[lead].rotation).y);
      return {at:(origin.z+p[lead].at.z)*u,lift:(p[lead].at.y-soleHeight(pitch))*u,pitch};
    }
    step(0);
    let last;
    for(let i=1;i*dt<=.2;i++){
      last=step(i*dt);
      assert.ok(last.lift<.009&&Math.abs(last.at)<.12,'weight on the same forefoot');
    }
    assert.ok(last.pitch>.15,'the heel comes off as the hip passes');
    for(let t=.2+dt;t<.4;t+=dt)last=step(t,.135);
    assert.ok(last.lift>.1,'release to complete the next swing');
  }
});

test('the first live dribble leaves the catch hand before the action changes',async()=>{
  const {createCatchRelease,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,origin=new Vector3();
    const touches=[];
    const send=createCatchRelease(b,(_pose,hand,to)=>touches.push([hand,to.y*u]));
    const p={x:0,y:0,faceX:0,faceY:1,actionAge:.32,actionSide:-side,catchIntent:3};
    function step(actionId,h,y=1,swing=true){
      const ball=new Vector3(side*.15/u,y/u,.48/u);
      const s={ballX:side*.29,ballY:.6,ballZ:h};
      const pose=rest(b);
      const arm=side>0?Joint.LArm+2:Joint.RArm+2;
      pose[arm].at.y=.95/u;
      send(s,{...p,actionId,shotCue:1},pose,ball,origin,dt,true,swing,.135);
      return ball.y*u;
    }
    assert.ok(Math.abs(step(A.CatchBall,1)-1)<1e-6);
    assert.ok(Math.abs(step(A.CatchBall,.4)-.4)<1e-6,'push down before Dribble');
    assert.equal(touches.at(-1)[0],side);
    const wrist=touches.at(-1)[1];
    assert.ok(Math.abs(step(A.Dribble,.23,.82)-.23)<1e-6);
    assert.ok(touches.at(-1)[1]-wrist<.065,'finish the downstroke across the action boundary');
    assert.ok(Math.abs(step(A.Dribble,.12,.35)-.135)<1e-6);
    step(A.Dribble,.34,.34);
    assert.ok(step(A.ShotGather,.66,.31)>.34,'carry the rebound into the shot');
    assert.ok(Math.abs(step(A.ShotGather,.81,.79)-.79)<1e-6,'hand back to the actual shot');
    step(A.CatchBall,.88);
    assert.ok(Math.abs(step(A.CatchBall,.35,1,false)-1)<1e-6,'an independent grip retains the ball');
  }
});

test('the passer keeps one shoe planted through the flight and recovers after the other lands',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,trail=side>0?Joint.RFoot:Joint.LFoot;
    function pass(load,mark){
      const p=rest(b);
      p[lead-2].at.set(5*side,42,0);
      p[lead-1].at.set(5*side,25,14);
      p[lead].at.set(5*side,soleHeight(0),mark/u);
      p[trail].at.set(-5*side,soleHeight(0)+load/u,0);
      transfer(p,origin,dt,true,{running:false,driving:false,afterPass:true,speed:1.12,heading:0});
      return p[lead].at.z*u;
    }
    pass(.045,0);
    for(let t=dt;t<.089;t+=dt)assert.ok(Math.abs(pass(.045,t*2))<.002,'the passing step has support');
    for(let t=0;t<.18;t+=dt)pass(0,.14);
    assert.ok(Math.abs(pass(0,.14)-.14)<.005,'move again once the other foot is down');
  }
});

test('the push after a low cross uses one continuous plant under the rising knee',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,trail=side>0?Joint.RFoot:Joint.LFoot;
    function sample(time){
      const p=rest(b),z=Math.min(.29,Math.max(0,time)*6.2);
      p[lead-2].at.y=37;
      origin.z=3.35*time/u;
      p[lead].at.set(side*6,soleHeight(0)+Math.max(0,-time)*2.15/u,z/u-origin.z);
      p[trail].at.y=soleHeight(0)+(.11+time*1.28)/u;
      transfer(p,origin,dt,true,{running:true,heading:0,speed:3.35,driving:true});
      return p[lead].at.clone().add(origin).multiplyScalar(u);
    }
    sample(-dt);
    const plant=sample(0);
    for(let i=1;i*dt<=.096;i++){
      assert.ok(sample(i*dt).distanceTo(plant)<.029,'no second hop partway through the split');
    }
  }
});

test('turning into a run plants the descending shoe before the other leg circles round',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,inside=side>0?Joint.RFoot:Joint.LFoot;
    function step(i){
      const p=rest(b);
      p[lead-2].at.y=44;
      p[lead].at.set(side*10,soleHeight(0)+Math.max(.045,.072-.011*i)/u,0);
      p[inside].at.set(-side*.04/u,soleHeight(0)+(i>2?.07:0)/u,0);
      transfer(p,origin,1/60,true,{running:false,stepping:true,speed:1.6,heading:Math.PI,driving:false});
      return (p[lead].at.y-soleHeight(0))*u;
    }
    const path=Array.from({length:6},(_,i)=>step(i));
    assert.ok(path[0]>.055&&path[3]<.005&&path[5]<.005);
  }
});

test('a one-foot floater picks up the next stride when the keyed shoe has just landed',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    function step(i){
      const p=rest(b),age=i*dt;
      origin.z=age*5.4/u;
      for(const j of [lead,other])p[j-2].at.y=42;
      p[lead].at.set(side*6,soleHeight(0),i?Math.max(-.19,.54-age*5.4)/u:0);
      p[other].at.set(-side*6,soleHeight(0)+(i?.22:.32)/u,(i?-.18:-.33)/u);
      transfer(p,origin,dt,age<.25,{running:!i,heading:0,speed:5.4,driving:!i,runningFinish:i===1,floater:i>0});
      return [p[lead].at,p[other].at].map(q=>q.clone().add(origin).multiplyScalar(u));
    }
    const start=step(0),first=step(1);
    assert.ok(start[0].distanceTo(first[0])<.012,'hold the first support');
    let last=first;
    for(let i=2;i*dt<.16;i++)last=step(i);
    assert.ok(last[0].y>last[1].y+.12&&last[1].z>.45,'the opposite leg takes the next mark');
    for(let i=Math.ceil(.16/dt);i*dt<.5;i++)last=step(i);
    assert.ok(last[1].y>last[0].y+.14,'blend back to the shot in the air');
  }
});

test('the first free bounce after a spin reaches the live low on either side',async()=>{
  const {createDriveLane,rest,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const hand of [-1,1]){
    const b=gameAthlete(id),u=b.unit,lane=createDriveLane(b,()=>{}),p=rest(b),origin=new Vector3();
    function step(spin,active){
      const ball=new Vector3(hand*.46,.332,.31).multiplyScalar(1/u);
      lane({actionId:spin?A.Spin_CW:A.Dribble,actionPhase:.87,faceX:0,faceY:1},p,ball,origin,hand,1/60,active,spin,.15);
      return ball.y*u;
    }
    assert.ok(step(true,true)>.32);
    assert.ok(Math.abs(step(false,true)-.15)<.001);
    step(false,false);
    assert.ok(step(false,true)>.32);
  }
});

test('a cutter comes up when the lane closes without pushing the hips off their mark',async()=>{
  const {createRunLean,rest,Joint,gameAthlete}=await rig;
  for(const id of ['mina','malik']){
    const b=gameAthlete(id),sample=createRunLean();
    function step(traffic){
      const p=rest(b),hip=p[Joint.Hip].at.clone();
      sample(p,4.5,0,1/60,true,true,2,1,.29,false,traffic);
      assert.deepEqual(p[Joint.Hip].at,hip);
      return p[Joint.Head].at.z*b.unit;
    }
    for(let i=0;i<5;i++)step(0);
    const clear=step(0),first=step(1);
    for(let i=0;i<5;i++)step(1);
    assert.ok(clear>first&&first>step(1)+.085);
  }
});

test('a block over a released pass keeps the reach, clears the passer and settles on the landing',async()=>{
  const {createPassBlock,rest,Joint,Vector3,gameAthlete,A,F}=await rig;
  for(const sign of [-1,1]){
    const guard=createPassBlock(),b=gameAthlete('malik'),other=gameAthlete('mina');
    const p={index:0,team:0,actionId:A.Block,actionSerial:12,actionPartner:1,actionAge:.14,actionSpan:.50,z:1};
    const q={index:1,team:1,actionId:A.PassChest,actionFlags:0,z:0};
    const posed={pose:rest(b),origin:new Vector3(sign*.28/b.unit,1/b.unit,0)};
    const actors=[{b,frame:posed},{b:other,frame:{pose:rest(other),origin:new Vector3()}}];
    function draw(live=0){
      actors[0].frame=posed;
      guard.apply({live,players:[p,q]},actors);
      return actors[0].frame.pose;
    }
    assert.equal(draw(),posed.pose);
    q.actionFlags=F.ReleasePassed;
    const tuck=draw();
    assert.ok(sign*(tuck[Joint.Hip].at.x-posed.pose[Joint.Hip].at.x)*b.unit>.085);
    for(const j of [Joint.Head,Joint.Chest,Joint.RPalm,Joint.LPalm])assert.deepEqual(tuck[j],posed.pose[j]);
    assert.deepEqual(draw(),tuck);
    p.actionPartner=-1;
    assert.deepEqual(draw(),tuck,'follow the original passer until landing');
    p.z=.15;p.actionAge=.48;posed.origin.y=p.z/b.unit;
    const down=draw(.34);
    assert.ok(sign*(actors[0].frame.origin.x-posed.origin.x)*b.unit>.12);
    assert.notDeepEqual(down[Joint.RPalm],posed.pose[Joint.RPalm]);
    p.z=0;p.actionId=A.Idle;posed.origin.y=0;
    function marks(live){
      const pose=draw(live);
      return [Joint.RFoot,Joint.LFoot].map(j=>pose[j].at.clone().add(actors[0].frame.origin).multiplyScalar(b.unit));
    }
    const first=marks(.36),later=marks(.40);
    for(let k=0;k<2;k++)assert.ok(later[k].distanceTo(first[k])<.018,'do not move the shoe with the returning chest');
    assert.equal(draw(1.35),posed.pose);
    p.z=1;p.actionId=A.Block;p.actionSerial++;
    assert.equal(draw(),posed.pose);
  }
});

test('a level shoe does not acquire a lateral landing lead from pitch round-off',async()=>{
  const {createPlant,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),j=side>0?Joint.LFoot:Joint.RFoot;
    function step(noise){
      const stabilize=createPlant(b),origin=new Vector3();
      for(let i=0;i<=2;i++){
        const p=rest(b);
        p[j].rotation.identity();
        p[j].at.y=soleHeight(0)+3.5+(i===1?noise:0);
        origin.x=side*i*.058/b.unit;
        stabilize(p,origin,0,false,1/60,!i);
        if(i===2)return p[j].at.x;
      }
    }
    const level=step(0);
    assert.ok(Math.abs(step(1e-12)-level)<1e-7);
    assert.ok(side*(step(.08)-level)>.06,'real descent still leads across the court');
  }
});

test('the loaded floater leg rolls through a single takeoff before returning to the shot',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const j=side>0?Joint.LFoot:Joint.RFoot,free=side>0?Joint.RFoot:Joint.LFoot;
    let last,roll=0;
    for(let i=0;i*dt<.34;i++){
      const t=i*dt,z=t*4,grounded=t<.14;
      origin.set(0,Math.max(0,t-.14)*3/u,z/u);
      const p=rest(b);
      p[j-2].at.set(side*6,41,0);
      p[j].rotation.identity();
      p[j].at.set(side*6,soleHeight(0)+(t>.11&&t<.126?.031/u:0),-Math.min(z,.34)/u);
      p[free].at.set(-side*6,soleHeight(0)+.19/u,.23/u);
      transfer(p,origin,dt,grounded,{running:false,heading:0,speed:4,driving:false,floater:true});
      const foot=p[j],now=foot.at.clone().add(origin).multiplyScalar(u);
      const pitch=-Math.asin(new Vector3(0,0,1).applyQuaternion(foot.rotation).y);
      if(grounded){
        assert.ok(Math.abs(now.y-soleHeight(pitch)*u)<.005,'a false lift must not split the support');
        assert.ok(pitch>=roll-1e-5);
        roll=pitch;
      }else{
        assert.ok(roll>.45&&now.y>=last.y-.002,'leave the floor once');
        assert.ok(Math.abs(now.z-last.z)<dt*11.7,'carry the push into flight');
      }
      last=now;
    }
  }
});

test('a running catch keeps a high free heel from locking out as the hip passes',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,hipY,ankleY}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const leg=side>0?Joint.LThigh:Joint.RThigh,span=hipY-ankleY;
    function draw(catching){
      const p=rest(b);
      const hip=p[leg].at;
      p[leg+2].at.copy(hip).add(new Vector3(0,-.75*span,-.66*span));
      p[leg+1].at.copy(hip).add(new Vector3(0,-.38*span,-.21*span));
      transfer(p,origin,1/60,true,{running:!catching,heading:0,speed:3.2,driving:false,catching});
      return p[leg+2].at.distanceTo(hip)/span;
    }
    assert.ok(draw(false)>.99);
    origin.z=.05/u;
    assert.ok(draw(true)<.956,'retain knee bend as the hip passes the heel');
  }
});

test('an off-ball cutter shares space with a denying guard only on an intercept',async()=>{
  const {createDenyRoom,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const sign of [-1,1]){
    const room=createDenyRoom();
    const p={index:0,team:1,actionId:A.DenyStance,actionPartner:1,actionAge:.2,x:0,y:0,vx:0,vy:0};
    const q={index:1,team:0,actionId:A.Sprint,x:sign*.86,y:0,vx:5.6*sign,vy:0};
    const players=[p,q],actors=['malik','mina'].map(id=>({b:gameAthlete(id)}));
    let live=0;
    function draw(owner=-1,contact=false){
      const raw=actors.map(({b},i)=>{
        const pose=rest(b);
        for(const j of [Joint.RThigh,Joint.LThigh])pose[j].at.y-=6;
        return {pose,origin:new Vector3(players[i].x/b.unit,0,0),contact:contact&&i===1};
      });
      for(const [i,a] of actors.entries())a.frame=raw[i];
      room.apply({live,players,owner},actors);
      live+=1/60;
      return raw;
    }
    draw();
    assert.equal(draw()[0],actors[0].frame,'running away');
    q.vx*=-1;
    assert.equal(draw(1)[0],actors[0].frame,'live dribble');
    p.actionPartner=-1;
    assert.equal(draw()[0],actors[0].frame,'unmarked');
    p.actionPartner=1;
    for(let n=0;n<4;n++)draw();
    const raw=draw();
    for(const [i,a] of actors.entries()){
      assert.ok((a.frame.origin.x-raw[i].origin.x)*a.b.unit*sign*(i?1:-1)>.085);
      for(const j of [Joint.RFoot,Joint.LFoot]){
        const at=a.frame.pose[j].at.clone().add(a.frame.origin);
        assert.ok(at.distanceTo(raw[i].pose[j].at.clone().add(raw[i].origin))*a.b.unit<.003,'keep the plant');
      }
    }
    // Taking the feed must not discard the separation in one tick.
    q.actionId=A.CatchBall;
    const receiver=actors[1],u=receiver.b.unit;
    for(let n=0;n<12;n++){
      const before=receiver.frame.origin.x;
      const next=draw(1,true)[1];
      assert.ok(Math.abs(receiver.frame.origin.x-before)*u<.022,'keep the loaded step across receipt');
      for(const j of [Joint.RPalm,Joint.LPalm]){
        const world=f=>f.pose[j].at.clone().add(f.origin);
        assert.ok(world(next).distanceTo(world(receiver.frame))<1e-6,'preserve the grip');
      }
    }
    assert.ok(Math.abs(receiver.frame.origin.x*u-q.x)<.001);
    room.reset();
    assert.equal(draw()[1],actors[1].frame);
  }
});

test('the helper keeps an inside plant when a teammate leaves a double contest',async()=>{
  const {createDenyRoom,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const sign of [-1,1]){
    const p={index:0,team:1,actionId:A.DenyStance,actionPartner:-1,x:0,y:0,vx:0,vy:0};
    const q={index:1,team:1,actionId:A.Closeout,x:.58*sign,y:0,vx:0,vy:2.6};
    const room=createDenyRoom(),players=[p,q],actors=['mina','malik'].map(id=>({b:gameAthlete(id)}));
    const j=sign>0?Joint.RFoot:Joint.LFoot;
    let live=0;
    function sample(lift=0){
      for(const [i,a] of actors.entries()){
        const {b}=a,pose=rest(b);
        for(const k of [Joint.RThigh,Joint.LThigh])pose[k].at.y-=8;
        if(i)pose[j].at.y+=lift/b.unit;
        a.frame={pose,origin:new Vector3(players[i].x/b.unit,0,0)};
      }
      room.apply({live,players,owner:-1},actors);
      live+=1/60;
      const {b,frame}=actors[1];
      return (frame.origin.x+frame.pose[j].at.x-rest(b)[j].at.x)*b.unit-q.x;
    }
    for(let i=0;i<10;i++)sample(.1);
    const plant=sample();
    assert.ok(plant*sign>.055);
    p.z=.2;p.actionId=A.Block;q.actionId=A.Contest;
    for(let i=0;i<14;i++)assert.ok(Math.abs(sample()-plant)<.002,'grounded shoe followed a teammate');
    for(let i=0;i<9;i++)sample(.1);
    assert.ok(Math.abs(sample())<.003,'recover on the next lift');
  }
});

test('manual pass from a sprint finishes the moving heel before the standing key',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60])for(const early of [false,true]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const lead=side===1?Joint.LFoot:Joint.RFoot,support=side===1?Joint.RFoot:Joint.LFoot;
    function step(z,height,throwing,passFollow=false){
      const p=rest(b);
      for(const j of [lead,support]){
        const sign=j===Joint.RFoot?-1:1;
        p[j-2].at.set(5*sign,41,0);
        p[j-1].at.set(5*sign,24,9);
        p[j].at.set(8*sign,soleHeight(0)+(j===lead?height/u:0),(j===lead?z:-.12)/u);
      }
      transfer(p,origin,dt,true,{running:!throwing&&!passFollow,heading:0,driving:false,speed:throwing||passFollow?0:5.5,throwing,passFollow});
      return p;
    }
    step(-.32-8*dt,.31,false);
    const prior=step(-.32,.32,false);
    const start=prior[lead].at.z;
    for(let i=0;i<Math.floor(.137/dt);i++){
      const pose=step(-.53,0,!early||i===0,early&&i>0);
      assert.ok(pose[lead].at.z>start,'the free shoe cannot reverse on the pass');
      assert.ok(pose[support].at.distanceTo(prior[support].at)*u<.005,'keep the real support');
      if(i===0)assert.ok((pose[lead].at.y-soleHeight(0))*u>.208,'no dropped ankle');
    }
  }
});

test('roll out of the actual contest stance into the block without changing the reach',async()=>{
  const {createContestLaunch,rest,Joint,Vector3,gameAthlete,soleHeight,A}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1]){
    const b=gameAthlete(id),u=b.unit,launch=createContestLaunch();
    const p={index:0,team:0,actionId:A.Contest,actionPartner:1,z:0};
    const q={index:1,team:1,actionId:A.ShotGather,z:0};
    const actors=[{b},{b}];
    function jump(wide,live){
      const pose=rest(b),origin=new Vector3(0,p.z/u,0);
      for(const j of [Joint.RFoot,Joint.LFoot]){
        const side=j===Joint.RFoot?-1:1;
        pose[j-2].at.set(5*side,41,0);
        pose[j-1].at.set(11*side,24,10);
        pose[j].at.set((wide?20:9)*side,soleHeight(0),(wide?4:1)*sign*side);
      }
      const raw={pose,origin};
      actors[0].frame=raw;
      launch.apply({live,players:[p,q]},actors);
      for(const j of [Joint.Head,Joint.RPalm,Joint.LPalm])assert.deepEqual(actors[0].frame.pose[j],pose[j]);
      return {pose:actors[0].frame.pose,raw:pose};
    }
    const load=jump(true,1);
    p.actionId=A.Block;p.z=.13;
    const push=jump(false,1+1/60);
    for(const j of [Joint.RFoot,Joint.LFoot]){
      const drift=push.pose[j].at.clone().sub(load.pose[j].at).setY(0).length()*u;
      assert.ok(drift<.036,'wide feet should not snap together');
      assert.ok(push.pose[j].rotation.x>.04,'heel rises into the leap');
    }
    const high=jump(false,1.18);
    assert.equal(high.pose,high.raw);
    launch.reset();
    const first=jump(false,1+1/60);
    assert.equal(first.pose,first.raw);
  }
});

test('an unannounced pass off the bounce starts at the dribbling hand',async()=>{
  const {applyDelivery,rest,Joint,Vector3,gameAthlete,A,F,P}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),u=b.unit,ball=new Vector3(.4*side,b.height*.54,.36);
    const player={index:0,team:0,x:0,y:0,vx:0,vy:4.6,actionId:A.Dribble,actionFlags:0,actionSerial:1};
    const partner={index:1,team:0,x:2*side,y:3,vx:0,vy:2,actionId:A.Jog};
    const s={players:[player,partner],owner:0,team:0,human:0,live:1,phase:P.Carry};
    const pose=rest(b),origin=new Vector3(),j=side>0?Joint.LPalm:Joint.RPalm,off=side<0?Joint.LPalm:Joint.RPalm;
    const actors=[{b,frame:{pose,origin,contact:true}},{b}];
    pose[j].at.copy(ball).multiplyScalar(1/u);
    pose[j].at.y+=.2/u;
    pose[off].at.set(-.37*side/u,.64*b.height/u,-.32/u);
    const start=pose[off].at.clone();
    applyDelivery(s,actors,ball);
    Object.assign(player,{actionId:A.PassChest,vy:0,pose:'OB_Pass_Chest',actionFlags:F.ReleasePassed|F.TwoHanded,
      actionPartner:1,actionSerial:2,actionAge:1/60,actionSpan:.46});
    Object.assign(s,{phase:P.Pass,live:1+1/60,playDuration:.25,playElapsed:1/60});
    actors[0].frame={pose:rest(b),origin,contact:false};
    const release=ball.clone().add(new Vector3(.12*side,.17,.11));
    ball.copy(release);
    applyDelivery(s,actors,ball);
    assert.deepEqual(ball,release,'follow the existing pass');
    const first=actors[0].frame.pose;
    assert.ok(first[off].at.distanceTo(start)*u<.25,'guide arm finishes its swing');
    assert.ok(first[j].at.clone().multiplyScalar(u).distanceTo(ball)<.38);
    const last=first[j].at.clone();
    applyDelivery(s,actors,ball);
    assert.deepEqual(first[j].at,last,'same-time redraw');
  }
});

test('a short controller pass meets the moving receiver on the ownership tick',async()=>{
  const {createRunHandoff,rest,Joint,Vector3,gameAthlete,A,F,P}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1]){
    const b=gameAthlete(id),u=b.unit,dt=1/60;
    const p={index:0,team:0,actionId:A.PassChest,pose:'OB_Pass_Chest',actionPartner:1,actionAge:.03};
    const q={index:1,team:0,actionId:A.CatchBall,actionPartner:0,actionFlags:0,vx:4,vy:0,actionSerial:9};
    const s={players:[p,q],team:0,human:0,owner:0,live:1,phase:P.Pass};
    const actors=[0,1].map(i=>({b,frame:{pose:rest(b),origin:new Vector3(),contact:i===1}}));
    const incoming=new Vector3(.54*sign,b.height*.62,-.86);
    const pocket=new Vector3(.35*sign,b.height*.72,.32);
    const take=createRunHandoff();
    take.apply(s,actors,incoming,incoming,dt);
    q.actionFlags=F.ContactActive;
    Object.assign(s,{live:1+dt,owner:1,phase:P.Carry});
    const trail=pocket.clone();
    take.apply(s,actors,trail,incoming,dt);
    assert.ok(trail.distanceTo(incoming)<.73,'no abrupt relocation into the moving grip');
    assert.ok(Math.min(...[Joint.LPalm,Joint.RPalm].map(j=>
      actors[1].frame.pose[j].at.clone().multiplyScalar(u).distanceTo(trail)))<.24,'meet it with a hand');
    s.live+=.23;
    const settled=pocket.clone();
    take.apply(s,actors,settled,trail,dt);
    assert.deepEqual(settled,pocket);
    take.reset();
    take.apply(s,actors,settled,incoming,dt);
    assert.deepEqual(settled,pocket,'no previous throw after a seek');
  }
});

test('the pushing knee stays soft over a planted toe without shortening a brake',async()=>{
  const {softPush,rest,reach,gameAthlete,Joint,Vector3,hipY,kneeY,ankleY,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const air of [0,.09]){
    const b=gameAthlete(id),pose=rest(b),heading=sign*Math.PI/2;
    const forward=new Vector3(sign,0,0),across=new Vector3(0,0,-sign);
    const j=sign>0?Joint.LThigh:Joint.RThigh,other=sign>0?Joint.RThigh:Joint.LThigh;
    for(const k of [j,other]){
      const hip=pose[k].at,foot=pose[k+2];
      hip.set(0,soleHeight(0)+38+air/b.unit,hip.z);
      const goal=hip.clone().addScaledVector(forward,(k===j?-1:1)*Math.sqrt((hipY-ankleY)**2-38**2));
      goal.y-=38;
      foot.rotation.setFromAxisAngle(new Vector3(0,1,0),heading);
      foot.at.copy(reach(pose,k,hip,goal,forward,hipY-kneeY,kneeY-ankleY,across));
    }
    const hip=pose[j].at,knee=pose[j+1].at,heel=pose[j+2];
    const lead=pose[other+2].at.clone(),last=heel.at.clone();
    softPush(pose,b,heading,.4);
    assert.deepEqual(heel.at,last);
    softPush(pose,b,heading,5);
    const pitch=-Math.asin(new Vector3(0,0,1).applyQuaternion(heel.rotation).y);
    const bend=knee.clone().sub(hip).angleTo(heel.at.clone().sub(knee));
    assert.ok(bend>.28&&bend<.58,'no straight leg or early heel fold');
    assert.ok(Math.abs(hip.distanceTo(knee)-(hipY-kneeY))<1e-5);
    assert.ok(Math.abs(knee.distanceTo(heel.at)-(kneeY-ankleY))<1e-5);
    if(!air){
      assert.ok(pitch>0&&Math.abs(heel.at.y-soleHeight(pitch))*b.unit<.0005);
      const advance=heel.at.clone().sub(last).dot(forward);
      assert.ok(Math.abs(advance-pitch*soleHeight(pitch*.5))*b.unit<.0006,'roll at the contact patch');
    }else assert.ok(heel.at.y>last.y&&Math.abs(pitch)<1e-5);
    assert.deepEqual(pose[other+2].at,lead);
  }
});

test('the overhead outlet lifts the complete throwing hand from the bounce',async()=>{
  const {applyDelivery,resetDelivery,rest,Joint,Vector3,digitIndex,gameAthlete,A,P}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1]){
    const b=gameAthlete(id),u=b.unit,j=side>0?Joint.LPalm:Joint.RPalm;
    const player={index:0,team:0,x:0,y:0,vx:0,vy:4.1,z:0,actionId:A.Dribble,actionFlags:0,actionSerial:1};
    const partner={index:1,team:0,x:2*side,y:6,vx:0,vy:2,actionId:A.Jog};
    const s={players:[player,partner],owner:0,team:0,human:0,live:1,phase:P.Carry};
    const pose=rest(b),origin=new Vector3(),actor={b,frame:{pose,origin,contact:true}};
    const start=pose[j].at.clone(),ball=start.clone().multiplyScalar(u);
    const slots=[j+1,...Array.from({length:19},(_,i)=>digitIndex(side,0)+i)];
    const offsets=slots.map(i=>pose[i].at.clone().sub(start));
    applyDelivery(s,[actor,{b}],ball);
    Object.assign(player,{actionId:A.PassChest,vy:0,pose:'OB_Pass_Baseball',actionPartner:1,
      actionSerial:2,actionAge:1/60,actionSpan:.46});
    s.live+=1/60;
    ball.z+=.30;
    applyDelivery(s,[actor,{b}],ball);
    assert.ok(pose[j].at.distanceTo(start)*u>.025);
    for(const [k,i] of slots.entries()){
      assert.ok(pose[i].at.clone().sub(pose[j].at).distanceTo(offsets[k])<1e-6);
    }
    const placed=pose[j].at.clone();
    applyDelivery(s,[actor,{b}],ball);
    assert.deepEqual(pose[j].at,placed);
    // A seek can redraw the same action and clock on a fresh rig.
    resetDelivery([actor]);
    const fresh=rest(b),control=rest(b);
    actor.frame.pose=fresh;
    applyDelivery(s,[actor,{b}],ball);
    applyDelivery(s,[{b,frame:{pose:control,origin,contact:true}},{b}],ball);
    assert.deepEqual(fresh,control);
  }
});

test('release the long passing step onto its partner before turning to run',async()=>{
  const {createSupportExit,rest,Joint,Vector3,gameAthlete,soleHeight,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,transfer=createSupportExit(b),origin=new Vector3();
    const lead=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    function step(action,z){
      const pose=rest(b);
      for(const [j,sign] of [[lead,side],[other,-side]]){
        pose[j-2].at.set(5*sign,39,0);
        pose[j-1].at.set(6*sign,23,15);
        pose[j].at.set(8*sign,soleHeight(0),j===lead?z:0);
      }
      transfer(pose,origin,dt,true,action,false,0,0);
      return pose;
    }
    for(let k=0;k<4;k++)step(A.PassChest,23);
    const first=step(A.Idle,0);
    let last=first;
    for(let i=1;i*dt<.12;i++){
      const pose=step(A.Idle,0);
      assert.ok(pose[other].at.distanceTo(first[other].at)*u<.002,'keep the other shoe planted');
      assert.ok((pose[lead].at.z-last[lead].at.z)*u<.005,'carry the free shoe toward its next mark');
      last=pose;
    }
    assert.ok((first[lead].at.z-last[lead].at.z)*u>.115,'the passing step should not lock until the turn');
  }
});

test('take the ball around the folded leg on a low pass and the first live bounce',async()=>{
  const {createDriveLane,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,lane=createDriveLane(b,()=>{}),origin=new Vector3();
    const near=side>0?Joint.LThigh:Joint.RThigh;
    function take(actionId,y,catchIntent=0){
      const pose=rest(b),ball=new Vector3(.24*side,y,.31).multiplyScalar(1/u);
      for(const [k,height] of [[near,1],[near+1,.61],[near+2,.1]]){
        pose[k].at.set(.24*side,height,.20).multiplyScalar(1/u);
      }
      lane({actionId,actionPhase:.72,faceX:0,faceY:1,catchIntent},pose,ball,origin,side,dt,true,false,y);
      assert.ok(Math.abs(ball.y*u-y)<1e-6,'preserve bounce height');
      return ball.z*u;
    }
    for(const aim of [1,2,3])assert.ok(Math.abs(take(A.CatchBall,.8,aim)-.31)<1e-6,'respect the called catch');
    let z=.31;
    for(let t=0;t<.08;t+=dt){
      const next=take(A.CatchBall,.8);
      assert.ok(next-z<=dt*4.651&&next>=z-1e-6);
      z=next;
    }
    assert.ok(z>.444,'thigh clearance');
    assert.ok(take(A.Dribble,.33)>.41,'shin clearance');
    assert.ok(Math.abs(take(A.CatchBall,1.48)-.31)<1e-6,'reset on a different catch');
  }
});

test('two closing defenders pass on separate lines and recover their own footing',async()=>{
  const {createContestLaunch,gameAthlete,rest,Joint,Vector3,A}=await rig;
  for(const side of [-1,1])for(const dt of [1/60])for(const crossing of [true,false]){
    const launch=createContestLaunch(),actors=['mina','malik','mina'].map(id=>({b:gameAthlete(id)}));
    const players=actors.map((_,index)=>({index,team:index?1:0,x:0,y:0,actionSerial:3,
      actionPartner:index?0:1,actionId:index?A.Block:A.Jumper,z:0,actionAge:0,actionSpan:.55}));
    function tick(time,extra={}){
      const when=Math.min(.55,time);
      const raw=players.map((p,k)=>{
        const {b}=actors[k];
        if(k){
          p.x=(k===1?1:-1)*side*(1-3.6*when);
          p.y=k===1?.71:crossing?.52:1.63;
          p.z=time<.55?.68*Math.sin(Math.PI*when/.55):0;
          p.actionAge=time;p.actionId=p.z>0?A.Block:A.Idle;
        }
        return actors[k].frame={origin:new Vector3(p.x,p.z,p.y).multiplyScalar(1/b.unit),pose:rest(b)};
      });
      launch.apply({live:2+time,players,...extra},actors);
      assert.equal(actors[0].frame,raw[0]);
      const x=actors.map(a=>a.frame.origin.clone().multiplyScalar(a.b.unit));
      for(const [k,a] of actors.entries()){
        if(!crossing||extra.blocked&&(!extra.actor||k===extra.actor)||extra.paused||time>1.32)assert.equal(a.frame,raw[k]);
        for(const j of [Joint.LArm,Joint.RArm])for(const m of [j,j+1]){
          const span=f=>f.pose[m].at.distanceTo(f.pose[m+1].at);
          assert.ok(Math.abs(span(a.frame)-span(raw[k]))<1e-5,'preserve arm length');
        }
      }
      return x;
    }
    let closest=Infinity,previous;
    for(let tickIndex=1;tickIndex*dt<1.4;tickIndex++){
      const t=tickIndex*dt,x=tick(t);
      closest=Math.min(closest,x[1].distanceTo(x[2]));
      if(previous)for(const k of [1,2]){
        assert.ok(x[k].clone().sub(previous[k]).setY(0).length()<8.7*dt,'no lateral landing pop');
      }
      previous=x;
    }
    assert.ok(closest>.53,'shoulders clear each other');
    launch.reset();
    for(let t=dt;t<.31;t+=dt)tick(t,{blocked:true});
    launch.reset();
    for(let t=dt;t<.31;t+=dt)tick(t,{paused:true});
    if(crossing){
      launch.reset();
      let previous;
      for(let n=1;n*dt<1.4;n++){
        const time=n*dt;
        const at=tick(time,time>=.26?{actor:1,blocked:true,freeze:time<.31}:{})[2];
        if(previous)assert.ok(at.clone().sub(previous).setY(0).length()<8.7*dt,'keep the second jumper in the air on a swat');
        previous=at;
      }
    }
  }
});

test('finish the free-arm swing on a running catch without slowing the live hand',async()=>{
  const {createDriveLane,rest,Vector3,gameAthlete,Joint,A}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit;
    const j=sign>0?Joint.LArm:Joint.RArm,other=sign<0?Joint.LPalm:Joint.RPalm;
    const lane=createDriveLane(b,(pose,side,wrist)=>pose[side>0?Joint.LPalm:Joint.RPalm].at.copy(wrist));
    const origin=new Vector3(),ball=new Vector3(-.47*sign,.84,.58).multiplyScalar(1/u);
    const original=ball.clone();
    function step(actionId,angle,crossAge=0){
      const pose=rest(b),root=pose[j].at;
      const arm=new Vector3(0,-Math.cos(angle),Math.sin(angle)).multiplyScalar(.28/u);
      const fore=new Vector3(0,-Math.cos(angle+.98),Math.sin(angle+.98)).multiplyScalar(.26/u);
      pose[j+1].at.copy(root).add(arm);
      pose[j+2].at.copy(pose[j+1].at).add(fore);
      pose[other].at.copy(ball).add(new Vector3(0,.175/u,0));
      const start=pose[other].at.clone();
      const ws=pose[j+2].at.clone();
      lane({actionId,actionPhase:.9,crossAge,faceX:0,faceY:1},pose,ball,origin,-sign,dt,true,false,.84);
      assert.deepEqual(ball,original);
      assert.deepEqual(pose[other].at,start,'allow the dribble to continue');
      assert.ok(Math.abs(pose[j+2].at.distanceTo(pose[j+1].at)*u-.26)<1e-6);
      assert.ok(Math.abs(pose[j+1].at.distanceTo(pose[j].at)*u-.28)<1e-6);
      return {at:pose[j+2].at,ws};
    }
    let last=step(A.CatchBall,-.82);
    for(let t=dt;t<.17;t+=dt){
      const next=step(A.Dribble,.53);
      assert.ok(next.at.distanceTo(last.at)*u<dt*6.4,'guide shoulder and elbow together');
      last=next;
    }
    assert.ok(last.ws.distanceTo(last.at)*u<1e-5,'return to the regular arm swing');
    step(A.CatchBall,-.82);
    const cross=step(A.Dribble,.53,.28);
    assert.deepEqual(cross.at,cross.ws,'yield to a crossover');
  }
});

test('turn a short low feed around the hip with a hand on the first contact',async()=>{
  const {createRunHandoff,rest,gameAthlete,Joint,Vector3,A,P,F}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const interrupt of [A.CatchBall,A.PassChest,A.ShotGather]){
    const b=gameAthlete(id),u=b.unit,take=createRunHandoff(),dt=1/60;
    const pose=rest(b),hip=pose[Joint.Hip].at.clone().multiplyScalar(u);
    const pocket=hip.clone().add(new Vector3(0,.062,.45));
    const incoming=hip.clone().add(new Vector3(0,-.092,-.54));
    const receiver={index:1,team:0,actionId:A.CatchBall,actionPartner:0,vx:0,vy:6,actionSerial:8};
    const passer={index:0,team:0,actionId:A.PassChest,actionPartner:1,pose:'OB_Pass_Chest'};
    const s={players:[passer,receiver],owner:0,team:0,human:0,phase:P.Pass,live:1};
    const actors=[0,1].map(i=>({b,frame:{pose:rest(b),origin:new Vector3(),contact:i===1}}));
    const j=sign>0?Joint.LPalm:Joint.RPalm,k=sign<0?Joint.LPalm:Joint.RPalm;
    const hand=actors[1].frame.pose;
    hand[j].at.copy(hip).add(new Vector3(sign*.14,.01,-.18)).multiplyScalar(1/u);
    hand[k].at.copy(hip).add(new Vector3(-sign*.6,.5,.45)).multiplyScalar(1/u);
    take.apply(s,actors,incoming,incoming,dt);
    Object.assign(s,{phase:P.Carry,owner:1});
    receiver.actionFlags=F.ContactActive;
    let previous=incoming;
    for(let i=0;i<13;i++){
      s.live+=dt;
      const ball=pocket.clone();
      const w=actors[1].frame.pose=rest(b);
      if(i===4&&interrupt!==A.CatchBall)Object.assign(receiver,{actionId:interrupt,actionSerial:9,actionPartner:0,pose:'OB_Pass_Chest'});
      w[j].at.copy(pocket).add(new Vector3(sign*.05,.18,0)).multiplyScalar(1/u);
      take.apply(s,actors,ball,previous,dt);
      if(i===0)assert.ok(w[j].at.clone().multiplyScalar(u).distanceTo(ball)<.26,'catch with the incoming hand');
      const delta=ball.clone().sub(hip).setY(0);
      assert.ok(delta.length()>.284,'keep the ball outside the hips');
      assert.ok(delta.x*sign>=-.01,'follow the receiving side');
      assert.ok(ball.distanceTo(previous)<.28,'no jump across the body');
      previous=ball;
    }
    assert.deepEqual(previous,pocket);
  }
});

test('keep the loaded sprint under the catch as the ball takes a new clock',async()=>{
  const {createForwardDrive}=await rig;
  for(const dt of [1/60]){
    const effort=createForwardDrive();
    let clock=0;
    for(let t=0;t<1;t+=dt)effort(7,1,dt,true,true,clock+=12*dt,true);
    for(let t=dt;t<.16;t+=dt){
      const q=effort(7-t*9,1,dt,true,false,clock+=12*dt,true,0,true);
      assert.ok(q.thrust>.98,'the caught pass should not reset a running stride');
    }
    assert.equal(effort(.15,1,dt,false,false,clock,false).thrust,0);
    assert.equal(effort(4.9,1,dt,true,false,clock,true,0,true).thrust,0,'catching cannot start a sprint');
  }
});

test('finish the first bounce in front of the high knee on either catch side',async()=>{
  const {createDriveLane,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,lane=createDriveLane(b,()=>{}),origin=new Vector3();
    const knee=side>0?Joint.LShin:Joint.RShin;
    for(const actionId of [A.CatchBall,A.Dribble]){
      const pose=rest(b),catching=actionId===A.CatchBall;
      const ball=new Vector3(.24*side,catching?1.17:.48,.38).multiplyScalar(1/u);
      pose[Joint.Hip].at.set(0,1/u,0);
      pose[knee].at.set(.24*side,.78,.425).multiplyScalar(1/u);
      const height=catching?.781:.15;
      lane({actionId,actionPhase:.91,faceX:0,faceY:1},pose,ball,origin,side,dt,true,false,height);
      if(catching)assert.ok(ball.y*u<1.105&&ball.y*u>.8,'press through the hand before leaving the catch');
      else assert.ok(Math.abs(ball.y*u-height)<.001,'the low point follows the live bounce');
      assert.ok(ball.z*u>(catching?.51:.625),'throw clear of the folded knee');
    }
  }
});

test('a defender collects a descending closeout shoe before rising to the original block',async()=>{
  const {createContestLaunch,rest,Joint,Vector3,gameAthlete,soleHeight,A}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,contest=createContestLaunch();
    const p={index:0,team:0,actionId:A.Closeout,actionPartner:1,z:0,vx:side*4.25,vy:0};
    const q={index:1,team:1,actionId:A.ShotGather,z:0};
    const lead=side>0?Joint.LFoot:Joint.RFoot,rear=side>0?Joint.RFoot:Joint.LFoot;
    const actors=[{b},{b}];
    function take(t,low){
      const pose=rest(b);
      for(const j of [lead,rear]){
        const sign=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(5*sign,39,0);
        pose[j-1].at.set(6*sign,24,9);
        pose[j].at.set(7*sign,soleHeight(0)+(j===lead?low:.274)/u,j===lead?6:-12);
      }
      const raw=actors[0].frame={pose,origin:new Vector3(t*side*3.4/u,p.z/u,0)};
      contest.apply({live:1+t,players:[p,q]},actors);
      return {out:actors[0].frame,raw};
    }
    take(-dt,.11);
    take(0,.065);
    p.actionId=A.Block;
    p.z=Math.min(.27,9*dt);
    const {out}=take(dt,0);
    const height=j=>{
      const q=out.pose[j];
      const pitch=-Math.asin(new Vector3(0,0,1).applyQuaternion(q.rotation).y);
      return (q.at.y+out.origin.y-soleHeight(pitch))*u;
    };
    assert.ok(Math.abs(height(lead))<.013,'arriving tread touches first');
    assert.ok(height(rear)>.21,'the rear leg keeps its recovery');
    const high=take(.18,0);
    assert.equal(high.raw,high.out,'release to the live block');
  }
});

test('the braking shoe lands before the trailing one closes a running catch',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,step=createStrideTransfer(b);
    const lead=sign>0?Joint.LFoot:Joint.RFoot,trail=sign>0?Joint.RFoot:Joint.LFoot;
    const origin=new Vector3();
    function move(t){
      const pose=rest(b),speed=4.9-12*t;
      origin.z=t*(4.9-6*t)/u;
      for(const j of [lead,trail]){
        const side=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(side*5,38,0);
        pose[j-1].at.set(side*5,23,12);
        const behind=j===trail;
        const y=behind?(t>0?0:.075):.235;
        const z=behind?-.5:(t<=0?.08+5*t:.1);
        pose[j].at.set(side*7,soleHeight(0)+y/u,z/u);
      }
      step(pose,origin,dt,true,{running:true,driving:false,speed,heading:0,catching:t<.065,dribbling:t>=.065});
      return pose;
    }
    move(-dt);move(0);
    let touchdown=Infinity;
    for(let i=1;i*dt<=.205;i++){
      const t=i*dt,pose=move(t);
      const height=j=>(pose[j].at.y-soleHeight(0))*u;
      if(height(lead)<.012){
        if(!Number.isFinite(touchdown))touchdown=(pose[lead].at.z+origin.z)*u;
        assert.ok(Math.abs((pose[lead].at.z+origin.z)*u-touchdown)<.015,'the brake bears weight');
      }else if(!Number.isFinite(touchdown))assert.ok(height(trail)>.012,'avoid a second trailing step');
    }
    assert.ok(Number.isFinite(touchdown)&&touchdown>.48,'carry the lead ahead into the stop');
  }
});

test('a face-up and a rising pickup clear the outside knee without lifting the ball',async()=>{
  const {createDriveLane,rest,Joint,Vector3,gameAthlete,A}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const actionId of [A.CatchBall,A.ShotGather]){
    const b=gameAthlete(id),u=b.unit,origin=new Vector3(),dt=1/60;
    const fit=createDriveLane(b,()=>{});
    const receiving=actionId===A.CatchBall;
    const knee=sign>0?Joint.LShin:Joint.RShin;
    const pose=rest(b);
    pose[knee].at.set(.28*sign,.71,.45).multiplyScalar(1/u);
    const player={actionId,faceX:0,faceY:1,actionPhase:receiving?.98:0,shotCue:receiving?0:1,catchIntent:receiving?3:0};
    let last=.52;
    for(let i=0;i<3;i++){
      const ball=new Vector3(.28*sign,.8,.52).multiplyScalar(1/u);
      player.actionAge=i*dt;
      fit(player,pose,ball,origin,sign,dt,true,false,1);
      assert.ok(Math.abs(ball.y*u-.8)<1e-6,'preserve the vertical stroke');
      assert.ok(ball.z*u>=last&&ball.z*u-last<.058,'ease into the opening');
      last=ball.z*u;
    }
    assert.ok(last>.605,'give the knee space');
  }
});

test('the first rising shoe after a jump has no remembered descent',async()=>{
  const {createStrideTransfer,Vector3,rest,gameAthlete,Joint,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit;
    const origin=new Vector3(),step=createStrideTransfer(b);
    function draw(height,valid=true){
      const pose=rest(b);
      for(const j of [Joint.LFoot,Joint.RFoot]){
        const side=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(5*side,39,0);
        pose[j-1].at.set(5*side,24,13);
        pose[j].at.set(5*side,soleHeight(0)+(side>0?height:.18)/u,0);
      }
      step(pose,origin,dt,valid,{running:true,driving:false,speed:4,heading:0});
      return (pose[Joint.LFoot].at.y-soleHeight(0))*u;
    }
    draw(.2);draw(.2,false);draw(.025);
    assert.ok(draw(.12)>.105,'clear a stale pre-jump foot velocity');
  }
});

test('heel recovery uses the offset leg cycle after braking on a dribble',async()=>{
  const {createNaturalGait,rest,gameAthlete,Joint,Vector3,ankleY}=await rig;
  for(const id of ['mina','malik']){
    const b=gameAthlete(id),dt=1/60;
    function swing(cycle,legCycle){
      const gait=createNaturalGait(b),origin=new Vector3();
      for(let n=0;n<12;n++){
        const p=rest(b),step={cycle,legCycle,duty:.4,weight:1};
        p[Joint.LThigh].at.set(5,48,0);
        p[Joint.RThigh].at.set(-5,48,0);
        p[Joint.LFoot].at.set(5,18,-21);
        p[Joint.RFoot].at.set(-5,ankleY,7);
        origin.z+=3*dt/b.unit;
        gait.sample(p,origin,0,.2,3,0,dt,false,true,false,step,[],true,false,false);
        gait.finishSwing(p,dt,false,0);
        if(n===11)return p[Joint.LFoot].at;
      }
    }
    const offset=swing(.17,.58);
    assert.ok(offset.distanceTo(swing(.58,.58))<1e-5,'same airborne step');
    assert.ok(offset.distanceTo(swing(.17,.17))>1,'do not use the arm clock');
  }
});

test('the first dribble clears a closing knee without moving the feet or the bounce clock',async()=>{
  const {createCatchLane,Vector3,rest,Joint,gameAthlete,A,P,F}=await rig;
  for(const ids of [['mina','malik'],['malik','mina']])for(const side of [-1,1])for(const dt of [1/60]){
    const lane=createCatchLane(),actors=ids.map(id=>({b:gameAthlete(id)}));
    const player={index:0,team:0,actionId:A.CatchBall,actionPartner:2,actionFlags:F.ContactActive,faceX:0,faceY:1};
    const s={live:1,players:[player,{index:1,team:1}],owner:0,human:0,team:0,phase:P.Carry};
    let previous;
    for(let n=0;n*dt<.48;n++){
      const t=n*dt;
      s.live=1+t;
      if(t>.16)player.actionId=A.Dribble;
      const high=.18+.63*Math.abs(Math.cos(8*t)),ball=new Vector3(.34*side,high,.47);
      const feet=actors.map((a,i)=>{
        const pose=rest(a.b),u=a.b.unit;
        a.frame={pose,origin:new Vector3(),contact:!i};
        for(const j of [Joint.RThigh,Joint.LThigh]){
          const x=i?(.455+Math.abs(.24-t)*2.4+(j===Joint.RThigh?.25:0))*side:.09*(j===Joint.RThigh?-1:1);
          for(const [k,y] of [1,.51,.082].entries())pose[j+k].at.set(x/u,y/u,(i?.47:.09)/u);
        }
        return [Joint.RFoot,Joint.LFoot].map(j=>pose[j].at.clone());
      });
      lane.apply(s,actors,ball);
      assert.equal(ball.y,high);
      if(high<.24)assert.ok(Math.abs(ball.x-.34*side)<.025&&Math.abs(ball.z-.47)<.025,'stay on line past the low shin');
      for(const [i,a] of actors.entries())for(const [k,j] of [Joint.RFoot,Joint.LFoot].entries()){
        assert.deepEqual(a.frame.pose[j].at,feet[i][k]);
        const at=feet[i][k].clone().multiplyScalar(a.b.unit).setY(i?Math.max(.51,high):high);
        assert.ok(at.distanceTo(ball)>.19,'leave room for the knee and thigh');
      }
      if(previous)assert.ok(previous.sub(ball).setY(0).length()<dt*6);
      previous=ball.clone();
    }
    const start=new Vector3(.34*side,.6,.47);
    let residual=Math.hypot(previous.x-start.x,previous.z-start.z);
    player.actionId=A.ShotGather;
    for(let n=0;n<4;n++){
      s.live+=dt;
      const ball=start.clone();
      lane.apply(s,actors,ball);
      assert.ok(ball.distanceTo(start)<=residual+1e-7,'settle a held pickup');
      residual=ball.distanceTo(start);
    }
    for(const p of [{actionId:A.Crossover_R},{actionId:A.Dribble,crossAge:.15}]){
      Object.assign(player,p);
      const clean=new Vector3(.34*side,.6,.47),ball=clean.clone();
      lane.apply({...s,live:s.live+dt},actors,ball);
      assert.deepEqual(ball,clean);
    }
  }
});

test('finish a loaded braking step as the gap closes, with the rear heel already on its way forward',async()=>{
  const {createBrakeStep,createStrideTransfer,rest,Joint,gameAthlete,soleHeight,Vector3}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,brake=createBrakeStep(b);
    const heading=sign>0?0:Math.PI;
    brake.load(4,heading,dt,true);
    brake.load(3.45,heading,dt,true);
    const entry=brake.load(3.1,heading,dt,true);
    assert.ok(entry>0);
    assert.ok(brake.load(2.8,heading,dt,true,1)>entry,'approaching help does not interrupt the load');
    assert.equal(brake.load(2.7,heading,dt,false,1),0,'a change of action still interrupts');
    const step=createStrideTransfer(b),origin=new Vector3();
    const rear=sign===1?Joint.RFoot:Joint.LFoot;
    function pose(t,depth,lift){
      const frame=rest(b);
      origin.z=sign*3.5*t/u;
      for(const j of [Joint.LFoot,Joint.RFoot]){
        const x=j===Joint.LFoot?6:-6;
        const pitch=j===rear?.67:0;
        frame[j-2].at.set(x,38,0);
        frame[j-1].at.set(x,23,12*sign);
        frame[j].at.set(x,soleHeight(pitch)+(j===rear?lift/u:0),sign*(j===rear?depth/u:.15/u));
        frame[j].rotation.setFromAxisAngle(new Vector3(0,1,0),heading)
          .multiply(frame[j].rotation.clone().setFromAxisAngle(new Vector3(1,0,0),pitch));
      }
      step(frame,origin,dt,true,{heading,running:true,dribbling:true,driving:false,braking:true,speed:3.5-9*t});
      return frame[rear].at.clone().add(origin);
    }
    pose(-dt,-.53,.13);
    const at=pose(0,-.50,.12),next=pose(dt,-.67,.021);
    assert.ok((next.z-at.z)*sign>0,'do not reverse the free heel');
    assert.ok((next.y-soleHeight(.67))*u>.074,'no second tap');
  }
});

test('a slow catch or stop turns over one shoe while the other one steps',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1])for(const rate of [60])for(const receive of [true,false]){
    const b=gameAthlete(id),u=b.unit,transfer=createStrideTransfer(b),origin=new Vector3();
    const post=sign>0?Joint.RFoot:Joint.LFoot,swing=sign>0?Joint.LFoot:Joint.RFoot;
    function draw(n){
      const pose=rest(b),t=n/rate;
      for(const j of [post,swing]){
        const side=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(side*4,38,0);
        pose[j-1].at.set(side*5,22,8);
        pose[j].at.set(side*7,soleHeight(0),0);
        if(n>0){
          pose[j].at.z=(j===post?-.087:.22)/u;
          pose[j].at.y+=(j===post?.045:.09)/u;
        }
      }
      const catching=receive&&n>0&&t<=.05;
      transfer(pose,origin,1/rate,true,{running:n===0,heading:0,driving:false,
        catching,dribbling:n>0&&!catching,settling:!receive,speed:n?1:2.1});
      return pose;
    }
    const planted=draw(0)[post].at;
    let lift=0;
    for(let n=1;n/rate<=.12;n++){
      const pose=draw(n);
      assert.ok(pose[post].at.distanceTo(planted)*u<.012,'preserve the support through the turn');
      lift=Math.max(lift,(pose[swing].at.y-soleHeight(0))*u);
    }
    assert.ok(lift>.067,'leave the free leg enough room to come around');
  }
});

test('a partial tick between a closeout and a block preserves the plant',async()=>{
  const {createContestLaunch,rest,Joint,Vector3,gameAthlete,soleHeight,A}=await rig;
  for(const id of ['mina','malik'])for(const sign of [-1,1]){
    const b=gameAthlete(id),u=b.unit,foot=sign>0?Joint.LFoot:Joint.RFoot;
    function sample(parts){
      const contest=createContestLaunch(),actors=[{b},{b}];
      const p={index:0,team:0,actionPartner:1,vx:sign*4.3,vy:0,air:false};
      const q={index:1,team:1,actionId:A.ShotGather,z:0};
      let out;
      for(let n=0;n<=parts;n++){
        const f=n/parts,pose=rest(b);
        p.actionId=n===parts?A.Block:A.Closeout;
        p.z=f*.16;
        for(const j of [Joint.RFoot,Joint.LFoot]){
          const side=j===Joint.LFoot?1:-1;
          pose[j-2].at.set(5*side,37,0);
          pose[j-1].at.set(6*side,23,8);
          pose[j].at.set(7*side,soleHeight(0)+(j===foot?0:.13)/u,j===foot?5:-9);
        }
        actors[0].frame={pose,origin:new Vector3(sign*f*.086/u,p.z/u,0)};
        contest.apply({live:1+f/60,players:[p,q]},actors);
        const frame=actors[0].frame;
        out=frame.pose[foot].at.clone().add(frame.origin).multiplyScalar(u);
        if(n<parts)assert.ok(out.y-soleHeight(0)*u<.042,'extend through the shoe before leaving the floor');
      }
      return out;
    }
    const single=sample(1);
    for(const parts of [2,4])assert.ok(sample(parts).distanceTo(single)<.003);
  }
});

test('a retreating teammate only makes room for a closing path, and leaves the handler alone',async()=>{
  const {createDenyRoom,rest,Vector3,gameAthlete,A}=await rig;
  for(const sign of [-1,1])for(const id of ['mina','malik']){
    const room=createDenyRoom();
    const p={index:0,team:0,actionId:A.Idle,x:0,y:0,vx:0,vy:0};
    const q={index:1,team:0,actionId:A.Jog,x:sign*.77,y:0,vx:sign*4,vy:0};
    const handler={index:2,team:1,actionId:A.Dribble,x:3,y:0,vx:0,vy:0};
    const players=[p,q,handler],actors=[id,id==='mina'?'malik':'mina',id].map(key=>({b:gameAthlete(key)}));
    let live=1;
    function sample(){
      const raw=actors.map(({b},i)=>({pose:rest(b),origin:new Vector3(players[i].x/b.unit,0,0)}));
      for(const [i,a] of actors.entries())a.frame=raw[i];
      room.apply({players,live,owner:2},actors);
      live+=1/60;
      assert.equal(actors[2].frame,raw[2]);
      return (raw[0].origin.x-actors[0].frame.origin.x)*sign*actors[0].b.unit;
    }
    sample();
    assert.equal(Math.abs(sample()),0,'leaving');
    q.vx*=-1;
    q.vy=6;
    assert.equal(Math.abs(sample()),0,'passing wide');
    q.vy=0;
    for(let i=0;i<6;i++)sample();
    assert.ok(sample()>.1,'clear the other guard');
    room.reset();
    handler.team=0;
    sample();
    assert.equal(Math.abs(sample()),0,'no adjustment on offense');
  }
});

test('the grounded contest yields to a rising floater without moving the finish',async()=>{
  const {createDenyRoom,rest,Vector3,gameAthlete,A}=await rig;
  for(const sign of [-1,1])for(const id of ['mina','malik']){
    const room=createDenyRoom();
    const p={index:0,team:0,actionId:A.Contest,actionPartner:1,x:0,y:0,vx:0,vy:0,z:0};
    const q={index:1,team:1,actionId:A.Floater,x:sign*.71,y:0,vx:0,vy:0,z:0};
    const players=[p,q],actors=[id,id==='mina'?'malik':'mina'].map(key=>({b:gameAthlete(key)}));
    let live=1;
    function sample(){
      const raw=actors.map(({b},i)=>({pose:rest(b),origin:new Vector3(players[i].x/b.unit,players[i].z/b.unit,0)}));
      for(const [i,a] of actors.entries())a.frame=raw[i];
      room.apply({players,live,owner:1},actors);
      live+=1/60;
      assert.equal(actors[1].frame,raw[1]);
      return Math.abs(actors[0].frame.origin.x)*actors[0].b.unit;
    }
    sample();
    assert.equal(sample(),0);
    for(let i=1;i<=9;i++){q.z=i*.06;sample();}
    assert.ok(sample()>.165);
    p.z=.1;
    assert.equal(sample(),0,'the live block takes over');
  }
});


test('a lateral bump can carry the hips at zero listed speed',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight,ankleY,hipY}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,step=createStrideTransfer(b),origin=new Vector3();
    const front=side>0?Joint.LFoot:Joint.RFoot,back=side>0?Joint.RFoot:Joint.LFoot;
    let lift=0,landed=Infinity,left=false;
    for(let i=0;i*dt<.21;i++){
      const t=i*dt,pose=rest(b);
      origin.x=side*Math.min(.44,t*3.86)/u;
      for(const j of [front,back]){
        const sign=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(sign*5,ankleY+.814*(hipY-ankleY),0);
        pose[j-1].at.set(sign*10,23,8);
        const target=j===front?.22:-.31-Math.min(.075,t*2.3);
        pose[j].at.set(side*target/u,soleHeight(0),0);
      }
      step(pose,origin,dt,true,{speed:0,settling:true,running:true,driving:false,heading:0,dribbling:true});
      const low=j=>{
        const axis=new Vector3(0,0,1).applyQuaternion(pose[j].rotation);
        return (pose[j].at.y-soleHeight(-Math.asin(axis.y)))*u;
      };
      const a=low(front),bLow=low(back);
      assert.ok(Math.min(a,bLow)<.017,'keep a supporting shoe');
      if(a>.024)left=true;
      if(left&&a<.01)landed=Math.min(landed,t);
      lift=Math.max(lift,bLow);
    }
    assert.ok(landed<.11&&lift>.025,'take weight before the rear leg runs out of reach');
  }
});

test('a first dribble can start before the wide catch foot comes down',async()=>{
  const {createStrideTransfer,rest,Joint,Vector3,gameAthlete,soleHeight}=await rig;
  for(const id of ['mina','malik'])for(const side of [-1,1])for(const dt of [1/60]){
    const b=gameAthlete(id),u=b.unit,step=createStrideTransfer(b),origin=new Vector3();
    const front=side>0?Joint.LFoot:Joint.RFoot,back=side>0?Joint.RFoot:Joint.LFoot;
    function draw(n){
      const pose=rest(b);
      for(const j of [front,back]){
        const sign=j===Joint.LFoot?1:-1;
        pose[j-2].at.set(sign*5,38,0);
        pose[j-1].at.set(sign*7,22,10);
        const height=n?.08:j===front?.092:0;
        pose[j].at.set(sign*(n?.14:.32)/u,soleHeight(0)+height/u,(j===front?.23:-.23)/u);
      }
      step(pose,origin,dt,true,{speed:1.6,running:true,driving:false,heading:0,
        receiving:n===0?undefined:n===1?'plant':'follow'});
      return pose;
    }
    const mark=draw(0)[back].at.clone();
    let landed=false,free=false;
    for(let i=1;i*dt<.15;i++){
      origin.z+=1.6*dt/u;
      const pose=draw(i);
      if(!landed)assert.ok(pose[back].at.clone().add(origin).distanceTo(mark)*u<.01);
      const low=j=>(pose[j].at.y-soleHeight(0))*u;
      if(low(front)<.01)landed=true;
      if(landed&&low(back)>.03)free=true;
    }
    assert.ok(free,'drive off the new contact');
  }
});

test('a level turning dribble skim stays in recovery across a one-ulp sole difference',async()=>{
  const {createStrideTransfer,rest,gameAthlete,Vector3,Joint,soleHeight}=await rig;
  const b=gameAthlete('malik'),origin=new Vector3(),floor=soleHeight(0);
  // A .85 rig-unit skim at ankle height [4,8) has an operand ULP of 2^-50.
  const height=floor+.85,ulp=4*Number.EPSILON;
  for(const side of [-1,1])for(const hz of [60]){
    const j=side>0?Joint.LFoot:Joint.RFoot;
    function move(drop,dribbling=true){
      const transfer=createStrideTransfer(b);
      // Seed the shoe, turn across the mark, then observe the next recovery.
      for(let i=0;i<3;i++){
        const pose=rest(b);
        pose[j-2].at.set(5*side,42,0);
        pose[j-1].at.set(7*side,23,12);
        pose[j].at.set(side*(9+5*i/(hz*b.unit)),height-(i===1?drop:0),0);
        transfer(pose,origin,1/hz,true,{running:true,stepping:true,dribbling,heading:side,speed:2,driving:false});
        if(i===2)return [pose[j-1].at,pose[j].at];
      }
    }
    const level=move(0),rounded=move(ulp),landing=move(.001),offBall=move(ulp,false);
    for(const [i,point] of level.entries()){
      assert.deepEqual(rounded[i],point,'roundoff changed the knee or ankle');
      assert.ok(landing[i].distanceTo(point)>.1,'real descent must still land');
      assert.ok(offBall[i].distanceTo(point)>.1,'preserve the off-ball decision');
    }
  }
});

test('Euro score turn unloads the forefoot and returns to support at 60 Hz',async()=>{
  const {createStrideTransfer,rest,Vector3,Joint,soleHeight}=await rig;
  for(const side of [-1,1]){
    const body={unit:.02,hip:5,shoulder:9},transfer=createStrideTransfer(body);
    const j=side>0?Joint.LFoot:Joint.RFoot,other=side>0?Joint.RFoot:Joint.LFoot;
    const up=new Vector3(0,1,0),origin=new Vector3();
    let mark;
    for(let i=0;i<23;i++){
      const p=rest(body),shoe=p[j],yaw=side*Math.min(i,9)*.11;
      p[other].at.y=soleHeight(0)+(i<10?4:0);
      p[j-2].at.set(side*6,43,0);
      p[j-1].at.set(side*7,23,10);
      shoe.at.set(side*8,soleHeight(0)+(i>9&&i<17?4*Math.sin((i-9)*Math.PI/8):0),0);
      shoe.rotation.setFromAxisAngle(up,yaw);
      transfer(p,origin,1/60,true,{running:true,heading:yaw,driving:false,speed:1.6,walkOut:true});
      const axis=new Vector3(0,0,1).applyQuaternion(shoe.rotation);
      const gap=shoe.at.y-soleHeight(-Math.asin(axis.y));
      if(i===0)mark=shoe.at.clone();
      if(i>=2&&i<=9){
        assert.ok(axis.y>.03&&Math.abs(gap)<1e-5,'turn over heel without flat tread spin');
        assert.ok(shoe.at.distanceTo(mark)>.1,'ankle must travel around support');
      }
      if(i===13)assert.ok(gap>2,'let the next swing through');
      if(i>=17)assert.ok(Math.abs(gap)<1e-5,'no rebound after replant');
    }
  }
});
