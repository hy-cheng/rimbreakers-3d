const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createPushOff} from './pushOff';
    export {soleHeight} from '../toon/shoes';
    export {v} from '../toon/mesh';
    export {Quaternion} from 'three';
    export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  `},platform:'node',bundle:true,write:false
});
const mod={exports:{}};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createPushOff,soleHeight,v,Quaternion,A,P}=mod.exports;

function fixture(unit){
  const push=createPushOff(),actor={b:{unit}};
  function sample(t,a,options={}){
    const z=t>0?.16*t-.005*t*t:0;
    const pose=Array.from({length:19},()=>({at:v(0,48,0),rotation:new Quaternion()}));
    for(const j of [5,12]){
      const x=j===5?-5:5;
      const y=soleHeight(0)+(j===12&&options.single?9:0);
      const d=48-y,h=(23**2-27.8**2+d*d)/(2*d);
      pose[j].at.set(x,48,0);
      pose[j+1].at.set(x,48-h,Math.sqrt(23**2-h*h));
      pose[j+2].at.set(x,y,0);
    }
    const frame={pose,origin:v(0,z/unit,0),contact:!!options.contact};
    actor.frame=frame;
    const p={index:0,z,actionId:a,x:0,y:0};
    const state={players:[p],live:1+t/60,phase:P.Shot,ballX:2,ballY:0,owner:1};
    push.apply(state,[actor]);
    assert.equal(frame.pose[0].at.y,48);
    assert.equal(frame.origin.y,z/unit);
    const f=actor.frame;
    for(const j of [5,12]){
      const dist=k=>f.pose[k].at.distanceTo(f.pose[k+1].at);
      assert.ok(Math.abs(dist(j)-23)<1e-5&&Math.abs(dist(j+1)-27.8)<1e-5);
    }
    const shoe=f.pose[7],pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
    return {hip:(f.origin.y+f.pose[0].at.y)*unit,clearance:(shoe.at.y+f.origin.y-soleHeight(pitch))*unit,
      pitch,span:f.pose[5].at.distanceTo(shoe.at),frame,f};
  }
  return {sample,push};
}

test('block and rebound load, roll over the tread, extend and merge at apex',()=>{
  for(const unit of [.018,.0247])for(const action of [A.Block,A.ReboundGrab]){
    const {sample}=fixture(unit);
    for(let t=-9;t<0;t++)sample(t,A.BoxOut);
    const start=sample(0,A.BoxOut);
    const rise=Array.from({length:13},(_,i)=>sample(i+1,action));
    assert.ok(start.hip<46*unit&&rise[0].hip<start.hip);
    assert.ok(rise[0].pitch<.02&&rise[2].pitch>.45);
    assert.ok(rise.slice(0,3).every(q=>Math.abs(q.clearance)<.001));
    assert.ok(rise.find(q=>q.clearance>.01).span>49&&rise[5].clearance>.04);
    assert.ok(rise.every((q,i)=>!i||q.hip-rise[i-1].hip<.225));
    assert.equal(rise[12].frame,rise[12].f);
  }
});

test('attacking jumps keep the carry, free knee and source pose intact',()=>{
  for(const action of [A.Jumper,A.Dunk_OneHand,A.Floater,A.Layup_L,A.Layup_R,A.Fadeaway,A.JumpPass,A.Putback]){
    const {sample,push}=fixture(.021);
    const opts={single:true,contact:true};
    sample(0,A.Dribble,opts);
    const {f,frame,span}=sample(4,action,opts);
    assert.ok(span>49);
    assert.deepEqual(f.origin,frame.origin);
    for(const k of [0,2,10,12,13,14,17])assert.deepEqual(f.pose[k],frame.pose[k]);
    push.reset();
    const next=sample(5,action,opts);
    assert.equal(next.frame,next.f);
  }
});
test('a closeout never pulls the trailing shoe across the floor during the press',()=>{
  const {sample}=fixture(.018);
  sample(0,A.Contest,{single:true});
  for(let t=1;t<=4;t++){
    const {f}=sample(t,A.Block,{single:true});
    const shoe=f.pose[14],pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
    assert.ok(shoe.at.y+f.origin.y-soleHeight(pitch)>8.99);
  }
});
