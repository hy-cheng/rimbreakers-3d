// Set RB_BETWEEN_QA to the directory of authentic action-driver.json.gz
// warmups and RB_V6_SWAT to the unmodified Rise-v6 play/swat.ts.
// The adapter substitutes recorded host inputs for the renderer-only checkout.
// These are missed challenges. Credited C6 impacts need separate replay QA.
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('fs'),z=require('zlib'),path=require('path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'..'),base=process.env.RB_BETWEEN_QA
const read=f=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(base,f))))

async function build(baseline) {
  const { outputFiles } = await esbuild.build({ stdin: { resolveDir: root, contents: "export {createPerformance} from './play/performance';export {Vector3} from 'three'" }, platform: "node", format: "cjs", bundle: true, write: false, plugins: [{ name: "tapes", setup(b) {
    if (baseline) b.onLoad({ filter: /play\/swat.ts$/ }, () => ({ contents: fs.readFileSync(process.env.RB_V6_SWAT, "utf8"), loader: "ts" }));
    let virt = { types: "export const {EWebAction,PlayPhase,WebActionFlags}=fixture.enums", league: "export default [{players:fixture.bodies.map(b=>({id:b.id,ratings:{Handle:b.highHandle?80:0}}))}]", profiles: "export const profiles=fixture.profiles,courtHeight=id=>fixture.find(id).courtHeight", cues: "export const inMotion=(s,i)=>fixture.cues.get(s)?.[i]??undefined" };
    b.onResolve({ filter: /./ }, ({ path: p }) => {
      let key = p.endsWith("/sim/types") ? "types" : p.endsWith("/leagueTeams.json") ? "league" : p.endsWith("/playerProfiles") ? "profiles" : p.endsWith("/2d/anticipation") ? "cues" : null;
      if (key) return { path: key, namespace: "m" };
      let f = p.split("/src/render/")[1];
      if (f) return b.resolve("./" + f, { kind: "import-statement", resolveDir: root });
    });
    b.onLoad({ filter: /.*/, namespace: "m" }, (a) => ({ contents: virt[a.path] }));
    b.onLoad({ filter: /toon\/roster.ts$/ }, (a) => ({ loader: "ts", contents: fs.readFileSync(a.path, "utf8")
        .replace("Object.keys(looks).map(k => [k,body(k as Hero)])", "fixture.bodies.map(b=>[b.id,b])") }));
    b.onLoad({ filter: /play\/performance.ts$/ }, (a) => ({ loader: "ts", contents: fs.readFileSync(a.path, "utf8")
        .replace("import {courtMotion} from '../../../src/render/cartoonRig';", "")
        .replace("const {m,floorActor}=courtMotion(cam,p,s,time);", "const m=cam.motion[p.index]??undefined,floorActor=p;")
        .replace("const p=shootingReaction(s,player);", "const p=cam.adjusted?.[player.index]??player;")
        .replace("swat.apply(s,actors,leatherWorld);", "fixture.snap(actors,leatherWorld);swat.apply(s,actors,leatherWorld);fixture.snap(actors,leatherWorld);") }));
  } }] });
  return outputFiles[0].text;
}
// Replay every sample from the start. Retain world joints around release only.
function go(code, t, hz) {
  const { rows, bodies, roster } = t, m = {}, cues = new WeakMap(), enums = structuredClone(t.enums);
  for (const a of Object.values(enums)) for (const [k, v] of Object.entries(a)) a[v] = k;
  const out = [];
  let frames = [], i;
  function snap(actors, w2) {
    if (i < t.release - 26 || i > t.release + 28) return;
    const all = actors.map(({ frame: f, b }) => f.pose.map((j) => j.at.clone().add(f.origin).multiplyScalar(b.unit).toArray().concat(j.rotation.toArray())));
    frames.push({ i, w: w2.toArray(), a: all[5], rest: require("node:crypto").createHash("sha256").update(JSON.stringify(all.slice(0, 5))).digest("hex") });
  }
  new Function("module", "fixture", code)(m, { snap, cues, enums, bodies, profiles: Object.fromEntries(bodies.map((b, i2) => [b.id, [null, null, roster[i2]]])), find: (id) => bodies.find((b) => b.id === id) });
  const stage = m.exports.createPerformance(rows[0].state, () => ({}), (p) => bodies[p.index]), w = new m.exports.Vector3();
  for (let n = 0; n * 60 / hz < rows.length - 1; n++) {
    let k = Math.floor(n * 60 / hz), a = rows[k], b = rows[k + 1], u = n * 60 / hz - k, q = u ? structuredClone(a) : a;
    i = q.i + u;
    frames = [];
    if (u) {
      let lerp = function(x, y, keys) {
        for (let j of keys.split(" ")) if (Number.isFinite(x[j]) && Number.isFinite(y[j])) x[j] += (y[j] - x[j]) * u;
      };
      lerp(q.state, b.state, "live time clock ballX ballY ballZ");
      if (q.state.phase === b.state.phase) lerp(q.state, b.state, "playElapsed");
      q.state.players.forEach((p, j) => {
        const e = b.state.players[j];
        lerp(p, e, "x y z vx vy faceX faceY");
        if (p.actionSerial === e.actionSerial) lerp(p, e, "actionAge actionPhase crossAge hold shotProgress");
        if (q.motion[j] && b.motion[j]) lerp(q.motion[j], b.motion[j], "runPhase");
      });
    }
    cues.set(q.state, q.cues);
    stage.sample(q, q.state, q.time, w);
    snap(stage.actors, w);
    if (frames.length) out.push(frames);
  }
  return out;
}

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
function check(before,after,release,hz){
  assert.equal(after.length,before.length)
  let approach=0,peak=0,prior=0,wide=0,elbow=0,rotation=0
  for(const [n,row] of after.entries()){
    for(const [pass,x] of row.entries()){
      const ref=before[n][pass]
      assert.equal(x.i,ref.i)
      assert.deepEqual(x.w,ref.w)
      assert.equal(x.rest,ref.rest)
      for(const j of [0,5,6,7,12,13,14])assert.deepEqual(x.a[j],ref.a[j])
      for(const j of [8,9,10,15,16,17]){
        const length=a=>distance(a[j],a[j+1])
        assert.ok(Math.abs(length(x.a)-length(row[0].a))<1e-6)
      }
    }
    const [raw,swat,final]=row,t=final.i-release
    if(t>=-4&&t<0)approach=Math.max(approach,distance(raw.a[10],swat.a[10]))
    if(t< -6||t>12)continue
    for(const pass of [1,2]){
      const a=row[pass].a,b=after[n-1][pass].a
      const step=distance(a[10],b[10])
      wide=Math.max(wide,step)
      elbow=Math.max(elbow,distance(a[9],b[9]))
      for(const j of [8,9]){
        const dot=a[j].slice(3).reduce((s,v,k)=>s+v*b[j][3+k],0)
        rotation=Math.max(rotation,2*Math.acos(Math.min(1,Math.abs(dot))))
      }
      if(t>=-2&&t<=5){
        peak=Math.max(peak,step)
        prior=Math.max(prior,distance(before[n][pass].a[10],before[n-1][pass].a[10]))
      }
    }
  }
  assert.ok(approach>.05,'missing carry reach')
  assert.ok(peak<.14&&peak<prior*.6,'release wrist step '+peak)
  assert.ok(Math.max(wide,elbow)<(hz===60 ? .23 : .14),'late arm step '+wide)
  assert.ok(rotation<.45,'sleeve rotation '+rotation)
}
test('BetweenRetreat paired challenge through release and exit',{
  skip:!base&&!process.env.RB_V6_SWAT&&'requires paired private warmups and v6 source'
},async t=>{
  assert.ok(base&&process.env.RB_V6_SWAT)
  const baseline=await build(true),candidate=await build(false)
  for(const name of ['Kira','260','323'])for(const hz of [60,120,144]){
    await t.test(name+' at '+hz,()=>{
      const tape=read('between'+name+'-action-driver.json.gz')
      check(go(baseline,structuredClone(tape),hz),go(candidate,tape,hz),tape.release,hz)
    })
  }
})

test('a retreat reach crosses release only within a known possession and jump',()=>{
  const mod={};
  const code=esbuild.buildSync({stdin:{resolveDir:__dirname,contents:`
    export {createSwat} from './swat';
    export {rest} from '../toon/rig';
    export {gameAthlete} from './size';
    export {Vector3} from 'three';
    export {ScoreStyle} from './actions/scoringStyle';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';`},
    bundle:true,platform:'node',format:'cjs',write:false});
  new Function('module','require',code.outputFiles[0].text)(mod,require);
  const {createSwat,rest,gameAthlete,Vector3,ScoreStyle,A,P}=mod.exports;
  const b=gameAthlete('malik');
  for(const hz of [60,120,144])for(const side of [-1,1]){
    function sample(from,to,interrupt=false){
      const swat=createSwat();
      const h={team:0,index:0,x:0,y:.8,z:.2,actionId:A.StepBack,actionSpan:2.15,
        actionSerial:7,actionPhase:.58,scoreStyle:ScoreStyle.BetweenRetreat};
      const d={team:1,index:1,x:0,y:0,z:.2,air:.16,faceX:0,faceY:1,
        actionId:A.Block,actionSerial:9,actionPartner:0,actionSide:side};
      const s={players:[h,d],owner:0,actor:0,phase:P.Carry,live:1,
        ballX:.15*side,ballY:.44,ballZ:2.1};
      if(from!==undefined)s.possessionId=from;
      function step(){
        const actors=s.players.map(p=>({b,frame:{pose:rest(b),contact:p===h&&s.phase===P.Carry,
          origin:new Vector3(0,p.z,p.y).divideScalar(b.unit)}}));
        const ball=new Vector3(s.ballX,s.ballZ,s.ballY);
        swat.apply(s,actors,ball);
        assert.deepEqual(ball.toArray(),[s.ballX,s.ballZ,s.ballY]);
        return actors[1].frame.pose.map(j=>j.at.toArray());
      }
      step();
      s.live+=1/hz;
      step();
      if(interrupt)d.actionSerial++;
      Object.assign(s,{live:s.live+1/hz,phase:P.Shot,playElapsed:1/hz,possessionId:to});
      return step();
    }
    const cold=sample(0,1),warm=sample(0,0);
    assert.notDeepEqual(warm,cold);
    assert.deepEqual(sample(7,7),warm);
    assert.deepEqual(sample(0,0,true),cold);
    for(const id of [undefined,NaN,Infinity,-Infinity]){
      assert.deepEqual(sample(id,0),cold);
      assert.deepEqual(sample(0,id),cold);
      assert.deepEqual(sample(id,id),cold);
    }
  }
});
