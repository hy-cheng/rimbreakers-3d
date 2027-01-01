const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPerformance} from './performance';
    export {CourtCamera} from '../court';
    export {Joint as J,v} from '../toon/mesh';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false
});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,CourtCamera,J,v,A,P}=mod.exports;

// Malik's recorded Dunk of Death, CPU 3v3 at 60 Hz, T5676-5752.
// Clip age, then the scorer's x, y and z. The left rim is at x -10.5.
const path=[
  [0,-8.2409,-.1244,0],[.0667,-8.3419,-.1188,0],[.1333,-8.4751,-.1115,0],[.2,-8.6349,-.1027,.1303],
  [.2667,-8.8154,-.0928,.5246],[.3333,-9.0107,-.082,.8573],[.4,-9.215,-.0708,1.1285],
  [.4667,-9.4226,-.0593,1.3382],[.5333,-9.6276,-.048,1.4863],[.6,-9.8241,-.0372,1.5729],
  [.6667,-10.0063,-.0272,1.5979],[.7333,-10.1685,-.0183,1.5614],[.7863,-10.2793,-.0122,1.4885],
  [.8343,-10.363,-.0075,1.3889],[.86,-10.4005,-.0055,1.3225],[.8933,-10.441,-.0032,1.2227],
  [.9267,-10.4715,-.0016,1.1075],[.96,-10.4914,-.0005,.977],[.9933,-10.4998,0,.831]];
function at(time){
  const age=Math.min(time,.9933);
  const i=Math.max(1,path.findIndex(row=>row[0]>=age-1e-9)),a=path[i-1],b=path[i];
  return a.map((n,k)=>n+(b[k]-n)*(age-a[0])/(b[0]-a[0]));
}

// The highlight clock slows to .003 s a tick over the top of the jump.
const ages=[];
for(let age=0;age<.994;age+=age>.783&&age<.843?.003:1/60)ages.push(age);

function play(id,team){
  const end=team?1:-1,ids=['dani_reyes','val_kovacs','luana_ferraz','camille_laurent','soraia_vance'];
  ids.splice(3,0,id);
  const cam=new CourtCamera(),ball=v(),frames=[];
  cam.resize(960,540);
  let cast;
  ages.forEach((age,i)=>{
    const [,x,y,z]=at(age),air=z>0;
    const players=ids.map((id,index)=>({id,index,team:index<3?0:1,x:2*index-5,y:5,z:0,vx:0,vy:0,faceX:1,faceY:0,
      pose:'None',air:0,lay:0,down:0,stun:0,hand:0,lock:0,hold:0,shotCue:0,shotGradeAge:-1,dunks:0,
      actionId:A.Idle,actionSerial:1,actionAge:0,actionPhase:0,actionSide:0,actionPartner:-1,actionFlags:0,actionSpan:1}));
    // Physical half-turn, so both ends use the same working hand.
    Object.assign(players[3],{x:-end*x,y:-end*y,z,faceX:end*.9985,faceY:-end*.055,vx:end*1.254,vy:-end*.0691,
      pose:'Ultimate_Offense',ultName:'Dunk of Death',actionId:A.UltimateExec,actionSerial:7,
      actionAge:age,actionPhase:age,actionSide:1,actionFlags:air?72:64,team:team?0:1});
    if(team)for(const p of players)if(p.index!==3)p.team=1-p.team;
    const s={live:10+i/60,players,teamSize:3,phase:P.Dunk,owner:3,team:players[3].team,actor:3,caller:3,passTarget:-1,
      relayReceiver:-1,possessionId:4,score:[0,0],human:-1,selected:-1,freeze:0,courtLen:24,courtWid:15,rimInset:1.5,
      ultimate:true,made:true,blocked:false,dunkClip:'ProtectedDunk',playElapsed:age,playDuration:1,
      dunkTakeoff:.18,dunkApex:.6605,dunkCatch:0,
      ballX:end*(8.241+2.259*age),ballY:-end*(-.1244+.1244*age),ballZ:2.25+z};
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const {b,frame}=cast.actors[3];
    const joint=j=>frame.pose[j].at.clone().add(frame.origin).multiplyScalar(b.unit);
    frames.push({age,hip:joint(J.Hip),head:joint(J.Head),wrists:[joint(J.RPalm),joint(J.LPalm)],
      ball:ball.clone(),contact:frame.contact});
  });
  return {frames,rim:end*10.5,end};
}

for(const id of ['malik','mina_takahashi'])for(const team of [0,1])
  test(id+' carries the protected dunk into the '+(team?'right':'left')+' rim without rocking back',()=>{
    const {frames,rim,end}=play(id,team);
    let last;
    for(const f of frames){
      if(last&&f.age>.75){
        const name=id+' at '+f.age.toFixed(3);
        const flat=Math.hypot(f.hip.x-last.hip.x,f.hip.z-last.hip.z);
        // The original clearance threw the hips 58 cm back in one tick.
        assert.ok(flat<.05,name+' hips jump '+flat);
        assert.ok(end*(f.hip.x-last.hip.x)>-.02,name+' retreats from the rim');
        assert.ok(f.head.distanceTo(last.head)<.11,name+' head jumps');
        assert.ok(f.ball.distanceTo(last.ball)<.18,name+' ball jumps');
        assert.ok(f.ball.distanceTo(f.head)>.32,name+' ball through the head');
        assert.ok(f.contact&&Math.min(...f.wrists.map(w=>w.distanceTo(f.ball)))<.24,name+' loses the grip');
      }
      last=f;
    }
    assert.ok(Math.hypot(last.ball.x-rim,last.ball.z)<.02,'missed the opening');
    assert.ok(Math.abs(last.ball.y-3.15)<.02,'released at the wrong height');
  });
