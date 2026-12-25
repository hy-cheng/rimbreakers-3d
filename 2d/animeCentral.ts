import { contour, oval, shape, type Ctx } from './ink';
import type { Mood } from './cast';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?: number;
}
type Hero = 'ish' | 'jade' | 'defne';
const line='#211629', white='#fffdfb';
const hair = {
  ish: ['#241930','#463054','#985894','#ef9dda'],
  jade: ['#092127','#14473f','#247462','#63bd94'],
  defne: ['#21132e','#49224f','#913d91','#fa93ef'],
};

function eye(c:Ctx,h:Hero,m:Mood,far:boolean,side:boolean,scan:number) {
  const open=m==='shock', happy=m==='grin', cool=h==='defne';
  const brow=hair[h][1];
  if(m==='blink'||m==='dizzy'){
    shape(c,m==='blink'?'M-9 -2Q-2 2 6 0Q-1 5 -9 -2Z':'M-7 -5L6 1L-6 5L0 1Z',line);
    shape(c,'M-7 -6Q-2 -10 5 -5Q-2 -7 -7 -6Z',brow);
    return;
  }
  const lid=open?'M-6 0C-6 -8 6 -8 6 0C6 7 -6 7 -6 0Z':
    happy?'M-6 -2Q0 -6 6 0L5 3Q0 2 -4 4Z':cool?'M-6 -2Q0 -5 6 0L4 3L-3 4Z':
    h==='jade'?'M-6 -4Q0 -4 6 1Q4 6 -2 5Q-6 4 -6 -4Z':'M-6 -3L-2 -3L6 1Q3 5 -3 4Z';
  shape(c,lid,white);
  c.save();
  c.clip(contour(lid));
  shape(c,'M-7 -7H7V2Q0 -2 -7 0Z','#ccc4df');
  c.translate((side?2.35:far?-.55:.85)+(far?scan:-scan),.35);
  if(open)c.scale(.7,.7);
  const [deep,light]=h==='jade'?['#0e4438','#87ef96']:cool?['#502272','#e295ff']:
    far?['#103779','#57defe']:['#821656','#ff68bf'];
  oval(c,0,0,3.45,4.5,deep);
  shape(c,'M-3 0L-1 1L0 0L1 1L3 0Q2 4 0 4Q-2 4 -3 0Z',light);
  oval(c,0,-.2,1.35,2.25,line);
  oval(c,-1.4,-.6,1.15,1.12,white);
  c.restore();
  shape(c,open?'M-9 -4L-6 -3Q0 -12 6 0Q0 -8 -5 -1L-6 1Z':
    happy||cool?'M-10 -4L-6 -3L-8 -6Q2 -6 6 0Q1 -3 -5 -1L-5 1Z':
    'M-11 -6L-7 -4L-8 -7L-4 -5Q2 -4 6 1L-5 -2L-5 1L-9 -2L-7 -2Z',line);
  shape(c,'M-6 2Q-3 4 2 4L-4 4.5Z',line);
  shape(c,open?'M-7 -8Q0 -15 6 -7Q0 -11 -7 -8Z':
    cool||happy?'M-8 -7Q-2 -11 6 -5L4 -4Q-2 -8 -8 -7Z':'M-8 -9L-3 -9L7 -5L5 -3.5Z',brow);
}

function mouth(c:Ctx,h:Hero,m:Mood) {
  if(m==='roar'){
    shape(c,'M-8 -2Q0 -5 6 -3L5 4Q0 9 -5 5Z','#611832',1);
    shape(c,'M-7 -2Q0 -4 5 -2.8L5 -1L-5 0Z',white);
    shape(c,'M-4 4Q0 1 4 4Q0 8 -4 4Z','#ff8091');
  }else if(m==='shock')oval(c,0,1,3,4,'#5b1533',1);
  else if(m==='grin')shape(c,'M-8 -1Q0 1 7 -3Q2 8 -8 -1Z',white,1.1);
  else if(m==='dizzy')shape(c,'M-6 1Q-3 -2 0 0T6 0','',1.4,line);
  else shape(c,h==='ish'?'M-6 1Q1 1 6 -2L4 0L0 1.5Z':h==='jade'?'M-5 1L-2 -1L5 0L-2 .5Z':'M-6 1Q-3 0 2 0L6 -1L4 .5Z',line);
}

// The hood and ears turn with the skull. Its lining sits behind the green locks.
function hood(c:Ctx,side:boolean) {
  for(const x of [-23,side?9:21]){
    oval(c,x,-36,9,9,'#222333',1.4);
    oval(c,x,-38,7,5,'#39394a');
  }
  shape(c,'M-38 14L-31 -19Q-27 -41 -4 -42Q20 -44 27 -21L36 12Q32 21 15 26L13 14L-12 11L-21 21Z','#c0c6d5',1.5);
  shape(c,'M-33 14Q-27 -33 0 -31Q25 -29 32 11L18 22L13 12L-12 10L-23 17Z','#747b91');
}
function crown(c:Ctx,side:boolean) {
  shape(c,side?'M-38 14L-32 -18Q-27 -43 -3 -42Q21 -42 28 -18Q9 -29 -14 -19L-25 8L-22 21Z':
    'M-38 14L-31 -19Q-26 -42 -4 -42Q18 -44 27 -21L36 12Q29 -8 18 -16Q0 -25 -22 -16Q-31 -11 -35 16Z','#fcfcff',1.3);
  shape(c,side?'M-35 14L-29 -11L-20 -26L-25 8L-22 20Z':'M15 -34L24 -23L33 4L24 -10Z','#d0d6e2');
  shape(c,side?'M-25 8L-15 -20L-1 -23L-13 -18Z':'M-37 14L-30 -10L-24 -16L-29 -8L-35 16ZM9 -20Q28 -16 35 10Q24 -14 9 -20Z','#77be62');
  oval(c,side?16:10,-33,side?5:9,4,'#303144',.8,.45);
  oval(c,side?-2:-13,-31,3,1.6,'#202130',0,-.25);
}

function fringe(c:Ctx,h:Hero,side:boolean,swing:number) {
  const [dark,base,shine,rim]=hair[h];
  c.save();
  c.translate(side?6:0,-20);
  c.rotate(swing*.55);
  c.translate(0,20);
  if(h==='ish'){
    shape(c,'M5 -31Q-10 -41 -23 -25L-36 -3L-30 -7L-39 3L-24 1Q-18 10 -9 7Q-18 6 -20 0Q0 -5 5 -31Z',base,1.35);
    shape(c,'M3 -28Q-8 -3 -29 -3L-18 -12L-36 0L-25 -1Q-19 9 -10 7Q-18 5 -19 0Q2 -7 3 -28Z',dark);
    shape(c,'M-26 -17Q-14 -39 1 -31L-9 -30L-14 -23L-14 -27ZM-13 -16L-9 -13L-4 -17L-7 -12L-12 -11Z',shine);
    shape(c,'M-26 -20Q-14 -38 0 -32Q-12 -35 -26 -20ZM-8 -11L-4 -16L-6 -12Z',rim);
  }else if(h==='jade'){
    shape(c,'M-19 -24L-16 -5L-12 -16Q-9 -8 -3 -6L-6 -15L1 -4Q9 -10 10 -20L14 -10L19 -19L12 -28Z',base,1.15);
    shape(c,'M-15 -19L-13 -12L-12 -18L-8 -14L-9 -20L0 -15L7 -17L3 -10L1 -7L-5 -17L-2 -11Z',shine);
  }else{
    shape(c,'M-16 -23Q-17 -35 -12 -37Q12 -37 25 -15L32 -19Q29 -6 9 -9L15 -6Q-6 -7 -16 -23Z',base,1.3);
    shape(c,'M-13 -32Q4 -12 28 -15L19 -13L30 -15Q22 -6 1 -13L11 -8Q-8 -13 -13 -32Z',dark);
    shape(c,'M-11 -35Q3 -36 18 -20L9 -25L12 -21ZM-8 -26L0 -22L-2 -25L8 -18L1 -19Z',shine);
    shape(c,'M-12 -36L-2 -35L10 -28L-3 -33ZM-5 -23L2 -20L-2 -20Z',rim);
  }
  c.restore();
}

export function drawCentral(c:CanvasRenderingContext2D,id:string,a:Acting):boolean {
  const h=id==='ishani_menon'?'ish':id==='nour_el_sayed'?'jade':id==='defne_aksoy'?'defne':null;
  if(!h||a.view==='back'||a.view==='rear')return false;
  const side=a.profile, front=!side&&a.square, jade=h==='jade', defne=h==='defne';
  const [dark,base,shine,rim]=hair[h];
  const moving=a.action==='run'||a.action==='guard';
  const m=a.mood==='blink'?'blink':a.action==='dunk'||a.action==='block'?'roar':
    moving||a.action==='gather'?'focus':a.mood??'focus';
  const scan=moving&&m==='focus'&&a.tick!=null&&(a.tick+(jade?11:defne?29:4))%49<2?1.9:0;
  const swing=Math.max(-.11,Math.min(.11,a.whip*.17));
  c.save();
  c.lineJoin='round';
  c.rotate(a.lean*.35+a.tilt);
  c.translate(0,jade?-5.8:defne?-5.3:-6.3);
  const scale=jade?.25:defne?.273:.29;
  c.scale(scale,scale);
  if(jade)hood(c,side);
  if(defne)shape(c,'M-20 5L-32 13L-26 17L-31 21L-15 18Z','#464475',1.2);
  shape(c,'M-23 10Q-32 -6 -21 -25Q-9 -41 9 -32Q27 -26 22 2L16 13L10 8L-15 15L-14 10Z',dark,1.5);
  shape(c,'M-25 -6Q-25 -32 -4 -34Q18 -36 23 -10L13 -21L-7 -23Z',base);
  shape(c,'M3 -33Q16 -32 21 -18L14 -24L16 -19L7 -26L12 -26Z',shine);
  const face=side?'M-11 -12Q4 -27 18 -17Q20 -10 18.6 -3Q18.3 -.5 20.9 2.6Q22 4 19.2 4.9Q18.3 5.2 18.4 7.6Q18.8 9 18 10Q17.5 11 17.6 12Q17 18.7 12.6 19Q5 18 -7 9Z':
    front?'M-19 -14Q0 -32 19 -14L17 6L12 13L0 20L-12 13L-17 6Z':
    'M-17 -15Q0 -30 18 -16L19 5L16 12L6 20L-6 15L-15 6Z';
  shape(c,face,defne?'#ffe5d5':jade?'#ffdbc5':'#ffcbae',1.4);
  c.save();
  c.clip(contour(face));
  shape(c,side?'M-15 -23H22V-12L10 -16L3 -5L0 5L7 15L15 20L-14 15Z':
    'M-22 -25H22V-13L8 -16L-4 -10L-10 -13L-14 2L-8 12L5 21L-18 12Z',defne?'#e8aea6':'#e99483');
  shape(c,defne?'M-16 -22L16 -16L15 -7L5 -8L10 -4L-3 -9Z':
    jade?'M-18 -20L0 -3L7 -10L15 -13L19 -3L20 -21Z':'M-20 6L-8 0L5 -19L-20 -19Z','#a5485466');
  c.restore();
  const ear=side?-8:front?-18:-15;
  oval(c,ear,2,3.6,5.3,'#f9b496',1,-.4);
  shape(c,side?'M-10 2Q-9 -4 -6 3L-8 2L-7 5Z':'M-17 2Q-16 -4 -13 3L-15 2L-14 5Z','#b35b58');
  c.save();
  c.translate(side?10:front?-8.4:-4.8,side?-.65:0);
  if(side)c.scale(.84,.9);
  eye(c,h,m,false,side,scan);
  shape(c,'M-6 5L-2 7L-6 6L-5 8L-8 6Z','#eb9081');
  c.restore();
  if(!side){
    c.save();
    c.translate(front?8.4:12.3,0);
    c.scale(front?-1:-.79,1);
    eye(c,h,m,true,false,scan);
    c.restore();
  }
  c.save();
  if(side){
    shape(c,'M16.4 3.6Q18 4 19.3 3.5L18 4.8Z','#be7065');
    shape(c,'M12 12L15 11.7Q14 13 12 12Z','#e99483');
    c.translate(13,9.7);
    c.scale(.56,m==='roar'||m==='grin'?.53:.68);
  }else{
    c.translate(front?0:5,11);
    shape(c,'M0 -9L2 -5L-1 -6Z','#be7065');
  }
  mouth(c,h,m);
  c.restore();
  // Only the face-framing locks pivot here. Defne's long trail belongs to looseHair.
  if(jade||defne){
    for(const sign of [-1,1]){
      if(side&&sign===1)continue;
      c.save();
      c.translate(sign===1?18:side?-12:-18,-18);
      c.rotate(swing*.55);
      c.scale(sign,1);
      shape(c,jade?'M-2 -4Q2 21 -6 24Q-2 25 0 22Q3 32 -5 47Q6 36 5 22L8 30Q8 2 3 -4Z':
        'M-1 -7Q3 21 -6 23Q-2 24 0 21Q-3 35 10 47Q2 30 5 9Q12 17 6 23Q19 12 -1 -7Z',base,1.15);
      shape(c,'M1 5L3 9L1 25L4 18L3 30L0 23Z',shine);
      shape(c,'M3 1L4 8L2 13Z',rim);
      c.restore();
    }
  }
  if(side){
    shape(c,h==='ish'?'M-10 -18Q-5 -6 -2 5L-1 0L2 4Q-1 -4 5 -17':
      'M-8 -19Q-8 -2 -1 10L-2 3L2 7Q-3 -5 2 -19',base,.9);
    shape(c,'M-6 -13L-3 0L-3 -6L-1 -3L-2 -14Z',shine);
  }
  fringe(c,h,side,swing*.65);
  if(jade) crown(c,side);
  c.restore();
  return true;
}

