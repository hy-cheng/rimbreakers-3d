import type { Pose } from '../../cartoonRig';
import { clamp, type Ctx } from '../ink';
import type { Point } from '../body';
import { pen } from './pen';
import type { Kit } from './styles';

export function lengths(c: Ctx,k: Kit, a: Pose, neck: Point) {
  const {path,oval} = pen(c,k);
  const {number:n,low,hair,shine,ink,line} = k;
  c.save();
  c.translate(...neck);
  const back = a.view==='back';
  const sweep = clamp(a.whip,-.32,.81) - a.lean*.19;
  const breeze = .035*Math.sin(a.tick*.36);
  c.translate(back ? -2 : -5, -12);
  c.rotate((.22 + .55*sweep + breeze)*(back?.77:1)+a.lean*.19);
  if (n === '11') {
    c.scale(back ? .89 : 1, 1);
    path('M3 -3 C-10 -8 -16 3 -15 10 Q-15 21 -23 23 Q-19 25 -15 22 Q-17 28 -21 29 Q-15 33 -9 28 Q-4 24 -4 15 Q-4 8 2 6Z',hair,line);
    path('M-20 29 Q-14 28 -11 18 Q-13 24 -18 24 Q-9 17 -11 8 L-6 5 L1 3 Q-5 11 -5 18 Q-5 29 -15 30Z',low);
    path('M-17 20 Q-14 16 -14 7 Q-13 -1 -7 -2 Q-11 1 -12 8 Q-12 15 -17 20Z',shine);
    if (k.kind==='noir'||k.kind==='cut') path('M-19 30 Q-12 27 -10 20 M-14 26 Q-9 21 -10 11','',.47,ink);
  } else if (n==='10') {
    c.translate(1,3);
    for (let i=0;i<8;i++) {
      c.translate(-1.58,3.21); c.rotate(.011);
      const w=3.9-i*.19;
      oval(0,0,w,3.35,low,line*.75);
      c.save(); c.rotate(i%2 ? .61:-.61);
      oval(-.4,-.42,w*.87,2.26,hair);
      oval(-1,-1.03,w*.45,.49,shine);
      c.restore();
    }
    path('M-1 1 Q-7 1 -8 9 L-4 6 L-5 10 Q3 8 1 2Z',hair,line*.8);
    oval(0,1.8,2.5,1.3,ink);
  } else if (n==='21') {
    for(let i=0;i<4;i++) {
      c.save(); c.rotate(.19*i-.17);
      const p='M0 -2 Q-6 6 -4 13 Q-2 22 -8 30';
      path(p,'',3.85,low);path(p,'',2.57,hair);
      c.setLineDash([1,2.42]); path(p,'',.86,shine); c.setLineDash([]);
      c.restore();
    }
  } else if (n==='24') {
    c.translate(1,-4);
    path('M3 2 C-6 -10 -16 -8 -17 5 C-18 15 -27 13 -26 4 C-35 9 -29 23 -18 21 C-7 19 -13 6 -1 6 L3 5Z',hair,line);
    path('M-29 9 Q-27 19 -18 16 C-11 14 -15 4 -6 2 L0 4 Q-10 7 -10 13 Q-14 23 -23 20 Q-29 18 -29 9Z',low);
    path('M-16 6 C-14 -4 -9 -6 -4 -2 C-10 -4 -13 1 -16 6Z',shine);
    oval(0,3,1.9,3.65,k.stripe,line*.55);
  } else if (n==='7') {
    for(let i=0;i<7;i++) {
      const x=-4-i*1.7,y=3+1.4*i+2*Math.sin(i*2.2);
      oval(x,y,5.3-.19*i,5.1-.22*i,low,line*.55);
    }
    for(let i=0;i<6;i++) {
      const x=-4-i*1.7,y=1+1.4*i+2*Math.sin(i*2.2);
      oval(x,y,5-.19*i,4.35-.22*i,hair);
      if(i%2)oval(x-1.1,y-2,1.8,.72,shine);
    }
  }
  c.restore();
}

function eyes(c: Ctx, k: Kit, profile: boolean, blink: boolean, effort: boolean) {
  const {path,oval,line} = pen(c,k);
  const {kind:t, ink} = k;
  const pale = '#fffdf2', dot = t==='sticker'||t==='flat'||t==='strip';
  const tall = t==='rubber'||t==='swing'||t==='round';
  const sharp = t==='cut'||t==='print'||t==='noir';
  const inked = t==='ink'||t==='brush';
  c.save();
  c.translate(profile ? 4.7 : 1.15,-9.7);
  for (const side of (profile ? [-1] : [-1,1])) {
    c.save(); c.translate(profile ? -.6 : side*3, .12*side);
    const far = side>0 && !profile;
    c.scale(far?.87:1,1);
    if (blink) {
      path('M-2 0 Q0 1 2 0','',.8,ink);
    } else if (dot) {
      oval(.7,0,t==='strip'?.64:1.02,t==='strip'?1.72:1.31,ink);
    } else if (sharp) {
      c.scale(-side,1);
      path('M-2.62 -1.54 L2.4 -.04 Q.61 2.45 -1.57 .81Z',pale,.27);
      oval(-side*.57,.1,.65,.92,ink);
    } else if(t==='pixel') {
      c.fillStyle=pale; c.fillRect(-1.8,-1,3.7,2.8); c.fillStyle=ink; c.fillRect(.2,-1,1.42,2.8);
    } else {
      const h=tall?3.12:1.85, w=tall?2.46:inked?2.12:1.95;
      oval(0,0,w,h,pale,t==='rubber'?.69:.39);
      oval(tall?.96:.58,.03,tall?1.13:.69,tall?1.89:.86,ink);
      if(t==='rubber')path('M1 -.5 L.06 -1.6 L-.3 -.12Z',pale);
    }
    if (t!=='rubber') {
      c.scale(-side,1);c.translate(.2,tall?-3.34:inked?-2.3:-2.02);
      if (sharp||t==='ink'||effort) path('M-2.96 -1.01 Q-1.96 -2.28 -.11 -.89 L2.76 .74 L1.74 1.42Z',ink);
      else path('M-2.14 .34 Q-.53 -1.45 1.63 -.28','',dot?.55:.86);
    }
    c.restore();
  }
  if (t==='strip'||t==='ink') {
    c.translate(profile?1.69:0,.25); c.scale(t==='strip'?1.22:1,1);
    path('M.26 -.2 Q1.84 -.42 3 .63 Q4.14 2.68 1.55 2.72 Q-.19 2.77 -.59 1.74',k.skin,.52);
    path('M-.28 1.83 Q1.4 2.62 3.16 1.66 Q2.53 3.4 -.28 1.83Z',k.shade);
    line(1.14,.32,2,.57,k.light,.46);
  } else if(!dot) {
    if(sharp)path('M.42 -.37 L1.81 1.36 L.44 1.86',k.shade,.34);
    else oval(1,1.5,.87,.63,k.shade);
  }
  if(t==='round'||t==='strip'){
    oval(-4.4,2,1.72,.92,'rgba(200,58,36,.29)');
    if(!profile)oval(3.5,1.9,1.13,.75,'rgba(200,58,36,.24)');
  }
  c.translate(profile?-1.53:.03,3.62);
  if (effort && !sharp) oval(.5,.7,1.11,1.35,ink);
  else if (tall) {
    path('M-1.95 -.25 Q.1 .25 2.13 -.45 Q1.36 3.95 -1.95 -.25Z',ink,.46);
    line(-.89,.12,1.22,.05,pale,.58);
  } else if (sharp||t==='sticker') line(0,.46,2.1,.47,ink,.56);
  else path('M-1.87 -.24 Q-.7 1.74 2.47 .31','',.63);
  c.restore();
}

export function portrait(c: Ctx, k: Kit, a: Pose, neck: Point) {
  const {path,oval,line}=pen(c,k);
  const {kind:t,number:n,skin,shade,low,hair,shine,line:w}=k;
  const back=a.view==='back', side=a.view==='side';
  const sharp=t==='cut'||t==='noir'||t==='print';
  const round=t==='round'||t==='swing'||t==='rubber'||t==='sticker';
  c.save();
  c.translate(...neck); c.rotate(.35*a.lean + a.tilt);
  c.scale(k.head,k.head);
  const bob = n==='8';
  if (bob) {
    path('M-10 -9 Q-12 -19 0 -19 Q10 -19 9 -9 L10 -4 Q5 3 -13 -3Z',low,w);
  }
  if(n==='21') {
    oval(-5.4,-18.6,6.5,4.56,hair,w);
    path('M-10 -16 Q-9 -24 -3 -21 M-11 -19 L-7 -16 M-6 -15 L-9 -21','',1.15,low);
    oval(-6.8,-21,2,.74,shine);
  }
  if(!back) {
    const shape=sharp ? 'M-7 -7 Q-11 -18 0 -18 Q6 -18 7 -11 L8 -7 L6 -4 L3 -.9 L-3 -3Z'
      : round ? 'M-7 -7 C-12 -20 8 -23 7 -10 C11 -3 3 1 -3 -2 Q-7 -4 -7 -7Z'
      : 'M-7 -6 Q-10 -17 -1 -18 Q7 -19 7 -10 L7.5 -6 Q7 -1 3 -.94 Q-2 -1 -7 -6Z';
    path(shape,skin,w);
    path('M-6.7 -9 Q-4 -3 5 -2.42 Q2 -.66 -2 -2.6 Q-6 -4 -6.7 -9Z',shade);
    if (side&&t!=='ink'&&t!=='strip') path('M6.4 -10.2 L9.05 -7.43 Q8.2 -6.68 6.91 -6.84',skin,w*.76);
    if (t==='brush') {
      path('M-5 -11 Q-3 -14 3 -14 L-.2 -10 L-4 -7Z',k.light);
      path('M-5 -5 L-2 -8 L1 -5 Q-2 -3 -5 -5Z',shade);
    }
    eyes(c,k,side,a.mood==='blink',a.mood==='shock'||a.action==='stun'||a.mood==='roar');
  } else {
    path('M-8 -7 Q-11 -19 0 -19 Q10 -19 8 -8 Q7 -1 1 -1.3 Q-7 -1 -8 -7Z',hair,w);
    path('M-8 -8 Q-4 -3 8 -8 Q6 -1 -1 -1 Q-7 -2 -8 -8Z',low);
    if (!bob) path('M-6 -6 Q-2 -5 3 -13 L1 -8 Q5 -9 7 -14 Q4 -5 -3 -4Z',low);
  }
  if (!back || a.quarter) {
    oval(side?-4.86:-6.4,-7.48,2,2.26,skin,w*.69);
    oval(side?-4.64:-6.12,-7.48,.94,1.08,shade);
    if(n==='7'||n==='21'||n==='24')oval(side?-5:-6.2,-5.4,.96,.96,k.stripe,w*.41);
  }
  if (n==='7') {
    path('M-10 -11 Q-9 -20 0 -20 Q6 -20 8 -14 Q-1 -15 -7 -9 L-14 -9Z','#29735e',w);
    path('M-10 -12 L-16 -10 Q-16 -8 -8 -9 L-5 -12Z','#153844',w*.6);
    if(!back) path('M1 -14 Q4 -17 6 -14 L5 -13Z',low);
    path('M-8 -13 Q-6 -19 1 -19 Q-5 -18 -5 -14Z','#65a384');
  } else if (n==='11') {
    path('M-9 -6 Q-11 -21 .2 -19 C7 -21 5 -13 12 -15 Q10 -9 5 -12 L1 -16 Q-4 -16 -6 -8Z',hair,w);
    path('M-6 -14 Q-.1 -20 4 -17 Q7 -13 10 -14 Q7 -11 3 -15 Q.6 -17 -6 -14Z',shine);
    for(let i=0;i<4;i++) oval(-7.8+1.39*i,-10.8-1.89*i,1.44,1.52,hair,w*.51);
  } else if (n==='10') {
    path('M-8 -8 Q-12 -14 -6 -18 L-8 -22 Q-2 -21 1 -18 Q5 -20 4 -23 Q10 -20 6 -16 L10 -16 Q9 -13 4 -13 L-.8 -16 L-1.7 -12 L-5 -15Z',hair,w);
    path('M-8 -11 Q-8 -19 -1 -18 L-4 -17 Q-5 -15 -8 -11Z',shine);
    if(t==='pixel'){line(-5,-6,-4,-6,low,.59);line(4,-6,5,-6,low,.59);}
  } else if (n==='21') {
    path('M-7 -8 Q-12 -18 -2 -19 Q6 -21 8 -14 Q2 -17 -7 -8Z',low,w*.8);
    for(let i=0;i<4;i++){
      c.save(); c.translate(i*1.85,-i*.72);
      path('M-8 -11 Q-5 -17 -3 -16','',1.21,i%2?shine:hair); c.restore();
    }
  } else if(bob) {
    if(back) path('M-9 -8 Q-6 -14 4 -12 Q9 -11 11 -4 Q2 -.6 -11 -4Z',hair,w*.68);
    path('M-6 -7 Q-6 -2 -13 -4 Q-10 -6 -10 -11 Q-9 -20 0 -20 Q6 -20 9 -13.5 L4 -13.5 L2 -16 L2 -13.5 L-3 -13 L-4 -16Z',hair,w);
    path('M-9 -8 Q-8 -19 .5 -19 Q-4 -18 -6 -13Z',shine);
  } else {
    path('M-7 -7 Q-11 -15 -5 -18 Q1 -22 7 -16 Q2 -17 -1 -12 L-3 -14Z',hair,w);
    path('M-8 -11 Q-5 -20 3 -17 Q-3 -17 -8 -11Z',shine);
    if(t==='strip') path('M-3 -17 Q-8 -26 -14 -20 M-7 -17 Q-15 -22 -15 -16','',.86);
  }
  c.restore();
}
