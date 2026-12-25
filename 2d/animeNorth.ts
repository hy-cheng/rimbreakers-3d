import type { Mood } from './cast';
import { contour, gold, oval, shape, type Ctx } from './ink';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?: number;
}

const ink='#21172b', white='#fffdf9';
const camille={skin:'#ffe5da',shade:'#d29282',hair:'#e3e5fa',low:'#9198c6',shine:'#ffffff',iris:'#572d72',light:'#e79bff'};
const amara={skin:'#e49961',shade:'#994731',hair:'#332335',low:'#181525',shine:'#af6559',iris:'#642135',light:'#ff9a76'};
const mina={skin:'#ffe6d6',shade:'#d18b72',hair:'#fff2e3',low:'#bea08c',shine:'#ffffff',iris:'#035362',light:'#33ffea'};
type Palette=typeof camille;

function eye(c:Ctx,p:Palette,m:Mood,offset:number) {
  const wide=m==='shock', happy=m==='grin';
  if(m==='blink'||m==='dizzy'){
    shape(c,m==='blink'?'M-10 -2L-6 -1Q0 3 6 0Q0 6 -10 -2Z':'M-7 -5L6 1L-6 5L0 1Z',ink);
  }else{
    const lid=wide?'M-6 0C-6 -8 6 -8 6 0C6 7 -6 7 -6 0Z':
      happy?'M-6 -2Q0 -6 6 0L4 3Q0 2 -5 4Z':
      p===amara?'M-7 -4Q1 -3 6 1Q-4 8 -7 -4Z':
      p===mina?'M-6 -4Q1 -5 6 0Q4 6 -4 4Z':'M-7 -2Q0 -5 6 0Q2 5 -5 3Z';
    shape(c,lid,white);
    c.save();
    c.clip(contour(lid));
    shape(c,'M-7 -7H7V2Q0 -2 -7 0Z','#c9bed5');
    c.translate(offset,0);
    if(wide)c.scale(.68,.7);
    oval(c,0,0,3.55,4.5,p.iris);
    shape(c,'M-3 0L-1 1L0 0L1 1L3 0Q2 4 0 4Q-2 4 -3 0Z',p.light);
    oval(c,0,-.6,1.4,2.6,ink);
    oval(c,-1.6,-.7,1.15,1.2,white);
    c.restore();
    shape(c,wide?'M-9 -4L-6 -3Q0 -11 6 -1Q0 -8 -6 0Z':
      p===amara?'M-11 -7L-6 -5L-7 -7Q2 -5 6 1L-5 -2L-5 1Z':
      'M-11 -5L-6 -4L-8 -7L-4 -5Q2 -6 6 0Q0 -3 -5 -2L-5 1Z',ink);
    shape(c,'M-6 2L-4 3L-5 2L1 4L-4 4Z',ink);
  }
  shape(c,wide?'M-7 -7Q0 -15 6 -7Q0 -11 -7 -7Z':
    happy?'M-7 -7Q-4 -12 6 -6L4 -5Q-3 -9 -7 -7Z':
    p===amara?'M-8 -11L-3 -10L7 -5L5 -3Z':p===camille?'M-8 -7Q-3 -10 6 -6L5 -5Q-3 -8 -8 -7Z':'M-8 -8Q-5 -12 6 -5L5 -4Q-5 -10 -8 -8Z',p===amara?ink:'#834742');
}

// Shared by both starter groups. Coordinates are in the unscaled head frame.
export function drawStarterProfile(c:Ctx,id:string,skin:string,shade:string,iris:string,light:string,m:Mood,scan:number) {
  const regal=id==='amara_okafor', cool=id==='camille_laurent', bright=id==='mina_takahashi';
  const sharp=id==='ji_yeon_park', sporty=id==='dani_reyes';
  const wide=m==='shock', effort=m==='roar', smile=m==='grin';
  const chin=regal||sharp?'C17 18 16.5 22 13 21.8Q1 18 -7 10':
    sporty||bright?'Q16.7 22 12 20.5Q1 17 -7 10':'C17 18 16.5 21.5 13.4 21.2Q2 18 -7 10';
  const jaw='M-14 -13Q-2 -30 17 -19C21 -15 21 -8 20 -3Q19.4 -.5 20.6 1.6L22.7 5Q23 6 20.3 6.6Q19.6 7 19.6 9.5Q20 11 19 12Q19.4 13.2 18.4 14.5'+chin+'L-14 3Z';
  shape(c,jaw,skin,1.1);
  c.save();
  c.clip(contour(jaw));
  c.globalAlpha*=.52;
  shape(c,'M-16 -24H24V-12Q8 -17 0 -10C-7 4 -4 12 14 22H-16Z',shade);
  shape(c,'M4 5Q7 4 11 6Q6 7 4 5ZM17.5 6Q19 5 21 6L19 7Z',shade);
  c.restore();
  oval(c,19.7,4.4,.7,.55,white);

  c.save();
  c.translate(sharp?10:10.6,0);
  c.scale(bright?1.06:.97,wide?1.28:sharp?.97:regal?1.02:bright?1.1:1);
  if(m==='blink'||m==='dizzy'){
    shape(c,m==='blink'?'M-9 -2Q-3 2 6 0Q-2 5 -9 -2Z':'M-6 -4L5 0L-5 4L0 0Z',ink);
  }else{
    const lid=regal||sharp?'M-6 -3Q0 -3.5 6 1Q-1 7.5 -6 -3Z':'M-6 -2Q0 -5 6 .8Q-1 7 -6 -2Z';
    shape(c,lid,white);
    c.save();
    c.clip(contour(lid));
    shape(c,'M-7 -6H7V1Q0 -2 -7 0Z','#cbc4d8');
    c.translate(2.25-scan*.68,.1);
    if(wide)c.scale(.74,.74);
    oval(c,0,0,2.95,4.1,iris);
    shape(c,'M-2.6 .5Q0 2 2.6 .3Q2 4 0 4Q-2 4 -2.6 .5Z',light);
    oval(c,.35,-.6,1.28,2.35,ink);
    oval(c,-1.2,-.65,1,1,white);
    c.restore();
    shape(c,regal||sharp?'M-10 -5L-6 -4L-8 -6Q1 -5.4 6.5 1.4Q0 -2.8 -5 -2.3L-4 0Z':
      'M-10 -4L-6 -3.5L-8 -6L-4 -4.5Q2 -5 6.5 1.3Q1 -3 -5 -1.6L-4 .5Z',ink);
    shape(c,'M-5 1Q-3 3 1 3Q-3 4 -5 1Z',ink);
  }
  shape(c,wide||smile?'M-7 -6Q-2 -12 6 -6Q-2 -9 -7 -6Z':
    effort||regal||sharp?'M-8 -9Q-5 -10 6 -5L5 -3.5Z':'M-7 -7Q-4 -10 6 -5L5 -4Q-3 -8 -7 -7Z',
    regal||sharp||sporty?ink:cool||bright?'#884c47':'#344689');
  c.restore();

  if(effort||smile){
    shape(c,effort?'M11 12Q14 9 18 10.8Q17.5 15 15.5 15Q13 14.5 11 12Z':'M9 10Q13 12 18 10Q15 17 9 10Z',effort?'#76223a':white,.8);
    if(effort)shape(c,'M12 11.8Q14 10 17.5 11L17 12Z',white);
  }else if(wide)oval(c,15.6,12,1.6,2.2,'#76223a');
  else shape(c,m==='dizzy'?'M11 12Q13 10 15 11T18 11L17 12Q14 11 11 12Z':
    cool?'M11 12Q13 10 18 11.5Q14 11 11 12Z':
    sporty||bright?'M9 9.5Q12 12 18 10.6Q13 14 9 9.5Z':'M11 10Q14 11.6 18 10.8Q14 13 11 10Z',ink);
  if(!effort&&!wide&&!smile)shape(c,'M14 13.7Q16 14 17 13.5Q16 15 14 13.7Z',shade);
}

function face(c:Ctx,p:Palette,m:Mood,front:boolean,scan:number) {
  const jaw=front?'M-21 -16Q0 -32 21 -16L19 6Q17 13 0 23Q-17 13 -19 6Z':
    'M-17 -14Q0 -32 22 -16L21 5Q20 13 9 23Q-8 18 -18 8Z';
  shape(c,jaw,p.skin,1.15);
  c.save();
  c.clip(contour(jaw));
  shape(c,'M-24 -24H24V-10L12 -13L5 -7L7 -12L-11 -9L-17 0L-13 9L-16 7L-10 17H-24Z',p.shade);
  c.restore();
  const axis=front?0:9;
  shape(c,front?'M0 2L2 6L0 8Z':'M10 2L14 6L10 8L11 6Z',p.shade);
  oval(c,axis-.6,5,.8,1.3,white);
  c.save();
  c.translate(front?-9:.5,0);
  eye(c,p,m,(front?0:1)-scan);
  c.restore();
  c.save();
  c.translate(front?9:16,0);
  c.scale(front?-1:-.63,1);
  eye(c,p,m,(front?0:-.5)+scan);
  c.restore();
  c.save();
  c.translate(axis,12);
  if(m==='roar'){
    shape(c,'M-8 -2Q-1 -6 6 -3L4 5Q0 9 -5 5Z','#58132a',1);
    shape(c,'M-7 -2Q0 -5 5 -3L4 -1L-5 0Z',white);
    shape(c,'M-4 4Q0 1 4 4Q0 8 -4 4Z','#ff8192');
  }else if(m==='shock')oval(c,0,1,3.3,4,'#58132a',1);
  else if(m==='dizzy')shape(c,'M-6 1Q-4 -2 0 0T5 0','',1.5);
  else if(m==='grin')shape(c,'M-8 -3Q-2 0 7 -2Q1 9 -8 -3Z',white,1);
  else shape(c,p===camille?'M-5 1L-1 -1L5 0L-1 .4Z':p===amara?'M-6 -2Q-1 2 5 0Q-1 4 -6 -2Z':'M-6 -1L-1 0L6 -2Q0 2 -6 -1Z',ink);
  c.restore();
}

function silver(c:Ctx,side:boolean,front:boolean,swing:number) {
  const p=camille;
  if(!side){
    c.save();
    c.translate(front?0:3,0);
    shape(c,'M0 -36Q24 -34 24 -4L25 20L23 15L22 22L15 25Q21 7 16 -9Z',p.hair,1);
    shape(c,'M5 -31L19 -15L21 4L17 -8Z',p.low);
    c.restore();
  }
  c.save();
  c.translate(side?8:front?0:4,0);
  c.transform(1,0,swing,1,0,0);
  shape(c,'M-26 -3Q-24 -34 0 -36Q11 -31 16 -15L20 -11L14 -12L11 -15L12 -8L6 -16Q3 -6 -6 -4L-4 -10L-10 -5L-7 -14Q-19 -4 -13 11L-17 8L-15 25L-20 22L-21 25L-24 17L-27 23Z',p.hair,1);
  shape(c,'M-25 -5Q-22 -31 0 -36Q-16 -28 -18 -14L-12 -21L-22 -3L-21 18Z',p.low);
  shape(c,'M-16 -15L-7 -29L-10 -22L-5 -26L-9 -19ZM-5 -13L2 -25L1 -21L5 -23L2 -16Z',white);
  shape(c,'M-6 -5Q3 -11 4 -25Q5 -11 -6 -5Z',p.low);
  c.restore();
  c.save();
  if(side){
    shape(c,'M-25 -4Q-17 -5 -11 -12L-15 -3Q-23 5 -26 0Z',p.hair,.8);
    shape(c,'M-25 -3Q-19 -4 -15 -8Q-18 -3 -25 -3Z',white);
  }
  if(side){
    shape(c,'M-6 -13Q-10 5 2 12Q-4 5 -1 -8Z',p.hair,.7);
    shape(c,'M-6 -9Q-6 3 0 10Q-4 3 -4 -9Z',p.low);
  }
  c.translate(side?-8:front?17:21,-7);
  c.rotate(side?.24:-.22);
  shape(c,'M-3 -2H4V-.6H-3ZM-3 1H4V2.4H-3Z',white,.65);
  c.restore();
}

function crown(c:Ctx,side:boolean,front:boolean,swing:number) {
  const p=amara;
  shape(c,side?'M-25 -16Q-3 -23 21 -17L22 -10Q-3 -16 -25 -8Z':
    'M-25 -16Q0 -23 25 -16L24 -8Q0 -15 -25 -8Z',gold,1);
  shape(c,'M3 -19L7 -19L4 -13H1Z',white);
  for(const x of side?[-10]:front?[-19,19]:[-16,21]){
    c.save();
    c.translate(x,8);
    c.rotate(-swing*2);
    shape(c,'M0 0L1.5 2L0 3L2 7L0 13L-2 7L0 3L-1.5 2Z',gold,.9);
    shape(c,'M0 4L1 7L0 10Z',white);
    c.restore();
  }
  c.save();
  c.translate(side?8:front?0:4,0);
  c.transform(1,0,swing,1,0,0);
  if(side){
    shape(c,'M-32 11Q-31 -24 -13 -34Q-3 -37 12 -26L-1 -28L-10 -18Q-12 -2 -7 6Q-14 3 -14 -5Z',p.hair,1);
    shape(c,'M-29 -15L-13 -32L-17 -26L-10 -30L-22 -15L-19 -22ZM-4 -33L3 -32L9 -27Z',p.shine);
  }else{
    shape(c,'M-26 4Q-21 -23 -7 -32Q0 -35 3 -25Q13 -38 18 -22L22 5Q15 0 10 -24L4 -19L-2 -20L-4 -24Q-14 -3 -26 4Z',p.hair,1.15);
    shape(c,'M-24 0L-12 -18L-16 -16L-5 -29L1 -23L-5 -26L-14 -10L-12 -15ZM5 -26Q16 -38 18 -13L15 -17L15 -14L11 -28Z',p.shine);
    shape(c,'M-2 -20L-5 -26L3 -20L10 -25L6 -20Z',p.low);
  }
  c.restore();
}

function bob(c:Ctx,side:boolean,front:boolean,swing:number) {
  const p=mina;
  if(!side){
    c.save();
    c.translate(front?0:3,0);
    shape(c,'M3 -35Q29 -34 27 -6L31 2L26 0Q28 16 17 23L20 15L14 20Q23 5 15 -12Z',p.hair,1);
    shape(c,'M17 -20Q27 -5 19 13L20 4L17 -4Z',p.low);
    c.restore();
  }
  c.save();
  c.translate(side?6:front?0:3,0);
  c.transform(1,0,swing,1,0,0);
  shape(c,'M-29 5Q-30 -34 -2 -36Q18 -36 20 -14L23 -8L18 -10L11 -10L8 -16L9 -9L1 -10L-2 -17L-1 -10L-11 -11Q-18 8 -10 22Q-19 17 -20 4L-22 12Q-30 10 -29 5Z',p.hair,1.1);
  shape(c,'M-28 1Q-23 -28 -4 -34Q-15 -29 -21 -12L-17 -16L-23 -1L-23 7ZM-17 -8Q-20 10 -12 19L-16 8Z',p.low);
  shape(c,'M-11 -12L-7 -25L-9 -12ZM1 -11L0 -25L4 -12ZM15 -11L10 -23L18 -10Z',p.low);
  shape(c,'M-15 -18L-10 -29L-5 -30L-8 -23L-4 -26L-6 -21ZM0 -29L6 -28L9 -22L5 -23L4 -21Z',white);
  shape(c,'M-27 -4Q-28 -15 -18 -26Q-25 -15 -26 -4L-25 6Z',white);
  if(side)shape(c,'M-13 -14Q-15 6 -5 12Q-10 5 -8 -11',p.hair,.75);
  shape(c,'M-25 -17L-15 -12L-21 -5ZM-22 -14L-20 -9L-18 -12Z','#99c64c',1);
  c.restore();
}

export function drawNorth(c:CanvasRenderingContext2D,id:string,a:Acting):boolean {
  const p=id==='camille_laurent'?camille:id==='amara_okafor'?amara:id==='mina_takahashi'?mina:null;
  if(!p||a.view==='back'||a.view==='rear')return false;
  const side=a.profile,front=!side&&!!a.square;
  const scanAction=a.action==='guard'||a.action==='run';
  const mood=a.mood==='blink'?'blink':a.action==='dunk'||a.action==='block'?'roar':
    scanAction||a.action==='gather'?'focus':a.mood??'focus';
  const scan=scanAction&&mood==='focus'&&a.tick!=null&&(a.tick+(p===amara?12:p===mina?33:4))%49<2?1.9:0;
  const swing=-Math.max(-.06,Math.min(.09,a.whip*.14));
  c.save();
  c.lineJoin='round';
  c.rotate(a.lean*.35+a.tilt);
  c.translate(0,p===amara?-6.45:p===mina&&!side?-4.65:-6);
  c.scale(p===mina?.275:.25,p===mina&&!side?.228:p===amara?.266:.25);
  if(p===amara){
    oval(c,-13,-32,7,5,p.hair,1);
    shape(c,'M-17 -32L-20 -40L-13 -34L-9 -41L-8 -32Z',gold,1);
  }
  if(side&&p===amara)shape(c,'M-8 5Q-12 27 -5 25Q1 25 0 10Z','#8a4634');
  shape(c,side?'M-25 4Q-31 -36 0 -36Q19 -36 21 -16L12 -16L-5 9L-11 15L-22 22L-20 16L-27 20Z':p===mina?'M-33 -6Q-24 -37 0 -36Q29 -35 27 6L15 16L-17 14L-21 17L-21 13Q-31 13 -34 5L-30 7Q-35 2 -33 -6Z':
    'M-25 3Q-31 -37 0 -36Q25 -36 25 -8L19 9L-11 14L-22 21L-21 16L-27 20Z',p.low,1.3);
  if(p===amara){
    shape(c,'M-24 -21Q-17 -38 3 -35L12 -32Q0 -36 -8 -32L-5 -32Q-15 -30 -24 -21Z',p.shine);
  }else if(p===camille){
    shape(c,'M-25 -6Q-22 -32 1 -36Q-16 -30 -25 -6Z',p.hair);
  }
  if(side)drawStarterProfile(c,id,p.skin,p.shade,p.iris,p.light,mood,scan);
  else face(c,p,mood,front,scan);
  c.save();
  c.translate(side?-9:front?-19:-16,4);
  oval(c,0,0,3,4.5,p.skin,.8);
  shape(c,'M-2 0Q-2 -4 1 -2L0 0L1 3Z',p.shade);
  c.restore();
  if(p===amara)crown(c,side,front,swing);
  else if(p===mina)bob(c,side,front,swing);
  else silver(c,side,front,swing);
  c.restore();
  return true;
}
