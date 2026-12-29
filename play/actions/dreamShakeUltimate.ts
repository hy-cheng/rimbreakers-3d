import {armJoint,armLength,foreLength,hipY,kneeY,ankleY,Joint as J,legJoint,smooth,v} from '../../toon/mesh';
import {along,grip,reach,rest,torso,yawPitch} from '../../toon/rig';
import {sides,type Body,type Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {gameBallRadius} from '../size';

// Unassigned Ultimate study. One continuous 60 Hz clock in rim space (+Z).
// Capture tt-7604537181977316626 F39-96 and F103-130. The release is
// obscured in the capture, so the underhand finish is authored here.
export const shakeTiming={plant:82,lift:96,release:111,land:130,end:154} as const;
// Median of three attacker samples at F99,101,...,127 in motion-attacker.npz.
// Projected pelvis-to-chest angle, signed ankle spacing and wrist height
// relative to pelvis in torso lengths. Only map spacing during the step.
const lean=[3,8,17,25,34,42,47,52,55,47,36,28,22,17,14];
const spacing=[110,117,119,121,105,67,24,-29,-85,-125,-143,-145,-142,-135,-112];
const wrist=[.51,.18,-.05,-.11,-.14,-.09,-.21,-.33,-.38,-.46,-.28,0,.14,.15,.09];
function sample(track:number[],tick:number){
  const i=Math.max(0,Math.min(track.length-1,(tick-62)/2)),a=Math.floor(i);
  return track[a]+(track[Math.min(a+1,track.length-1)]-track[a])*(i-a);
}
export function dreamShakeUltimate(b:Body,t:number,hand:Side=-1){
  const pose=rest(b),m=-hand,r=gameBallRadius/b.unit;
  const ease=(a:number,z:number)=>smooth((t-a)/(z-a));
  // The forward shoe lands before the scoop peaks. Keep the toe down
  // through the sell, then draw the free foot around the pivot.
  const stride=ease(0,11),lunge=ease(1,14)-ease(18,34);
  const fake=ease(2,15)-ease(18,31),back=ease(19,36),turn=ease(36,60);
  const show=ease(46,59)-ease(62,75),load=ease(23,34)-ease(37,54);
  const step=(121-sample(spacing,Math.max(68,Math.min(t,82))))/264,duck=ease(65,79)-ease(83,96);
  const drive=ease(81,97),land=ease(124,136),settle=ease(136,154);
  const air=Math.max(0,1-((t-113)/17)**2);
  const x=-3+15*lunge-5*back+11*turn-8*step-3*drive+2*land;
  const z=-5+6*lunge-6*load+3*turn+16*drive+13*ease(95,131);
  const y=40+9*fake+6*show-7*load-7*duck+15*drive+19*air-19*land+10*settle;
  const hip=v(m*x,y,z);
  const yaw=1.12+1.54*back-2.52*turn-.95*step+.55*drive+.26*land;
  const fold=ease(61,67)-ease(86,95);
  const pitch=fold*sample(lean,t)*Math.PI/180+(1-fold)*(.26-.24*(fake+show)+.21*load+.42*duck-.32*drive+.43*land-.28*settle);
  const pelvis=yawPitch(m*yaw,pitch*.42);
  const ribs=yawPitch(m*(1.12+1.64*ease(19,34)-2.72*ease(34,58)-1.04*step+.72*drive+.28*land),
    pitch,m*(.14*load-.24*duck-.12*drive+.12*land));
  const gaze=yawPitch(m*(.85+1.22*ease(17,35)-2.07*ease(33,61)-.44*step+.44*drive),
    .07-.24*(fake+show)+.13*duck-.35*drive+.35*land);
  const feet=sides.map(side=>{
    const pivot=side===hand,angle=m*(pivot?.63*yaw-.12:yaw+.15);
    const roll=pivot?.13+.39*lunge+.36*(ease(33,45)-ease(45,60))+.78*drive-.85*land:
      .09+.94*ease(87,100)-.98*land;
    const lift=pivot?10*(ease(95,110)-ease(112,132)):
      6*Math.sin(Math.PI*stride)+10*Math.sin(Math.PI*back)+9*Math.sin(Math.PI*turn)+10*Math.sin(Math.PI*step);
    const toe=pivot?v(-8,0,0):v(9-32*back+41*turn-20*step,0,-9-4*back+16*turn+22*step-10*Math.sin(Math.PI*Math.max(0,Math.min(1,(t-36)/24)))**2);
    if(!pivot){
      toe.x+=30*stride*(1-back);
      toe.z+=19*stride*(1-back);
    }
    const travel=pivot?ease(95,130):ease(96,130);
    toe.lerp(v(pivot?-17:3,0,pivot?30:39),travel);toe.x*=m;
    const front=v(Math.sin(angle),0,Math.cos(angle));
    const ankle=toe.addScaledVector(front,-(7.36*Math.cos(roll)-ankleY*Math.sin(roll)));
    ankle.y=soleHeight(roll)+lift+19*air;
    const offset=v(side*b.hip,0,0).applyQuaternion(pelvis);
    const d=ankle.clone().sub(hip).sub(offset);
    hip.y=Math.min(hip.y,ankle.y-offset.y+Math.sqrt(Math.max(0,(hipY-ankleY-.1)**2-d.x*d.x-d.z*d.z)));
    return {side,ankle,offset,front,angle,roll};
  });
  torso(pose,hip,pelvis,ribs,gaze);
  for(const {side,ankle,offset,front,angle,roll} of feet){
    const j=legJoint(side);
    pose[j+2].at.copy(reach(pose,j,hip.clone().add(offset),ankle,front,hipY-kneeY,kneeY-ankleY,v(front.z,0,-front.x)));
    pose[j+2].rotation.copy(yawPitch(angle,roll));
  }
  // Carry below the contest, peel the guide hand away, then lift with
  // the palm underneath. The ball belongs to flight after release.
  // Olajuwon vs Robinson F37-49 (dreamshake-olajuwon.gif): protect
  // the ball as the defender jumps, then extend beyond his hip.
  const sweep=ease(66,82),scoop=ease(85,99),extend=ease(88,120)/smooth(23/32);
  const recover=ease(115,143),high=fake+show;
  const ball=along(pose[J.Chest],m*(4-4*high-12*sweep-6*extend),
    -11+35*high-3*load+12*scoop+25*extend,18-4*(ease(67,80)-ease(84,98))+6*scoop+2*extend);
  const carry=ease(63,72)-ease(82,92);
  ball.y+=carry*(hip.y+17*sample(wrist,t)+r*.6-ball.y);
  // Sell a one-handed scoop with the palm under the ball. Build the
  // socket out from the shoulder so both rigs retain the same extension.
  const palmUp=v(0,1,0).applyQuaternion(ribs);
  const forward=v(0,0,1).applyQuaternion(ribs);
  const offer=along(pose[J.Chest],hand*(b.shoulder+3),15.3,25.75)
    .addScaledVector(palmUp,r+1).addScaledVector(forward,3.74);
  ball.lerp(offer,fake);
  for(const side of sides){
    const j=armJoint(side),root=along(pose[J.Chest],side*b.shoulder,5.3);
    const guide=side!==hand,free=guide?ease(84,99):recover;
    const normal=v(-side,.18*high,.42).normalize();
    if(!guide)normal.lerp(v(0,1,0),scoop+fake).normalize();
    normal.applyQuaternion(ribs);
    const fingers=v(0,.4*high-.15+.38*extend,1).applyQuaternion(ribs).projectOnPlane(normal).normalize();
    const target=ball.clone().addScaledVector(normal,-r-1).addScaledVector(fingers,-3.74);
    if(guide)target.lerp(along(pose[J.Chest],side*21,-4,8),ease(1,11)-ease(22,31));
    target.lerp(along(pose[J.Chest],side*(17-4*recover),-4-14*recover,9-5*recover),free);
    const wrist=reach(pose,j,root,target,v(side*.7,-1,-.45).applyQuaternion(ribs),
      armLength,foreLength,v(1,0,0).applyQuaternion(ribs));
    grip(pose,j,wrist,fingers,normal,.23,.74,free===0&&(!guide||t<2||t>=31)&&t<=shakeTiming.release?{center:ball,radius:r}:undefined);
  }
  return {pose,ball:t<=shakeTiming.release?ball:undefined};
}
