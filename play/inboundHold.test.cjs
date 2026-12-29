const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createDriver} from './driver';
  export {gameAthlete,gameBallRadius} from './size';
  export {Joint,v} from '../toon/mesh';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
`},bundle:true,platform:'node',format:'cjs',write:false});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createDriver,gameAthlete,gameBallRadius,Joint,v,A,P,F}=mod.exports;

function inbound(id,side){
  const body=gameAthlete(id),driver=createDriver(body),team=side===1?0:1;
  const p={id,index:0,team,x:-10*side,y:0,z:0,vx:0,vy:0,faceX:side,faceY:0,
    pose:'None',actionId:A.InboundPass,actionPartner:1,actionSide:side,actionSerial:2,
    hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:side,shotCue:0,dribble:0,dribblePhase:0};
  const q={...p,id:'val_kovacs',index:1,actionId:A.Idle,actionPartner:-1};
  const s={players:[p,q],owner:0,team,phase:P.Inbound,courtLen:28,courtWid:15,rimInset:1.5,
    ballX:p.x,ballY:p.y,ballZ:1.3,freeze:0,human:team};
  return (tick,distance,phase,released=false)=>{
    q.x=p.x+side*distance;
    s.live=tick/60;
    s.playElapsed=p.actionAge=.1+Math.max(0,tick-120)/60;
    s.playDuration=released ? .94 : .56;
    p.actionSpan=.1+s.playDuration;
    p.actionPhase=phase;
    p.actionFlags=F.TwoHanded|(released?F.ReleasePassed:0);
    const f=driver.sample(s,p);
    const at=j=>f.pose[j].at.clone().multiplyScalar(body.unit);
    const wrist=[Joint.RPalm,Joint.LPalm];
    const ball=f.ball.clone().sub(f.origin).multiplyScalar(body.unit);
    const gaps=wrist.map(j=>{
      const pad=v(0,-3.74,0).applyQuaternion(f.pose[j].rotation).multiplyScalar(body.unit).add(at(j));
      return pad.distanceTo(ball)-gameBallRadius-2*body.unit;
    });
    return {ball,contact:f.contact,chest:at(Joint.Chest),wrists:wrist.map(at),head:at(Joint.Head),gaps};
  };
}

for(const id of ['mina_takahashi','malik'])for(const side of [1,-1])for(const range of [.69,13]){
  test(`60 Hz inbound grip and release, ${id}, end ${side}, outlet ${range} m`,()=>{
    const sample=inbound(id,side);
    // The target can close right up while pickup age is pinned. The
    // normalized phase may be ahead of that clock after a pass retarget.
    let last;
    for(let tick=1;tick<=120;tick++){
      const distance=Math.max(range,7-tick*.08);
      const hold=sample(tick,distance,tick<80 ? .151 : .38);
      assert.ok(hold.contact);
      assert.ok(hold.gaps.every(gap=>Math.abs(gap)<.03),'both palms on the ball');
      assert.ok(Math.abs(hold.chest.y-hold.ball.y)<.13,'held at the ribs');
      if(last)assert.ok(last.ball.distanceTo(hold.ball)<.04,'no jump as receiver comes close');
      last=hold;
    }
    for(let tick=121;tick<=146;tick++){
      const sent=sample(tick,range,.38+(tick-121)/60,true);
      assert.equal(sent.contact,false,'let go on the release flag');
      if(tick===125)for(const [i,wrist] of sent.wrists.entries()){
        const push=wrist.clone().sub(last.wrists[i]);
        assert.ok(range<1?push.y>.20:push.x*side>.20,'follow the ball out of the pocket');
      }
      if(tick===146){
        const space=side*(last.head.x-sent.head.x);
        assert.ok(range<1?space>.12:Math.abs(space)<.04,'give room for the close catch only');
      }
    }
  });
}
