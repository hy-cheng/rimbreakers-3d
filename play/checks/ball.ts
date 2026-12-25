import { gameBallRadius as radius } from '../size';
import { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, digitIndex, digits, fingerPath, clamp } from '../../../../src/render/toon/mesh';
import { fingerPads } from '../../../../src/render/toon/grip';
import type { Body } from '../../../../src/render/toon/roster';
import type { Finding, Frame } from './types';

// A jump of .51 metres per simulation step is over 30 metres per second.
// Use metres throughout to compare different athlete heights on one scale.
const tick=1/60;
// Ignore a grazing pad or cloth edge. Report a clear incursion into the
// painted silhouette, or a loss of support larger than half a ball radius.
const floorSlack=.032, torsoSlack=.028, padSlack=.04;
const supportSlack=.075, guideSlack=.12;
const maxStep=.68, maxChange=.355;
const vector=()=>new Vector3();
const hands=([-1,1] as const).map(side=>({
  joint:side<0?Joint.RPalm:Joint.LPalm,
  name:side<0?'Right':'Left',
  fingers:digits.map((name,i)=>{
    const points=fingerPath(side,i);
    return {name,slot:digitIndex(side,i),pads:fingerPads[i],
      tip:points[points.length-1].clone().sub(points[points.length-2])};
  })
}));

// Conservative transverse capsules inside the fitted pelvis, abdomen and
// shoulder yoke. Follow the rib taper in uniform.ts, including broad kits.
function core(b:Body){
  const build=b.build/(b.jacket ? .962 : 1.015);
  return [
    [Joint.Hip,0,8.15,5.32,-.41],
    [Joint.Hip,4,7.05,4.93,-.31],
    [Joint.Spine,0,b.jacket?5.48:6.78,b.jacket?4:4.64,-.15],
    [Joint.Chest,-4,6.16,4.46,.14],
    [Joint.Chest,.6,7.58,5.62,.56],
    [Joint.Chest,4.2,7.45,5.06,.34],
    [Joint.Chest,6.4,7,3.84,.04],
  ].map(([joint,y,w,r,z])=>{
    const depth=r*(1+(build-1)*.61);
    const x=Math.max(0,w*build-depth);
    return {joint,left:new Vector3(-x,y,z),right:new Vector3(x,y,z),depth};
  });
}

export function createBallRules(b:Body){
  const slices=core(b),unit=b.unit,leather=radius/unit;
  const centre=vector(),a=vector(),z=vector(),line=vector(),ap=vector(),end=vector();
  const previous=vector(),velocity=vector(),step=vector(),delta=vector();
  let id="",last=NaN,smoothFlight=false,phase=P.Final,owner=-1,priorHit=false;
  let vertical=0,rebounded=false,closestReturn=Infinity;
  let torsoRun=0,handRun=0,guideRun=0,clipRun=0,lowRun=0;
  // Each phalanx has a distal skin pad extending beyond its last joint.
  function gap(from:Vector3,to:Vector3,r:number){
    line.subVectors(to,from);ap.subVectors(centre,from);
    const t=clamp(ap.dot(line)/Math.max(line.lengthSq(),1e-9));
    return ap.addScaledVector(line,-t).length()-leather-r;
  }
  return function check(s:MatchState,p:PlayerState,frame:Frame):Finding[]{
    const issues:Finding[]=[];
    const {pose,origin,ball}=frame;
    const dt=p.id===id?s.live-last:NaN;
    id=p.id;
    if(dt===0)return issues;
    const sequence=dt>=.008 && dt<.044;
    const dy=sequence?ball.y-previous.y:0;
    if(!sequence){
      torsoRun=handRun=guideRun=clipRun=lowRun=0;
      smoothFlight=false;owner=-1;phase=P.Final;vertical=0;rebounded=false;closestReturn=Infinity;
    }
    function flag(rule:string,joint:string,value:number,limit:number,summary:string,critical:boolean,span=1){
      issues.push({rule,joint,value,limit,unit:'m',summary,severity:critical?'error':'review',span});
    }
    // One reporter for the trajectory. All six copies advance history to
    // keep the same baseline through changes of possession.
    const reporter=p.index===(s.owner>=0&&s.owner<(s.playerCount||s.players.length)?s.owner:0);
    const active=s.phase!==P.Final && !s.paused;
    const hit=!!(s.blocked||s.rimHit||s.stop||s.freeze>0);
    const flight=s.phase===P.Pass || s.phase===P.Shot || s.phase===P.Loose;
    const released=!!(p.actionFlags&F.ReleasePassed);
    const penetration=radius-ball.y;
    lowRun=active&&penetration>floorSlack?lowRun+1:0;
    if(lowRun&&reporter)flag('ball-floor','Ball',penetration,floorSlack,'Leather sinks below the floor',
      penetration>.053||lowRun>=3,lowRun);
    const received=s.owner===p.index&&owner!==p.index&&sequence&&
      (phase===P.Pass||phase===P.Inbound||phase===P.Loose);
    // The engine changes authority at receipt. Accommodate a short snap
    // from the pass proxy to the visibly extended hand at that instant.
    const seating=received&&frame.contact&&p.actionId===A.CatchBall;
    if(sequence && active){
      step.subVectors(ball,previous).multiplyScalar(tick/dt);
      const distance=step.length();
      const reset=phase!==s.phase&&s.phase===P.Inbound;
      if(reporter && !reset && !s.freeze){
        const limit=seating?.864:maxStep;
        if(distance>limit){
          flag('ball-pop','Ball',distance,limit,'Ball jumps between consecutive poses',
            distance>.88&&!priorHit&&!hit);
        }else if(smoothFlight && phase===s.phase && flight && !hit && !priorHit &&
                 Math.min(previous.y,ball.y)>.29 && !s.oop && !s.ultimate){
          const change=delta.subVectors(step,velocity).length();
          if(change>maxChange)flag('ball-kink','Ball',change,maxChange,'Abrupt change of speed or direction in open flight',false);
        }
      }
      velocity.copy(step);
    }
    smoothFlight=sequence&&active&&flight&&previous.y>.29&&ball.y>.29;
    phase=s.phase;owner=s.owner;last=s.live;priorHit=hit;previous.copy(ball);
    // Translate the corrected world sphere into the same units as the rig.
    centre.copy(ball).multiplyScalar(1/unit).sub(origin);
    const own=s.owner===p.index;
    const catching=p.actionId===A.CatchBall || received;
    const transferring=own&&p.actionId===A.CatchBall&&p.actionPhase>.69&&
      s.ballZ-p.z<.45*b.height&&dy<-.008;
    const retreat=p.actionId===A.TT_Retreat&&p.actionPhase>.65&&s.ballZ-p.z<.45*b.height;
    // The pivot transfers the ball through one bounce from 6/30 to
    // 15/30 of its clock. Both outside grips and any high carry still count.
    const spinBounce=own && s.phase===P.Carry && !s.ultimate && !s.oop &&
      (p.actionId===A.Spin_CW||p.actionId===A.Spin_CCW) &&
      p.actionPhase>=.2 && p.actionPhase<.5 && ball.y-origin.y*unit<.48*b.height;
    const dribble=spinBounce||transferring||retreat||p.actionId===A.Dribble||
      p.actionId===A.Crossover_L||p.actionId===A.Crossover_R;
    // During an alley-oop the simulator assigns ownership before the ball
    // arrives. An authored catch time takes precedence over the owner slot.
    const lob=s.phase===P.Dunk && (s.playElapsed??0)<(s.dunkCatch??0);
    const secured=own && !lob && !released &&
      (s.phase===P.Carry||s.phase===P.Tell||s.phase===P.Dunk);
    const lowCarry=ball.y-origin.y*unit<.45*b.height && (
      p.actionId===A.Hesitation||p.actionId===A.BallProtect||
      p.actionId===A.UltimateExec||p.actionId===A.SignatureMove);
    const incoming=catching && !own && (s.phase===P.Pass||s.phase===P.Inbound);
    // A receiver can be following a pass for several beats before contact.
    const ready=frame.contact && incoming && p.actionPhase>=.40 && centre.distanceToSquared(pose[Joint.Chest].at)<25*25;
    const checkGrip=active && !s.stop && !s.freeze && !dribble && !lowCarry &&
      !lob && (secured||ready||received);
    if(!active || !own || !dribble || hit){
      rebounded=false;closestReturn=Infinity;
    }else if(ball.y<radius+.065){rebounded=true;closestReturn=Infinity;}
    const top=rebounded && vertical>.001 && dy<=.001;
    if(Math.abs(dy)>.001 || top)vertical=dy;
    if(!active || (!checkGrip&&centre.distanceToSquared(pose[Joint.Chest].at)>63*63)){
      torsoRun=handRun=guideRun=clipRun=0;
      return issues;
    }
    let depth=0,region=Joint.Chest;
    for(const band of slices){
      const root=pose[band.joint];
      a.copy(band.left).applyQuaternion(root.rotation).add(root.at);
      z.copy(band.right).applyQuaternion(root.rotation).add(root.at);
      const d=-gap(a,z,band.depth)*unit;
      if(d>depth){depth=d;region=band.joint;}
    }
    const bodyLimit=torsoRun ? .019 : torsoSlack;
    torsoRun=depth>bodyLimit?torsoRun+1:0;
    if(torsoRun)flag('ball-torso',Joint[region],depth,bodyLimit,'Ball enters the torso',
      (depth>.05&&torsoRun>=2)||depth>.095,torsoRun);
    let near=Infinity,other=-Infinity,clip=0,part='',sideName='',farName='';
    for(const hand of hands){
      const palm=pose[hand.joint],knuckle=pose[hand.joint+1];
      const bottom=gap(palm.at,knuckle.at,1.06);
      let closest=bottom;
      if(-bottom>clip){clip=-bottom;part=hand.name+' palm';}
      if(bottom<8)for(const {slot,pads,tip,name} of hand.fingers){
        for(let k=0;k<pads.length;k++){
          const joint=pose[slot+k];
          const to=k+1===pads.length?
            end.copy(tip).applyQuaternion(joint.rotation).add(joint.at):pose[slot+k+1].at;
          const d=gap(joint.at,to,Math.min(.53,pads[k]));
          closest=Math.min(closest,d);
          if(-d>clip){clip=-d;part=hand.name+' '+name;}
        }
      }
      if(closest<near){near=closest;sideName=hand.name;}
      if(closest>other){other=closest;farName=hand.name;}
    }
    clip*=unit;near*=unit;other*=unit;
    // Check a dribble only at its first high return from the floor. A
    // deliberate bounce has a large mid-flight gap to both hands.
    if(rebounded && ball.y>.36*b.height){
      closestReturn=Math.min(closestReturn,near);
      if(top){
        if(closestReturn>supportSlack)flag('dribble-gap',sideName+' hand',closestReturn,supportSlack,
          'Bounce peaks without meeting either hand',false);
        rebounded=false;
      }
    }
    clipRun=clip>padSlack?clipRun+1:0;
    if(clipRun)flag('ball-hand',part,clip,padSlack,'Hand enters the sphere',
      (clip>.054&&clipRun>=2)||clip>.075,clipRun);
    handRun=checkGrip&&near>supportSlack?handRun+1:0;
    if(handRun)flag(catching?'missed-catch':'ball-gap',sideName+' hand',near,supportSlack,
      catching?'Neither hand meets the catch':'No hand supports the secured ball',
      secured&&handRun>=3&&near>.095,handRun);
    const gathering=p.actionId===A.ShotGather && !p.lay && p.actionPhase<.52;
    // The last portion of CatchBall can already be a low one-hand
    // transfer. Continue to test the primary hand, torso and floor.
    const transfer=own&&p.actionId===A.CatchBall&&p.actionPhase>.69&&s.ballZ-p.z<.49*b.height;
    const both=checkGrip && !transfer && !handRun && !released && (catching||gathering||
      (!!(p.actionFlags&F.TwoHanded)&&p.actionPhase<.6));
    guideRun=both&&other>guideSlack?guideRun+1:0;
    if(guideRun>=2 || (guideRun && gathering && other>.22))flag('guide-gap',farName+' hand',other,guideSlack,
      'Second hand is clear of a two-handed intake',false,guideRun);
    return issues;
  };
}
