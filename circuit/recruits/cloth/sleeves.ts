import {wears,type Body,type Side} from '../../../toon/roster';
import {is,type Pattern,white,cream,plum,aqua,raspberry} from './design';
import {bar,band,both,dot,fill,gold,line,twill,type Ctx} from './ink';
import {cargo} from './work';
import {armPlanes,legPlanes} from './anatomy';
import {grease,sleeveArt,trouserDetails} from './stitching';

function sock(c:Ctx,id:string,s:Side){
  if(id==='kat'){
    for(const h of [18.5,20.79,23.08])band(c,'#C13632',h,1.19);
  }else if(id==='paloma'||id==='ren'){
    for(const h of [20.62,22.81])band(c,id==='ren'?'#FF7822':cream,h,.92);
  }else if(id==='hana'){
    band(c,raspberry,20.6,.78);band(c,'#24264B',22.6,.87);
  }else if(id==='seoyun'){
    band(c,s>0?'#24264B':raspberry,16.37,2.1);
    band(c,s>0?raspberry:'#24264B',20.47,2.27);
    band(c,'#6253643D',19.76,.15);band(c,'#69586935',22.97,.24);
  }else return;
  for(let x=-4;x<4;x+=.32){
    bar(c,'#20132828',x,14,.065,10.5);bar(c,'#FFFCFB2C',x+.088,14,.072,10.5);
  }
  band(c,'#2515344F',24.16,.19);
}

function shoulder(c:Ctx,id:string,s:Side,back:boolean,p:Pattern){
  const covered=p.shirtSleeve;
  const sleeve=wears(p.sleeve?.[0],s)?p.sleeve:undefined;
  if(covered||sleeve){
    const [dye,base]=covered??[sleeve![1],sleeve![3]??(p.cuff?54.29:50.82)];
    const top=covered?84:sleeve?.[2]??69;
    c.save();c.beginPath();c.rect(-6.8,base,13.6,top-base);c.clip();
    band(c,dye,base,top-base);
    const light=[white,'#FFFAFF','#FFF6F9','#B6C5F8','#FBF4FF'].includes(dye);
    const shadow=light?'#3C274D57':'#130E2782',hi=light?'#FFFFFFB8':'#DBD5FD32';
    if(is.gi(id))twill(c,'#3A2C5628',.2);

    c.save();
    c.globalAlpha=id==='ren'?.12:id==='paloma'||id==='koa'||is.ninja(id)?.29:is.gi(id)?.36:is.rescue(id)?.6:.77;
    fill(c,shadow,'M-4 74Q-.53 76.83 3.74 76.26L-1.22 73.84L1.18 74.46L-4 71.34ZM3.92 71L1.38 67.34L-3.22 65.84Q2.07 66.36 3.63 67.74ZM-3.23 65.87L3.18 62.72L-.17 63.13L2.32 61.52L-3.63 62.56ZM-2.87 59.42L.41 60.72L2.71 59.78L.24 59.61L2.62 54.15Z');
    fill(c,hi,'M-4 77.1L.16 79.84L3.76 78.21L.79 77.4L.47 78.44ZM2.15 71.04L-1.84 69.76L-2.33 68.3ZM-2.96 64.91L.64 65.6L2.26 63.96ZM-1.11 58.49L.61 55.47L-.94 52.61Z');
    c.restore();
    if(covered){
      const depth=is.gi(id)?1.96:is.cop(id)||is.office(id)||is.pit(id)?2.1:1.09;
      band(c,shadow,base+depth,.21);
      band(c,hi,base+depth-.23,.19);
      band(c,'#100A275E',base,.17);
      if(is.gi(id)){
        for(let j=0;j<4;j++)band(c,'#7D648F77',base+.38+j*.29,.06);
      }
    }
    if(sleeve){
      band(c,shadow,top-.96,.19);band(c,hi,top-.76,.37);
      band(c,shadow,base,.23);
      if(id==='reina'||id==='koa')band(c,white,top-1.34,1.19);
      if(id==='zuri')for(const h of [top-.94,top-2.56])band(c,white,h,.87);
    }

    if(is.ninja(id)){
      const pipe='M3.12 76.76Q-.01 72.9 1.57 67.94L1.32 61Q.75 57.52 1.06 54';
      line(c,'#170D27',.62,pipe);line(c,aqua,.27,pipe);
      for(let i=0;i<4;i++){
        c.save();c.translate(0,base+i*1.36+.23);
        fill(c,'#4E3151','M-4 1.07L4-.27V1.08L-4 2.68Z');
        line(c,'#1D102C',.16,'M-4 1.07L4-.27');c.restore();
      }
    }
    if(is.suit(id)){
      band(c,white,base,1.08);
      for(let i=0;i<3;i++)dot(c,'#60555C',1.14,base+1.87+i*.91,.31);
    }
    sleeveArt(c,id,s,back,base);
    c.restore();
  }else if(back){
    fill(c,'#81213240','M-2.39 76.2L1.41 74.86L-.24 74.9L1.11 73.81ZM-1.69 70.54L.74 65.72L-.93 67.47L-1.83 68.25Z');
  }else{
    fill(c,'#93352B42','M-3.22 76L-.45 74.1L-1.23 74.23L-.91 72.75L-2.9 74.52ZM2.54 71.83Q3.1 68 1.18 66.54L1 68.29L1.8 67.86ZM-2.72 61.03L-.2 62L-1.85 59.85L-.52 55.3Z');
    fill(c,'#FFF2DB45','M-2.61 77.05Q-.46 80.28 1.97 77.81L.65 77.97L.42 76.65Z');
  }
  if(id==='sol'&&s>0){
    band(c,'#17CACC',65.14,3.37);band(c,cream,66.29,.98);
  }
  armPlanes(c,id,back,sleeve?.[2]??54.29,covered?.[1]??80.45);
  grease(c,id,s);
}

export function limbs(c:Ctx,id:string,back:boolean,p:Pattern){
  for(let j=0;j<4;j++){
    c.save();c.translate((j-1.5)*14,0);
    c.beginPath();c.rect(-6.67,14,13.34,68);c.clip();
    const s=j%2===0?-1:1;
    if(j>=2)shoulder(c,id,s,back,p);
    else{
      sock(c,id,s);
      legPlanes(c,id,back);
      if(!back){
        fill(c,'#A349403A','M-2.55 42.36Q-.68 39.26-1.3 34.37L-1.93 35.86L-2.84 35.33ZM-1.7 31.28Q-.52 29.54 1.34 31.28L.4 30.87L.02 31.34ZM-2.3 28.55L-1.03 26.46L-1.85 23.42Z');
        fill(c,'#FFEDD739','M-.64 33.59Q.52 34.46 1.53 33.02L-.23 32.59Z');
      }
    }
    c.restore();
  }
}
function guard(c:Ctx,x:number,dye:string,panel:string,cup=false){
  c.save();c.translate(x,31.45);
  if(cup){
    const rim='M0 3.77C2.13 3.77 2.91 2.56 2.91 .17C2.91-2.44 1.89-3.71 0-3.71C-1.94-3.71-2.91-2.52-2.91 .14C-2.91 2.45-2.02 3.77 0 3.77Z';
    fill(c,'#181520',rim);line(c,'#0E0C17',.37,rim);
    c.scale(.927,.931);
    fill(c,dye,rim);line(c,panel,.21,rim);
    fill(c,'#76717E','M-2.43 1.14Q-2.03 3.8 .93 3.11L-.27 2.78L.57 2.64L-1.49 2.31Z');
    fill(c,'#201A2A98','M-2.26-1.41Q-.41-2.65 2.32-1.26Q1.61-3.73-.49-3.11Q-2.07-2.72-2.26-1.41Z');
    c.restore();return;
  }
  const shell='M-.28 4Q2.38 4.18 2.69 1.9L2.31-2.32Q1.89-4.37 0-4.46Q-2.7-4.29-2.82-2.09L-2.88 1.92Q-2.73 3.83-.28 4Z';
  fill(c,dye,shell);line(c,'#110D2199',.45,shell);
  c.scale(.88,.91);line(c,panel,.16,shell);
  fill(c,'#D6C2ED2D','M-2.83 1.04Q-1.44 4.63 2.82 2.2L.57 2.59L1.44 2.08L-1.21 2.28Z');
  c.restore();
}

export function legs(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  both(c,()=>{
    if(is.ninja(id)){
      const pipe='M8.31 49Q7.16 41.5 6.61 33L6.65 27.3L5.42 16.8';
      line(c,'#180C24',.67,pipe);line(c,aqua,.34,pipe);
      fill(c,'#180E266A','M1 47Q4.4 42.8 3.2 31.3L1.1 35ZM2 27L6 29L3.1 26L3.67 17Z');
      if(!back)guard(c,5,'#513554',plum);
      bar(c,'#FFF2FF',0,8,13,9.82);
      for(let i=0;i<5;i++){
        const y=10+i*1.25;
        line(c,'#86657C',.12,`M0 ${y}l13 2.66`);
      }
    }else if(p.pants){
      const gi=is.gi(id);
      const shadow=gi?p.team?.shadow??'#3B245445':'#0D081E9A';
      const light=gi?p.team?.shine??'#FFFFFFDB':'#CDB1C42B';
      fill(c,shadow,back?
        'M1 46L6 42L8 45L4 40ZM10 36Q5.65 32 1 32L8.01 31L3.2 29L4.69 26L7.17 30L9.32 28ZM1.13 27L4.6 26L1.53 14ZM8.72 24L6.23 15L8 16L4.37 11L9.58 13.52Z':
        'M0 48L5 44L2.97 43.59L5.91 36.77L1.68 42.83ZM10 45.06L7.5 35.66L4.91 32.28L7.55 33.35L5.43 31.04L8.99 29.31L4.67 23.87L7.77 25.99L6.94 21.74L10.75 26ZM1.6 35.73L4.48 32.1L2.44 31.9L6.17 27.41L2.86 28.44L1.15 22.41ZM1 21.29L7.23 15.88L3.22 17.78L5.04 12.58L.54 14.03Z');
      fill(c,light,'M4.66 47L8.31 42.79L6.02 35.42L6.06 41.73L4.03 43.32L6 43.88ZM2.03 39L5.09 34.31L2.45 35.56ZM2.03 31.33L4.72 30.6L5.82 26.59ZM8.97 28L6.33 22.89L5.55 18.28L5.82 23.8ZM1.73 17.57L6.46 13.33L3.71 13.03Z');
      if(is.gi(id)){
        line(c,'#7B688B99',.12,'M9.43 49Q8.12 34 8.68 17L8.1 10.6');
        line(c,shadow,.18,'M1.4 12.27H9.7M2.31 10.72H8.77');
      }
      if(is.rescue(id)||is.pit(id)){
        if(id!=='zola')cargo(c,p.pants,6.31,38.6,8.56,back);
        if(!back&&(id==='zola'||is.rescue(id)))guard(c,5,'#272127','#685565');
      }
    }else if(id==='bram'){
      const half=back?2.01:3.01;
      for(const d of [-1,1]){
        const y=31.48+d*(half-.46);
        line(c,'#171520',.26,`M.1 ${y}H10.11`);
        line(c,'#8E809365',.13,`M.1 ${y+.16}H10.11`);
      }
      if(!back)guard(c,5,'#403B46','#62596A',true);
    }
    else if(p.pad){
      line(c,'#FFFFFF8F',.17,'M2 25.11H8M1.46 35.23H9');
      line(c,'#33234548',.22,'M2 25.37H8M1.46 34.95H9');
    }
  });
  trouserDetails(c,id,b,back);
  if(is.rescue(id)){
    if(id==='ember'){
      band(c,b.skin,6,13.44);band(c,'#715C5B',19.43,3.08);band(c,'#271D25',22.52,.27);
    }else{
      band(c,'#211E29',12.61,6.43);band(c,gold,12.86,5.95);
      band(c,'#C5BFC2',14.73,2.21);
      both(c,()=>fill(c,'#FFFAF9B0','M2.2 14.73L3.88 16.94H5.16L3.89 14.73ZM4.18 14.73L5.45 16.94H6L4.72 14.73Z'));
    }
  }
}
