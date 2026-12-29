const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const source=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createEuroLanding} from './actions/euroRange';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  export {soleHeight} from '../toon/shoes';
  export {createEuroRange} from './actions/euroRange';
  export {default as euro} from './actions/euro';
  export {actionLayer} from './actions/curves';
  export {gatherSocket} from './gather';
  export {v,Joint,legJoint,armJoint,smooth} from '../toon/mesh';
  export {reach,grip,yawPitch,torso,along} from '../toon/rig';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={exports:{}};
new Function('exports','module','require',source.outputFiles[0].text)(mod.exports,mod,require);
const lib=mod.exports;

for(const hand of [-1,1])for(const [air,free] of [[25,52],[56,92]]){
  test(`Euro ${hand} lift ${air} release ${free}`,()=>{
    const {createEuroRange,euro,actionLayer,gatherSocket,v,Joint,legJoint,armJoint,
      smooth,reach,grip,yawPitch,torso,along}=lib;
    const range=createEuroRange(),layer=actionLayer(),pins=new Map();
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch()}));
    const s={owner:0,phase:1},p={index:0,actionId:27,actionSide:-hand,actionSerial:1};
    const x=v(1),z=v(0,0,1),r=air===25?7.6:6.6;
    // Piecewise probe samples between landmarks, not a simulation clock.
    for(let i=0;i<=free+21;i++){
      const t=p.actionPhase=i<air?.51*i/air:i<free?.51+.28*(i-air)/(free-air):.79+.128*(i-free)/21;
      s.phase=i<free?1:4;
      const origin=v(0,0,i*(air===25?3.2:1.6));
      const jump=i<air?0:20*Math.sin(Math.PI*(i-air)/(free+21-air));
      const split=range(s,p,hand,x,z,origin,jump,false);
      if(t<=.12)continue;
      const hip=v();
      hip.y=50.6+jump+split.load(hip);
      layer.sample(euro[27],t,hand);
      const q=yawPitch(layer.twist,layer.pitch,layer.roll);
      torso(pose,hip,yawPitch(),q,yawPitch());
      for(const side of [-1,1]){
        const f={at:v(),pin:v(),rise:0,pitch:0};
        split.sole(side,f);
        if(i===free+21)assert.ok(f.planted);
        const j=legJoint(side),root=hip.clone().add(v(side*5));
        pose[j+2].at.copy(reach(pose,j,root,f.at,z,23,27.8,x));
        const knee=pose[j+1].at,ankle=pose[j+2].at;
        if(t>=.225&&t<.35&&side===hand||t>=.409&&t<.51&&side!==hand){
          const world=ankle.clone().add(origin);
          if(!pins.has(side))pins.set(side,world);
          assert.ok(f.planted&&world.distanceTo(pins.get(side))<.01);
        }
        if(side===hand&&t>.65&&t<.79){
          assert.ok(knee.y<hip.y+4&&knee.z>hip.z+14);
          assert.ok(ankle.y<knee.y-14&&ankle.z<knee.z);
        }
      }
      if(i>=free){
        const n=v(),d=v();
        split.palm(n,d,true);
        assert.ok(Math.abs(n.dot(d))<1e-6&&d.z>0);
        if(i===free+21)assert.ok(hip.y<47);
        continue;
      }
      if(t<.23)continue;
      const ball=v();
      gatherSocket(s,p,pose,ball,hand,true,undefined,r);
      split.tuck(ball);
      const n=v(),d=v();
      split.palm(n,d);
      const j=armJoint(hand),a=along(pose[Joint.Chest],hand*10,5.3);
      const goal=ball.clone().addScaledVector(n,-r-1.15).addScaledVector(d,-3.74);
      const wrist=reach(pose,j,a,goal,v(hand*.47,-1,-.4),14.25,13.65,x);
      grip(pose,j,wrist,d,n,.22,.76,{center:ball,radius:r});
      const palm=v(0,0,1).applyQuaternion(pose[j+2].rotation);
      assert.ok(palm.dot(ball.clone().sub(wrist))>r);
      assert.ok(wrist.distanceTo(goal)<.1);
      if(t<.49)assert.ok(ball.y<hip.y+6);
      if(t>.73)assert.ok(palm.y>.85&&palm.z>0);
      const guide=along(pose[Joint.Chest],-hand*10,5.3);
      const gn=v(hand,.02,.4).normalize(),gd=v(-hand*.24,.42,1).normalize();
      gd.addScaledVector(gn,-gd.dot(gn)).normalize();
      const g=ball.clone().addScaledVector(gn,-r-1.15).addScaledVector(gd,-3.74);
      layer.steer(-hand,q,guide,g,v(),v(),v(),smooth((t-.64)/.08));
      const off=reach(pose,armJoint(-hand),guide,g,v(-hand*.47,-1,-.4),14.25,13.65,x);
      assert.ok(off.distanceTo(ball)>(t>.72?15:r));
    }
    assert.equal(pins.size,2);
    p.actionPhase=.35;
    assert.equal(range({...s,blocked:true},p,hand,x,z,v(),0,false),undefined);
  });
}

const {v,createEuroRange}=lib;
const foot=()=>({at:v(),pin:v(),pitch:0,rise:0});
const x=v(1),z=v(0,0,1);
for(const hz of [60,120,144])for(const release of [52,78]){
  test(`Euro overlapping supports at ${hz} Hz, release T${release}`,t=>{
    const frames=release*hz/60;
    let orderError=0,mirrorError=0,peelError=0,drift=0,overlap=0;
    function trace(hand,order){
      const range=createEuroRange(),pins=new Map(),samples=[];
      for(let i=0;i<=frames;i++){
        const phase=.790*i/frames;
        const p={index:0,actionId:27,actionSerial:1,actionSide:-hand,
          actionSpan:2.736,actionAge:i/hz,actionPhase:phase};
        const origin=v(hand*9*Math.sin(phase*8),0,180*i/hz);
        const split=range({owner:0,phase:1,live:i/hz},p,hand,x,z,origin,0,false);
        if(!split)continue;
        if(phase>=.23){
          const n=v(),d=v();
          split.palm(n,d);
          assert.ok(hand*n.x<0&&n.y>0&&n.z>0&&Math.abs(n.dot(d))<1e-8);
        }
        const pair={};
        for(const side of order){
          const f=foot();
          split.sole(side,f);
          const lead=side===hand;
          if(lead?phase>=.225&&phase<.35:phase>=.409&&phase<.535){
            const world=f.at.clone().add(origin);
            if(!pins.has(side))pins.set(side,world);
            drift=Math.max(drift,world.distanceTo(pins.get(side)));
          }
          pair[lead?'lead':'push']=f.at.multiply(v(hand,1,1));
        }
        samples.push({phase,...pair});
      }
      return samples;
    }
    const ref=trace(1,[-1,1]);
    for(const hand of [-1,1]){
      const a=trace(hand,[-1,1]),b=trace(hand,[1,-1]),solo=trace(hand,[hand]);
      a.forEach((row,i)=>{
        for(const key of ['lead','push']){
          orderError=Math.max(orderError,row[key].distanceTo(b[i][key]));
          mirrorError=Math.max(mirrorError,row[key].distanceTo(ref[i][key]));
        }
        if(row.phase>=.409&&row.phase<.46){
          overlap++;
          peelError=Math.max(peelError,row.lead.distanceTo(solo[i].lead),
            b[i].lead.distanceTo(solo[i].lead));
        }
      });
    }
    t.diagnostic(JSON.stringify({orderError,mirrorError,peelError,drift,overlap}));
    assert.ok(overlap>0&&Math.max(orderError,mirrorError,peelError,drift)<1e-8);
  });
}

test('Euro clears both histories on interruption, restart or seek',()=>{
  for(const change of ['blocked','stop','owner','absent','other','serial','seek','init','hand']){
    const range=createEuroRange(),s={phase:1,owner:0};
    const p={index:0,actionId:27,actionSide:1,actionSerial:1};
    function sample(fn,phase,offset,init=false){
      const split=fn(s,{...p,actionPhase:phase},-p.actionSide,x,z,v(offset),0,init);
      if(!split)return;
      return [-1,1].map(side=>{
        const f=foot();
        split.sole(side,f);
        return f.at;
      });
    }
    sample(range,.29,0);
    sample(range,.42,8);
    if(change==='serial')p.actionSerial++;
    else if(change==='hand')p.actionSide=-1;
    else if(change!=='seek'&&change!=='init'){
      if(change==='absent')delete p.actionSide;
      else if(change==='other')p.actionId=5;
      else if(change==='owner')s.owner=1;
      else s[change]=true;
      assert.equal(sample(range,.425,12),undefined);
      delete s[change];
      s.owner=0;
      p.actionSide=1;
      p.actionId=27;
    }
    const phase=change==='seek'?.415:.435;
    assert.deepEqual(sample(range,phase,50,change==='init'),sample(createEuroRange(),phase,50),change);
  }
});

test('Euro crosses the waist before lifting on the shooting side',()=>{
  const {createEuroRange,v}=lib;
  for(const hand of [-1,1])for(const speed of [.7,1.8]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,vx:0,vy:speed};
    function offset(t){
      const delta=v();
      range(s,{...p,actionPhase:t},hand,v(1),v(0,0,1),v(),0,false).tuck(delta);
      return delta;
    }
    assert.ok(hand*offset(.28).x>0);
    assert.ok(hand*offset(.48).x < -6);
    const outside=offset(.69),last=offset(.788);
    assert.ok(hand*outside.x>hand*last.x&&hand*last.x>6);
    assert.ok(last.z < -14);
  }
});

test('Euro gathers above the knee and clears the sweep before the outside reach',()=>{
  for(const hand of [-1,1]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,vx:0,vy:2};
    const sample=t=>{
      const delta=v();
      range(s,{...p,actionPhase:t},hand,v(1),v(0,0,1),v(),0,false).tuck(delta);
      return delta;
    };
    assert.equal(sample(.03).length(),0);
    const draw=sample(.11),waist=sample(.31),cross=sample(.46);
    assert.ok(draw.y>5&&draw.z>4);
    assert.ok(waist.y<0&&waist.z>2&&hand*waist.x>3);
    assert.ok(cross.z>5&&hand*cross.x<0);
    // Only the original outside lift contributes after the sweep.
    assert.equal(sample(.79).z,-6-12*lib.smooth((.79-.676)/.13));
  }
});

test('Euro shields a crowded gather symmetrically and leaves open lanes alone',()=>{
  for(const hand of [-1,1]){
    const p={index:0,x:0,y:0,actionId:27,actionSide:-hand,actionSerial:1,vx:0,vy:4};
    const range=createEuroRange();
    function pocket(t,players){
      const s={owner:0,phase:1,players:[p,...players]},ball=v();
      range(s,{...p,actionPhase:t},hand,v(1),v(0,0,1),v(),0,false).tuck(ball);
      return ball;
    }
    const screen={x:hand*.45,y:.65},open=pocket(.21,[]);
    const guarded=pocket(.21,[screen]);
    assert.ok(hand*guarded.x<0&&guarded.y===open.y&&guarded.z===open.z);
    for(const other of [{x:-screen.x,y:.65},{x:screen.x,y:-.65},{x:screen.x,y:2}]){
      assert.deepEqual(pocket(.21,[other]),open);
      assert.deepEqual(pocket(.21,[screen,other]),guarded);
    }
    for(const t of [.11,.41,.78])assert.deepEqual(pocket(t,[screen]),pocket(t,[]));
  }
});

test('Euro short carry rounds the ribs and rejoins the outside lift',()=>{
  for(const hand of [-1,1]){
    const range=createEuroRange(),s={owner:0,phase:1,players:[]};
    function offset(t,vy){
      const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,actionPhase:t,vx:0,vy};
      const ball=v();
      range(s,p,hand,v(1),v(0,0,1),v(),0,false).tuck(ball);
      return ball;
    }
    const short=offset(.56,.75),run=offset(.56,2);
    assert.ok(short.y<run.y&&short.z>run.z&&hand*(short.x-run.x)>0);
    assert.deepEqual(offset(.42,.75),offset(.42,2));
    assert.deepEqual(offset(.79,.75),offset(.79,2));
  }
});

test('Euro free sole rises continuously from the decoy through push-off on either side',()=>{
  const {createEuroRange,v}=lib;
  for(const hand of [-1,1]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1};
    let last=0;
    for(let i=350;i<=600;i++){
      const t=i/1000;
      const split=range(s,{...p,actionPhase:t},hand,v(1),v(0,0,1),v(),0,false);
      const f={at:v(),pin:v(),pitch:0,rise:0};
      split.sole(hand,f);
      if(t<=.36)assert.ok(f.planted);
      if(t>=.40)assert.ok(f.rise>1&&!f.planted);
      assert.ok(f.rise>=last-1e-9);
      last=f.rise;
    }
  }
});

test('Euro unloads into a forefoot roll before leaving the support',()=>{
  for(const hand of [-1,1]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1};
    function sample(t){
      const origin=v(0,0,80*t),f={...foot(),angle:0};
      const split=range(s,{...p,actionPhase:t},hand,x,z,origin,0,false);
      split.sole(-hand,f);
      const toe=f.at.z+origin.z+7.36*Math.cos(f.pitch)-4.3*Math.sin(f.pitch);
      return {toe,load:split.load(v()),f};
    }
    const plant=sample(.41),low=sample(.47),drive=sample(.51),roll=sample(.558);
    assert.ok(low.load<drive.load&&drive.load<roll.load);
    assert.ok(roll.f.planted&&roll.f.pitch>0&&Math.abs(roll.f.rise)<1e-9);
    assert.ok(Math.abs(roll.toe-plant.toe)<1e-8);
    assert.ok(sample(.64).f.rise>0);
  }
});

test('Euro carries outside the shoulder during guide separation on either hand',()=>{
  const {createEuroRange,v,smooth}=lib;
  for(const hand of [-1,1]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,vx:0,vy:2};
    function carry(t){
      const delta=v();
      range(s,{...p,actionPhase:t},hand,v(1),v(0,0,1),v(),0,false).tuck(delta);
      return delta;
    }
    // At running speed the waist shield has cleared at this point.
    const outside=smooth((.64-.592)/.103),mid=carry(.64);
    assert.ok(hand*mid.x>19*outside+1&&hand*mid.x<19*outside+1.5);
    assert.ok(mid.z+6*outside>0&&mid.z+6*outside<.6);
    assert.ok(Math.abs(mid.y+4*outside)<1e-8);
    const reach=carry(.70),extend=smooth((.70-.676)/.13);
    assert.ok(Math.abs(hand*reach.x-(19-12*extend))<1e-8);
    assert.ok(Math.abs(reach.z+6+12*extend)<1e-8);
  }
});

test('Euro pushes off the same forefoot while the free heel advances under the hip',()=>{
  for(const hand of [-1,1])for(const hz of [60,120,144]){
    const probe=speed=>{
      const range=createEuroRange(),s={owner:0,phase:1};
      const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,vx:0,vy:speed};
      function sample(t){
        const split=range(s,{...p,actionPhase:t},hand,x,z,v(),0,false);
        const support={...foot(),angle:0},free={...foot(),angle:0};
        const load=split.load(v());
        split.sole(-hand,support);
        split.sole(hand,free);
        return {load,support,free};
      }
      // The free heel starts responding to speed at .393. At the second
      // plant only the receiving shoe and load should still match.
      const beforeSwing=sample(.393),arrival=sample(.398);
      for(let i=1;i<.072*hz;i++)sample(.398+i/hz);
      const low=sample(.47);
      let prev=low;
      for(let i=1;i<.095*hz;i++){
        const step=sample(.47+i/hz);
        assert.ok(step.load>prev.load&&step.free.rise>prev.free.rise);
        prev=step;
      }
      const push=sample(.565);
      assert.ok(push.support.planted&&push.support.pitch>0);
      assert.ok(push.free.at.z>low.free.at.z&&push.free.rise>low.free.rise);
      assert.ok(Math.abs(push.free.at.x)<Math.abs(low.free.at.x));
      return {beforeSwing,arrival,low,push};
    };
    const short=probe(.7),run=probe(1.8);
    assert.deepEqual(short.beforeSwing,run.beforeSwing);
    assert.deepEqual(short.arrival.support,run.arrival.support);
    assert.equal(short.arrival.load,run.arrival.load);
    assert.ok(run.arrival.free.rise>short.arrival.free.rise);
    assert.deepEqual(short.push.support,run.push.support);
    assert.ok(run.push.load-run.low.load>short.push.load-short.low.load);
    assert.ok(run.push.free.at.z>short.push.free.at.z);
  }
});

for(const hz of [60,120,144])for(const side of [-1,1]){
  test(`Euro landing absorbs on the first shoe and releases into support, ${side} at ${hz} Hz`,()=>{
    const {createEuroLanding,A,P,F,Joint,v,yawPitch,soleHeight}=lib;
    const land=createEuroLanding(),dt=1/hz;
    const p={index:0,actionId:A.EuroStep,actionSide:side,actionSerial:7,actionFlags:F.ReleasePassed};
    const s={phase:P.Shot,owner:0};
    const first=side===1?Joint.LFoot:Joint.RFoot,next=first===Joint.LFoot?Joint.RFoot:Joint.LFoot;
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch()}));
    for(const j of [Joint.LFoot,Joint.RFoot]){
      const x=j===Joint.LFoot?5:-5;
      pose[j-2].at.set(x,45,0);
      pose[j-1].at.set(x,26,12);
      pose[j].at.set(x,soleHeight(0),0);
    }
    const floor=foot=>foot.at.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y));
    let start,low=Infinity,bottom,prior,peak=0;
    for(let i=-2;i<=Math.ceil(.48*hz);i++){
      const t=i*dt;
      s.live=1+t;
      p.actionPhase=.918+.36*t;
      p.air=t<0;
      p.z=t<0?.03:0;
      if(t>.17){p.actionId=A.CelebrateScore;s.phase=P.Inbound;}
      const height=45+5*lib.smooth(t/.16);
      pose[0].at.y=height;
      pose[5].at.y=pose[12].at.y=height;
      pose[first].at.y=soleHeight(0)+(t<0||t>.13?2:0);
      pose[next].at.y=soleHeight(0)+(t<.23?2:0);
      const out=land(s,p,pose,v(),dt,i===-2,false);
      if(i<0)continue;
      assert.ok(Math.abs(Math.min(floor(out[first]),floor(out[next])))<1e-6);
      if(!i)start=out[0].at.y;
      if(out[0].at.y<low){low=out[0].at.y;bottom=t;}
      if(i)peak=Math.max(peak,(out[0].at.y-prior)*hz);
      prior=out[0].at.y;
      assert.equal(pose[0].at.y,height);
      if(t>.46)assert.equal(out,pose);
    }
    // The 86 ms compression minimum lies between samples. The asymmetric
    // recovery curve can put the lowest sampled pose on either side.
    assert.ok(Math.abs(bottom-.086)<dt);
    assert.ok(Math.abs(start-low-4.35)<.05&&peak<45);
  });
}

test('Euro landing discards the old support on interruption and grounded seek',()=>{
  const {createEuroLanding,A,P,F,v,yawPitch,soleHeight}=lib;
  const pose=Array.from({length:57},()=>({at:v(0,soleHeight(0),0),rotation:yawPitch()}));
  for(const reason of ['block','stun','busy','seek','serial','jump','guard']){
    const land=createEuroLanding(),s={live:1,phase:P.Shot,owner:0};
    const p={index:0,actionId:A.EuroStep,actionPhase:.90,actionSide:1,actionFlags:F.ReleasePassed,
      actionSerial:1,z:.03,air:true};
    const sample=()=>land(s,p,pose,v(),1/60,false,false);
    sample();
    s.live+=1/60;
    Object.assign(p,{z:0,air:false,actionPhase:.918});
    assert.notEqual(sample(),pose);
    s.live+=1/60;
    s.blocked=reason==='block';
    p.stun=reason==='stun';
    if(reason==='serial')p.actionSerial++;
    if(reason==='jump')p.air=true;
    if(reason==='guard')p.actionId=A.GuardStance;
    assert.equal(land(s,p,pose,v(),1/60,reason==='seek',reason==='busy'),pose);
    p.actionId=A.Idle;
    s.blocked=p.stun=p.air=false;
    assert.equal(sample(),pose);
  }
});

test('Euro shallow exchange leaves the next grounded stride alone',()=>{
  const {createEuroLanding,A,P,F,v,yawPitch,soleHeight,Joint}=lib;
  const pose=Array.from({length:57},()=>({at:v(0,46,0),rotation:yawPitch()}));
  const p={index:0,actionId:A.EuroStep,actionPhase:.90,actionSide:-1,actionSerial:1,
    actionFlags:F.ReleasePassed};
  const land=createEuroLanding(),s={phase:P.Shot,owner:0};
  for(let i=-1;i<=32;i++){
    s.live=1+i/120;
    p.air=i<0;
    p.z=i<0?.04:0;
    p.actionPhase=.918+i*.003;
    if(i>24){p.actionId=A.CelebrateScore;s.phase=P.Inbound;}
    const r=pose[Joint.RFoot],l=pose[Joint.LFoot];
    r.at.y=soleHeight(0)+(i<0||i>14&&i<30?2:i===14?.2:0);
    l.at.y=soleHeight(0)+(i<14||i>30?1:i===14?.2:0);
    const out=land(s,p,pose,v(),1/120,i===-1,false);
    if(i>=30)assert.ok(out[Joint.RFoot].at.distanceTo(r.at)<1e-8);
  }
});

test('a short running Euro settles the selling foot before full hip load and keeps its pin',()=>{
  for(const hand of [-1,1])for(const hz of [60,120,144])for(const unit of [.017,.019,.022]){
    const range=createEuroRange();
    let pin;
    for(let i=1;i/hz<.35;i++){
      const t=i/hz,origin=v(hand*t*4,0,t*3/unit);
      const p={index:0,actionId:27,actionSerial:1,actionSide:-hand,actionPhase:t,
        vx:0,vy:t>.18?5.5:3};
      const split=range({owner:0,phase:1},p,hand,x,z,origin,0,false);
      const f={...foot(),rise:4,pitch:.23,angle:t};
      split.sole(hand,f);
      if(t<.16)continue;
      assert.ok(f.planted&&Math.abs(f.pitch)<1e-8);
      const world=f.at.clone().add(origin);
      if(!pin)pin=world;
      assert.ok(world.distanceTo(pin)<1e-7);
    }
  }
});

test('Euro unwinds the sell through the brake and carries past both midlines',()=>{
  const {yawPitch,torso,Joint,gatherSocket}=lib;
  for(const hand of [-1,1])for(const hz of [60,120,144]){
    const range=createEuroRange(),s={owner:0,phase:1};
    const p={index:0,actionId:27,actionSide:-hand,actionSerial:1,faceX:0,faceY:1,vx:0,vy:2};
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch()}));
    let prev,loaded=0;
    for(let i=0;i<=hz*.7;i++){
      const t=p.actionPhase=i/hz;
      if(t<=.1)continue;
      const split=range(s,p,hand,x,z,v(),0,false);
      const chest=yawPitch(-hand*.54,.23,hand*.08),before=chest.clone();
      split.draw(chest);
      if(t<=.26||t>=.57)assert.deepEqual(chest,before);
      assert.ok(v(0,1).applyQuaternion(chest).y>=v(0,1).applyQuaternion(before).y-1e-8);
      if(prev)assert.ok(chest.angleTo(prev)*hz<12);
      prev=chest;
      if(t<.4||t>.45)continue;
      loaded++;
      const hip=v(0,50+split.load(v()));
      torso(pose,hip,yawPitch(),chest,yawPitch());
      const ball=v();
      gatherSocket(s,p,pose,ball,hand,true,undefined,6.6);
      split.tuck(ball);
      const axis=v(1).applyQuaternion(chest).setY(0).normalize();
      assert.ok(hand*(ball.x-hip.x)<0);
      assert.ok(hand*ball.clone().sub(pose[Joint.Chest].at).dot(axis)<0);
      assert.ok(ball.z>pose[Joint.Chest].at.z);
    }
    assert.ok(loaded>=3);
  }
});

test('Euro draw is reproducible on seek and absent during interruption',()=>{
  const range=createEuroRange(),s={owner:0,phase:1};
  const p={index:0,actionId:27,actionSide:-1,actionPhase:.42,actionSerial:1};
  const sample=init=>{
    const q=lib.yawPitch(-.6,.2,.1);
    range(s,p,1,x,z,v(),0,init).draw(q);
    return q;
  };
  const expected=sample(false);
  assert.equal(range({...s,blocked:true},p,1,x,z,v(),0,false),undefined);
  assert.deepEqual(sample(true),expected);
  p.actionPhase=.69;
  sample(false);
  p.actionPhase=.42;
  assert.deepEqual(sample(false),expected);
});

for(const firstRight of [true,false]){
  test(`Euro recovery clears a moving low shoe after ${firstRight?'right':'left'} support at 60 Hz`,()=>{
    const {createEuroLanding,A,P,F,Joint,v,yawPitch,soleHeight}=lib;
    const first=firstRight?Joint.RFoot:Joint.LFoot,free=firstRight?Joint.LFoot:Joint.RFoot;
    const dt=1/60;
    function step(travel,room){
      const land=createEuroLanding(),history=[];
      const p={index:0,actionId:A.EuroStep,actionSide:firstRight?1:-1,actionSerial:7,
        actionFlags:F.ReleasePassed,air:0,z:0,actionPhase:0};
      const s={live:0,phase:P.Shot,owner:0};
      for(let i=-3;i<=9;i++){
        s.live=2+i*dt;
        p.z=i<0?.008*i*i:0;
        p.actionPhase=.916+.006*i;
        const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch()}));
        pose[0].at.y=45;
        for(const j of [first,free]){
          const x=j===Joint.RFoot?-6:6;
          pose[j-2].at.set(x,45,0);
          pose[j-1].at.set(x,24,11);
          pose[j].at.set(x,soleHeight(0)+(i<0?-i:j===free&&i<7?room:0),
            j===free?travel*(Math.min(i,7)-3):0);
        }
        const out=land(s,p,pose,v(),dt,i===-3,false);
        const f=out[free],pitch=-Math.asin(v(0,0,1).applyQuaternion(f.rotation).y);
        assert.equal(f.at.z,pose[free].at.z);
        assert.equal(f.at.x,pose[free].at.x);
        if(i>=0)assert.ok(Math.abs(out[first].at.y-soleHeight(0))<1e-8);
        if(i>=0&&i<7)assert.ok(Math.abs(pose[free].at.y-soleHeight(0)-room)<1e-8);
        if(i>=0)history.push({gap:f.at.y-soleHeight(pitch),pitch});
      }
      return history;
    }
    const swing=step(1.35,.36),still=step(0,.36),high=step(1.35,2);
    assert.ok(swing[0].gap>.36&&swing[3].gap>swing[0].gap&&swing[3].pitch>0);
    assert.ok(swing[3].gap>swing[6].gap&&swing[6].gap>.36);
    for(let i=0;i<7;i++){
      assert.ok(Math.abs(still[i].gap-.36)<1e-8);
      assert.ok(Math.abs(high[i].gap-2)<1e-8);
    }
    for(const f of swing.slice(7))assert.ok(Math.abs(f.gap)<1e-8&&Math.abs(f.pitch)<1e-8);
  });
}
