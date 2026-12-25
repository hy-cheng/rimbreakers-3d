import type { Phrase, Reach } from './score';

// One accelerating push, KakaFull C06 F0–12 at 30 Hz. Start on the ball
// foot, pass the low at F6, unload at F8 and receive on the other foot
// from F9. The ball returns to the same hand while the free arm trails.
// Begin blending into the moving stride on that new support, never loop.
// Let the free elbow come through first. The wrist trails outside the hip.
// handleTurn already supplies the shoulder wind and the grip owns the ball.
export const driveEntry: Phrase = {
  lead: 'hand',
  keys: [
    [0,       0, 0,    0, undefined, [  0, [ .45,-.77, .46], [-.10, .13, .99]]],
    [2/12,    0, 0,    0, undefined, [.71, [ .52,-.77, .37], [ .04,-.34, .94]]],
    [4/12,  3.2, 0, -.95, undefined, [.90, [ .54,-.84, .03], [ .26,-.67, .70]]],
    [6/12,  5.9, 0, -1.9, undefined, [.96, [ .55,-.80,-.23], [ .28,-.87, .40]]],
    [7/12,  5.6, 0, -1.8, undefined, [.97, [ .51,-.78,-.36], [ .24,-.96, .17]]],
    [8/12,  3.4, 0, -1.2, undefined, [.97, [ .53,-.70,-.48], [ .27,-.96,-.04]]],
    [9/12,   .7, 0,  -.2, undefined, [.97, [ .48,-.66,-.58], [ .25,-.95,-.19]]],
    [19/24,   0, 0,    0, undefined, [.97, [ .45,-.66,-.60], [ .21,-.94,-.26]]],
    [11/12,   0, 0,    0, undefined, [.94, [ .39,-.65,-.65], [ .14,-.96,-.24]]],
    [1,       0, 0,    0, undefined, [.89, [ .36,-.70,-.62], [ .10,-.99,-.05]]],
  ],
};

// Use the free arm's strideKey clock, from its own shoe strike to the
// next. The elbow starts forward before the forearm folds over the other
// strike. Leave the ongoing torso motion to the stride and bounce clocks.
const trail: Reach = [.82, [.36,-.57,-.74], [.06,-.99,.13]];
export const steadyDrive: Phrase = {
  lead: 'hand',
  keys: [
    [0,   0, 0, 0, undefined, trail],
    [.11, 0, 0, 0, undefined, [.80, [ .38,-.78,-.50], [ .03,-.86, .51]]],
    [.23, 0, 0, 0, undefined, [.78, [ .42,-.90,-.14], [-.10,-.32, .94]]],
    [.36, 0, 0, 0, undefined, [.81, [ .43,-.89, .13], [-.26, .31, .91]]],
    [.46, 0, 0, 0, undefined, [.84, [ .37,-.88, .30], [-.36, .55, .75]]],
    [.54, 0, 0, 0, undefined, [.84, [ .34,-.92, .20], [-.38, .59, .71]]],
    [.66, 0, 0, 0, undefined, [.79, [ .35,-.94,-.04], [-.26, .17, .95]]],
    [.79, 0, 0, 0, undefined, [.78, [ .42,-.81,-.41], [-.08,-.55, .83]]],
    [.92, 0, 0, 0, undefined, [.81, [ .40,-.57,-.72], [ .04,-.95, .32]]],
    [1,   0, 0, 0, undefined, trail],
  ],
};


// Straight running dribble, KakaFull C06 (X27), stable body solve at 30 Hz.
// Grounded pelvis axes for trunk pitch, yaw, bank (degrees) and leading
// reach. The last six values are the free arm in the moving chest frame.
// The body changes direction after F12. Never cycle that brake or wrap.
import type { PlayerState } from '../../../../src/sim/types';
import type { Side } from '../../../../src/render/toon/roster';

const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a:number,b:number,w:number)=>a+(b-a)*w;
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x));

const c06=[
  [35.9, 21.5, -1.9, 92.8, 0.146, -0.828, 0.541, 0.483, -0.75, 0.451, -0.15, 0.018, 0.988],
  [39.0, 12.6, -3.2, 75.7, 0.0, -0.9, 0.436, 0.469, -0.778, 0.418, -0.113, -0.218, 0.969],
  [41.8, 2.5, -4.3, 53.6, -0.104, -0.932, 0.348, 0.439, -0.823, 0.359, -0.008, -0.473, 0.881],
  [42.6, -10.9, -5.3, 26.4, -0.191, -0.945, 0.266, 0.362, -0.9, 0.241, 0.105, -0.695, 0.712],
  [42.2, -19.7, -6.6, 10.5, -0.217, -0.95, 0.223, 0.314, -0.907, 0.28, 0.172, -0.817, 0.551],
  [43.7, -24.2, -6.0, 5.5, -0.182, -0.962, 0.202, 0.363, -0.895, 0.261, 0.219, -0.845, 0.487],
  [44.2, -38.9, -8.8, 4.6, -0.131, -0.973, 0.192, 0.496, -0.862, 0.104, 0.245, -0.878, 0.412],
  [44.2, -46.7, -12.4, 11.2, -0.053, -0.98, 0.192, 0.618, -0.775, -0.132, 0.314, -0.92, 0.235],
  [43.5, -45.2, -13.9, 23.5, 0.046, -0.984, 0.171, 0.68, -0.711, -0.181, 0.436, -0.9, 0.019],
  [41.3, -33.7, -9.1, 35.1, 0.136, -0.978, 0.156, 0.683, -0.67, -0.291, 0.495, -0.851, -0.178],
  [38.5, -26.8, -2.4, 47.1, 0.186, -0.963, 0.195, 0.533, -0.719, -0.446, 0.37, -0.843, -0.389],
  [35.4, -27.2, 1.8, 64.7, 0.237, -0.938, 0.253, 0.388, -0.767, -0.512, 0.208, -0.838, -0.505],
  [33.5, -27.6, 4.2, 86.6, 0.355, -0.891, 0.281, 0.351, -0.782, -0.515, 0.153, -0.847, -0.509],
];
const radians=Math.PI/180;
const fromFilm=(frame:number,index:number)=>{
  const t=clamp(frame,0,12),i=Math.min(11,Math.floor(t));
  return mix(c06[i][index],c06[i+1][index],t-i);
};

// Register each push to the actual low, including across a serial change.
// A foot strike and a leather return can legitimately be out of phase.
export function openStroke(players:readonly PlayerState[],p:PlayerState,hand:Side,mps:number,
    along:number,turn:number,lane:number,bounceHeight:number,velocity:number,exit:number,
    phase:number,settled:number){
  if(mps<.35||along<.3||Math.abs(turn)>1.22||lane*hand<.31||exit<=.16)return;
  let room=1;
  for(const other of players){
    if(other===p)continue;
    const gap=Math.hypot(other.x-p.x,other.y-p.y);
    room=Math.min(room,smooth((gap-(other.team===p.team?1.02:1.35))/.6));
  }
  const running=smooth((mps-2.35)/.65);
  // Use one continuous angle for the detached hand. Stop steering the
  // shoulder and elbow as soon as the run turns away from its lane.
  const angle=Math.max(Math.abs(turn),Math.acos(clamp(along,-1,1)));
  const weight=room*smooth((mps-.35)/.9)*smooth((1.22-angle)/.75)*
    smooth((hand*lane-.31)/.045)*smooth((exit-.16)/.12);
  if(weight<.0001)return;
  const reach=weight*running*smooth((.73-angle)/.27);
  const stride=reach*settled;
  const u=clamp((bounceHeight-.14)/.87),frame=6+(velocity>0?6:-6)*u;
  const follow=1-smooth((u-.42)/.54);
  const push=fromFilm(frame,0)-mix(c06[0][0],c06[12][0],frame/12);
  // F0–7 on the pressing foot. F8 unresolved. F9–12 over the new shoe.
  // Read this motion from the free shoe's stride, not a second bounce.
  const step=(phase/(Math.PI*2)+(hand>0?.5:0)+1)%1;
  const trail=(step<.32?step+1:step)-.5;
  const freeFrame=18*trail;
  const off=stride*smooth(freeFrame/5)*smooth((12-freeFrame)/4);
  return {hand,weight,mps,running,stride,frame,follow,freeFrame,off,
    reach, elbow:fromFilm(frame,3)*radians,
    extent:fromFilm(frame,6), lateral:fromFilm(frame,4), depth:fromFilm(frame,5),
    tip:stride*follow*push*.34*radians,
    wind:stride*hand*follow*fromFilm(frame,1)*.14*radians,
    bank:stride*hand*follow*fromFilm(frame,2)*.2*radians};
}
export type Stroke=NonNullable<ReturnType<typeof openStroke>>;

// F3–6 far wrist is hidden or uncertain. Keep the established free
// swing underneath and let the measured elbow lead the trail at F7–10.
export function freeSweep(c:Stroke){
  const t=c.freeFrame;
  return {weight:c.off*mix(.18,.46,smooth((t-5)/3)),
    arm:[-c.hand*fromFilm(t,7),fromFilm(t,8),fromFilm(t,9)],
    fore:[-c.hand*fromFilm(t,10),fromFilm(t,11),fromFilm(t,12)]};
}


// Ease a sudden change of facing into the high pocket over the following
// two samples. The palm and ball turn together with their vertical path intact. A true hand transfer, cut or release starts from its own clock.
export function createHighPocket(){
  let last=0,side=0,previous=0,prior=0;
  return (active:boolean,dt:number,hand:Side,angle:number,level:number,travel:number)=>{
    const change=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));
    const same=active&&side===hand&&dt>0&&dt<.036&&Math.abs(change)<.51;
    last=angle;
    side=active?hand:0;
    if(!same){previous=prior=0;return 0;}
    const impulse=change*smooth((Math.abs(change)/dt-10)/3)*
      (1-smooth((Math.abs(travel)-.03)/.18))*smooth((level-.94)/.055);
    const result=-clamp(.64*impulse+.34*previous+.10*prior,-.19,.19)*smooth((level-.77)/.13);
    prior=previous;
    previous=impulse;
    return result;
  };
}
