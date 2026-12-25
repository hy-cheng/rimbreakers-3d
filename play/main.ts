import {PoseFeed} from '../../../src/broadcast/poseFeed';
import {WasmSimClient} from '../../../src/sim/wasmClient';
import {PlayPhase,EWebAction,type MatchState} from '../../../src/sim/types';
import {renderMatch} from '../../../src/renderMatch';
import {CourtCamera,drawArenaAndCourt} from '../../../src/render/court';
import {arenaLoading} from '../../../src/render/3d/arenaScene';
import {VfxManager} from '../../../src/render/vfx';
import {rosterReady} from '../../../src/render/2d/illustratedVal';
import {loadPainting} from '../../../src/render/2d/paintedRoster';
import {broadcastUniforms} from '../../../src/render/2d/teamUniform';
import {resetShotFeedback} from '../../../src/render/2d/shotMeter';
import {resetCardCharges} from '../../../src/render/ultimateBurn';
import {resetWinProb} from '../../../src/render/2d/winProb';
import {uiFonts} from '../../../src/uiFonts';
import clubs from '../../../src/leagueTeams.json';
import {matchSeconds} from '../../../scripts/fixtures.mjs';
import {createCast} from './cast';
import {presentationRate} from './cadence';
import {progress,type Example} from './progress';
import {createMonitor} from './checks';
import {motionReport} from './issues';
import {characterProgress} from './characters';

const el=(id:string)=>document.getElementById(id)!;
const canvas=el('court') as HTMLCanvasElement,ctx=canvas.getContext('2d')!,stage=el('stage');
const query=new URLSearchParams(location.search);
const clean=query.get('hud')==='0';
const lineup=[10,8,7,11,21,24];
const sides=[clubs[0],clubs[3]],names=sides.map(t=>t.name.toUpperCase());
const sim=new WasmSimClient();
const dt=1/60;
const feed=new PoseFeed(sim,{moveX:0,moveY:0,rsX:0,rsY:0,fwdX:0,fwdY:-1,rightX:1,rightY:0,
  held:0,pressed:0,released:0,chord:0,analog:false,keyboard:false,teamSize:3,dt});
const cam=new CourtCamera(),vfx=new VfxManager();
let seed=Number(query.get('seed'))||75;
let tick=0,state:MatchState,cast:ReturnType<typeof createCast>;
let paused=query.get('pause')==='1',speed=query.get('rate')==='slow'?.25:1;
let dirty=true,base=0,carry=0,end=0,ready=false;
const clock=el('game-time'),period=el('period'),shot=el('shot-time');
const nextFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const checks=createMonitor();
function watch(example:Example){
  if(seed!==example.seed){seed=example.seed;start();}
  paused=true;
  seek(example.tick);labels();paint();
}
const tracker=progress(watch);
const flags=motionReport(checks,example=>{speed=.25;watch(example);});
const characters=characterProgress(document.body.dataset.kits!.split(' '));
const scores=el('scores');
scores.innerHTML=sides.map(team=>'<div style="--club:'+team.color+'"><svg class="crest" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+team.mark+'"/></svg><span>'+team.name+'</span><b>0</b></div>').join('');
const digits=Array.from(scores.querySelectorAll('b'));
function scoreboard(s:MatchState){
  const seconds=Math.max(0,Math.ceil(s.time)),final=s.phase===PlayPhase.Final;
  period.textContent=final?'FINAL':s.ot?'OT':'REG';
  clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const value=Math.max(0,s.clock),urgent=value<=5;
  shot.hidden=final||s.time<=value;
  shot.classList.toggle('urgent',urgent);
  clock.classList.toggle('single-clock',shot.hidden);
  shot.textContent=urgent?(Math.ceil(value*10)/10).toFixed(1):String(Math.ceil(value));
  for(const [side,digit] of digits.entries()){
    digit.textContent=String(s.score[side]);
    digit.parentElement!.classList.toggle('possession',!final&&s.team===side);
  }
  if(paused || tick%6===0)el('timecode').textContent='#'+seed+'  ·  '+tick;
}
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const compact = matchMedia('(max-width:960px), (max-height:500px)').matches;
  cam.resize(w, h, compact);
  cam.floorNameScale = compact ? .7 : .85;
  dirty = true;
}
new ResizeObserver(resize).observe(stage);
function labels(){
  el('toggle').textContent=paused?'Play':'Pause';
  el('toggle').title=(paused?'Play':'Pause')+' (Space)';
  el('steps').hidden=!paused;
  el('transport').classList.toggle('stopped',paused);
  el('frame-id').textContent='Seed '+seed+'  ·  Frame '+tick;
  for(const id of ['previous','rewind'])(el(id) as HTMLButtonElement).disabled=tick===0;
  (el('next') as HTMLButtonElement).disabled=state.phase===PlayPhase.Final;
  el('link-fallback').hidden=true;
  el('copy').textContent='Copy link';
  el('rate').textContent=speed===1?'1×':'¼×';
  el('status').textContent=paused?'Paused':'3v3 Live';
  el('timecode').textContent='#'+seed+'  ·  '+tick;
}
function replayURL(){
  const url=new URL('/experiments/toon/game.html',location.origin);
  if(query.get('burst')==='0')url.searchParams.set('burst','0');
  url.searchParams.set('seed',String(seed));
  url.searchParams.set('tick',String(tick));
  url.searchParams.set('pause','1');
  url.searchParams.set('camera',cam.getCameraMode()==='2k'?'action':'broadcast');
  url.searchParams.set('mute','1');
  if(speed!==1)url.searchParams.set('rate','slow');
  return url;
}
async function copyFrame(){
  const value=replayURL().href;
  const button=el('copy');
  try{
    await navigator.clipboard.writeText(value);
    button.textContent='Copied!';
  }catch{
    const field=el('link-fallback') as HTMLInputElement;
    field.value=value;field.hidden=false;field.focus();field.select();
    if(document.execCommand('copy')){field.hidden=true;button.textContent='Copied!';}
  }
  setTimeout(()=>{button.textContent='Copy link';},1700);
}
function start(){
  state=sim.startMatch(seed,true,matchSeconds.live,3,false,lineup);
  sim.setFirstStep(query.get('burst')!=='0');
  feed.reset(state,lineup);
  feed.prepare(Infinity);
  tick=0;carry=0;base=0;end=0;
  vfx.reset();
  resetWinProb(matchSeconds.live);
  resetShotFeedback();
  resetCardCharges(ctx);
  cam.resetSideline();
  cam.update(state,dt);
  cast?.reset();checks.reset();
  dirty=true;
}
function advance(){
  if(state.phase===PlayPhase.Final)return;
  state=feed.take();tick++;
  feed.prepare(Infinity);
  cam.update(state,dt);
  vfx.update(state,cam,dt);
  cast.sample(cam,state,state.live);
  tracker.observe(state,seed,tick);
  checks.inspect(state,seed,tick,cast.actors,cast.ball.position);
  dirty=true;
}
function seek(target:number){
  if(!Number.isSafeInteger(target)||target<0||target>60000)return;
  if(target<tick)start();
  if(target-tick>120){
    while(tick<target-100&&state.phase!==PlayPhase.Final){state=feed.take();tick++;}
    feed.prepare(Infinity);
    vfx.reset(state);cam.resetSideline();cast.reset();
    resetCardCharges(ctx,state);resetShotFeedback(state.live);
  }
  while(tick<target && state.phase!==PlayPhase.Final)advance();
  base=carry=0;dirty=true;
}
function paint(){
  if(!clean){
    state.cardStats=feed.lines.map(line=>({text:[line.points+' PTS',line.rebounds+' REB',line.assists+' AST'].join('   '),flash:'',until:0}));
    scoreboard(state);
  }
  renderMatch(ctx,cam,state,state.live,vfx,false,true,names,clean,undefined,cast);
  flags.title();
  canvas.dataset.frame=String(tick);
  dirty=false;
}
function update(now:number){
  if(!paused&&!document.querySelector('dialog[open]')){
    if(base)carry+=Math.max(0,Math.min(.1,(now-base)/1000))*speed;
    let step=dt/presentationRate(state);
    while(carry+1e-9>=step){
      carry=Math.max(0,carry-step);
      advance();
      step=dt/presentationRate(state);
    }
    if(state.phase===PlayPhase.Final){
      if(!end)end=now;
      if(now>end+3500){seed++;start();labels();}
    }
  }
  base=now;
  if(dirty)paint();
  requestAnimationFrame(update);
}
function listen(){
  function play(){paused=!paused;carry=base=0;labels();dirty=true;}
  function rate(){speed=speed===1?.25:1;labels();}
  function pauseAt(i:number){paused=true;seek(Math.max(0,i));labels();paint();}
  const menu=el('live-menu');
  menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'));
  el('toggle').onclick=play;
  el('transport').hidden=false;
  el('rewind').onclick=()=>pauseAt(tick-60);
  el('previous').onclick=()=>pauseAt(tick-1);
  el('next').onclick=()=>pauseAt(tick+1);
  el('copy').onclick=copyFrame;
  el('rate').onclick=rate;
  el('restart').onclick=()=>{start();labels();};
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)play();}
    if(e.code==='ArrowRight'){e.preventDefault();pauseAt(tick+(e.shiftKey?60:1));}
    if(e.code==='ArrowLeft'){e.preventDefault();pauseAt(tick-(e.shiftKey?60:1));}
    if(e.code==='KeyS')rate();
    if(e.code==='KeyF')flags.open();
    if(e.code==='KeyV')dirty=true;
  });
  el('arena-slot').addEventListener('click',()=>{dirty=true;});
  document.addEventListener('visibilitychange',()=>{base=0;});
  // Read-only game observations and transport attached only to this experiment.
  Object.assign(window,{toonLive:{
    get ready(){return ready;},get tick(){return tick;},get state(){return state;},cam,cast,
    get actions(){return state.players.map(p=>EWebAction[p.actionId]);},
    get paused(){return paused;},pauseAt,paint,tracker,characters,replayURL,checks,flags,
    play(){if(paused)play();}
  }});
}
async function open(){
  document.body.classList.toggle('clean',clean);
  el('scorebug').hidden=clean;
  cam.setLiveBroadcast(true);
  if(query.get('camera')==='action')cam.setCameraMode('2k');
  broadcastUniforms(sides[0].color,sides[1].color);
  resize();
  await Promise.all([sim.init(),rosterReady,uiFonts]);
  start();
  drawArenaAndCourt(ctx,cam,state,0,0);
  await Promise.all(state.players.map(p=>loadPainting(p.id)));
  el('sync-message').textContent='Fitting the starting six…';
  await nextFrame();
  cast=createCast(state);
  while(arenaLoading(canvas))await nextFrame();
  drawArenaAndCourt(ctx,cam,state,0,0);
  listen();
  const wanted=Number(query.get('tick'));
  if(wanted>0)seek(wanted);
  labels();paint();
  await nextFrame();
  el('sync').hidden=true;
  ready=true;
  if(query.get('tracker')==='flags')flags.open();
  else if(query.get('tracker')==='characters')characters.open();
  else if(query.has('tracker'))tracker.open();
  requestAnimationFrame(update);
}
open().catch(error=>{
  console.error(error);
  el('sync-message').textContent=error.message;
});
