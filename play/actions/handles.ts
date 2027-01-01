import { ScoreStyle, scoringStyle } from './scoringStyle';
import type { Phrases } from './score';

// The live grip can switch once, twice, or before this serial begins.
// Leave yaw to handleTurn to avoid extra ball rotation in boundedTurn.
// Ease the guard and level the shoulders at the three possible exchanges.
export default {
  // R to L. Fold on the feint, open to receive, then draw the released
  // hand over the thigh as the new pocket rises (Dani 853).
  22: { lead: 'hand', keys: [
    [0,       0, 0,    0, undefined, [  0, [ .48,-.86, .06], [ .09,-.12, .99]]],
    [.106,   .8, 0,   -1, undefined, [.46, [ .49,-.84,-.18], [ .13,-.40, .91]]],
    [.176,  2.3, 0,   -2, undefined, [.57, [ .53,-.75, .38], [ .12,-.48, .87]]],
    [.241,  2.1, 0,    0, undefined, [.12, [ .64,-.58, .51], [-.13,-.20, .97]]],
    [.323,  2.8, 0,   -1, undefined, [.76, [ .54,-.83,-.06], [ .13,-.79, .60]]],
    [.407,  5.6, 0,   .8, undefined, [.78, [ .84,-.48,-.24], [ .04,-.52, .85]]],
    [.468,  6.2, 0,   .6, undefined, [.44, [ .79,-.55,-.27], [-.22,-.14, .96]]],
    [.500,    6, 0,    0, undefined, [.20, [ .66,-.66, .34], [-.24,-.03, .97]]],
    [.565,  5.4, 0,    3, undefined, [.69, [ .61,-.78, .14], [-.38,-.07, .92]]],
    [.647,  4.7, 0,  1.7, undefined, [.83, [ .43,-.81, .40], [-.21,-.39, .89]]],
    [.714,  6.2, 0,   .5, undefined, [.52, [ .44,-.76, .48], [ .03,-.45, .89]]],
    [.753,  7.5, 0,    0, undefined, [.10, [ .61,-.57, .55], [-.19,-.17, .97]]],
    [.775,  7.6, 0,    0, undefined, [.27, [ .36,-.89, .26], [-.09,-.21, .97]]],
    [.848,  6.5, 0,  3.5, undefined, [.76, [ .61,-.77,-.19], [-.39, .06, .92]]],
    [.927,  4.3, 0,    4, undefined, [.71, [ .69,-.72,-.07], [ .27,-.62, .74]]],
    [1,       0, 0,    0, undefined, [  0, [ .64,-.76, .12], [ .28,-.21, .94]]],
  ] },

  // L to R. The empty arm travels farther out on the second rebound.
  // Crossover F46â€“54 and B08 F22â€“28 show the delayed return.
  23: { lead: 'hand', keys: [
    [0,       0, 0,    0, undefined, [  0, [ .47,-.87,-.13], [ .21,-.19, .96]]],
    [.086,   .4, 0,   -1, undefined, [.39, [ .44,-.87,-.23], [ .22,-.56, .80]]],
    [.158,  2.4, 0,   -2, undefined, [.59, [ .49,-.80, .33], [ .13,-.55, .83]]],
    [.241,  2.6, 0,    0, undefined, [.11, [ .62,-.62, .48], [-.15,-.22, .96]]],
    [.305,  2.8, 0, -1.4, undefined, [.80, [ .52,-.85,-.09], [ .05,-.81, .59]]],
    [.389,  5.1, 0,   -1, undefined, [.83, [ .77,-.61,-.19], [ .18,-.65, .73]]],
    [.455,  6.3, 0,    1, undefined, [.51, [ .87,-.40,-.28], [-.14,-.23, .96]]],
    [.500,  6.1, 0,    0, undefined, [.20, [ .65,-.69, .32], [-.20,-.06, .98]]],
    [.586,  5.5, 0,  3.4, undefined, [.74, [ .60,-.77, .20], [-.34,-.17, .92]]],
    [.662,    5, 0,  1.5, undefined, [.78, [ .40,-.85, .35], [-.19,-.44, .88]]],
    [.723,  6.4, 0,   .3, undefined, [.48, [ .35,-.85, .42], [ .03,-.52, .85]]],
    [.753,  7.1, 0,    0, undefined, [.10, [ .59,-.59, .55], [-.18,-.16, .97]]],
    [.775,  7.3, 0,    0, undefined, [.24, [ .32,-.91, .26], [ .10,-.29, .95]]],
    [.826,  6.7, 0,    2, undefined, [.76, [ .48,-.85, .21], [ .20,-.56, .80]]],
    [.883,  4.6, 0,  4.7, undefined, [.85, [ .66,-.74,-.11], [ .43,-.69, .58]]],
    [.934,    2, 0,  2.1, undefined, [.62, [ .69,-.67,-.25], [ .31,-.71, .63]]],
    [1,       0, 0,    0, undefined, [  0, [ .65,-.75,-.10], [ .16, .05, .99]]],
  ] },

  // Hesi F4â€“37. Extend before the fake and curl as the off foot loads.
  // Use C06 F6â€“12 for the empty arm trailing the same-hand rebound.
  28: { lead: 'hand', keys: [
    [0,       0, 0,    0, undefined, [  0, [ .55,-.83, .09], [ .12,-.49, .86]]],
    [.119,  1.4, 0,   .4, undefined, [.62, [ .62,-.77, .14], [ .28,-.68, .68]]],
    [.268, -1.2, 0,  2.4, undefined, [.90, [ .78,-.61, .13], [ .50,-.56, .66]]],
    [.374, -1.6, 0,  3.6, undefined, [.84, [ .84,-.52,-.14], [ .49,-.52, .70]]],
    [.472,   .6, 0,  5.3, undefined, [.80, [ .79,-.56,-.25], [ .23,-.57, .79]]],
    [.551,  2.9, 0,  5.9, undefined, [.85, [ .55,-.80,-.22], [-.23,-.29, .93]]],
    [.643,  3.6, 0,  3.2, undefined, [.78, [ .51,-.86,-.03], [-.36, .11, .93]]],
    [.728,  5.5, 0, -1.7, undefined, [.77, [ .44,-.85, .29], [-.28,-.22, .94]]],
    [.806,  7.6, 0,   -4, undefined, [.83, [ .38,-.85, .37], [ .02,-.46, .88]]],
    [.851,  7.8, 0, -3.5, undefined, [.86, [ .48,-.87, .12], [ .23,-.84, .48]]],
    [.901,  5.6, 0,   -1, undefined, [.87, [ .56,-.79,-.24], [ .28,-.90, .33]]],
    [.941,  2.8, 0,   .3, undefined, [.60, [ .52,-.78,-.34], [ .26,-.79, .55]]],
    [.972,  1.4, 0,   .2, undefined, [.24, [ .50,-.84,-.21], [ .19,-.28, .94]]],
    [1,       0, 0,    0, undefined, [  0, [ .58,-.81,-.07], [-.07, .18, .98]]],
  ] },
} satisfies Phrases;

// #28 only. HES F4â€“37 at the HandleRhythm clock, registered to the
// supported load in CMU 06_13 F2094â€“2178. Pelvis in rig units, pitch in
// degrees. Only these two channels survive retargeting. The player's own
// hand, shoulder roll, yaw, step, grip and bounce stay with the live solve.
// CMU Graphics Lab Motion Capture Database, NSF EIA-0196217.
const hesitationLoad = [
  [46.81, 16.81], [46.89, 16.48], [47.00, 16.13], [47.14, 15.88],
  [47.26, 15.73], [47.36, 15.56], [47.41, 15.33], [47.41, 15.04],
  [47.37, 14.67], [47.27, 14.16], [47.06, 13.56], [46.74, 13.11],
  [46.34, 13.08], [45.88, 13.51], [45.38, 14.26], [44.90, 15.09],
  [44.46, 15.78], [44.13, 16.21], [43.93, 16.48], [43.85, 16.86],
  [43.86, 17.68], [43.93, 19.21], [44.05, 21.54], [44.20, 24.41],
  [44.35, 27.25], [44.51, 29.42], [44.68, 30.60], [44.89, 30.93],
  [45.12, 30.83], [45.34, 30.64], [45.50, 30.48], [45.57, 30.29],
  [45.56, 29.99], [45.53, 29.67],
] as const;

type HesitationActor={x:number,y:number,team:number};
type HesitationCourt={ballX:number,ballY:number,players:readonly HesitationActor[]};
export function createHesitation(){
  let serial=-1,side=0,prior=-1,high=0,last=-Infinity,weight=0,entry=false;
  const result={hip:0,pitch:0,weight:0,release:0,mps:0};
  const fade=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);
  return (clock:number,actionSerial:number,phase:number,hand:number,ball:number,vertical:number,
          support:boolean,travel:number,turn:number,init:boolean,p:HesitationActor,s:HesitationCourt)=>{
    const f=40*phase,dt=clock-last;
    if(init||serial!==actionSerial||side!==hand||f<prior||dt>.034){
      high=weight=0;
      entry=f<=12;
    }
    last=clock;serial=actionSerial;side=hand;prior=f;
    // Record the high pocket once during the check. A low falling entry,
    // an unsupported reach or the next rising bounce cannot start a brake.
    // The bridge can report zero velocity while a player already travels.
    if(entry&&f>=4&&f<=19&&support){
      const check=(1-fade((travel-.32)/.55))*(1-fade((Math.abs(turn)-.17)/.31));
      const above=fade((ball-.78)/.19)*fade((vertical+1.24)/1.04);
      high=Math.max(high,check*above);
    }
    if(!high||f<=4||f>=40)return;
    const sample=Math.min(37,f)-4;
    const i=Math.min(32,Math.floor(sample)),a=hesitationLoad[i],b=hesitationLoad[i+1];
    const u=sample-i;
    result.hip=a[0]+u*(b[0]-a[0]);
    result.pitch=(a[1]+u*(b[1]-a[1]))*Math.PI/180;
    // Release directly into the actual pose. No post-action timer, replay
    // of the check or extended hold through a change of hand or serial.
    weight=Math.min(high*fade((f-4)/8)*(1-fade((f-34)/6)),weight+15*Math.max(0,dt));
    result.weight=weight;
    // Detached fingers follow the same press as a walking dribble. Let
    // the physical grip own the entry and fade out around traffic.
    // The hand has already started back up in HES F35â€“37. Give a longer
    // arm its return before the current pocket opens on the next bounce.
    let release=high*fade((f-20)/8)*(1-fade((f-36)/4));
    if(release>0)for(const other of s.players){
      if(other===p)continue;
      const room=Math.hypot(other.x-p.x,other.y-p.y);
      const pocket=Math.hypot(other.x-s.ballX,other.y-s.ballY);
      const team=other.team===p.team;
      release=Math.min(release,fade((room-(team?.50:1.04))/.3),fade((pocket-(team?.71:.83))/.25));
    }
    result.release=release;
    result.mps=travel;
    return result;
  };
}

import type { Quaternion, Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, armJoint, legJoint, ankleY, hipY, kneeY, armLength, foreLength, shoulderY,
  v, mix, clamp, smooth, digitIndex } from '../../../../src/render/toon/mesh';
import { rest, chain, along, reach, torso, grip, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type CrossTrack = readonly (readonly number[])[];
// Recovered solves, retimed by bounce and fold. Each row is phase,
// pelvis drop and shift in rig units, pitch, bank and twist in degrees,
// then right and left wrist spread and drop in centimetres.
// The original grip, live ball and existing soles stay authoritative.
const doubleCross:CrossTrack=[
  [0, 0.0, -1.7, 15.4, -0.6, 0.5, 26.1, 29.1, 5.5, 34.3],
  [0.06, 0.0, -2.3, 16.8, 0.5, 2.6, 27.3, 28.7, 6.7, 36.7],
  [0.124, 1.2, -1.3, 22.9, 4.9, 7.6, 20.0, 39.0, 14.3, 40.1],
  [0.177, 3.1, -0.2, 26.6, 6.6, 9.8, 8.4, 46.8, 17.1, 42.9],
  [0.213, 5.1, 0.7, 27.7, 4.3, 8.6, 7.9, 44.8, 18.6, 45.4],
  [0.241, 5.3, 1.0, 27.7, 3.5, 6.8, 7.7, 43.9, 19.5, 46.4],
  [0.272, 5.2, 0.9, 27.5, 3.1, 5.2, 7.5, 42.9, 21.0, 46.1],
  [0.321, 4.7, -0.1, 27.0, 2.5, 3.6, 7.0, 41.0, 28.7, 40.6],
  [0.389, 4.0, -0.2, 26.7, 3.9, 3.0, 6.8, 40.0, 31.9, 36.2],
  [0.462, 3.1, 0.1, 26.2, 6.2, 2.4, 6.5, 39.1, 33.1, 31.5],
  [0.537, 7.2, 2.4, 39.3, 7.7, -7.8, 10.8, 42.6, 32.4, 32.4],
  [0.617, 7.2, 1.4, 37.1, -1.2, -25.3, 14.8, 46.4, 25.9, 37.7],
  [0.685, 7.2, -0.7, 40.2, 0.9, -29.0, 17.7, 46.2, 19.1, 42.2],
  [0.732, 7.2, 0.2, 44.5, 1.0, -18.4, 17.9, 45.3, 14.7, 42.0],
  [0.759, 7.2, 0.5, 46.0, 4.4, -6.2, 16.6, 44.1, 15.6, 41.4],
  [0.799, 7.2, -0.7, 48.5, 5.4, 0.8, 15.3, 42.9, 19.3, 41.6],
  [0.842, 6.9, -2.8, 49.0, 3.8, 7.9, 16.2, 41.1, 24.1, 40.0],
  [0.888, 6.9, -3.6, 49.0, 0.2, 15.8, 25.7, 37.8, 24.8, 37.6],
  [0.94, 3.7, -3.6, 39.3, -1.0, 18.4, 32.9, 27.1, 21.5, 40.7],
  [1, 2.4, -1.8, 33.1, -4.9, 17.0, 25.0, 23.1, 17.3, 40.6],
];
// tt-7578410158842334472, rear F8-55. Two ball lows F16/F43
// map to the live Quick F8/F34. Positive shift sells the entry hand.
// Keep the reach across the heel strike, fold, then drive off that foot.
const quickCross:CrossTrack=[
  [0,     0,  0, 14,  0,  0, 12,32,  8,32],
  [.176,  0,  0, 12,  0,  0, 14,30, 14,32],
  [.26,   0, -1, 13,  0,  3, 13,29, 18,28],
  [.348,  1, -1, 21,  3,  7, 11,24, 21,19],
  [.434,  5,  1, 29,  8, 12, 10,19, 26,12],
  [.52,  10,  3, 35, 11, 15,  9,15, 34, 7],
  [.57,  12,  5, 37, 13, 14,  8,12, 38, 4],
  [.63,  14,  6, 39, 15, 10,  7,10, 41, 1],
  [.67,  14,  6, 40, 14,  6,  9,13, 43, 8],
  [.71,  13,  5, 43, 10,  2, 10,23, 34,22],
  [.753, 11,  2, 46,  4, -3, 12,36, 18,36],
  [.807,  8, -1, 43,  0, -8, 18,38, 10,42],
  [.865,  6, -4, 39, -6,-15, 23,28, 18,38],
  [.91,   4, -4, 35, -8,-18, 26,20, 28,28],
  [1,     0,  0, 26,  0,  0, 25,20, 28,24],
];

// Move the pocket before the arm solve so fingers and ball travel together.
// Preserve the two original impacts and the free transfer across the front.
// The upright cross ends at the top of the current beat. A running
// player is already reaching into the next stride before that key.
// Roll the ball forward and down with the reaching arm, then let the
// original downhill stroke take over before the next floor contact.
export function createCarryPush(b:Body){
  let last=-Infinity,power=0,release=0,reach=0;
  return (s:MatchState,p:PlayerState,local:Vector3,dt:number,init:boolean)=>{
    const t=p.actionPhase,a=p.actionId;
    const cross=a===A.Crossover_L||a===A.Crossover_R;
    const carry=cross&&(p.pose==='OB_Carry11_L'||p.pose==='OB_Carry11_R')&&t>.71;
    if(init||dt<=0||dt>.055||Math.abs(s.live-last-dt)>.001||s.paused||s.freeze){
      power=release=reach=0;
    }
    last=s.live;
    if(carry||power>0&&a===A.Dribble&&t>=.45&&t<.95&&!p.pose.startsWith('Carry_')){
      const speed=Math.hypot(p.vx,p.vy);
      if(carry)power=Math.max(power,smooth((speed-1.12)/2.1));
      const move=smooth((speed-.55)/1.25)*power;
      const u=carry?t-1:t-.5;
      reach=.17*move*smooth((u+.27)/.36)*(1-smooth((u-.12)/.29));
      release=.205*move*smooth((u+.182)/.356)*(1-smooth((u-.18)/.319));
    }else{
      power=0;
      // A new split can take the descending ball before the next low.
      // Keep the first push instead of lifting it back to the old pocket.
      if(!cross||!p.pose.startsWith('OB_Between_')||t>=.40)reach=release=0;
    }
    if(!reach&&!release)return;
    const lead=cross&&!carry?1-smooth(t/.4):1;
    local.x+=lead*reach*p.faceX/b.unit;
    local.z+=lead*reach*p.faceY/b.unit;
    local.y-=lead*release/b.unit;
  };
}

export function quickPocket(p:PlayerState,local:Vector3,across:Vector3,hand:Side,unit:number){
  if(crossTrack(p.pose)!==quickCross||p.actionFlags||p.stun||p.air||p.down)return;
  const t=p.actionPhase;
  const show=smooth((t-.316)/.234)*smooth((.735-t)/.077);
  if(!show)return;
  const out=hand*local.dot(across);
  if(out>0){
    local.addScaledVector(across,hand*show*Math.max(0,.965/unit-out));
    local.y-=show*.13/unit;
  }
}

// Solo 7317840399781989678 F192–219. Open on the high outside
// pocket before the second pound, then fold over the receiving knee.
const betweenCross:CrossTrack=[
  [0, 0.0, 1.3, 22.3, 1.5, 8.5, 9.5, 45.8, 35.9, 20.9],
  [0.18, -1.0, 4.5, 15, -5, 9, 20.0, 62.7, 48.9, 22.1],
  [0.311, 0, 5, 19, -4, 8, 22.6, 62.3, 45.8, 25.5],
  [0.385, 2.4, 3, 26, 1, 6, 24.3, 61.5, 35.1, 37.0],
  [0.455, 5.8, 0, 34, 8, 2, 19.8, 63.9, 24.2, 44.2],
  [0.502, 7.0, -2, 38, 12, -3, 16.9, 62.4, 17.3, 42.4],
  [0.565, 6.4, -5, 37, 15, -7, 15.0, 58.5, 13.8, 40.3],
  [0.646, 3.7, -6, 33, 11, -8, 15.0, 52.3, 14.6, 39.5],
  [0.76, 0.6, -3.6, 28.7, 7.9, -1.8, 16.1, 44.9, 15.9, 39.7],
  [0.89, 0.0, -3.6, 26.3, 6.2, -1.5, 16.9, 39.8, 16.8, 39.4],
  [1, 0.0, -3.6, 25.5, 7.3, -1.0, 14.1, 36.3, 21.0, 39.5],
];
const behindCross:CrossTrack=[
  [0, 3.5, -0.7, 34.8, -11.4, -1.3, 15.4, 16.6, 24.5, -1.6],
  [0.16, 6.4, -0.3, 38.4, -7.5, -4.3, 10.0, -6.1, 25.1, -4.8],
  [0.26, 6.7, -1.1, 42.4, -13.9, 5.0, 12.8, 18.1, 19.9, 7.8],
  [0.337, 6.8, -2.3, 41.9, -15.0, 14.8, 16.5, 41.9, 9.5, 20.3],
  [0.407, 7.2, -3.2, 49.0, -11.9, 28.7, 27.6, 49.0, 6.6, 18.2],
  [0.459, 5.7, -2.9, 49.0, -9.8, 17.1, 29.6, 32.6, 3.3, 11.3],
  [0.502, 6.3, -3.3, 48.3, -1.0, 6.5, 29.2, 40.7, -4.4, 11.5],
  [0.556, 7.1, -3.6, 44.4, -0.0, 2.8, 26.7, 38.9, -1.9, 11.4],
  [0.63, 7.2, -3.6, 40.4, 3.3, 5.0, 23.8, 35.4, 9.4, 11.8],
  [0.724, 7.2, -2.9, 36.6, 2.6, 11.8, 19.8, 34.3, 19.2, 32.3],
  [0.84, 4.1, -1.5, 32.7, 1.1, 10.9, 26.9, 40.1, 17.1, 54.3],
  [1, 3.2, -1.2, 33.1, -1.5, 3.0, 25.3, 41.4, 25.3, 52.1],
];
const carryCross:CrossTrack=[
  [0, 2.8, -1.4, 28.7, 8.8, 24.0, -5.6, 20.1, 20.1, 38.1],
  [0.12, 3.5, -1.3, 29.3, 7.1, 29.0, -11.6, 27.2, 21.7, 35.5],
  [0.214, 5.5, -0.9, 33.2, 5.4, 29.0, -11.5, 15.4, 22.0, 37.0],
  [0.29, 3.9, -0.9, 28.6, 9.0, -18.5, -12.9, 29.3, 19.4, 42.8],
  [0.35, 7.2, -1.6, 38.3, 10.5, -29.0, -19.4, 3.6, 5.6, 39.6],
  [0.402, 7.2, 0.6, 43.6, 11.0, -29.0, -18.6, -29.2, -8.7, 30.4],
  [0.45, 7.2, -0.5, 46.2, 11.5, -29.0, -12.2, -14.4, -13.9, 30.4],
  [0.5, 7.2, -0.4, 48.7, 8.0, -23.8, 11.7, 0.3, -18.7, 40.4],
  [0.56, 6.3, -0.8, 45.2, 8.5, -4.8, 21.9, 15.2, -20.7, 43.7],
  [0.64, 5.7, -0.7, 40.2, 5.0, 11.7, 25.3, 27.5, -9.6, 38.5],
  [0.72, 5.5, -1.8, 36.4, 2.5, 24.5, 18.3, 31.0, 2.3, 33.9],
  [0.8, 5.0, -3.6, 31.9, 2.9, 25.5, 9.5, 35.2, 13.3, 32.6],
  [0.89, 3.7, -3.6, 29.1, 5.6, 25.2, 4.3, 32.2, 22.0, 25.7],
  [1, 2.7, -3.6, 26.0, 8.5, 21.7, 2.3, 32.4, 24.9, 28.2],
];

function betweenRetreat(s:MatchState,p:PlayerState){
  return scoringStyle(p)===ScoreStyle.BetweenRetreat&&!p.actionFlags&&
    (p.actionId===A.Crossover_L||p.actionId===A.Crossover_R)&&
    s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate;
}
// The stick move has two distinct exchanges. Quick starts with a same-hand
// repeat. The clip suffix alone cannot name the current hand, especially at
// the opposite basket. Record the signed physical pocket at the first sample.
function crossTrack(clip:string){
  if(clip==='OB_DoubleCross_R'||clip==='OB_DoubleCross_L')return doubleCross;
  if(clip==='OB_Quick_R'||clip==='OB_Quick_L'||clip==='OB_Quick_R_Repeat'||clip==='OB_Quick_L_Repeat')return quickCross;
  if(clip==='OB_Between_R'||clip==='OB_Between_L')return betweenCross;
  if(clip==='OB_Behind_R'||clip==='OB_Behind_L')return behindCross;
  if(/^OB_Carry(?:08|09|11)_[LR]$/.test(clip))return carryCross;
}

// The live bounce can start during the low face-up swing. Follow
// its descent as the outside hand pushes off. A held catch keeps
// its two-handed grip until the player makes a choice.
export function createCatchRelease(b:Body,
    carryPalm:(pose:Pose,side:Side,to:Vector3,delta:Quaternion)=>void){
  const unit=b.unit,forward=v(),across=v(),reachTo=v(),pole=v(),relative=v();
  const wrist=v();
  let previous=0,following=false,throwing:Side=1,followTime=0;
  return (s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,dt:number,
          live:boolean,swing:boolean,radius:number)=>{
    const catching=p.actionId===A.CatchBall&&swing&&p.catchIntent===3;
    const z=Math.max(radius,s.ballZ);
    if(following&&live&&dt>0&&dt<=.05&&p.actionId===A.ShotGather&&p.shotCue===1&&previous<.58&&z>previous){
      // A pull-up can start on the rise. Keep the first gathering
      // key from sending a just-rebounding ball down a second time.
      ball.y=Math.max(ball.y,Math.min(z,previous+dt*6.65)/unit);
    }
    if(!live||dt<=0||dt>.05||!catching&&p.actionId!==A.Dribble){
      previous=followTime=0;following=false;
      return;
    }
    if(catching&&!following&&p.actionAge>.17&&z<.946&&previous-z>dt*1.18){
      throwing=p.actionSide>0?-1:1;
      followTime=0;following=true;
    }
    const falling=previous>z;
    previous=catching||following?z:0;
    if(!following)return;
    if(!catching&&(!falling&&z>.59||p.crossAge)){
      following=false;
      return;
    }
    const press=catching?smooth((.96-z)/.49):smooth((.59-z)/.23);
    const delta=Math.max(0,ball.y-z/unit)*press;
    const j=armJoint(throwing),root=pose[j].at;
    across.set(p.faceY,0,-p.faceX);
    if(!catching){
      ball.y-=delta;
      if(followTime>0){
        const delay=smooth(followTime/.064);
        reachTo.copy(pose[j+2].at).lerp(wrist,delay);
        pole.subVectors(pose[j+1].at,root);
        const tip=reach(pose,j,root,reachTo,pole,armLength,foreLength,across);
        carryPalm(pose,throwing,tip,yawPitch(0).setFromAxisAngle(across,.39*delay));
        followTime=Math.max(0,followTime-dt);
      }
      return;
    }
    if(!delta)return;
    forward.set(p.faceX,0,p.faceY);
    relative.subVectors(ball,origin).sub(pose[Joint.Hip].at);
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const side=clamp(lane-across.dot(relative)*unit,-.18,.18);
    const send=clamp(.61-forward.dot(relative)*unit,0,.104);
    ball.addScaledVector(forward,send*press/unit).addScaledVector(across,.55*side*press/unit);
    ball.y-=delta;
    reachTo.copy(pose[j+2].at).addScaledVector(forward,.84*send*press/unit);
    reachTo.y-=clamp(delta*unit-.12,0,.28)*.77/unit;
    pole.subVectors(pose[j+1].at,root);
    const tip=reach(pose,j,root,reachTo,pole,armLength,foreLength,across);
    carryPalm(pose,throwing,tip,yawPitch(0).setFromAxisAngle(across,.39*press));
    wrist.copy(tip);
    followTime=.052*press;
  };
}

// Finish the driven bounce against the fitted stride. A high leading
// knee can enter the dribble after the original socket has been solved.
// Carry the nearby hand through the same arc, preserving the bounce clock.
export function createDriveLane(b:Body,
    carryPalm:(pose:Pose,side:Side,to:Vector3,delta:Quaternion)=>void){
  const unit=b.unit,sendLine=v();
  const front=v(),left=v(),centre=v(),shift=v(),pole=v(),target=v();
  let flank:Side=1,hold=0,wide=0,reachOut=0;
  const shoulderTurn=sides.map(()=>({upper:v(),lower:v(),gap:0}));
  function finishSwing(pose:Pose,ball:Vector3,origin:Vector3,dt:number,returning:boolean){
    for(const [i,side] of sides.entries()){
      const previous=shoulderTurn[i],a=armJoint(side);
      const root=pose[a].at,elbow=pose[a+1].at,wrist=pose[a+2].at;
      const upper=elbow.clone().sub(root),lower=wrist.clone().sub(elbow);
      const gap=centre.copy(wrist).add(origin).distanceTo(ball)*unit;
      // The other arm finishes the catch as the dribble begins.
      // Keep its angular travel continuous without delaying the ball.
      if(returning&&gap>.375&&previous.gap>.39){
        const swing=(from:Vector3,to:Vector3)=>{
          const q=yawPitch(0).setFromUnitVectors(from.clone().normalize(),to.clone().normalize());
          return from.clone().applyQuaternion(yawPitch(0).rotateTowards(q,dt*11)).setLength(to.length());
        };
        const first=swing(previous.upper,upper),second=swing(previous.lower,lower);
        if(first.distanceToSquared(upper)+second.distanceToSquared(lower)>1e-6){
          const end=first.clone().add(root),tip=second.clone().add(end);
          const turn=yawPitch(0).setFromUnitVectors(lower.normalize(),second.clone().normalize());
          chain(pose,a,root,end,tip,v(1,0,0).applyQuaternion(pose[a].rotation));
          carryPalm(pose,side,tip,turn);
          upper.copy(first);lower.copy(second);
        }
      }
      previous.gap=gap;previous.upper.copy(upper);previous.lower.copy(lower);
    }
  }
  let pocketRoom=0,catchReturn=0,ripTime=0,arc=0,through=0,pickupWidth=0,coverHeight=0;
  return (p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,hand:Side,dt:number,
      active:boolean,spin:boolean,liveHeight=Infinity)=>{
    const a=p.actionId,t=p.actionPhase;
    if(!active){
      hold=wide=reachOut=pocketRoom=catchReturn=ripTime=arc=through=pickupWidth=coverHeight=0;
      return;
    }
    const jab=a===A.TT_Jab_L||a===A.TT_Jab_R,rip=a===A.TT_Go_L||a===A.TT_Go_R;
    const pickup=a===A.Floater&&p.actionAge<.093;
    const scoop=a===A.ScoopLayup&&p.actionAge<.13;
    const taking=a===A.CatchBall&&!p.catchIntent&&t>.61&&liveHeight<1.24;
    catchReturn=dt<=0||dt>.05?0:taking?.185:a===A.Dribble&&!p.crossAge?Math.max(0,catchReturn-dt):0;
    if(catchReturn){
      finishSwing(pose,ball,origin,dt,!taking);
      // The first throw can already be descending during the catch.
      // Send it around the raised knee, then finish on the game clock.
      if(liveHeight<1.14&&ball.y*unit>liveHeight+.001){
        front.set(p.faceX,0,p.faceY);left.set(front.z,0,-front.x);
        centre.subVectors(ball,origin);
        pole.subVectors(centre,pose[Joint.Hip].at);
        const press=smooth((1.14-liveHeight)/.93);
        const knee=Math.max(front.dot(pose[Joint.LShin].at),front.dot(pose[Joint.RShin].at))-front.dot(pose[Joint.Hip].at);
        const line=front.dot(pole)*unit;
        const enter=smooth((line+.41)/.46)*smooth((ball.y*unit-liveHeight)/.19);
        const lead=clamp(Math.max(.51,knee*unit+.275)-line,0,.64)*smooth((1.047-liveHeight)/.41)*enter;
        const drop=Math.max(0,ball.y*unit-liveHeight)*press;
        shift.copy(front).multiplyScalar(lead/unit);
        shift.y=-drop/unit;
        for(const side of sides){
          const arm=armJoint(side),wrist=pose[arm+2].at,root=pose[arm].at;
          const send=1-smooth((centre.distanceTo(wrist)*unit-.203)/.279);
          if(!send||shift.lengthSq()<1e-7)continue;
          target.copy(wrist).addScaledVector(shift,.76*send);
          pole.subVectors(pose[arm+1].at,root);
          const tip=reach(pose,arm,root,target,pole,armLength,foreLength,left);
          carryPalm(pose,side,tip,yawPitch(0));
        }
        ball.add(shift);
      }
    }
    const switchHand=a===A.Crossover_L||a===A.Crossover_R;
    const track=switchHand?crossTrack(p.pose):undefined;
    const cross=switchHand&&(p.crossShotSide||track===quickCross);
    const bouncing=a===A.Dribble&&!p.crossAge||a===A.Hesitation||a===A.BallProtect||track===doubleCross;
    // The outside knee passes under the held swing or a low
    // pull-up. Lead that knee with the ball and both hands.
    const open=a===A.CatchBall&&p.catchIntent===3&&t>.54&&liveHeight>.95;
    const pocket=a===A.ShotGather&&p.shotCue===1&&p.actionAge<.095&&!p.lay;
    if(!open&&!pocket)pocketRoom=a===A.Dribble&&!p.crossAge?Math.max(0,pocketRoom-1.79*dt):0;
    if(!cross&&!bouncing&&!taking)through=0;
    if(!spin||t<=.68)reachOut=0;
    if(!pickup)pickupWidth=0;
    if(a!==A.BallProtect&&!scoop)coverHeight=0;
    if(spin&&t>.68){hold=.26;flank=hand;}
    else if(a===A.Dribble)hold=Math.max(0,hold-dt);
    else hold=wide=0;
    ripTime=rip?.177:a===A.Dribble?Math.max(0,ripTime-dt):0;
    if(!hold&&!jab&&!ripTime&&!cross&&!bouncing&&!pickup&&!scoop&&!taking&&!open&&!pocket)return;
    centre.subVectors(ball,origin);
    const hip=pose[Joint.Hip].at;
    front.set(p.faceX,0,p.faceY);
    // Keep the release heading through impact. The live player can
    // already be turning to take the rebound with the opposite hand.
    if(rip)sendLine.copy(front);
    else if(ripTime)front.lerp(sendLine,smooth((ripTime-.024)/.138)).normalize();
    left.set(front.z,0,-front.x);
    shift.setScalar(0);
    if(open||pocket){
      let advance=0;
      for(const side of sides){
        const knee=pose[legJoint(side)+1].at;
        pole.subVectors(centre,knee).multiplyScalar(unit);
        const depth=front.dot(pole),across=left.dot(pole);
        const near=smooth((.266-Math.abs(across))/.14)*smooth((.378-Math.abs(pole.y))/.212);
        const inside=smooth((.29-Math.hypot(across,depth))/.117);
        const clear=clamp(.241-depth,0,open?.11:.094)*smooth((depth+.132)/.105);
        advance=Math.max(advance,inside*near*clear);
      }
      const weight=open?smooth((t-.54)/.35)*smooth((liveHeight-.95)/.05):
        smooth((.095-p.actionAge)/.05);
      pocketRoom+=clamp(advance*weight-pocketRoom,-dt*2.84,dt*3.36);
      shift.addScaledVector(front,pocketRoom/unit);
    }else if(hold){
      // The hip can turn the dribble lane faster than the wrist.
      // Once clear of the hand the first throw out of a spin still
      // has to make its live floor beat.
      if(bouncing&&a===A.Dribble&&liveHeight<.77){
        ball.y-=Math.max(0,ball.y-liveHeight/unit)*smooth((.77-liveHeight)/.46);
        centre.y=ball.y-origin.y;
      }
      // Protect the ball outside the rising leg as the pivot unwinds.
      // Finish that throw on the same side through the return bounce.
      const knee=pose[legJoint(flank)+1].at;
      const loading=smooth((knee.y*unit-.35)/.19)*smooth((.56+(knee.y-centre.y)*unit)/.22);
      const radius=flank*left.dot(pole.subVectors(centre,hip))*unit;
      const room=flank*left.dot(pole.subVectors(knee,hip))*unit+.243;
      if(spin)wide=Math.max(wide,room*loading);
      const send=spin?smooth((t-.738)/.152):smooth(hold/.098);
      const aim=radius+Math.max(0,wide-radius)*send;
      reachOut=spin&&reachOut?Math.min(aim,reachOut+dt*2.65):aim;
      if(radius>0)shift.addScaledVector(left,flank*Math.max(0,reachOut-radius)/unit);
    }else if(pickup){
      // Gather a low return on the outside of the last running step.
      // Bring the hands together as the ball clears the rising thigh.
      const out=left.dot(pole.subVectors(centre,hip))*unit,side=out>0?1:-1;
      const knee=pose[legJoint(side)+1].at;
      const load=smooth((.35+(knee.y-centre.y)*unit)/.20)*smooth(Math.abs(out)/.18);
      const near=smooth((.37-Math.abs(front.dot(pole.subVectors(knee,centre)))*unit)/.18);
      const space=.242+side*left.dot(pole)*unit;
      const width=Math.abs(out);
      // A floater can gather on the other side of the body. Keep
      // the signed lane of the returning bounce through the turn.
      if(p.actionAge<=.035&&(!pickupWidth||side*pickupWidth>0)){
        pickupWidth=side*Math.max(Math.abs(pickupWidth),width+clamp(space,0,.225)*load*near);
      }
      const lane=pickupWidth-out;
      if(lane*pickupWidth>0){
        const curl=smooth((.093-p.actionAge)/.075);
        shift.addScaledVector(left,lane*curl/unit);
        // Bring the low return around the rising thigh, then in to
        // the chest. Let a high return clear it on its own.
        const low=smooth((.11+(hip.y-centre.y)*unit)/.22);
        const depth=front.dot(pole.subVectors(centre,hip))*unit;
        shift.addScaledVector(front,clamp(.39-depth,0,.133)*low*4*curl*(1-curl)/unit);
      }
    }else if(jab){
      // Swing across the braced leg with both hands still on the ball.
      const enter=smooth((t-.053)/.31)*smooth((.94-t)/.29);
      pole.subVectors(centre,hip);
      const inset=left.dot(pole);
      shift.addScaledVector(left,-.82*inset*enter);
      shift.addScaledVector(front,Math.max(0,22.5-front.dot(pole))*enter);
    }else if(ripTime){
      // On the rip, send one low throw ahead of the coming step and
      // stay in that lane through the bottom of the first bounce.
      const send=rip?smooth((t-.08)/.45):smooth(ripTime/.152);
      pole.subVectors(centre,hip);
      shift.addScaledVector(front,Math.max(0,28.3+.077/unit-front.dot(pole))*send);
      const out=left.dot(pole);
      const pocket=clamp(24.2-Math.abs(out),0,.276/unit)*smooth((Math.abs(out)*unit-.055)/.16);
      const outside=rip?smooth((t-.42)/.50):smooth(ripTime/.112);
      // A change of hand can start on the floor beat. Finish the
      // throw before following the new pocket on the way up.
      const aim=out+Math.sign(out)*outside*pocket;
      if(rip&&t<.35)arc=out;
      else arc+=clamp((aim-arc)*(1-Math.exp(-dt*42)),-dt*4.45/unit,dt*4.45/unit);
      shift.addScaledVector(left,(arc-out)*(rip?1:smooth((ripTime-.02)/.091)));
    }else{
      // A quick cross travels in front of the knees. A between-the-legs
      // exchange, wrap and retreat keep their own authored lanes.
      let need=0,clear=0;
      for(const side of sides){
        const knee=pose[legJoint(side)+1].at;
        pole.subVectors(knee,centre).multiplyScalar(unit);
        const depth=front.dot(pole),lateral=left.dot(pole);
        if(catchReturn){
          // Take the first bounce around the thigh while the hips
          // turn. Keep the return clear of the shin below the knee.
          const j=legJoint(side)+(centre.y<knee.y?1:0);
          const a0=pose[j].at;
          const line=target.subVectors(pose[j+1].at,a0);
          const along=clamp(pole.subVectors(centre,a0).dot(line)/Math.max(.001,line.lengthSq()));
          pole.copy(a0).addScaledVector(line,along).sub(centre).multiplyScalar(unit);
          const gap=pole.length(),behind=front.dot(pole);
          const radius=j===legJoint(side)?.254:.224;
          const run=Math.sqrt(Math.max(0,radius*radius-gap*gap+behind*behind));
          need=Math.max(need,(run+behind)*smooth((.31-gap)/.099)*smooth((.109-behind)/.119));
        }
        if(taking)continue;
        if(scoop){
          // The take can cross a still rising knee when the last
          // dribble was on the outside of that leg.
          const over=smooth((.39-Math.hypot(depth,lateral))/.22)*smooth((.30+pole.y)/.20);
          const up=clamp(.211+pole.y,0,.144)*over*smooth((.13-p.actionAge)/.056);
          shift.y=Math.max(shift.y,up/unit);
        }else if(cross){
          clear=Math.max(clear,.218-pole.length());
          const near=smooth((.43-Math.abs(lateral))/.275)*smooth((.46-Math.abs(pole.y))/.28);
          need=Math.max(need,(.232+depth)*near*smooth((.20-depth)/.16));
        }else{
          // During a hard stop the loaded knee meets the returning
          // bounce. Allow a little more room on that front-facing arc.
          const d=pole.length();
          need=Math.max(need,(.232-d)*smooth((.049-depth)/.086));
          // When the runner turns onto a rising dribble the knee can
          // enter from the side. Leave room in the direction of the push.
          if(a===A.Dribble&&d<.255){
            const ahead=Math.sqrt(Math.max(0,.225**2-lateral**2-pole.y**2));
            need=Math.max(need,(ahead+depth)*smooth((.069-depth)/.068)*smooth((.255-d)/.064));
          }
          if(a===A.BallProtect&&pole.y<-.04){
            // Bring a waist-high shield over the braced thigh. The
            // release, the dribble in flight and the floor stay untouched.
            const cover=smooth((depth+.093)/.15)*smooth((.39-d)/.155)*smooth((-pole.y-.04)/.092);
            shift.y=Math.max(shift.y,Math.min(.145,.295+pole.y)*cover/unit);
          }
        }
      }
      if(scoop||a===A.BallProtect){
        coverHeight+=clamp(shift.y-coverHeight,-dt*3.55/unit,dt*4.35/unit);
        shift.y=coverHeight;
      }
      const press=cross?7.35:4.65;
      const limit=Math.min(.27,Math.max(clear,through+dt*press));
      through=clamp(need,Math.max(0,through-dt*3.5),limit);
      shift.addScaledVector(front,through*(cross?smooth((1-t)/.115):1)/unit);
    }
    // The first dribble inherits the last outside pocket.
    if(pocketRoom&&!open&&!pocket)shift.addScaledVector(front,Math.max(0,pocketRoom/unit-shift.dot(front)));
    if(!pickup&&shift.lengthSq()<.00001)return;
    for(const side of sides){
      const arm=armJoint(side),root=pose[arm].at,wrist=pose[arm+2].at;
      const lift=Math.abs(wrist.y-centre.y)*unit;
      const dist=Math.hypot(wrist.x-centre.x,wrist.z-centre.z)*unit;
      const nearby=(1-smooth((dist-.18)/.18))*(1-smooth((lift-.195)/(ripTime?.585:.36)));
      const take=nearby*(rip&&side!==hand?1-smooth(t/.278):
        ripTime&&!rip?1-.57*smooth((lift-.15)/.23):1);
      const guide=pickup&&pickupWidth*side<0;
      if(!take&&!guide)continue;
      target.copy(wrist).addScaledVector(shift,take);
      if(guide){
        const early=smooth(p.actionAge/.026)*smooth((.056-p.actionAge)/.032)*smooth((.62-lift)/.41);
        const join=pole.copy(centre).add(shift).sub(target);
        const gap=join.length()*unit;
        target.addScaledVector(join,early*clamp((gap-.29)/Math.max(gap,.01),0,.204));
      }
      pole.subVectors(pose[arm+1].at,root);
      const cuff=reach(pose,arm,root,target,pole,armLength,foreLength,left);
      carryPalm(pose,side,cuff,yawPitch(0));
    }
    ball.add(shift);
  };
}

// Monotone cubics on the measured, unequally spaced event clocks.
function crossValues(keys:CrossTrack,t:number,out:Float64Array){
  let i=0;
  while(i<keys.length-2&&keys[i+1][0]<t)++i;
  const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h);
  for(let c=1;c<a.length;c++){
    const slope=(k:number)=>(keys[k+1][c]-keys[k][c])/(keys[k+1][0]-keys[k][0]);
    const tangent=(k:number)=>{
      if(k===0||k===keys.length-1)return 0;
      const l=slope(k-1),r=slope(k);
      return l*r<=0?0:2*l*r/(l+r);
    };
    out[c]=mix(a[c],b[c],smooth(u))+h*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1));
  }
}

// Tatum F65–85 and Fox F45–54. Sell over the outside leg, then
// take the other hip past it. Either half of the stick move can be the
// last one. Never commit to a second fake until its own clock starts.
function createStickPlant(b:Body){
  const pins=[v(),v()];
  let latched=false,firstUp=0,lastHalf=0;
  return (p:PlayerState,out:Pose,t:number,mirror:number,fresh:boolean,
          weight:number,hip:Vector3,across:Vector3,front:Vector3,yaw:number)=>{
    const half=t<.47?1:-1;
    const u=clamp(half===1?t/.463:(t-.47)/.53);
    const sideIn=-half*mirror;
    const origin=v(p.x/b.unit,0,p.y/b.unit);
    if(fresh||lastHalf!==half||u<.06){
      latched=false;
      lastHalf=half;
      firstUp=out[Joint.LFoot].at.y>out[Joint.RFoot].at.y+.7?1:-1;
    }
    const press=smooth((u-.044)/.38)*(1-smooth((u-.672)/.316));
    const pull=smooth((u-.405)/.335);
    const w=weight*press;
    hip.addScaledVector(across,sideIn*w*mix(6.7,-5.15,pull));
    hip.addScaledVector(front,1.8*w);
    hip.y-=4.65*w;
    for(const side of sides){
      const f=out[legJoint(side)+2],pin=pins[side===1?1:0];
      const first=side===firstUp,loaded=side===sideIn;
      const lift=clamp((u-(first?.015:.253))/(first?.238:.223));
      const close=clamp((u-(loaded?.611:.808))/(loaded?.197:.192));
      const open=smooth(lift)*(1-smooth(close));
      const release=Math.sin(Math.PI*close),rise=Math.sin(Math.PI*lift);
      const target=across.clone().multiplyScalar(side*(loaded?25:22))
        .addScaledVector(front,loaded?5.4:-4.7);
      if(latched)target.copy(pin).sub(origin);
      else pin.copy(target).add(origin);
      // Give the planted shoe a quiet interval. Lift the heel before
      // releasing its pin so the next stride can clear the court.
      const shift=weight*open;
      const arc=(rise*.92+release)*Math.sqrt(weight);
      const pitch=arc*(loaded?.315:.235);
      target.y=soleHeight(pitch);
      f.at.lerp(target,shift);
      f.at.y+=arc*(loaded?4.45:3.85);
      f.rotation.slerp(yawPitch(yaw+side*.158,pitch),shift);
    }
    if(u>=.376)latched=true;
    return sideIn*w;
  };
}

// Hold the receiving shoulder over the bent leg until the first
// running support is down. The animation clock ends before that step.
export function createCrossStride(b:Body){
  const prior=[v(),v()],toe=v();
  let loaded=0,release=0,previous=false,entry=false;
  const state={pitch:0,drop:0,feet};
  function feet(pose:Pose,origin:Vector3,across:Vector3,front:Vector3){
    for(const side of sides){
      const i=side===1?1:0,j=legJoint(side),f=pose[j+2];
      if(entry||loaded>0){
        const aim=f.at.clone();
        if(entry){
          const from=prior[i].clone().sub(origin);
          aim.sub(from).clampLength(0,.105/b.unit).add(from);
        }
        if(loaded>0){
          const outside=Math.max(0,13.8-side*aim.dot(across));
          aim.addScaledVector(across,side*outside*loaded);
        }
        toe.set(0,0,1).applyQuaternion(f.rotation);
        aim.y=Math.max(aim.y,soleHeight(-Math.asin(clamp(toe.y,-1,1))));
        toe.setY(0).normalize().lerp(front,.21);
        const ankle=reach(pose,j,pose[j].at,aim,toe,hipY-kneeY,kneeY-ankleY,across);
        f.at.copy(ankle);
      }
      prior[i].copy(f.at).add(origin);
    }
  }
  return (p:PlayerState,dribble:boolean,eligible:boolean,dt:number,init:boolean)=>{
    // The displayed catch still owns the last sample after CrossAge clears.
    const stick=eligible&&crossTrack(p.pose)===doubleCross;
    entry=stick&&!init&&p.actionPhase<.092&&(previous||entry);
    previous=dribble;
    if(init||dt<=0||dt>.055||(!stick&&!dribble)){
      loaded=release=0;
      return;
    }
    if(stick){
      loaded=smooth((p.actionPhase-.815)/.115);
      release=0;
    }else if(loaded>0){
      release+=dt;
      loaded=1-smooth((release-.042)/.139);
    }
    state.drop=4.3*loaded;
    state.pitch=.235*loaded;
    return state;
  };
}

export function createCrossover(b:Body){
  const stickPlant=createStickPlant(b);
  const quickPost=[v(),v()];
  const inside=v();
  let resetPlant=true;
  let last=-Infinity,serial=-1,mirror=1,prior=-1,active:CrossTrack|undefined;
  let result:Pose|undefined;
  const k=new Float64Array(10),near=new Float64Array(10),rad=Math.PI/180;
  const loose=[0,0];
  let ready=0,bias=0;
  function load(foot:Pose[number]){
    const toe=v(0,0,1).applyQuaternion(foot.rotation),up=v(0,1,0).applyQuaternion(foot.rotation);
    const gap=foot.at.y-soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(up.y,toe.y);
    return gap*b.unit;
  }
  return (s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,r:number,hand:Side,lane:number,
          yaw:number,dt:number,init:boolean,entry:Vector3[]|undefined,until?:number):Pose=>{
    const take=crossTrack(p.pose),t=clamp(p.actionPhase);
    if(!take||p.down||p.stun||p.air||p.z>.005||s.freeze||s.paused||
        (hand*lane<.06&&!(take===quickCross&&t<.32)))return pose;
    // A carry can be interrupted by a pass before its first exchange.
    // With no forecast the signed pocket alone cannot disambiguate it.
    if(take===carryCross&&until===undefined)return pose;
    const fresh=init||s.live-last>.075||dt<=0||t<prior||serial!==p.actionSerial||active!==take;
    if(fresh){
      // A seek can land mid-plant with zero blend on its first sample.
      // Clear the old world anchors on the first sample that uses them.
      resetPlant=true;
      // A first render can be on the receiving side of a partial take.
      const reverse=take===doubleCross?t>.235&&t<.767:t>(take===quickCross?.755:.49);
      mirror=hand*(reverse?-1:1)*(take===doubleCross||take===carryCross?-1:1);
      loose.fill(0);ready=bias=0;
      inside.setScalar(0);
      for(const post of quickPost)post.setScalar(0);
    }
    // A directed Quick can change hands on the setup pound. Take the
    // sell from its actual rebound before the feet split, including on
    // the reflected court where the clip suffix can stay unchanged.
    if(take===quickCross&&t>.20&&t<.43&&Math.abs(lane)>.08)mirror=hand;
    active=take;prior=t;serial=p.actionSerial;last=s.live;
    const right=load(pose[Joint.RFoot]),left=load(pose[Joint.LFoot]);
    let gap=Infinity;
    for(const other of s.players)if(other.index!==p.index)
      gap=Math.min(gap,Math.hypot(p.x-other.x,p.y-other.y));
    // Roll between the two soles. One shoe can be clearing the court
    // while the next is still rolling down through its toe.
    const ground=1-smooth((Math.min(right,left)-.032)/.032);
    // The running layer can briefly lift both feet as early as the sell.
    // Once planted, keep the loaded split through the whole transfer.
    const pushing=(take===quickCross&&t>.38||take===doubleCross||
      take===betweenCross&&t>.5)&&ready>=.99&&!fresh;
    ready=pushing?ready:Math.min(ground,ready+(fresh?0:dt/.135));
    bias=mix(bias,smooth((right-.008)/.053)-smooth((left-.008)/.053),fresh?0:1-Math.exp(-dt*16));
    const short=take===betweenCross||take===behindCross;
    const exit=short?.415:take===quickCross?.144:.248;
    const room=take===quickCross?1:take===betweenCross?smooth((gap-.68)/.30):smooth((gap-.99)/.39);
    // Without a planner, a single flick and the first half of a double
    // are identical until the motion either exits or starts the return.
    const unplanned=take===doubleCross&&until===undefined?
      smooth((.463-t)/.14)+smooth((t-.463)/.185):1;
    const window=smooth(ready)*Math.min(smooth((1-t)/exit),smooth(((until??1)-.004)/(take===quickCross?.08:.162)),unplanned);
    // The opening of X47 is a guided feint with unreliable depth. Load
    // on the verified transfer, after the early send can take priority.
    const weight=window*room*(take===carryCross?smooth((t-.355)/.218):1);
    const guard=entry&&take===doubleCross?ground*room*.207*smooth((.028-t)/.027):0;
    if(weight<.0001&&guard<.0001)return pose;
    crossValues(take,t,k);
    // The second flick accelerates the action clock at the join of the
    // two solves. Blend both sides of this load, keeping each low intact.
    const radius=take===doubleCross?.091*smooth((t-.31)/.13)*smooth((.696-t)/.13):0;
    if(radius>.001){
      for(let i=1;i<10;i++)k[i]*=.24;
      for(const offset of [-1,-.5,.5,1]){
        crossValues(take,t+radius*offset,near);
        for(let i=1;i<10;i++)k[i]+=near[i]*.19;
      }
    }
    // Use the stabilized soles as the entry and exit of the split.
    const out=result??=rest(b);
    for(let j=0;j<pose.length;j++){
      out[j].at.copy(pose[j].at);out[j].rotation.copy(pose[j].rotation);
    }
    const across=v(Math.cos(yaw),0,-Math.sin(yaw)),front=v(Math.sin(yaw),0,Math.cos(yaw));
    // X25's wide right brace comes across later on the narrower game
    // stance. Keep the loaded shoulder over the live wrist until release.
    // X25 F24-32, S7 F12-24. Push across the planted split, then
    // stay down over the receiving knee while the pocket comes up.
    const pull=take===betweenCross&&betweenRetreat(s,p);
    const sink=pull?weight*smooth((t-.22)/.24):0;
    const brace=take===betweenCross?.73+.11*smooth((t-.42)/.19):1;
    const old=pose[Joint.Hip],hip=old.at.clone(),x=mirror*k[2]*brace;
    hip.addScaledVector(across,weight*(x*(1-.74*Math.max(0,-Math.sign(x)*bias))+.95*bias));
    hip.y-=k[1]*weight+sink*(2+3*smooth((t-.5)/.18));
    if(sink)hip.addScaledVector(across,-mirror*3.2*sink*smooth((t-.42)/.23));
    const quick=take===quickCross;
    const split=quick?smooth((t-.35)/.216)*smooth((.834-t)/.15)*weight:0;
    const fold=quick?smooth((t-.555)/.105)*smooth((.76-t)/.078)*weight:0;
    if(quick){
      // F16 gather, F23 high step, F32 split. Pull the trailing foot
      // behind the knee as the weight rolls over the outside shoe at F37.
      const gather=smooth(t/.15)*smooth((.4-t)/.1);
      const launch=smooth((t-.74)/.115);
      const amount=weight*Math.max(gather,smooth((t-.303)/.17)*smooth((.94-t)/.114));
      const up=smooth((t-.255)/.142)*(1-smooth((t-.397)/.145))*(1-smooth((t-.402)/.08));
      const settle=smooth((t-.225)/.095)*(1-smooth((t-.817)/.09));
      const narrow=smooth((t-.66)/.134);
      const center=v(p.x,0,p.y).multiplyScalar(1/b.unit);
      for(const side of sides){
        const lead=side===mirror,foot=out[legJoint(side)+2].at;
        const spread=lead?smooth((t-.295)/.176):smooth((t-.338)/.244);
        const width=lead?38-27*launch:43-13*fold-16*smooth((t-.688)/.119);
        const target=old.at.clone().addScaledVector(across,side*mix(5,width,spread))
          .addScaledVector(front,lead?7*spread-25*launch:-5*spread-14*fold+13*launch);
        // F22-32. The outside shoe lifts into the split, then carries
        // the fold through F42. Use the tread under each shoe when it lands.
        const axis=v(0,0,1).applyQuaternion(out[legJoint(side)+2].rotation);
        const ground=soleHeight(-Math.asin(clamp(axis.y,-1,1)));
        const lift=lead?8*up+9*launch:1.2*Math.sin(Math.PI*spread)+4.5*Math.sin(Math.PI*narrow);
        target.y=mix(foot.y,ground+lift,settle);
        const pin=quickPost[side>0?1:0];
        if(t<(lead?.474:.58)||!pin.lengthSq())pin.copy(target).add(center);
        const post=lead?1-smooth((t-.704)/.149):1-narrow;
        target.x=mix(target.x,pin.x-center.x,post);
        target.z=mix(target.z,pin.z-center.z,post);
        foot.lerp(target,amount);
        // F22–30: hold the inside post until the outside leg can accept
        // the load. Opening both legs together produces a hop in the sell.
        if(!lead){
          if(t<.334||!inside.lengthSq())inside.copy(foot).add(center);
          const support=weight*smooth((t-.31)/.044)*(1-smooth((t-.405)/.115));
          foot.x=mix(foot.x,inside.x-center.x,support);
          foot.z=mix(foot.z,inside.z-center.z,support);
          foot.y=mix(foot.y,ground,weight*smooth((t-.30)/.043)*smooth((.55-t)/.125));
        }
      }
      hip.addScaledVector(across,mirror*(8*fold-4*split-6*weight*launch));
      hip.y-=5*split+3*fold+weight*launch*10;
    }
    const plant=take===doubleCross?stickPlant(p,out,t,mirror,resetPlant,weight,hip,across,front,yaw):0;
    if(take===doubleCross)resetPlant=false;
    const pelvis=old.rotation.clone().slerp(yawPitch(yaw,k[3]*.26*rad,-mirror*k[4]*.22*rad),weight*.84);
    const chest=pose[Joint.Chest].rotation.clone().slerp(
      yawPitch(yaw+mirror*k[5]*rad,(k[3]+(quick?16*smooth((t-.74)/.1):0))*rad+Math.abs(plant)*.126,
        mirror*(quick?-k[4]-13*split:k[4])*rad-plant*.125),weight*.89);
    const upper=hipY-kneeY,lower=kneeY-ankleY;
    for(const side of sides){
      const off=v(side*b.hip).applyQuaternion(pelvis),foot=out[legJoint(side)+2].at;
      const dx=hip.x+off.x-foot.x,dz=hip.z+off.z-foot.z;
      hip.y=Math.min(hip.y,foot.y-off.y+Math.sqrt(Math.max(0,(upper+lower-.03)**2-dx*dx-dz*dz)));
    }
    if(weight>0)torso(out,hip,pelvis,chest,pose[Joint.Head].rotation);
    for(const side of sides){
      if(!weight)break;
      const j=legJoint(side),shoe=pose[j+2],root=along(out[Joint.Hip],side*b.hip,0);
      const axis=shoe.at.clone().sub(pose[j].at).normalize(),pole=pose[j+1].at.clone().sub(pose[j].at);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      if(split>0){
        const drive=side===mirror;
        // Start unfolding the inside knee before the torso leaves the
        // split. Leaving it folded until the waist rises snaps it around.
        const knee=smooth((t-.555)/.10)*(1-smooth((t-.64)/.149));
        const bend=front.clone().addScaledVector(across,mirror*(drive?.62:.9*knee));
        if(!drive)bend.y=-1.45*knee;
        pole.lerp(bend.normalize(),split);
      }
      if(sink)pole.lerp(front.clone().addScaledVector(across,side*.62).normalize(),.36*sink);
      if(plant)pole.lerp(front.clone().addScaledVector(across,.32*side).normalize(),Math.abs(plant));
      reach(out,j,root,out[j+2].at,pole,upper,lower,v(1).applyQuaternion(out[j+2].rotation));
    }
    // The ball and fingers already seated on it are immutable. While the
    // ball is free, both arms follow the source even over a change of owner.
    for(const side of sides){
      const j=armJoint(side),wrist=pose[j+2],shoulder=pose[j].at;
      const root=shoulder.clone().sub(pose[Joint.Chest].at)
        .applyQuaternion(pose[Joint.Chest].rotation.clone().invert())
        .lerp(v(side*b.shoulder,shoulderY-72),weight).applyQuaternion(chest).add(out[Joint.Chest].at);
      const slot=side*mirror<0?6:8;
      // Leave a seated hand intact. Unfold the releasing forearm over
      // several samples and bring the new hand back ahead of the rise.
      const index=side===1?1:0;
      const clearance=(wrist.at.distanceTo(ball)-r)*b.unit;
      let free=smooth((clearance-.222)/.122);
      if(take===betweenCross&&clearance>.12&&clearance<.344){
        let gap=pose[j+3].at.distanceTo(ball);
        const digit=digitIndex(side,0);
        for(let i=digit;i<digit+19;i++)gap=Math.min(gap,pose[i].at.distanceTo(ball));
        free=Math.max(free,smooth(((gap-r)*b.unit-.095)/.07)*smooth((clearance-.12)/.1));
      }
      loose[index]=Math.min(free,loose[index]+(fresh?0:dt*7.9));
      const first=side*mirror===(take===doubleCross||take===carryCross?-1:1);
      let join=1;
      if(take===doubleCross)
        join=first?smooth((.91-t)/.144):Math.max(smooth((.376-t)/.13),smooth((t-.65)/.106));
      else if(take===quickCross)
        join=first?Math.max(smooth((.26-t)/.126),smooth((t-.62)/.112)):smooth((.867-t)/.114);
      else if(!first)join=smooth((.745-t)/.238);
      const release=weight*Math.min(loose[index],join);
      const flare=clamp(k[slot]*.29,1.8,10),drop=clamp(k[slot+1]*.49,8,22);
      const swing=root.clone().addScaledVector(across,side*flare).addScaledVector(front,12.6);
      if(quick&&first)swing.addScaledVector(across,side*22*smooth((t-.735)/.11));
      swing.y-=drop;
      if(pull&&first){
        // The empty forearm counters the catch. Release already fades
        // to zero for seated fingers, including a late departure.
        const counter=smooth((t-.44)/.2);
        swing.addScaledVector(across,side*6*counter).addScaledVector(front,4*counter);
        swing.y+=5*counter;
      }
      const goal=wrist.at.clone().lerp(swing,release*.91);
      // The high step originates in an upright solve. Re-seat the palm
      // on the inside of the low pocket before letting the pass go free.
      const show=quick&&first?weight*smooth((t-.39)/.115)*smooth((.722-t)/.047):0;
      if(show){
        const pocket=ball.clone().addScaledVector(across,-side*.105/b.unit);
        pocket.y+=(.173+.035*smooth((t-.56)/.10))/b.unit;
        goal.lerp(pocket,show);
      }
      const draw=entry&&side!==hand&&guard>0?guard*free*smooth((entry[index].distanceTo(wrist.at)*b.unit-.034)/.066):0;
      if(!weight&&!draw)continue;
      if(entry&&draw)goal.lerp(entry[index],draw);
      const toward=goal.clone().sub(root);
      if(toward.length()>armLength+foreLength-.06){
        toward.multiplyScalar(1-(armLength+foreLength-.06)/toward.length());
        goal.addScaledVector(toward,-free);
        root.addScaledVector(toward,1-free);
      }
      const axis=wrist.at.clone().sub(shoulder).normalize(),pole=pose[j+1].at.clone().sub(shoulder);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const lead=across.clone().multiplyScalar(side*.49).addScaledVector(front,-1).setY(-.8);
      pole.lerp(lead.normalize(),Math.max(show,release*.87));
      const end=reach(out,j,root,goal,pole,armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest));
      if(release>0||draw>0||show>0){
        // Carry the finger chain as a unit so its curl and fan remain
        // continuous as the free hand opens and closes on the pocket.
        const fingers=v(0,-1,0).applyQuaternion(wrist.rotation);
        const aim=front.clone().setY(-.68).normalize();
        if(show)aim.lerp(across.clone().multiplyScalar(side).setY(-.26).normalize(),show).normalize();
        const delta=wrist.rotation.clone().setFromUnitVectors(fingers,aim);
        const rotation=wrist.rotation.clone().identity().slerp(delta,Math.max(show,release*.86));
        const place=(i:number)=>{
          out[i].at.copy(pose[i].at).sub(wrist.at).applyQuaternion(rotation).add(end);
          out[i].rotation.multiplyQuaternions(rotation,pose[i].rotation);
        };
        place(j+2);place(j+3);
        const start=digitIndex(side,0);
        for(let i=start;i<start+19;i++)place(i);
      }
    }
    return out;
  };
}

// A stopped flick has zero running speed but a real lateral translation.
// Its first half follows X21's right support at frames 9â€“15, or the
// reflected support. Move one shoe while the other takes the load.
type CrossFoot={planted:boolean,pin:Vector3,rise:number};
// F52–58 spans the end of Quick and the first receiving stride. A new
// pass releases on input, even while the body is rising out of the fold.
export function createQuickFollow(b:Body){
  let age=Infinity,drive:Side=1,result:Pose|undefined;
  return (s:MatchState,p:PlayerState,pose:Pose,yaw:number,dt:number,init:boolean,dribble:boolean,hand:Side):Pose=>{
    const take=crossTrack(p.pose);
    const quick=take===quickCross&&p.actionPhase>.79&&!p.actionFlags;
    // A second button can arrive while the first driving step is still
    // loaded. Carry the fold into that setup instead of standing up.
    const repeat=take&&!p.actionFlags&&p.actionPhase<.27&&age<.343;
    // A won step can meet the block on its way into a backdown.
    // Unfold over the first outside bounce instead of dropping the tail.
    const post=p.actionId===A.PostBackDown&&s.phase===P.Carry&&age<.343&&
      !s.oop&&!s.ultimate&&!s.blocked&&hand===drive;
    const pass=s.phase===P.Pass&&p.actionAge<.2&&age<.343&&
      (p.actionId===A.PassBounce||p.actionId===A.PassChest||p.actionId===A.PassLob);
    if(init||dt<=0||dt>.045||s.freeze||s.paused||s.stop||p.down||p.air||p.stun||
       s.owner!==p.index||!(quick||repeat||pass||post||dribble)){
      age=Infinity;
      return pose;
    }
    if(quick){
      // The transfer has completed. The real receiving pocket also works
      // at the opposite end, where the clip label can stay unchanged.
      drive=hand;
      age=0;
    }else age+=dt;
    // The reference drives for another half second from the low. Only
    // thirteen ticks of that belong to the old action. Keep the chest
    // over the accelerating step as the ordinary dribble takes control.
    const enter=post?smooth(p.actionAge/.154):pass?smooth(p.actionAge/.183):repeat?smooth(p.actionPhase/.235):0;
    const w=quick?smooth((p.actionPhase-.79)/.105):smooth((.343-age)/.241)*(1-enter);
    if(!w)return pose;
    const out=result??=rest(b);
    for(let i=0;i<pose.length;i++){
      out[i].at.copy(pose[i].at);out[i].rotation.copy(pose[i].rotation);
    }
    const across=v(Math.cos(yaw),0,-Math.sin(yaw)),front=v(Math.sin(yaw),0,Math.cos(yaw));
    const hip=pose[Joint.Hip].at.clone(),pelvis=pose[Joint.Hip].rotation;
    hip.y=mix(hip.y,Math.min(hip.y,33),w);
    hip.addScaledVector(across,drive*w*(quick?6*smooth((p.actionPhase-.855)/.132):6));
    const chest=pose[Joint.Chest].rotation.clone().slerp(yawPitch(yaw+drive*.32,.86,-drive*.32),w);
    torso(out,hip,pelvis,chest,pose[Joint.Head].rotation);
    for(const side of sides){
      const j=legJoint(side),shoe=pose[j+2];
      // When a player cuts back over a planted shoe the chest can
      // already face the new lane. Turn the knee with its toe.
      const pole=front.clone().addScaledVector(across,drive*.28);
      if(!quick){
        const toe=v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
        pole.lerp(toe,smooth(age/.08));
      }
      const root=along(out[Joint.Hip],side*b.hip,0);
      const ankle=reach(out,j,root,shoe.at,pole,hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(shoe.rotation));
      out[j+2].at.lerp(ankle,w);
      const a=armJoint(side),wrist=pose[a+2].at;
      const shoulder=pose[a].at.clone().lerp(along(out[Joint.Chest],side*b.shoulder,shoulderY-72),w);
      const target=wrist.clone();
      if(side!==drive)target.lerp(shoulder.clone().addScaledVector(across,side*25).addScaledVector(front,-7).setY(shoulder.y-9),w);
      const elbow=pose[a+1].at.clone().sub(pose[a].at).normalize();
      const end=reach(out,a,shoulder,target,elbow,armLength,foreLength,v(1).applyQuaternion(chest));
      if(side!==drive){
        const delta=end.sub(wrist);
        out[a+2].at.add(delta);out[a+3].at.add(delta);
        const first=digitIndex(side,0);
        for(let k=first;k<first+19;k++)out[k].at.add(delta);
      }
    }
    return out;
  };
}
// The driving step after Quick can feed a held pass, scoop or jumper.
// Transfer the low lean over the receiving feet, catching up to the
// command's real hand before it leaves. Its release and flight own time.
export function createQuickTake(b:Body){
  let age=Infinity,elapsed=0,order=-1;
  let start:Pose|undefined,result:Pose|undefined;
  const pocket=v(),carried=v();
  return (s:MatchState,p:PlayerState,frame:{pose:Pose,origin:Vector3,ball:Vector3,contact:boolean,guided:boolean},
          dt:number,init:boolean)=>{
    if(init||dt<=0||dt>.045||s.phase!==P.Carry||s.owner!==p.index||s.stop||s.freeze||s.paused||
       s.oop||s.blocked||s.ultimate||p.stun||p.air||p.down||p.z>.04||!frame.contact||frame.guided){
      age=Infinity;order=-1;return;
    }
    const a=p.actionId,{pose,origin}=frame;
    if((a===A.Crossover_L||a===A.Crossover_R)&&crossTrack(p.pose)===quickCross&&
       p.actionPhase>.79&&!p.actionFlags){
      age=elapsed=0;order=-1;return;
    }
    if(a===A.Dribble&&age<.24){
      age+=dt;
      const src=start??=rest(b);
      for(let i=0;i<pose.length;i++){
        src[i].at.copy(pose[i].at);
        src[i].rotation.copy(pose[i].rotation);
      }
      pocket.copy(frame.ball).sub(origin);
      order=-1;return;
    }
    const pass=a===A.PassChest;
    if(!start||!(pass||a===A.ScoopLayup||a===A.ShotGather)){
      age=Infinity;order=-1;return;
    }
    if(age>0&&age<.24&&p.actionAge<=dt+.001&&
       start[Joint.Head].at.distanceTo(pose[Joint.Head].at)*b.unit>.265){
      order=p.actionSerial;elapsed=0;
    }
    age=Infinity;
    if(order!==p.actionSerial)return;
    elapsed+=dt;
    const weight=1-smooth(elapsed/(pass?.083:.113));
    if(!weight){order=-1;return;}
    const gripWeight=1-smooth(elapsed/(pass?.05:.067));
    const out=result??=rest(b),prior=start;
    for(let i=0;i<pose.length;i++){
      out[i].at.copy(pose[i].at);out[i].rotation.copy(pose[i].rotation);
    }
    const loc=(j:number,w=weight)=>pose[j].at.clone().lerp(prior[j].at,w);
    const turn=(j:number,w=weight)=>pose[j].rotation.clone().slerp(prior[j].rotation,w);
    const chest=turn(Joint.Chest);
    torso(out,loc(Joint.Hip),turn(Joint.Hip),chest,turn(Joint.Head));
    for(const side of sides){
      const j=legJoint(side),a=armJoint(side),shoe=pose[j+2];
      const hip=along(out[Joint.Hip],side*b.hip,0);
      reach(out,j,hip,shoe.at,loc(j+1).sub(hip),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(shoe.rotation));
      const root=loc(a),hand=loc(a+2,gripWeight);
      const tip=reach(out,a,root,hand,loc(a+1).sub(root),armLength,foreLength,v(1).applyQuaternion(chest));
      const shift=tip.sub(hand);
      const place=(k:number)=>{
        out[k].at.copy(loc(k,gripWeight)).add(shift);
        out[k].rotation.copy(turn(k,gripWeight));
      };
      place(a+2);place(a+3);
      const first=digitIndex(side,0);
      for(let n=first;n<first+19;n++)place(n);
    }
    frame.pose=out;
    if(gripWeight)frame.ball=carried.copy(frame.ball).sub(origin).lerp(pocket,gripWeight).add(origin);
  };
}

// Keep the receiving pocket outside the loaded shoulder until the chest
// rises. Turning into a diagonal drive must not spin the ball through the
// neck. Keep the bounce and the normal carry on either side of this catch.
export function createQuickCatch(){
  let since=Infinity,side:Side=1,turn=0;
  const front=v(),across=v(),bearing=v(),shoulders=v();
  return (p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,hand:Side,r:number,
          dt:number,open:boolean,dribble:boolean)=>{
    const take=crossTrack(p.pose);
    const quick=take===quickCross&&p.crossAge>0&&p.crossAge<=p.actionPhase&&p.actionPhase>=.77;
    const repeat=take&&!p.actionFlags&&p.actionPhase<.16&&since<.258;
    if(!open||dt<=0||dt>.045||p.stun||p.down||p.air||p.z>.005||
        (!quick&&(!(dribble||repeat)||hand!==side))){
      since=Infinity;
      return;
    }
    if(quick){
      side=hand;
      since=0;turn=0;
      front.set(p.faceX,0,p.faceY);
    }else since+=dt;
    if(since>.43)return;
    if(!quick){
      // On a hard reversal the input turns faster than the chest. Keep
      // the ball outside the receiving shoulder as it falls to the floor.
      const heading=bearing.set(p.faceX,0,p.faceY);
      shoulders.subVectors(pose[Joint.LArm].at,pose[Joint.RArm].at).setY(0).normalize();
      const facing=shoulders.set(-shoulders.z,0,shoulders.x);
      turn=Math.max(turn,smooth((.72-facing.dot(heading))/.49));
      front.lerp(heading,1-Math.exp(-dt*10)).normalize();
      if(turn)front.lerp(facing,turn*(1-Math.exp(-dt*23))).normalize();
    }
    const hold=Math.max(1-smooth((since-.115)/.143),turn*(1-smooth((since-.227)/.193)));
    const w=quick?smooth((p.actionPhase-.77)/.123):hold*(repeat?1-smooth(p.actionPhase/.16):1);
    if(w<=0)return;
    across.set(front.z,0,-front.x);
    const j=armJoint(side),shoulder=pose[j].at;
    const centre=ball.clone().sub(origin);
    const outside=shoulder.clone().addScaledVector(across,side*(r+3.5))
      .addScaledVector(front,16.2).setY(centre.y);
    centre.lerp(outside,w);
    ball.copy(centre).add(origin);
    const catchWeight=quick?smooth((p.actionPhase-.779)/.089):w;
    const wrist=pose[j+2];
    const target=centre.clone().addScaledVector(front,-3.8).addScaledVector(across,-side*2.2);
    target.y+=r+1.05;
    const goal=wrist.at.clone().lerp(target,catchWeight);
    const pole=pose[j+1].at.clone().sub(shoulder).normalize();
    pole.lerp(across.clone().multiplyScalar(side*.56).addScaledVector(front,-1).setY(-.48),catchWeight);
    const end=reach(pose,j,shoulder,goal,pole,armLength,foreLength,across);
    const tips=v(0,-1).applyQuaternion(wrist.rotation).lerp(front,catchWeight);
    const normal=v(0,0,1).applyQuaternion(wrist.rotation).lerp(v(0,-1),catchWeight);
    grip(pose,j,end,tips,normal,.2,.55,catchWeight>.78?{center:centre,radius:r}:undefined);
  };
}

// The baked lateral travel outlasts the crossover action. Step across the
// moving root in world space instead of replanting every time it catches up.
export function createQuickExit(){
  const start=v(),offset=v();
  let armed=false,stage=0,elapsed=0,age=0,sell:Side=1,stride=0;
  const push=v(),receive=v();
  return (p:PlayerState,feet:CrossFoot[],origin:Vector3,axis:Vector3,hand:Side,
          dribble:boolean,eligible:boolean,dt:number)=>{
    const quick=crossTrack(p.pose)===quickCross;
    if(!eligible||dt>.045||(!quick&&!dribble)||quick&&p.actionPhase<.67){
      armed=false;
      return;
    }
    if(quick&&p.actionPhase<.736&&feet.every(f=>f.planted)&&feet[0].pin.distanceTo(feet[1].pin)>34){
      armed=true;sell=hand;stage=elapsed=age=stride=0;
      return;
    }
    if(!armed)return;
    // The trailing heel stays up through the change back to dribble.
    // Continue from its actual pin, including on the reflected end.
    if(stride||quick&&p.actionPhase>=.826){
      if(!stride){
        push.copy(feet[sell===1?1:0].pin);
        receive.copy(feet[sell===1?0:1].pin);
      }
      stride+=dt;
      const u=clamp(stride*60/17);
      if(u>=1)armed=false;
      return (side:Side,goal:Vector3)=>{
        if(side!==sell){
          // Step into the drive before the high trailing heel descends.
          // Keeping the old inside pin here crosses the feet at full speed.
          const step=clamp(u/.47);
          if(step===1&&u-dt*60/17>=.47){
            goal.copy(feet[side===1?1:0].pin).sub(origin);
            return 0;
          }
          goal.copy(axis).multiplyScalar(side*27).addScaledVector(v(-axis.z,0,axis.x),10);
          goal.lerp(offset.copy(receive).sub(origin),1-smooth(step));
          return 3*Math.sin(Math.PI*step);
        }
        goal.copy(axis).multiplyScalar(side*(25-14*smooth((u-.58)/.42))).addScaledVector(v(-axis.z,0,axis.x),-20+27*smooth((u-.55)/.45));
        goal.lerp(offset.copy(push).sub(origin),1-smooth(u/.39));
        return 16*Math.sin(Math.PI*u);
      };
    }
    age+=dt;
    if(age>.64||stage===3){armed=false;return;}
    const swing=stage===1?-sell:sell;
    const shoe=feet[swing===1?1:0];
    if(!elapsed){
      if(!stage&&offset.copy(shoe.pin).sub(origin).dot(axis)*sell<28)return;
      start.copy(shoe.pin);
    }
    elapsed+=dt;
    const t=clamp(elapsed*60/(stage===1?8:7)),width=stage===1?19:8;
    if(t>=1-1e-6){stage++;elapsed=0;}
    return (side:Side,goal:Vector3)=>{
      if(side!==swing){
        goal.copy(feet[side===1?1:0].pin).sub(origin);
        return 0;
      }
      goal.copy(axis).multiplyScalar(side*width).addScaledVector(v(-axis.z,0,axis.x),side*4);
      goal.lerp(offset.copy(start).sub(origin),1-smooth(t));
      return 5*Math.sin(Math.PI*t);
    };
  };
}

export function createCrossStep(b:Body){
  const start=v(),landing=v(),along=v(),last=v(),pins=[v(),v()];
  let serial=-1,seen=-Infinity,begin=0,lead:Side=1,open=false,turn=false,ready=false;
  return (s:MatchState,p:PlayerState,feet:CrossFoot[],origin:Vector3,hand:Side,priorPace:number,init:boolean,
          dt:number,until?:number)=>{
    if(crossTrack(p.pose)===quickCross && !p.air && !p.down && !p.stun && !s.paused && !s.freeze){
      const t=p.actionPhase;
      if(t<.211||t>.736)return;
      // F18-32: lift the near knee, then open the leg to the selling side.
      // Return the heel to the ordinary pin solver before the transfer.
      const rise=smooth((t-.211)/.133)*smooth((.522-t)/.178);
      const spread=smooth((t-.323)/.175);
      const space=feet[hand===1?0:1].planted;
      return (side:Side,goal:Vector3,lift:number)=>{
        if(side!==hand||!space)return lift;
        goal.addScaledVector(v(p.faceY,0,-p.faceX),side*spread*14);
        goal.addScaledVector(v(p.faceX,0,p.faceY),rise*5);
        return Math.max(lift,rise*13);
      };
    }
    if((p.pose!=='OB_DoubleCross_R'&&p.pose!=='OB_DoubleCross_L')||p.down||p.stun||p.air||
       s.paused||s.freeze||dt<=0||dt>.045)return;
    const t=p.actionPhase;
    if(init||p.actionSerial!==serial||s.live-seen>.045){
      serial=p.actionSerial;lead=hand===1?-1:1;
      begin=s.live;turn=ready=false;
      open=!init&&t<.012&&priorPace<.015&&feet.every(f=>f.planted&&f.rise<.25);
      start.copy(origin);last.copy(origin);
      along.set(p.faceY,0,-p.faceX).multiplyScalar(lead);
      for(let j=0;j<2;j++)pins[j].copy(feet[j].pin);
    }
    seen=s.live;
    if(!open||t>.467)return;
    for(const o of s.players)if(o.index!==p.index&&Math.hypot(o.x-p.x,o.y-p.y)<.99){
      open=false;return;
    }
    const elapsed=s.live-begin;
    const travel=origin.clone().sub(start),step=origin.clone().sub(last);
    last.copy(origin);
    if(elapsed<.038)return;
    if(!ready){
      const lateral=travel.dot(along);
      if(lateral*b.unit<.38*elapsed||lateral<travel.length()*.86){open=false;return;}
      // Project the measured first-side shift up to the single-flick
      // recovery. The game supplies the distance, sign and heading.
      landing.copy(start).addScaledVector(travel,Math.min(2*.241/t,.54/elapsed));
      ready=true;
    }
    if(step.dot(along)<-.002/b.unit)turn=true;
    const trailing=t>=.298;
    if(trailing&&(turn||hand!==lead))return;
    if(trailing&&until!==undefined&&until<.19)
      landing.copy(origin).addScaledVector(step,Math.max(0,until/dt-1));
    const mover=trailing?-lead:lead,index=mover===1?1:0;
    if(!feet[1-index].planted)return;
    const u=clamp(trailing?(t-.298)/.16:(t-.034)/.244);
    const offset=v(mover*(9.1*p.faceY+3.85*p.faceX),0,mover*(3.85*p.faceY-9.1*p.faceX));
    const goal=pins[index].clone().lerp(landing.clone().add(offset),smooth(u)).sub(origin);
    return (side:Side,step:Vector3,lift:number)=>{
      if(side!==mover)return lift;
      step.copy(goal).setY(0);
      return Math.max(lift,Math.sin(Math.PI*u)*(trailing?3.95:4.35));
    };
  };
}

// The simulation pocket changes side instantaneously. Its low is the
// impact clock. Ease only the free leather between the two real grips.
// Close pressure shortens the bounce. Send it around the loaded shin,
// draw it inside the defender's step, then clear the receiving knee.
// Columns are ticks from impact, forward metres and selling-side metres.
const guardedQuick=[
  [-8,0,0],[-6,.078,.103],[-4,.078,.084],[-2,.004,.071],
  [0,-.097,.081],[1,-.136,.085],[2,-.149,.075],[3,-.110,.033],
  [4,.011,-.062],[5,.069,-.093],[6,.084,-.084],[9,.06,-.065],[11,0,0],
];
export function quickLowAge(p:PlayerState){
  const t=p.actionPhase;
  if(t<=.01||p.crossAge<=0||p.crossAge>t||crossTrack(p.pose)!==quickCross)return;
  const frame=t<.5?8:34;
  return p.crossAge*60-Math.round(p.crossAge*60/t*frame/45);
}
function createCrossPath(b:Body){
  const display=v(),relative=v(),across=v(),front=v();
  let serial=-1,last=-Infinity,event=-1,impact=-Infinity,frames=0;
  let incoming=1,width=0,depth=0,pressure=0;
  const previous=v(),travel=v(),prior=v();
  let stamp=-Infinity,beatId=-1;
  return (s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,r:number,
          hand:Side,lane:number,init:boolean):Vector3=>{
    const take=crossTrack(p.pose),t=p.actionPhase;
    if(!take||p.down||p.stun||p.air||p.z>.005||s.freeze||s.paused||
       (hand*lane<.06&&!(take===quickCross&&t<.32)))return ball;
    const double=take===doubleCross,quick=take===quickCross,first=t<.5;
    const same=quick&&first,short=take===betweenCross||take===behindCross;
    const beat=double?(first?.24074:.75926):quick?(first?.176:.753):short?.5022:.5;
    const pace=double?.01361:quick?(first?.0058:.0084):short?.0239:.0202;
    if(init||p.actionSerial!==serial||event!==beat||s.live-last>.045){
      frames=0;impact=-Infinity;
    }
    last=s.live;serial=p.actionSerial;event=beat;
    const unit=b.unit,radius=r*unit;
    if(Math.abs(t-beat)<.0015)impact=s.live;
    // Ordinary 3v3 Quick samples the authored frame directly on the
    // movement clock. Put each low on its nearest 60 Hz sample, including
    // when a chain skips part of the approach. Older beat-driven takes
    // still time from the observed impact.
    const sample=quickLowAge(p),linear=sample!==undefined;
    const age=linear?sample:
      Number.isFinite(impact)?(s.live-impact)*60:(t-beat)/pace;
    if(age< -8.3||(take!==betweenCross&&age>(linear?12:10.25)))return ball;
    relative.copy(ball).sub(origin);
    across.set(p.faceY,0,-p.faceX);front.set(p.faceX,0,p.faceY);
    const x=relative.dot(across)*unit,z=relative.dot(front)*unit;
    if(linear){
      const elapsed=Math.abs(age);
      const rising=age>=0&&!same;
      const close=rising?smooth((12-age)/5):smooth((7-elapsed)/3);
      if(close<.0001)return ball;
      display.copy(ball);
      // The first pound stays outside. The second crosses in front of the
      // bent knees, arriving on the new side as the push foot leaves.
      if(!same){
        const sell=t<34/45?hand:-hand;
        const extent=age<0?.91:.39;
        const lateral=-sell*extent*Math.sin(Math.PI*.5*clamp(age/7,-1,1));
        const forward=age<0?.56+.04*Math.cos(Math.PI*age/7):.60-.32*smooth(age/9);
        display.addScaledVector(across,(lateral-x)*close/unit)
               .addScaledVector(front,(forward-z)*close/unit);
      }
      const heightWeight=rising?smooth((12-age)/2):same?close:smooth((5.7-elapsed)/3.5);
      display.y=mix(ball.y,(elapsed<.5?radius:Math.max(radius,s.ballZ))/unit,heightWeight);
      // The animation switches sockets around the floor strike. Carry
      // horizontal speed through it without rounding off vertical impact.
      const dt=s.live-stamp;
      if(!init&&dt>0&&dt<.035&&beatId===serial&&display.distanceToSquared(previous)*unit*unit<.41**2){
        const free=same?1-smooth((elapsed-3)/3):age>=0?1-smooth((age-3)/3):1-smooth((elapsed-5)/2);
        prior.copy(previous).addScaledVector(travel,dt);
        prior.sub(display).setY(0).clampLength(0,.13/unit);
        display.addScaledVector(prior,.56*free);
        travel.subVectors(display,previous).multiplyScalar(1/dt);
      }else travel.set(0,0,0);
      previous.copy(display);stamp=s.live;beatId=serial;
      return display;
    }
    // Between crosses inside the split. The grip solver holds the leather
    // high through the hand change, so use the live bounce for the free
    // stroke and ease back to the solved pocket on either side.
    if(take===betweenCross){
      // A low catch can shorten the incoming pound. Start crossing sooner
      // when the live carry is already close to the floor on entry.
      const reach=age<0?5+2*smooth((.16-p.crossAge)/.059):8;
      const travel=smooth(1-Math.abs(age)/reach);
      if(!travel&&age<0)return ball;
      // Carry through the moving player's centre even while the old
      // socket is still on the incoming side after the transfer.
      const through=hand*.36*clamp(Math.abs(age)/reach);
      display.copy(ball).addScaledVector(across,(through-x)*travel/unit)
        .addScaledVector(front,(.045-z)*travel/unit);
      const floor=Math.max(radius,s.ballZ);
      // The receiving wrist can lag the rebound as a sprint opens up.
      // Follow the live rise and let the final pocket adjust by at most
      // a palm width, so that lag can't manufacture a second bounce.
      const pocket=.07*clamp((t-.64)/.33)/unit;
      display.y=age>0?floor/unit+clamp(ball.y-floor/unit,-pocket,pocket)
        :mix(ball.y,floor/unit,smooth((reach-Math.abs(age))/3));
      return display;
    }
    let near=Infinity;
    for(const side of sides){
      const palm=armJoint(side)+2;
      near=Math.min(near,pose[palm].at.distanceToSquared(relative),pose[palm+1].at.distanceToSquared(relative));
      const start=digitIndex(side,0);
      for(let j=start;j<start+19;j++)near=Math.min(near,pose[j].at.distanceToSquared(relative));
    }
    const free=smooth(((Math.sqrt(near)-r)*unit-.082)/.067);
    if(!free)return ball;
    if(!frames){
      if(age>-.65)return ball;
      pressure=0;
      for(const other of s.players)if(other.index!==p.index&&Math.hypot(other.x-p.x,other.y-p.y)<.99){
        if(!quick||first)return ball;
        const ahead=Math.hypot(other.x-p.x-.49*p.faceX,other.y-p.y-.49*p.faceY);
        pressure=Math.max(pressure,smooth((.5-ahead)/.13));
      }
      if(Math.min(pose[Joint.LFoot].at.y,pose[Joint.RFoot].at.y)*unit>(ankleY+2.1)*unit)return ball;
      frames=Math.max(2,-age);
      incoming=hand;width=clamp(Math.abs(x),.35,.445);depth=clamp(z,.35,.49);
    }
    // The prior grip can hold the ball past the start of the nominal
    // descent. Use only the remaining free samples for the lateral stroke.
    const rise=double?(first?8.2:8.6):quick?9.5:8;
    const u=clamp((age+frames)/(frames+rise));
    const exit=smooth((rise+1-age)/3.5),enter=smooth((age+frames+.4)/2.3);
    // An upright carry can feint inside and return to the same hand.
    // Leave the low intact, then turn the rebound toward the live pocket
    // instead of sending it across first and snapping back at the catch.
    const back=take===carryCross&&hand===incoming&&age>0?smooth(age/rise):0;
    const weight=free*Math.min(enter,exit);
    const lateral=incoming*width*(1-2*smooth(u));
    // Only the free ball goes under the split. Preserve the actual
    // hand contacts and bounce clock on either side of the exchange.
    const runway=mix(depth,.49,smooth(1-Math.abs(2*u-1)));
    const speed=double?(first?.067:.062):quick?.055:.058;
    // Metres in a 60 Hz step. Coefficient is 0.5*g/60Â². One impact at
    // the actual low, with time on either side for descent and rebound.
    const elapsed=Math.abs(age),arc=speed*elapsed-.0013625*elapsed*elapsed;
    const rawFloor=double?.135:quick?.157:short?.141:.135;
    const fall=s.ballZ+(radius-rawFloor+Math.max(0,arc-s.ballZ+rawFloor))*smooth(1-elapsed/frames);
    const y=relative.y*unit;
    const speedOut=double?(first?.073:.069):quick?.060:.062;
    const high=radius+speedOut*elapsed-.0013625*elapsed*elapsed;
    const rebound=mix(high,Math.max(high,y),smooth((age-3)/2));
    const height=age<0?fall:rebound;
    display.copy(ball);
    if(!same)display.addScaledVector(across,weight*(1-back)*(lateral-x)/unit).addScaledVector(front,weight*(runway-z)/unit);
    if(pressure&&age>=guardedQuick[0][0]){
      for(let i=1;i<guardedQuick.length;i++){
        const a=guardedQuick[i-1],b=guardedQuick[i];
        if(age>b[0])continue;
        const f=(age-a[0])/(b[0]-a[0]),scale=weight*pressure/unit;
        display.addScaledVector(front,scale*mix(a[1],b[1],f))
          .addScaledVector(across,incoming*scale*mix(a[2],b[2],f));
        break;
      }
    }
    const riseWeight=free*smooth(((double&&first||short?10:11)-age)/4);
    display.y+=(age<0?weight:riseWeight)*(Math.max(radius,height)-y)/unit;
    return display;
  };
}

import { fingerPads as crossRadii } from '../../../../src/render/toon/grip';
import { fingerPath as crossFingers } from '../../../../src/render/toon/mesh';

// The last digit segment has no child joint. Store the real free tips once.
const crossDigits=sides.flatMap(side=>crossRadii.flatMap((radii,f)=>{
  const path=crossFingers(side,f);
  return radii.map((radius,i)=>({j:digitIndex(side,f)+i,r:Math.min(radius,.53),
    tip:i===radii.length-1?path[i+1].clone().sub(path[i]):null}));
}));
// Sample the worn leg from the hip to the ankle in eighths. The largest
// calf section is below the knee. The garment and sole tests use skinning.
const crossThigh=[6.15,6.1,6,5.75,5.45,4.9,4.2,3.65,3.55];
const crossShin=[3.6,3.7,4.05,4.5,4.12,3.55,3,2.86,2.78];
const crossSole=[-1.6,1,3.5,6.6];

// 7381687303820856606 F9–26. Use the trailing pocket from the retreat
// for the driving version. Its feet still belong to the advancing cut.
// The ball lane flips on the actual low, including for a reflected take.
function wrapBehind(b:Body,s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,
                    origin:Vector3,r:number,lane:number){
  const t=p.actionPhase,unit=b.unit;
  const send:Side=lane*(t<.5?1:-1)>0?1:-1;
  const front=v(p.faceX,0,p.faceY),across=v(p.faceY,0,-p.faceX);
  const entering=smooth((t-.05)/.24),leaving=smooth((t-.75)/.25);
  const load=smooth((t-.04)/.45)*(1-smooth((t-.49)/.43));
  const stroke=smooth((t-.32)/.36);
  const width=.43+.085*Math.sin(Math.PI*t);
  // Curve behind the planted ankle while the ball crosses at floor level.
  const arc=.089*smooth((t-.28)/.16)*(1-smooth((t-.52)/.16));
  const lateral=send*(1-2*stroke)*width/unit,depth=(.38-.80*load-arc)/unit;
  const centre=ball.clone().sub(origin);
  centre.addScaledVector(across,(lateral-centre.dot(across))*entering*(1-leaving));
  centre.addScaledVector(front,(depth-centre.dot(front))*smooth((t-.05)/.11)*(1-leaving));
  // Keep the incoming low dribble on its approach, then let the live
  // rise continue unimpeded when the solver changes wrists.
  centre.y=mix(centre.y,Math.max(r,s.ballZ/unit),smooth(t/.30));
  for(const side of sides){
    const throwing=side===send;
    const w=throwing?smooth((t-.044)/.132)*smooth((.68-t)/.21):smooth((t-.28)/.245)*(1-leaving);
    if(!w)continue;
    const j=armJoint(side),shoulder=pose[j].at,wrist=pose[j+2];
    const guide=across.clone().multiplyScalar(side*.37/unit).addScaledVector(front,-.21/unit);
    guide.y=shoulder.y-.385/unit;
    const aim=centre.clone().addScaledVector(across,side*1.8).addScaledVector(front,-2);
    aim.y+=r+1.2;
    aim.y=Math.max(aim.y,shoulder.y-.50/unit);
    const follow=throwing?smooth((.51-t)/.105):smooth((t-.5)/.155);
    const goal=wrist.at.clone().lerp(guide.lerp(aim,follow),w);
    const pole=pose[j+1].at.clone().sub(shoulder).normalize();
    pole.lerp(across.clone().multiplyScalar(side*.65).addScaledVector(front,-1).setY(.1),w);
    const end=reach(pose,j,shoulder,goal,pole,armLength,foreLength,across);
    const tips=v(0,-1).applyQuaternion(wrist.rotation).lerp(front.clone().addScaledVector(across,-side*.4),w);
    const normal=v(0,0,1).applyQuaternion(wrist.rotation).lerp(v(0,-1),w);
    grip(pose,j,end,tips,normal,.2,.55,w*follow>.7?{center:centre,radius:r}:undefined);
  }
  return centre.add(origin);
}

export function createCrossFlight(b:Body){
  const offset=v();
  let prior=-Infinity,serial=-1;
  const path=createCrossPath(b),centre=v(),delta=v(),point=v(),edge=v(),direction=v(),out=v();
  const unit=b.unit;
  function gap(pose:Pose,ball:Vector3,origin:Vector3,r:number){
    centre.subVectors(ball,origin);
    let near=Infinity;
    function segment(a:Vector3,z:Vector3,width:number){
      edge.subVectors(z,a);delta.subVectors(centre,a);
      delta.addScaledVector(edge,-clamp(delta.dot(edge)/Math.max(edge.lengthSq(),1e-9)));
      near=Math.min(near,delta.length()-width);
    }
    for(const side of sides){
      const j=armJoint(side)+2;
      segment(pose[j].at,pose[j+1].at,1.06);
    }
    for(const {j,r:width,tip} of crossDigits){
      const q=pose[j];
      segment(q.at,tip?point.copy(tip).applyQuaternion(q.rotation).add(q.at):pose[j+1].at,width);
    }
    return (near-r)*unit;
  }
  return (s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,r:number,
          hand:Side,lane:number,init:boolean,previousSocket:Vector3):Vector3=>{
    if(crossTrack(p.pose)===behindCross&&p.crossAge>0&&Math.abs(lane)>.06&&
        !p.down&&!p.stun&&!p.air&&p.z<=.005&&!s.freeze&&!s.paused){
      const wrapped=wrapBehind(b,s,p,pose,ball,origin,r,lane);
      // Resume the ordinary carry from the visible rebound.
      if(p.actionPhase>=.5)previousSocket.y=wrapped.y-origin.y;
      return wrapped;
    }
    // The second wrap swaps sockets above a single live bounce. Keep
    // travelling through the low while the new wrist is still opening.
    if((p.pose==='OB_Carry01_R'||p.pose==='OB_Carry01_L')&&!p.down&&!p.stun&&!p.air&&
       p.z<=.005&&!s.freeze&&!s.paused&&hand*lane>.06){
      const beat=Math.abs(p.actionPhase-.5),travel=smooth((.212-beat)/.120);
      if(beat<.216){
        centre.subVectors(ball,origin);
        const side=(centre.x*p.faceY-centre.z*p.faceX)*unit;
        const forward=(centre.x*p.faceX+centre.z*p.faceY)*unit;
        const width=hand*.50*Math.sin(Math.min(1,beat/.212)*Math.PI*.5);
        direction.set(p.faceY,0,-p.faceX);
        out.copy(ball).addScaledVector(direction,travel*(width-side)/unit);
        centre.set(p.faceX,0,p.faceY);
        out.addScaledVector(centre,travel*(.726-forward)/unit);
        out.y=Math.max(r,mix(ball.y,s.ballZ/unit,smooth((.216-beat)/.035)));
        return out;
      }
    }
    // During the upright crossover the live socket switches sides at
    // impact. Follow one path through the free part of the stroke even
    // when another player is close enough to hide the ball.
    if((p.pose==='OB_Carry11_L'||p.pose==='OB_Carry11_R')&&!s.freeze&&!s.paused){
      const t=p.actionPhase-.5,elapsed=Math.abs(t);
      if(elapsed<.225){
        const u=clamp(elapsed/.151),weight=1-smooth((elapsed-.088)/.096);
        direction.set(p.faceY,0,-p.faceX);
        centre.subVectors(ball,origin);
        const width=Math.sign(lane)*.374*Math.sin(u*Math.PI*.5);
        out.copy(ball).addScaledVector(direction,weight*(width/unit-centre.dot(direction)));
        direction.set(p.faceX,0,p.faceY);
        out.addScaledVector(direction,weight*(.49/unit-centre.dot(direction)));
        const y=Math.max(s.ballZ,r*unit);
        out.y=mix(ball.y,y/unit,1-smooth((elapsed-.155)/.07));
        return out;
      }
    }
    const route=path(s,p,pose,ball,origin,r,hand,lane,init);
    // Carry the visible rebound into the next socket, including a
    // single intervening dribble tick. Never feed back the downstroke.
    if(route!==ball&&p.actionPhase>.5022&&crossTrack(p.pose)===betweenCross&&betweenRetreat(s,p)){
      // S7 F18-24. Round the receiving shin while the ball is free.
      // Project onto the moving segment, preserving height and lane sign.
      const j=legJoint(hand),knee=pose[j+1].at;
      centre.subVectors(route,origin);
      edge.subVectors(pose[j+2].at,knee);
      delta.subVectors(centre,knee);
      delta.addScaledVector(edge,-clamp(delta.dot(edge)/Math.max(edge.lengthSq(),1e-9)));
      const space=(delta.length()-r)*unit;
      direction.set(p.faceX,0,p.faceY);
      const ahead=smooth(delta.dot(direction)*unit/.055);
      const free=smooth((gap(pose,route,origin,r)-.025)/.08);
      const arc=free*smooth((.10-space)/.09)*smooth((p.actionPhase-.5022)/.075)
        *smooth((.76-p.actionPhase)/.095);
      route.addScaledVector(direction,.076*arc*ahead/unit);
      if(p.actionPhase>.64)previousSocket.subVectors(route,origin);
    }
    // The generic forward clearance pass would push an inside bounce
    // across the shin as soon as the nearest leg changes.
    if(crossTrack(p.pose)===betweenCross||
        crossTrack(p.pose)===quickCross&&p.crossAge>0&&p.crossAge<=p.actionPhase)return route;
    if(!crossTrack(p.pose)||p.down||p.stun||p.air||p.z>.005||s.freeze||s.paused||hand*lane<.06)return route;
    for(const other of s.players)if(other.index!==p.index&&Math.hypot(other.x-p.x,other.y-p.y)<.99)return route;
    const dt=s.live-prior;
    if(init||dt<=0||dt>.025||serial!==p.actionSerial)offset.set(0,0,0);
    prior=s.live;serial=p.actionSerial;
    const space=gap(pose,ball,origin,r)-.04,free=smooth(space/.075);
    if(!free){offset.set(0,0,0);return ball;}
    centre.subVectors(route,origin);
    // Follow a single forward lane at shin height. Higher up, let the
    // leather curl out toward its own pocket around the flexed knee.
    const side=(centre.x*p.faceY-centre.z*p.faceX)*unit;
    out.copy(route);
    if(crossTrack(p.pose)===doubleCross&&p.actionPhase>.044&&p.actionPhase<.94){
      // Build the throw in front of the folded legs before the bounce.
      // Carry that depth through impact and curl back as the palm descends.
      const depth=(at:Vector3)=>(p.faceX*at.x+p.faceY*at.z)*unit;
      const crest=Math.max(depth(pose[Joint.LShin].at),depth(pose[Joint.RShin].at));
      const runway=clamp(crest+.237,.54,.621);
      const level=centre.y*unit;
      const progress=clamp(space/.318);
      const advance=Math.max(0,runway-depth(centre))*progress;
      const width=clamp(side/.32,-1,1)*.024*smooth((level-.39)/.18)*smooth((.81-level)/.21)*progress;
      out.x+=free*(p.faceX*advance+p.faceY*width)/unit;
      out.z+=free*(p.faceY*advance-p.faceX*width)/unit;
      centre.subVectors(out,origin);
    }
    const outward=clamp(side/.33,-1,1)*1.25*smooth((centre.y*unit-.34)/.26);
    direction.set(p.faceX+outward*p.faceY,0,p.faceY-outward*p.faceX).normalize();
    let shift=0;
    function clear(width:number){
      const radius=r+width*b.build+.70;
      delta.subVectors(centre,point);
      const d2=delta.lengthSq();
      if(d2>(radius+1.5)**2)return;
      const along=delta.dot(direction);
      const square=radius*radius-d2+along*along;
      if(square>0)shift=Math.max(shift,Math.sqrt(square)-along);
    }
    for(const sign of sides){
      const j=legJoint(sign),hip=pose[j].at,knee=pose[j+1].at,shoe=pose[j+2];
      for(let i=0;i<=8;i++){
        point.copy(hip).lerp(knee,i/8);clear(crossThigh[i]);
        point.copy(knee).lerp(shoe.at,i/8);clear(crossShin[i]);
      }
      for(const z of crossSole){
        point.set(0,-1.3,z).applyQuaternion(shoe.rotation).add(shoe.at);clear(3.30);
      }
    }
    if(shift)out.addScaledVector(direction,free*shift);
    // Put the ball on a continuous route around the shin. The closest
    // leg and finger can both change while the ball is leaving the hand.
    out.sub(route).sub(offset).clampLength(0,.056/unit);
    offset.add(out);
    out.copy(route).add(offset);
    if(gap(pose,out,origin,r)>.04)return out;
    offset.set(0,0,0);
    return route;
  };
}

// Brake into the first exchange on the shoe already carrying the runner.
// The shuffling leg passes only after the other sole lands. Rejoin the
// ordinary solver's real destination without advancing its pin history.
export function createCrossPost(b:Body){
  let serial=-1,post:Side|undefined,seen=-Infinity,result:Pose|undefined;
  let moving=false,land=-Infinity,duration=0;
  const pin=v(),rotation=yawPitch(),toe=v(),up=v(),target=v();
  function sole(q:Pose[number]){
    toe.set(0,0,1).applyQuaternion(q.rotation);
    up.set(0,1,0).applyQuaternion(q.rotation);
    return soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(up.y,toe.y);
  }
  const gap=(q:Pose[number])=>(q.at.y-sole(q))*b.unit;
  return (s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,hand:Side,previousDribble:boolean,
          init:boolean,dt:number):Pose=>{
    const t=p.actionPhase;
    if(init||dt<=0||dt>.045||p.down||p.stun||p.air||p.z>.005||s.paused||s.freeze||
       crossTrack(p.pose)!==doubleCross||t>.21){post=undefined;return pose;}
    if(serial!==p.actionSerial||s.live-seen>.045){
      serial=p.actionSerial;land=-Infinity;moving=false;
      const heel=pose[legJoint(hand===1?-1:1)+2],other=pose[legJoint(hand)+2];
      post=previousDribble&&t<.012&&gap(heel)<.006&&gap(other)>.012?hand===1?-1:1:undefined;
    }
    seen=s.live;
    if(!post)return pose;
    for(const other of s.players)if(other.index!==p.index&&Math.hypot(other.x-p.x,other.y-p.y)<.99){
      post=undefined;return pose;
    }
    const j=legJoint(post),shoe=pose[j+2],next=pose[legJoint(post===1?-1:1)+2];
    if(!moving){
      if(gap(next)<.006||t>.08){post=undefined;return pose;}
      if(gap(shoe)<.006){
        pin.copy(shoe.at).add(origin);rotation.copy(shoe.rotation);
        return pose;
      }
      moving=true;
    }
    if(!Number.isFinite(land)&&gap(next)<.006){
      land=s.live;
      const distance=target.copy(shoe.at).add(origin).sub(pin).setY(0).length()*b.unit;
      duration=clamp(distance/.061,5.4,7)/60;
    }
    const u=Number.isFinite(land)?clamp((s.live-land)/duration):0;
    if(u>=1||(!u&&t>.103)){post=undefined;return pose;}
    const out=result??=rest(b);
    for(let k=0;k<pose.length;k++){
      out[k].at.copy(pose[k].at);out[k].rotation.copy(pose[k].rotation);
    }
    const foot=out[j+2],phase=smooth(u);
    foot.rotation.copy(rotation).slerp(shoe.rotation,phase);
    target.copy(pin).sub(origin).lerp(shoe.at,phase);
    target.y=sole(foot)+3.1*Math.sin(Math.PI*u);
    const pole=toe.setY(0).normalize();
    const ankle=reach(out,j,pose[j].at,target,pole,hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot.rotation));
    foot.at.copy(ankle);
    return out;
  };
}
