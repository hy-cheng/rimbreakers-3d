import {is,type Pattern} from './design';
import {greenhouse} from '../../../greenhouse/active';
import {bar,both,fill,line,type Ctx} from './ink';

function shading(base:string){
  const light=parseInt(base.slice(3,5),16)>178&&parseInt(base.slice(1,3),16)>140;
  const warm=parseInt(base.slice(1,3),16)>172;
  return light?['#3B224C4F','#FFFFFF97','#2213325C']:
    warm?['#510F3361','#FFC2B73E','#330F2470']:['#0906167B','#B8A4D32B','#0B051AA8'];
}

export function shirtFolds(c:Ctx,id:string,back:boolean,p:Pattern){
  const [shadow,light,dark]=shading(p.shirt);
  if(is.suit(id)){
    both(c,()=>{
      fill(c,shadow,'M8.28 75.72L6.42 69.37L5.61 67.51L8.57 69.06L7.93 66.67L1.62 64.8L7.13 64.91L8.42 64.11Z');
      fill(c,'#6B595844','M2.74 64.64L7.59 65.32L5.78 64.57L7.2 63.51Z');
    });
    return;
  }
  const sleek=id==='ren'||is.ninja(id)||!!p.crop;
  if(back){
    fill(c,shadow,'M-8 77Q-6 71.1-1.2 69.97L-7 70.85L-5.13 71.4ZM9 76Q4 73.23.62 71.48L4.7 72L3.24 70.15L7.7 73.46Z');
    fill(c,light,'M-7 79L-2 78.7L-1.13 72.33L-2.51 75.08L-5.2 72.47L-4.9 77.08ZM3 77L6.86 78.64L3.37 74.9Z');
  }else if(!is.gi(id)){
    fill(c,shadow,'M-9.8 76L-4.28 70L-7.58 71.13L-4.65 68.53L-9 70.19ZM8.04 76.74L6.2 72.8L7.54 73.62L5.58 68.3L8.8 72.3Z');
    fill(c,light,'M-6.1 78.43L-2.62 76.51L-5.4 76.25L-5.29 73.69ZM3.99 77.08L6.23 78.12L4.95 73.46Z');
  }
  if(sleek){
    fill(c,shadow,'M-7 72Q-1 68.62 0 70Q3 68.94 6.5 71.4Q3.8 68.83.5 68.95L1.27 68.16L-1.8 69L-4.4 68.23Z');
    fill(c,light,'M-5.36 66L-1.39 68.48L-3 66.47ZM1.11 66.33L3.72 68L4.7 66.64Z');
    return;
  }
  if(is.gi(id)){
    fill(c,shadow,'M-10 78Q-5.2 74.77-4.9 70L-8.4 72.66L-4 68.35L-.82 70L-4.12 66L-7.66 63.9L-5.77 66.83L-9 68Z M9 77L5 69L6.65 69.66L3.3 63.6L8.08 66.39L6.45 66.28L9.5 71Z');
    fill(c,light,'M-8 68L-5.97 68.11L-3.4 63.83ZM7.7 68.02L2.1 64.3L4.41 65.2Z');
  }

  if(id==='mack'||id==='chief'||id==='goro'||id==='chuck'){
    fill(c,shadow,'M-10 69Q-5 66.7 1 68Q-3.5 66.1-8.7 67.51ZM-9 64Q-3 66 .36 66.1L-5.51 63.86L-2.77 63.3L-8.82 62.4ZM9 69Q7 65.91 2.15 65.87Q6.8 66.99 9 70');
    fill(c,light,'M-8 66.62L-4.7 67.72L-1.45 67.43L-4.47 67.29ZM2.32 64.05L8.14 66.96L7.45 65.37Z');
  }else{
    fill(c,shadow,'M-9 65.61Q-4.03 68.42 1.07 68.27Q-3.6 67.41-7.36 64.61L-3.5 65L-8 62.36ZM8.7 68L3.66 65.04L2.43 63.18L5.31 64.31L4.66 62.5L8.88 64Z');
    fill(c,light,'M-7.36 64.04Q-2.85 66.35 .14 66.19Q-4.1 65.4-7.36 64.04M6.53 67L5.46 65L4.65 65.69Z');
  }
  fill(c,dark,'M-8 62.7L-4 63.91L-3.37 63.18L.61 64.02L-2.29 62.64L3.73 63.41L1.97 62.28L8.96 63.12V60H-8Z');
}
// The dark groove, turned lip and broken thread follow the panel through a bend.
export function topstitch(c:Ctx,path:string){
  c.save();
  line(c,'#1A102944',.18,path);
  c.translate(0,.105);
  line(c,'#FFF1DF3F',.082,path);
  c.translate(0,.15);
  c.setLineDash([.19,.123]);
  line(c,'#FFFAE68C',.074,path);
  c.restore();
}

export function trouserFolds(c:Ctx,id:string,back:boolean,p:Pattern){
  if(is.pleats(id))return;
  const [shadow,light,dark]=shading(p.pants??p.shorts??p.shirt);
  const tailored=is.suit(id)||is.office(id)||is.cop(id);
  const canvas=is.plaid(id)||is.pit(id)||is.rescue(id)||id==='bly'||id==='nae';
  const hem=p.pants?47:p.hem??50.04;
  if(is.ninja(id)||id==='ren'||id==='vivi'){
    fill(c,shadow,back?'M-6 54Q0 51 6 54Q0 49-6 54Z':'M-5 56Q-.6 54 0 51Q.85 54 5 55Q1 53 0 49Q-1.2 53-5 56Z');
    return;
  }
  both(c,s=>{
    if(canvas||tailored){
      // Slacks keep a pressed crease. Work twill gathers behind the pocket.
      if(tailored){
        fill(c,light,`M4.56 56Q5.38 53 5.23 ${hem}H4.84Z`);
        line(c,shadow,.12,`M4.49 56Q5.02 52 4.79 ${hem}`);
      }
      if(!back){
        const mouth=canvas?'M5.61 59Q6 56.2 8.95 54.5':'M6.04 59L8.68 54.84';
        line(c,dark,.37,mouth);
        topstitch(c,mouth);
        line(c,light,.19,canvas?'M8.67 54.36l.42 .44':'M8.39 54.76l.43 .3');
      }else{
        const welt=canvas?'M2.25 56.27Q4.7 55.95 7.2 56.5':'M2.31 56.64L6.7 56.83';
        line(c,dark,.45,welt);topstitch(c,welt);
      }
    }else{
      // Vary the length and direction of each gather beneath the elastic.
      fill(c,shadow,s<0?'M1 60Q1.86 58.3 1.53 56Q2.39 58.2 2 60ZM4.46 60Q4.47 57.42 3.68 55Q5.46 57.54 5.18 60Z':
        'M2.21 60Q2.4 58.66 3.22 56.71L2.97 60ZM5.27 60Q6.2 57.73 5.69 56L6.44 60Z');
    }
    if(back){
      fill(c,shadow,'M.21 55.6Q2.32 50.17 7.49 52Q2.05 49.29 .21 55.6Z');
      fill(c,light,'M.8 55.97Q3 53.16 5.8 53.61Q2.8 52.9 .8 55.97Z');
    }else{
      fill(c,shadow,s<0?'M.04 52Q2.32 55.4 6.45 55.8Q2.13 54.37 .04 50Z':
        'M.04 52Q2.5 54.91 5.91 57Q1.48 52.31 .04 50Z');
      fill(c,light,s<0?'M1.71 51.37Q4.54 54.03 7.48 54Q4.36 53.49 1.71 51.37Z':
        'M1.29 51.61Q4.31 54.51 6 54.96Q3.97 53.53 1.29 51.61Z');
    }
    if(hem<45&&!tailored){
      fill(c,shadow,`M1.1 51Q4.8 47 2.63 ${hem}H1.58Q3.89 46 1.1 51Z`);
      fill(c,light,`M5.23 50Q4.11 46 4.02 ${hem}H4.86Z`);
    }
  });
}

export function elastic(c:Ctx){
  if(!greenhouse)for(let x=-11;x<11;x+=.42){
    bar(c,'#1C152C38',x,58,.108,6);bar(c,'#FFF8E42B',x+.115,58,.064,6);
  }
  line(c,'#100F2672',.14,'M-12 60.2H12M-12 61.98H12');
}
