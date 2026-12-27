import type {Body} from '../../../toon/roster';
import {cream,is,type Pattern,white} from './design';
import {bar,both,clip,fill,gold,line,number,snap,twill,type Ctx} from './ink';

function flannel(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  const edge=id==='mack'?3.77:3.99;
  const field=`M${edge-.33} 60Q${edge+.72} 73 ${edge-.86} 83`;
  const block=()=>{
    const reverse=p.team?.dark;
    bar(c,p.team?.primary??'#C52E2B',-14,58,28,26);
    for(let i=-13.7;i<14;i+=3.74){
      bar(c,reverse?'#98BCEB49':'#1D1625A6',i,58,1.87,26);
      bar(c,reverse?'#9DC8FF74':'#FFF3F238',i+.18,58,.114,26);
    }
    for(let i=58;i<84;i+=3.83){
      bar(c,reverse?'#090B22C5':'#24101E9E',-14,i,28,1.92);
      bar(c,'#07091E37',-14,i,28,.088);
      bar(c,reverse?'#DCF3FF7C':'#FF9D8638',-14,i+1.92,28,.092);
    }
    twill(c,'#0A081F38',.25);
  };
  if(back){
    block();
    line(c,'#1C0E20',.17,'M-11 76.5Q0 78.6 11 76.5');
    line(c,'#E6766863',.13,'M-11 76.29Q0 78.3 11 76.29');
    fill(c,'#2410218C','M-1.7 77.44L.31 64L-.15 75L1.11 72L.59 77.43Z');
  }else{
    both(c,()=>{
      clip(c,field+'H15V59Z',block);
      line(c,'#170B18',.26,field);
      line(c,'#FC7D626B',.105,`M${edge} 60Q${edge+.97} 73 ${edge-.54} 83`);
    });
    number(c,b.number,0,71.33,5.94,p.team?.print??cream,p.team?(p.team.dark?p.team.deep:p.team.shine):'#7F4F3D',false,.91);
  }
}

function crossover(c:Ctx,back:boolean){
  twill(c,'#6A5C8127',.175);
  if(back){
    line(c,'#71648277',.16,'M0 81V59M-10 78Q0 74.5 10 78');
    line(c,white,.2,'M.17 81V59');
    return;
  }
  // Tuck the undershirt inside both folded lapels. A wide triangle
  // projected up to the collar would also paint the outer shoulder.
  fill(c,'#E8DFEF','M-2.34 77.42H2.32L.28 69.61Z');
}
export function workTop(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  if(is.plaid(id))flannel(c,id,b,back,p);
  if(is.gi(id))crossover(c,back);
  if(is.rescue(id)){
    const seam=back?'M-12 76.5Q-1 73.4 12 76.5':'M1.96 74.13L5.94 74.12L5.89 70.28L4.18 69.43L2.02 70.04Z';
    if(back||id==='chief'){
      line(c,'#57142DB3',.18,seam);line(c,'#F2716060',.08,'M2.02 73.37L5.83 73.36');
      if(!back)line(c,'#631223B0',.12,'M2 73.54H5.97');
    }
    fill(c,'#62122473','M-8 73Q-3 74 1 73Q-4 74.74-7 74.36L-5 75.21L-9 74.5Z M7 72L4 70L8 71L4.27 69.5L9 70Z');
  }
}

// Pocket flap, raised pleat and numbered tab share the bent leg's UV.
export function cargo(c:Ctx,base:string,x:number,y:number,h:number,back:boolean,digits?:string){
  const edge='#1A151D',stitch='#EBCBC199';
  c.save();c.translate(x,y);c.scale(h/8,h/8);
  fill(c,edge,'M-.24-.2H6V8.18H-.28Z');
  bar(c,base,0,0,6,8);
  fill(c,'#100C1C99','M0 0L1 1V6L.36 6.3L.2 .2L4 .02L2.24 1L2.89 6H2.35L1.8 .92ZM0 5.53H6V6.4H0Z');
  line(c,stitch,.108,'M.23 .29L.21 5.72M1.29 .21L1.66 5.74M0 .24H6');
  fill(c,edge,'M-.4 5.87L-.19 8.04L6 8.36V5.58Z');
  fill(c,'#51464A','M-.21 6.06L-.04 7.93L6 8.1V5.86Z');
  line(c,stitch,.116,'M-.12 6.2L.02 7.82L5.9 7.97M.13 6.22H5.9');
  snap(c,2.39,6.89,.44,gold);
  if(digits&&!back){
    bar(c,'#33282E',1.21,.7,4.13,4.07);
    line(c,cream,.12,'M1.29 .89H5.18V4.76H1.29Z');
    c.save();c.translate(3.16,2.77);c.scale(-1,1);
    number(c,digits,0,0,2.61,cream,undefined,false,.91);c.restore();
  }
  c.restore();
}

export function workBottom(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  if(is.plaid(id)||is.rescue(id)||is.pit(id)||is.cop(id)||is.office(id)){
    const seam=is.cop(id)?'#0A1236':'#100D1A88';
    both(c,()=>{
      line(c,seam,.28,back?'M3.06 55L8.42 56':'M6.03 60Q7.14 57 10.61 55');
      line(c,'#FFF1D856',.1,back?'M3.06 55.31L8.42 56.31':'M6.26 60Q7.31 57 10.54 55.2');
    });
    if(!back){
      line(c,seam,.17,'M.23 60V53.62M1.18 60Q1.2 54 .1 53.6');
      line(c,'#FCE7D94A',.11,'M1.3 60Q1.38 53.91 .3 53.67');
    }
    if(is.plaid(id)){
      both(c,s=>cargo(c,p.shorts!,back?6.05:4.91,p.hem!+1.95,8,back,s===-1?b.number:undefined));
    }
  }
}
