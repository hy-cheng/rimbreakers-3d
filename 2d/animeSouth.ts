import type { Mood } from './cast';
import { contour, gold, oval, shape, type Ctx } from './ink';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?: number;
}
const ruby='sina_taufa', nadege='nadege_pierre_louis', saran='saran_batbayar';
const line='#221623', white='#fffafa';

function eye(c:Ctx,id:string,m:Mood,x:number,sx:number,side:boolean,scan:number) {
  c.save();
  c.translate(x,0);
  c.scale(sx,1);
  const blue=id===nadege, violet=id===saran, wide=m==='shock';
  const brow=blue?'#462433':violet?'#622d38':'#3b2027';
  if(m==='blink'||m==='dizzy'){
    shape(c,m==='blink'?'M-10 -3Q-3 2 6 0Q-2 6 -10 -3Z':'M-8 -5L6 0L-7 5L-1 0Z',line);
  }else{
    const lid=wide?'M-6 0C-6 -8 6 -8 6 0C6 8 -6 8 -6 0Z':
      blue?'M-7 -3L-2 -3L6 1L4 3L-5 3Z':violet?'M-7 -4Q-1 -6 6 1L4 3L-4 4Z':
      'M-6 -4Q0 -4 6 0Q5 5 -3 4Z';
    shape(c,lid,white);
    c.save();
    c.clip(contour(lid));
    shape(c,'M-8 -7H8V2Q-1 -2 -8 0Z','#c8bfd4');
    c.translate((side?2.4:sx<0?-.65:.7)+(sx<0?scan:-scan),0);
    if(wide)c.scale(.64,.7);
    if(violet)c.scale(.78,.95);
    oval(c,0,0,3.6,4.6,blue?'#182e58':violet?'#42335d':'#691629');
    shape(c,'M-3 0L-1 1L0 0L1 1L3 0Q2 5 0 4Q-2 5 -3 0Z',blue?'#57cfff':violet?'#bfa4ff':'#ff6549');
    oval(c,0,-.6,1.55,2.7,line);
    oval(c,-1.6,-.6,1.1,1.2,white);
    c.restore();
    shape(c,wide?'M-9 -5L-6 -4Q0 -11 6 -1Q0 -8 -6 0Z':
      blue?'M-11 -6L-6 -4L-8 -7L-3 -5L7 1L-3 -2L-6 -2L-5 3Z':
      violet?'M-11 -4L-6 -5L-8 -7Q1 -6 7 2Q1 -3 -6 -3L-5 2Z':
      'M-11 -6L-7 -5L-9 -8L-4 -5Q1 -6 7 1Q1 -3 -5 -3L-5 2L-9 -3L-7 -2Z',line);
    shape(c,'M-6 2L-3 3L-4 2L1 4L-4 4Z',line);
  }
  shape(c,wide||m==='dizzy'?'M-8 -8Q-1 -16 6 -8Q0 -12 -8 -8Z':
    m==='grin'?'M-8 -7Q-4 -12 6 -5L5 -4Q-4 -9 -8 -7Z':
    violet?'M-8 -12Q-3 -12 6 -5L8 -6L6 -3Q2 -4 -8 -12Z':
    blue?'M-9 -10L-4 -10L7 -5L8 -6L6 -3.8Z':'M-8 -8Q-4 -12 6 -5L5 -3Q-4 -9 -8 -8Z',brow);
  c.restore();
}

// Keep the lip line inside the silhouette even during a drive.
export function profileLips(c:Ctx,m:Mood,smirk:boolean){
  if(m==='grin'||m==='roar'){
    shape(c,m==='grin'?'M-5 -1.8Q-1 .2 3 -1Q1 4 -5 -1.8Z':'M-4 .4Q-2 -1.8 3 -1L2 1.3Q-1 .2 -4 .4Z',white,.8,line);
  }else if(m==='shock')oval(c,.4,0,1.45,1.7,'#702038');
  else shape(c,m==='dizzy'?'M-4 .5Q-2 -2 0 -.6L3 0Q1 .6 -1 .1Z':
    smirk?'M-5 -1.6Q-2 .2 3 -.5Q-1 1.9 -5 -1.6Z':'M-4 .7Q-2 -1.2 3 -.4L2.4 .4Q-1 .1 -4 .7Z',line);
  shape(c,'M-1 1.9L1.8 1.6Q1 2.7 -1 1.9Z','#aa514f');
}

function face(c:Ctx,id:string,m:Mood,side:boolean,front:boolean,scan:number) {
  const dark=id===nadege;
  const skin=dark?'#ed996e':id===ruby?'#ffdec7':'#ffcfb7';
  const shade=dark?'#b35746':'#df9079';
  const jaw=side?'M-18 -4Q-19 -29 5 -26Q22 -25 21 -8C21 -4 19.3 -2 20 1Q20.5 3 22.5 5Q23 6 20 6.8L19.4 10Q20 12 18.8 13.5C18 16 15 21 12.5 21Q9 21 1 16L-9 11Z':
    front?'M-21 -4Q-22 -28 0 -28Q22 -28 21 -4L18 10L5 21L0 23L-5 21L-18 10Z':
    'M-20 -5Q-17 -32 8 -26Q24 -25 22 -4L21 7L12 20L7 23L-13 13Z';
  shape(c,jaw,skin,1.35,line);
  c.save();
  c.clip(contour(jaw));
  shape(c,side?'M-20 -25H23V-15L8 -19L-2 -9L-5 4L0 13L17 23L-19 15Z':
    'M-24 -28H24V-14L9 -19L4 -12L-7 -16L-16 -8L-13 6L-9 13L8 24L-22 14Z',shade);
  c.restore();
  const ear=side?-9:front?-20:-16;
  for(const x of front?[ear,-ear]:[ear]){
    c.save(); c.translate(x,4); c.scale(x>0?-1:1,1);
    shape(c,'M2 -4Q-5 -11 -6 -3Q-5 6 2 7',skin,1.2,line);
    shape(c,'M-5 -2Q-4 -8 1 0L-2 0L0 4L-4 1Z',shade);
    c.restore();
  }
  eye(c,id,m,side?9.4:front?-8.8:-3.8,side?.91:1,side,scan);
  if(!side)eye(c,id,m,front?8.8:13.5,front?-1:-.79,false,scan);
  if(side){
    shape(c,'M17 5.8L21.6 5.4L19 7Z',shade);
    shape(c,'M4 5L9 6L5 6L7 8L3 6Z',dark?'#ce6449':'#ef9986');
    c.save(); c.translate(14.5,11.8);
    profileLips(c,m,id===ruby);
    c.restore();
    return;
  }
  c.save(); c.translate(front?0:7,0);
  shape(c,'M1 1L4 6L0 8L2 6Z',shade);
  shape(c,'M1 2L3.7 6L1 7L3 5.8Z','#753c3b');
  c.translate(0,12);
  if(m==='roar'){
    shape(c,'M-8 -2Q-1 -5 7 -3L5 5Q0 9 -5 5Z','#5e152b',1);
    shape(c,'M-7 -2Q0 -4 6 -2.5L5 -1L-5 0Z',white);
    shape(c,'M-4 4Q0 1 4 4Q0 8 -4 4Z','#ff778c');
  }else if(m==='shock')oval(c,0,1,3,4,'#65192f',1);
  else if(m==='grin'||(id===ruby&&m==='focus'))
    shape(c,m==='grin'?'M-9 -3Q-2 0 7 -2Q2 10 -9 -3Z':'M-8 -3Q-2 0 6 -1Q1 6 -8 -3Z',white,1.2);
  else if(m==='dizzy')shape(c,'M-6 1Q-4 -2 0 0T5 0','',1.4,line);
  else shape(c,id===saran?'M-6 1L-3 -2L4 -1L5 1L-3 0Z':'M-6 0L-2 -1L5 0L6 1Z',line);
  c.restore();
}

// Only the gathered curls move here. The rig hangs the long sheet at y = -15.
function puff(c:Ctx,whip:number){
  c.save(); c.translate(-12,-27); c.rotate(whip*.18);
  shape(c,'M25 8Q39 10 35 -6Q35 -1 29 -2Q28 -18 12 -15Q4 -28 -12 -17Q-28 -26 -34 -9Q-45 -10 -41 2Q-49 6 -53 -2Q-53 11 -39 9Q-44 17 -59 16L-48 20Q-56 30 -52 38Q-49 27 -39 25Q-44 34 -39 42Q-40 31 -26 29L-3 12Z','#341d2c',1.6);
  shape(c,'M-51 19Q-27 10 -19 -4Q-31 8 -39 5Q-34 -18 -10 -12Q3 -19 17 -9Q26 -9 27 1Q16 -9 7 -6Q-7 -10 -19 9Q-23 22 -36 25L-30 15Z','#76404a');
  shape(c,'M-43 21Q-26 16 -27 3Q-27 -8 -14 -8Q-26 -3 -23 6Q-22 17 -37 23L-33 21ZM-17 -17Q-3 -14 -5 -6Q-10 -15 -26 -13ZM7 -14Q20 -12 20 -2L16 -8Z','#301c28');
  shape(c,'M-48 27Q-43 20 -36 20Q-42 25 -43 34L-45 29L-49 34ZM-25 14Q-19 11 -15 3L-15 11L-20 17Z','#78404a');
  shape(c,'M-36 -3Q-28 -16 -10 -11L-19 -10L-15 -8L-26 -8ZM-45 17L-23 6L-31 13L-29 10ZM-4 -14Q7 -22 14 -11L6 -14L7 -12Z','#c58276');
  c.restore();
}
function band(c:Ctx,side:boolean,front:boolean){
  c.save(); c.translate(side?4:front?0:3,0);
  shape(c,'M-27 -5Q-27 -34 0 -34Q24 -33 25 -6Q13 -22 0 -22Q-11 -22 -27 -5Z','#c62c42',1.2);
  c.save();c.clip(contour('M-27 -5Q-27 -34 0 -34Q24 -33 25 -6Q13 -22 0 -22Q-11 -22 -27 -5Z'));
  for(let x=-30;x<28;x+=10){
    c.save(); c.translate(x,-29+x*x*.023);
    shape(c,'M-5 -9L0 0L-5 9M5 -9L0 0L5 9','',.85,'#ffa494'); c.restore();
  }
  c.restore();
  shape(c,'M-28 -7Q-15 -25 1 -25Q20 -24 23 -10L14 -16L10 -7L7 -14Q6 -6 -3 -3L0 -8Q-8 -9 -9 -16Q-20 -6 -11 4L-18 0Q-16 8 -9 12Q-20 12 -23 3Q-28 12 -20 19Q-33 12 -24 -7Z','#38212b',1.1);
  shape(c,'M-24 -7Q-15 -23 1 -24L-7 -18L-4 -12L-10 -18L-19 -9L-16 -15ZM1 -23Q13 -23 17 -17L9 -19L4 -10L5 -17Z','#804750');
  shape(c,'M-16 -16L-10 -21L-12 -17L-9 -18L-12 -15ZM0 -22L8 -21L5 -19L4 -21L2 -18Z','#d78f7f');
  if(side)shape(c,'M-9 -15Q-11 0 -2 8Q-8 6 -10 2Q-10 8 -5 12Q-19 6 -9 -15Z','#432533',.85);
  else shape(c,'M14 -20Q30 -15 28 2L25 -4Q28 10 18 15Q25 4 19 -8Z','#452633',1);
  c.restore();
}
function rows(c:Ctx,side:boolean,front:boolean){
  const part=side?17:front?0:10;
  shape(c,'M-25 3Q-33 -29 -10 -36Q18 -45 25 -18L22 -10Q14 -21 3 -19L-14 -16L-20 -4Z','#33202e',1.3);
  for(let i=-4;i<=4;i++){
    const end=part+i*5.6;
    if(end>23)continue;
    const start=i*4.7;
    const depth=Math.abs(i);
    c.save();c.translate(start,-36+depth*2);
    c.rotate(-Math.atan2(end-start,16));
    const length=Math.hypot(end-start,16);
    c.scale(1,length/16);
    shape(c,'M0 18Q-5 14 -3 10Q-6 6 -3 4Q-5 -1 0 -2Q5 -1 3 4Q6 6 3 10Q5 14 0 18Z','#513340',1);
    shape(c,'M-3 3L0 0L3 3L0 2ZM-3 9L0 6L3 9L0 8ZM-2 14L0 11L2 14L0 13Z','#ab7781');
    c.restore();
  }
  for(const sign of [-1,1]){
    c.save(); c.scale(sign,1);
    if(side&&sign<0){c.restore();continue;}
    const root=sign===1?part:-part;
    const span=Math.max(.2,(22+root)/30);
    for(let i=0;i<2;i++){
      c.save();c.translate(-24,-12-i*9); c.scale(span,1);
      shape(c,'M0 14Q-8 1 -1 -4Q8 -10 23 -6L8 -1Z','#462c39',1);
      shape(c,'M-2 3L-1 -1L3 -3L7 -3L11 -5L15 -4L19 -5L24 -3L18 -2L15 -1L11 -2L7 0L4 -1Z',gold,.65);
      shape(c,'M0 0L4 -3L7 -2L11 -4L16 -3L11 -3L7 -1L4 -2Z',white);
      c.restore();
    }
    c.restore();
  }
  if(side)shape(c,'M-8 -17C-12 -5 3 0 -3 12Q-2 6 -7 2Q-14 -5 -8 -17Z','#382230',.7);
  else shape(c,'M-12 -16Q-16 -5 -11 2Q-6 10 -12 14Q-9 10 -13 5Q-20 -4 -12 -16Z','#382230');
}
function crest(c:Ctx,side:boolean,front:boolean,whip:number){
  const temple=side?-2:front?-18:-11;
  c.save(); c.translate(temple,0);
  shape(c,'M-7 -5L-10 -21L7 -24L1 -14L0 1L-4 -4Z','#916057');
  shape(c,'M-9 -16L-1 -12L-4 -12ZM-8 -12L-2 -9L-7 -10Z','#ffcfb7');
  c.restore();
  c.save(); c.rotate(whip*.095);
  shape(c,'M-24 -12L-32 -17L-28 -18L-34 -24Q-24 -21 -23 -29L-20 -26Q-17 -31 -17 -36L-13 -32Q-8 -32 -4 -42L-3 -35Q8 -38 16 -31Q26 -31 30 -38Q31 -29 24 -26Q30 -18 37 -22L32 -17Q40 -10 38 -6Q34 -12 26 -11Q30 -5 25 2Q26 -7 19 -9L23 -5Q13 -8 9 -18Q4 -22 -6 -21Z','#542431',1.4);
  shape(c,'M-30 -22L-20 -23L-17 -31L-16 -26L-6 -37L-8 -30Q7 -36 20 -27L28 -33L23 -25L33 -16L28 -17L35 -11Q23 -17 15 -24L21 -15Q7 -27 -6 -24L-4 -29L-13 -23Z','#a34e52');
  shape(c,'M-21 -22Q-8 -21 -6 -32L-6 -26Q10 -32 23 -15Q8 -27 -7 -23L-3 -26ZM7 -21Q17 -20 21 -11Q13 -20 7 -19Z','#411e2b');
  shape(c,'M-12 -29L-5 -38L-6 -32L1 -34L-4 -31ZM-1 -31Q10 -36 23 -23L14 -27L16 -24L7 -30ZM23 -22L31 -16L27 -17Z','#f38c80');
  c.restore();
}

export function drawSouth(c:CanvasRenderingContext2D,id:string,a:Acting):boolean {
  if(a.view==='back'||(id!==ruby&&id!==nadege&&id!==saran))return false;
  const side=a.profile, front=!side&&!!a.square;
  const m=a.mood==='blink'?'blink':a.action==='dunk'||a.action==='block'?'roar':a.mood??'focus';
  const scan=m==='focus'&&(a.action==='guard'||a.action==='run')&&a.tick!=null&&
    (a.tick+(id===ruby?12:id===nadege?24:37))%49<2?2:0;
  c.save();
  c.rotate(a.lean*.35+a.tilt);
  c.translate(id===ruby?2.4:id===nadege?-.65:0,id===ruby?-5.6:-6.4);
  c.scale(id===nadege?.263:.25,id===nadege?.264:.25);
  if(id===ruby)puff(c,a.whip);
  else if(id===nadege){
    // Short plaits bridge the crown to the two independently animated braids.
    for(const sign of [-1,1]){
      if(side&&sign>0)continue;
      c.save(); c.scale(sign,1);
      if(sign<0)shape(c,'M17 -17Q32 -16 30 -7Q35 -4 32 3L27 9L20 5L17 -2Z','#392534',1.3);
      shape(c,'M12 -22Q29 -20 24 -7Q29 -3 24 2Q27 8 21 12L16 8L14 -6Z','#392534',1.4);
      shape(c,'M18 -8L24 -4L18 -6L23 2L18 0Z','#875769'); c.restore();
    }
  }else shape(c,'M-26 -18Q-29 -4 -20 9L-18 15L-9 3L18 -10L16 -27Z','#77483f',1.4);
  face(c,id,m,side,front,scan);
  if(id===ruby)band(c,side,front);
  else if(id===nadege)rows(c,side,front);
  else crest(c,side,front,a.whip);
  c.restore();
  return true;
}


