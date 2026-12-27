import {gold} from '../../../2d/ink';
import {bone,cap,glint,ink,padded,paper,pen,heel,shadow,type Brush} from './leather';
import type {Pair} from './pairs';

// Painted quarters on the court and track shoes. These are measured on
// the side of the last, including the heel return to the left of -4.68.
export function court(c:Brush,d:Pair,id:string){
  const {cut,shoe:[dark,base,trim]}=d;
  const {panel,fill,line,stitch}=pen(c);
  switch(cut){
    case 'street':
      panel(trim,'M-7.47 2.42 L-3.96 2.99 L-2.31 4.8 L1.58 7.5 L3.47 6.73 L-.97 4.79 L3.71 3.07 L4.63 4.16 L5.19 1.35 L1.42 1.42 L2.09 2.45 L-2.36 3.38 L-6.72 1.62Z');
      panel(paper,'M-7.63 5.68 L-3.7 5.33 Q-1.04 3.27 .74 2.71 L.32 2.14 Q-1.96 2.49 -4.13 4.03 L-7.61 4.31Z');
      padded(c,base,paper);
      panel(trim,'M-4.16 6.97 L-2.09 5.56 L-3.72 5.73Z');
      cap(c,base,true);
      fill('#FCF8EF70','M6.73 3.96 L8.04 3.92 L9.94 3.49 L8.03 3.61Z');
      stitch('M-3.42 5.22 L-.27 2.84 M-.91 4.45 L2.89 3.14');
      heel(c,base,trim,paper,'chevron');
      break;
    case 'kat':
      panel(dark,'M-7.5 6.47 L-2.17 5.68 L.32 3.41 L.01 1.69 L-4.48 2.25 L-7.52 1.78Z');
      panel(bone,'M-7.57 6.37 L-3.67 5.94 Q-2.87 5.24 -1.43 5.19 L1.96 7.24 L3.47 6.12 L1.15 4.48 L3.65 1.53 L1.21 1.35 L-.87 3.78 L-1.16 3.17 L-3.41 4.74 L-7.37 4.95Z');
      padded(c,base,'#D24A31');
      cap(c,base);
      panel(bone,'M5.23 3.69 Q6.64 4.55 7.92 4.05 L10.08 3.67 L9.73 3.44 Q7.96 3.85 6.03 3.15Z');
      stitch('M-2.73 4.74 L-.42 4.33 L1.89 1.72',shadow);
      heel(c,base,bone,dark,'sewn');
      break;
    case 'sol':
      panel(dark,'M-6.7 6.07 L-2.19 6.14 L-.08 4.34 Q2.91 4.94 4.9 1.63 L.53 1.4 Q-.79 2.9 -3.37 2.96Z');
      panel(bone,'M-7.5 6.68 L-3.47 6.25 L-1.45 4.75 L1.81 6.94 L3.37 6.21 L.13 4.39 L1.99 1.61 L.8 1.51 L-2.07 3.97 L-7.53 5.41Z');
      padded(c,bone,base);
      cap(c,base,true);
      fill(bone,'M5.38 4.46 Q7.58 4.51 9.42 3.78 L7.13 3.88 L5.74 3.58Z');
      line(glint,.17,'M.03 4.09 Q1.26 4.09 3.14 2.15 M5.72 3.11 Q6.03 3.67 6.94 3.63');
      heel(c,base,bone,dark,'counter');
      break;
    case 'lark':
      panel(dark,'M-7.46 1.36 L-7.57 7.71 L2.33 6.87 L.21 4.57 L4.23 1.57Z');
      panel(bone,'M-7.51 7.31 L-3.41 6.37 L-2.16 4.67 L1.36 6.32 L2.01 5.28 L-1.28 3.87 L2.19 1.72 L.41 1.47 Q-3.79 3.39 -3.86 5.06 L-7.56 5.77Z');
      // Three tapered red barbs inside the ivory sweep.
      fill(base,'M-2.48 5.07 L-.16 4.66 L.66 4.91 L-.17 5.01 L.62 5.38 L-.48 5.17 L.43 5.82 L-1.11 5.14Z');
      padded(c,bone,dark);
      cap(c,base);
      line(bone,.31,'M5.56 4.23 Q6.89 4.36 9.49 3.82');
      heel(c,dark,base,bone,'sewn');
      break;
    case 'security':
      panel(dark,'M-7.66 7.69 L1.82 7.83 L4.83 6.61 L7.69 3.61 L5.82 1.36 L2.61 1.36 L1.79 2.83 L-3.36 4.18 L-5.03 1.57 L-7.31 1.58Z');
      panel(gold,'M-7.38 6.59 L-3.81 6.06 L-.13 3.31 L2.72 2.87 L2.87 1.48 L1.87 1.48 L1.44 2.48 L-2.76 3.44 L-3.64 2.14 L-6.72 2.14Z');
      panel(base,'M3.43 1.57 L4.57 4.87 L6.12 4.83 L4.71 1.64Z');
      line(gold,.32,'M3.01 2.02 L4.06 4.31');
      padded(c,gold,dark);
      cap(c,base);
      panel(dark,'M4.49 1.33 Q4.76 3.76 5.91 4.21 L7.27 4.22 Q5.85 3.42 5.79 1.63Z');
      stitch('M-3.74 5.39 L-.61 3.8 L1.99 3.41 M4.84 1.83 Q5.05 3.73 6.64 4.19');
      heel(c,dark,gold,id==='vera'?base:gold);
      break;
    case 'lux':case 'paz':{
      const high=cut==='lux';
      panel(dark,'M-7.64 2.13 L-7.52 6.69 L.13 6.09 L2.89 2.28 L1.32 1.44Z');
      panel(gold,high?
        'M-7.53 6.99 L-4.06 6.16 L-1.87 4.88 L1.23 7.67 L2.79 6.65 L-.72 4.4 L3.56 1.59 L1.59 1.48 L-2.75 4.11 L-7.46 5.59Z':
        'M-7.67 6.45 L-3.46 5.54 L-.81 4.04 L2.34 5.13 L2.69 3.63 L.66 3.08 L2.64 1.6 L.58 1.43 L-1.07 2.81 L-3.17 1.87 L-3.94 2.78 L-2.37 3.59 L-7.65 5.36Z');
      if(high)padded(c,gold,dark);
      cap(c,high?gold:dark);
      if(high)line('#FCF6EEAA',.15,'M-3.59 5.71 L-.19 3.77 L2.14 2.21 M5.29 2.19 L5.53 3.08 L6.81 3.78');
      else stitch('M-3.58 5.38 L-.85 3.75 L2.12 4.85 M5.13 2.86 Q6.47 3.79 9.32 3.49');
      heel(c,dark,gold,high?gold:base,'chevron');
      break;
    }
    case 'weights':{
      const tank=id==='tank',della=id==='della',light='#B0DDC2';
      panel(dark,'M-7.66 6.49 L-2.44 4.32 Q.51 4.69 2.18 2.78 Q2.52 4.07 4.61 4.58 L6.04 1.47 L.01 1.51 L-2.38 2.67 L-4.24 1.77 L-7.66 2.04Z');
      panel(bone,della?
        'M-7.47 5.69 L-3.68 5.62 L-.84 4.35 L1.51 5.73 L3.11 5.27 L1.17 4.22 L1.88 4.42 L.03 3.28 L-3.91 4.76 L-7.76 4.96Z':
        'M-6.29 5.91 L-3.74 5.63 L-.43 4.14 Q2.33 5.83 4.17 3.56 Q1.64 4.15 1.44 2.51 Q.17 3.28 -1.2 3.57Z');
      if(!della)panel(gold,'M-6.82 6.63 L-3.94 5.77 L1.66 1.62 L.22 1.42 L-4.01 4.57 L-7.36 5.12Z');
      padded(c,della?light:gold,della?dark:base);
      cap(c,tank?dark:light);
      panel(bone,'M5.07 3.11 Q5.28 4.37 6.96 4.37 Q8.27 4.12 10.76 3.51 L10.66 2.8 Q8.63 3.58 6.81 3.24Z');
      if(id==='pip')line(gold,.33,'M5.52 2.09 Q7.77 2.31 10.86 2.98');
      if(tank)line('#D0F0BE82',.14,'M.34 2.97 L1.23 3.77 Q2.14 4.51 3.69 3.91');
      heel(c,dark,base,trim,'counter');
      break;
    }
    case 'pop':{
      const star=id==='hana';
      panel(dark,'M-7.51 6.84 L-.12 5.81 L2.61 4.08 L4.47 1.69 L-7.55 1.73Z');
      panel(paper,'M-7.38 6.89 L-4.02 6.16 L-1.27 4.78 L2.16 7.64 L2.79 6.44 L.19 4.26 L2.22 1.63 L.89 1.43 L-1.07 3.73 L-4.06 5.32 L-7.48 5.76Z');
      panel(trim,star?
        'M-6.71 4.33 L-3.94 3.77 Q-.3 3.85 .73 1.56 L-.29 1.33 Q-1.21 2.79 -3.47 2.71 L-7.66 3.2Z':
        'M-7.31 6.64 L-3.86 5.48 L.61 1.56 L-.46 1.45 L-4.21 4.62 L-7.16 5.46Z');
      padded(c,base,paper);
      cap(c,star?base:dark,true);
      line(paper,.35,'M4.43 2.03 Q4.79 4.44 6.27 4.47 L7.69 4.33');
      line('#FFF0FB98',.15,'M6.83 3.92 L8.03 3.87 L9.93 3.47 M-3.17 4.13 L-1.59 2.76');
      heel(c,dark,paper,base,'chevron');
      break;
    }
    case 'lad':case 'vivi':{
      const pop=cut==='lad';
      panel(dark,'M-7.57 6.91 L-3.86 6.42 Q-1.08 4.79 1.91 6.81 L4.19 6.15 L7.65 3.31 L10.95 3.54 L10.91 1.38 L-7.67 1.43Z');
      panel(pop?paper:base,'M-3.21 2.87 L-.63 4.27 L1.82 4.52 L4.06 1.47 L3.36 1.22 L1.23 3.46 L-.86 3.44 L-2.62 2.33Z');
      line(trim,.24,'M-2.68 2.64 L-.37 3.59 L1.32 3.74 L3.57 1.37');
      panel(pop?gold:trim,'M-7.16 5.96 L-3.38 5.02 L-.75 1.82 L-1.86 1.35 L-3.84 3.97 L-7.25 4.99Z');
      padded(c,pop?trim:base,dark);
      cap(c,trim);
      fill(dark,'M5.18 3.48 L5.19 4.69 L9.31 4.69 L10.98 3.51 L10.67 3.27 Q7.72 3.79 5.18 3.48');
      if(!pop)panel(base,'M1.49 5.87 L2.96 6.32 L2.66 3.88 L2.33 4.27 L1.38 3.01Z');
      stitch('M-3.8 4.57 L-1.72 1.95 M3.65 2.13 L4.62 4.13 L5.81 4.74');
      heel(c,dark,trim,pop?gold:base);
      break;
    }
    case 'track':
      panel(dark,'M-7.41 4.53 L-4.38 3.97 Q-.44 5.36 3.73 2.09 L-7.51 1.32Z');
      panel(paper,'M-7.64 6.89 L-3.63 6.29 Q-.76 2.19 1.51 6.73 Q1.09 1.31 -3.04 4.34 L-7.45 5.49Z');
      line('#DCFFF5A8',.14,'M-3.93 5.81 Q-.68 2.57 1.02 4.46');
      cap(c,base,true);heel(c,dark,paper,base,'counter');
      break;
    case 'cheer':{
      const bree=id==='bree';
      panel(dark,'M-7.58 6.28 L-3.57 5.74 L-1.97 4.77 L1.48 6.96 L2.79 6.07 L-.98 4.21 L1.59 1.56 L.03 1.48 L-2.33 3.73 L-4.88 2.32 L-7.53 2.79Z');
      if(bree)panel(gold,'M-3.64 4.37 L.94 6.86 L-1.87 4.89 L-3.83 3.73Z');
      padded(c,base,dark);
      cap(c,base);
      panel(dark,'M3.1 1.45 Q2.96 3.62 4.45 4.66 L5.24 4.57 Q4.12 3.1 4.36 1.58Z');
      stitch('M-2.39 4.58 L1.46 6.71 M-2.17 4.13 L.41 1.76');
      heel(c,dark,base,bree?gold:base,'chevron');
      break;
    }
    case 'highLow':{
      const big=id==='atlas';
      panel(dark,'M-7.33 6.32 L-2.46 5.13 L.86 6.18 Q1.87 6.32 1.58 5.48 L-.56 4.28 L3.1 2.05 L3.94 2.52 L5.09 2.39 L5.5 1.67 L1.13 1.41 L-2.18 3.13 L-4.17 2.47 L-7.52 2.69Z');
      panel(base,'M-7.56 5.09 L-4.19 4.57 Q-1.43 2.44 1.28 2.14 L.53 1.47 L-1.02 1.86 L-4.06 3.46 L-7.46 4.21Z');
      padded(c,gold,base);
      if(!big){
        panel(gold,'M-4.06 4.6 L.26 2.03 L.95 1.47 L-.69 1.57 L-4.03 3.63Z');
        panel(gold,'M3.01 1.55 L3.73 4.84 L5.27 5.39 L5.11 4.29 L4.41 1.71Z');
      }
      cap(c,base);
      if(big)panel(dark,'M1.37 2.76 Q3.42 4.25 5.14 3.06 L5.88 1.76 L3.09 2.38Z');
      else line(gold,.39,'M5.78 3.6 Q7.79 3.39 10.72 3.08');
      heel(c,dark,gold,base,'chevron');
      break;
    }
    case 'idris':{
      const wash=c.createLinearGradient(1.94,5.61,8.16,1.96);
      wash.addColorStop(0,base);wash.addColorStop(.55,'#42D7CD');wash.addColorStop(1,trim);
      c.fillStyle=wash;c.fillRect(-7.66,1.12,18.87,8.45);
      panel(dark,'M-7.64 7.08 L-3.02 5.08 L2.77 6.31 L2.16 5.42 L-2.48 3.91 L-7.42 5.52Z');
      panel(paper,'M-7.7 5.57 L-3.91 5.01 L1.71 2.59 L.81 2.19 L-3.87 3.97 L-7.49 4.36Z');
      line('#CAFFFE82',.19,'M-3.32 5.02 Q-1.65 3.89 .81 3.19 M4.41 3.54 Q7.08 4.09 10.81 3.32');
      stitch('M5.11 2.58 Q6.39 3.73 10.68 3.09',shadow);
      heel(c,dark,paper,base,'counter');
      break;
    }
    case 'rhea':
      panel(dark,'M-7.4 6.43 L-2.59 6.31 Q.14 4.11 2.24 5.78 L3.19 4.96 Q.92 2.47 -3.11 4.73 L-7.61 4.58Z');
      panel('#E4CDE6','M-7.63 5.45 L-3.52 5.71 Q-.81 5.04 1.65 3.37 L.47 3.56 L-3.34 4.38 L-7.62 4.13Z');
      padded(c,base,dark);cap(c,'#A163A2');
      line(trim,.21,'M5.65 4.04 Q7.43 4.36 9.7 3.5');
      heel(c,dark,base,trim,'counter');
      break;
    case 'ren':
      panel(dark,'M-7.71 4.97 L-3.61 4.16 L.57 7.51 L1.91 6.85 L-1.64 3.91 L2.07 1.71 L.18 1.47 L-2.96 3.29 L-4.34 1.65 L-7.74 2.52Z');
      panel(trim,'M-7.2 2.54 L-3.84 2.67 L-1.43 4.28 L1.92 6.86 L3.44 6.09 L.21 4.13 L2.82 2.94 L4.29 1.42 L2.94 1.43 L1.84 2.21 L-1.06 3.33 L-4.42 1.64 L-7.21 1.5Z');
      padded(c,base,trim);
      cap(c,base);line(trim,.31,'M4.73 1.64 Q4.88 4.43 6.72 4.19 L9.22 3.92');
      line(ink,.1,'M5.18 1.68 Q5.39 3.86 7.72 3.83 L9.87 3.57');
      heel(c,dark,base,trim);
      break;
    default:throw Error('Missing Circuit quarter '+id);
  }
}
