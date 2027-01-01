const {test}=require('node:test');
const assert=require('node:assert/strict');
// The real driver and athletes swipe at 60 Hz, with no browser or WebGL.
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearReach,reachLevel,reachMetres} from './gearReach';
export {createDriver} from '../play/driver';
export {gameAthlete} from '../play/size';
export {Joint,armJoint,digitIndex} from '../toon/mesh';
export {EWebAction as A,PlayPhase as P} from '../../sim/types';
export {Scene,Vector3,PerspectiveCamera,GreaterDepth} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createGearReach,reachLevel,reachMetres,createDriver,gameAthlete,armJoint,digitIndex,A,P,Scene,Vector3,PerspectiveCamera,GreaterDepth}=mod.exports;
const people=['mina_takahashi','malik'];

function stage(id='malik',left=false){
  const b=gameAthlete(id),driver=createDriver(b),scene=new Scene(),fx=createGearReach(scene);
  const floor={id,index:0,team:0,x:5,y:0,z:0,vx:0,vy:0,faceX:-1,faceY:0,pose:'None',actionId:A.Swipe,
    actionSerial:1,actionPartner:1,actionSide:left?-1:1,actionAge:0,actionSpan:8/60,actionPhase:0,actionFlags:0,
    hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:1,shotCue:0,dribble:0,dribblePhase:0,reach:true};
  const guard={...floor,id:'malik',index:1,team:1,actionId:A.Idle,actionPartner:0,x:3.9,faceX:1,reach:false};
  const s={players:[floor,guard],owner:1,team:1,courtLen:28,courtWid:15,rimInset:1.5,phase:P.Carry,
    ballX:4.2,ballY:.1,ballZ:.7,live:10,freeze:0,human:0,teamSize:3};
  const actor={b,floor,model:{},frame:undefined},ball=new Vector3();
  const pose=t=>{
    const swipe=t<8;
    Object.assign(floor,{actionId:swipe?A.Swipe:A.StealWhiff,actionSpan:swipe?8/60:.6,reach:swipe,
      actionAge:(swipe?t:t-8)/60,actionPhase:swipe?t/8:(t-8)/36});
    s.live=10+t/60;actor.frame=driver.sample(s,floor);ball.set(s.ballX,s.ballZ,s.ballY);
  };
  const paint=(list,reduced=false)=>fx.sample(s,[actor,{b,floor:guard,model:{}}],ball,list,reduced);
  return {b,s,floor,actor,ball,scene,fx,pose,paint,
    step(t,more={},reduced=false){pose(t);paint([cue(t,more)],reduced);return read(scene);}};
}
const cue=(age,more={})=>({id:'pickpocket',slot:0,tier:3,age,duration:36,phase:'trigger',serial:1,...more});
function read(scene){
  const mesh=scene.children.find(m=>m.name==='Gear reach'&&m.visible);
  if(!mesh)return;
  const {position,mist}=mesh.geometry.attributes;
  return {p:Array.from(position.array),n:Array.from(mesh.geometry.attributes.normal.array),
    u:Array.from({length:mist.count},(_,i)=>mist.getX(i)),alpha:mist.getY(0)};
}
const joint=(a,j)=>a.frame.pose[j].at.clone().add(a.frame.origin).multiplyScalar(a.b.unit);
const points=(r,keep)=>r.u.flatMap((u,i)=>keep(u)?[new Vector3().fromArray(r.p,i*3)]:[]);
const snapshot=a=>JSON.stringify([a.frame.pose,a.frame.origin,a.frame.ball,a.floor]);

for(const id of people)for(const left of [false,true])
  test(id+' '+(left?'left':'right')+' hand reaches past the swipe and returns, by tier',()=>{
    let prior=0;
    for(const tier of [1,2,3]){
      const scene=stage(id,left),arm=armJoint(left?1:-1);let peak=0,seen=0;
      for(let t=0;t<36;t++){
        scene.pose(t);const before=snapshot(scene.actor),at=scene.ball.clone();
        scene.paint([cue(t,{tier})]);
        assert.equal(snapshot(scene.actor),before);assert.deepEqual(scene.ball,at);
        const r=read(scene.scene);
        if(!r)continue;
        seen++;
        assert.ok(r.p.every(Number.isFinite)&&r.n.every(Number.isFinite));
        assert.ok(r.alpha>0&&r.alpha<=1);
        const wrist=joint(scene.actor,arm+2),elbow=joint(scene.actor,arm+1);
        const beyond=Math.max(...points(r,u=>u===1).map(p=>p.distanceTo(wrist)));
        peak=Math.max(peak,beyond);
        // The smoky end never leaves the athlete's own elbow.
        for(const p of points(r,u=>u<.05))assert.ok(p.distanceTo(elbow)<.13,'elbow '+p.distanceTo(elbow));
        assert.ok(Math.min(...points(r,()=>true).map(p=>p.y))>-.005,'floor');
        if(t===7){
          const solid=joint(scene.actor,digitIndex(left?1:-1,2)+3).distanceTo(wrist);
          assert.ok(beyond>solid+.30,'past the real fingers '+beyond+' '+solid);
        }
      }
      assert.ok(seen>=18&&seen<=32,'visible '+seen);
      assert.ok(peak>prior+.08,'tier '+tier+' '+peak);prior=peak;
      assert.equal(read(scene.scene),undefined);
      scene.fx.dispose();
    }
  });

test('the surface is one connected sheet with no torn or flipped panel',()=>{
  for(const id of people)for(const left of [false,true]){
    const s=stage(id,left);
    for(let t=0;t<24;t++){
      const r=s.step(t);if(!r)continue;
      const g=s.scene.children.find(m=>m.visible).geometry,index=g.index.array;
      const at=i=>new Vector3().fromArray(r.p,i*3);
      let long=0;
      for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++)
        long=Math.max(long,at(index[i+k]).distanceTo(at(index[i+(k+1)%3])));
      assert.ok(long<.2,id+' edge '+long+' at '+t);
      // One open border, where the sheet fades out at the elbow.
      const edges=new Map();
      for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){
        const e=[index[i+k],index[i+(k+1)%3]].sort((x,y)=>x-y).join();edges.set(e,(edges.get(e)??0)+1);
      }
      for(const [e,count] of edges)if(count===1)for(const i of e.split(','))assert.ok(r.u[i]<.12,'hole at '+r.u[i]);
    }
    s.fx.dispose();
  }
});

test('motion is continuous, and a held or repeated tick holds the picture',()=>{
  const s=stage();let before;
  for(let t=0;t<36;t++){
    const now=s.step(t);
    if(now){s.paint([cue(t)]);assert.deepEqual(read(s.scene),now);}
    if(now&&before){
      let most=0;
      for(let i=0;i<now.p.length;i+=3)most=Math.max(most,Math.hypot(now.p[i]-before.p[i],now.p[i+1]-before.p[i+1],now.p[i+2]-before.p[i+2]));
      assert.ok(most<.34,'tick '+t+' moved '+most);
      assert.ok(Math.abs(now.alpha-before.alpha)<.42);
    }
    if(before&&!now)assert.ok(before.alpha<.1);
    before=now;
  }
  s.fx.dispose();
});

test('only a live Pickpocket swipe by its wearer shows a hand',()=>{
  const s=stage();s.pose(4);
  for(const more of [{id:'noFly'},{id:'swipe'},{slot:1},{slot:5},{phase:'shot'},{tier:0},{age:36}]){
    s.paint([cue(4,more)]);assert.equal(read(s.scene),undefined,JSON.stringify(more));
  }
  s.paint([]);assert.equal(read(s.scene),undefined);
  for(const actionId of [A.Idle,A.StealWhiff,A.Contest]){s.floor.actionId=actionId;s.paint([cue(4)]);assert.equal(read(s.scene),undefined);}
  s.floor.actionId=A.Swipe;s.paint([cue(4)]);assert.ok(read(s.scene));
  s.paint([]);assert.equal(read(s.scene),undefined);
  s.fx.dispose();
});

test('winning the ball holds the open hand, then lets go, and rewinds, resets and disposal leave nothing',()=>{
  const s=stage();for(let t=0;t<7;t++)s.step(t);
  s.s.owner=0;const won=[];
  for(let t=7;t<24;t++){const r=s.step(t);if(r)won.push(r.alpha);}
  assert.ok(won.slice(0,6).length===6&&won.slice(0,6).every(a=>a>.95),'held '+won);
  assert.ok(won.length<=12,'let go in '+won.length);
  s.s.owner=1;s.fx.reset();
  assert.ok(s.scene.children.every(m=>!m.visible));
  const first=[];for(let t=0;t<12;t++)first.push(s.step(t));
  const live=stage(),second=[];for(let t=0;t<12;t++)second.push(live.step(t));
  assert.deepEqual(first.map(r=>r.alpha),second.map(r=>r.alpha));
  // A rewind inside the swipe restarts from that tick. Past it, nothing is invented.
  s.pose(3);s.paint([cue(3)]);assert.ok(read(s.scene));
  s.fx.reset();s.pose(14);s.paint([cue(14)]);assert.equal(read(s.scene),undefined);
  let disposed=0;
  for(const m of s.scene.children){m.geometry.addEventListener('dispose',()=>disposed++);m.material.addEventListener('dispose',()=>disposed++);}
  s.fx.dispose();live.fx.dispose();
  assert.ok(disposed>=3);assert.equal(s.scene.children.length,0);
});

test('a stun or fall lets go at once, even during a clean catch',()=>{
  for(const hurt of ['stun','down'])for(const won of [false,true]){
    const s=stage();for(let t=0;t<7;t++)s.step(t);
    if(won){s.s.owner=0;s.step(7);s.step(8);}
    const from=won?9:7;s.floor[hurt]=.5;let left=0,before=1;
    for(let t=from;t<from+12;t++){const r=s.step(t);if(!r)continue;left++;assert.ok(r.alpha<=before);before=r.alpha;}
    assert.ok(left<=6,hurt+' let go in '+left);s.fx.dispose();
  }
});

test('a swipe straight down the lens still shows a long arm in the picture',()=>{
  for(const at of [[9,1.2,0],[-2,1.2,0]])for(const left of [false,true]){
    const s=stage('malik',left),camera=new PerspectiveCamera();
    camera.position.set(...at);camera.lookAt(4.4,1,0);camera.updateMatrixWorld();
    let before;
    for(let t=0;t<16;t++){
      s.pose(t);s.fx.sample(s.s,[s.actor],s.ball,[cue(t)],false,camera);
      const r=read(s.scene);if(!r)continue;
      const mean=keep=>points(r,keep).reduce((a,p)=>a.add(p),new Vector3()).divideScalar(points(r,keep).length);
      const hand=mean(u=>u===1),wrist=joint(s.actor,armJoint(left?1:-1)+2);
      if(t>=6&&t<=10){
        const gap=hand.clone().sub(wrist),look=wrist.clone().sub(camera.position).normalize();
        const deep=Math.abs(gap.dot(look));
        assert.ok(Math.sqrt(gap.lengthSq()-deep*deep)>.45,at+' '+left+' in picture at '+t);
      }
      if(before)assert.ok(hand.distanceTo(before)<.34,'jump at '+t+' '+hand.distanceTo(before));
      before=hand;
    }
    s.fx.dispose();
  }
});

test('reduced motion fades a steady hand in place',()=>{
  for(let t=0;t<30;t++)assert.equal(reachLevel(t,13,10,true).reach,.9);
  const s=stage();let most=0,before;
  for(let t=0;t<30;t++){
    const r=s.step(t,{},true);
    if(r&&before)most=Math.max(most,r.alpha-before.alpha);
    before=r;
  }
  assert.ok(most>0&&most<.2);s.fx.dispose();
});

test('the phase, depth and surface passes share one sheet in that order',()=>{
  const s=stage();s.step(5);
  const [phase,depth,color]=s.scene.children;
  assert.ok(phase.geometry===depth.geometry&&depth.geometry===color.geometry);
  assert.ok(phase.renderOrder>2&&phase.renderOrder<depth.renderOrder&&depth.renderOrder<color.renderOrder&&color.renderOrder<3);
  assert.ok(!depth.material.colorWrite&&depth.material.depthWrite&&!color.material.depthWrite&&color.material.depthTest);
  // Hidden parts only, without writing depth over the athlete in front.
  assert.ok(phase.material.depthFunc===GreaterDepth&&phase.material.depthTest&&!phase.material.depthWrite);
  const keep=phase.material.uniforms.keep.value;
  assert.deepEqual(keep[0].toArray().slice(0,3),s.ball.toArray());
  assert.ok(keep[0].w>.1&&keep[1].w>.1&&keep[6].w===0);
  assert.ok(reachMetres[0]<reachMetres[1]&&reachMetres[1]<reachMetres[2]);
  s.fx.dispose();
});

test('the open hand shows its full spread to a side or baseline camera',()=>{
  for(const at of [[5,3,5.5],[0,3,1]])for(const left of [false,true]){
    const s=stage('malik',left),camera=new PerspectiveCamera();
    camera.position.set(...at);camera.lookAt(4.4,1,0);camera.updateMatrixWorld();
    for(let t=0;t<7;t++){s.pose(t);s.fx.sample(s.s,[s.actor],s.ball,[cue(t)],false,camera);}
    // Widest screen spread of the hand against its real width.
    const r=read(s.scene),hand=points(r,u=>u===1).map(p=>p.applyMatrix4(camera.matrixWorldInverse));
    let across=0;
    for(let a=0;a<Math.PI;a+=.1){
      const x=hand.map(p=>p.x*Math.cos(a)+p.y*Math.sin(a));
      const w=Math.max(...x)-Math.min(...x);across=a?Math.min(across,w):w;
    }
    assert.ok(across>.17,at+' '+left+' narrowest '+across);
    s.fx.dispose();
  }
});

test('prepare both hands for an equipped player without showing or rebuilding them',()=>{
  const {scene,actor,s,ball,pose}=stage();
  const reach=createGearReach(scene,[0]);
  pose(0);
  reach.sample(s,[actor],ball,[],false);
  const hands=scene.children.filter(m=>m.name==='Gear reach');
  assert.equal(hands.length,2);
  assert.equal(scene.children.some(m=>m.visible),false);
  pose(5);
  reach.sample(s,[actor],ball,[cue(5)],false);
  assert.equal(hands.filter(m=>m.visible).length,1);
  assert.equal(scene.children.length,6);
  reach.dispose();
  assert.equal(scene.children.length,0);
});

test('a partially foreshortened swipe cannot drift while a replay is paused',()=>{
  const s=stage('malik'),camera=new PerspectiveCamera();
  for(const at of [[12,5,-2],[7,5,6]]){
    s.fx.reset();
    camera.position.set(...at);camera.lookAt(4.4,1,0);camera.updateMatrixWorld();
    for(let t=0;t<14;t++){
      s.pose(t);
      const paint=()=>s.fx.sample(s.s,[s.actor],s.ball,[cue(t)],false,camera);
      paint();
      const r=read(s.scene);if(!r)continue;
      paint();
      assert(read(s.scene).p.every((x,i)=>x===r.p[i]),at+' drift on redraw at tick '+t);
    }
  }
  s.fx.dispose();
});
