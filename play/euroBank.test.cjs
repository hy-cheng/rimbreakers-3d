const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const source=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createEuroRange} from './actions/euroRange';
  export {euroHands} from './actions/euroHands';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  export {v,Joint} from '../toon/mesh';
  export {torso,yawPitch,along} from '../toon/rig';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={exports:{}};
new Function('module','exports',source.outputFiles[0].text)(mod,mod.exports);
const {createEuroRange,euroHands,A,P,v,Joint,torso,yawPitch,along}=mod.exports;

// Mirrored geometry probe. The moving origin drifts back across the lane
// so the belt reverses while the loaded ribs still travel into the sell.
function probe(hand,speed,screen){
  const range=createEuroRange(),fit=euroHands();
  const p={index:0,x:0,y:0,vx:0,vy:speed,actionId:A.EuroStep,actionSerial:1,actionSide:-hand};
  const s={owner:0,phase:P.Carry,players:screen?[p,{index:1,x:hand*.5,y:1.4}]:[p]};
  const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch()}));
  const x=v(1),z=v(0,0,1);
  return t=>{
    p.actionPhase=t;
    const split=range(s,p,hand,x,z,v(),0,false);
    const hip=v(-hand*4*t);
    hip.y=50+split.load(hip);
    const pelvis=yawPitch(),chest=yawPitch(0,.16,-hand*.18),gaze=yawPitch();
    const before=chest.clone();
    split.bank(pelvis,chest);
    torso(pose,hip,pelvis,chest,gaze);
    const centre=pose[Joint.Chest].at;
    const ball=along(pose[Joint.Chest],hand*3,-4,15);
    const hands=[hand,-hand].map(side=>{
      const shoulder=along(pose[Joint.Chest],side*8,5.3);
      const arm={target:v(),normal:v(-side),fingers:v(0,-1)};
      const grip=fit(side,hand,t,true,shoulder,centre,ball,x,z,7,arm,v(side,-1,-1));
      const wrist=shoulder.clone().add(grip.target);
      const pad=wrist.clone().addScaledVector(grip.fingers,3.74);
      assert.ok(pad.addScaledVector(grip.normal,8.15).distanceTo(ball)<1e-6);
      assert.ok(Math.abs(grip.fingers.dot(grip.normal))<1e-7);
      return wrist;
    });
    return {hip:hand*hip.x,ribs:hand*centre.x,chest,pelvis,before,hands};
  };
}

for(const hand of [-1,1]){
  test(`Euro belt leads the bank with continuous bilateral grip, side ${hand}`,()=>{
    for(const hz of [60,120,144]){
      const sample=probe(hand,5,false);
      let prev,lag=false;
      for(let i=Math.floor(.12*hz);i<=Math.ceil(.40*hz);i++){
        const t=i/hz,q=sample(t);
        if(t<=.14||t>=.385)assert.deepEqual(q.chest,q.before);
        if(prev){
          if(q.hip<prev.hip&&q.ribs>prev.ribs)lag=true;
          assert.ok(q.chest.angleTo(prev.chest)*hz<2);
          assert.ok(q.pelvis.angleTo(prev.pelvis)*hz<1);
          q.hands.forEach((w,k)=>assert.ok(w.distanceTo(prev.hands[k])*hz<300));
        }
        prev=q;
      }
      assert.ok(lag);
    }
  });
  test(`Euro bank leaves screened and stationary entries alone, side ${hand}`,()=>{
    for(const sample of [probe(hand,5,true),probe(hand,0,false)]){
      const q=sample(.24);
      assert.deepEqual(q.chest,q.before);
      assert.deepEqual(q.pelvis,yawPitch());
    }
  });
}
