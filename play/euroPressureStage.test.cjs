const {test}=require('node:test');
const assert=require('node:assert/strict');
// Keep the production performance passes. Only camera anticipation is
// absent from these synthetic states.
const lib=require('esbuild').build({stdin:{resolveDir:__dirname,contents:`
  export {createPerformance} from './performance';
  export {createSocketGuard} from './contact';
  export {gameAthlete,gameBallRadius} from './size';
  export {fingerPads} from '../toon/grip';
  export {digitIndex,fingerPath,Joint} from '../toon/mesh';
  export {Vector3} from 'three';
`},bundle:true,platform:'node',write:false,plugins:[{name:'no-camera',setup(build){
  build.onResolve({filter:/\/cartoonRig$/},()=>({path:'camera',namespace:'test'}));
  build.onLoad({filter:/.*/,namespace:'test'},()=>({
    contents:'export const courtMotion=(_,p)=>({floorActor:p,m:undefined})'
  }));
}}]}).then(({outputFiles})=>{
  const mod={exports:{}};
  new Function('module','exports','require',outputFiles[0].text)(mod,mod.exports,require);
  return mod.exports;
});
let m;
test.before(async()=>{m=await lib;});

// Measure each pad against the final displayed sphere, independently of
// the driver's logical contact flag and the defender's own pose.
function gap(f,world,b,h){
  const palm=f.pose[h===1?m.Joint.LPalm:m.Joint.RPalm];
  const centre=world.clone().multiplyScalar(1/b.unit).sub(f.origin);
  const pad=new m.Vector3(0,-3.69,0).applyQuaternion(palm.rotation).add(palm.at);
  let min=pad.distanceTo(centre)-1.15;
  m.fingerPads.forEach((pads,index)=>{
    const path=m.fingerPath(h,index);
    pads.forEach((radius,k)=>{
      const bone=f.pose[m.digitIndex(h,index)+k];
      const dir=path[k+1].clone().sub(path[k]).applyQuaternion(bone.rotation);
      const t=Math.max(0,Math.min(1,centre.clone().sub(bone.at).dot(dir)/dir.lengthSq()));
      min=Math.min(min,bone.at.clone().addScaledVector(dir,t).distanceTo(centre)-radius);
    });
  });
  return min*b.unit-m.gameBallRadius;
}

function check(hz,side,body,speed,dist,angle,face,warm,last=false){
  const b=m.gameAthlete(body);
  const world=new m.Vector3(),fit=m.createSocketGuard(b);
  const p={id:body,index:0,team:side>0?0:1,x:6*side,y:0,z:0,vx:side*speed,vy:0,
    faceX:side*Math.cos(face),faceY:side*Math.sin(face),pose:'None',actionSide:-side,
    actionPartner:-1,actionSerial:1,actionFlags:0,actionSpan:1.1,hold:0,air:0,stun:0,
    down:0,lay:0,crossAge:0,hand:side,shotCue:0,dribble:0,dribblePhase:0,actionId:27};
  const d={...p,id:'jade',team:1-p.team,index:3,faceX:-side,faceY:0,actionId:11,actionPartner:0};
  const rest=['kai','val','teo','kira'].map((id,k)=>({...p,id,index:[1,2,4,5][k],
    team:k<2?p.team:d.team,actionId:0,actionSide:0,x:k-2,y:4,vx:0}));
  const s={players:[p,rest[0],rest[1],d,rest[2],rest[3]],teamSize:3,time:60,clock:10,owner:0,actor:0,team:p.team,courtLen:28,courtWid:15,rimInset:1.5,
    possessionId:0,phase:1,ballY:-.23,freeze:0,human:p.team,playElapsed:0,playDuration:1};
  if(last){
    s.players=[d,rest[2],rest[3],rest[0],rest[1],p];
    s.players.forEach((actor,index)=>actor.index=index);
    d.actionPartner=s.owner=s.actor=p.index;
  }
  const stage=m.createPerformance(s,()=>({}));
  let worst=0,shift=0,intrusion=0,peak=0,prior;
  for(let i=warm?-Math.round(.33*hz):0;i<.79*p.actionSpan*hz;i++){
    const t=i/hz,age=t-.79*p.actionSpan;
    p.x=side*(6+t*speed);
    d.x=p.x+(dist||3)*side*Math.cos(angle);
    d.y=dist*side*Math.sin(angle);
    p.actionId=t<0?5:27;
    p.actionSerial=t<0?1:2;
    p.actionAge=Math.max(0,t);
    d.actionAge=t;
    d.actionPhase=p.actionPhase=p.actionAge/p.actionSpan;
    p.air=Math.max(0,age+.27);
    p.z=1.28*Math.max(0,1-((age-.12)/.39)**2);
    d.air=Math.max(0,age+.15);
    d.z=Math.max(0,.7*(1-(age/.25)**2));
    Object.assign(s,{live:1+t,ballZ:1.8+p.z,ballX:p.x+side*.23});
    stage.sample({}, {...s},s.live,world);
    const owner=stage.actors[s.owner],f=owner.frame;
    assert.equal(owner.id,p.id);
    if(p.actionPhase<=.23)continue;
    assert.equal(f.contact,true);
    const l=gap(f,world,b,1),r=gap(f,world,b,-1);
    const separation=p.actionPhase<.605?Math.max(l,r):Math.min(l,r);
    worst=Math.max(worst,separation);
    const local=world.clone().multiplyScalar(1/b.unit).sub(f.origin);
    const clear=local.clone();
    fit(f.pose,clear,p.hand,true);
    intrusion=Math.max(intrusion,clear.distanceTo(local)*b.unit);
    shift=Math.max(shift,world.distanceTo(f.ball.clone().multiplyScalar(b.unit)));
    const palms=[m.Joint.LPalm,m.Joint.RPalm].map(j=>f.pose[j].rotation.clone());
    if(prior&&p.actionPhase<.605)for(let k=0;k<2;k++)
      peak=Math.max(peak,prior[k].angleTo(palms[k])*hz);
    prior=palms;
  }
  return {hz,side,body,speed,dist,angle,face,warm,worst,shift,intrusion,peak};
}
for(const hz of [60,120,144])for(const side of [-1,1]){
  test(`Euro draw against live screen, ${hz} Hz side ${side}`,t=>{
    const rows=[];
    for(const warm of [false,true])for(const dist of [0,.67])
      rows.push(check(hz,side,'malik',1,dist,0,0,warm));
    rows.push(check(hz,side,'malik',2,.67,0,0,true));
    for(const angle of [-.45,.45])rows.push(check(hz,side,'mina',2,.72,angle,-angle,true));
    for(const row of rows){
      t.diagnostic(JSON.stringify(row));
      assert.ok(row.worst<=Number.EPSILON,JSON.stringify(row));
      assert.equal(row.shift,0);
    }
  });
  test(`Euro squeezed crossing, ${hz} Hz side ${side}`,t=>{
    const rows=[check(hz,side,'malik',1,.55,0,0,true),
      check(hz,side,'malik',2,.55,0,.8,true),check(hz,side,'mina',1,.55,0,.8,true)];
    for(const row of rows)t.diagnostic(JSON.stringify(row));
    for(const row of rows){
      assert.ok(row.worst<=0,JSON.stringify(row));
      assert.equal(row.shift,0);
      assert.ok(row.intrusion<=0,JSON.stringify(row));
    }
  });
}

test('Euro clearance survives swapping the receiving and defending trios',()=>{
  for(const hz of [60,120,144])for(const side of [-1,1]){
    const args=[hz,side,'malik',2,.55,0,.8,true];
    const last=check(...args,true);
    assert.deepEqual(last,check(...args));
    assert.equal(last.intrusion,0);
    assert.equal(last.shift,0);
    assert.equal(last.worst,0);
  }
});
