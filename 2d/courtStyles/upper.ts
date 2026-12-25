import type { Pose } from '../../cartoonRig';
import type { Point } from '../body';
import type { Ctx } from '../ink';
import { clamp } from '../ink';
import type { ArmDrawing, Grip } from './bridge';
import { pen } from './pen';
import { blend, type Kit } from './styles';
import { stridePelvis } from '../strideFlow';

// The arm keeps one silhouette. Paint the two tapered masses into a shared
// contour, then carry the underside shadow through the point of the elbow.
function limb(c: Ctx, a: Point, b: Point, start: number, end: number, swell: number, curve: number) {
  const dx = b[0]-a[0], dy = b[1]-a[1], h=Math.max(.01,Math.hypot(dx,dy));
  c.save(); c.translate(...a); c.rotate(Math.atan2(dy,dx)-Math.PI*.5);
  c.moveTo(-start,0);
  c.bezierCurveTo(-start,-1.31*start,start,-1.31*start,start,0);
  c.bezierCurveTo(start+swell+curve,h*.24,end+curve,h*.72,end,h);
  c.bezierCurveTo(end,h+end*1.31,-end,h+end*1.31,-end,h);
  c.bezierCurveTo(-end+curve,h*.72,-start-swell+curve,h*.24,-start,0);
  c.closePath(); c.restore();
}

function hand(c: Ctx,k: Kit, x:number,y:number,angle:number,length:number, closed:boolean,far:boolean) {
  const {path,line}=pen(c,k);
  const {ink,skin,shade,kind,number}=k;
  const w=k.line*.77;
  const wrist=number==='11'||number==='10'||number==='21';
  c.save(); c.translate(x,y); c.rotate(angle);
  const scale=k.heft*(kind==='rubber'?1.17:1);
  c.scale(Math.max(.6,length/6.55),far?-scale:scale);
  if(closed) {
    path('M-.4 -1.81 L2.2 -2.9 Q5.8 -3.5 6.3 -1.75 L6.12 .72 Q5.88 2.78 4.16 2.9 L-.6 1.7Z',skin,w);
    path('M.8 1.2 Q5.9 2.81 6.25 -.8 Q6.6 3.5 2.7 2.37Z',shade);
    path('M1.1 -1.6 L3.7 -1.24 L3.6 .44 M4.9 -1.88 L4.99 -.51','',w*.62);
  } else {
    path('M-.66 -1.85 L1.45 -2.33 L2.7 -3.6 Q3.82 -4.78 4.25 -3.98 Q4.55 -3.55 3.34 -2.23 L5.99 -2.76 Q7.19 -2.71 6.54 -1.75 L4.44 -.98 L6.7 -1.18 Q7.54 -.98 6.92 -.17 L4.68 .48 L6.4 .57 Q7.45 1.26 6.08 1.67 L4.19 1.74 Q5.88 2.83 4.45 2.93 L1.58 2.33 L-.58 1.8Z',skin,w*.83);
    path('M.4 .52 L3.54 1.13 L5.66 .88 L4.11 1.54 L4.8 2.41 L1.41 1.9Z',shade);
  }
  if(wrist) {
    line(-.29,-1.94,-.29,1.94,ink,2.18);
    line(-.29,-1.86,-.29,1.86,number==='11'?k.shoe:k.stripe,1.53);
  }
  c.restore();
}

export function sleeve(c: Ctx,k: Kit, a: Pose, side: number, fit: ArmDrawing, grip?: Grip) {
  const {arm,shoulder,roll}=fit;
  const {kind:t,skin,shade,light,line,ink,number:n}=k;
  const [x,y,wx,wy]=arm;
  const elbow: Point=[x,y], cuff: Point=grip?.cuff??[wx,wy];
  const far=side>0;
  const right = side*a.dir===(a.view==='back'&&!a.profileSleeve ? 1 : -1);
  const covering=(!right&&n==='8')||(right&&n==='24');
  const amt=1+Number(n==='21')*.15;
  const build=k.heft*amt*(far?.965:1);
  const angular=t==='cut'||t==='noir'||t==='pixel';
  const end=t==='rubber' ? .81:angular?.88:1.08;
  const w=2.44*build,tip=1.78*build,arc=t==='rubber'?.84:0;
  const contour=(inset:number)=>{
    c.beginPath();
    limb(c,shoulder,elbow,(3.28+.25*end)*build+inset,w+inset,end,arc);
    limb(c,elbow,cuff,w+inset,tip+inset,end*.78,-arc);
  };
  c.save();
  contour(line*.73);
  c.fillStyle=ink;c.fill();
  contour(0);
  c.fillStyle=shade;
  c.fill(); c.save(); c.clip();
  const depth=t==='flat'?.48:t==='print'?.55:angular?1.49:1.04;
  // Cast the shadow across the bent silhouette, with a single source of light.
  c.save(); c.translate(-k.key*depth, -depth);
  contour(-.15);
  c.restore();
  c.fillStyle=far ? blend(skin,shade,.19) : skin;
  c.fill();
  if(angular||t==='brush'||t==='ink') {
    const p=pen(c,k);
    const dx=x-shoulder[0],dy=y-shoulder[1];
    c.save();c.translate(...shoulder);c.rotate(Math.atan2(dy,dx)-Math.PI*.5);
    p.path('M-2.54 .62 Q-2.7 -2.66 .4 -2.72 L1.2 -2.22 Q-1.18 -1.85 -2.54 2.51Z',light);
    if(t==='brush') p.path('M-2.7 2 Q-.5 .5 2.9 .1 Q1.7 2.65 0 4.65 L-2.31 8.6Z',blend(light,skin,.5));
    if(t==='ink')p.path('M-1.9 5 L-.8 4 M-1.76 6.63 L-.13 5','',.26,shade);
    c.restore();
  }
  if(covering) {
    c.beginPath();
    const hue=n==='8'?'#26765a':'#202c5b';
    limb(c,elbow,cuff,w+.7,tip+.2,end+1,-arc);
    if(n==='24')limb(c,shoulder,elbow,4*build,w+.8,end,arc);
    c.fillStyle=hue;c.fill();
    const reach=Math.hypot(cuff[0]-x,cuff[1]-y);
    const u=reach>.01?.87:0;
    const p=pen(c,k);
    p.line(x-.75,y, x+u*(cuff[0]-x)-.75,y+u*(cuff[1]-y),blend(hue,light,.32),.66);
  }
  c.restore();
  if (t==='noir') {
    c.fillStyle=ink;
    for(let j=0;j<4;j++){const u=.12*j; c.fillRect(x+(shoulder[0]-x)*u-.3,y+(shoulder[1]-y)*u,.57,.57);}
  }
  const angle=grip ? Math.atan2(grip.tip[1]-cuff[1],grip.tip[0]-cuff[0]) : Math.atan2(wy-y,wx-x)+roll;
  hand(c,k,...cuff,angle,grip?Math.hypot(grip.tip[0]-cuff[0],grip.tip[1]-cuff[1]):5.9,arm[4]==='fist',far);
  c.restore();
}

export function shirt(c: Ctx,k: Kit,a: Pose,neck: Point) {
  const {jersey,trim,stripe,kind:t,line:w,fold}=k;
  const {path,oval,line}=pen(c,k);
  const back=a.view==='back',profile=a.view==='side';
  const dx=stridePelvis(a)?.shift??0;
  const h=Math.hypot(neck[0]-dx,neck[1]-a.hip);
  const width=k.heft*clamp(a.twist,profile?.63:.78,1.14);
  c.save(); c.translate(dx,a.hip); c.rotate(Math.atan2(neck[0]-dx,a.hip-neck[1]));
  c.scale(width,clamp(h/28,.72,1.16));
  const angular=t==='cut'||t==='noir';
  const jerseyPath=angular
    ? 'M-9.9 1 L-7.96 -7 L-10.81 -23 L-4 -27 L4 -27 L10.81 -23 L9.3 -8 L10.19 .3 L0 1.7Z'
    : 'M-10 .9 Q-11 -.13 -8.41 -5.3 Q-10.1 -9.4 -10.5 -22 Q-7.5 -27 -3.5 -26.8 L3.5 -26.8 Q8 -26.4 10.1 -22 Q11 -14 8.6 -6 Q11 -.42 10 .77 Q1 2.25 -10 .9Z';
  path(jerseyPath,jersey,w);
  path('M-9.6 -14 L-5.78 -5.18 L4 -7.2 L-1.27 -4 L6.38 -4.87 Q4 -.8 -9.63 .61 L-8 -6Z',fold);
  if(t!=='flat'&&t!=='sticker') path('M-8.6 -23 Q-5.4 -27 -2 -26.22 L-3.7 -24 L-7.4 -20Z',stripe);
  for(const side of (profile?[-1]:[-1,1])){
    c.save();c.scale(side,1);
    if(profile)c.translate(-6,0);
    path('M7.31 -23 L10 -21 L9.63 -12 L8.38 -6 L9.73 .36 L6.8 .74 L6 -6Z',trim);
    path('M6.43 -20 Q6.18 -14 5.29 -6 L6.19 .51 L7.11 .51 L6.47 -5.7 L7.66 -20Z',stripe);
    c.restore();
  }
  const collar = back ? 'M-4 -26 Q0 -23.3 4 -26' : 'M-5 -26 Q-4 -24.2 .46 -21.43 Q4 -23.49 5 -26';
  path(collar,back?trim:k.shade,2.8,trim);path(collar,'',1.23,stripe);
  if(t==='brush'||t==='ink') {
    line(-5,-2.4,2.3,-4.34,fold,.67); line(2,-3.83,4,-5.88,fold,.72);
  } else if(t==='noir') {
    for(let i=0;i<5;i++)for(let j=0;j<6-i;j++)oval(-5+j*1.32+i*.42,-3-i*1.25,.35,.35,trim);
  }
  c.restore();
  c.save();c.translate(...neck);c.rotate(a.lean);
  path('M-3.41 -5 L-3.94 1.6 Q-.54 5.36 3.88 1.25 L3.14 -5Z',k.skin,w*.66);
  path('M-3.28 -4 L3.1 -4 L2.84 -.4 L-.51 2.23 L-3.39 .28Z',k.shade);
  c.restore();
}
