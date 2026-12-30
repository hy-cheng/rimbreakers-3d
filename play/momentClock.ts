import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import type {CourtCamera} from '../court';
import {clamp,Joint,smooth,v} from '../toon/mesh';
import {soleHeight} from '../toon/shoes';
import {momentFor,setMoment,type Moment,type Signature} from './moment';
import type {Frame} from './performance';
import {splitShotRelease} from './actions/splitShot';
import {shotComboNames} from './actions/shotCombos';

type Actor={b:{unit:number};frame?:Frame};
const gold='#FDD102';
const accents:Record<string,[Signature,string]>={
  'Dunk of Death':['death','#ff4825'],
  'Between the Legs Dunk':['between','#20dbff'],
  'Under Both Legs':['under','#b574ff'],
  'Between the Legs Stepback':['stepback','#489dff'],
  'BBQ Chicken':['shake',gold],
  'Running Skyhook':['ultimate','#73dfff'],
  'Skyhook':['ultimate','#ffa44b'],
  'High Arc':['ultimate','#ac94ff'],
  'Fade to Black':['ultimate','#ab79ff'],
  'Overdrive':['ultimate','#ff693c'],
  'Second Wind':['ultimate','#56e1ff'],
  'Nightmare':['ultimate','#fe5840'],
  'Spin Out':['ultimate','#b574ff'],
  'Shammgod':['ultimate','#20dbff'],
  'Disappear':['ultimate','#a09fff'],
  'Wrong Way':['ultimate','#ff9256'],
  'False Start':['ultimate','#42cfed'],
};

function isPost(s:MatchState,p:PlayerState){
  if(s.phase!==P.Carry||p.actionId!==A.PumpFake||!(p.actionFlags&F.Signature))return false;
  const span=Math.round(60*p.actionSpan);
  return p.ultName==='BBQ Chicken'&&span===159||
    (p.ultName==='Skyhook'||p.ultName==='Fade to Black')&&span===122;
}

// Never infer a highlight from a player's loadout. The same cardholder
// can dunk normally, pass out of a dunk, or be the victim of a counter.
function cue(s:MatchState,prev?:MatchState,current?:Moment){
  const owner=s.players[s.owner];
  if(s.phase===P.Final)return;
  if(s.stop)return {p:s.players[s.stop.actor],kind:'ultimate' as const,name:s.players[s.stop.actor]?.ultName,stop:true};
  if(s.blocked||s.rimHit)return;
  if(owner){
    const post=isPost(s,owner);
    if(s.phase===P.Tell||s.ultimate||post){
      const caller=post?owner:s.players[s.caller??-1]??owner;
      const p=s.phase===P.Dunk?owner:caller;
      return {p,name:caller.ultName,kind:accents[caller.ultName]?.[0]??'ultimate'};
    }
    if(s.phase===P.Dunk)return {p:owner,kind:'dunk' as const,name:s.dunkClip??'Dunk'};
    // Product shots have their own setup clocks and don't set s.ultimate.
    // Follow only the move that paid for this attempt, through release.
    const name=owner.ultName;
    const active=current?.kind==='ultimate'&&owner.index===current.owner&&
      current.name===name&&current.hitAge<0;
    const before=prev?.players[owner.index];
    const spent=before?.ultReady&&before.meter>owner.meter;
    if((active||spent)&&(s.phase===P.Carry||s.phase===P.Shot)&&(
      name==='Nightmare'&&owner.actionId===A.PostBackDown||
      (name==='Running Skyhook'||name==='Skyhook')&&owner.actionId===A.HookShot||
      (name==='High Arc'||name==='Fade to Black')&&
        (owner.actionId===A.ShotGather||owner.actionId===A.Fadeaway||owner.actionId===A.Jumper)))
      return {p:owner,kind:'ultimate' as const,name};
    if((s.phase===P.Carry||s.phase===P.Shot)&&
       (owner.actionId===A.Layup_L||owner.actionId===A.Layup_R||owner.actionId===A.ScoopLayup))
      return {p:owner,kind:'layup' as const,name:'Layup'};
  }
  if(prev)for(const p of s.players){
    const old=prev.players[p.index];
    if(old?.ultReady&&old.meter>p.meter&&(p.ultName==='Second Wind'||p.ultName==='Overdrive'))
      return {p,kind:'ultimate' as const,name:p.ultName,instant:true};
  }
}

function newMoment(id:number,p:PlayerState,kind:Signature,name:string,s:MatchState,reduced:boolean):Moment{
  const rim=v((p.team?-1:1)*(s.courtLen/2-s.rimInset),3.05,0);
  const origin=v(p.x,0,p.y),direction=v(p.vx,0,p.vy);
  if(direction.lengthSq()<.2)direction.set(rim.x-p.x,0,-p.y);
  direction.normalize();
  const color=kind==='layup'||kind==='dunk'?gold:accents[name]?.[1]??gold;
  const dunk=!s.stop&&(s.phase===P.Dunk||kind==='death'||kind==='under'||kind==='between');
  return {id,owner:p.index,team:p.team,kind,name,partner:-1,age:0,charge:0,progress:0,
    dunk,activated:false,poster:false,strength:kind==='layup'?.05:kind==='dunk'?.30:1,color,reduced,
    hitAge:-1,landAge:-1,launchAge:-1,origin,direction,ball:v(),focus:v(),power:0,rim,
    feet:[v(),v()],launch:origin.clone(),landing:origin.clone()};
}

const shoes=[Joint.LFoot,Joint.RFoot];
const forward=v();
function soles(m:Moment,a:Actor){
  const {frame:f,b:{unit:u}}=a;
  if(!f)return;
  for(let i=0;i<2;i++){
    const foot=f.pose[shoes[i]];
    const pitch=-Math.asin(clamp(forward.set(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
    const q=m.feet[i].copy(foot.at).add(f.origin);
    q.y-=soleHeight(pitch);
    q.multiplyScalar(u);
  }
  return m.feet[m.feet[0].y<=m.feet[1].y?0:1];
}

// A clock per cast. Sample after the support, rim and leather passes.
// The rendered player can still be hanging when Core has reset z to zero.
export function createMomentClock(reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  let cam:CourtCamera|undefined,prev:MatchState|undefined,m:Moment|undefined;
  let sequence=0,support=-Infinity,peak=0,end=-1,defense=false;
  const shown=v();
  function reset(){
    if(cam&&momentFor(cam)===m)setMoment(cam);
    cam=prev=m=undefined;
    sequence=0;
  }
  function sample(camera:CourtCamera,s:MatchState,actors:readonly Actor[],ball:Vector3){
    if(cam!==camera||prev&&(s.live<prev.live-.0001||s.live-prev.live>.12))reset();
    cam=camera;
    if(prev===s||s.paused)return m;
    // Float clocks drift by tiny fractions at the far end of a game.
    const dt=prev?Math.round((s.live-prev.live)*60):0;
    const c=cue(s,prev,end<0?m:undefined),old=prev;
    prev=s;
    const made=m?.dunk&&m.hitAge<0&&old?.phase===P.Dunk&&old.owner===m.owner&&
      !s.blocked&&!s.rimHit&&!s.stop&&s.score[m.team]>old.score[m.team]&&
      s.players[m.owner]?.dunks>old.players[m.owner].dunks;
    if(m){
      const advance=s.phase===P.Final?Math.max(1,dt):dt;
      m.age+=advance;
      if(m.launchAge>=0)m.launchAge+=advance;
      if(m.hitAge>=0)m.hitAge+=advance;
      if(m.landAge>=0)m.landAge+=advance;
      if(made)m.hitAge=0;
    }
    if(c?.p&&(!m||m.owner!==c.p.index||m.kind!==c.kind||m.name!==c.name||defense!==!!c.stop||
        end>=0&&m.age>end+1)){
      m=newMoment(++sequence,c.p,c.kind,c.name,s,reduced);
      const elapsed=s.stop?.age??(s.phase===P.Tell?s.playElapsed:c.p.actionAge);
      m.activated=m.strength===1&&!!old&&(!!c.instant||(elapsed??1)<.055);
      support=-Infinity;peak=0;end=-1;defense=!!c.stop;
    }
    if(!m){setMoment(camera);return;}
    const p=s.players[m.owner],active=c?.p?.index===m.owner;
    if(!p||!actors[m.owner]||end>=0&&m.age-end>90){
      m=undefined;setMoment(camera);return;
    }
    if(active&&m.hitAge<0){
      m.dunk||=s.phase===P.Dunk&&!defense;
      m.poster||=m.dunk&&!!(s.dunkPoster||p.actionFlags&F.Poster);
      if(m.kind==='dunk')m.strength=m.poster?.75:s.dunkClip?.startsWith('Power_')?.5:.3;
      if(m.kind==='layup'&&(p.layContest||p.shotCoverage>=2))m.strength=.15;
      if(s.stop)m.partner=s.stop.victim;
      else if(p.actionPartner>=0&&p.actionPartner!==m.owner&&
        (!m.dunk||m.poster||m.kind==='death'||m.kind==='ultimate'))m.partner=p.actionPartner;
      const tell=s.phase===P.Tell,post=isPost(s,p);
      const elapsed=s.playElapsed??p.actionAge,span=s.playDuration||p.actionSpan||1;
      const age=p.actionAge*60;
      const lead=s.stop?s.stop.hit-s.stop.age:tell?span-elapsed:
        post?p.actionSpan-p.actionAge:m.dunk?(s.dunkTakeoff??.2)-elapsed:
          (s.playTakeoff??.2)-p.actionAge;
      m.charge=Math.max(m.charge,smooth(1-lead*5));
      const name=m.name;
      const combo=m.kind==='stepback'||shotComboNames.some(item=>item===name);
      m.progress=clamp(s.stop?s.stop.age/Math.max(.01,s.stop.duration):
        combo?age/splitShotRelease:post?p.actionPhase:tell?0:elapsed/span);
      if(!m.dunk&&m.kind!=='layup'){
        const release=combo?age>=splitShotRelease-1e-4:
          m.name==='Nightmare'?!!s.players[p.actionPartner]?.down:
          s.phase===P.Shot&&(old?.phase!==P.Shot||!!(p.actionFlags&F.ReleasePassed));
        if(c.instant||(s.stop?s.stop.age+.0001>=s.stop.hit:release))m.hitAge=0;
      }
    }
    if(!active&&end<0){
      end=m.age;
      if(m.kind==='shake'&&s.phase===P.Shot&&s.owner===m.owner&&!s.blocked&&!s.rimHit)m.hitAge=0;
    }
    if(m.hitAge>=0)m.progress=1;
    const foot=soles(m,actors[m.owner]);
    if(foot){
      if(m.launchAge<0){
        if(foot.y<.045&&active){
          m.launch.copy(foot).setY(0);support=m.age;
        }
        // The stepback has an earlier horizontal hop. Its brakes are
        // separate scuffs. Reserve the launch and landing for the shot.
        const rising=m.kind==='stepback'?p.actionAge*60>=99:
          m.kind==='shake'?m.progress>.84:!!(p.actionFlags&F.Airborne)||p.z>.025;
        if(active&&rising&&foot.y>=.045&&m.age-support<=9)m.launchAge=0;
      }
      if(m.launchAge>=0){
        peak=Math.max(peak,foot.y);
        if(m.landAge<0&&m.launchAge>4&&peak>.09&&foot.y<.055){
          m.landAge=0;m.landing.copy(foot).setY(0);
        }
      }
    }
    m.ball.copy(ball);
    if(m.hitAge<0||m.hitAge===0){
      m.focus.copy(m.ball);
      if(m.kind==='shake'){
        if(m.age<=53)shown.copy(m.ball);
        else if(m.age<75)m.focus.lerp(shown,1-smooth((m.age-58)/17));
      }
      if(m.dunk)m.focus.lerp(m.rim,m.hitAge===0?1:smooth((m.progress-.72)/.28));
      if(c?.instant)m.focus.copy(m.origin).setY(1.2);
      if(s.stop&&m.hitAge===0)m.focus.set(s.stop.contactX,s.stop.contactZ,s.stop.contactY);
    }
    m.power=m.strength*(m.hitAge>=0?1-smooth((m.hitAge-8)/65):
      end>=0?1-smooth((m.age-end)/12):1);
    if(end>=0&&m.hitAge<0&&m.launchAge<0&&m.age-end>12)m=undefined;
    setMoment(camera,m);
    return m;
  }
  return {sample,reset};
}
