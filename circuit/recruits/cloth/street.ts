import {white,ink,type Pattern,cream,forest,raspberry,copper} from './design';
import {bar,both,clip,fill,gold,line,snap,star,type Ctx} from './ink';

// Folded tape and closures share the same UV as the jacket so even the
// fasteners stay on the cloth as the shoulders and waist counter-rotate.
function jacket(c:Ctx,id:string,back:boolean,p:Pattern){
  const remy=id==='remy',lux=id==='lux',base=p.team?.primary??(remy?'#243C99':lux?gold:'#22274C');
  const inner=p.team?.deep??(remy?'#192166':lux?'#A84A12':'#111431');
  const edge=p.team?.secondary??(remy?copper:lux?'#D07904':raspberry);
  const start=remy?61:67.6;
  const dye=()=>{
    bar(c,base,-14,start,28,25);
    if(lux){
      for(const y of [68,71.94,75.87,79.1]){
        c.save();c.translate(0,y);
        fill(c,'#A44A0066','M0 .63Q5.72-1.18 11.19 .74L8.04 1.19L6.57 1.7L2.4 1.01L3.58 2.53ZM0 .63Q-5.72-1.18-11.19 .74L-8.04 1.19L-6.57 1.7L-2.4 1.01L-3.58 2.53Z');
        fill(c,'#FFF3CF96','M.3 2.41L5.02 2.9L6.37 3.52L4.79 2.52L9.38 2.23Q5 1.74.3 2.41M-.3 2.41L-5.02 2.9L-6.37 3.52L-4.79 2.52L-9.38 2.23Q-5 1.74-.3 2.41');
        c.restore();
      }
    }else if(remy){
      both(c,()=>{
        fill(c,p.team?.secondary??copper,'M2.6 71L5.01 68.83L12.21 75L12.21 67.81L4.36 63.67Z');
        line(c,white,1.03,'M4.18 66.34L11.74 71.8');
        line(c,'#8E302C',.15,'M4.13 65.79L11.75 71.23');
      });
      bar(c,inner,-14,61,28,1.96);
    }else{
      if(back)star(c,0,73.42,3.36,gold);
      else star(c,5.24,74.84,1.51,gold);
      for(const [j,col] of [base,edge,white,edge,base].entries())bar(c,col,-14,start+j*.49,28,.49);
    }
  };
  if(back)dye();
  else{
    const gap=remy?2.51:2.71;
    // Keep the concert tee visible through the open jacket.
    if(p.team)bar(c,remy?white:lux?ink:p.team.secondary,-14,start,28,25);
    const path=`M${gap-.94} 83Q${gap+1.22} 75.3 ${gap+.58} ${start}H14V83ZM${-gap+.94} 83Q${-gap-1.22} 75.3 ${-gap-.58} ${start}H-14V83Z`;
    clip(c,path,dye);
    line(c,inner,.49,path);line(c,edge,.22,path);
    if(!remy&&!lux)for(let j=0;j<4;j++)snap(c,-3.94,70+j*2.47,.396,white);
  }
}

function feather(c:Ctx,p:Pattern,x:number,y:number,size:number,angle:number){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const quill='M.03-.13L-1.3 1.32L-1.48 3.12L-.65 2L-1.53 3.81L-1.17 5.81L-.66 4.96L-1.06 6.3L0 9.63L.94 6.33L.72 5.42L1.23 6.02L1.4 4L.81 2.91L1.46 3.57L1.34 1.48Z';
  fill(c,p.team?.secondary??'#540920',quill);line(c,cream,.14,quill);
  line(c,cream,.116,'M0-1.23Q.39 4.36 0 7.78');
  line(c,p.team?p.team.deep+'7A':'#EC4A447A',.115,'M.17 1.21L1.12 2.26M-.04 3.38L-.87 4.24M.08 4.43L.72 5.08');
  c.restore();
}

export function sportTop(c:Ctx,id:string,back:boolean,p:Pattern){
  if(id==='remy'||id==='lux'||id==='hana')jacket(c,id,back,p);
  if(id==='caspian'||id==='shin'){
    const arc=back?1:-1;
    c.save();c.scale(arc,1);
    fill(c,p.edge,'M3.79 68.64L6.24 77.49L4.64 76.04L6.41 80.3L9.89 79.46ZM-9.74 70.37L.21 61.8H-1.16L-6.31 65.41L-3.42 60.32L-5.66 60.71Z');
    line(c,white,.42,'M7.87 75.53L4.72 66.97L5.89 61.69');
    c.restore();
  }else if(id==='lark'||id==='sol'){
    both(c,()=>{
      const edge='M7.15 79L5.62 68.4L6.18 60.83';
      fill(c,p.team?.secondary??(id==='sol'?'#950E23':'#690824'),edge+'H13V79Z');
      line(c,cream,.27,edge);
    });
    if(id==='lark')feather(c,p,back?6:-6,64.19,1.21,back?.24:-.24);
    else fill(c,p.team?.print??gold,'M-5.27 75.33L-6.12 70.85L-4.14 71.38L-3.84 66.9L-2.94 72.67L-4.77 72.02L-4.02 75.4Z');
  }else if(id==='kat'){
    both(c,()=>line(c,cream,.164,'M7.07 75.12L5.85 72.57L5.31 69.48L4.48 65.23'));
    if(!back){
      line(c,ink,.46,'M0 66.18V77');line(c,white,.19,'M0 66.18V77');
    }
  }else if(id==='seoyun'){
    both(c,()=>{
      const path='M3.78 81.51Q5.09 75.08 4.19 71L4.7 66';
      fill(c,p.edge,path+'H14V83Z');line(c,white,.52,path);
    });
  }

  if(id==='bree'){
    fill(c,cream,'M-9 79.6L0 75.62L9 79.6L8.28 76.42L0 74.36L-8.28 76.42Z');
    line(c,gold,.73,'M-9 72L0 65.71L9 72');
    line(c,cream,1.09,'M-9 70.62L0 64.28L9 70.62');
    both(c,()=>fill(c,p.team?.secondary??cream,'M6.69 76.35L5.67 71.29L6.72 60H14V79Z'));
  }else if(id==='vivi'){
    bar(c,p.team?.primary??'#7A1F37',-13,65,26,17);
    both(c,()=>fill(c,p.team?.secondary??'#211528','M6.92 79L5.71 72.38L11.1 67.14L13 72.49L13 82Z'));
    c.strokeStyle=p.team?.shine??'#DE4155';c.lineWidth=.194;c.beginPath();
    for(let x=-26;x<26;x+=1.08){
      c.moveTo(x,64);c.lineTo(x+10,82);
      c.moveTo(x,64);c.lineTo(x-10,82);
    }
    c.stroke();
  }else if(id==='della'){
    for(let x=-9;x<9;x+=.38){
      line(c,'#26433447',.083,`M${x} 82Q${x*1.2} 74 ${x} 66`);
    }
  }else if(id==='pip'){
    if(back){
      line(c,'#102922',.18,'M-12 77Q0 73.56 12 77');
      line(c,'#64836D',.09,'M-12 77.23Q0 73.79 12 77.23');
    }else{
      line(c,gold,.46,'M0 82V60');
      both(c,()=>line(c,cream,.42,'M4.22 68L6.1 65.8L6.18 63.72'));
    }
  }
  both(c,()=>{
    if(id==='luz'){
      const cut='M7.2 75L5.13 67.3';
      line(c,p.team?.secondary??'#143E2D',2.13,cut);line(c,gold,.56,cut);
    }else if(id==='atlas'){
      const side='M7.02 77.74Q4.39 68.14 5.67 60.92';
      fill(c,p.team?.secondary??forest,side+'H14V79Z');line(c,gold,.86,side);
    }else if(id==='zuri'){
      fill(c,p.team?.secondary??gold,'M6.84 77L3.88 71.67L7.81 69.29L5.69 61.44H12V78Z');
      const rib='M5.66 73.31Q4.19 71.81 5.79 69.81Q7.28 68.08 4.89 60';
      line(c,p.team?.deep??forest,1.66,rib);line(c,white,.6,rib);
    }else if(id==='idris'){
      const path='M6.29 80.64L4.72 70.02L2.79 65.92L6.56 61';
      fill(c,p.edge,path+'H13V81Z');line(c,white,.73,path);
      line(c,white,.65,'M7.72 74L4.72 70.02');
    }
  });
}

export function sportBottom(c:Ctx,id:string,back:boolean,p:Pattern){
  if(id==='caspian'||id==='shin'){
    c.save();c.scale(back?-1:1,1);
    fill(c,p.edge,'M-11.62 46L-.38 61.03L-6.57 56.09L-4.39 61H-6.09ZM3.17 37L9.76 46.66L11.02 39.22L9.34 43.01Z');
    line(c,white,.58,`M-4.56 61L-4.14 53L-7.04 47.69Q-9.2 44.61-11.64 ${p.hem!+.28}M-7.04 47.69V37`);
    c.restore();
  }
  if(id==='lark')feather(c,p,back?9.3:-9.3,47.47,1.43,back?.31:-.31);
  both(c,()=>{
    if(id==='remy'){
      line(c,p.team?.secondary??copper,1.16,'M5.95 62Q7.06 51.04 7.46 34');
      line(c,p.team?.secondary??copper,.73,'M7.57 62Q9.09 52.67 9.98 34');
    }else if(id==='sol'){
      fill(c,p.team?.secondary??gold,'M6.48 59.74L2.8 53.55L5.1 54.16L3.21 48.1L7.56 56.27L5.53 55.33L8.91 59.7Z');
      line(c,white,.47,'M.16 49.71H7.98L10.38 54.08');
    }else if(id==='tank'){
      line(c,cream,.64,'M5.81 62L6.88 47M7.26 62L8.63 47');
    }else if(id==='pip'){
      line(c,cream,.65,'M5.91 62L6.39 47M7.46 62L8.07 47');
    }else if(id==='seoyun'){
      const seam='M6.81 61.04L7.72 54Q8.67 51 11.17 48.66';
      line(c,white,1.16,seam);
      line(c,gold,.61,'M5.76 61L6.61 53.74Q7.48 50.52 10.84 47.72');
    }else if(id==='luz'||id==='kat'){
      if(!back)line(c,p.trim!,.74,'M7.2 61.24Q8.06 57.91 9.42 55.49Q10.08 53.63 5.78 50.4');
    }else if(id==='rhea'){
      fill(c,p.accent,'M5.72 60L9.96 47.24L6.33 48.97L8.71 37.47L3.54 51.41L7.12 50.04L3.86 60Z');
    }else if(id==='vivi'){
      line(c,p.edge,.47,'M4.94 61Q7 55 6.06 44M7.67 61L9.06 44');
    }else if(id==='atlas'){
      const edge='M5.24 62L5.64 54.24L6.12 46.51L7.47 39.91V38.63';
      fill(c,p.edge,edge+'H14V62Z');line(c,gold,.86,edge);
      line(c,white,.59,'M7.42 62L8.04 55.28Q9.57 48.18 9.97 38.63');
      if(!back)fill(c,white,'M8.41 52.51L6.76 54.94L8.91 51.18Z');
    }else if(id==='zuri'&&!back){
      // The insert wraps towards the front of her shorts.
      const inset='M4.75 62L4.09 54.41L5.88 46.19H9.12L10.28 50.61L7.32 54.32L7.51 62Z';
      fill(c,p.team?.secondary??white,inset);line(c,'#5B462160',.14,inset);
      line(c,p.team?.deep??p.edge,1.14,'M6.21 62L5.39 54.32L7.63 46.19');
    }else if(id==='idris'){
      const inset='M6.01 62L4.72 53.31L6.66 50.76L6.29 41H10.26L9.02 52.51L7.53 62';
      fill(c,p.edge,inset);line(c,white,.68,inset);
      line(c,white,.68,'M4.72 53.31L9.56 48.04');
    }
  });
}
