import { drawStarterProfile } from './animeNorth';
import type { Mood } from './cast';
import { contour, oval, shape, type Ctx } from './ink';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?: number;
}

const ink = '#1b1325', white = '#fffafa';
const dani = { skin:'#ffdfca', shadow:'#d98769', hair:'#39202a', iris:'#85320f', spark:'#ff903a' };
const sora = { skin:'#ffe6d7', shadow:'#df967e', hair:'#182356', iris:'#502128', spark:'#ef9257' };
const ji = { skin:'#ffddcd', shadow:'#ce816e', hair:'#181325', iris:'#720a31', spark:'#ff375d' };
type Palette = typeof dani;

function eye(c:Ctx, p:Palette, mood:Mood, aim:number) {
  const wide = mood==='shock', smile = mood==='grin';
  if (mood==='blink'||mood==='dizzy') {
    shape(c,mood==='blink'?'M-10 -2Q-3 3 6 0Q-3 6 -10 -2Z':'M-7 -5L6 0L-6 5L0 0Z',ink);
  } else {
    const opening = wide?'M-6 0C-6 -8 6 -8 6 0C6 7 -6 7 -6 0Z':
      p===ji?'M-7 -2L6 0Q-3 8 -7 -2Z':
      p===sora?'M-6 -3Q1 -5 6 1Q-4 9 -6 -3Z':'M-6 -3Q1 -4 6 1Q-5 8 -6 -3Z';
    shape(c,opening,white);
    c.save();
    c.clip(contour(opening));
    shape(c,'M-7 -6H7V2Q0 -2 -7 0Z','#c5bdd5');
    c.translate(aim,0);
    if(wide)c.scale(.68,.72);
    oval(c,0,0,3.45,4.15,p.iris);
    shape(c,'M-3 0L-1 1L0 0L1 1L3 0Q1 6 -3 2Z',p.spark);
    oval(c,0,-.5,1.45,2.55,ink);
    oval(c,-1.55,-.4,1.24,1.16,white);
    c.restore();
    shape(c,wide?'M-9 -4L-6 -3Q1 -12 7 -1Q0 -7 -5 -1L-6 1Z':
      p===ji?'M-11 -5L-6 -3L-8 -6L-3 -3L7 0L-5 -.7L-5 1Z':
      p===sora?'M-10 -6L-6 -4L-7 -7L-4 -5Q2 -5 7 2Q0 -3 -5 -2L-5 1Z':
      'M-11 -4L-7 -4L-9 -7L-4 -4Q1 -5 7 2Q1 -2 -5 -1.6L-5 1Z',ink);
    shape(c,'M-6 1L-4 3L0 4L-4 4Z',ink);
  }
  shape(c,wide?'M-7 -7Q-1 -15 6 -7Q0 -10 -7 -7Z':
    smile?'M-8 -7Q-4 -12 6 -5L4 -4Q-3 -8 -8 -7Z':
    p===ji?'M-9 -9L5 -5L7 -6L5 -3Z':'M-8 -8Q-5 -11 4 -6L7 -6L5 -3.8Q-4 -8.5 -8 -8Z',p===sora?'#384d98':p.hair);
}

function face(c:Ctx,p:Palette,front:boolean,mood:Mood,scan:number) {
  const jaw=front?'M-20 -14Q0 -30 20 -14L19 6L15 14L1 24H-1L-15 14L-19 6Z':
    'M-19 -14Q5 -32 21 -14L22 -4L21 1L23 6L20 13L11 24L8 23L-11 13L-17 5Z';
  shape(c,jaw,p.skin,1.25);
  c.save();
  c.clip(contour(jaw));
  shape(c,front?'M-22 -24H22V-8L9 -12L4 -6L-6 -11L-14 -5L-14 7L-10 15L0 24L-22 16Z':
    'M-20 -25H24V-8L15 -12L10 -6L2 -11L-8 -6L-9 6L-5 13L10 24L-20 15Z',p.shadow);
  shape(c,front?'M-16 5L-6 6L-12 7L-9 9L-15 7ZM8 6L16 5L11 8Z':'M-6 5L4 6L-2 7L0 9L-6 7Z','#f29c8a');
  shape(c,front?'M-2 4L0 6L-2 8Z':'M10 3L13 6L10 7Z',white);
  c.restore();
  shape(c,front?'M0 3L2 7L0 8Z':'M13 2L17 7L13 8L15 6Z',p.shadow);
  for(const far of [false,true]){
    c.save();
    c.translate(front?(far?8.5:-8.5):far?18:3,.7);
    c.scale(front?(far?-1:1):far?-.45:1.07,p===sora?1.09:1);
    eye(c,p,mood,(far?-1:1)*((front?0:1)-scan));
    c.restore();
  }
  c.save();
  c.translate(front?0:10,13);
  if(mood==='roar'){
    shape(c,'M-8 -2Q0 -5 6 -3L5 4Q0 10 -5 5Z','#57132e',1.1);
    shape(c,'M-7 -2Q0 -4 5 -3L5 -1L-5 0Z',white);
    shape(c,'M-4 4Q0 1 4 4Q0 8 -4 4Z','#ff7887');
  }else if(mood==='shock')oval(c,0,1,3.35,4,'#55152e',1);
  else if(mood==='dizzy')shape(c,'M-6 1Q-4 -2 0 0T5 0','',1.5,ink);
  else if(mood==='grin'||p===dani)shape(c,mood==='grin'?'M-9 -2Q-2 0 7 -3Q3 9 -9 -2Z':'M-8 -1Q-1 0 7 -3Q3 5 -8 -1Z',white,1.15);
  else shape(c,p===ji?'M-7 0Q-1 2 6 -2Q2 3 -7 0Z':'M-6 0Q0 1 6 -1Q1 3 -6 0Z',ink);
  c.restore();
  drawEar(c,p,front?-20:-15,front);
}

function drawEar(c:Ctx,p:Palette,ear:number,front:boolean){
  if(front)oval(c,20,5,3.6,4.8,p.skin,.95,.4);
  oval(c,ear,5,3.6,4.8,p.skin,.95,-.4);
  shape(c,`M${ear-2} 3q4 -2 4 5l-2 -2v2Z`,p.shadow);
}

function puff(c:Ctx,x:number,flip:number,whip:number) {
  c.save();
  c.translate(x,-10);
  c.scale(flip,1);
  c.rotate(whip*flip*.2);
  shape(c,'M-8 0C-12 -15 10 -19 13 -6Q19 -4 17 3C30 13 23 35 5 34Q-11 35 -13 17Z',dani.hair,1.55);
  shape(c,'M-6 -4Q0 -17 10 -8L4 -8L8 -6Q1 0 -6 -4ZM-6 3Q8 7 13 -5Q12 8 -6 3ZM-8 14L1 24L-2 17L8 23L5 16L15 22L20 14Q18 33 3 29Z','#df642b');
  shape(c,'M-6 -2Q5 2 11 -6Q9 3 -6 -2ZM-1 9Q20 0 21 17L14 11L16 17L9 12L12 18Z','#93503c');
  shape(c,'M2 -10L8 -9L4 -7L5 -9L0 -8ZM15 7Q23 12 20 20Z','#ffdaca');
  shape(c,'M14 -4Q23 -6 22 11M19 27Q14 38 0 34','',1,ink);
  c.restore();
}

function visor(c:Ctx,side:boolean,front:boolean) {
  c.save();
  c.translate(side?6:front?0:3,0);
  shape(c,'M-29 -5Q-15 -14 -9 -23L-3 -22Q-5 -2 -29 -5Z',dani.hair,1.2);
  shape(c,'M-24 -7L-10 -19Q-12 -10 -24 -7Z','#90503b');
  shape(c,'M-20 -7Q-9 -10 -9 -19Q-14 -9 -25 -6L-31 -5Q-25 -3 -20 -7Z','#64342c');
  shape(c,'M-4 -19H3V-11H-4Z','#e87225',1);
  shape(c,'M-2 -17L1 -14L0 -17Z','#ffd9b7');
  shape(c,side?'M-31 -14Q-10 -32 12 -28L29 -20L30 -17L11 -19Q-8 -20 -30 -8Z':
    'M-25 -13Q-22 -42 0 -40Q18 -40 24 -14Q2 -28 -25 -9Z','#ff7413',1.6);
  if(side){
    shape(c,'M5 -27L10 -27L15 -20H10Z',white);
    shape(c,'M-23 -13Q1 -25 28 -18Q4 -22 -23 -10Z',ink);
  }else{
    shape(c,'M-22 -19Q-18 -40 2 -39Q-9 -36 -8 -20L-15 -17Z',white);
    shape(c,'M-7 -26Q-1 -46 17 -28Q7 -34 -7 -26Z','#ad3a12');
    shape(c,'M-25 -12Q-1 -34 24 -15L25 -12Q4 -28 -25 -8Z',ink);
    shape(c,'M-20 -18Q0 -34 20 -19Q1 -31 -20 -18Z','#fff3de');
  }
  c.restore();
}

function blueFringe(c:Ctx,side:boolean,front:boolean) {
  c.save();
  c.translate(side?7:front?0:3,0);
  shape(c,side?'M-34 -12Q-17 -33 9 -25L13 -14Q-8 -22 -34 -3Z':
    'M-26 -12Q0 -38 22 -18L22 -6Q2 -18 -25 -3Z','#fcfdff',1.2);
  shape(c,'M-19 -12C-16 -35 -2 -43 10 -34Q24 -25 23 -9Q21 -16 13 -15L17 -10Q1 -13 -5 -23Q-12 -14 -19 -12Z','#336bd0',1.45);
  shape(c,'M-9 -25Q0 -43 14 -29L8 -30L12 -25L2 -29L5 -24L-2 -27Z','#8dcbff');
  shape(c,'M-4 -31Q4 -38 12 -31L6 -32L7 -30Z',white);
  shape(c,'M-6 -25Q1 -15 17 -10L10 -16L13 -15Q3 -19 -6 -25Z','#152465');
  shape(c,'M-14 -30C-28 -23 -29 7 -18 11L-21 6Q-19 16 -8 16Q-19 9 -10 -10L-13 -6Q-3 -14 -5 -24Z','#2f66ce',1.35);
  shape(c,'M-21 -18L-17 -23L-17 -18L-11 -24L-14 -15L-17 -16L-21 -9Z','#94ccff');
  shape(c,'M-22 -9Q-24 10 -10 15Q-19 8 -17 -4L-20 2Z','#172b71');
  shape(c,'M-25 -13Q-23 -24 -17 -27L-22 -20L-19 -22Z',white);
  if(!side){
    shape(c,'M8 -32Q25 -29 22 -10Q19 -19 15 -22Z','#f6faff',1);
    shape(c,'M19 -18Q32 -2 20 9L23 4Q22 15 13 17Q22 11 19 7Q25 -1 19 -18Z','#2950a9',1.2);
  }
  c.restore();
}

function crimsonFringe(c:Ctx,side:boolean,front:boolean) {
  c.save();
  c.translate(side?7:front?0:3,0);
  shape(c,'M-6 -27C-24 -25 -35 0 -26 12L-26 5Q-23 17 -10 18Q-21 10 -13 -11Z','#2d2343',1.35);
  shape(c,'M-21 -9Q-24 9 -12 17L-21 10L-25 2Z','#594069');
  shape(c,'M-23 5L-13 17L-19 13ZM-27 -8Q-35 1 -29 13Q-32 4 -27 -8Z','#ed225b');
  shape(c,'M-12 -23Q1 -40 18 -24C26 -14 33 -9 29 6L27 -2L27 3Q22 -5 9 -9L14 -5Q-1 -8 -6 -19Q-4 -9 2 -6Q-12 -9 -12 -23Z','#302541',1.35);
  shape(c,'M-10 -20Q-3 -34 11 -27L17 -22L10 -25L13 -21L4 -25L7 -20L-1 -24L1 -21Z','#a56487');
  shape(c,'M-8 -23L-3 -25L0 -23L-3 -23L-2 -21Z','#fcbac9');
  shape(c,'M-5 -18L10 -10L6 -16L24 -6L14 -17L27 -6L28 0Q22 -5 9 -9L12 -7Z','#171427');
  shape(c,'M11 -14L21 -10L19 -13Q28 -8 29 2L25 -5Z','#ef225d');
  shape(c,'M-13 -21Q-21 -5 -9 3L-14 1Q-11 8 -4 9Q-24 9 -13 -21Z','#241c35',side?.7:0);
  c.restore();
}

export function drawEast(c:CanvasRenderingContext2D,id:string,a:Acting):boolean {
  const p=id==='dani_reyes'?dani:id==='soraia_vance'?sora:id==='ji_yeon_park'?ji:null;
  if(!p||a.view==='back'||a.view==='rear')return false;
  const side=a.profile, front=!side&&!!a.square;
  const mood:Mood=a.mood==='blink'?'blink':
    a.action==='dunk'||a.action==='block'?'roar':
    a.action==='guard'||a.action==='run'||a.action==='gather'?'focus':a.mood??'focus';
  const scan=mood==='focus'&&(a.action==='run'||a.action==='guard')&&a.tick!=null&&
    (a.tick+(p===dani?5:p===sora?17:33))%49<2?1.9:0;
  c.save();
  c.rotate(a.lean*.35+a.tilt);
  c.translate(0,p===ji?-5.4:-6.3);
  if(p===sora&&!side){
    // The painted pony root inherits the original tile's -23 degree roll.
    shape(c,'M-10 -6Q-8 -11 -4 -8L-3 -4L-8 -3Z',sora.hair,.35);
    shape(c,'M-9.6 -6Q-7 -10 -5 -7L-7 -5L-7 -6L-9 -5Z','#3c76dc');
  }
  const scale=p===dani?.21:p===ji?.23:.25;
  c.scale(scale,scale);
  if(p===dani){
    if(!side)puff(c,front?26:24,1,a.whip);
    puff(c,side?-25:-27,-1,a.whip);
  }
  // Loose lengths are drawn by the rig. Keep the roots overlapping its pivots.
  shape(c,side&&p===dani?'M-24 11Q-34 -31 -3 -34Q22 -36 20 -14L13 5L-8 19Z':
    side&&p===sora?'M-24 13Q-36 -2 -24 -23Q-15 -44 9 -33Q24 -26 19 -11L13 5L-8 17Z':
    side&&p===ji?'M-27 11Q-38 -16 -14 -27Q9 -35 16 -17L10 8L-14 16L-18 22Z':
    p===dani?'M-24 11Q-34 -31 -3 -34Q26 -36 25 -4L17 10L-8 19Z':
    p===sora?'M-24 13Q-36 -2 -24 -23Q-15 -44 9 -33Q28 -26 24 -4L17 10L-8 17Z':
    'M-28 12C-39 -6 -21 -35 -4 -30Q21 -35 26 -8Q33 9 16 24L11 12L-13 12L-17 24Z',p.hair,1.6);
  if(p===ji&&!side)shape(c,'M-27 4L-18 17L-19 12L-16 20L-17 22ZM24 5L18 19L16 21L14 11L18 16Z','#c81c51');
  if(side){
    drawStarterProfile(c,id,p.skin,p.shadow,p.iris,p.spark,mood,scan);
    if(p!==ji)drawEar(c,p,-6,false);
    if(p===dani){
      shape(c,'M-14 -9Q-6 -3 0 -17Q-5 2 2 11Q-5 7 -4 -4Z',p.hair,.85);
      shape(c,'M-5 -6L-2 -11Q-5 2 0 8Q-6 4 -5 -6Z','#914332');
    }else if(p===sora){
      shape(c,'M-9 -8L1 -18Q-6 2 4 11Q-8 8 -9 -8Z','#2f66ce',.85);
      shape(c,'M-4 -9Q-6 3 2 10Q-5 6 -6 -3Z','#172b71');
    }
  }else face(c,p,front,mood,scan);
  if(p===dani)visor(c,side,front);
  else if(p===sora)blueFringe(c,side,front);
  else crimsonFringe(c,side,front);
  c.restore();
  return true;
}

