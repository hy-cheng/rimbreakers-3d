const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPostTurn} from './actions/postTurn';
  export {createDriver} from './driver';
  export {gameAthlete} from './size';
  export {Joint} from '../toon/mesh';
  export {armJoint,legJoint,v} from '../toon/mesh';
  export {soleHeight} from '../toon/shoes';
  export {grip} from '../toon/grip';
  export {Quaternion} from 'three';`},bundle:true,platform:'node',write:false});
const api={};
new Function('module',code.outputFiles[0].text)(api);
const {createPostTurn,legJoint,armJoint,v,Quaternion,grip}=api.exports;

function entry(style,action=47){
  const run=createPostTurn(),s={owner:0,phase:1};
  const p={index:0,z:0,actionId:action,faceX:0,faceY:1,scoreStyle:style,actionAge:0,actionPhase:0,hold:0};
  const pose=Array.from({length:57},()=>({rotation:new Quaternion(),at:v()}));
  for(const side of [-1,1])pose[legJoint(side)+2].at.set(side*11,4,0);
  const sample=(dt=1/60,release)=>run(s,p,pose,dt,release);
  sample();
  p.actionId=35;
  return {sample,s,p,pose};
}

test('only a continuous styled post can enter or continue',()=>{
  for(const style of [undefined,0,3])assert.equal(entry(style).sample(),undefined);
  assert.equal(entry(4,33).sample(),undefined);
  const late=entry(4);
  late.p.actionAge=.1;
  assert.equal(late.sample(),undefined);
  for(const cut of [{blocked:true},{stop:{}},{owner:1},{phase:3},{ultimate:true}]){
    const {sample,s}=entry(4,49);
    assert.ok(sample());
    Object.assign(s,cut);
    assert.equal(sample(),undefined);
    Object.assign(s,{blocked:false,stop:null,owner:0,phase:1,ultimate:false});
    assert.equal(sample(),undefined);
  }
});

test('loaded support, free shoe, wrist arcs and release on both sides',()=>{
  for(const hz of [60,120,144])for(const dir of [-1,1])for(const hand of [-1,1]){
    const {sample,p,s,pose}=entry(4);
    const dt=1/hz;
    pose[armJoint(hand)+2].rotation.setFromAxisAngle(v(1),1.2);
    let loadedHeight,openHeight,setFingers;
    for(let i=1;i<=115*hz/60;i++){
      const t=i*60/hz,angle=dir*Math.PI*Math.min(1,t/27);
      p.faceX=Math.sin(angle); p.faceY=Math.cos(angle);
      p.hold=Math.min(27,t)/60;
      p.actionAge=Math.max(0,t-27)/60;
      p.actionPhase=Math.min(.5,p.actionAge/1.2);
      if(t>=63){s.phase=4;p.actionFlags=2;p.actionSpan=88/60;}
      const a=sample(dt,hz===60?.6:undefined);
      assert.equal(a.plant,dir);
      if(t===12){
        assert.ok(a.drop>5&&a.support.x*dir>10);
        const step=k=>a.step(k,v(),0,v(1),v(0,0,1));
        assert.ok(step(dir)===0&&step(-dir)>4);
      }
      // Isolate the body offset from game elevation. It must build on
      // the closing step and disappear by the high set.
      if(i===Math.round(35*hz/60))loadedHeight=a.seat(0);
      if(i===Math.round(44*hz/60))openHeight=a.seat(0);
      if(i===Math.round(62*hz/60)){
        assert.ok(openHeight>loadedHeight);
        assert.equal(a.seat(0),0);
      }
      if(t===115)assert.ok(a.drop===0&&a.lean===0);
      const chest=new Quaternion().setFromAxisAngle(v(0,1),angle);
      const ball=v(hand*6,22,18).applyQuaternion(chest);
      a.pocket(ball,v(),chest,hand);
      if(i===Math.round(27*hz/60))assert.equal(ball.y,-3);
      if(i===Math.round(62*hz/60))assert.equal(ball.y,22);
      const wrists=[];
      for(const side of [-1,1]){
        const q=pose[armJoint(side)+2].rotation;
        const arm={target:v(),normal:v(0,0,1),fingers:v(0,-1)};
        const root=v(side*10,5,0).applyQuaternion(chest);
        a.wrist(side,hand,arm,root,chest,ball,6);
        assert.ok(Math.abs(arm.normal.dot(arm.fingers))<1e-6);
        const before=q.clone();
        grip(pose,armJoint(side),arm.target.add(root),arm.fingers,arm.normal,.22,.76,
          t<63?{center:ball,radius:6}:undefined);
        assert.ok(q.angleTo(before)<=17*dt+1e-6);
        if(side===hand&&t>=16&&t<63){
          if(i===Math.round(54*hz/60))setFingers=arm.fingers.y;
          if(i===Math.round(62*hz/60)){
            // Begin rolling over the ball while the web is still seated.
            assert.ok(arm.normal.y>0);
            assert.ok(arm.fingers.y<setFingers);
          }
          const web=arm.target.clone().addScaledVector(arm.fingers,3.74);
          assert.ok(Math.abs(web.distanceTo(ball)-7.16)<.2);
        }
        wrists.push(arm.target);
      }
      assert.ok(pose.every(j=>Number.isFinite(j.at.lengthSq()+j.rotation.lengthSq())));
      if(t>=16&&t<63)assert.ok(wrists[0].distanceTo(wrists[1])>7);
    }
  }
});

test('late post gather locks the authored hand through release and hands back on exit',()=>{
  // Seed 1 slot 0 landmarks. Intermediate carry samples are probe inputs.
  for(const side of [-1,1]){
    const {sample,p,s}=entry(4);
    p.actionSide=side;
    p.hold=.45;
    p.actionAge=20/60;
    p.actionPhase=.4*p.actionAge/.55;
    const late=sample(1/60,.55);
    assert.ok(late);
    assert.equal(late.sweep,0);
    assert.equal(late.look,0);
    assert.equal(late.hand(side),-side);
    p.actionSide=0;
    for(let tick=366;tick<=406;tick++){
      if(tick>=378){
        s.phase=4;p.actionFlags=2;p.actionSpan=1.1;
        p.actionAge=35/60+(tick-378)/60;
        p.actionPhase=p.actionAge/p.actionSpan;
      }else{
        p.actionAge=(tick-345)/60;
        p.actionPhase=.4*p.actionAge/.55;
      }
      const a=sample(1/60,tick<378?.55:undefined);
      assert.equal(a.hand(tick%2?1:-1),-side);
      if(tick===377)assert.ok(a.lean>.98);
      if(tick===378)assert.ok(a.lean>.94);
      if(tick===406)assert.equal(a.lean,0);
    }
    p.actionId=33;
    assert.equal(sample(),undefined);
  }
});

test('short pivot follows facing, cold observation resumes only the gather, reset drops history',()=>{
  const {p,sample,pose,s}=entry(4);
  p.hold=.2;p.faceY=-1;p.actionSide=1;
  const short=sample();
  assert.equal(short.sweep,0);
  assert.equal(short.hand(1),-1);
  p.hold=.22;p.actionAge=.04;p.actionSide=-1;
  assert.equal(sample().hand(1),-1);
  assert.equal(sample(0),undefined);
  assert.equal(sample(),undefined);
  const cold=createPostTurn();
  assert.equal(cold(s,p,pose,0),undefined);
  const resumed=cold(s,p,pose,1/60);
  assert.equal(resumed.hand(-1),1);
  assert.equal(resumed.sweep,0);
  p.actionAge+=.2;
  p.actionPhase=p.actionAge/1.1;
  p.actionSide=1;
  assert.equal(cold(s,p,pose,.2).hand(-1),1);
  assert.equal(cold(s,p,pose,.321),undefined);
  assert.equal(cold(s,p,pose,1/60),undefined);
});

test('skipping positive pivot samples keeps a real hold without replaying footwork',()=>{
  const {p,sample}=entry(4);
  p.actionSide=-1;
  assert.equal(sample().hand(-1),1);
  p.hold=.15;p.actionAge=.03;p.actionPhase=.02;
  const a=sample();
  assert.equal(a.hand(-1),1);
  assert.equal(a.sweep,0);
  assert.equal(a.load,0);
});

test('T328 takeover to T378 free ball keeps the same side through T406',()=>{
  const {s,p,sample}=entry(4);
  // Exercise a short turn. Only the takeover and free clock landmarks are recorded.
  for(let t=328;t<=406;t++){
    const yaw=Math.PI*Math.min(1,(t-328)/15);
    p.faceX=Math.sin(yaw); p.faceY=Math.cos(yaw);
    p.hold=Math.min(15,t-328)/60;
    p.actionSide=t<343?1:0;
    p.actionAge=Math.max(0,t-343)/60;
    p.actionSpan=1.1;
    p.actionPhase=p.actionAge/p.actionSpan;
    if(t>=378){s.phase=4;p.actionFlags=2;}
    const a=sample(1/60,t<378?35/60:undefined);
    assert.equal(a.hand(t%2?-1:1),-1);
    if(t===343)assert.equal(a.sweep,0);
    if(t===378){
      assert.ok(Math.abs(p.actionPhase-.5303)<.0001);
      assert.ok(a.lean>.94);
    }
    if(t===406)assert.equal(a.lean,0);
  }
});

// Real driver, controlled inputs around the T328/T378/T406 post landmarks.
const {createDriver,gameAthlete,Joint}=api.exports;
function trace(style=4){
  const driver=createDriver(gameAthlete('malik'));
  const p={id:'malik',index:0,team:0,x:8,y:0,z:0,vx:0,vy:0,pose:'None',
    actionPartner:-1,actionSerial:1,air:0,stun:0,down:0,lay:0,crossAge:0,
    hand:-1,shotCue:0,dribble:0,dribblePhase:0,actionSpan:1.1};
  const s={players:[p],owner:0,team:0,courtLen:28,courtWid:15,rimInset:1.5,
    ballX:8,ballY:.23,ballZ:1,freeze:0,human:0};
  function at(t){
    const angle=Math.PI*Math.min(1,Math.max(0,(t-328)/15))-Math.PI/2;
    p.faceX=Math.sin(angle);p.faceY=Math.cos(angle);
    p.actionId=t<328?47:35;p.scoreStyle=t<328?0:style;
    p.actionSide=t<378?1:0;
    p.hold=Math.max(0,Math.min(15,t-328))/60;
    p.actionAge=Math.max(0,t-343)/60;p.actionPhase=p.actionAge/p.actionSpan;
    p.actionFlags=t>=378?2:0;s.phase=t>=378?4:1;s.live=t/60;
    return driver.sample(s,p);
  }
  return {at,reset:driver.reset};
}

function compare(a,b,limit,t){
  const error=Math.max(a.ball.distanceTo(b.ball),...[Joint.Head,Joint.RPalm,Joint.LPalm].flatMap(j=>[
    a.pose[j].at.distanceTo(b.pose[j].at),a.pose[j].rotation.angleTo(b.pose[j].rotation)]));
  assert.ok(error<limit,'T'+t+' pose or ball error '+error);
}

for(const reset of [true,false])test(reset?'post reset matches fresh gather':'backward seek matches fresh gather',()=>{
  const used=trace(),fresh=trace();
  for(let t=326;t<=406;t++)used.at(t);
  if(reset)used.reset();
  for(let t=355;t<=406;t++)compare(used.at(t),fresh.at(t),1e-5,t);
});

for(const style of [4,0])test('release across 79.9/80.1 ms, style '+style,()=>{
  const a=trace(style),b=trace(style);
  for(let t=326;t<=373;t++){a.at(t);b.at(t);}
  a.at(378-.0799*60);b.at(378-.0801*60);
  for(let t=378;t<=406;t++)compare(a.at(t),b.at(t),.15,t);
});

test('a forward seek beyond the driver window starts a fresh gather',()=>{
  const used=trace(),fresh=trace();
  for(let t=326;t<=343;t++)used.at(t);
  for(let t=364;t<=406;t++)compare(used.at(t),fresh.at(t),1e-5,t);
});

for(const side of [-1,1])test('post forefoot stays over its mark at 60, 120 and 144 Hz, side '+side,()=>{
  for(const hz of [60,120,144]){
    const {p,pose,sample}=entry(4);
    pose[legJoint(-side)+2].at.y+=2;
    // Recover the material contact from the actual sole at peak roll.
    // The ankle and the lowest sample can both travel as pitch changes.
    const {soleHeight}=api.exports;
    const roll=.23,eps=1e-6;
    const reach=(soleHeight(roll+eps)-soleHeight(roll-eps))/(2*eps);
    const depth=reach*Math.cos(roll)+soleHeight(roll)*Math.sin(roll);
    const height=soleHeight(roll)*Math.cos(roll)-reach*Math.sin(roll);
    let loaded=false;
    const root=v(),foot={at:v(),pin:v(),angle:0,pitch:0,rise:0};
    for(let i=0;i<=hz/4;i++){
      p.hold=i/hz;
      const yaw=side*Math.PI*4*p.hold;
      p.faceX=Math.sin(yaw);p.faceY=Math.cos(yaw);
      const move=sample(1/hz);
      assert.equal(move.plant,side);
      root.x=3*p.hold;
      move.sole(side,foot,root,0,yaw);
      const lever=depth*Math.cos(foot.pitch)-height*Math.sin(foot.pitch);
      if(Math.abs(foot.pitch-roll)<eps){
        loaded=true;
        const floor=foot.at.y-height*Math.cos(foot.pitch)-depth*Math.sin(foot.pitch);
        assert.ok(Math.abs(floor)<eps);
      }
      assert.ok(Math.abs(foot.at.x+root.x+Math.sin(foot.angle)*lever-side*11)<1e-5);
      assert.ok(Math.abs(foot.at.z+Math.cos(foot.angle)*lever-depth)<1e-5);
    }
    assert.ok(loaded);
  }
});

test('neither elbow folds abruptly on the first free frame',()=>{
  const driver=trace();
  function elbows(t){
    const {pose}=driver.at(t);
    return [-1,1].map(side=>{
      const j=armJoint(side),elbow=pose[j+1].at;
      return elbow.clone().sub(pose[j].at).angleTo(pose[j+2].at.clone().sub(elbow));
    });
  }
  for(let t=326;t<377;t++)driver.at(t);
  const held=elbows(377),free=elbows(378);
  for(let i=0;i<2;i++)assert.ok(Math.abs(held[i]-free[i])<.15);
});

test('the low return clears the loaded leg before crossing to the guide',()=>{
  for(const hz of [60,120,144])for(const hand of [-1,1]){
    const run=createPostTurn(),{s,p,pose}=entry(4);
    const dt=1/hz,origin=v(),previous=v(hand*24,-31,11);
    p.actionId=47;
    run(s,p,pose,dt);
    p.actionId=35;
    for(let i=0;i<=Math.round(.31*hz);i++){
      p.hold=i*dt;
      const chest=new Quaternion().setFromAxisAngle(v(0,1),-hand*p.hold*7);
      const move=run(s,p,pose,dt,.6,origin,previous);
      const ball=v();
      move.pocket(ball,v(),chest,hand);
      ball.applyQuaternion(chest.invert());
      if(p.hold<.065)assert.ok(hand*ball.x>22);
      if(p.hold>.10)assert.ok(ball.y>-6);
      if(p.hold>.27)assert.ok(hand*ball.x<5&&ball.z>17);
    }
    s.paused=true;
    assert.equal(run(s,p,pose,dt),undefined);
    s.paused=false;
    assert.equal(run(s,p,pose,dt),undefined);
  }
});

test('post socket accelerates out of the high set without moving the earlier pickup',()=>{
  for(const hand of [-1,1])for(const hz of [60,120,144]){
    const {p,sample}=entry(4);
    p.hold=.25;
    sample(1/hz);
    const set=v(hand*6,25,18),chest=new Quaternion();
    const pocket=(phase,lift)=>{
      p.z=lift;
      p.actionPhase=phase;
      p.actionAge=phase*1.1;
      const pose=sample(1/hz),ball=set.clone();
      pose.pocket(ball,v(),chest,hand);
      return ball;
    };
    assert.deepEqual(pocket(.38,.5),set);
    const a=pocket(.47,1),b=pocket(.49,1),c=pocket(.51,1);
    assert.ok(a.y<b.y&&b.y<c.y&&c.y<set.y);
    assert.ok(a.z<b.z&&b.z<c.z&&c.z<set.z);
    assert.ok(c.distanceTo(b)>b.distanceTo(a));
    assert.equal(c.x,set.x);
    assert.deepEqual(pocket(.52,0),set);
  }
});

test('invalid post clocks disarm the turn and cannot replay the held reach',()=>{
  for(const broken of [{actionAge:NaN},{actionAge:-1},{actionPhase:Infinity},
    {hold:NaN},{hold:-1},{actionSpan:Infinity},{actionSpan:0}]){
    const {p,s,sample}=entry(4);
    p.hold=.25;
    assert.ok(sample());
    s.phase=4;
    Object.assign(p,{actionFlags:2,actionAge:.6,actionPhase:.53,actionSpan:1.1},broken);
    assert.equal(sample(),undefined);
    Object.assign(p,{actionAge:.61,actionPhase:.54,actionSpan:1.1,hold:.25});
    assert.equal(sample(),undefined);
  }
});

test('post shield and wrist extension mirror across the shooting shoulder',()=>{
  for(const hz of [60,120,144])for(const hand of [-1,1]){
    const {sample,p,s}=entry(4);
    const dt=1/hz,chest=new Quaternion(),shoulder=v(10*hand,5,0);
    const arm={target:v(),normal:v(0,0,1),fingers:v(0,-1,0)};
    p.actionSide=-hand;
    p.hold=.25;
    p.actionSpan=1.1;
    assert.ok(sample(dt));
    const held=(phase,lift)=>{
      p.actionPhase=phase/2;p.actionAge=phase*.55;p.z=lift;
      const a=sample(dt,Infinity),ball=v(hand*6,25,18);
      a.pocket(ball,v(),chest,hand);
      return {a,ball};
    };
    const shoulderBall=held(.58,.2).ball;
    assert.ok(shoulderBall.x*hand>6);
    const high=held(.91,1).ball;
    assert.ok(high.z<held(.98,1).ball.z);
    for(let j=5;j>=0;j--){
      const {a,ball}=held(1.06-j*dt/.55,1);
      a.wrist(hand,hand,arm,shoulder,chest,ball,6);
    }
    const prior=arm.target.clone(),up=arm.normal.y;
    s.phase=4;p.actionFlags=2;p.actionPhase=.53;p.actionAge+=dt;
    const a=sample(dt);
    arm.fingers.set(0,-1,0);arm.normal.set(0,0,1);
    a.wrist(hand,hand,arm,shoulder,chest,v(),6);
    assert.ok(arm.target.y>prior.y);
    assert.ok(arm.target.distanceTo(prior)<=120*dt+1e-6);
    assert.ok(arm.target.length()<27.7);
    assert.ok(up>0&&arm.normal.y>0);
  }
});

test('descending post keeps both elbow planes through a replaced release span',()=>{
  for(const hz of [60,120,144])for(const hand of [-1,1]){
    const {sample,p,s}=entry(4),dt=1/hz,chest=new Quaternion();
    p.hold=.25;
    sample(dt);
    function arms(a,free){
      const ball=v(hand*5,32,12);
      a.pocket(ball,v(),chest,hand);
      return [hand,-hand].map(side=>{
        const arm={target:v(0,-15,5),pole:v(side,0,free?1:-1),normal:v(0,0,1),fingers:v(0,-1)};
        a.wrist(side,hand,arm,v(side*10,5,free?3:0),chest,ball,6);
        return arm;
      });
    }
    let held;
    for(const [age,z] of [[.68,1.28],[.88,.8],[.98,.42]]){
      Object.assign(p,{z,actionAge:age,actionPhase:age/1.1,air:true});
      held=arms(sample(dt,.6),false);
    }
    s.phase=4;
    Object.assign(p,{actionFlags:2,actionAge:p.actionAge+dt,actionSpan:1.86,hold:0,z:.34});
    const free=arms(sample(dt),true);
    for(const [i,arm] of free.entries()){
      assert.ok(arm.target.y>0&&arm.pole.z<0);
      assert.ok(arm.normal.angleTo(held[i].normal)<=17*dt+1e-6);
    }
    assert.ok(free[0].target.distanceTo(held[0].target)<=120*dt+1e-6);
    while(p.actionAge<1.65){
      p.actionAge+=dt;
      const hands=arms(sample(dt),true);
      if(p.actionAge>=1.65)for(const arm of hands)assert.equal(arm.target.y,-15);
    }
    s.blocked=true;
    assert.equal(sample(dt),undefined);
    s.blocked=false;
    assert.equal(sample(dt),undefined);
  }
});

// Synthetic driver probes. Vary the hand, scale, cadence and a small
// early elevation while measuring both soles in the delivered world pose.
function postSteps(id,side,hz,hop,launchAge=.27){
  const b=gameAthlete(id),driver=createDriver(b);
  const p={id,index:0,team:0,x:6,y:0,z:0,vx:0,vy:0,pose:'None',
    actionPartner:-1,actionSerial:1,air:0,stun:0,down:0,lay:0,crossAge:0,
    hand:side,shotCue:0,dribble:0,dribblePhase:0,actionSpan:1.1};
  const s={players:[p],owner:0,team:0,courtLen:24,courtWid:15,rimInset:1.5,
    ballX:6,ballY:.23*side,ballZ:1,freeze:0,human:0};
  const samples=[];
  for(let k=-Math.round(hz*.25);k<=Math.round(hz*1.5);k++){
    const t=k/hz,age=Math.max(0,t-.25),air=age-launchAge;
    const angle=side*Math.PI*(Math.max(0,Math.min((t+1/hz)/.25,1))-.5);
    const shot=age>=.6,flight=air>0&&air<.8;
    p.faceX=Math.sin(angle);p.faceY=Math.cos(angle);
    p.actionId=t<0?47:35;p.scoreStyle=t<0?0:4;
    p.actionSide=shot?0:side;p.hold=shot?0:Math.max(0,t);
    p.actionAge=age;p.actionPhase=age/1.1;p.actionSpan=shot?1.46:1.1;
    p.actionFlags=(shot?2:0)|(flight?8:0);
    p.z=flight?1.28*Math.sin(Math.PI*air/.8)**2:
      (hop&&age>0&&age<.16) ? .042*Math.sin(Math.PI*age/.16)**2:0;
    p.x=6-side*.55*Math.max(0,Math.min(1,(age-.14)/.32));
    s.phase=shot?4:1;s.live=1+t;
    const {pose,origin,contact}=driver.sample(s,p);
    if(t<0)continue;
    const clear=[-1,1].map(lane=>{
      const j=legJoint(lane),shoe=pose[j+2];
      for(const k of [j,j+1]){
        const length=pose[k].at.distanceTo(pose[k+1].at);
        assert.ok(Math.abs(length-(k===j?23:27.8))<1e-6,'fixed leg lengths');
      }
      const pitch=Math.asin(-v(0,0,1).applyQuaternion(shoe.rotation).y);
      return (origin.y+shoe.at.y-api.exports.soleHeight(pitch))*b.unit;
    });
    const j=legJoint(-side),extension=pose[j].at.distanceTo(pose[j+2].at)*b.unit;
    samples.push({extension,rootHeight:p.z,visual:p.z+origin.y*b.unit,
      flight,shot,contact,clear,hip:(origin.y+pose[Joint.Hip].at.y)*b.unit});
  }
  return samples;
}

for(const hop of [false,true])test('one receiving plant through post takeoff, early elevation '+hop,()=>{
  // Two millimetres covers outsole relief and the sub-frame toe roll.
  const onFloor=d=>d<=.002;
  for(const id of ['val','jade'])for(const side of [-1,1])for(const hz of [60,120,144]){
    const a=postSteps(id,side,hz,hop),pivot=side===1?1:0,receive=1-pivot;
    const firstAir=a.findIndex(x=>x.flight),release=a.findIndex(x=>x.shot);
    const loaded=a.slice(0,firstAir),swing=loaded.findIndex(x=>!onFloor(x.clear[receive]));
    const plant=loaded.findIndex((x,i)=>i>swing&&onFloor(x.clear[receive]));
    assert.ok(swing>=0&&plant>swing,'the receiving shoe must swing and settle');
    assert.ok(loaded.slice(swing,plant).every(x=>onFloor(x.clear[pivot])),'support through the turn');
    assert.ok(loaded.slice(plant).every(x=>onFloor(x.clear[receive])),'no second receiving step');
    const lifted=a.findIndex((x,i)=>i>=plant&&!onFloor(x.clear[pivot]));
    assert.ok(lifted>=plant&&lifted<firstAir,'unload the pivot before launch');
    assert.ok(a.slice(lifted,release).every(x=>!onFloor(x.clear[pivot])),'no pivot replant');
    assert.ok(loaded.at(-1).hip>loaded[plant].hip,'drive up from the catch');
    assert.ok(a.every(x=>x.clear.every(d=>d>=-.002)&&x.contact===!x.shot));
    const launch=a.findIndex((x,i)=>i>=plant&&!onFloor(x.clear[receive]));
    assert.ok(launch>=firstAir&&launch<release);
    assert.ok(a.slice(launch,release+1).every(x=>x.clear.every(d=>!onFloor(d))),'no return before release');
    const landed=a.findIndex((x,i)=>i>release&&x.clear.every(onFloor));
    assert.ok(landed>release&&a.slice(landed).every(x=>x.clear.every(onFloor)));
    assert.ok(a.slice(landed).some(x=>x.hip<a[landed].hip),'yield after touchdown');
  }
});

test('a stopped transfer cannot replay the receiving step',()=>{
  for(const cut of [{owner:1},{paused:true},{blocked:true},{stop:{}}]){
    const {sample,s,p}=entry(4);
    for(let i=1;i<=15;i++){
      p.hold=i/60;
      p.faceX=Math.sin(Math.PI*i/15);p.faceY=Math.cos(Math.PI*i/15);
      assert.ok(sample());
    }
    p.actionAge=.1;p.actionPhase=p.actionAge/1.1;
    assert.ok(sample());
    const before={...s};
    Object.assign(s,cut);
    assert.equal(sample(),undefined);
    for(const key of Object.keys(cut))delete s[key];
    Object.assign(s,before);
    assert.equal(sample(),undefined);
  }
});

test('a delayed post launch waits through the small pulse before folding the receiving leg',()=>{
  for(const id of ['val','jade'])for(const side of [-1,1])for(const hz of [60,120,144]){
    const a=postSteps(id,side,hz,true,.36),receiver=side===1?0:1;
    const lift=a.findIndex(x=>x.flight),release=a.findIndex(x=>x.shot);
    const loaded=a.slice(0,lift),swing=loaded.findIndex(x=>x.clear[receiver]>.002);
    const plant=loaded.findIndex((x,i)=>i>swing&&x.clear[receiver]<=.002);
    assert.ok(swing>=0&&plant>swing);
    assert.ok(loaded.every(x=>Math.min(...x.clear)<=.002),'no jump during the early pulse');
    assert.ok(loaded.slice(plant).every(x=>Math.abs(x.clear[receiver])<=.002));
    // At toe-off the first increment of knee flexion should continue
    // the preceding motion without spending the full aerial tuck.
    const first=a[lift],prior=a[lift-1],change=Math.abs(prior.extension-a[lift-2].extension);
    assert.ok(first.clear[receiver]<=first.visual+first.rootHeight+.002,'no premature aerial tuck');
    assert.ok(prior.extension-first.extension<=change+first.visual+.002);
    assert.ok(a.slice(lift,release+1).every(x=>x.clear.every(d=>d>0)),'no pre-release return');
  }
});

test('crowded receiving turn opens low before advancing to the catch',()=>{
  const {soleHeight}=api.exports;
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const {sample,p,pose}=entry(4);
    // Put the support toe near the receiving mark. The free ankle
    // starts on the centre line, with the pressure on the +Z side.
    pose[legJoint(side)+2].at.set(side*12,soleHeight(0),-7);
    pose[legJoint(-side)+2].at.y=soleHeight(0)+2;
    let caught=false;
    for(let i=1;i<=Math.ceil(.34*hz);i++){
      const t=i/hz,turn=Math.min(1,t/.25),yaw=side*Math.PI*turn;
      p.hold=Math.min(t,.25);p.actionAge=Math.max(0,t-.25);p.actionPhase=p.actionAge/1.1;
      p.faceX=Math.sin(yaw);p.faceY=Math.cos(yaw);
      const action=sample(1/hz);
      const [pivot,free]=[side,-side].map(lane=>{
        const shoe={at:v(),rise:0,pin:v(),pitch:0,angle:0};
        action.sole(lane,shoe,v(),0,yaw);
        const clear=shoe.at.y-soleHeight(shoe.pitch);
        assert.ok(clear>=-1e-6);
        return {at:shoe.at.setY(0),clear};
      });
      // Clear the other ankle by at least the width of the two cuffs.
      assert.ok(free.at.distanceTo(pivot.at)>6);
      if(turn>=.25&&turn<=.4){
        assert.ok(free.at.z<0,'open away from pressure first');
        assert.ok(free.clear<soleHeight(0),'stay below ankle height');
      }
      if(caught)assert.ok(free.clear<1e-6,'one catch only');
      else if(free.clear<1e-6){
        assert.ok(turn===1&&free.at.z>0,'settle beyond the turn');
        caught=true;
      }else assert.ok(pivot.clear<1e-6,'maintain support');
    }
    assert.ok(caught);
  }
});

test('a compressed ascent extends the receiving leg through the first increments of lift',()=>{
  // Compare foot and root in rig space. Their shared visual offset cancels.
  for(const id of ['val','jade'])for(const side of [-1,1]){
    const {unit}=gameAthlete(id),run=createPostTurn();
    const {p,s,pose}=entry(4);
    const sample=()=>run(s,p,pose,1/60,undefined,v(),undefined,unit);
    p.actionId=47;
    sample();
    p.actionId=35;
    for(let i=1;i<=15;i++){
      p.hold=i/60;
      p.faceX=Math.sin(side*Math.PI*i/15);
      p.faceY=Math.cos(side*Math.PI*i/15);
      assert.ok(sample());
    }
    for(let i=1;i<=23;i++){
      p.actionAge=i/60;
      p.actionPhase=p.actionAge/1.1;
      p.z=i<=21?0:i===22?.065:.23;
      const action=sample();
      const shoe={at:v(),pin:v(),angle:0,pitch:0,rise:0};
      action.sole(-action.plant,shoe,v(),p.z/unit,side*Math.PI);
      const relative=shoe.at.y-api.exports.soleHeight(shoe.pitch)-p.z/unit;
      if(p.z>0)assert.ok(relative<0,'the receiving sole should still trail the rising root');
      else if(i>=5)assert.ok(Math.abs(relative)<1e-6,'remain planted until lift');
    }
  }
});

test('an advanced pivot carries rib lead and retains knee reach through the inside turn',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    function turn(depth){
      const {p,s,pose,sample}=entry(4),dt=1/hz;
      pose[legJoint(side)+2].at.set(11*side,4,-depth);
      pose[legJoint(-side)+2].at.y+=3;
      const first=sample(dt);
      assert.equal(first.plant,side);
      for(let k=1;k<=hz/4;k++){
        p.hold=k*dt;
        const face=-side*Math.PI*Math.min(1,p.hold*4);
        p.faceX=Math.sin(face);p.faceY=Math.cos(face);
        sample(dt);
      }
      const gather=fraction=>{
        p.actionAge=.6*fraction;p.actionPhase=fraction/2;
        const body=sample(dt,.6);
        return [body.twist,body.seat(50)];
      };
      const out=[first.twist,gather(.1),gather(.46),gather(.95)];
      s.paused=true;
      assert.equal(sample(dt),undefined);
      return out;
    }
    const wide=turn(26),near=turn(0);
    assert.equal(wide[0],near[0]);
    assert.ok((wide[1][0]-near[1][0])*side<0);
    assert.ok(wide[2][1]<near[2][1]&&wide[2][1]>wide[1][1]);
    assert.deepEqual(wide[3],near[3]);
  }
});

test('a grounded post exit hands support to the passing shoe before the old toe lifts',()=>{
  const {soleHeight}=api.exports;
  for(const side of [-1,1])for(const hz of [60,120,144])for(const id of ['jade','val']){
    const {unit}=gameAthlete(id),run=createPostTurn(),dt=1/hz;
    const {p,s,pose}=entry(4),root=v();
    const sample=()=>run(s,p,pose,dt,undefined,root,undefined,unit);
    p.actionId=47;
    sample();
    p.actionId=35;
    p.hold=.2;
    sample();
    p.actionAge=.6;p.actionPhase=.55;
    sample();
    s.phase=4;p.actionFlags=2;p.actionSpan=1.5;p.z=.2;
    sample();
    p.z=0;p.actionAge+=dt;
    assert.ok(!sample().stance);
    p.vx=0;p.vy=2;p.x=0;
    const loaded=pose[legJoint(side)+2],passing=pose[legJoint(-side)+2];
    loaded.at.set(side*12,soleHeight(0),-7);
    passing.at.set(-side*7,soleHeight(0)+7,1);
    let caught=false,left=false,mark;
    for(let walk=7;walk<40;walk+=p.vy*dt/unit){
      p.y=root.z*unit+p.vy*dt;p.actionAge+=dt;
      const action=sample();
      root.z=p.y/unit;
      if(!action.stance)break;
      const solve=(sign,rise)=>{
        const shoe={at:v(sign*7,0,sign===side?-17:15),pin:v(),rise,pitch:0,angle:0};
        action.step(sign,shoe.at,rise,v(1),v(0,0,1));
        action.sole(sign,shoe,root,0,0);
        assert.ok(Math.abs(shoe.at.y-soleHeight(shoe.pitch)-shoe.rise)<1e-6);
        return shoe;
      };
      const old=solve(side,3),next=solve(-side,6);
      if(next.rise===0){
        caught=true;
        const world=next.at.clone().add(root);
        mark??=world;
        assert.ok(mark.distanceTo(world)<1e-6);
      }
      if(old.rise>0)left=true;
      if(left)assert.ok(caught&&old.rise>0);
      assert.equal(Math.min(old.rise,next.rise),0);
    }
    assert.ok(caught&&left);
    s.paused=true;
    assert.equal(sample(),undefined);
  }
});

// Controlled trailing-leg exit. Measure the
// braking windows from touchdown at every sample rate.
function recoveryStride(id,side,hz,brake,reset=false){
  const b=gameAthlete(id),driver=createDriver(b);
  const p={id,index:0,team:0,x:6,y:0,z:0,vx:0,vy:0,pose:'None',
    actionPartner:-1,actionSerial:1,air:0,stun:0,down:0,lay:0,crossAge:0,
    hand:side,shotCue:0,dribble:0,dribblePhase:0,actionSpan:1.1};
  const s={players:[p],owner:0,team:0,courtLen:24,courtWid:15,rimInset:1.5,
    ballX:6,ballY:.23*side,ballZ:1,freeze:0,human:0};
  const samples=[];
  for(let k=-Math.round(hz*.25);k<=Math.round(hz*3);k++){
    const t=k/hz,age=Math.max(0,t-.25),air=age-.27;
    const angle=side*Math.PI*(Math.max(0,Math.min((t+1/hz)/.25,1))-.5);
    const shot=age>=.6,flight=air>0&&air<.8;
    p.faceX=Math.sin(angle);p.faceY=Math.cos(angle);
    p.actionId=t<0?47:35;p.scoreStyle=t<0?0:4;
    p.actionSide=shot?0:side;p.hold=shot?0:Math.max(0,t);
    p.actionAge=age;p.actionPhase=age/1.1;p.actionSpan=shot?1.46:1.1;
    p.actionFlags=(shot?2:0)|(flight?8:0);
    p.z=flight?1.28*Math.sin(Math.PI*air/.8)**2:
      0;
    p.x=6-side*.55*Math.max(0,Math.min(1,(age-.14)/.32));
    s.phase=shot?4:1;s.live=1+t;
    const travel=Math.max(0,air-.8),drive=Math.min(brake,travel);
    const stop=Math.min(travel-drive,.9*drive);
    p.vx=side*(9*drive-10*stop);
    p.x+=side*(4.5*drive*drive+9*drive*stop-5*stop*stop);
    if(travel>=brake){
      const moving=Math.abs(p.vx)>1e-6;
      p.actionId=moving?65:0;p.actionFlags=0;p.scoreStyle=0;
      p.actionAge=travel-brake-stop*(moving?0:1);
      p.actionPhase=p.actionAge/1.16;p.actionSpan=1.16;s.phase=0;
      if(reset){
        driver.reset();
        const a=driver.sample(s,p),b0=createDriver(b).sample(s,p);
        for(const leg of [-1,1])for(let k=0;k<3;k++){
          const i=legJoint(leg)+k;
          assert.ok(a.pose[i].at.distanceTo(b0.pose[i].at)<1e-6);
        }
        return;
      }
    }
    const {pose,origin}=driver.sample(s,p);
    if(flight&&air>.3&&air<.5){
      for(const sign of [-1,1])assert.ok(pose[legJoint(sign)+2].at.y>api.exports.soleHeight(0));
    }
    if(air<.8)continue;
    const feet=[side,-side].map(sign=>{
      const j=legJoint(sign),shoe=pose[j+2];
      const pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
      return {gap:(shoe.at.y-api.exports.soleHeight(pitch))*b.unit,
        at:shoe.at.clone().add(origin).multiplyScalar(b.unit),
        knee:pose[j+1].at.clone().add(origin).multiplyScalar(b.unit)};
    });
    samples.push({travel,feet});
  }
  return samples;
}

test('recovery fixtures resolve the recorded simulation aliases and fitted scale',()=>{
  // These measurements come from the six-player startup body records.
  // A missing simulator alias silently resolves to the default athlete.
  for(const [alias,hero,inches,size,unit] of [
    ['mina_takahashi','mina',66,'small',.0181185312],
    ['val_kovacs','val',76,'medium',.02162048],
    ['nour_el_sayed','jade',70,'small',.019216624],
  ]){
    const b=gameAthlete(alias);
    assert.equal(b.id,hero,alias);
    assert.equal(b.size,size,alias);
    assert.ok(Math.abs(b.unit-unit)<1e-9,alias+' fitted unit');
    assert.ok(Math.abs(b.height-100*unit)<1e-7,alias+' fitted height');
    assert.ok(Math.abs(b.height/(1.12*(size==='small'?.965:1)*.0254)-inches)<1e-5);
  }
  assert.equal(gameAthlete('malik').id,'malik');
});

test('post recovery keeps a load-bearing sole across the first step and interrupted stride',()=>{
  // 17 and 19 native intervals after landing bracket the observed
  // acceleration and braking cases. The third path travels farther.
  for(const id of ['malik','mina_takahashi','val_kovacs','nour_el_sayed'])for(const hz of [60,120,144]){
    for(const side of [-1,1])for(const brake of [17/60,19/60,.38]){
      const path=recoveryStride(id,side,hz,brake);
      const label=[id,hz,side,brake].join('/');
      const support=new Set();
      for(let i=1;i<path.length;i++){
        const {travel,feet}=path[i];
        if(travel<.19)continue;
        const low=Math.min(...feet.map(f=>f.gap));
        if(travel<=brake+.45)assert.ok(Math.abs(low)<.001,label+' support');
        feet.forEach((f,k)=>{
          if(f.gap<.001&&feet[1-k].gap>.01)support.add(k);
          const prev=path[i-1].feet[k];
          for(const joint of ['at','knee']){
            // Guard the one-sample relocation, not a target gait speed.
            const distance=f[joint].distanceTo(prev[joint]);
            assert.ok(distance*hz<12,label+' '+joint+' continuity');
            if(travel>1.52)assert.ok(distance<.001,label+' idle drift');
          }
          if(travel>1.52)assert.ok(Math.abs(f.gap)<.001,label+' idle contact');
        });
      }
      assert.equal(support.size,2,label+' transfer');
    }
  }
});

test('reset during post recovery clears the rolling pin and the returning leg',()=>{
  for(const side of [-1,1])recoveryStride('malik',side,60,19/60,true);
});
