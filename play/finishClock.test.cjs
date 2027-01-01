'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {Vector3}=require('three');
const api={exports:{}};
const bundle=buildSync({
  stdin:{resolveDir:__dirname,contents:[
    "export {createFinishClock} from './finishClock'",
    "export {createRimRattle} from './rimRattle'",
    "export {basketDelayTicks} from './basketTiming'",
    "export {FanReactions} from '../3d/fanReactions'",
    "export {PlayPhase as P} from '../../sim/types'",
    "export {gameBallRadius} from './height'",
    "export {rimDrop} from '../3d/goalImpact'",
  ].join('\n')},platform:'node',format:'cjs',bundle:true,write:false,external:['three'],
});
new Function('module','require',bundle.outputFiles[0].text)(api,require);
const {createFinishClock,createRimRattle,basketDelayTicks,FanReactions,P,rimDrop,gameBallRadius}=api.exports;
const close=(actual,target)=>assert.ok(Math.abs(actual-target)<1e-7,actual+' differs from '+target);
const players=Array.from({length:6},(_,index)=>({index,team:index<3?0:1,dunks:0,
  actionSpan:.8,actionAge:.2,actionPhase:.25,actionSerial:906}));
const shot={players,owner:0,team:0,courtLen:24,rimInset:1.5,phase:P.Shot,score:[14,14],ot:0,
  live:300,time:0,made:true,playDuration:.92,playElapsed:55/60,ballX:10.48,ballY:0,ballZ:3.075};
const final={...shot,phase:P.Final,score:[16,14],finishAge:0,ballX:10.5,ballZ:3.05,playElapsed:56/60};

test('Circuit 297 at 60 Hz keeps moving after the clock expires, including the shooter landing',()=>{
  const c=createFinishClock();
  let seen;
  for(let i=0;i<=41;i++){
    const p={...players[0],actionSerial:i>=40?906:905};
    const state={...shot,playElapsed:(14+i)/60,players:[p,...players.slice(1)]};
    seen=c.sample(state);
    close(seen.live,300+i/60);
    assert.equal(c.sample(state),seen);
    close(c.sample({...state}).live,seen.live);
    assert.equal(state.live,300);
  }
  const made=c.sample(final);
  close(made.live,seen.live+1/60);
  for(let tick=0;tick<=198;tick++){
    const state={...final,finishAge:tick/60};
    const draw=c.sample(state);
    close(draw.live,made.live+Math.min(2,tick/60));
    close(draw.players[0].actionAge,Math.min(.8,.2+tick/60));
    assert.equal(draw.players[1],players[1]);
    assert.equal(state.players[0].actionAge,.2);
    close(c.sample({...state}).live,draw.live);
  }
});

test('Circuit 180 and Live OT reuse the pre-reset pose for one last tick then resume on the real inbound',()=>{
  const c=createFinishClock();
  const prior={...shot,score:[14,17]};
  const tie={...prior,phase:P.Final,score:[17,17],finishAge:0};
  c.sample(prior);
  close(c.sample(tie).live,300+1/60);
  close(c.sample({...tie,finishAge:.35}).live,300+1/60+.35);
  const ot={...tie,finishAge:undefined,phase:P.Inbound,ot:1,time:60,live:300+1/60,owner:4};
  assert.equal(c.sample(ot),ot);
  c.reset();
  assert.equal(c.sample({...tie,finishAge:1}).live,300);
});

for(const kind of ['clean','short rattle','long rattle']){
  for(const end of ['continuing','winning','tying']){
    test(kind+' '+end+' waits for the entire ball to drop before the first cheer',()=>{
      const span=kind==='short rattle'?.58:.92,clean=kind==='clean';
      const camera={},rattle=createRimRattle(),fans=new FanReactions();
      const ball=new Vector3(),last={...shot,perfect:clean,playDuration:span,
        score:end==='tying'?[14,17]:[14,14],time:end==='continuing'?4:0};
      // On a horn attempt the game clock stays fixed through both contacts.
      for(let i=-10;i<0;i++){
        const s={...last,playElapsed:span+i/60,live:end==='continuing'?300+i/60:300};
        rattle.sample(camera,s,ball.set(10.5+i/20,3.05-i/14,0));
        fans.update(s);
        assert.equal(fans.cheer,0);
      }
      const delay=basketDelayTicks(last);
      assert.equal(delay,clean?4:span>.8?18:17);
      let clear=-1,first=-1;
      const held=end!=='continuing';
      for(let i=0;i<=delay+180;i++){
        const t=i/60;
        const state={...last,phase:held?P.Final:P.Inbound,
          score:end==='tying'?[17,17]:[16,14],live:held?300:300+t,finishAge:held?t:undefined};
        const raw=new Vector3(10.5,Math.max(.12,3.05-3*t-4.905*t*t),0);
        rattle.sample(camera,state,ball.copy(raw));
        const firstDraw=ball.clone();
        rattle.sample(camera,state,ball.copy(raw));
        assert.ok(firstDraw.equals(ball));
        if(!i&&!clean)assert.ok(ball.y>3.2);
        if(clear<0&&ball.y+gameBallRadius<3.05)clear=i;
        fans.update(state);
        assert.equal(fans.update(state),false,'duplicate paint');
        if(fans.cheer>0&&first<0)first=i;
        if(clear<0)assert.equal(fans.cheer,0,'still rattling');
        if(i===delay+25)assert.equal(fans.cheer,1);
        if(i>=34){assert.equal(rimDrop.has(camera),false);assert.ok(ball.equals(raw));}
      }
      assert.equal(first,delay);
      assert.ok(first>=clear&&clear>=0,'ball must be wholly through at first reaction');
      assert.equal(fans.cheer,0);
    });
  }
}

test('miss, block, seek and erased make never fire the crowd or retain a rim pose',()=>{
  for(const change of [{made:false},{blocked:true},{rimHit:true},{stop:{}},{}]){
    const cam={},clock=createFinishClock(),fans=new FanReactions(),rattle=createRimRattle();
    const pre={...shot,...change};
    clock.sample(pre);fans.update(pre);
    rattle.sample(cam,pre,new Vector3(10.5,3.1,0));
    for(let i=0;i<=60;i++){
      const miss={...final,score:pre.score,made:false,finishAge:i/60};
      const b=new Vector3(10.5-i*.05,3.05+i*.02,0),before=b.clone();
      rattle.sample(cam,miss,b);
      fans.update(miss);
      assert.ok(b.equals(before));
      assert.equal(fans.cheer,0);
      assert.equal(rimDrop.has(cam),false);
    }
    const cut={...shot,live:15,time:285};
    assert.equal(clock.sample(cut),cut);
  }
});

test('dunk clock, pausing and landing still use the original strike',()=>{
  const clock=createFinishClock(),fans=new FanReactions();
  const post={...shot,phase:P.Dunk};
  const made={...final,players:[{...players[0],dunks:1},...players.slice(1)]};
  clock.sample(post);fans.update(post);
  close(clock.sample(made).live,300+1/60);
  fans.update(made);
  assert.equal(fans.cheer,0);
  assert.equal(fans.update({...made,finishAge:1,paused:true}),false);
  assert.equal(fans.cheer,0);
  fans.update({...made,finishAge:3/60});
  assert.ok(fans.cheer>0);
  const sampled=clock.sample({...made,finishAge:.5});
  close(sampled.live,300+31/60);
  const older={...post,live:120};
  assert.equal(clock.sample(older),older);
});

test('a pre-horn make keeps rattling across Final, with one reaction',()=>{
  const cam={},fans=new FanReactions(),rattle=createRimRattle();
  const pre={...shot,time:.12,live:299.85,playElapsed:.92-1/60};
  fans.update(pre);
  const ball=new Vector3(10.48,3.12,0);
  rattle.sample(cam,pre,ball);
  const peaks=[];
  let lastHeight=ball.y;
  for(let t=0;t<=210;t++){
    const s={...final,phase:t<8?P.Inbound:P.Final,time:Math.max(0,(8-t)/60),
      live:300+Math.min(0,t-8)/60,finishAge:t<8?undefined:(t-8)/60};
    const prior=fans.cheer;
    fans.update(s);
    rattle.sample(cam,s,ball.set(10.5,Math.max(.12,3.05-2*t/60-4.905*(t/60)**2),0));
    if(!prior&&fans.cheer)peaks.push(t);
    if(t===8)assert.ok(ball.y<=lastHeight,'the second hop cannot restart on the horn');
    if(t<18)assert.equal(fans.cheer,0);
    if(t===18)assert.ok(ball.y+gameBallRadius<3.05);
    lastHeight=ball.y;
  }
  assert.deepEqual(peaks,[18]);
});
test('a loose rebound keeps falling beyond the horn, a held ball stays owned',()=>{
  const c=createFinishClock();
  for(const phase of [P.Loose,P.Carry]){
    c.reset();
    const a={...shot,phase,live:299.96667,time:2/60,rimHit:true,made:false,ballX:9.892,ballZ:3.627};
    const b={...a,live:299.98333,time:1/60,ballX:9.875,ballZ:3.625};
    c.sample(a);c.sample(b);
    const horn={...b,phase:P.Final,time:0,live:300};
    c.sample(horn);
    const mid=c.sample({...horn,finishAge:.5});
    if(phase===P.Loose){
      assert.ok(mid.ballX<9.5&&mid.ballZ<2.5&&mid.ballZ>2);
      close(c.sample({...horn,finishAge:.5}).ballZ,mid.ballZ);
      assert.ok(c.sample({...horn,finishAge:1}).ballZ>gameBallRadius);
      close(c.sample({...horn,finishAge:2}).ballZ,gameBallRadius);
    }else assert.equal(mid.ballZ,b.ballZ);
    assert.equal(horn.ballX,b.ballX);
  }
});
