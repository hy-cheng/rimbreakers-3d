const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const source=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createEuroRange} from './actions/euroRange';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';
  export {v,kneeY} from '../toon/mesh';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={exports:{}};
new Function('exports','module','require',source.outputFiles[0].text)(mod.exports,mod,require);
const {createEuroRange,A,P,v,kneeY}=mod.exports;

function pocket(hand,t,screen,y=kneeY+16){
  const p={index:0,x:0,y:0,vx:0,vy:3,actionId:A.EuroStep,actionSerial:1,
    actionSide:-hand,actionPhase:t};
  const players=screen?[p,{index:1,x:0,y:.8}]:[p];
  const layer=createEuroRange()({owner:0,phase:P.Carry,players},p,hand,
    v(1,0,0),v(0,0,1),v(),0,true);
  const ball=v(hand*6,y,17);
  layer.tuck(ball);
  return ball;
}

for(const hand of [-1,1]){
  test('Euro pocket follows available space on side '+hand,()=>{
    const draw=(t,y)=>pocket(hand,t,false,y).sub(pocket(hand,t,true,y));
    const offset=draw(.394);
    assert.ok(hand*offset.x < -4.8 && offset.z < -4.5);
    assert.equal(offset.y,0);
    assert.equal(draw(.394,kneeY+4).length(),0);
    for(const t of [.23,.26,.48,.6])assert.equal(draw(t).length(),0);
    for(const hz of [60,120,144]){
      let previous=draw(.26);
      for(let i=1;i<=Math.ceil(.24*hz);i++){
        const next=draw(.26+i/hz);
        assert.ok(next.distanceTo(previous)*hz<145);
        previous=next;
      }
    }
  });
}

test('Loaded ribs start clearing the lane without unwinding past the hips',()=>{
  const {Quaternion}=require('three');
  for(const hand of [-1,1]){
    function facing(t,angle,blocked=false){
      const p={index:0,x:0,y:0,actionId:A.EuroStep,actionSerial:1,
        actionSide:-hand,actionPhase:t};
      const players=blocked?[p,{index:1,x:0,y:.8}]:[p];
      const layer=createEuroRange()({owner:0,phase:P.Carry,players},p,hand,
        v(1,0,0),v(0,0,1),v(),0,true);
      const chest=new Quaternion().setFromAxisAngle(v(0,1,0),angle*hand);
      layer.draw(chest);
      const front=v(0,0,1).applyQuaternion(chest);
      return hand*Math.atan2(front.x,front.z);
    }
    assert.ok(Math.abs(facing(.12,.8)-.8)<1e-8);
    assert.ok(Math.abs(facing(.21,.8,true)-.8)<1e-8);
    assert.ok(Math.abs(facing(.21,.1)-.1)<1e-8);
    const start=facing(.17,.8),loaded=facing(.21,.8);
    assert.ok(.8>start && start>loaded && loaded>.2);
  }
});

test('Free Euro strides share the load while screened strides keep the full bank',()=>{
  function sample(hand,t,screen){
    const p={index:0,x:0,y:0,vx:0,vy:6,actionId:A.EuroStep,actionSerial:1,
      actionSide:-hand,actionPhase:t};
    const players=screen?[p,{index:1,x:hand*.5,y:1.85}]:[p];
    const layer=createEuroRange()({owner:0,phase:P.Carry,players},p,hand,
      v(1,0,0),v(0,0,1),v(),0,true);
    const hip=v();
    const drop=-layer.load(hip);
    return [hand*hip.x,drop];
  }
  for(const hand of [-1,1]){
    const [side,drop]=sample(hand,.195,false);
    assert.ok(side>drop && side<10 && drop>7);
    // The belt starts banking just before touchdown. The screen keeps the
    // full vertical load while the belt travels to the .24 key.
    const [bank,screenDrop]=sample(hand,.195,true);
    assert.equal(screenDrop,10);
    assert.ok(bank>10 && bank<10.65);
    assert.equal(sample(hand,.24,true)[0],10.65);
    assert.ok(sample(hand,.23,false)[1]>drop);
    for(const t of [.11,.31,.40,.55])
      assert.deepEqual(sample(hand,t,false),sample(hand,t,true));
  }
});

test('Euro arrival spreads the brake without lifting the pocket or changing the second plant',()=>{
  for(const hand of [-1,1]){
    function sample(t,braking){
      const p={index:0,x:0,y:0,vx:0,vy:3,actionId:A.EuroStep,actionSerial:1,
        actionSide:-hand,actionPhase:t};
      const s={owner:0,phase:P.Carry,players:[p,{index:1,x:0,y:.8}]};
      const layer=createEuroRange()(s,p,hand,v(1,0,0),v(0,0,1),v(),0,false,braking);
      const hip=v(),ball=v(hand*6,kneeY+16,17);
      const drop=-layer.load(hip);
      layer.tuck(ball);
      return {side:hand*hip.x,drop,height:ball.y};
    }
    const plain=sample(.17,0),arrival=sample(.17,1);
    assert.ok(arrival.drop>0&&arrival.drop<plain.drop);
    assert.ok(arrival.side>0&&arrival.side<plain.side);
    assert.ok(arrival.height<plain.height);
    for(const t of [.10,.33,.395,.55,.74])assert.deepEqual(sample(t,1),sample(t,0));
  }
});
