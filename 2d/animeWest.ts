import type { Mood } from './cast';
import { contour, gold, oval, shape, type Ctx } from './ink';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?: number;
}

const west = {
  kira: {skin:'#e69a70', shade:'#ae5748', brow:'#5e393a', iris:'#175a8c', light:'#62e6ff', phase:13},
  roxy: {skin:'#ffc8a4', shade:'#e28462', brow:'#812f21', iris:'#873417', light:gold, phase:28},
  tala_dizon: {skin:'#ffe1cc', shade:'#ef9d98', brow:'#382043', iris:'#5925a0', light:'#e693ff', phase:39},
};
type Hero = keyof typeof west;
const lash='#231526', snow='#fffaf1';

function eye(c:Ctx, id:Hero, mood:Mood, glance:number) {
  const {brow,iris,light}=west[id];
  const wide=mood==='shock', tala=id==='tala_dizon', kira=id==='kira';
  if(mood==='blink'||mood==='dizzy'){
    shape(c,mood==='blink'?'M-10 -2L-6 -1Q-2 3 6 0Q-3 6 -10 -2Z':'M-7 -6L6 0L-7 5L0 0Z',lash);
  } else {
    const lid=wide?'M-6 0C-6 -8 6 -8 6 0C6 7 -6 7 -6 0Z':tala?
      'M-6 -3Q0 -7 6 0Q5 6 -2 5Q-6 4 -6 -3Z':kira?
      'M-6 -2Q0 -3 6 1Q0 5 -5 3Z':'M-6 -4L6 1Q4 5 -4 4Z';
    shape(c,lid,'#fff',.65,lash);
    c.save();
    c.clip(contour(lid));
    shape(c,'M-8 -8H8V2Q0 -2 -8 1Z','#c9bbd6');
    c.translate(glance,.4);
    if(wide)c.scale(.65,.7);
    if(tala)c.scale(1.18,1.25);
    oval(c,0,0,3.5,4.2,iris,1);
    shape(c,'M-3 0L0 1L3 0Q2 4 0 3.8Q-3 3 -3 0Z',light);
    oval(c,0,-.2,1.4,2.4,lash);
    oval(c,-1.6,-.8,1.22,1.18,snow);
    if(tala)shape(c,'M1 2L2 1L3 2L2 3Z',snow);
    c.restore();
    shape(c,wide?'M-9 -4L-6 -3Q1 -12 6 -1Q1 -8 -5 -2L-6 1Z':tala?
      'M-10 -6L-7 -4L-8 -7L-5 -5Q2 -8 6 0Q1 -4 -5 -2L-6 2Z':kira?
      'M-11 -5L-7 -3L-9 -6L-5 -4Q0 -5 7 2Q1 -1 -5 -1L-6 1Z':
      'M-10 -7L-6 -5L-7 -8L-3 -5L7 2L-5 -2L-5 1Z',lash);
  }
  shape(c,wide?'M-7 -8Q0 -15 6 -7Q0 -11 -7 -8Z':mood==='grin'||kira?
    'M-8 -7L-4 -11L6 -6L5 -4L-4 -8Z':'M-8 -11L-2 -9L7 -5L5 -3Z',brow);
}

function face(c:Ctx,id:Hero,side:boolean,front:boolean,mood:Mood,scan:number) {
  const {skin,shade}=west[id];
  const jaw=side?'M-19 -5Q-19 -27 5 -24Q16 -23 18 -15Q20 -10 18.6 -3Q18.3 -.5 20.9 2.6Q22 4 19.2 4.9Q18.3 5.2 18.4 7.6Q18.8 9 18 10Q17.5 11 17.6 12Q17 18.7 12.6 19Q5 18 -7 9L-17 1Z':
    front?'M-20 -5Q-20 -27 0 -26Q20 -27 20 -5L17 10Q11 18 0 21Q-11 18 -17 10Z':
    'M-20 -6Q-19 -28 3 -25Q23 -24 20 -1L18 10Q15 17 8 21L-9 15L-17 8Z';
  shape(c,jaw,skin,1.35);
  c.save();
  c.clip(contour(jaw));
  shape(c,front?'M-22 -24H22V0L15 -11L6 -9L8 -12L-10 -9L-16 -1L-14 9L-4 20L-23 14Z':
    'M-24 -26H24V-7L11 -12L10 -8L-6 -11L-12 0L-8 10L7 20L-22 16Z',shade);
  c.restore();
  c.save();
  c.translate(side?-9:front?-19:-16,4);
  oval(c,0,0,4.6,6,skin,1,-.47);
  shape(c,'M-3 0Q-4 -6 2 -2L0 0L2 3L-1 2L0 -2Z',shade);

  if(id!=='tala_dizon'){
    oval(c,1,10,3.1,6.2,'',2.9,-.18);
    c.strokeStyle=gold;c.lineWidth=1.6;c.stroke();
    oval(c,0,4,1.65,1.65,gold,.6);
  }
  c.restore();
  c.save();
  c.translate(side?10:front?-8.7:-4,side?-.65:0);
  if(side)c.scale(.83,.88);
  eye(c,id,mood,(side?2.35:front?0:1)-scan);
  c.restore();
  if(!side){
    c.save();c.translate(front?8.7:13,0);c.scale(front?-1:-.76,1);
    eye(c,id,mood,scan-(front?0:.6));c.restore();
  }
  shape(c,side?'M16.4 3.6Q18 4 19.3 3.5L18 4.8Z':front?'M1 3L-1 6L2 6Z':'M9 2L12 6L8 6Z',shade);
  c.save();
  if(side){
    if(mood==='roar'){
      shape(c,'M8 9Q12 7 17 8L16 12Q12 15 8 9Z','#63132e',.8);
      shape(c,'M9 9Q13 7.7 16.6 8.5L16 9.6L11 10Z',snow);
      shape(c,'M11.5 12Q13 10.5 15 12Q13 13.5 11.5 12Z','#ff8595');
    }else if(mood==='shock')oval(c,14,10,1.8,2.5,'#681632',.8);
    else if(mood==='grin')shape(c,'M7 8Q12 10 17 9Q14 15 7 8Z',snow,.8);
    else shape(c,mood==='dizzy'?'M9 10Q11 8 13 10T17 10':id==='kira'?
      'M10 10Q13 8.7 17 9.6':'M9 8.7Q12 11 17 9.3','',.95,lash);
    shape(c,'M12 12L15 11.7Q14 13 12 12Z',shade);
    c.restore();
    return;
  }
  c.translate(front?0:7,11);
  if(mood==='roar'){
    shape(c,'M-7 -2Q0 -6 6 -3L5 4Q0 9 -5 4Z','#63132e',1);
    shape(c,'M-6 -2Q0 -5 5 -3L5 -1L-4 0Z',snow);
    shape(c,'M-4 4Q0 0 4 4Q0 8 -4 4Z','#ff8595');
  } else if(mood==='shock')oval(c,0,1,3,4,'#681632',1);
  else if(mood==='dizzy')shape(c,'M-6 1Q-3 -2 0 0T6 0','',1.5,lash);
  else if(mood==='grin'||(id==='roxy'&&mood==='focus'))shape(c,'M-8 -3Q0 0 6 -1Q2 7 -8 -3Z',snow,1.2);
  else shape(c,id==='tala_dizon'?'M-5 -1Q0 2 5 -1Q0 4 -5 -1Z':'M-5 1L-2 -1L5 0L6 1L-2 .5Z',lash);
  c.restore();
}

const pearl='#f6e7dc', ash='#ba9992', blue='#2448aa';
function puff(c:Ctx,front:boolean,swing:number) {
  c.save();
  c.translate(front?-12:-28,-10);
  c.rotate(swing*.32);
  oval(c,0,0,23,22,ash,1);
  for(const [x,y,r] of curls){
    c.save();c.translate(x,y);c.rotate(r);
    shape(c,'M-8 10C-21 -3 -3 -17 7 -9Q14 -4 9 2Q8 -7 0 -4Q-6 0 1 5L7 3Q5 13 -5 11L-2 14Z',pearl,.85,'#674952');
    shape(c,'M-10 5Q-9 -3 -3 -4Q-8 5 3 7L0 9L5 7Q-3 15 -10 5Z',ash);
    shape(c,'M-9 -2Q-5 -12 4 -8L0 -7L4 -6Q-4 -7 -9 -2Z',snow);
    c.restore();
  }
  c.restore();
  c.save();c.translate(front?-21:-23,-7);c.rotate(swing*.65);
  shape(c,'M0 -3Q-6 11 -19 17L-13 18L-16 27Q-3 20 0 7Q1 19 -8 31L-2 27L1 32Q7 10 3 -2Z',blue,1);
  shape(c,'M0 1L-11 16L-4 11L-1 22L2 9Z','#142457');
  c.restore();
}
const curls=[[-16,5,-1],[-11,-8,-.5],[1,-13,.6],[15,-9,1],[13,6,1.8],[1,12,2],[-5,1,.3]];
function kira(c:Ctx,front:boolean,side:boolean,swing:number) {
  shape(c,'M-17 2Q-33 -15 -13 -27Q9 -38 20 -15L12 -20L5 -24L-8 -14Z',pearl,1.1);
  shape(c,'M-21 -5L-9 -16L-21 -10L-14 -21L-24 -13Z',ash);
  shape(c,'M-25 -4Q-25 -24 -9 -29Q-20 -18 -20 -4L-24 -1Z',blue,1);
  oval(c,-23,-5,4,5,blue,1);
  shape(c,'M-25 -10L-22 -19L-22 -14L-19 -20L-22 -11Z','#619aff');
  c.save();c.translate(side?4:front?-10:-6,-26);c.rotate(swing*.13);
  shape(c,'M10 1Q0 3 -5 9C-22 30 6 28 -10 41C-2 38 0 32 -6 26Q-1 29 -3 33C-1 24 -17 24 -9 9L-13 13Q-9 2 10 1Z',pearl,.95);
  shape(c,'M-9 11Q-15 19 -6 26L-9 20L-7 21Z',ash);
  c.restore();
  if(!side){
    c.save();c.translate(front?-4:1,0);c.rotate(-swing*.12);
    shape(c,'M4 -25Q14 -27 23 -12Q29 -6 24 1Q20 6 27 9Q33 13 24 20Q26 13 21 11Q16 7 21 -1Q25 -7 16 -14Z',pearl,.95);
    shape(c,'M23 -8Q26 -4 20 5L23 1L22 6Q29 -4 23 -8Z',ash);
    c.restore();
  }
}

function roxy(c:Ctx,turn:number,swing:number){
  c.save();c.translate(turn,0);
  shape(c,'M-20 4L-24 2L-30 3L-26 -2L-34 -1Q-27 -6 -25 -13Q-20 -33 3 -29Q20 -33 25 -14Q28 -9 34 -10Q30 -4 23 -6L27 1L20 -3L17 -14L19 -8L8 -17L10 -9L-1 -18L-13 -9L-18 2L-19 -4L-21 0Z','#e65a20',1.2);
  shape(c,'M-30 -3L-20 -15L-22 -10L-12 -19L-16 -8L-10 -11L-18 2L-19 -5ZM12 -24L22 -13L20 -17L28 -7L21 -10Z','#9c3426');
  shape(c,'M-24 -13L-15 -23L-17 -19L-5 -27L-12 -19L-10 -20L-18 -14L-17 -17ZM13 -26L21 -19L18 -20L22 -15Z','#ffb978');
  shape(c,'M-18 -8Q-10 -12 -5 -18Q-10 -6 -15 -3L-13 -7L-19 -2Z','#ff943e',.65);
  c.rotate(swing*.12);
  shape(c,'M-9 -19Q-4 -32 1 -32L7 -28L5 -31Q14 -27 16 -11L12 -16L12 -6Q5 -10 1 -20L2 -9L-4 -17L-13 -6Z','#ff7930',1);
  shape(c,'M-4 -22L0 -31L5 -24L1 -26L3 -21L0 -24ZM6 -26L11 -22L13 -15Z','#ffcd9b');
  c.restore();
}

function bob(c:Ctx,turn:number,swing:number){
  c.save();c.translate(turn,0);c.rotate(swing*.07);
  shape(c,'M-17 17Q-30 7 -21 -17Q-13 -34 1 -30Q18 -33 24 -12Q30 9 19 20L20 11L16 15L18 -10L14 -15L10 -7L8 -12L7 -5L-1 -4L-2 -11L-3 -4L-11 -5L-13 -12Q-16 11 -10 20L-16 14L-13 21Z','#39305e',1.15);
  shape(c,'M-16 -20L-19 -5L-16 -9L-17 8L-14 16Q-23 8 -16 -20ZM-11 -19L-9 -5L-12 -6ZM-4 -17L-4 -5L-6 -5ZM8 -22L14 -12L11 -14ZM22 -12Q29 8 19 19L22 6L20 9Z','#211c40');
  shape(c,'M-22 -12L-19 -17L-19 -14L-14 -17L-15 -14L-10 -16L-11 -14L5 -17L2 -14L8 -17L7 -14L-7 -12L-8 -14L-15 -12L-16 -14ZM-15 -23Q-6 -32 1 -29L-5 -28Z','#ac82d8');
  shape(c,'M21 -21C10 -25 8 -10 21 -12C13 -5 6 -17 12 -22Q17 -26 21 -21Z',gold,.8);
  c.restore();
}

export function drawWest(c:Ctx,id:string,a:Acting):boolean {
  if(a.view==='back'||a.view==='rear'||(id!=='kira'&&id!=='roxy'&&id!=='tala_dizon'))return false;
  const side=a.profile, front=!side&&!!a.square;
  const swing=Math.max(-.25,Math.min(.7,a.whip));
  const mood=a.mood==='blink'?'blink':a.action==='dunk'||a.action==='block'?'roar':
    a.action==='guard'||a.action==='gather'||a.action==='run'?'focus':a.mood??'focus';
  const scan=mood==='focus'&&(a.action==='guard'||a.action==='run')&&a.tick!=null&&
    (a.tick+west[id].phase)%49<2?1.9:0;
  c.save();
  c.lineJoin='round';
  c.rotate(a.lean*.35+a.tilt);
  c.translate(0,-6.1);
  c.scale(.27,.28);
  if(id==='kira')puff(c,front,swing);
  else if(id==='roxy'){
    // The rig supplies the free length behind the jersey.
    oval(c,-17,-21,14,12,'#ac4026',1);
    shape(c,'M-33 -21Q-24 -42 -11 -27L-17 -28L-20 -24L-21 -27Z','#ff873d',1);
    oval(c,-15,-20,5,11,'#242135',1,.54);
  } else {
    c.save();c.rotate(swing*.15);
    shape(c,'M-24 -14Q-33 9 -23 16L-25 9Q-20 24 -7 22L-11 17L0 19L10 15L8 23Q20 21 24 10L23 16Q34 4 21 -19L3 -27Z','#1e1939',1.3);
    c.restore();
  }
  face(c,id,side,front,mood,scan);
  if(id==='kira')kira(c,front,side,swing);
  else if(id==='roxy')roxy(c,side?4:front?-1:1,swing);
  else bob(c,side?5:front?0:2,swing);
  if(side&&id==='roxy'){
    shape(c,'M-6 -16Q-11 -4 -3 8L-4 2L0 6Q-5 -3 1 -14','#e65a20',.9);
    shape(c,'M-5 -11L-6 -2L-3 2L-4 -5L-2 -4L-2 -10Z','#ff943e');
  }else if(side&&id==='tala_dizon'){
    shape(c,'M-9 -12Q-9 8 -3 16L-3 10L2 15Q-3 6 -1 -10','#39305e',1);
    shape(c,'M-8 -9Q-8 7 -4 11L-5 -1L-3 4L-4 -8Z','#211c40');
  }
  c.restore();
  return true;
}
