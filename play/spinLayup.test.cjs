const test=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {Vector3:V,Quaternion:Q}=require('three');
const code=buildSync({entryPoints:[require.resolve('./actions/spinLayup.ts')],
  bundle:true,platform:'node',external:['three'],write:false}).outputFiles[0].text;
const mod={};
new Function('module','require',code)(mod,require);
const {spinLayup,createSpinPlant}=mod.exports;
const state={phase:1,owner:0};
const p={index:0,actionSide:1,actionId:39,scoreStyle:2,actionPhase:.15};

test('ordinary and interrupted scoops stay out',()=>{
  for(const x of [{scoreStyle:undefined},{scoreStyle:0},{scoreStyle:1},{actionId:36},
    {actionSide:0},{actionFlags:2},{down:1},{stun:1}])
    assert.equal(spinLayup(state,{...p,...x},-1,0,0),undefined);
  for(const x of [{stop:{}},{blocked:true},{owner:1},{phase:5},{ultimate:true}])
    assert.equal(spinLayup({...state,...x},p,-1,0,0),undefined);
});

for(const h of [-1,1])for(const hz of [60,120])test('spin '+h+' at '+hz,()=>{
  let last=0,prior,release;
  for(let i=1;i<=.89*hz;i++){
    const age=i/hz,t=age/1.12,held=age<37/60;
    const u=Math.max(0,(age-.30)/(37/60-.30));
    const fall=Math.max(0,(age-37/60)/Math.sqrt(1.24/9.81));
    const z=.62*(held?Math.sin(u*Math.PI/2):1-fall*fall*(3-2*fall));
    const jump=z/.02;
    const m=spinLayup({...state,phase:held?1:4},{...p,actionSide:-h,actionPhase:t,
      lay:held?.18*Math.min(1,age/.30)+.20*u:0,z,actionFlags:held?0:2},h,jump,age-.60);
    const angle=m.belt*h;
    assert.ok(angle>=last&&angle-last<32/hz);
    last=angle;
    const foot=new V(-h*8,4,3),old=foot.clone();
    m.step(-h,foot,new V(),0,jump);
    if(!jump)assert.ok(foot.equals(old));
    if(t>.35&&t<.46){
      const knee=new V();
      m.step(h,knee,new V(),0,jump);
      assert.ok(knee.y>foot.y+9&&h*(m.spot-m.ribs)>0);
    }
    if(!held)assert.ok(Math.abs(angle-2*Math.PI)<1e-6);
    if(t<.12)continue;
    const q=new Q().setFromAxisAngle(new V(0,1,0),m.ribs);
    const a={target:new V(0,-19,8),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
    const ball=new V(),root=new V(h*10,0,0).applyQuaternion(q);
    m.socket(ball,root,q,7);
    m.arm(h,root,q,ball,7,a,new V());
    // The finishing hand opens during the carry. Check the opposite
    // wrist until the second gather puts the ball on the finishing hand.
    if(held&&m.guide===1&&m.weight===1&&m.ground===1){
      const other=new V(-h*10,0,0).applyQuaternion(q);
      const support={target:new V(),normal:new V(h,0,0),fingers:new V(0,-1,0)};
      m.arm(-h,other,q,ball,7,support,new V());
      const goal=ball.clone().sub(other).addScaledVector(support.fingers,-4)
        .addScaledVector(support.normal,-8.2).clampLength(0,27.83);
      assert.ok(goal.distanceTo(support.target)<1e-6);
    }
    if(held&&m.guide<1)assert.ok(ball.sub(root).sub(a.target).addScaledVector(a.fingers,-4)
      .addScaledVector(a.normal,-8.2).length()<1e-6);
    if(prior)assert.ok(prior.angleTo(a.fingers)<40/hz);
    prior=a.fingers;
    const elbow=Math.acos((14.25**2+13.65**2-a.target.lengthSq())/(2*14.25*13.65));
    if(held)release=elbow;
    else if(age<=42/60)assert.ok(elbow>=release&&elbow<Math.PI);
  }
});

test('reverse clocks share the same plant, launch, last palm and recovery',()=>{
  for(const h of [-1,1])for(const lift of [6,15,18])for(const release of [37,38]){
    let previous=0,last;
    for(let tick=1;tick<=release+32;tick++){
      const held=tick<release,u=Math.max(0,(tick-lift)/(release-lift));
      const elapsed=Math.max(0,tick-release)/60;
      const fall=Math.min(1,elapsed/Math.sqrt(1.24/9.81));
      const z=.62*(held?Math.sin(u*Math.PI/2):1-fall*fall*(3-2*fall));
      const sample=phase=>spinLayup({...state,phase:held?1:4,playElapsed:elapsed},
        {...p,actionSide:-h,actionPhase:phase,actionAge:phase*.88,actionSpan:.88,
          lay:held?.18*Math.min(1,tick/lift)+.20*u:0,z,actionFlags:held?0:2},h,z/.02,Infinity);
      const m=sample(.441499*Math.min(1,tick/release)**2),other=sample(.71*tick/release);
      const short=sample(.32*Math.min(1,tick/release));
      assert.equal(short?.belt,m?.belt);
      if(tick===release+32){assert.equal(m,undefined);continue;}
      const angle=h*m.belt;
      assert.ok(angle>=previous&&angle-previous<.54);
      previous=angle;
      assert.deepEqual([m.belt,m.feet,m.open,m.curl],[other.belt,other.feet,other.open,other.curl]);
      if(tick<=lift)assert.ok(angle<=.141);
      if(tick>=release)assert.ok(angle===2*Math.PI&&m.open===1);
      const a={target:new V(0,-20,5),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
      const ball=new V(),root=new V(h*10,0,0),q=new Q();
      if(held)m.socket(ball,root,q,7);
      m.arm(h,root,q,ball,7,a,new V());
      // The elbow opens through release. The wrist is still climbing.
      if(tick===release)assert.ok(a.target.length()>last.length()&&a.target.y>last.y);
      if(held&&tick>=release-4)assert.ok(a.target.y>last.y);
      last=a.target;
    }
  }
});

test('plant history is discarded on a seek or interruption',()=>{
  const plant=createSpinPlant(),origin=new V();
  for(const side of [-1,1]){
    const shoe={at:new V(side*8,4.3,16),rotation:new Q()};
    const other={at:new V(-side*8,15,-10),rotation:new Q()};
    const joints=[];
    joints[side===1?14:7]=shoe;
    joints[side===1?7:14]=other;
    const player={...p,actionSerial:7,faceX:0,faceY:1,lay:.02,z:0};
    plant.capture(player,joints,origin,false);
    assert.equal(plant.support(side),side);
    for(const hz of [60,120]){
      for(let i=0;i<=hz/30;i++){
        const root=new V(0,0,20+i*300/hz);
        const at=plant.plant(side,root,0,.7+i*9/hz);
        assert.ok(at.add(root).distanceTo(shoe.at)<1e-8);
      }
    }
    plant.capture(player,joints,origin,true);
    assert.equal(plant.plant(side,origin,0,1),undefined);
    plant.capture(player,joints,origin,false);
    plant.capture({...player,actionId:0},joints,origin,false);
    assert.equal(plant.plant(side,origin,0,1),undefined);
  }
});

// Optional, private six-slot driver recordings. Use the recorded state and
// clocks verbatim. The complete stage replay is a separate integration check.
const tapeDir=process.env.RB_SPIN_TAPES;
test('recorded spin handoff keeps the carry, regather and upward release',{skip:!tapeDir},()=>{
  const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
  const tapes=fs.readdirSync(tapeDir).filter(name=>name.endsWith('-driver.json.gz'));
  assert.ok(tapes.length);
  for(const name of tapes){
    const d=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(tapeDir,name))));
    assert.equal(d.fps,60);
    assert.ok(!d.synthetic&&d.rows[0].i<=0);
    let wide=false,joined=false,last,prior,complete=false;
    for(const {i,state:s} of d.rows){
      assert.equal(s.players.length,6);
      const p=s.players[d.slot],h=-p.actionSide;
      if(i<d.entry||i>d.release)continue;
      const move=spinLayup(s,p,h,p.z/d.bodies[d.slot].unit,Infinity);
      assert.ok(move);
      const root=new V(h*d.bodies[d.slot].shoulder,0,0),q=new Q(),ball=new V();
      const arm={target:new V(),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
      const r=d.rows[0].radius/d.bodies[d.slot].unit;
      if(i<d.release)move.socket(ball,root,q,r);
      move.arm(h,root,q,ball,r,arm,new V());
      const gap=ball.clone().sub(root).sub(arm.target)
        .addScaledVector(arm.fingers,-4).addScaledVector(arm.normal,-r-1.2).length();
      if(p.z>0&&move.guide===1&&gap>2*r){
        wide=true;
        // When the opposite hand carries alone, the palm socket must
        // actually fit the available arm length, even on a narrow chest.
        const other=root.clone().negate();
        const support={target:new V(),normal:new V(h,0,0),fingers:new V(0,-1,0)};
        move.arm(-h,other,q,ball,r,support,new V());
        const wrist=other.add(support.target);
        const center=wrist.clone().addScaledVector(support.fingers,4)
          .addScaledVector(support.normal,r+1.2);
        assert.ok(center.distanceTo(ball)<1e-6,name+' unreachable grip '+i);
        assert.ok(wrist.z<ball.z,name+' wrist ahead of ball '+i);
      }
      if(wide&&move.guide===1&&gap<1e-6)joined=true;
      if(i===d.release){
        assert.ok(joined&&move.guide===0);
        assert.ok(arm.target.y>last.y&&last.y>prior.y);
        assert.ok(Math.abs(move.belt-h*2*Math.PI)<1e-6);
        complete=true;
      }
      prior=last;last=arm.target;
    }
    assert.ok(complete);
  }
});

test('recorded spin retains its heading through touchdown and yields on exit',{skip:!tapeDir},()=>{
  const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
  const tapes=fs.readdirSync(tapeDir).filter(name=>name.endsWith('-driver.json.gz'));
  assert.ok(tapes.length);
  for(const name of tapes){
    const d=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(tapeDir,name))));
    const unit=d.bodies[d.slot].unit;
    let hand,weight=1,landed=false,exited=false;
    for(const {i,state:s} of d.rows){
      if(i<d.release)continue;
      const p=s.players[d.slot];
      if(i===d.release)hand=-p.actionSide;
      const move=spinLayup(s,p,hand,p.z/unit,Infinity);
      if(p.actionId!==d.enums.EWebAction.ScoopLayup){
        assert.equal(move,undefined);
        exited=true;
        break;
      }
      assert.ok(move&&move.weight<=weight);
      if(i===d.landing){
        assert.equal(move.weight,1);
        assert.ok(move.absorb>0);
        landed=true;
      }
      weight=move.weight;
    }
    assert.ok(landed&&weight<1&&exited,name);
  }
});

test('the open Spin hand follows the forearm while the opposite hand carries',()=>{
  for(const h of [-1,1])for(const r of [6.6,7.8]){
    const move=spinLayup(state,{...p,actionSide:-h,lay:.18,z:0},h,0,0);
    const q=new Q().setFromAxisAngle(new V(0,1,0),move.ribs);
    const root=new V(h*10,0,0).applyQuaternion(q),ball=new V();
    move.socket(ball,root,q,r);
    const arm={target:new V(),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
    const pole=new V(),before=ball.clone();
    move.arm(h,root,q,ball,r,arm,pole);
    const d=arm.target.length(),axis=arm.target.clone().normalize();
    const along=(14.25**2-13.65**2+d*d)/(2*d);
    const elbow=pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      .multiplyScalar(Math.sqrt(14.25**2-along**2)).addScaledVector(axis,along);
    assert.ok(arm.fingers.angleTo(arm.target.clone().sub(elbow))<Math.PI/5);
    assert.ok(Math.abs(arm.normal.dot(arm.fingers))<1e-7);
    assert.deepEqual(ball,before);
  }
});

test('a raised heel preserves the incoming forefoot through compression and push',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144])for(const unit of [.017,.0205,.022]){
    const plant=createSpinPlant(),joints=[],origin=new V();
    const heading=new Q().setFromAxisAngle(new V(0,1,0),side*.08);
    const rotation=heading.clone().multiply(new Q().setFromAxisAngle(new V(1,0,0),.12));
    const toe=new V(0,-4.3,7.36),pin=new V(side*8,0,16);
    const shoe={at:pin.clone().sub(toe.clone().applyQuaternion(rotation)),rotation};
    joints[side===1?14:7]=shoe;
    joints[side===1?7:14]={at:new V(-side*8,17,-8),rotation:new Q()};
    plant.capture({...p,actionSerial:1,faceX:0,faceY:1,lay:.01,z:0},joints,origin,false);
    for(let i=1;i<=Math.ceil(.12*hz);i++){
      const g=Math.min(1,i/(hz*.12)),root=new V(0,0,g*.56/unit);
      const at=plant.plant(side,root,0,g),q=new Q();
      plant.push(side,at,g);
      plant.roll(side,q,g,0);
      const world=at.clone().add(root).add(toe.clone().applyQuaternion(q));
      assert.ok(Math.hypot(world.x-pin.x,world.z-pin.z)<1e-6);
      assert.ok(world.y>=-1e-6);
      if(g===1)assert.ok(at.y>7);
    }
  }
});

test('recorded Spin accelerates the pelvis through lift and peaks during the fold',{skip:!tapeDir},()=>{
  const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
  const tapes=fs.readdirSync(tapeDir).filter(name=>name.endsWith('-driver.json.gz'));
  assert.ok(tapes.length);
  for(const name of tapes){
    const d=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(tapeDir,name))));
    assert.equal(d.fps,60);
    assert.ok(!d.synthetic&&d.rows[0].i<=0);
    const steps=[];
    for(const {i,state:s} of d.rows){
      if(i<d.entry||i>=d.release)continue;
      const p=s.players[d.slot],h=-p.actionSide;
      const move=spinLayup(s,p,h,p.z/d.bodies[d.slot].unit,Infinity);
      steps.push({yaw:h*move.belt,air:p.z>0,tuck:move.tuck,open:move.open});
    }
    const up=steps.findIndex(x=>x.air);
    assert.ok(up>=3);
    const speed=steps.map((x,i)=>i?x.yaw-steps[i-1].yaw:0);
    assert.ok(speed[up-1]>speed[up-2]&&speed[up]>speed[up-1],name);
    const peak=speed.indexOf(Math.max(...speed));
    assert.ok(steps[peak].tuck>0&&steps[peak].open===0,name);
    for(let i=peak+1;i<speed.length;i++)assert.ok(speed[i]<=speed[i-1]+1e-9,name);
  }
});

test('the Spin post keeps absorbing after touchdown and unloads once before exit',()=>{
  for(const h of [-1,1])for(const hz of [60,120,144]){
    const shot={...state,phase:4},actor={...p,actionSide:-h,actionFlags:2,z:0};
    const sample=playElapsed=>spinLayup({...shot,playElapsed},actor,h,0,Infinity);
    const ground=Math.sqrt(1.24/9.81);
    let peak=0,peakTime=0,prior=0;
    for(let i=0;i<=hz/2;i++){
      const elapsed=i/hz,{absorb}=sample(elapsed);
      if(absorb>peak){
        assert.equal(prior,peak);
        peak=absorb;
        peakTime=elapsed;
      }else assert.ok(absorb<=prior);
      prior=absorb;
    }
    assert.ok(sample(ground).absorb>0);
    assert.ok(peakTime>ground && peak>sample(ground+.025).absorb);
    assert.ok(prior<.1);
    assert.equal(spinLayup({...shot,playElapsed:peakTime,blocked:true},actor,h,0,Infinity),undefined);
    assert.equal(sample(peakTime).absorb,peak);
  }
});

test('approach momentum transfers turns to the plant without changing release',()=>{
  for(const h of [-1,1]){
    function sample(speed,lay,z=0){
      return spinLayup(state,{...p,actionSide:-h,lay,z,vx:speed,vy:0,faceX:1,faceY:0},h,z/.02,0);
    }
    const still=sample(0,.18),run=sample(4,.18);
    assert.ok(h*run.belt>h*still.ribs);
    assert.ok(h*run.ribs>h*run.belt);
    assert.equal(run.feet,still.feet);
    let last=0;
    for(let i=1;i<=6;i++){
      const m=sample(4,.18*i/6);
      assert.ok(m.belt*h>last);
      last=m.belt*h;
    }
    for(const key of ['belt','ribs','spot','feet'])
      assert.equal(sample(4,.38,.62)[key],sample(0,.38,.62)[key]);
  }
});

test('only the arm trailing behind its shoulder needs extra recovery room',()=>{
  for(const h of [-1,1]){
    const plant=createSpinPlant(),pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const player={...p,actionSide:-h,faceX:0,faceY:1,lay:.01,z:0,actionSerial:1};
    const wrist=pose[h===1?17:10].at;
    wrist.z=-12;
    plant.capture(player,pose,new V(),false);
    assert.ok(plant.trailing>0);
    wrist.z=12;
    plant.capture(player,pose,new V(),false);
    assert.ok(plant.trailing>0);
    plant.capture(player,pose,new V(),true);
    assert.equal(plant.trailing,0);
    plant.capture({...player,actionSerial:2},pose,new V(),false);
    assert.equal(plant.trailing,0);
  }
});

test('Spin yields over heel-off and recovers in ascent without changing height',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const plant=createSpinPlant(),pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const player={...p,actionSide:side,faceX:side,faceY:0,vx:side*6,vy:0,lay:0,z:0,actionSerial:1};
    plant.capture(player,pose,new V(),false);
    function displacement(g,z){
      const hip=new V(0,50,0),chest=new Q();
      plant.recoil(hip,chest,g,z);
      assert.equal(hip.y,50);
      assert.ok(Math.abs(hip.z)<1e-12);
      assert.ok(new V(0,1,0).applyQuaternion(chest).x*side>=0);
      return -side*hip.x;
    }
    assert.ok(displacement(.7,0)===0);
    const peak=displacement(1,0);
    assert.ok(peak>0&&peak<1);
    let last=peak;
    for(let i=1;i<=hz;i++){
      const x=displacement(1,.62*i/hz);
      assert.ok(x<=last&&x>=0);
      last=x;
    }
    assert.ok(last===0);
    plant.clear();
    assert.ok(displacement(1,0)===0);
  }
});

test('the incoming palm or a single near digit protects the receiving path',()=>{
  for(const side of [-1,1]){
    const plant=createSpinPlant(),origin=new V(90,0,-31);
    const pose=Array.from({length:57},()=>({at:new V(35,0,0),rotation:new Q()}));
    const player={...p,actionSide:side,faceX:0,faceY:1,lay:0,z:0,actionSerial:1};
    const own=side===1?10:17,other=27-own,digit=side===1?37:56;
    pose[other].at.setScalar(0);
    plant.capture(player,pose,origin,false,origin);
    assert.equal(plant.vacant,1);
    for(const j of [own,digit]){
      pose[j].at.setScalar(0);
      player.actionSerial++;
      plant.capture(player,pose,origin,false,origin);
      assert.equal(plant.vacant,0);
      pose[j].at.x=35;
    }
    plant.clear();
    assert.equal(plant.vacant,0);
  }
});

test('Ground3 support clock is optional, finite and separate from pickup',()=>{
  for(const side of [-1,1]){
    const player={...p,actionSide:side,lay:.20183759927749634,z:0,actionSpan:.88,vx:3,vy:0,faceX:1,faceY:0};
    const pose=fields=>spinLayup(state,{...player,...fields},-side,0,0);
    const legacy=pose({});
    for(const fields of [{layElapsedS:.1},{spinTakeoffS:.17547248062330489},{layElapsedS:NaN,spinTakeoffS:.17547248062330489},
      {layElapsedS:.1,spinTakeoffS:Infinity},{layElapsedS:.1,spinTakeoffS:0}]){
      assert.equal(pose(fields).belt,legacy.belt);
      assert.equal(pose(fields).ground,legacy.ground);
    }
    const clocks={layElapsedS:.1666666716337204,spinTakeoffS:.17547248062330489};
    const loaded=pose(clocks);
    assert.equal(loaded.ground,clocks.layElapsedS/clocks.spinTakeoffS);
    assert.equal(loaded.guide,legacy.guide);
    assert.equal(pose({...clocks,z:.017}).ground,1);
    assert.equal(pose({...clocks,z:.62}).belt,pose({z:.62}).belt);
  }
});

test('native Ground3 samples cross physical lift after the pickup clip',()=>{
  for(const [side,take,lay,height] of [
    [1,.17547248062330489,.20183759927749634,.017219753935933113],
    [-1,.17922917373550229,.20346443355083466,.009067924693226814],
    [-1,.17321988032295865,.20084764063358307,.022040722891688347]
  ]){
    const player={...p,actionSide:side,lay,actionSpan:.88,spinTakeoffS:take};
    const sample=(layElapsedS,z)=>spinLayup(state,{...player,layElapsedS,z},-side,z/.02,0);
    const post=sample(.1666666716337204,0);
    assert.ok(post.ground>0&&post.ground<1);
    assert.equal(post.ground,.1666666716337204/take);
    assert.equal(sample(.18333333730697632,height).ground,1);
    assert.equal(sample(.1666666716337204,height).ground,1);
    assert.equal(sample(-1,0).ground,1);
  }
});

test('descending Spin follow-through unwinds with the shooting forearm',()=>{
  for(const h of [-1,1])for(const hz of [60,120,144]){
    const player={...p,actionSide:-h,actionFlags:2,z:0};
    const root=new V(h*10,0,0),ball=new V(0,30,20);
    let previous;
    for(let i=0;i<=.4*hz;i++){
      const move=spinLayup({...state,phase:4},player,h,0,i/hz);
      const arm={target:new V(h*7,-18,8),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
      const pole=new V(h,-1,-1);
      move.arm(h,root,new Q(),ball,7,arm,pole);
      const d=arm.target.length(),axis=arm.target.clone().normalize();
      const along=(14.25**2-13.65**2+d*d)/(2*d);
      const elbow=pole.projectOnPlane(axis).normalize()
        .multiplyScalar(Math.sqrt(14.25**2-along**2)).addScaledVector(axis,along);
      const fore=arm.target.clone().sub(elbow);
      assert.ok(arm.fingers.angleTo(fore)<Math.PI/2,'hand folded back onto forearm');
      assert.ok(Math.abs(arm.normal.dot(arm.fingers))<1e-7);
      if(previous)assert.ok(previous.angleTo(arm.fingers)*hz<18,'finger direction jumped');
      previous=arm.fingers;
    }
  }
});

const {fitSpinPickup}=mod.exports;
const nativeLoad={layElapsedS:5/60,spinTakeoffS:.17547248062330489,actionSpan:.88,faceX:1,faceY:0};
const pending={pending:true,hand:1,pos:[9.08577885,.54369366,-.27547322],
  vel:[6.54298480,6.34086370,.57732220],ageS:-1,fraction:-1,palmGapM:.01894639};
const unit=.02048256;
function pickupFrame(){
  const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
  const origin=new V(8,0,0).divideScalar(unit);
  // World Y-up. Rounded Minus leg and shoulders in the paired replay.
  for(const [i,xyz] of [[5,[8.69000904,.94723114,-.56947296]],[6,[8.97728267,.60532411,-.41944762]],
    [7,[8.69853157,.11061743,-.46183580]],[8,[8.91746593,1.38046554,-.49079182]],
    [15,[8.79321742,1.39473825,-.89450855]]])
    pose[i].at.set(...xyz).divideScalar(unit).sub(origin);
  return {pose,origin,ball:new V(9,1.2,-.4).divideScalar(unit),contact:true,guided:false};
}

test('Spin pickup requires the optional clock and a coherent observation',()=>{
  for(const observation of [{...pending,ageS:-2},
    {...pending,pending:false,ageS:.01,fraction:.5,palmGapM:NaN},
    {...pending,pending:false,ageS:.01,fraction:null},
    undefined,null,{...pending,hand:0},{...pending,ageS:0},
    {...pending,pos:[1,2]},{...pending,vel:[1,NaN,0]},{...pending,palmGapM:undefined},
    {...pending,pending:false,ageS:.01},{...pending,pending:false,fraction:.5,ageS:.2}]){
    const f=pickupFrame();
    fitSpinPickup({...nativeLoad,spinPickup:observation},f,1,new Q(),7,unit,.22);
    assert.deepEqual(f,pickupFrame());
  }
  const f=pickupFrame();
  fitSpinPickup({...nativeLoad,spinTakeoffS:undefined,spinPickup:pending},f,1,new Q(),7,unit,.22);
  assert.deepEqual(f,pickupFrame());
});

test('pending clearance pivots the knee without moving the ankle or the free ball',()=>{
  const f=pickupFrame(),before=pickupFrame(),center=new V(...pending.pos).divideScalar(unit);
  fitSpinPickup({...nativeLoad,spinPickup:pending},f,1,new Q(),.149072/unit,unit,.22);
  assert.ok(!f.contact&&f.guided&&f.ball.distanceTo(center)<1e-10);
  for(const i of [5,7])assert.deepEqual(f.pose[i].at,before.pose[i].at);
  assert.deepEqual(f.pose[7].rotation,before.pose[7].rotation);
  const gap=g=>g.pose[6].at.clone().add(g.origin).distanceTo(center);
  assert.ok(gap(f)>gap(before));
  for(const i of [5,7]){
    const length=g=>g.pose[6].at.distanceTo(g.pose[i].at);
    assert.ok(Math.abs(length(f)-length(before))<1e-10);
  }
});

test('both receiving sides keep the touch center and yield to the authored socket',()=>{
  for(const hand of [-1,1])for(const finish of [-1,1]){
    const j=hand===1?8:15;
    const pos=Object.freeze([9.33385291,.90534794,-.55]);
    const sample=ageS=>{
      const f=pickupFrame();
      const spinPickup=Object.freeze({...pending,pos,hand,pending:false,fraction:.497627735,ageS,palmGapM:0});
      fitSpinPickup({...nativeLoad,spinPickup},f,finish,new Q(),7,unit,.22);
      return f;
    };
    const touch=sample(.0083728715);
    assert.ok(touch.contact&&!touch.guided);
    assert.ok(touch.ball.clone().multiplyScalar(unit).distanceTo(new V(...pos))<1e-10);
    const length=i=>touch.pose[i+1].at.distanceTo(touch.pose[i].at);
    assert.ok(Math.abs(length(j)-14.25)<1e-7&&Math.abs(length(j+1)-13.65)<1e-7);
    const end=finish===-hand ? .155 : .095,original=pickupFrame().ball;
    assert.ok(sample(end-.0001).ball.distanceTo(original)<1e-5);
    assert.deepEqual(sample(end+.001).ball,original);
    assert.deepEqual(sample(.20),pickupFrame());
  }
});

// A held guide sends the ball across the body. Perturb only its height
// and check which arm inherits the socket displacement at each native tick.
test('Spin gather keeps the distant counter arm independent of the seated guide at 60 Hz',()=>{
  const entry=buildSync({entryPoints:[require.resolve('./actions/gatherEntry.ts')],
    bundle:true,platform:'node',external:['three'],write:false}).outputFiles[0].text;
  const api={};
  new Function('module','require',entry)(api,require);
  const unit=.02,r=7.5,dt=1/60;
  function gather(side,rise,clock){
    const controller=api.exports.createGatherEntry(unit);
    const guide=side<0?8:15,free=guide===8?15:8;
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    for(const j of [guide,free]){
      const x=(j===guide?side:-side)*9;
      pose[j].at.set(x,60,0);
      pose[j+1].at.set(x,45.75,0);
      pose[j+2].at.set(x,32.1,0);
    }
    const swing=new Q().setFromAxisAngle(new V(0,0,1),-side);
    for(const j of [free,free+1,free+2]){
      pose[j].rotation.copy(swing);
      if(j!==free)pose[j].at.sub(pose[free].at).applyQuaternion(swing).add(pose[free].at);
    }
    const ball=pose[guide+2].at.clone().add(new V(0,-3.74,r+1.15));
    const frame={pose,ball,origin:new V(),contact:true,guided:false};
    const s={...state,possessionId:1,ballZ:ball.y*unit};
    controller.begin(s,{...p,actionId:5,actionSerial:1},frame,dt,true);
    const samples=[];
    for(let tick=1;tick<=8;tick++){
      s.ballZ=(ball.y+rise*tick)*unit;
      controller.begin(s,{...p,actionSide:side,actionSerial:2,actionAge:tick*dt,
        actionSpan:.55,layElapsedS:tick*dt,spinTakeoffS:clock},frame,dt,false);
      assert.equal(controller.active,tick<8);
      if(controller.active)controller.finish(frame,r);
      samples.push([free+1,free+2,guide+2].map(j=>frame.pose[j].at.clone()));
    }
    assert.equal(frame.pose,pose);
    assert.equal(frame.ball,ball);
    return samples;
  }
  for(const side of [-1,1]){
    const a=gather(side,0,.175),b=gather(side,1,.175);
    const legacy=gather(side,1,undefined);
    for(let i=0;i<8;i++){
      // Before the authored reach starts, the free arm follows only its swing.
      if(i<2)assert.deepEqual(a[i].slice(0,2),b[i].slice(0,2));
      assert.deepEqual(b[i][2],legacy[i][2]);
    }
    assert.ok(a[3][2].distanceTo(b[3][2])>0);
    const flat=gather(side,0,undefined);
    for(const joint of [0,1]){
      const response=(low,high)=>low.reduce((sum,row,i)=>sum+row[joint].distanceTo(high[i][joint]),0);
      assert.ok(response(a,b)<response(flat,legacy));
    }
  }
});

for(const h of [-1,1])test('V52 loaded belt and free leg unwind at 60 Hz, side '+h,()=>{
  const player={...p,actionSide:-h};
  const lift=spinLayup(state,{...player,lay:.18,z:0},h,0,0);
  assert.ok(h*lift.preload>0);
  const heights=[];
  for(let i=0;i<=9;i++){
    const move=spinLayup({...state,phase:4},{...player,actionFlags:2},h,0,i/60);
    assert.equal(Math.abs(move.preload),0);
    const travel=new V(h*5,4,0),post=new V(-h*5,4,0);
    move.step(h,travel,new V(),0);
    move.step(-h,post,new V(),0);
    assert.ok(h*(travel.x-post.x)>6);
    heights.push(travel.y-post.y);
  }
  assert.ok(heights[0]>6);
  for(let i=1;i<heights.length;i++)assert.ok(heights[i]<heights[i-1]&&heights[i]>0);
});

test('V53 mirrored Spin recovery keeps forearm room and continuous wrist heading at 60 Hz',()=>{
  const previous=[];
  for(let i=0;i<=30;i++){
    const pair=[-1,1].map((h,k)=>{
      const move=spinLayup({...state,phase:4},{...p,actionSide:-h,actionFlags:2,z:0},h,0,i/60);
      const arm={target:new V(h*7,-18,8),normal:new V(-h,0,0),fingers:new V(0,-1,0)};
      move.arm(h,new V(h*10,0,0),new Q(),new V(0,30,20),7,arm,new V(h,-1,-1));
      assert.ok(arm.target.length()>7,'wrist collapsed into shoulder');
      if(previous[k])assert.ok(previous[k].angleTo(arm.fingers)<18/60,'wrist direction jumped');
      previous[k]=arm.fingers;
      return arm.target.multiply(new V(h,1,1));
    });
    assert.ok(pair[0].distanceTo(pair[1])<1e-8);
  }
});

test('V54 mirrored Spin chin follows the grounded gather and clears by lift at 60 Hz',()=>{
  for(const hand of [-1,1]){
    for(const clock of [false,true]){
      const sample=(i,z=0)=>{
        const elapsed=i/60;
        const timing=clock?{layElapsedS:elapsed,spinTakeoffS:.175,actionSpan:.88}:{};
        return spinLayup(state,{...p,actionSide:-hand,lay:elapsed,z,...timing},hand,z/.02,0);
      };
      const chin=Array.from({length:11},(_,i)=>sample(i+1).chin);
      const peak=chin.indexOf(Math.max(...chin));
      assert.ok(peak>0&&chin[peak]>.95);
      for(let i=1;i<chin.length;i++)
        assert.ok(i<=peak?chin[i]>=chin[i-1]:chin[i]<=chin[i-1]);
      assert.equal(chin.at(-1),0);
      assert.equal(sample(5,.01).chin,0);
      assert.equal(spinLayup({...state,phase:4},{...p,actionSide:-hand,actionFlags:2},hand,0,0).chin,0);
    }
  }
});

test('V56 mirrored transfer loads the receiving hip and rolls off the post at 60 Hz',()=>{
  for(const h of [-1,1]){
    const plant=createSpinPlant(),origin=new V();
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const post=h===1?14:7;
    pose[post].at.set(h*8,21,-18);
    pose[21-post].at.set(-h*8,4.3,-9);
    plant.capture({...p,actionSide:-h,faceX:0,faceY:1,vx:0,vy:5,actionSerial:7,
      z:0,lay:0},pose,origin,false,undefined,true);
    assert.equal(plant.support(h),h);
    let last;
    for(let i=1;i<=10;i++){
      const g=i/10,hip=new V(),q=new Q();
      origin.z=i*4;
      const ankle=plant.plant(h,origin,0,g);
      plant.push(h,ankle,g);
      plant.roll(h,q,g,0);
      plant.recoil(hip,new Q(),g,0);
      if(i===5)assert.ok(hip.y< -2);
      if(i===10)assert.equal(Math.abs(hip.y),0);
      if(i>=6){
        const toe=new V(0,-4.3,7.36).applyQuaternion(q).add(ankle).add(origin);
        if(last)assert.ok(Math.hypot(toe.x-last.x,toe.z-last.z)<1e-6);
        last=toe;
      }
    }
  }
});

test('V56 wrap seats the carrying palm under the leather on both sides at 60 Hz',()=>{
  for(const h of [-1,1]){
    const z=.62*Math.sin(Math.PI/2*8/27);
    const m=spinLayup(state,{...p,actionSide:-h,lay:.24,z},h,z/.02,0);
    const ball=new V(),arm={target:new V(),normal:new V(),fingers:new V()};
    m.socket(ball,new V(),new Q(),7);
    m.arm(-h,new V(-h*18,0,0),new Q(),ball,7,arm,new V());
    assert.ok(-h*ball.x>26&&ball.y<4);
    assert.ok(arm.normal.y>.20);
    assert.ok(Math.abs(arm.normal.dot(arm.fingers))<1e-6);
  }
});

test('V57 moving Spin brakes into a rolling post at 60 Hz across stride scales',()=>{
  for(const h of [-1,1])for(const unit of [.017,.0205,.022])for(const exchange of [false,true]){
    const plant=createSpinPlant(),origin=new V(),post=h===1?14:7;
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    pose[post].at.set(h*8,exchange?27:18,exchange?-18:12);
    pose[21-post].at.set(-h*8,exchange?4.3:12,-14);
    plant.capture({...p,actionSide:-h,faceX:0,faceY:1,vx:0,vy:4.8,actionSerial:7,
      z:0,lay:0},pose,origin,false,undefined,true);
    assert.equal(plant.support(h),h);
    const load=[],heel=[];
    let pin;
    for(let i=0;i<=10;i++){
      const g=i/10,hip=new V(),q=new Q();
      origin.z=4.8*i/(60*unit);
      const foot=plant.plant(h,origin,0,g);
      plant.push(h,foot,g);
      plant.roll(h,q,g,0);
      plant.recoil(hip,new Q(),g,0);
      load.push(hip.y);
      if(i>=6){
        const toe=new V(0,-4.3,7.36).applyQuaternion(q).add(foot).add(origin);
        if(pin)assert.ok(Math.hypot(toe.x-pin.x,toe.z-pin.z)<1e-6);
        pin=toe;
        heel.push(foot.y);
      }
    }
    assert.equal(Math.abs(load[0])+Math.abs(load[10]),0);
    assert.ok(load[4]<(exchange?-4:-.8));
    assert.ok(load.slice(6).every((v,i)=>v>load[i+5]));
    assert.ok(heel.every((y,i)=>!i||y>heel[i-1]));
  }
});

test('V58 running arrival drives the free knee on either finishing side',()=>{
  for(const h of [-1,1]){
    const plant=createSpinPlant(),pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    pose[h===1?14:7].at.set(h*8,18,12);
    pose[h===1?7:14].at.set(-h*8,12,-14);
    const entry={...p,actionSide:-h,actionSerial:1,vx:0,vy:4.8,faceX:0,faceY:1,lay:0,z:0};
    plant.capture(entry,pose,new V(),false,undefined,true);
    assert.equal(plant.support(h),h);
    const z=.62*Math.sin(Math.PI*8/54),rise=z/.02;
    const m=spinLayup(state,{...entry,lay:.24,z},h,rise,0);
    const shoe=side=>{
      const at=new V();
      m.step(side,at,new V(),0,rise,plant,new V());
      return at;
    };
    const post=shoe(h),free=shoe(-h);
    assert.ok(free.y>post.y && post.y>rise);
    assert.ok(m.toe(h)>m.toe(-h));
    plant.clear();
    assert.equal(plant.stepping,false);
  }
});

test('V59 transfer keeps the old toe through load and opens the swing on either side at 60 Hz',()=>{
  for(const side of [-1,1]){
    const plant=createSpinPlant(),origin=new V();
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const rear=side===1?14:7;
    pose[rear].at.set(side*8,4.3,-14);
    pose[21-rear].at.set(-side*8,27,-18);
    plant.capture({...p,actionSide:-side,faceX:0,faceY:1,vx:0,vy:5,actionSerial:7,
      z:0,lay:0},pose,origin,false,undefined,true);
    assert.equal(plant.support(side),-side);
    assert.equal(plant.stepping,false);
    const toe=new V(0,-4.3,7.36);
    for(let i=0;i<=5;i++){
      origin.z=i*4;
      const at=plant.plant(side,origin,0,i/10),q=new Q();
      plant.roll(side,q,i/10,0);
      const point=at.add(origin).add(toe.clone().applyQuaternion(q));
      assert.ok(Math.abs(point.z-(-14+toe.z))<1e-6);
      assert.ok(Math.abs(point.x-side*8)<1e-6);
    }
    const free=plant.plant(side,origin,0,1,1);
    assert.ok(side*free.x>8 && free.y>4.3);
  }
});

test('V61 receiving load carries through the exchange and clears at toe-off on both sides at 60 Hz',()=>{
  for(const h of [-1,1]){
    const plant=createSpinPlant(),origin=new V();
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const post=h===1?14:7;
    pose[post].at.set(h*8,21,-18);
    pose[21-post].at.set(-h*8,4.3,-9);
    plant.capture({...p,actionSide:-h,faceX:0,faceY:1,vx:0,vy:5,actionSerial:7,
      z:0,lay:0},pose,origin,false,undefined,true);
    assert.equal(plant.transfer,true);
    const load=[];
    for(let i=0;i<=10;i++){
      const hip=new V();
      plant.recoil(hip,new Q(),i/10,0);
      load.push(-hip.y);
    }
    assert.ok(load[5]>load[4] && load[6]>4);
    assert.ok(load.slice(7).every((x,i)=>x<load[i+6]));
    assert.ok(load[10]===0);
    plant.clear();
    assert.equal(plant.transfer,false);
  }
});
