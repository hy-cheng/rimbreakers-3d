// Numerical only. No browser, renderer output, controller substitution or clock overrides.
// Invoke from an assembled W11/C25 checkout with node --test play/postShot.test.cjs.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {build}=require('esbuild');
const web=path.resolve(__dirname,'../../..');

const configs={"P1": {"change": 281, "first": 302, "entry": 322, "last": 490, "id": 35, "inputs": [[282, 0.9659258127, -0.2588190436, 0], [322, 0, 0, 32], [354, 0, 0, 33], [399, 0, 0, 0]], "lineup": [10, 13, 7, 20, 33, 8], "release": 404, "seed": 1, "slot": 0, "mode": "P1", "basis": [0, -1, 1, 0], "team": 0, "raw": {"354": {"chord": 32}},
"native": "ee651ee40c9136a154ad1217672712ef53ae5ee46416c924ec0cdc45bf6e39b6"},
"J2": {"change": -1, "first": 274, "entry": 294, "last": 443, "id": 35, "inputs": [[110, -0.9993908405303955, -0.0348994955420494, 16], [220, -0.9993908405303955, -0.0348994955420494, 0], [294, 0, 0, 32], [321, 0, 0, 33], [366, 0, 0, 0]], "lineup": [33, 8, 10, 13, 7, 20], "release": 370, "seed": 7, "slot": 3, "mode": "J2", "basis": [0, -1, 1, 0], "team": 1, "raw": {"321": {"chord": 32}},
"native": "a743442f56a881aee11f7c4bcb5c1c6eaa121046928d18338ba0c9e24b5f3016"},
"J4": {"change": -1, "first": 286, "entry": 306, "last": 455, "id": 35, "inputs": [[110, 1, 0, 16], [250, 1, 0, 0], [306, 0, 0, 32], [333, 0, 0, 33], [378, 0, 0, 0]], "lineup": [13, 7, 20, 33, 8, 10], "release": 382, "seed": 1, "slot": 0, "mode": "J4", "basis": [0, -1, 1, 0], "team": 0, "raw": {"333": {"chord": 32}},
"native": "d7f10ccf062e0211db3d6c59731b00b9378419d523a444c0a6427a705292748e", "liveConfig": true},
"block": {"change": 281, "first": 302, "entry": 322, "last": 470, "id": 35, "inputs": [[282, 0.9659258127, 0.2588190436, 0], [322, 0, 0, 32], [346, 0, 0, 33], [391, 0, 0, 0]], "lineup": [10, 13, 7, 20, 33, 8], "release": 396, "seed": 1, "slot": 0, "mode": "block", "basis": [0, -1, 1, 0], "team": 0, "raw": {"346": {"chord": 32}},
"native": "f03b9070998d7bef8a301e2e0c257599f68b107571f9abc65340e8d14b1c72d9"}};
configs.J1={"change":-1,"first":0,"entry":339,"last":468,"id":35,"inputs":[[110,-0.9993908405303955,0.0348994955420494,16],[220,-0.9993908405303955,0.0348994955420494,0],[339,0,0,32],[366,0,0,33],[411,0,0,0]],"lineup":[33,8,10,13,7,20],"release":415,"seed":7,"slot":3,"mode":"J1","basis":[0,-1,1,0],"team":1,"raw":{"366":{"chord":32}},"native":"adba72a090870a82057374c9c430f60cd1e5492730d195ae8153198ba95bbf72","liveConfig":false};
configs.JadeMade={"change":-1,"first":274,"entry":288,"last":443,"id":35,"inputs":[[110,-0.9993908405303955,-0.0348994955420494,16],[220,-0.9993908405303955,-0.0348994955420494,0],[288,0,0,32],[315,0,0,33],[360,0,0,0]],"lineup":[33,8,10,13,7,20],"release":364,"seed":7,"slot":3,"mode":"JadeMade","basis":[0,-1,1,0],"team":1,"raw":{"315":{"chord":32}},"native":"c4febb7053fc12179db62145accd2455bb4735da1ee0515cb6531ee5cd6d2da4"};
// Capture operand values before mutation. Reconstruct only data, never closures
// over a previous phase, an actor, an origin or the ordinary shot instance.
function copy(x){
  if(x==null||typeof x!=='object')return x;
  if(x.isVector3||x.isQuaternion||x.isMatrix4)return x.clone();
  if(Array.isArray(x))return x.map(copy);
  return Object.fromEntries(Object.entries(x).filter(([,v])=>typeof v!=='function').map(([k,v])=>[k,copy(v)]));
}
function traceFactory(log){
  return function observe(factory,input){
    log.load=copy(input);
    const run=factory(input);
    return (...params)=>{
      const row={params:copy(params),calls:[]};
      log.ticks.push(row);
      const ordinary=run(...params);
      row.props=copy(ordinary);
      if(!ordinary)return;
      return new Proxy(ordinary,{get(target,name){
        if(typeof target[name]!=='function')return target[name];
        return (...args)=>{
          const before=copy(args),result=target[name](...args);
          row.calls.push([name,before,copy(args),copy(result)]);
          return result;
        };
      }});
    };
  };
}
async function bundle(log,control=false){
  const plugin={name:'cpu-only',setup(b){
    b.onLoad({filter:/play[\\/]driver\.ts$/},a=>{
      const source=fs.readFileSync(a.path,'utf8').replace('const postKick=createPostKick();','const postKick=watch(createPostKick());');
      // Remove only the final display layer in the independent test bundle.
      const call='turnaround&&!deflectedPost?turnaround.recover(kicked):kicked';
      assert(source.includes(call));
      return {loader:'ts',contents:control?source.replace(call,'kicked'):source};
    });
    b.onLoad({filter:/postTurn\.ts$/},a=>{
      const source=fs.readFileSync(a.path,'utf8');
      const entry='createPostShot(phase.entry.load(s,p,free))';
      if(!source.includes(entry))return;
      return {loader:'ts',contents:source.replace(entry,'observe(createPostShot,phase.entry.load(s,p,free))')};
    });
    b.onLoad({filter:/toon[\\/]kit\.ts$/},a=>({loader:'ts',contents:fs.readFileSync(a.path,'utf8').replace('print=wardrobe','print=()=>new Map()')}));
    b.onLoad({filter:/play[\\/]cast\.ts$/},a=>({loader:'ts',contents:fs.readFileSync(a.path,'utf8').split('\n').map(l=>
      l.includes('new T.WebGLRenderer')?'const renderer={} as any;':l.replace('paintedBall()','new T.Group()')).join('\n')}));
  }};
  const code=await build({stdin:{resolveDir:__dirname,contents:`
    export {liveCast} from '../../liveCast';
    export {WasmSimClient} from '../../sim/wasmClient';
    export {CourtCamera} from '../court';
    export {createPostShot,createPostKick} from './actions/postShot';`},
    plugins:[plugin],define:{'import.meta.url':'"file:///renderer/index.ts"'},bundle:true,platform:'node',write:false});
  const mod={};
  function watch(kick){
    return {...kick,fit(...args){
      const result=kick.fit(...args);
      if(log.load&&args[2].index===log.load.actor){
        log.kicks.push(copy(args));
        log.fits.push(copy(result));
      }
      return result;
    }};
  }
  new Function('module','require','observe','watch','Image','Path2D',code.outputFiles[0].text)(mod,require,traceFactory(log),watch,class {},class {});
  return mod.exports;
}


async function states(c,api){
 const wasm=await(await import(pathToFileURL(web+'/public/sim/rimbreakers_sim.mjs').href)).default();
 assert(wasm._sim_init());
 const sim=new api.WasmSimClient();sim.mod=wasm;
 const {team=0,change,seed,lineup}=c;
 sim.startMatch(seed,change>=0,180,3,false,lineup);
 assert(wasm._sim_start_lineup(team,seed,180,+(change>=0),3,0,...lineup));
 if(c.liveConfig)wasm._sim_live_realtime();const rows=[{state:sim.readState(),tick:-1,elapsed:0}];
 const [fwdX,fwdY,rightX,rightY]=c.basis??[0,-1,1,0];let x=0,y=0,h=0;
 const commands=[];const sha=crypto.createHash('sha256');
 for(let i=0;i<=c.last;i++){
   const prev=h;for(const [start,u,v,mask] of c.inputs)if(i===start){x=u;y=v;h=mask}
   const pressed=h&~prev;
   const input={moveX:x,moveY:y,rsX:0,rsY:0,fwdX,fwdY,rightX,rightY,held:h,pressed,
     released:prev&~h,chord:pressed&1?h&16:0,analog:c.mode.startsWith('H')?false:!!(x||y),keyboard:false,...c.raw?.[i],teamSize:3,dt:1/60};commands.push(input);const s=sim.stepRaw(input);
   sha.update(new Uint8Array(wasm.HEAP32.buffer,wasm._sim_get_state_ptr(),282*4));
   if(i===change)sim.setForceAI(false);
   assert.equal(s.players.length,6);rows.push({state:s,tick:i,elapsed:s.live});
 }
 const digest=sha.digest('hex');const pick=rows[c.entry+1].state.players[c.slot];
 const release=rows.find(r=>r.tick>=c.entry&&r.state.players[c.slot].actionId===c.id&&(r.state.players[c.slot].actionFlags&2))?.tick;
 const block=rows.find(r=>r.tick>=c.entry&&r.state.blocked)?.tick;
 console.log('startup',c.mode,digest,digest===c.native,pick.actionId,pick.actionSide,pick.scoreStyle,release,c.release,block,c.block);
 if(c.native)assert.equal(digest,c.native,c.mode);
 if(c.release!=null)assert.equal(release,c.release);
 if(c.block!=null)assert.equal(block,c.block);
 return rows;
}
// Independent P38 baseline, same host and native inputs. Includes final ball and both hands.
const baseline={
  // Additional D38 controls measured with the unchanged historical fixture.
  J1: '9df677000e07b48e0af8567976f99f3f9598242527942ebd931bda82013980ae',
  JadeMade: '3c907bbaa1ae70b95e2bcf891bd8a8f1c5603c55839a405f998ee28766106005',

  "P1": "2a945099e5f5b1a00be0cc190ac74287e18c501cad253ccce4bc45d41d4f70cb",
  "J2": "39dbab6598aca19d2802e0baeed0202b215022ac58907ba51befc5e70563e6bd",
  "J4": "6520c84fb432e90d4780ab0c8b0540e93ca75a33625b04f96039ff4bf17b3b80",
  "block": "1f587081729be846077f2a9ca1b53eeabdfee5ae64699beaf691d8479ecb3c63"
};
// Only the released upper body has a new oracle. These are world positions
// and xyzw rotations from the six-slot P46 study, first free +5 through +39.
const recovery={
  P1:'c8d42590ace161c90b54c7b0945748458f7ff5589bdffebcd0e9fb1be39544e5',
  J1:'2d0e4c6a986e5ebab079e30b60d062f283f99ec4c240ce364feabc02c7e2b3e1',
  J2:'4c06285769cb3ec7d9f8c068ba07b2fefca3c2e2226eec850f870eac6cf8b2d1',
  J4:'89346e883a4198e2882299802c0f7ca895893485247cb904508900e2e4f78656',
  JadeMade:'d0a9801a0530f0273029ab106e85069d8f1ab7e5098be5702a41124fdabd5ca3'
};
const upper=j=>j>0&&!(j>=5&&j<=7||j>=12&&j<=14);
function compare(c){
  const path=[],delta=new Map(),velocity=new Map();
  return {
    tick(i,s,cast,control){
      const age=i-c.release,active=!!recovery[c.mode]&&age>=5&&age<40;
      assert.deepEqual(cast.ball.position.toArray(),control.ball.position.toArray());
      for(const [slot,a] of cast.actors.entries()){
        const f=a.frame,b=control.actors[slot].frame;
        for(const field of ['origin','contact','guided','ball','lift','speed','turn'])
          assert.deepEqual(f[field]?.toArray?.()??f[field],b[field]?.toArray?.()??b[field],field+' '+i);
        // Each bundle has its own THREE prototypes. Compare numeric components.
        for(let j=0;j<f.pose.length;j++)if(slot!==c.slot||!active||!upper(j)){
          assert.deepEqual(f.pose[j].at.toArray(),b.pose[j].at.toArray(),c.mode+' position '+i);
          assert.deepEqual(f.pose[j].rotation.toArray(),b.pose[j].rotation.toArray(),c.mode+' rotation '+i);
        }
        if(slot!==c.slot)continue;
        const unit=a.b.unit,p=f.pose,q=b.pose;
        if(active){
          assert(!f.contact&&!s.blocked&&!s.freeze);
          path.push(p.filter((_,j)=>upper(j)).map(x=>[
            ...x.at.clone().add(f.origin).multiplyScalar(unit).toArray(),...x.rotation.toArray()]));
          for(let j=0;j<p.length;j++){

            if(j===4||j===10||j===17||j>=19)assert.deepEqual(p[j].rotation.toArray(),q[j].rotation.toArray());
            const limit=j<5?45:100;
            assert(p[j].at.distanceTo(q[j].at)*unit*1000<limit);
          }
          for(const [j,k] of [[0,1],[1,2],[2,3],[3,4],[2,8],[8,9],[9,10],[2,15],[15,16],[16,17]]){
            const length=r=>r[j].at.distanceTo(r[k].at);
            assert(Math.abs(length(p)-length(q))<1e-10);
          }
          const chest=p[2].at.clone().sub(q[2].at).multiplyScalar(unit);
          const {faceX,faceY}=s.players[slot];
          const advance=chest.x*faceX+chest.z*faceY;
          assert(advance>0);
          if(age===16)assert(advance>.030,'sternum must advance over the landing base');
        }
        // Bound the correction itself and its first two differences in
        // mm per native sample, including both edges of the interval.
        for(const j of [2,4,9,10,16,17]){
          const d=p[j].at.clone().sub(q[j].at).multiplyScalar(unit*1000);
          const v=d.clone().sub(delta.get(j)??d);
          assert(v.length()<20&&v.distanceTo(velocity.get(j)??v)<16,c.mode+' continuity '+j+' '+i);
          if(age===5||age===40)assert(v.length()<4);
          delta.set(j,d);velocity.set(j,v);
        }
      }
    },
    finish(){
      if(!recovery[c.mode])return assert.equal(path.length,0);
      assert.equal(path.length,35);
      assert.equal(crypto.createHash('sha256').update(JSON.stringify(path)).digest('hex'),recovery[c.mode]);
    }
  };
}

async function exercise(c,api,log,old){
  const reference=await states(c,old);
  const control=old.liveCast().get(reference[0].state),camera=new old.CourtCamera();
  camera.setCameraMode('2k');camera.resize(1920,1080);
  const check=compare(c);
  const rows=await states(c,api);
  const cast=api.liveCast().get(rows[0].state),cam=new api.CourtCamera();
  cam.setCameraMode('2k');cam.resize(1920,1080);
  let lift,free,land;
  const regular=[],observed=[];
  for(const {tick:i,state:s} of rows){
    cam.update(s,1/60);cam.ultimateFocus(s,-1,Infinity);cast.sample(cam,s,s.live);
    const before=reference[i+1].state;
    assert.equal(s.owner,before.owner);
    assert.equal(s.possessionId,before.possessionId);
    assert.equal(s.phase,before.phase);
    assert.equal(s.blocked,before.blocked);
    assert.equal(s.freeze,before.freeze);
    assert.equal(s.grade,before.grade);
    camera.update(before,1/60);camera.ultimateFocus(before,-1,Infinity);
    control.sample(camera,before,before.live);
    check.tick(i,s,cast,control);
    if(i<c.entry)continue;
    const p=s.players[c.slot],frame=cast.actors[c.slot].frame;
    const unit=cast.actors[c.slot].b.unit;
    const original=control.actors[c.slot].frame;
    const body=original.pose.filter((_,j)=>![5,6,7,12,13,14].includes(j));
    observed.push([i,control.ball.position.toArray(),original.contact,
      body.map(j=>j.at.clone().add(original.origin).multiplyScalar(unit).toArray())]);
    if(!lift&&p.actionId===35&&p.scoreStyle===4&&p.z>.001)lift=i;
    if(lift&&!free&&p.actionFlags&2)free=i;
    if(free&&!land&&p.z<.001)land=i;
    if(lift)regular.push({i,ball:cast.ball.position.clone(),contact:frame.contact});
  }
  check.finish();
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(observed)).digest('hex'),baseline[c.mode],c.mode);
  assert.equal(free,c.release);
  assert.deepEqual([lift,land],{P1:[385,432],J2:[351,398],J4:[363,410],block:[377,439],J1:[396,443],JadeMade:[345,392]}[c.mode]);
  assert.equal(log.load.free,['P1','J2','J1'].includes(c.mode)?-1:1);
  assert.equal(log.ticks[0].params[1].z,log.kicks[0][2].z);
  const shot=api.createPostShot(log.load);
  const methods=new Set();
  for(const {params,calls,props} of log.ticks){
    const step=shot(...params);
    assert.deepEqual(copy(step),props);
    for(const [name,args,after,result] of calls){
      methods.add(name);
      const actual=step[name](...args);
      assert.deepEqual(copy(actual),result,name);
      assert.deepEqual(copy(args),after,name);
    }
  }
  for(const k of ['seat','sole','wrist','finish','pocket','step','hand'])assert(methods.has(k),k);
  assert(methods.has('recover'));
  // Reuse the actual released observations, independent of driver state.
  // The receiver must stop permanently after a block or phase wrap.
  const first=log.ticks[0].params;
  const released=log.ticks.find(t=>t.params[1].actionFlags&2).params;
  assert.equal(api.createPostShot(log.load)(...released),undefined);
  assert.equal(shot(...first),undefined);
  assert.equal(shot(...released),undefined);
  if(c.mode==='block'){
    const hit=rows.find(r=>r.state.blocked&&r.tick===400);
    assert(hit);
    const stop=api.createPostShot(log.load);
    assert(stop(...first));
    assert(stop(...released));
    assert.equal(stop(hit.state,hit.state.players[c.slot],...released.slice(2)),undefined);
    assert.equal(stop(...first),undefined);
  }
  const kick=api.createPostKick();
  let peak=0;
  for(const [idx,args] of log.kicks.entries()){
    const [base,,player]=args;
    const pose=kick.fit(...args);
    assert.deepEqual(pose,log.fits[idx]);
    for(const j of [5,6,12,13]){
      const length=p=>p[j].at.distanceTo(p[j+1].at);
      assert(Math.abs(length(pose)-length(base))<1e-10);
    }
    for(let k=0;k<pose.length;k++)if(![5,6,7,12,13,14].includes(k))assert.deepEqual(pose[k],base[k]);
    const ankle=log.load.free<0?7:14;
    const d=pose[ankle].at.clone().sub(base[ankle].at);
    peak=Math.max(peak,d.x*player.faceX+d.z*player.faceY);
    if(regular[idx].i>=land)assert.deepEqual(pose,base);
  }
  assert(peak>4,'missing forward kick');
  assert(log.kicks.length>land-lift);
  assert(regular.some(r=>r.i<free&&r.contact));
  assert(!regular.find(r=>r.i===free).contact);
  console.log(c.mode,{lift,free,land,peak,shotTicks:log.ticks.length,poses:log.kicks.length});
}
test('loaded shot entrance and post launch agree at native 60 Hz',async()=>{
  const log={};
  const historical={},old=await bundle(historical,true);
  const api=await bundle(log);
  for(const c of Object.values(configs)){
    Object.assign(log,{ticks:[],kicks:[],fits:[],load:undefined});
    Object.assign(historical,{ticks:[],kicks:[],fits:[],load:undefined});
    await exercise(c,api,log,old);
  }
});
