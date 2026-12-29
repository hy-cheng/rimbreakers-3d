const test=require('node:test');
const assert=require('node:assert/strict');
const {Vector3,Quaternion,Line3}=require('three');
const dir=process.env.RB_BETWEEN_REPLAYS;
// Supply <case>-{driver,measured,base,final}.json.gz from the installed
// capture and the two full warm-start QA runs. Never synthesize missing rows.
const load=name=>JSON.parse(require('node:zlib').gunzipSync(
  require('node:fs').readFileSync(require('node:path').join(dir,name+'.json.gz'))));
const v=a=>new Vector3().fromArray(a);
const q=a=>new Quaternion().fromArray(a);

function aperture(a,b,t,radius){
  const at=j=>v(a.joints[j]).lerp(v(b.joints[j]),t);
  const ball=v(a.world).lerp(v(b.world),t);
  const [right,left]=[7,14].map(j=>{
    const shin=new Line3(at(j),at(j-1));
    const near=shin.closestPointToPoint(ball,true,new Vector3());
    assert.ok(near.distanceTo(ball)>radius+.10,'shin or knee at '+(a.i+t));
    const h=(ball.y-shin.start.y)/(shin.end.y-shin.start.y);
    return shin.at(Math.max(0,Math.min(1,h)),new Vector3()).setY(0);
  });
  const axis=left.sub(right),offset=ball.setY(0).sub(right);
  return {depth:axis.x*offset.z-axis.z*offset.x,u:axis.dot(offset)/axis.lengthSq()};
}

for(const key of ['260','323','Kira'])test('installed split '+key,{skip:!dir},()=>{
  const read=s=>load(key+'-'+s);
  const {rows,entry,release,slot}=read('final'),base=read('base').rows;
  const driver=read('driver'),capture=read('measured').rows;
  const states=new Map(driver.rows.map(r=>[r.i,r.state]));
  const begin=rows.findIndex(r=>r.i===entry);
  const gap=rows.findIndex((r,k)=>k>begin&&r.actionId===5);
  const shot=rows.findIndex((r,k)=>k>gap&&r.actionId===26);
  assert.ok(begin>0&&gap>begin&&shot>gap);
  const lane=k=>{
    const s=states.get(rows[k].i),p=s.players[slot];
    return Math.sign((s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX);
  };
  const side=lane(gap),flip=rows.findIndex((r,k)=>k>=begin&&lane(k)===side);
  assert.equal(lane(begin),-side);
  const start=rows[begin],prior=rows[begin-1],support=side>0?7:14;
  for(const [j,ankle] of [7,14].entries()){
    const step=v(start.joints[ankle]).distanceTo(v(prior.joints[ankle]));
    assert.ok(step<(ankle===support?.015:.065),'entry ankle '+ankle);
    assert.ok(q(start.feet[j]).angleTo(q(prior.feet[j]))<.12,'entry pivot');
  }
  for(let k=begin;k<=flip;k++)
    assert.ok(rows[k].joints[0][1]<=rows[k-1].joints[0][1]+.005,'pre-load rise');
  const speed=k=>driver.fps*v(rows[k].world).sub(v(rows[k-1].world)).setY(0).length();
  assert.ok(Math.abs(speed(flip)-speed(flip+1))<1.5,'floor momentum');
  let last,crossings=0;
  const lows=[];
  for(let k=begin;k<shot;k++){
    const a=rows[k],b=rows[k+1];
    if(a.world[1]<capture[k].ballRadius+.02&&a.world[1]<rows[k-1].world[1]&&a.world[1]<=b.world[1])lows.push(k);
    for(let n=0;n<40;n++){
      const p=aperture(a,b,n/40,capture[k].ballRadius);
      if(last&&last.depth*p.depth<0){
        if(p.u>0&&p.u<1){
          assert.ok(last.depth>0);
          crossings++;
        }else assert.ok(side*(p.u-.5)>.5);
      }
      last=p;
    }
    if(k>=gap-1){
      assert.ok(a.digitGap[side>0?1:0]<.02);
      a.wrists.forEach((w,j)=>assert.ok(q(w).angleTo(q(b.wrists[j]))<Math.PI/12));
    }
  }
  assert.equal(crossings,1);
  assert.deepEqual(lows,[flip]);
  rows.forEach((r,k)=>{
    assert.equal(r.i,capture[k].i);
    assert.equal(r.contact,base[k].contact);
    if(r.i<entry||r.i>=release){
      assert.deepEqual(r.world,base[k].world);
      assert.deepEqual(r.joints,base[k].joints);
    }
  });

  // Exercise history invalidation with actual joint and quaternion samples.
  const bundle=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
    export {createBetweenPickup} from './actions/betweenPickup';
    export {soleHeight} from '../toon/shoes';
  `},
    bundle:true,write:false,platform:'node',format:'cjs'});
  const mod={exports:{}};
  new Function('module','exports','require',bundle.outputFiles[0].text)(mod,mod.exports,require);
  const body=driver.bodies[slot],u=body.unit;
  for(const row of rows.slice(begin,shot+13)){
    const floor=[7,14].map((ankle,j)=>{
      const forward=new Vector3(0,0,1).applyQuaternion(q(row.feet[j]));
      return row.joints[ankle][1]-u*mod.exports.soleHeight(-Math.asin(forward.y));
    });
    assert.ok(Math.min(...floor)<.01,'missing support '+row.i);
  }
  for(const mode of ['live','seek','interrupted','stalled','ordinary','cancel','repeat','blocked','absent','lost']){
    const update=mod.exports.createBetweenPickup(body);
    for(let k=begin-1;k<=begin+2;k++){
      const row=capture[k],s=states.get(row.i),origin=v(row.root).divideScalar(u);
      const pose=row.joints.slice(0,19).concat(row.digits).map((a,j)=>({
        at:v(a).divideScalar(u).sub(origin),rotation:q(row.quats[j])}));
      const ball=v(row.world).divideScalar(u),before=ball.clone(),first=k===begin;
      const p={...s.players[slot]};
      if(mode==='ordinary'||(mode==='cancel'&&k===begin+1))p.scoreStyle=0;
      if(mode==='absent')delete p.scoreStyle;
      if(mode==='repeat'&&k===begin+1)p.actionSerial++;
      const state=mode==='blocked'&&first?{...s,blocked:true}:mode==='lost'&&first?{...s,owner:-1}:s;
      update(state,p,{pose,origin,ball,contact:row.contact,guided:false},
        first&&mode==='stalled'?.1:1/60,first&&mode==='seek',row.ballRadius/u,!(first&&mode==='interrupted'));
      if(k>begin)assert.equal(ball.distanceTo(before)>1e-6,mode==='live',mode);
    }
  }
});

// State isolation only. Geometry and clearance require the installed traces above.
test('only a continuous transfer can lend its receiving side to ordinary dribble',()=>{
  const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
    export {createBetweenPickup} from './actions/betweenPickup';
    export {rest} from '../toon/rig';
    export {gameAthlete} from './size';
  `},bundle:true,platform:'node',write:false});
  const mod={};
  new Function('module',outputFiles[0].text)(mod);
  const {createBetweenPickup,rest,gameAthlete}=mod.exports;
  const body=gameAthlete('malik');
  for(const side of [-1,1])for(const hz of [60,120]){
    for(const cut of ['live','reverse','possession','seek','gap','stun','serial','tag']){
      const update=createBetweenPickup(body);
      const s={live:0,owner:0,phase:1,possessionId:1,ballZ:1,ballY:0};
      const p={index:0,x:0,y:0,z:0,faceX:0,faceY:1,actionFlags:0};
      function step(id,serial,lane,phase,style){
        s.live+=1/hz;s.ballX=lane*.3;
        Object.assign(p,{actionId:id,actionSerial:serial,actionPhase:phase,scoreStyle:style,
          actionSpan:1,pose:id===5?'None':side>0?'OB_Between_L':'OB_Between_R'});
        const frame={pose:rest(body),origin:new Vector3(),ball:new Vector3(0,1/body.unit,0),contact:true};
        const before=frame.ball.clone();
        update(s,p,frame,serial===3&&cut==='gap'?.08:1/hz,serial===3&&cut==='seek',6,true);
        return !before.equals(frame.ball);
      }
      assert.equal(step(5,1,-side,0,0),false);
      const action=side>0?22:23;
      step(action,2,-side,.1,5);
      assert.ok(step(action,2,side,.8,5));
      p.crossAge=.1;
      if(cut==='possession')s.possessionId++;
      if(cut==='stun')p.stun=1;
      assert.equal(step(5,cut==='serial'?4:3,cut==='reverse'?-side:side,0,cut==='tag'?3:0),
        cut==='live',cut);
    }
  }
});

// C5 raw Chromium visitor arrays, sampled from startup. Each row stores
// {i,contact,world,joints} in metres. Half ticks keep the prior action ID.
const c5=process.env.RB_BETWEEN_C5;
for(const key of ['between260','between323','betweenKira'])test('single C5 passage '+key,{skip:!c5},()=>{
  const read=file=>JSON.parse(require('node:zlib').gunzipSync(
    require('node:fs').readFileSync(require('node:path').join(c5,file+'.gz'))));
  const tape=read(key+'-action-driver.json'),base=read(key+'-base');
  const {entry,release,slot}=tape;
  const shot=tape.rows.find(r=>r.i>entry&&r.state.players[slot].actionId===26).i;
  for(const rate of ['native','half']){
    const rows=read(key+'-'+rate),step=rate==='native'?1:.5;
    assert.equal(rows.length,(base.length-1)/step+1);
    let last,passes=0,lows=0;
    for(let k=0;k<rows.length;k++){
      const a=rows[k],b=rows[k+1];
      if(step===1){
        assert.equal(a.contact,base[k].contact);
        if(a.i<entry||a.i>=release)assert.deepEqual(a,base[k]);
      }
      if(a.i<entry||a.i>=shot)continue;
      assert.equal(b.i-a.i,step);
      const radius=tape.rows[Math.floor(a.i)-tape.rows[0].i].radius;
      if(a.world[1]<=radius+1e-6&&rows[k-1].world[1]>radius+1e-6){
        assert.equal(a.i,base.find(r=>r.i>=entry&&r.world[1]<=radius+1e-6).i);
        lows++;
      }
      for(let n=0;n<20;n++){
        const p=aperture(a,b,n/20,radius);
        if(last&&last.depth*p.depth<0&&p.u>0&&p.u<1){
          assert.ok(last.depth>0);
          passes++;
        }
        last=p;
      }
    }
    assert.equal(passes,1);
    assert.equal(lows,1);
  }
});
