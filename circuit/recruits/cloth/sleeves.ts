import {lockstitch,weave} from '../../needlework';
import {greenhouse} from '../../../greenhouse/active';
import {wears,type Body,type Side} from '../../../toon/roster';
import {numberless,is,type Pattern,white,cream,plum,aqua,raspberry} from './design';
import {bar,band,both,dot,fill,gold,line,twill,type Ctx} from './ink';
import {cargo} from './work';
import {armPlanes,legPlanes} from './anatomy';
import {grease,sleeveArt,trouserDetails} from './stitching';

function sock(c:Ctx,id:string,s:Side){
  if(id==='buzzer'){
    band(c,'#242027',17.62,11.75);
    band(c,'#666066',28.72,.19);band(c,'#100E18',28.12,.4);
    band(c,'#FBF4EC',14,3.78);return;
  }
  if(id==='cue'){
    band(c,cream,14,7.1);band(c,'#262331',18.39,.83);band(c,'#262331',19.71,.83);
    band(c,'#67497644',21.05,.23);return;
  }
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

// The arm atlas uses a radial chart with positive x towards the
// outside on either side. Separate the front cap from the triceps
// crescent and stop the contour at the edge of any compression knit.
function deltoid(c:Ctx,id:string,s:Side,back:boolean,base:number){
  const power=id==='andre'||id==='facet'||id==='fader'||id==='relay';
  const cut=id==='taz'||id==='jace'||id==='trip'||id==='skip'||id==='drew';
  const shadow=power?'#68212B6A':cut?'#69203451':'#88253135';
  const reflected=power?'#F3B88167':cut?'#F7C89454':'#FFE2B13B';
  c.save();c.beginPath();c.rect(-5,base,10,82-base);c.clip();
  if(!greenhouse){
    if(back){
      fill(c,shadow,'M-2.4 77.9Q-1.56 74.6 1.9 74.3Q.22 73.6-.69 71.6Q-.36 73.65-2 74.94Z');
      fill(c,reflected,'M.43 78.84Q1.77 78.5 2.41 75.9Q1.38 77.82.43 78.84Z');
    }else{
      fill(c,shadow,'M-2.71 77.26C-2.8 74.27-1.59 73.66 .47 73.27C-.89 74.08-2.2 74.61-2.71 77.26Z');
      fill(c,reflected,'M-1.15 78.53C-.28 79.73 1.39 78.88 1.95 77.49Q.7 78.67-1.15 78.53Z');
      if(power||cut){
        fill(c,shadow,'M2.61 76.97Q2.61 74.21 1.32 72.9Q2.33 69.78.61 67.33Q1.66 69.47.57 72.87Q2.12 74.13 2.61 76.97Z');
        fill(c,reflected,'M-.79 71.94Q.17 70.39-.21 68.21Q.95 70.74-.79 71.94Z');
      }
      if(power){
        line(c,'#51152552',.13,'M-1.57 74.61Q.39 73.25 1.65 74.22M.1 67.3Q1.56 66.46 2.1 65.04');
        fill(c,shadow,'M-2.39 70.17C-2.1 67.66-1 66.52-.4 66L-1.37 66.43L-.52 64.25Q-2.03 65.64-2.39 70.17Z');
      }
    }
  }
  if(id==='drew'){
    for(let j=0;j<23;j++){
      const seed=j*17.73+s*1.18+(back?2.6:0);
      const x=1.14+Math.cos(seed)*1.87,y=75.35+Math.sin(seed*5.71)*3.48;
      dot(c,j%3?'#89483496':'#87473866',x,y,.072+.074*Math.sin(seed*1.43)**2);
    }
  }
  c.restore();
}

function shoulder(c:Ctx,id:string,s:Side,back:boolean,p:Pattern){
  const covered=p.shirtSleeve;
  const sleeve=wears(p.sleeve?.[0],s)?p.sleeve:undefined;
  if(covered||sleeve){
    const [dye,base]=covered??[sleeve![1],sleeve![3]??(p.cuff?54.29:50.82)];
    const dropped=(id==='leni'&&s>0)||(id==='indy'&&s>0)||(id==='bly'&&s<0);
    const top=covered?dropped?74.42:84:sleeve?.[2]??69;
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
      if(id!=='kitt'&&id!=='leni')lockstitch(c,`M-6 ${base+.31}H6`,0,.102);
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
    if(id==='imani'){
      line(c,white,.49,'M0 51L1.3 63Q2.3 73-.7 81');
      band(c,cream,base,.67);
    }
    if(id==='kitt'){
      const sleeveSeam=back?'M3.5 78Q1 71 1.66 66T2.25 54.2':'M-3.67 76Q-1.68 70-2.78 64T-2 54.2';
      weave(c,sleeveSeam+(back?'H6V78Z':'H-6V76Z'),'shell');
      lockstitch(c,sleeveSeam,back ? .117 : -.117,0);
      // Scuff the crown of each pushed sleeve with a narrow reflected
      // edge. The lower roll is broader where the wrist bunches it.
      c.save();c.scale(s,1);if(back)c.transform(1,-.21,0,1,0,-1.16);
      fill(c,'#0D091D77','M-4 66.38Q.1 63.51 3.94 65.38L1.29 63.96L3.74 63.98Q.51 62.3-4 66.38ZM-4 57.8Q-.2 60.66 4 60.92L1.16 59.48L3.97 59.83L-2.11 58.09Z');
      fill(c,'#FFE5CA3A','M-3.41 69.3Q1.8 65.24 4.61 66.73Q2.85 66.52 .17 67.95L.57 67.25ZM-2.8 62.76Q.73 60.53 4 62.9Q1.88 62.11 .67 61.37ZM-3.61 56.33Q.48 58.75 3.64 56.83Q2.44 57.29-1.2 56.43Z');
      line(c,'#E9D0BA61',.102,'M-2.45 70.11Q-.17 68.21 2.78 68.38M-1.74 54.35Q-1.6 55-.91 55.26');
      c.restore();
    }
    if(id==='kitt'||id==='leni'){
      band(c,'#100B205A',base,2.42);
      for(let i=-17;i<18;i++)bar(c,'#FFFFFF32',i*.34,base,.068,2.31);
      band(c,'#160C26A8',base+2.39,.19);
    }
    if(id==='andre')for(let j=0;j<4;j++)band(c,'#A6998155',58.6+j*1.45,.19);
    if(id==='taz')for(let j=0;j<4;j++)line(c,'#9D899444',.19,'M-5 '+(57+j*2)+'l11 -2.9');
    if(id==='bly'||id==='indy')twill(c,'#30204730',.22);
    sleeveArt(c,id,s,back,base);
    c.restore();
  }else if(id==='della'){
    // Her bare arms get their definition from the sculpt and cel lighting.
    return;
  }else if(!greenhouse&&!numberless(id)&&back){
    fill(c,'#81213240','M-2.39 76.2L1.41 74.86L-.24 74.9L1.11 73.81ZM-1.69 70.54L.74 65.72L-.93 67.47L-1.83 68.25Z');
  }else if(!greenhouse&&!numberless(id)){
    fill(c,'#93352B42','M-3.22 76L-.45 74.1L-1.23 74.23L-.91 72.75L-2.9 74.52ZM2.54 71.83Q3.1 68 1.18 66.54L1 68.29L1.8 67.86ZM-2.72 61.03L-.2 62L-1.85 59.85L-.52 55.3Z');
    fill(c,'#FFF2DB45','M-2.61 77.05Q-.46 80.28 1.97 77.81L.65 77.97L.42 76.65Z');
  }
  if(numberless(id)&&!covered)deltoid(c,id,s,back,sleeve?.[2]??53);
  if(id==='sol'&&s>0){
    band(c,'#17CACC',65.14,3.37);band(c,cream,66.29,.98);
  }
  if(!greenhouse)armPlanes(c,id,back,sleeve?.[2]??54.29,covered?.[1]??80.45);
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
      if(!greenhouse){
        legPlanes(c,id,back);
        if(!back){
          fill(c,'#A349403A','M-2.55 42.36Q-.68 39.26-1.3 34.37L-1.93 35.86L-2.84 35.33ZM-1.7 31.28Q-.52 29.54 1.34 31.28L.4 30.87L.02 31.34ZM-2.3 28.55L-1.03 26.46L-1.85 23.42Z');
          fill(c,'#FFEDD739','M-.64 33.59Q.52 34.46 1.53 33.02L-.23 32.59Z');
        }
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
      c.save();
      c.globalAlpha*=id==='kitt'?.26:gi?.53:.46;
      // Form the fabric under the kneecap, then let it fall into the cuff.
      if(is.suit(id)||is.office(id)){
        line(c,shadow,.17,'M5.1 50Q5.47 39 4.98 31L5.56 12');
        line(c,light,.28,'M5.34 50Q5.71 39 5.22 31L5.8 12');
      }else{
        fill(c,shadow,back?'M1 36Q5 31 9 34Q6 29 1 36ZM8 31Q5 30 2 27Q4 30.5 8 31Z':
          'M1.6 37Q3.8 32 6.4 31Q3.1 31.3 1.6 37ZM9.6 35Q8.8 29 4.26 25Q8.04 29.66 9.6 35Z');
        fill(c,light,'M4.3 47Q7.8 41 6.4 35Q6.1 41 4.3 47ZM3.2 30Q5 28 7.3 28.6Q4.8 27.25 3.2 30Z');
      }
      fill(c,shadow,gi?'M1 21Q4.2 16 9.32 16Q4 15 1 21ZM8.8 19Q7 15 3 14.31Q8 14.31 8.8 19Z':
        'M1 20.41Q4 16 7.9 15Q3.42 15.26 1 20.41ZM8 22Q7 18 3.4 17Q7 17.24 8 22Z');
      c.restore();
      if(is.gi(id)){
        line(c,'#7B688B99',.12,'M9.43 49Q8.12 34 8.68 17L8.1 10.6');
        line(c,shadow,.18,'M1.4 12.27H9.7M2.31 10.72H8.77');
      }
      if(id==='kitt'){
        const piping='M8.5 50Q7.5 45 8 42C9.6 38 6.55 33 8.82 29.32Q9.69 27.11 7.69 24L8.31 22.4Q7.54 18.16 6.84 12.41';
        fill(c,'#0F0B1E80','M1 30.8L8.9 36.2Q8.56 33.2 4.85 31.1L6 31.57L1.9 28.3ZM1 18.31L9.62 26.12L5.87 20.26L9.61 22.79Q5.21 18.91 2 18.22Z');
        fill(c,'#FADBC83F','M2.33 32L7.88 35.66L5.88 35.47L8.83 38.52ZM2.66 23.79L8.26 27.12L5.67 24.61L6.79 24.86ZM2.01 16.96L6.75 18Q4.5 17.16 3.31 15.36Z');
        weave(c,piping+'H12V50Z','shell');
        line(c,'#191324',.57,piping);line(c,cream,.228,piping);
        if(!back){
          const fork='M8.1 42.12Q5.41 40.53 1.6 37.45';
          line(c,'#18101FCE',.43,fork);line(c,cream,.194,fork);
        }
        lockstitch(c,'M1.04 15.68Q5 15.54 8.81 14.2',0,.109);
        weave(c,'M1 9H10V12.4H1Z','knit');
        bar(c,'#251A325E',0,8,12,4.5);
      }
      if(id==='nae'||id==='bly'){
        cargo(c,p.pants,6.32,39,8.03,back);
        line(c,'#FFF4D993',.15,'M9 47L8.6 34L8.5 14');
        if(id==='nae'){
          twill(c,'#29193438',.19);
          bar(c,'#D7D2C6',0,8,12,7.52);line(c,'#37202C',.25,'M1 15.52H10');
          for(let i=0;i<4;i++){
            const y=20+i*6.2;
            line(c,'#ECE5D66C',.34,'M1 '+y+'l9 6M1 '+(y+5)+'l9 -6');
          }
        }else{
          line(c,'#C3799D',.25,'M8.1 35L7.6 30L8.2 26L8.9 30L8.1 35');
        }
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
    else if(id==='jace')line(c,cream,.22,'M6.83 49Q6.42 39 6.76 32Q7.93 23 6.12 12');
    else if(id==='imani')line(c,white,.35,'M7.51 49Q6.62 35 7.77 26L6.3 11');
    else if(p.pad){
      if(!back&&id==='super')guard(c,5,'#403C43','#635862');
      if(!back&&id==='andre'){
        guard(c,5,'#EDE3CC','#C6B499');
        for(let i=0;i<4;i++)line(c,'#91837866',.15,'M3 '+(29+i*1.31)+'q2 -.64 4 0');
      }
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
