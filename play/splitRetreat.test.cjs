const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createCrossover,createCrossFlight} from './actions/handles';
    export {createStepMotion} from './actions/stepback';
    export {createGatherRelease} from './gather';
    export {rest,grip} from '../toon/rig';
    export {v,legJoint,armJoint} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {Line3} from 'three';
  `},bundle:true,write:false,platform:'node',format:'cjs'
});
const rig={};
new Function('module',outputFiles[0].text)(rig);
const {createCrossover,createCrossFlight,createStepMotion,rest,grip,v,legJoint,armJoint,soleHeight,Line3}=rig.exports;
const b={unit:.02,hip:4.8,shoulder:8},r=.149/b.unit;
for(const side of [-1,1]){
  test('Between split and moving shin clearance '+side,()=>{
    const fit=createCrossover(b),base=createCrossover(b),flight=createCrossFlight(b);
    const p={index:0,actionId:side<0?23:22,pose:side<0?'OB_Between_R':'OB_Between_L',
      faceX:0,faceY:1,actionSerial:1,scoreStyle:5,z:0,y:0};
    const s={owner:0,phase:1,players:[p]},socket=v();
    const pose=rest(b);
    let crossings=0,lastSide=0,shinPasses=0,prior=0;
    // Only phase anchors and travel come from the trace. Probe the
    // two pockets and a moving stagger in local binding units.
    for(let i=0;i<=25;i++){
      const t=i<=12?.047893+i*(.477969-.047893)/12:
        i===13?.502222:i===14?.53:i<=16?.53+(i-14)*.05556/2:.58556+(i-16)*.41444/9;
      p.actionPhase=t;p.crossAge=s.live=i/60;p.x=-side*.9*i/25;
      const hand=i<13?side:-side,origin=v(p.x/b.unit);
      s.ballZ=.14089+.065*Math.abs(i-13);
      const ball=v(hand*22,s.ballZ/b.unit,i<13?-6:22);
      for(const a of [-1,1]){
        const j=legJoint(a);
        pose[j+2].at.set(a*18+side*(i-13)*.6,soleHeight(0),a*side*7);
        pose[j+1].at.set(a*14,29,10);
      }
      if(i>=22)grip(pose,armJoint(hand),ball.clone().add(v(0,r+1,-4)),v(0,0,1),v(0,-1),.2);
      const args=[pose,ball,r,hand,hand*.36,0,1/60,!i];
      const out=fit(s,p,...args),ordinary=base(s,{...p,scoreStyle:0},...args);
      const path=flight(s,p,out,ball.clone().add(origin),origin,r,hand,hand*.36,!i,socket);
      if(i===13){
        assert.ok(out[0].at.y<ordinary[0].at.y-1);
        assert.ok(Math.abs(path.x-origin.x)<.01);
        assert.equal(path.y,r);
      }
      if(i>=10&&i<=19)for(const a of [-1,1]){
        const j=legJoint(a),point=path.clone().sub(origin);
        const leg=new Line3(out[j+1].at,out[j+2].at);
        assert.ok(leg.closestPointToPoint(point,true,v()).distanceTo(point)>r+2);
        assert.equal(out[j+2].at.y,soleHeight(0));
      }
      if(i>=10&&i<=19){
        const [a,c]=[-side,side].map(d=>out[legJoint(d)+2].at);
        const z=a.z+(c.z-a.z)*(path.x-origin.x-a.x)/(c.x-a.x);
        if(i===11||i===15)assert.ok(i===11?path.z<z:path.z>z);
        const sign=Math.sign(path.z-z);
        if(sign&&lastSide&&sign!==lastSide)crossings++;
        if(sign)lastSide=sign;
        if(i===19)assert.equal(crossings,1);
      }
      // Count crossings at ball height on the moving shin segments.
      // A pass outside the stance does not count as threading the gap.
      const point=path.clone().sub(origin);
      const [l,h]=[-1,1].map(a=>{
        const j=legJoint(a),ankle=out[j+2].at,knee=out[j+1].at;
        const u=Math.max(0,Math.min(1,(point.y-ankle.y)/(knee.y-ankle.y)));
        return ankle.clone().lerp(knee,u);
      });
      const u=(point.x-l.x)/(h.x-l.x),now=Math.sign(point.z-l.z-u*(h.z-l.z));
      if(now&&prior&&now!==prior){
        assert.ok(u>0&&u<1&&point.y<out[legJoint(hand)+1].at.y);
        shinPasses++;
      }
      if(now)prior=now;
      if(i===25)assert.equal(shinPasses,1);
      if(i===22){
        const j=armJoint(hand);
        assert.ok(out[j+2].at.distanceTo(pose[j+2].at)<.02);
        assert.ok(out[j].at.distanceTo(out[0].at)<34);
        assert.ok(socket.distanceTo(path.clone().sub(origin))<1e-6);
      }
    }
  });
  test('Single brake, catch continuity and palm basis '+side,()=>{
    const move=createStepMotion(b),pose=rest(b),origin=v();
    const p={index:0,scoreStyle:5,actionId:26,actionSpan:2.15,actionSerial:2,
      faceX:0,faceY:side,x:0,y:0,crossAge:0};
    const s={phase:4,players:[p],owner:0};
    for(const a of [-1,1])pose[legJoint(a)+2].at.set(a*side*10,soleHeight(0),0);
    const catchAt=v(side*19,42,8);
    for(let i=0;i<=129;i++){
      origin.z=side*Math.max(0,Math.min(1,(i-13)/20))*-48;
      p.y=origin.z*b.unit;
      p.actionAge=s.live=i/60;p.actionPhase=i/129;p.actionFlags=i>=77?2:0;
      const m=move(s,p,pose,origin,false);
      const ball=v(2,54,17);
      m.gather(ball,catchAt);
      if(!i)assert.ok(ball.equals(catchAt));
      if(i>=9)assert.equal(ball.y,54);
      for(const a of [-1,1]){
        const f={pin:v(),at:v(),angle:0,pitch:0,rise:0};
        m.soles(a,f,origin,i>13&&i<33?4:0);
        if(i<=13||i>=33&&i<=52){
          assert.ok(f.planted);
          assert.ok(Math.abs(f.at.z)<=2.51);
          assert.equal(f.at.y,soleHeight(f.pitch));
        }
      }
      const n=v(0,1),f=v(0,0,side);
      m.grip(n,f,{normal:v(side,0,0),fingers:v(0,-1)});
      m.arm(side,side,null,v(),v(),v(),f,n);
      assert.ok(Math.abs(n.dot(f))<1e-6);
      if(i===85)assert.ok(f.y<-.7);
    }
    p.actionSpan=.4;p.actionId=22;p.pose='OB_Between_L';p.crossAge=.2;
    const cue={seconds:1,vx:-side*2,vy:0};
    s.courtLen=28;s.rimInset=1;p.team=side<0?1:0;
    assert.equal(move(s,p,pose,origin,false,cue),undefined);
    delete p.scoreStyle;
    assert.ok(move(s,p,pose,origin,false,cue));
    p.actionId=26;p.actionSpan=2.15;p.crossAge=0;
    s.stop=true;
    assert.equal(move(s,p,pose,origin,false),undefined);
  });
}

for(const side of [-1,1]){
  test('Pressure keeps native classification and cooldown stays ordinary '+side,()=>{
    const p={index:0,team:0,x:0,y:0,vx:0,vy:0,faceX:0,faceY:side,actionId:26,
      actionSerial:7,actionPhase:0,actionAge:0,crossAge:0};
    const defender={...p,index:1,team:1,y:side*1.1};
    const s={players:[p,defender],owner:0,phase:1,live:3};
    const pose=rest(b),origin=v();
    for(const span of [1,1.01,2.15,2.3]){
      p.actionSpan=span;
      for(const style of [undefined,0,5]){
        const begin=createStepMotion(b);
        const shot={...p,scoreStyle:style};
        assert.equal(begin(s,shot,pose,origin,false),undefined);
        const free={...s,phase:4,live:3+1/60,players:[shot]};
        assert.equal(begin(free,{...shot,actionFlags:2},pose,origin,false),undefined);
        const open=begin({...s,players:[shot]},shot,pose,origin,true);
        const ball=v(1,40,12),last=v(side*16,35,9);
        open.gather(ball,last);
        assert.equal(ball.equals(last),style===5&&span>1);
      }
    }
    const flight=createCrossFlight(b),ball=v(side*20,13,5),last=v(2,4,6);
    const cross={...p,actionId:22,pose:'OB_Between_L',actionPhase:.68,scoreStyle:5,z:0};
    for(const hand of [0,-side]){
      assert.equal(flight(s,cross,pose,ball,origin,r,hand,side*.36,true,last),ball);
      assert.deepEqual(last.toArray(),[2,4,6]);
    }
  });

  test('Last held wrist survives first free tick and returns to authored recovery '+side,()=>{
    const release=rig.exports.createGatherRelease(),dt=1/60;
    const p={index:0,scoreStyle:5,actionId:26,actionPhase:76/129,actionSpan:2.15};
    const s={owner:0,phase:1},arm=armJoint(side),pose=rest(b);
    const wrist=pose[arm+2],ball=v(1,95,7);
    wrist.at.y=pose[arm].at.y+14;
    wrist.rotation.setFromAxisAngle(v(0,1),side*.9);
    const held=wrist.rotation.clone();
    release(s,p,pose,side,true,dt,false,ball,r);
    s.phase=4;p.actionFlags=2;
    for(let i=1;i<=23;i++){
      p.actionPhase=(76+i)/129;
      const target=rest(b);
      release(s,p,target,side,false,dt,false,ball,r);
      const q=target[arm+2].rotation;
      if(i===1)assert.ok(q.angleTo(held)<.02);
      if(i===23)assert.ok(q.angleTo(held)>.89&&Math.abs(q.w-1)<1e-8);
      assert.deepEqual(ball.toArray(),[1,95,7]);
    }
  });
}

test('gather release yields to authored arms, new actions and interrupted pickups',()=>{
  for(const side of [-1,1])for(const hz of [60,120]){
    const dt=1/hz,j=armJoint(side);
    function firstFree(actionId,scoreStyle,change={},cut={},reset=false){
      const bridge=rig.exports.createGatherRelease();
      const p={index:0,actionId,scoreStyle,actionSerial:11,actionPhase:.59,actionSpan:2.15};
      const held=rest(b),target=rest(b);
      held[j+2].at.y=held[j].at.y+15;
      held[j+2].rotation.setFromAxisAngle(v(0,1),side*.9);
      bridge({owner:0,phase:1},p,held,side,true,dt,false);
      const before=target.map(x=>[...x.at.toArray(),...x.rotation.toArray()]);
      bridge({owner:0,phase:4,...cut},{...p,actionFlags:2,...change},target,side,false,dt,reset);
      const after=target.map(x=>[...x.at.toArray(),...x.rotation.toArray()]);
      return {before,after};
    }
    for(const [id,style] of [[40,1],[39,2],[35,3],[35,4]]){
      const own=firstFree(id,style);
      assert.deepEqual(own.after,own.before);
      const ordinary=firstFree(id,0);
      assert.notDeepEqual(ordinary.after,ordinary.before);
      assert.deepEqual(ordinary.after,firstFree(id,undefined).after);
    }
    for(const args of [[{actionId:34}],[{actionSerial:12}],[{scoreStyle:0}],
        [{stun:1}],[{}, {owner:1}],[{}, {blocked:true}],[{}, {stop:{}}],[{},{},true]]){
      const cut=firstFree(26,5,...args);
      assert.deepEqual(cut.after,cut.before);
    }
    const retreat=firstFree(26,5);
    assert.notDeepEqual(retreat.after,retreat.before);
  }
});

for(const side of [-1,1])test('Between wrist eases into one bow and carries the digits '+side,()=>{
  const release=rig.exports.createGatherRelease(),arm=armJoint(side),dt=1/60;
  const p={index:0,scoreStyle:5,actionId:26,actionPhase:76/129,actionSpan:2.15};
  const s={owner:0,phase:1},pose=rest(b),ball=v(1,95,7);
  const held=pose[arm+2];
  held.at.y=pose[arm].at.y+14;
  held.rotation.setFromAxisAngle(v(0,1),side*.9);
  release(s,p,pose,side,true,dt,false,ball,r);
  s.phase=4;p.actionFlags=2;
  let previous=held.rotation.clone(),speed=0,peak=0,distance=0,returning=false;
  for(let i=1;i<=23;i++){
    p.actionPhase=(76+i)/129;
    const target=rest(b),w=target[arm+2],base=side===1?38:19;
    const offsets=[arm+3,base,base+18].map(j=>target[j].at.clone().sub(w.at));
    release(s,p,target,side,false,dt,false,ball,r);
    const step=w.rotation.angleTo(previous),angle=w.rotation.angleTo(held.rotation);
    // A stationary seat should ease out without a catch-up impulse.
    assert.ok(Math.abs(step-speed)<.04);
    if(angle<distance-1e-6)returning=true;
    if(returning)assert.ok(angle<=distance+1e-6);
    peak=Math.max(peak,angle);
    for(const [k,j] of [arm+3,base,base+18].entries()){
      const expected=offsets[k].applyQuaternion(w.rotation).add(w.at);
      assert.ok(target[j].at.distanceTo(expected)<1e-7);
    }
    previous.copy(w.rotation);speed=step;distance=angle;
  }
  assert.ok(returning&&peak>distance&&speed<1e-6);
});
