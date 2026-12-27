import {is,type Pattern} from './design';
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
export function trouserFolds(c:Ctx,id:string,back:boolean,p:Pattern){
  const [shadow,light,dark]=shading(p.pants??p.shorts??p.shirt);
  if(is.ninja(id)||id==='ren'||id==='vivi'){
    fill(c,shadow,'M-6 56Q-1 54-.46 51L-1.17 46H.72L.57 51Q1.52 54 5 56L.09 52.26Z');
    fill(c,light,'M-7 53.66L-3.25 48.95L-5.14 45.13ZM3 52.2L6.94 55L5.8 49Z');
    return;
  }
  both(c,s=>{
    if(s===-1)c.transform(1,.128,0,1,0,-.31);
    fill(c,shadow,'M.4 60L1.3 56L1.71 58.86L3.12 56L2.66 61ZM3.72 60L4.4 56.33L4.91 60ZM8.23 60L6.93 55L10 60Z');
    if(back){
      fill(c,shadow,'M.36 55Q3.51 50 8 52L3.73 50.06L7.71 48.27L1.4 49.21Z');
      fill(c,light,'M.78 55.76L3.14 53.71L5.8 53.61Z');
    }else{
      fill(c,dark,'M0 50.56L1.56 54.61L5.83 57.66L2.8 54.1L7.27 55.9L2.12 51.32L5.33 52.3L1.88 50.3L4.74 48.4L1.51 49.14L.09 46.14Z');
      fill(c,light,'M1.83 51.82L7.32 55.35L4.13 51.37L7.61 52.21L4.16 50.41Z');
    }
    if((p.hem??50)<44.71){
      fill(c,shadow,'M4.02 50.42L6.04 44.98L4.73 46.14L2.35 38.63L2.71 45.78ZM7.89 54L8 45.37L10.32 39.15Z');
      fill(c,light,'M4.65 49.76L7.25 46.71L6.27 42.97ZM.73 46L2.21 44.14L1.61 40Z');
    }
  });
}

export function elastic(c:Ctx){
  for(let x=-11;x<11;x+=.42){
    bar(c,'#1C152C38',x,58,.108,6);bar(c,'#FFF8E42B',x+.115,58,.064,6);
  }
  line(c,'#100F2672',.14,'M-12 60.2H12M-12 61.98H12');
}
