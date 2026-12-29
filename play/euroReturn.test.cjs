const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const code=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createEuroReturn} from './actions/euroReturn';
  export {EWebAction as A, PlayPhase as P, WebActionFlags as F} from '../../sim/types';
  export {soleHeight} from '../toon/shoes';
  export {Joint,v} from '../toon/mesh';
  export {yawPitch} from '../toon/rig';
`},bundle:true,platform:'node',write:false});
const mod={exports:{}};
new Function('exports','module','require',code.outputFiles[0].text)(mod.exports,mod,require);
const {createEuroReturn,A,P,F,soleHeight,Joint,v,yawPitch}=mod.exports;

test('Euro cannot manufacture a return on seek, possession change or without a bounce',()=>{
  const state={live:1,owner:0,phase:P.Carry, possessionId:1};
  const player={index:0,actionSerial:2,actionId:A.EuroStep,actionPhase:.01,actionSide:1};
  for(const hz of [60,120,144])for(const unit of [.017,.019,.022]){
    const motion=createEuroReturn(unit);
    const f={get pose(){assert.fail('unarmed return read a pose');},ball:v(0,30),contact:true};
    motion.finish(state,{...player,actionId:A.Dribble,actionSerial:1},f,7,1/hz,false);
    motion.finish(state,player,f,7,1/hz,false);
    motion.finish({...state,possessionId:2},player,f,7,1/hz,false);
    motion.finish(state,player,f,7,1/hz,true);
  }
});

// Optional genuine long-approach recording before the Euro return pass.
// Each row supplies s, p, origin, ball, contact, guided and all [at,rotation]
// joints in rig units. Keep captured data external to the renderer.
if(process.env.EURO_RETURN_STAGE){
  const {readFileSync}=require('node:fs');
  const {gunzipSync}=require('node:zlib');
  const {rows,r,unit}=JSON.parse(gunzipSync(readFileSync(process.env.EURO_RETURN_STAGE)));
  const frame=row=>({
    origin:v(...row.origin),ball:v(...row.ball),contact:row.contact,guided:row.guided,
    pose:row.pose.map(([at,q])=>({at:v(...at),rotation:yawPitch().fromArray(q)}))
  });
  const down=foot=>foot.at.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(foot.rotation).y))<.01;
  function replay(visit){
    const motion=createEuroReturn(unit);
    let previous;
    for(const row of rows){
      const f=frame(row),dt=previous?row.s.live-previous.s.live:0;
      const pose=f.pose,ball=f.ball;
      motion.finish(row.s,row.p,f,r,dt,!previous);
      if(visit(row,f,pose,ball,motion))return;
      motion.restore(f);
      assert.equal(f.pose,pose);
      assert.equal(f.ball,ball);
      assert.equal(f.contact,row.contact);
      previous=row;
    }
  }
  test('Euro free rise reaches the zero support before grip and leaves exactly two new plants',()=>{
    let control=false,seated=false,free=false,priorY,firstSupport=false,steps=0,restored=false;
    let stance=[false,false];
    replay(({p},f,original)=>{
      if(p.actionId!==A.EuroStep||p.actionFlags&F.ReleasePassed)return;
      const feet=[Joint.RFoot,Joint.LFoot].map(j=>down(f.pose[j]));
      for(let i=0;i<2;i++)if(control&&feet[i]&&!stance[i])steps++;
      stance=feet;
      firstSupport||=feet.some(Boolean);
      if(!firstSupport){
        assert.ok(f.guided&&!f.contact);
        assert.ok(priorY===undefined||f.ball.y>priorY);
        free=true;
      }
      priorY=f.ball.y;
      const local=f.ball.clone().sub(f.origin);
      const sockets=[Joint.RPalm,Joint.LPalm].map(j=>{
        const wrist=f.pose[j];
        return v(0,-3.74,r+1.15).applyQuaternion(wrist.rotation).add(wrist.at).distanceTo(local);
      });
      if(!control&&(f.contact||Math.min(...sockets)<.1)){
        assert.ok(firstSupport&&feet.some(Boolean));
        control=true;
      }
      if(control&&Math.max(...sockets)<.1)seated=true;
      if(seated&&f.pose===original)restored=true;
    });
    assert.ok(free&&control&&seated&&restored);
    assert.equal(steps,2);
  });
  test('Euro free rise cancels immediately on interruption without reacquiring the old ball',()=>{
    for(const [s,p,reset] of [[{blocked:true},{}],[{owner:-1},{}],[{paused:true},{}],
      [{},{stun:true}],[{},{actionSerial:-1}],[{},{actionFlags:F.ReleasePassed}],[{},{},true]]){
      let checked=false;
      replay((row,f,pose,ball,motion)=>{
        if(f.pose===pose)return;
        motion.restore(f);
        motion.finish({...row.s,...s},{...row.p,...p},f,r,1/60,!!reset);
        assert.equal(f.ball,ball);
        assert.equal(f.pose,pose);
        motion.finish(row.s,row.p,f,r,1/60,false);
        assert.equal(f.pose,pose);
        return checked=true;
      });
      assert.ok(checked);
    }
  });

  test('Euro rolls both wrists through the free approach without snapping the forearms',()=>{
    let prior,checked=0;
    replay(({p,s},f,original)=>{
      const arms=[Joint.RFore,Joint.LFore].map(j=>{
        const fore=f.pose[j].rotation.clone(),palm=f.pose[j+1].rotation.clone();
        return [fore,palm,fore.clone().invert().multiply(palm)];
      });
      if(prior&&p.actionId===A.EuroStep&&f.pose!==original&&!f.contact){
        const dt=s.live-prior.time;
        for(let side=0;side<arms.length;side++){
          const [fore,palm,relative]=arms[side];
          const last=prior.arms[side];
          assert.ok(fore.angleTo(last[0])/dt<19);
          assert.ok(palm.angleTo(last[1])/dt<(checked?16:10));
          assert.ok(relative.angleTo(last[2])/dt<17);
        }
        checked++;
      }
      prior={time:s.live,arms};
    });
    assert.ok(checked>1);
  });
}
