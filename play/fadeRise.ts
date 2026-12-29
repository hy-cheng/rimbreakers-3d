import {clamp,smooth} from '../toon/mesh';
import {EWebAction as A,WebActionFlags as F,type PlayerState} from '../../sim/types';
import {ScoreStyle,scoringStyle} from './actions/scoringStyle';

export function movingFade(p:PlayerState){
  if(p.actionId!==A.Fadeaway||p.actionFlags&(F.Signature|F.Ultimate))return false;
  const style=scoringStyle(p);
  return style===ScoreStyle.OneLegFade||style===ScoreStyle.PostTurn;
}

// The fitted rig already contains the live lift. Translate its origin,
// including the held socket, by the difference in metres only.
export function createFadeRise(){
  let active=false,launched=false,post=false,peak=0,serial=-1;
  return (p:PlayerState,z:number,reset:boolean,excluded:boolean,swatted=false)=>{
    if(reset)active=false;
    const tagged=movingFade(p);
    // An airborne shooter can be classified as walking immediately on
    // turnover. Carry only the observed release's height correction through
    // locomotion. No possession, block cue or projected airtime is needed.
    const moving=p.actionId>=A.Walk&&p.actionId<=A.Sprint;
    const landing=active&&(p.actionId===A.Idle||p.actionId===A.Down||
      (launched||post&&swatted)&&moving&&p.z>0&&Number.isFinite(p.z));
    if(!(z>0)||excluded||(!tagged&&!landing)){
      active=false;
      return;
    }
    const released=landing||!!(p.actionFlags&F.ReleasePassed);
    if(!active||(tagged&&serial!==p.actionSerial)){
      // On a cold descent no crest was observed. Use the nominal Core
      // peak for the ratio only. The sampled height still drives landing.
      peak=released?1.28:0;
      serial=p.actionSerial;
    }
    if(tagged)post=released&&p.z>0&&scoringStyle(p)===ScoreStyle.PostTurn;
    if(tagged)launched=released&&p.z>0&&Number.isFinite(p.z)&&scoringStyle(p)===ScoreStyle.OneLegFade;
    active=true;
    peak=Math.max(peak,z);
    // Core eases quadratically away from zero. Recover toe-off speed
    // with a square-root toe segment tangent to the main ascent.
    // Keep the measured crest and use its ratio on the way down.
    const u=Math.min(1,Math.sqrt(peak/.26));
    const height=.5*peak+.16*u*(2-u);
    return z*(height/peak-1);
  };
}

// Leave a little reach in reserve as the ball climbs into the pocket.
// The shoulder and elbow spend it increasingly quickly over the high set.
// Phase is the held gather fraction, with or without a recorded cue.
export function fadeLoad(gather:number,planned:boolean,lift:number){
  const delivery=clamp((gather-(planned?.85:.92))/.16);
  return smooth((gather-.78)/.16)*(1-delivery**3)*smooth(lift/.6);
}
