import {gold} from '../../../2d/ink';
import {bone,cap,glint,ink,padded,paper,pen,heel,shadow,type Brush} from './leather';
import type {Pair} from './pairs';
import {court} from './court';

export function upper(c:Brush,d:Pair,id:string){
  const {cut,shoe:[dark,base,trim]}=d;
  const {panel,fill,line,stitch,dot}=pen(c);
  c.fillStyle=base;c.fillRect(-7.8,.65,18.95,9.22);
  switch(cut){
    case 'work':{
      // Wheat leather with a dark padded ankle, split quarter and welt.
      // Mack has the flat carpenter's chevron. Koa's wing rises into a
      // Y at the rear and Bram's return comes up to the lacing.
      const corner=id==='mack'?4.17:id==='bram'?4.85:4.43;
      panel(dark,'M-7.6 2.39 L-3.8 2.36 L-2.12 3.98 L1.72 6.92 L3.76 4.61 L1.84 2.08 L-1.69 3.15 L-4.12 3.13 L-7.6 3.33Z');
      panel(dark,'M-7.6 4.96 L-3.81 4.56 L-1.55 3.53 L2.05 6.87 L3.11 9 L-7.6 9Z');
      const strap=`M-7.4 5.57 L-3.69 5.53 L-1.99 ${corner} L1.92 7.21 L3.15 6.59 L-.69 ${corner-.28} L2.44 2.03 L.5 1.83 L-2.41 ${corner-.9} L-4.21 4.38 L-7.4 4.51Z`;
      panel(base,strap);stitch(`M-4.36 5.31 L-2.03 ${corner-.22} L1.98 6.94 M-1.03 ${corner-.1} L2.76 6.59`);
      line(trim,.22,'M-4.73 2.42 Q-3.38 2.67 -2.85 3.22 M2.39 2.33 L4.42 3.93');
      panel(base,'M-7.43 7.18 L-3.61 7.21 Q-2.12 6.71 -1.46 6.44 Q-.68 6.12 .02 6.74 L2.21 8.17 L3.32 9.31 L-7.43 9.31Z');
      line(glint,.11,'M-3.91 7.4 Q-2 6.93 -1.37 6.62 Q-.7 6.4 .33 7.13');
      cap(c,base,true);
      line('#582D2599',.17,'M-6.91 2.39 Q-1.6 1.87 1.71 2.76 Q3.45 2.32 5.34 1.93');
      heel(c,hideLeather,base,dark);
      break;
    }
    case 'splash':{
      const wave=id==='lani'?
        'M-7.6 5.9 L-3.7 5.28 Q-2.31 2.67 -.79 3.12 C.92 3.55 2.4 4.17 4.14 1.46 L2.42 1.51 Q1.34 2.58 .01 2.19 Q-2.46 1.32 -4.07 2.28 L-7.6 2.59Z':
        'M-7.6 5.9 L-3.56 5.38 Q-2.91 3.85 -.19 3.95 Q2.57 4.09 4.02 1.61 L-4.62 1.72 L-7.6 3.18Z';
      panel(trim,wave);line('#DDD0FF75',.14,'M-3.98 4.44 Q-2.4 2.38 -.01 3.17 Q1.52 3.81 2.97 2.43');
      panel('#302451','M-3.68 6.58 L-.27 4.18 L3.42 6.29 L3.8 8.62 L-4.29 8.73Z');
      padded(c,'#E8D7FF',dark);
      cap(c,dark);
      panel('#CEB6EE','M4.71 1.26 Q5.4 2.79 7.18 1.72 L7.54 1.22Z');
      stitch('M-1.18 4.28 Q-.56 3.97 .18 4.41 L3.67 6.34');
      heel(c,dark,trim,'#C7ABF7','counter');
      break;
    }
    case 'ninja':{
      panel(dark,'M-7.6 5.34 L-3.73 5.65 Q-1.7 5.49 .87 2.05 L-7.6 1.27Z');
      const wrap=id==='yori'?
        'M-6.73 7.24 Q-2.68 6.52 -.81 5.63 Q2.29 5.03 4.89 1.68 L4.03 1.47 Q1.84 4.58 -.37 4.55 L-4.92 6.09Z':
        'M-7.4 6.46 L-3.71 6.05 Q-1.61 4.37 -.51 4.35 L2.86 6.27 L3.14 5.76 L1.22 4.22 Q.36 3.54 2.42 1.66 L1.27 1.36 L-.5 3.5 Q-2.1 3.43 -4.67 5.4 L-7.4 5.54Z';
      panel(id==='nico'?'#F6DEFB':trim,wrap);
      if(id==='sami'){
        panel('#401A52','M-4.14 2.03 L-2.95 4.12 L1.41 2.06 L-.65 1.59Z');
        panel('#9154AC','M-2.72 3.92 Q.36 3.52 2.17 2.39 L2.86 1.55 L.67 2.3Z');
      }
      if(id==='nico')panel(trim,'M-3.9 5.51 L-.88 3.72 L-.37 4.42 L-3.15 6.12Z');
      padded(c,base,dark);
      cap(c,id==='sami'?'#79368E':'#692C7B');
      line('#D6B4ED80',.2,'M5.11 3.12 Q6.26 4.26 8.41 3.83');
      heel(c,dark,trim,base,'counter');
      break;
    }
    case 'gi':{
      // White-on-white kicks. Keep the cool grey under the cut strips
      // so the interlocking panels survive the white uniform and floor.
      panel('#98919C','M-6.65 3.58 L-3.69 3.08 L-1.76 4.03 L1.91 6.89 L3.74 5.51 L1.74 2.03 L-2.05 3.02 L-6.92 2.51Z');
      panel(base,'M-6.73 5.19 L-3.75 4.71 L-2.09 3.6 L2.11 6.19 L2.85 5.51 L-.66 3.39 L1.86 1.69 L-.75 1.64 L-4.19 3.49 L-6.73 3.42Z');
      stitch('M-3.9 4.54 L-2.03 3.34 L2.07 5.91',shadow);
      padded(c,base,'#F1E6E9');
      cap(c,base);
      line('#BFAFC0',.102,'M-6.27 2.45 L-4.1 2.36 Q-2.13 2.22 -1.08 2.9 M6.82 4.2 L7.84 3.8');
      heel(c,base,trim,base,'sewn');
      break;
    }
    case 'witch':{
      panel(dark,'M-7.6 2.02 L-7.6 6.9 L-2.05 7.44 L.14 6.71 L2.78 4.48 L1.1 4.66 L3.67 2.77 L3.11 1.48 L.22 4.11 L.26 1.69 L-2.1 3.77 L-3.36 2.29Z');
      panel(bone,'M-6.55 5.14 L-3.71 4.63 L-1.16 2.54 Q-.16 4.57 -.63 4.87 L1.19 1.57 L-.73 1.39 L-2.95 3.14 L-5.28 2.24 L-7.49 2.26Z');
      padded(c,bone,base);
      line('#E9FFFB',.13,'M-3.39 6.12 Q-1.73 5.45 -.84 5.57 L2.56 7.63');
      cap(c,base,true);
      panel(dark,'M3.29 1.31 L4.36 4.36 L5.5 4.29 L4.02 1.31Z');
      line(glint,.19,'M6.12 3.99 Q7.58 4.17 8.43 3.78 L9.91 3.51');
      heel(c,dark,bone,base,'chevron');
      break;
    }
    case 'rescue':{
      // Reflective heel tape and a short webbing strap above the return.
      panel('#211D23','M-7.7 6.49 L-3.4 6.49 Q-1.39 5.11 1.15 5.1 Q3.16 5.18 4.79 2.36 L-.63 3.97 L-4.83 3.88 L-7.7 3.77Z');
      panel(trim,id==='chief'?
        'M-6.82 7.42 L-3.83 7.29 L.09 7.97 L-2.13 5.06 Q1.08 5.31 3.33 1.61 L1.97 1.47 Q-.11 4.17 -2.29 4.34 L-3.93 5.86 L-7.16 6.04Z':
        'M-7.14 7.47 L.21 7.64 L-2.06 5.19 Q-1.72 4.09 .13 3.18 Q.46 2.44 -.19 2.43 Q-3.23 3.32 -3.72 5.71 L-7.14 6.02Z');
      panel(dark,'M-7.4 6.83 L-3.84 6.64 L.96 7.21 L1.32 8.34 L.97 8.81 L-7.37 8.76Z');
      stitch('M-6.97 7.01 L-3.81 6.84 L.81 7.42 L.97 8.27');
      line('#FFF9F67D',.13,'M-4.16 7.82 L.69 8.36 M-4.44 3.53 Q-3.69 3.62 -2.98 2.59');
      dot(.51,7.78,.305,ink);dot(.51,7.78,.207,gold);dot(.51,7.78,.09,dark);
      cap(c,'#242128',true);
      heel(c,dark,'#B6AAA4',trim);
      break;
    }
    case 'paloma':
      panel(dark,'M-7.4 1.71 L-4.38 3.23 L-3.42 6.51 L-.21 5.54 L3.43 7.62 L4.02 6.17 L-.23 4.17 L1.26 2.06 L-3.42 3.04 L-4.25 1.62Z');
      panel(trim,'M1.01 4.86 L3.47 6.22 L3.82 5.67 L2.13 4.71 L4.55 1.55 L3.33 1.24Z');
      panel(trim,'M-6.81 3.51 L-3.92 4.07 Q-2.46 3.98 -1.58 1.68 L-7.51 1.69Z');
      padded(c,base,dark);
      panel(base,'M-4.51 6.92 L-2.42 5.02 L1.25 7.54 L2.19 7.04 L-2.43 3.82 L-5.13 6.15Z');
      stitch('M-4.6 6.25 L-2.44 4.14 L1.75 7.04',shadow);
      cap(c,base);
      line(dark,.18,'M5.61 4.22 Q6.95 4.17 8.09 3.87');
      heel(c,dark,base,trim);
      break;
    case 'reina':
      panel(dark,'M-7.6 5.93 L-3.01 4.26 L-.46 5.06 L2.35 3.13 L2.01 4.91 L5.48 1.48 L2.09 1.51 Q-.42 3.38 -1.31 3.17 L-3.45 2.07 L-7.6 1.72Z');
      panel(paper,'M-6.87 5.49 L-3.18 5.66 L-.17 4.93 L1.61 4.03 L1.33 5.36 L4.14 3.35 L4.77 1.63 L3.44 1.54 L2.74 3.41 L2.91 2.54 L-.43 4.44 L-3.09 4.74 L-7.22 4.87Z');
      padded(c,paper,base);
      cap(c,base,true);
      panel(paper,'M5.9 3.99 Q6.93 4.36 7.99 3.96 Q9.27 3.87 10.83 3.61 L10.8 3.12 Q8.21 3.61 6.91 3.34Z');
      line(dark,.35,'M4.74 1.93 Q8.31 1.52 10.89 3.03');
      heel(c,dark,base,paper,'chevron');
      break;
    case 'oxford':{
      // A welted forepart, cap seam and two breaks in the reflected
      // light distinguish the polished leather from a dark trainer.
      const shine=c.createLinearGradient(1.94,1.66,1.29,7.35);
      shine.addColorStop(0,'#161217');shine.addColorStop(.38,'#292226');
      shine.addColorStop(.58,'#494143');shine.addColorStop(.74,'#332D2E');
      shine.addColorStop(1,'#19161A');
      c.fillStyle=shine;c.fillRect(-7.69,.97,18.79,8.67);
      const quarter='M-7.67 2.61 L-3.6 2.68 Q-1.81 4.19 .16 4.1 Q1.91 4.01 3.71 3.12 L4.41 5.61';
      panel('#262124',quarter+' L3.49 9.63 L-7.61 9.58Z');
      line('#100D10',.14,quarter);
      stitch('M-4.03 2.96 Q-1.96 4.44 .14 4.34 Q1.88 4.29 3.54 3.42 L4.21 5.65','#A5918F70');
      fill('#9B908C55','M-3.76 4.72 Q-1.86 7.37 -.17 5.86 Q-1.61 5.91 -2.17 5.01Z');
      fill('#776D6B5C','M-1.81 4.68 Q-.14 5.21 2.17 4.44 Q-.58 4.74 -1.81 4.68');
      const tip='M5.37 1.42 Q5.17 3.29 6.83 4.54 L7.34 4.85';
      panel('#211D20',tip+' L11 4.46 L11 1.31Z');
      line('#100D11',.19,tip);
      stitch('M5.62 1.98 Q5.53 3.17 7.11 4.48','#A7988F7A');
      line('#D7BCB56E',.09,'M-7.31 2.29 L-3.82 2.27 Q-1.12 2.12 1.48 2.59 M6.37 2 Q8.31 2.19 10.42 2.9');
      line('#100C11',.17,'M-5.84 2.03 L-5.16 6.71 Q-4.96 7.44 -4.93 8.4');
      break;
    }
    case 'office':
      panel(dark,'M-7.41 6.56 L-3.68 6.62 L-.82 4.53 Q1.46 5.57 3.27 4.36 L1.86 1.37 L-.33 2.68 L-4.66 1.42 L-7.62 1.71Z');
      panel(base,'M-7.6 7.5 L-3.91 6.79 L-1.58 4.56 Q-.87 3.96 1.5 6.93 L2.79 6.38 Q.21 3.92 -2.13 3.37 L-4.28 5.24 L-7.56 6.09Z');
      panel(trim,'M3.53 1.47 Q3.43 4.63 7.01 4.42 L9.41 3.69 L8.19 2.44Z');
      cap(c,base);
      line('#51373E7D',.11,'M-4.18 3.9 L-2.67 2.04 M4.83 1.97 Q5.12 3.61 8.13 3.51');
      stitch('M-3.86 5.31 L-1.96 3.19 Q-.83 3.61 1.13 4.83');
      heel(c,trim,dark,base,'sewn');
      break;
    case 'pit':{
      const driver=id==='zola';
      panel(dark,'M-7.68 1.62 L-7.6 5.51 L-2.24 4.62 Q.38 5.73 3.91 1.62Z');
      panel(gold,driver?
        'M-7.66 6.8 L-3.69 5.74 L-1.86 4.53 L.76 6.86 L1.28 6.17 L-.93 4.36 Q1.17 4.88 3.73 1.79 L2.62 1.38 Q.86 3.84 -.52 3.49 L.16 1.63 L-.91 1.58 L-3.56 4.62 L-7.47 5.2Z':
        'M-7.48 5.42 L-3.92 4.97 Q-2.71 4.31 -.06 1.62 L-1.35 1.58 L-3.96 3.84 L-7.43 4.57Z');
      panel(driver?base:gold,'M-7.68 6.78 L-3.71 6.42 L.32 6.97 Q1.19 7.36 1.16 8.27 L.79 8.74 L-3.77 8.02 L-7.43 8.53Z');
      line(driver?glint:paper,.15,'M-5.17 7.93 L-.02 8.31 L.69 8.39');
      dot(.49,7.78,.28,ink);dot(.49,7.78,.18,paper);dot(.49,7.78,.105,dark);
      panel(paper,driver?
        'M.88 7.93 Q-.29 5.4 1.87 4.61 Q4.77 4.06 5.42 2.77 L5.39 3.62 Q4.09 4.73 2.61 5.08 L1.82 6.19 L1.9 7.91Z':
        'M.61 8.82 Q-.73 5.56 1.15 4.55 L3.19 3.61 L3.69 1.47 L4.77 1.47 L4.36 4.04 L1.69 5.33 L1.94 7.49 L1.24 8.59Z');
      cap(c,base,true);
      line(driver?'#76CBCC':paper,driver?.16:.48,'M5.47 4.23 L7.38 4.04 Q9.07 3.76 10.32 3.34');
      stitch('M-4.16 4.57 L-1.74 1.92 M.46 6.61 L.71 4.77 L2.39 3.83');
      heel(c,dark,base,driver?base:gold);
      break;
    }
    default:court(c,d,id);
  }
}
const hideLeather='#633D2E';
