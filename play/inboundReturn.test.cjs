const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPerformance} from './performance';
  export {CourtCamera} from '../court';
  export {gameBallRadius} from './size';
  export {Joint,v} from '../toon/mesh';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
`},define:{'import.meta.url':JSON.stringify(pathToFileURL(__filename).href)},
  bundle:true,platform:'node',write:false});
const mod={};
new Function('module','require','Image','Path2D',outputFiles[0].text)(mod,require,class {},class {});
const {createPerformance,CourtCamera,gameBallRadius,Joint,v,A,P,F}=mod.exports;

// Seed 119, final brake into the baseline outlet. Tick zero is the ONLY
// held sample on a queued pass. Sample the whole cast, including flight,
// because the driver's hand target can differ from the displayed ball.
function restart(id,side,t,made=true){
  const team=side===1?0:1,owner=team*3+1,target=owner-1;
  const players=['val_kovacs','mina_takahashi','dani_reyes','camille_laurent','amara_okafor','soraia_vance']
    .map((id,index)=>({id,index,team:Math.floor(index/3),x:index*2-5,y:-4,z:0,vx:0,vy:0,
      faceX:side,faceY:0,pose:'None',hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:side,
      shotCue:0,shotGradeAge:-1,dribble:0,dribblePhase:0,actionId:A.Idle,actionPartner:-1,
      actionSide:0,actionFlags:0,actionAge:0,actionSpan:1,actionPhase:0,actionSerial:1}));
  const p=players[owner],q=players[target],left=Math.max(0,-t)/60;
  const flight=Math.max(0,t)/60,duration=t>0?1.065:.563;
  Object.assign(q,{x:side,y:7.5});
  Object.assign(p,{id,x:side*(-12.594+.29*left+2.4*left*left),y:1.392-.34*left-2.75*left*left,
    vx:t>0?0:-side*(.29+4.8*left),vy:t>0?0:.34+5.5*left,faceX:.912*side,faceY:.41,
    actionId:t<0?(t<-12?A.Jog:A.Walk):A.InboundPass,actionPartner:t<0?-1:target,
    actionAge:t<0?(t+24)/60:.1+flight,actionSpan:t<0?.9:duration+.1,
    actionSerial:t<0?1:2,actionFlags:t<0?0:F.TwoHanded|(t>0?F.ReleasePassed:0)});
  p.actionPhase=p.actionAge/p.actionSpan;
  const u=flight/duration;
  return {players,teamSize:3,live:8+t/60,team,owner,actor:4,selected:target,human:team,
    phase:P.Inbound,playElapsed:t<0?0:p.actionAge,playDuration:duration,possessionId:2,
    made,blocked:false,freeze:0,courtLen:24,courtWid:15,rimInset:1.5,
    ballX:t<0?-side*(made?11.43-.49*left:10.5):p.x+(q.x-p.x)*u,
    ballY:t<0?0:p.y+(q.y-p.y)*u,
    ballZ:t<0?(made?.63+5*left-4.905*left*left:1.3):1.3-.3*u+Math.sin(Math.PI*u)};
}

function playback(){
  const cam=new CourtCamera(),ball=v();
  cam.setCameraMode('broadcast');cam.resize(960,540);
  let cast;
  return s=>{
    cast??=createPerformance(s,()=>({}));
    cast.sample(cam,s,s.live,ball);
    const {frame,b}=cast.actors[s.owner];
    const pads=[Joint.RPalm,Joint.LPalm].map(j=>{
      const hand=frame.pose[j];
      return v(0,-3.74,0).applyQuaternion(hand.rotation).add(hand.at).add(frame.origin).multiplyScalar(b.unit);
    });
    const gap=pads.map(p=>p.distanceTo(ball)-gameBallRadius-1.15*b.unit);
    return {ball:ball.clone(),pads,gap,contact:frame.contact};
  };
}

for(const id of ['mina_takahashi','malik'])for(const side of [1,-1]){
  test(`queued inbound after a score, ${id}, end ${side}`,()=>{
    const sample=playback();
    let last,hold;
    for(let t=-24;t<=34;t++){
      const s=restart(id,side,t),f=sample(s);
      assert.equal(f.contact,t===0,'only the held tick owns the ball');
      if(t>=-4&&t<=3)assert.ok(f.gap.every(g=>Math.abs(g)<.025),'both hands, tick '+t);
      if(t>=-4&&t<=1)assert.ok(f.ball.distanceTo(last.ball)<.09,'no snap into or out of the grip');
      if(t===0){
        hold=f;
        assert.deepEqual(sample({...s,paused:true}),hold);
        assert.deepEqual(sample(s),hold);
      }
      if(t===4)for(const [i,pad] of f.pads.entries())
        assert.ok(side*(pad.x-hold.pads[i].x)>.13,'push toward the outlet');
      if(t===9)assert.ok(f.gap.every(g=>g>.25),'the ball leaves both hands');
      if(t===34)assert.ok(f.ball.distanceTo(v(s.ballX,s.ballZ,s.ballY))<.3,'free flight continues');
      last=f;
    }
    for(const t of [0,1,2]){
      const s=restart(id,side,t);
      const seek=playback()(s);
      assert.ok(seek.gap.every(g=>Math.abs(g)<.025),'first render at tick '+t);
      if(t===1)assert.deepEqual(sample(s),seek,'rewind clears the old pass');
    }
  });
}

test('a dead ball bounces while the server is still away',()=>{
  const sample=playback();
  const heights=[];
  for(let t=-90;t<-24;t++){
    const s=restart('mina_takahashi',1,t,false);
    Object.assign(s.players[s.owner],{x:-6,y:2,vx:0,vy:0,actionId:A.Idle,actionAge:0,actionPhase:0});
    const f=sample(s);
    assert.equal(f.contact,false);
    heights.push(f.ball.y);
  }
  assert.ok(Math.min(...heights)>=gameBallRadius&&Math.min(...heights)<.20);
  assert.ok(heights[48]>.6&&heights[48]<heights[0]);
});
