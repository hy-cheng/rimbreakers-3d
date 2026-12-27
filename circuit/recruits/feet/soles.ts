import {gold} from '../../../2d/ink';
import {glint,ink,pen,shadow,type Brush} from './leather';
import type {Pair} from './pairs';

// Vertical coordinates measure the depth of the sidewall at each
// ground station. Follow the waist and the turned tip of the rubber.
export function sidewall(c:Brush,d:Pair,id:string){
  const {cut,shoe:[dark,,trim],midsole,outsole}=d;
  const {fill,line,panel}=pen(c);
  c.fillStyle=midsole;c.fillRect(-5.44,-3.78,16.62,3.53);
  const rescue=cut==='rescue',work=cut==='work';
  const split=work?'M-5.3 -2.24 L-.61 -2.3 Q1.09 -1.21 2.52 -2.17 Q4.11 -2.81 8.59 -2.11 L11 -1.43':
    rescue?'M-5.3 -2.37 L-.93 -2.03 Q1.6 -1.27 2.78 -2.23 Q4.5 -2.92 7.78 -2.31 Q9.41 -2.07 11 -1.02':
    cut==='ninja'?'M-5.3 -2.62 L-.27 -2.58 Q1.09 -2.13 3.07 -2.55 Q7.28 -2.87 9.28 -2.57 L11 -1.32':
    cut==='office'||cut==='gi'?'M-5.3 -2.74 L.05 -2.76 Q1.92 -2.04 3.28 -2.72 L8.24 -2.64 L11 -1.66':
    'M-5.3 -2.39 Q-2.33 -2.73 -.88 -2.41 Q1.12 -1.39 2.09 -2.12 Q3.62 -2.84 6.62 -2.69 Q9.9 -2.5 11 -1.08';
  fill(outsole,split+' L11 -3.83 L-5.3 -3.83Z');line(ink,.088,split);
  line(shadow,.18,'M-5.35 -.68 L10.94 -.68');
  line(glint,.12,'M-5.32 -.89 L10.98 -.89');
  fill('#2F183C33','M-5.07 -1.12 Q-3.24 -1.86 -1.16 -2.07 L1.72 -1.76 Q-.96 -1.93 -5.07 -1.12');
  if(work){
    for(const x of [-4.4,-3.47,-2.52,-1.6,-.69,2.64,3.81,4.68,5.6,6.54,7.49,8.45,9.42]){
      c.save();c.translate(x,0);
      fill('#120F1A','M-.21 -3.79 L.01 -2.76 L.18 -2.73 L.24 -3.79Z');
      line('#F5DCC246',.06,'M-.32 -3.61 L-.02 -2.69');c.restore();
    }
  }else if(rescue){
    panel(gold,'M-5.16 -1.65 L-3.74 -2.07 L-1.38 -2.3 L-.78 -3.13 L-4.94 -2.82Z');
    panel(gold,'M2.11 -2.58 Q4.53 -3.16 7.91 -2.14 Q9.73 -1.4 11 -.88 L11 -2.53 Q8.39 -3.03 5.89 -3.31 L2.86 -3.42Z');
    fill(dark,'M-1.96 -1.49 Q.47 -.76 2.42 -2.17 L3.35 -3.67 L.91 -3.64Z');
  }else if(cut==='ninja'&&id!=='nico'){
    line(trim,.33,'M-4.97 -2.64 Q-2.02 -2.83 -.82 -2.7 Q.77 -2.23 3.71 -2.62 L8.69 -2.8');
  }else if(cut==='splash'||cut==='gi'){
    panel(cut==='splash'?'#BFA9D7':'#AA9DA8','M-2.46 -3.62 L-1.57 -2.38 Q-.78 -1.94 -.27 -2.57 L.76 -3.66Z');
  }else if(cut==='security'||cut==='lux'||cut==='pit'||cut==='highLow'&&id==='zuri'||id==='hana'){
    panel(gold,'M-4.74 -3.46 L-4.71 -2.46 Q-2.79 -2.79 -1.98 -2.12 Q-.72 -1.64 .39 -3.29 L-2 -3.74Z');
    if(cut==='security'||id==='zuri')panel(gold,'M3.13 -3.4 Q4.51 -1.12 6.72 -2.3 L7.96 -3.06 L5.91 -3.68 L5.39 -3.02 L4.9 -3.7Z');
  }else if(cut==='reina'||cut==='lad'||id==='seoyun'||cut==='witch'||cut==='weights'){
    const insert=cut==='witch'||cut==='weights'?outsole:cut==='reina'?'#E22B39':id==='seoyun'?'#F8265C':trim;
    panel(insert,'M-5.14 -3.47 L-4.78 -2.49 Q-3.31 -2.5 -2.21 -1.85 Q-.91 -1.2 .23 -3.26 L-1.23 -3.44 L-2.63 -3.11Z');
    panel(insert,'M3.58 -3.68 L4.46 -2.47 Q5.09 -1.62 6.78 -3.69Z');
  }else{
    line('#35224166',.1,'M5.04 -3.61 Q5.09 -2.01 5.71 -2.1 Q6.2 -2.14 6.63 -3.64');
    line(glint,.11,'M2.06 -1.76 Q3.75 -2.38 5.13 -1.72');
  }
}
