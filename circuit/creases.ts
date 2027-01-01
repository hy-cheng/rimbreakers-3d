import type { OpponentId } from './lineup';
import { greenhouse } from '../greenhouse/active';
import type { Panel } from './prints';

// Shapes are painted in the cut's bind coordinates. A pinch below a belt
// stays on the loaded leg even when the knees exchange in a crossover.
type Ctx=CanvasRenderingContext2D;
function shade(c:Ctx,ink:string,path:string){
  c.fillStyle=ink;c.fill(new Path2D(path));
}
function gathered(c:Ctx,id:OpponentId) {
  const paper=id==='unc-afro',heavy=id==='unc-brace',drop=id==='specs';
  const shadow=paper?'#773E2D5E':drop?'#100E49B8':'#330F23A1';
  const reflected=paper?'#FFFFF8B3':drop?'#586ED895':'#EC774842';
  if(drop) {
    shade(c,shadow,'M-9 75 Q-5 72 -4 64 Q-6 71 -9 72 M-5 50 Q-4 66 .4 70 Q-2 63 -3 57 L.6 62 L-2.7 54 Z M2 70 Q5 58 3.1 48 L2 58 L.8 55 Q2.7 61 2 70 M8 73 L7.2 54 L6.3 63 Z');
    shade(c,reflected,'M-5.2 55 Q-7.9 68 -5.85 68 L-4.6 63 L-4 68 L-4.1 61 Z M.5 73 L1.69 61 L-.55 60 Z');
    return;
  }
  shade(c,shadow,heavy?
    'M-10 70 Q-3.1 67.5 1 68 Q-3 66.3 -9.4 68 M-10 63 Q-6 66 -1.3 65.7 L-5 64.7 L-2.5 64.3 Q-5.5 64.3 -7.7 63 M10 67 Q6 64 2 64 Q5.5 65.3 10 69 M-7 61 Q-4 63 1 63 L-2.1 62.4 L5.4 61 Z':
    'M-9 69 L-3.7 72 L-6.87 68.22 L-2.93 70.33 L-7.1 66 Z M-9 63 Q-5.3 67 -1.1 67.3 Q-3.2 66.5 -6 63 M7.4 75 L5.1 67 L4.45 71 L2 74.7 L5.2 69.9 Z M8 64 L4 66.5 L6.1 63 L-.8 65.1 Q4.5 62.3 8 62 M-6 61.3 L-3.48 63.15 L.18 63.2 L-2.1 62.55 L3.1 61.3 Z');
  shade(c,reflected,heavy?'M-7 72 Q.3 72 3.5 68.2 Q-1.2 69.57 -5 69.69 Z':
    'M-6.6 76 L-5.28 71.92 L-2.6 75.53 L-4.3 71.3 L-1.4 72.2 L-4.37 68.59 Z M-6 62.42 Q-3.15 66.21 1 66.6 Q-3.1 65 -6 62.42 M3.4 77 L5.1 71 L6.1 73 Z');
}

function folds(c:Ctx,id:OpponentId) {
  const retro=id.startsWith('unc-'),cream=retro&&id!=='unc-brace';
  const dark=cream?'#733A2C62':id==='unc-brace'?'#4D0E22A9':'#080617A6';
  const ridge=cream?'#FFFFF6D6':retro?'#E2674255':id==='kahuna'?'#3F969D55':'#8088BD32';
  // The inner seam fans out on the tension side of each leg.
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    if(sign<0)c.transform(1,.124,0,1,0,-.08);
    shade(c,dark,'M0 50.6 Q1.65 56 5.9 57.69 L2.42 54.57 L6.8 55.9 Q3.5 54.76 .88 51.14 L4.86 52.3 L1.83 50.55 L6.3 47 Q1.14 49.94 1.35 47.36 L.37 43.2 Z');
    shade(c,ridge,'M1.91 51.26 L6.71 55.06 L3.41 51.38 L6.16 51.04 L1.42 50.34 L5.6 48.18 Z');
    shade(c,dark,'M.26 60 L1.4 56.8 L1.5 58.5 L3.07 56.4 L2.61 60 Z M3.4 60 L4.5 57.4 L4.78 60 Z M7.4 46 L9.45 52.7 L9.32 45.79 Z');
    if(!retro){
      shade(c,dark,'M4.91 51 L6.73 43 L4.7 45.5 L2.1 39.5 L3.57 46.18 L5 44.8 Z M8 54 L8.4 45.2 L10.1 40 Z');
      shade(c,ridge,'M2.8 48 L3.04 44 L1.65 42.1 L2.38 40 L.91 42.56 Z M5.28 51.1 L7.26 48.73 L7.18 43.8 Z');
    }
    c.restore();
  }
}
export function drapery(id:OpponentId,panel:Panel,c:Ctx){
  const slim=id==='ren'||id==='rin',retro=id.startsWith('unc-');
  c.save();
  if(slim){
    if(panel==='vest'){
      shade(c,'#09194886','M-5.6 72 Q-.86 70 0 71 Q2 70.3 5.8 72.4 C3.9 68.81 .6 69.8 0 69.9 Q-3.47 69.7 -5.6 72 M-5 66 Q-3 67.2 -1.27 66.64 Q-3.23 66.5 -4.88 65 M4.88 64.2 L1.48 65.3 L4.8 64.93 Z');
      shade(c,'#A1BDFF2A','M-4.9 76 Q-3 77 -1 75.38 L-.88 73.6 Q-2.9 74.71 -5.12 73.59 Z M1.2 76 Q4.49 75.58 4.89 73.95 L1.2 74.79 Z');
    }
    if(panel==='shorts'){
      shade(c,'#0D194F9B','M0 50.66 Q1.5 55 4.92 55.97 Q2.54 54.68 .59 51.06 L.48 45 L-.48 45 L-.79 51.2 Q-3.73 54.27 -5.46 55.2 Q-2.82 54.82 0 50.66');
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        shade(c,'#94B3FE22','M4.95 52.88 Q6.19 50.64 5.75 46.21 L4.14 47.52 Z');
        c.restore();
      }
    }
  }else if(panel==='vest'){
    if(retro||id==='specs')gathered(c,id);
    else if(id==='streamer')shade(c,'#190F3860','M-9 73 L-3 69.6 L4 72 L1 69.07 H-8 Z');
    else {
      shade(c,'#07031C6A','M-9 74 L-6.6 69.2 L-3.4 71.45 L-7.13 67.16 Z M7.96 78 L5.82 72.54 L7.79 74.87 L5.64 69.6 L8.26 72 Z M-10 63 Q-7 67 -.04 67.8 L-6.84 64 L-2 64.69 Q-6 63.93 -7.11 62.7 Z M9 66 L3 69 L7 65 L4.93 65 Q6.4 64 9.5 64 Z');
      shade(c,'#9DC8F02F','M-6.8 75 L-1.9 76.9 L-3.12 74.3 L-6 73 Z M2 73 L5 77.2 L3.87 74.23 Z M-5 62.7 L-1 65.6 L5 64.06 L.88 64 Z');
    }
  }else if(panel==='shorts')folds(c,id);
  else if(!greenhouse&&panel==='belt'&&retro){
    for(let x=-11;x<11;x+=.42){
      c.fillStyle='#39152655';c.fillRect(x,58,.12,6);
      c.fillStyle='#FFF4CF36';c.fillRect(x+.13,58,.056,6);
    }
  }
  c.restore();
}

// Give each limb a chart. The flexor planes follow the skinned vertices.
export function blockIn(c:Ctx,id:OpponentId,back=false){
  const veteran=id.startsWith('unc-'),wire=id==='unc-afro',strong=id==='unc-towel'||id==='kahuna';
  const warm=wire?'#5B222776':strong?'#7829375A':veteran?'#A743324F':'#AB44392D';
  const bounce=wire?'#FFB6804D':veteran?'#FFF4CB70':'#FFE3D844';
  const side=(chart:number,fn:()=>void)=>{
    c.save();c.translate((chart-1.5)*14,0);
    c.beginPath();c.rect(-6.94,14,13.87,67);c.clip();fn();c.restore();
  };
  for(const hand of [0,1]){
    if(!greenhouse&&id!=='landlord'&&id!=='blackout'&&id!=='mimic')side(hand,()=>{
      if(back){
        shade(c,warm,'M-3.75 42 L-2.96 39.6 L-.26 33.83 L-.78 34.49 L-2.74 37.38 M-.88 33.72 Q.44 31.98 1.89 32 L.68 31.39 L.32 30.7 L-.1 31.76 Z M-1.88 24.91 Q-.46 22.98 .77 23.69 Q-.07 22.33 -.87 20.66 Q-.83 22.11 -1.88 24.91');
        if(strong||veteran)shade(c,bounce,'M1.47 29.51 Q2.77 26.87 1.32 24.79 L.56 23.99 L.71 26.74 Z M-.73 29.52 Q-2.78 27.77 -1.38 25.72 L-1.01 28.09 Z');
        return;
      }
      if(strong||veteran){
        shade(c,warm,'M-4.6 45 Q-3.4 42 -3.72 39 L-.89 35.3 L-2.8 36.62 L-1.84 33.53 L-4.21 35.6 Z M.31 34.33 Q2.95 38.4 3.71 43.1 L3.72 39.61 L1.65 34.96 Z M-2.3 32.5 Q-1.02 31.47 .88 31.17 L2.02 32.25 Q1.64 30.44 .36 30.65 Q-1.75 31.26 -2.3 32.5 M-2.11 30.2 L-1.45 32.72 L-.83 31 Z M-2.49 26.51 L-.94 29.7 L-1.8 23.5 L-1.4 25.6 L-1.97 21.72 Z M1.91 30.54 L3.17 27.5 L1.69 24.83 L2.4 27.31 Z');
        shade(c,bounce,'M-2.25 43.5 L1.2 45.1 L-.3 37.5 L-.8 39.2 L-1.11 37.11 Z M-1.38 33.45 Q-.8 34.39 .41 34.13 L.83 33.18 L-.46 32.13 Z M.06 30.3 L1.02 28 L-.2 21.43 Z');
      }else{
        shade(c,warm,'M-3.64 44 L-1.32 35 L-.61 34.1 L-1.92 34.69 L-3.04 39.4 Z M-.7 31.48 Q.33 31.04 1.05 31.72 Q.67 30.07 -.7 31.48 M2.2 33.75 L2.04 31.31 L1.59 32.61 Z M-2.96 27 L-1.6 28 L-2.24 21.34 Z');
        shade(c,bounce,'M-1.65 42 L-.54 43.41 L-.73 39.51 Z M-.86 33.74 Q-.15 34 .84 33.46 L-.14 32.78 Z');
      }
    });
    if(id!=='landlord'&&id!=='specs')side(2+hand,()=>{
      const sleeve=id==='ren'&&hand===0||id==='rin'&&hand===1;
      if(id==='mimic'||id==='blackout'||sleeve){
        c.save();
        if(id==='blackout'){
          // The compression sleeve ends on the forearm. Its printed
          // creases must stop there too, leaving a bare elbow.
          c.beginPath();c.rect(-7,49,14,13.32);c.clip();
        }
        shade(c,sleeve?'#81112F44':'#06082295','M-2.7 64 L.76 63 L-1.88 61.62 L-.44 62.82 Z M-2.22 59.35 L.43 62.45 L-1.39 58.78 L-.68 53.23 Z');
        shade(c,sleeve?'#FAFFF62E':'#BECCFF36','M1.67 60.83 L.94 53.35 L.57 59.69 Z M1.01 69.48 L1.76 69.65 L1.33 64 Z');
        if(sleeve)shade(c,'#42163F61','M-3 71.32 H3 V71.61 H-3 Z');
        if(id==='blackout')shade(c,'#15131F','M-7 61.82 H7 V62.32 H-7 Z');
        c.restore();
        if(id==='mimic')return;
      }
      c.globalAlpha*=back?.32:strong||wire||id==='blackout'?.58:.8;
      if(!greenhouse){
        if(back){
          shade(c,warm,'M-2.36 77.22 L1.67 74.83 L-.23 75.53 L.34 74.65 Z M-2.12 70.34 Q-2.16 67.5 .35 65.11 L-.58 67.77 Z M-.85 64 L1.56 64.3 L.38 62.31 Z');
          return;
        }
        shade(c,warm,'M-2.96 78.52 Q-.32 77 1.31 74.05 Q-1.01 75.68 -2.3 75.74 L-1.1 73.67 L-2.38 73 Z M2.28 76.29 Q1.18 73 .53 72.49 L1.88 73 Z');
        shade(c,bounce,'M-1.21 78.48 L.9 79.37 L2.06 77.4 Q1.38 77.98 1.37 77.1 Z');
        if(sleeve)return;
        if(veteran||strong){
          shade(c,warm,'M-2.74 71.44 Q-1.97 68.66 -.26 67.3 L-1.8 68 L-1.35 65.78 L-.23 64.28 L-2.46 65.87 Z M.42 66.87 Q2.19 69.2 2.47 72.36 L2.68 69.18 L1.19 66.75 Z M-1.74 63.15 L1.11 64.61 L-.85 63.08 L-.34 62.23 Z M-1.83 61.69 L-.23 59.94 L-.86 55.48 L-1.17 58.34 Z M1.89 60.15 L1.38 59.12 L.49 54.47 L1.84 58.31 Z');
          shade(c,bounce,'M-1.53 70 Q.1 72.18 .89 71.66 L.18 67.54 Z M-.48 60 L.63 61 L.28 56.45 Z');
        }
      }
      if(!back&&id==='unc-brace')for(let i=0;i<19;i++){
        c.fillStyle='#95432888';c.beginPath();
        c.arc(1.64*Math.cos(34.24*i),67+12*((i*.409)%1),.058+(i%4)*.021,0,Math.PI*2);c.fill();
      }
    });
  }
}

// Separate tension from the shoulder blades and the back of the waistband.
export function backDrape(id:OpponentId,panel:Panel,c:Ctx){
  const retro=id.startsWith('unc-'),slim=id==='ren'||id==='rin';
  const white=id==='unc-afro'||id==='unc-towel'&&panel==='shorts';
  const p=white?'#71321A4A':retro?'#44132662':'#050B295F';
  const hi=white?'#FFFBEDB0':retro?'#F3784E51':'#8598FF21';
  if(panel==='vest'){
    shade(c,p,'M-8 76 Q-6 71 -2 69 Q-5 69.4 -8 72 Z M7 77 L4 72 L1 70 L4.59 71 L5 69.75 Z');
    shade(c,hi,'M-4 77 Q0 79.9 4 77.1 L.5 78.96 L-2 78.7 Z M-3.71 75 L-1.46 76 L-1.56 68 Z');
    if(!slim&&id!=='streamer')shade(c,p,'M-7.94 67 Q-3.3 66 -1.14 63.2 L-4.3 64.6 L-2.2 62.86 L-6.8 64.25 Z M7 69 L2.6 64.8 L6.5 66.75 L2.1 62.77 L8.62 65 Z');
  }
  if(panel==='shorts'){
    if(slim){
      shade(c,p,'M-.25 60 L-.04 50 L.37 52 Z M-8.7 45.25 Q-6.44 44.9 -.63 45.77 Q-2.37 45.11 -8.79 44.91 M.61 45 Q6.32 45.69 8.95 45.1 L8.7 44.95 Z');
    }else{
      shade(c,p,'M-6 60 L-5.1 55 L-4.14 58.55 L-3.81 55.56 L-3.21 60 M-2.9 60 L-1.62 55.04 L-.7 59 Z M3.18 60 L1.16 54 L3.18 57.12 L4.08 55.16 L6.01 60 Z M-6.24 51 L-2.86 49.68 L-6.17 47.69 L-.3 49.36 L-.14 52 Q-2.3 50.1 -6.24 51 M.66 49 Q4.82 49 7.3 51 L3.08 50.4 L3.48 51.14 L.07 50 Z');
      shade(c,hi,'M-6.37 52.47 L-3.21 52.03 L-4.87 54 Z M.66 48 L3.83 48.2 L5.55 46.01 Z');
    }
  }
  if(panel==='belt'&&retro)drapery(id,panel,c);
}
