const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Vector3}=require('three');
const {buildSync}=require('esbuild');
const code=buildSync({entryPoints:[require.resolve('./actions/euroHands.ts')],
  platform:'node',format:'cjs',bundle:true,write:false,external:['three']});
const lib={exports:{}};
new Function('module','exports','require',code.outputFiles[0].text)(lib,lib.exports,require);
const {euroHands}=lib.exports;
const v=(...xyz)=>new Vector3(...xyz);
const fields=['normal','fingers','target','hinge'];

// Local geometry only. No simulated players, action clocks or ball flight.
function sample(fit,side,hand,t,held,r,ball){
  const chest=v(),shoulder=v(side*8,5.3,0),hinge=v(side,-1,-1);
  const arm={target:v(side*3,-15,13),normal:v(-side,0,0),fingers:v(0,-1,0)};
  const before=JSON.stringify([arm,hinge,ball]);
  const out=fit(side,hand,t,held,shoulder,chest,ball,v(1),v(0,0,1),r,arm,hinge);
  assert.equal(JSON.stringify([arm,hinge,ball]),before);
  return Object.fromEntries(fields.map(k=>[k,out[k].clone()]));
}

test('Euro pad stays tangent on either side and the guide clears independently',()=>{
  const fit=euroHands();
  for(const hand of [-1,1])for(const r of [6.6,7.8]){
    for(const side of [hand,-hand]){
      const ball=v(hand*6,-3,17);
      const {normal,fingers,target}=sample(fit,side,hand,.60,true,r,ball);
      const pad=target.add(v(side*8,5.3)).addScaledVector(fingers,3.74);
      assert.ok(Math.abs(normal.dot(fingers))<1e-8);
      assert.ok(pad.addScaledVector(normal,r+1.15).distanceTo(ball)<1e-8);
    }
    const high=v(hand*25,16,8);
    const guide=sample(fit,-hand,hand,.71,true,r,high);
    assert.ok(guide.target.add(v(-hand*8,5.3)).distanceTo(high)>2*r);
  }
});

test('Euro free wrist ignores ball position on either side of .79 and after seek',()=>{
  const fit=euroHands();
  for(const t of [.7898,.791,.81,.87,.918,.965]){
    for(const side of [-1,1]){
      const a=sample(fit,side,1,t,false,7,v(8,36,19));
      sample(fit,-side,-1,.32,true,7,v(-10,-14,15));
      const b=sample(fit,-side,-1,t,false,7,v(250,300,-70));
      const c=sample(euroHands(),side,1,t,false,7,v(-60,90,10));
      for(const k of fields){
        assert.ok(a[k].distanceTo(c[k])<1e-9);
        assert.ok(a[k].distanceTo(b[k].multiply(v(-1,1,1)))<1e-9);
      }
    }
  }
});

test('Euro follows the outside pad through the first free sample',()=>{
  const fit=euroHands();
  for(const hand of [-1,1])for(const r of [6.6,7.8]){
    const last=sample(fit,hand,hand,.788,true,r,v(hand*15.5,35.7,1.6));
    const free=sample(fit,hand,hand,.79,false,r,v());
    // A return to the forward jumper socket would take the hand away
    // from the previous contact by more than a ball diameter.
    assert.ok(last.target.distanceTo(free.target)<2);
    assert.ok(last.fingers.angleTo(free.fingers)<.25);
    assert.ok(last.normal.angleTo(free.normal)<.12);
  }
});

test('Euro turns into a long pickup continuously at 60, 120 and 144 Hz',()=>{
  const fit=euroHands();
  for(const hand of [-1,1])for(const side of [hand,-hand]){
    for(const hz of [60,120,144]){
      let prev;
      for(let i=0;i<=hz/2;i++){
        const t=i/hz;
        const ball=v(hand*5,-21+18*t,17);
        const cur=sample(fit,side,hand,t,true,7,ball);
        assert.ok(Math.abs(cur.normal.dot(cur.fingers))<1e-7);
        if(prev){
          assert.ok(prev.normal.angleTo(cur.normal)*hz<18);
          assert.ok(prev.fingers.angleTo(cur.fingers)*hz<18);
        }
        prev=cur;
      }
      const low=v(hand*5,-21,17);
      const near=low.clone().sub(v(side*8,5.3)).normalize();
      assert.ok(sample(fit,side,hand,.15,true,7,low).normal.dot(near)>
        sample(fit,side,hand,.04,true,7,low).normal.dot(near));
    }
  }
});

test('Euro free wrist moves continuously through snap and follow at each refresh rate',()=>{
  for(const hz of [60,120,144])for(const hand of [-1,1]){
    const fit=euroHands();
    let prev;
    // Stop before the live driver takes over from the isolated arm fixture.
    for(let k=0;k<=.15*hz;k++){
      const cur=sample(fit,hand,hand,.79+k/hz,false,7,v());
      if(prev){
        assert.ok(prev.normal.angleTo(cur.normal)*hz<40);
        assert.ok(prev.fingers.angleTo(cur.fingers)*hz<40);
      }
      prev=cur;
    }
  }
});

test('Euro takes a long rising gather on the near face without rotating a close grip',()=>{
  for(const hand of [-1,1]){
    const fit=euroHands(),near=v(0,-1,0);
    const receive=(height,t)=>sample(fit,hand,hand,t,true,7,v(hand*8,5.3-height,0));
    const far=receive(39,.14);
    assert.ok(far.normal.dot(near)>.5);
    assert.ok(Math.abs(far.normal.dot(far.fingers))<1e-8);
    assert.deepEqual(receive(18,.14).normal,receive(18,.04).normal);
  }
});

test('Euro folds a long incoming reach before seating, mirrored at each refresh rate',()=>{
  for(const hz of [60,120,144])for(const hand of [-1,1])for(const side of [hand,-hand]){
    const fit=euroHands(),guide=side!==hand;
    const shoulder=v(side*8,5,0),chest=v(),r=7.75;
    const arm={target:v(0,-24,14).setLength(27.7),normal:v(-side),fingers:v(0,-1)};
    let last=0;
    for(let i=0;i<=hz/20;i++){
      // Sweep a rising ball past the reach limit with an extended incoming arm.
      const u=i*20/hz,t=.11+.055*u;
      const ball=shoulder.clone().add(v(-side*(guide?4:7),-35+23*u,guide?16:25));
      const {target,fingers,normal}=fit(side,hand,t,true,shoulder,chest,ball,
        v(1),v(0,0,1),r,arm,v(side,-1,-1));
      const d=target.length();
      assert.ok(Math.abs(normal.dot(fingers))<1e-7);
      if(i===Math.round(hz/60))assert.ok(d<27.4);
      if(last)assert.ok(d<last+.15);
      if(u>=.8){
        const pad=target.clone().add(shoulder).addScaledVector(fingers,3.74);
        assert.ok(pad.addScaledVector(normal,r+1.15).distanceTo(ball)<1e-7);
      }
      last=d;
    }
  }
});

test('Euro guide rolls around the cross and opens without losing its pad',()=>{
  for(const hand of [-1,1])for(const hz of [60,120,144]){
    const fit=euroHands(),side=-hand,shoulder=v(side*8,5.3),r=7;
    let prev;
    for(let i=Math.ceil(.2*hz);i<=.605*hz;i++){
      const t=i/hz,ball=v(hand*3,-5,16);
      const cur=sample(fit,side,hand,t,true,r,ball);
      const centre=cur.target.clone().add(shoulder).addScaledVector(cur.fingers,3.74)
        .addScaledVector(cur.normal,r+1.15);
      assert.ok(centre.distanceTo(ball)<1e-6);
      assert.ok(Math.abs(cur.normal.dot(cur.fingers))<1e-7);
      if(prev)assert.ok(prev.normal.angleTo(cur.normal)*hz<8);
      prev=cur;
    }
    const ball=v(hand*3,-5,16);
    const aim=t=>sample(fit,side,hand,t,true,r,ball).normal.z;
    assert.ok(aim(.32)<aim(.22)&&aim(.6)<aim(.45));
    const interrupted=t=>sample(fit,side,hand,t,false,r,ball);
    assert.deepEqual(interrupted(.32),interrupted(.2));
  }
});

test('Euro shooting elbow returns progressively before the outside reach',()=>{
  for(const hand of [-1,1])for(const hz of [60,120,144]){
    const fit=euroHands(),ball=v(-hand*3,-6,18);
    let last;
    for(let i=Math.ceil(.43*hz);i<=.59*hz;i++){
      const cur=sample(fit,hand,hand,i/hz,true,7,ball);
      if(last)assert.ok(last.angleTo(cur.hinge)*hz<14);
      last=cur.hinge;
    }
  }
});

test('Euro sell rolls the seated pair together before the waist sweep',()=>{
  for(const hand of [-1,1])for(const side of [hand,-hand]){
    const fit=euroHands(),ball=v(-side*6,-5,16);
    const at=t=>sample(fit,side,hand,t,true,7,ball);
    const entry=at(.16),sell=at(.21);
    assert.ok(sell.normal.z<entry.normal.z-.06);
    assert.ok(sell.hinge.z<entry.hinge.z-.04);
    for(const hz of [60,120,144]){
      for(let k=Math.ceil(.16*hz);k<.38*hz;k++){
        const {target,fingers,normal}=at(k/hz);
        const centre=target.add(v(side*8,5.3)).addScaledVector(fingers,3.74).addScaledVector(normal,8.15);
        assert.ok(centre.distanceTo(ball)<1e-6);
      }
    }
  }
});

test('Euro shooting pad rolls under then out while keeping a tangent grip',()=>{
  for(const hand of [-1,1]){
    const fit=euroHands(),ball=v(12*hand,16,9);
    const at=t=>sample(fit,hand,hand,t,true,7,ball);
    assert.ok(hand*(at(.675).normal.x-at(.728).normal.x)>.2);
    for(const hz of [60,120,144]){
      for(let i=Math.ceil(.60*hz);i<.78*hz;i++){
        const {target,fingers,normal}=at(i/hz);
        assert.ok(Math.abs(fingers.dot(normal))<1e-7);
        const centre=target.add(v(hand*8,5.3)).addScaledVector(fingers,3.74).addScaledVector(normal,8.15);
        assert.ok(centre.distanceTo(ball)<1e-6);
      }
    }
  }
});
