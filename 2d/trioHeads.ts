import { look, type Mood } from './cast';
import { valHead } from './valHead';
import { profileLips } from './animeSouth';
import { animePass } from './trio';
import { contour, oval, shape, type Ctx } from './ink';

interface Acting {
  view: string; profile: boolean; square?: boolean; mood?: Mood; action?: string;
  lean: number; tilt: number; whip: number; tick?:number;
}
const ink='#26182a', white='#fffaf2';


function animeEye(c:Ctx, lu:boolean, mood:Mood, profile:boolean, far:boolean, glance=0) {
  const wide=mood==='shock', smile=mood==='grin';
  const brow=lu?'#401929':'#7a392d';
  if(mood==='blink'||mood==='dizzy') {
    shape(c,mood==='blink'?'M-9 -1Q-2 3 6 0Q-2 7 -9 -1Z':'M-7 -4L5 1L-6 5L0 1Z',ink);
    shape(c,'M-7 -5Q-2 -10 5 -5Q-2 -7 -7 -5Z',brow);
    return;
  }
  const lid=wide?'M-6 0C-6 -8 6 -8 6 0C6 7 -6 7 -6 0Z':
    smile?'M-6 -3Q0 -5 6 0L5 3Q1 2 -4 4Z':'M-6 -3Q0 -3 6 1Q3 5 -3 4Q-6 3 -6 -3Z';
  shape(c,lid,'#ffffff');
  c.save();
  c.clip(contour(lid));
  shape(c,wide?'M-7 -7H7V0Q0 -5 -7 0Z':'M-7 -5H7V2Q0 -1 -7 0Z','#c6bed4');
  c.translate((profile?2.1:far?-.4:1)+glance*(far?1:-1),.3);
  if(wide)c.scale(.69,.73);
  oval(c,0,0,3.35,4,lu?'#07352c':'#102653');
  shape(c,'M-2.8 0L-1 1L0 0L1 1L2.8 0Q2 4 0 3.5Q-2 4 -2.8 0Z',lu?'#59e8a7':'#4ad4ff');
  oval(c,0,-.4,1.3,2.4,ink);
  if(!far)oval(c,-1.55,-.45,1.24,1.16,white);
  c.restore();
  shape(c,wide?'M-9 -4L-6 -3Q0 -11 6 -2Q0 -7 -5 -1L-6 1Z':
    smile?'M-10 -5L-6 -4L-7 -6Q0 -6 6 0Q1 -3 -5 -2L-5 1Z':
    lu?'M-11 -5L-7 -4L-9 -7L-5 -5Q2 -6 6.5 1Q.5 -2.8 -5 -1.6L-5 1L-9 -2L-7 -2Z':
    'M-10 -7L-6 -5L-7 -7L-3 -4.5Q1 -4 6.5 1.5Q0 -2 -5 -1.7L-5 1L-9 -2L-7 -2Z',ink);
  shape(c,smile?'M-6 4Q0 1 5 3Q0 2 -6 4Z':'M-6 2L-4 3L-5 2Q-2 4 2 4L-3 4.6Z',ink);
  shape(c,wide?'M-7 -7Q-1 -14 6 -7Q0 -10 -7 -7Z':
    smile?'M-8 -7Q-5 -11 6 -5L4 -4Q-3 -8 -8 -7Z':
    lu?'M-8 -8Q-6 -12 2 -7L7 -6L5 -3Q-4 -9 -8 -8Z':
    'M-8 -11L-3 -10L5 -5L7 -5L5 -2.5Z',brow);
}

function animeMouth(c:Ctx,mood:Mood) {
  if(mood==='roar'){
    shape(c,'M-8 -2Q-2 -5 6 -3L5 4Q1 9 -5 5Z','#53112a',1.1);
    shape(c,'M-7 -2Q0 -4 5.6 -2.7L5 -.5L-4 0Z',white);
    shape(c,'M-4 4Q0 1 4 4Q1 8 -4 4Z','#ff7383');
  }else if(mood==='shock'){
    oval(c,0,1,3.4,4.1,'#57142d',1);
    oval(c,0,3,2,1,'#ff8594');
  }else if(mood==='grin')shape(c,'M-8 -2Q0 0 6 -2Q1 8 -8 -2Z',white,1.1);
  else if(mood==='dizzy')shape(c,'M-6 1Q-4 -2 0 0T5 0','',1.5,ink);
  else shape(c,'M-6 1L-2 -1L5 -.4L6 1L-2 .5Z',ink);
}

function valEyeAccent(c:Ctx,mood:Mood,x:number,sx:number) {
  c.save();
  c.translate(x,0);
  c.scale(sx,1);
  if(sx>0)shape(c,'M-6 3L-2 5L-6 4L-4 6L-7 5Z','#d47b71');
  if(mood==='focus'||mood==='roar'||mood==='grin'){
    shape(c,'M-6 -3.6Q0 -5 6 1Q0 -2.3 -5 -1.6Z',ink);
    if(mood!=='grin')shape(c,'M-5 -8L5 -3L3 -2.6Z','#61152c');
  }
  c.restore();
}

// Keep Val's animated hair and face construction. Reinforce the exposed lid
// and the shadow below the fringe without painting across the moving bangs.
function valAccents(c:Ctx,side:boolean,front:boolean,mood:Mood,glance:number) {
  shape(c,side?'M-19 -7Q-18 -22 -6 -29Q-16 -19 -16 -7L-14 -11L-17 -2Z':
    'M-23 -7Q-22 -20 -11 -28Q-20 -18 -20 -9L-17 -13L-21 -4Z','#73142f99');
  valEyeAccent(c,mood,side?11.5:front?-8.35:-4.7,side?.85:1);
  if(!side)valEyeAccent(c,mood,front?8.35:12.5,front?-1:-.79);
  if(side && (mood==='focus'||mood==='roar'||mood==='grin')){
    // One broad lid and a single amber plane survive the small broadcast tile.
    shape(c,'M4 -3Q11 -4 16 1Q12 7 6 3Z',white);
    c.save();
    c.clip(contour('M4 -3Q11 -4 16 1Q12 7 6 3Z'));
    c.translate(12.4-glance,.4);
    oval(c,0,.3,3.1,3.9,'#791f26');
    oval(c,0,1.2,2.35,2.45,'#ff9038');
    oval(c,.3,.3,1.05,2.1,ink);
    oval(c,-1.5,-.45,1.15,1.1,white);
    c.restore();
    shape(c,'M2 -6L7 -4L5 -7Q12 -4 17 1L10 -1L5 -2L5 0Z',ink);
    shape(c,'M5 6L11 8L6 8L8 10L4 8Z','#e88776');
  }
  if(mood==='focus'&&!side){
    c.save();
    c.translate(front?0:5,11);
    shape(c,'M-5.5 1.2L-2 -.5L4 -.3L5 1L-2 .8Z',ink);
    c.restore();
  }
}

function eye(c: Ctx, green: boolean, mood: Mood, profile: boolean) {
  const wide=mood==='shock'||mood==='dizzy';
  if (wide) c.scale(1,1.33);
  if (mood!=='blink') {
    shape(c,'M-6 -3Q-1 -4 6 -.2L4 3Q0 5 -4 3Z',white);
    const x=profile ? 2.9 : 1.4;
    oval(c,x,.65,2.75,3.15,green?'#104334':'#153b70');
    oval(c,x+0.1,1.8,2,1.8,green?'#61e89b':'#65d5ff');
    oval(c,x,.1,1.28,2,ink);
    oval(c,x-.95,-.25,.82,.9,white);
    shape(c,'M-5 2L-2 4L-5.2 3Z',ink);
  }
  shape(c,mood==='blink'?'M-8 0Q-2 4 6 1Q-1 6 -8 0Z':'M-10 -6L-6 -4L-7 -6Q-3 -6 6 0Q-.5 -2.9 -4 -2L-4 1L-7 -2L-10 -2L-7 -3Z',ink);
  shape(c,wide?'M-7 -7Q-2 -12 6 -7Q-2 -10 -7 -7Z':'M-8 -9Q-3 -9 5 -5L8 -6L5 -3Q-3 -7 -8 -9Z',green?'#481f29':'#76443b');
}

// The far eye disappears behind the bridge before the profile drawing.
// Move the cheek, ear and chin together so the turn also reads in silhouette.
function turnedFace(c:Ctx,lu:boolean,side:boolean,square:boolean,mood:Mood,glance:number) {
  const skin=lu?'#ef9c6c':'#ffe3d1', shade=lu?'#b45343':'#ce826d';
  const cheek=lu?'#db6b4b':'#f5ac98', light=lu?'#ffbf8b':'#fff4e3';
  const jaw=side?'M-16 -16Q6 -30 20 -14Q22 -9 20 -2C19 2 21 3 22.6 5Q23 6 20 6.8L19.3 10Q20 12 18.7 14C17 17 14.5 21 12.5 21Q9 21 0 16L-7 12L-17 4Z':
    square?'M-20 -13Q0 -27 21 -13L19 7L15 14L1 24L-3 23L-15 14L-19 7Z':
    'M-18 -13Q5 -32 21 -13L22 -4L21 2L23 6L20 13L12 24L8 23L-10 13L-16 6Z';
  shape(c,jaw,skin,1.24);
  c.save();c.clip(contour(jaw));
  shape(c,side?'M-19 -19H21V-8L13 -12L5 -6L1 6L-3 8L6 17L16 23L-14 17Z':
    square?'M-24 -19H24V-8L11 -11L4 -5L-5 -9L-12 -4L-14 7L-10 15L0 23L-18 18Z':
    'M-20 -20H25L21 -9L15 -11L10 -6L3 -11L-3 -5L-7 6L-3 13L9 23L-14 16Z',shade);
  shape(c,side?'M5 4L11 6L6 6L9 9L3 7Z':square?'M-15 5L-6 6L-10 7L-8 9L-14 7ZM9 6L16 5L11 8Z':
    'M-6 4L5 6L-1 7L2 10L-5 8Z',cheek);
  shape(c,side?'M17 5L20 4L22 5.5Z':square?'M-2 4L0 6L-2 8Z':'M9 4L12 5L13 7L10 8Z',light);
  c.restore();
  if(side)shape(c,'M17 6L21.4 5.6L19 7Z',shade);
  else{
    c.save();c.translate(square?10:18.2,.8);c.scale(square?-.88:-.43,.92);
    animeEye(c,lu,mood,false,true,glance);c.restore();
    shape(c,square?'M1 4L3 7L1 8Z':'M13 2L17 7L13 8L15 6Z',shade);
  }
  c.save();c.translate(side?10.1:square?-6.6:3.7,.9);
  c.scale(side?.94:square?.95:1.08,lu?1.04:.98);
  animeEye(c,lu,mood,side,false,glance);c.restore();
  c.save();c.translate(side?14.5:square?1.5:10,side?12:13.4);
  if(side)profileLips(c,mood,lu);
  else if(mood==='grin'){
    shape(c,lu?'M-8 -1Q-2 0 7 -3Q2 7 -5 3Z':'M-9 -1Q-5 -2 1 -1L7 -4Q4 5 -1 4Z',white,1.22);
    if(!lu)shape(c,'M-9 -1L-6 0L-4 3Z M5 -2L7 -4L5 .5Z',ink);
  }else if(mood==='focus'){
    shape(c,lu?'M-7 -1Q-2 1 6 -1L4 1Q-5 2 -7 -1Z':'M-7 1L-3 -1L5 -1L6 .8L-3 .4Z',ink);
  }else animeMouth(c,mood);
  c.restore();
  const ear=side?-4:square?-17:-11;
  oval(c,ear,5,4,5,skin,.87,-.4);oval(c,ear,5,2,2.5,shade);
}

function features(c:Ctx, lu:boolean, side:boolean, mood:Mood,square:boolean,glance:number) {
  if(animePass)return turnedFace(c,lu,side,square,mood,glance);
  const skin=lu?'#ec9b6b':'#ffe0ce', shade=lu?'#b75743':'#cd846e';
  shape(c,side?'M-19 2L-17 -18Q9 -28 20 -14L21 -4L20 1L25 7L21 8L21 11L20 13L20 15L17 23L5 21L-9 13Z':'M-20 -14L-16 9Q-11 18 7 25L19 13L22 2L21 -15L-5 -23Z',skin,1.12);
  shape(c,side?'M-14 11L-9 -6L-2 -8L1 -5L13 -13L20 -7L20 -16L-9 -21L-18 1ZM-8 11L5 20L16 23L5 22L-10 14Z':'M-16 9L-10 6L-7 -6L3 -11L10 -7L11 -11L20 -7L20 -17L-13 -21ZM-14 10L7 25L-7 18Z',shade);
  if(!side) {
    c.save(); c.translate(17,.8); c.scale(-.56,.91); eye(c,lu,mood,false); c.restore();
    shape(c,'M10 3L13 7L10 8Z',shade);
    shape(c,'M9 4L11 6L9 6.5Z',white);
  }
  c.save(); c.translate(side?13:1,1); c.scale(side?.83:1,1); eye(c,lu,mood,side); c.restore();
  c.save(); c.translate(side?17.7:8.6,13.1); if(side)c.scale(.59,1);
  if(mood==='roar'||mood==='shock'){
    shape(c,'M-7 0Q0 -3 6 0L4 5Q2 7 -3 5Z','#651731',.8);
    shape(c,'M-6 0Q1 -2 6 0L4 1L-4 2Z',white);
    shape(c,'M-2 5Q0 2 4 4L3 5Z','#ff8b87');
  }else if (mood==='grin')shape(c,'M-7 -1Q0 1 6 -1Q1 6 -7 -1Z',white,.88);
  else shape(c,'M-5 1Q-1 -1 5 0M-2 3L0 3','',1,ink);
  c.restore();
  const ear=side?-4:-15;
  oval(c,ear,5,4,5,skin,.8,-.4); oval(c,ear,5,2,2.5,shade);
  shape(c,'M8 18L12 16L10 18Z',white);
}

function blonde(c:Ctx, side:boolean, mood:Mood,square:boolean,glance:number) {
  const shadow='#b87751', honey='#efb882', light='#ffe4c2';
  shape(c,animePass?'M20 -9Q25 -22 4 -28Q-20 -36 -27 -12Q-31 -2 -39 -3L-30 1Q-30 13 -39 17L-28 14Q-29 18 -34 21Q-23 21 -17 15L-22 23L-8 16L-3 -8Z':'M20 -9Q25 -22 4 -28Q-20 -36 -27 -12Q-32 -3 -39 -3L-31 0Q-28 11 -39 17L-27 15Q-29 21 -34 23L-18 19L-21 24L-7 18L-8 24L-1 19L-3 -8Z',shadow,1.1);
  if(!side)shape(c,'M15 -19Q29 -13 27 7Q28 16 35 17Q27 19 24 16L28 21L14 17Z',honey,1);
  features(c,false,side,mood,square,glance);
  c.save(); if(side)c.translate(6,0);
  else if(animePass)c.translate(square?-6:1,0);
  shape(c,'M1 -26C-17 -31 -27 -18 -30 -5Q-31 -1 -37 1L-32 0Q-30 8 -37 14L-27 10L-32 18Q-20 19 -17 10L-20 15Q-16 15 -12 12L-11 20L-7 14Q-3 16 0 14Q-10 9 -6 -6L-2 -15Q3 -5 12 -3Q5 -9 7 -15Q13 -8 18 -10L16 -18L25 -8Q24 -23 9 -28Q5 -30 1 -26Z',honey,1);
  if(animePass)shape(c,'M-31 2L-26 5L-20 -4L-22 11L-16 6L-18 12L-27 16L-24 8L-33 12ZM-11 -7Q-12 7 -3 13L-9 11L-10 16L-14 6ZM0 -20Q2 -7 10 -4L3 -11Z','#ad6245');
  shape(c,'M-31 6Q-29 -8 -21 -16L-26 -3Q-14 -26 1 -25Q-7 -24 -9 -7L-13 -3L-10 8L-17 2L-16 8L-20 13L-19 -3L-23 6L-22 0Z',light);
  shape(c,'M-26 -6Q-17 -29 2 -26Q-7 -25 -15 -12L-14 -18L-20 -10L-19 -15Z',white);
  shape(c,'M1 -26Q14 -31 23 -13L14 -22L16 -13L6 -18Q3 -14 9 -6Q0 -13 1 -26Z',light);
  shape(c,'M-3 -23Q-11 -15 -9 2M-20 5Q-21 -12 -11 -20M-5 -23Q1 -8 9 -4M3 -24Q10 -24 17 -15','',.76,'#965038');
  shape(c,'M-12 -13L-7 -18L-8 -14L-4 -18L-8 -7L-8 -11L-14 -7ZM4 -23L9 -19L6 -19L7 -16Z',white);
  shape(c,'M-22 -21Q-12 -30 0 -26Q-7 -27 -13 -22L-12 -24L-25 -14Z',light);
  shape(c,'M-22 -17Q-32 0 -29 4Q-25 6 -19 5Q-28 5 -22 -17ZM-14 -7Q-15 12 -7 14L-14 10Z','#cd8657');
  shape(c,'M-15 -14Q-24 -2 -15 10Q-22 4 -19 -8M-8 -18Q-14 -3 -1 9Q-11 3 -7 -7','',.8,'#864d3e');
  shape(c,'M-22 2Q-19 8 -26 13L-23 8L-27 12Z',light);
  if(animePass){
    shape(c,'M-28 -6Q-20 -29 1 -26Q-16 -23 -19 -8L-19 -14Z M-6 -24Q-3 -10 10 -4Q-2 -5 -6 -13Z',light);
    shape(c,'M-8 -23Q-6 -10 10 -4L7 -4Q-1 -5 -5 -12Z','#b97955');
    shape(c,'M-29 -2Q-28 12 -38 14Q-26 13 -24 4L-25 10L-21 1Z',light,.78,'#955139');
  }
  c.restore();
}

function brunette(c:Ctx,side:boolean,mood:Mood,square:boolean,glance:number) {
  const dark='#2a1a2b', main='#583040', shine='#97515a', mint='#b2ecb2';
  shape(c,animePass?'M23 -8Q19 -28 0 -29Q-22 -36 -30 -8Q-37 6 -45 8L-34 6Q-38 15 -46 16Q-33 20 -18 8Q-21 16 -28 22Q-14 21 -5 13L0 5L6 -16Z':'M23 -8Q19 -28 0 -29Q-22 -36 -30 -8L-40 8L-29 5L-42 19L-21 13L-27 21L-5 13L0 5L6 -16Z',dark,1);
  features(c,true,side,mood,square,glance);
  shape(c,'M-32 -6Q-28 -34 -6 -32Q9 -33 18 -21L22 -15L9 -16L-7 -11L-18 5Z',main,1);
  shape(c,'M-27 -14L-17 -24L-20 -18L-8 -26L-15 -17L-22 -10ZM-23 -2L-29 9L-26 8L-34 15L-18 8L-20 2Z',shine);
  shape(c,'M-25 -10Q-8 -17 20 -20L23 -11Q14 -14 -23 -3Z',mint,1);
  shape(c,'M-21 -8L1 -16L-7 -11L5 -14L-16 -6Z','#60b67f');
  if(!animePass)shape(c,'M-27 -10Q-32 -19 -43 -14L-34 -21L-26 -17L-31 -26L-21 -16Z',mint,1);
  if(side) {
    // Expose the band over the temple as the fringe turns away.
    shape(c,'M-25 -13L-6 -14L-9 -7L-27 -4Z',mint,.8);
    shape(c,'M-27 -8L-12 -12L-18 -8L-12 -9L-26 -5Z','#61b984');
    if(!animePass)shape(c,'M-27 -9Q-30 -6 -35 3L-35 -3L-40 1L-30 -13Z',mint,.8);
  }
  c.save(); if(side)c.translate(5,0);
  else if(animePass&&square)c.translate(-6,0);
  shape(c,'M-6 -30C-24 -24 -19 -5 -38 7L-29 6L-35 11Q-15 9 -7 -12Q-9 -3 -5 1Q-6 -13 2 -24L10 -18L9 -23Q17 -12 27 -11Q18 -19 15 -25Q11 -34 2 -29Q0 -35 -6 -30Z',main,1.15);
  if(animePass)shape(c,'M-31 9Q-17 4 -9 -15L-16 -7L-12 -17L-24 3ZM-5 -22L-7 -6L0 -23L-4 -19ZM10 -26Q17 -16 23 -13L16 -16Z',dark);
  shape(c,'M-30 4L-19 -12L-21 -6L-5 -28Q-10 -23 -13 -11L-14 -14L-19 -6L-18 -10ZM2 -28Q9 -32 18 -19L12 -22L14 -18Z',shine);
  shape(c,'M-20 -12L-13 -21L-15 -15L-9 -20L-16 -11L-16 -15ZM6 -27L11 -23L7 -24Z','#edaca2');
  shape(c,'M-9 -25Q-11 -12 -26 3M1 -27L-5 -15','',.8,dark);
  shape(c,'M-18 -17Q-28 -4 -33 -5Q-30 -1 -24 -5Q-18 -9 -14 -20ZM-11 -12C-18 3 -14 7 -7 5Q-10 5 -8 1Q-14 5 -11 -12Z',main,.65);
  shape(c,'M-26 -8Q-6 -31 -1 -30L-7 -26L-5 -26Q-11 -24 -26 -8Z','#c48281');
  c.restore();
  if(animePass){
    shape(c,'M-24 -10C-32 -30 -42 -9 -54 -15Q-49 -7 -38 -13Q-30 -16 -26 -6Z',mint,.94);
    shape(c,'M-24 -9Q-30 -11 -38 -4L-47 -2Q-36 1 -29 -4L-24 -4Z','#6aba91',.84);
    shape(c,'M-23 -5Q-15 -16 -6 -24L-17 -9Z',shine);
  }
}

// Called at the neck socket. The game already mirrors the drawing with travel.
export function drawTrioHead(c:Ctx,id:string,a:Acting):boolean {
  if(a.view==='back'||(id!=='freya_lindqvist'&&id!=='val_kovacs'&&id!=='luana_ferraz'))return false;
  const side=a.profile;
  const mood: Mood = animePass && a.mood==='blink' ? 'blink' :
    a.action==='dunk'||a.action==='block' ? 'roar' :
    a.action==='guard'||a.action==='gather'||a.action==='run' ? 'focus' : a.mood ?? 'focus';
  // Two held exposures during a low-pressure scan. Never advance a timer
  // from draw calls or interrupt the release, recoil or blink.
  const glance=animePass && mood==='focus' && (a.action==='guard'||a.action==='run') &&
    a.tick!=null && (a.tick+(id==='val_kovacs'?8:id==='luana_ferraz'?21:0))%49<2 ? 1.9 : 0;
  c.save();
  c.rotate(a.lean*.35+a.tilt);
  // Seat the short bob just above the jersey collar in profile.
  c.translate(0,id==='freya_lindqvist' ? -4.6 : id==='val_kovacs' && side ? -5.8 : -6.7);
  if(id==='val_kovacs'){
    c.scale(.262,.266);
    if(animePass&&side){
      // Crop only the projecting edge. Keep the original swinging fringe and braid.
      const edge='M18 -2C17.4 1 19 2 20.2 4.4Q20.5 5.1 18.1 6L17 9Q17.6 11 16.7 13Q14.7 19 11.6 19L6 16.8';
      c.save();
      c.clip(contour(edge+'L10 20.6H100V100H-100V-100H100V.4L18 -2Z'));
      valHead(c,look(id,0),mood==='roar'?'focus':mood,a.whip,false,'profile');
      c.restore();
      shape(c,'M7.5 8L11 7H16.9V14L15.5 16H9Z',look(id,0).skin);
      shape(c,edge,'',1.2);
      c.save(); c.translate(12.3,11.2);
      profileLips(c,mood,false);
      c.restore();
    }else valHead(c,look(id,0),mood,a.whip,false,side?'profile':a.square?'front':'quarter');
    if(animePass)valAccents(c,side,!!a.square,mood,glance);
  }else{
    c.scale(.25,.25);
    if(id==='freya_lindqvist')blonde(c,side,mood,!!a.square,glance);
    else brunette(c,side,mood,!!a.square,glance);
  }
  c.restore();
  return true;
}
