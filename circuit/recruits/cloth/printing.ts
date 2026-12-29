import {lockstitch,weave} from '../../needlework';
import {contrastInk} from '../../../2d/teamUniform';
import {CanvasTexture,SRGBColorSpace} from 'three';
import {mobileBudget} from '../../../mobileBudget';
import {bell} from '../../../toon/mesh';
import type {Body} from '../../../toon/roster';
import {warmup,matchShorts,trainingFolds} from './additions';
import {numberless,is,jerseyNumber,pattern,type Pattern,white,black,ink,cream} from './design';
import {band,bar,both,gold,line,number,type Ctx} from './ink';
import {fittedTop,fittedBottom,relay} from './fitted';
import {workTop,workBottom} from './work';
import {profession,workPants} from './service';
import {sportTop,sportBottom} from './street';
import {elastic,shirtFolds,topstitch,trouserFolds} from './folds';
import {legs,limbs} from './sleeves';
import {snaps} from './stitching';

// Each side uses half the sheet, with +X always the athlete's left.
// Maps are expressed in rest space, including the true cut of the hem.
export const sheets={
  vest:[13,56,84,512,512],
  shorts:[13,31,63,448,480],
  tights:[13,4,51,384,672],
  calf:[28,14,82,576,672],
  cuff:[5,50,55,96,80],
  belt:[13,58,65,256,80],
} as const;
export type Panel=keyof typeof sheets;
type Brush=(c:Ctx,back:boolean)=>void;

function border(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  if(is.plaid(id)){
    const seam=back?'M-4.48 81.67Q0 76.77 4.48 81.67':'M-4.11 81.38Q-2.54 75.23 0 75.5Q2.54 75.23 4.11 81.38';
    line(c,black,1.15,seam);line(c,cream,.69,seam);return;
  }
  if(id==='tank'){
    both(c,()=>{
      const neckline=back?'M0 79.42Q1.3 79.48 2.86 79.86L3.61 82.14':
        'M0 76.51L2.71 79.25Q3.1 80.94 3.62 82.19';
      const armhole='M9.23 80.2Q8.81 78.31 8.39 77.04Q8.14 74.89 9.34 72.96';
      for(const d of [neckline,armhole]){
        line(c,'#755525',1.12,d);line(c,gold,.95,d);
      }
    });
    return;
  }
  if(is.gi(id)||is.suit(id)||is.office(id)||is.cop(id)||is.ninja(id)||is.pit(id)||id==='ren'||id==='pip'||is.rescue(id)&&id!=='ember')return;
  const neck=back?'M-3.94 82Q-3.3 78.9 0 79Q3.3 78.9 3.94 82':
    is.plaid(id)||is.rescue(id)||id==='rhea'||id==='della'||id==='paz'?'M-3.98 81Q-2.71 75.52 0 75.68Q2.71 75.52 3.98 81':
    b.mens?'M-4.42 81.43L0 76.25L4.42 81.43':'M-4.03 80.49L0 76.41L4.03 80.49';
  const lad=id==='caspian'||id==='shin';
  const outline=lad?ink:id==='liv'?p.accent:id==='paloma'?p.accent:id==='reina'||id==='idris'?white:p.edge;
  const rib=id==='lani'||id==='maris'?'#9470C0':id==='reina'?black:id==='atlas'||id==='zuri'?gold:
    lad?white:id==='paloma'||id==='liv'?p.edge:is.rescue(id)?p.shirt:p.edge;
  line(c,outline,2.39,neck);line(c,rib,1.01,neck);
  c.save();c.translate(0,-.85);topstitch(c,neck);c.restore();
  if(b.shortSleeve&&id!=='paloma'||is.plaid(id))return;
  both(c,()=>{
    const d=b.mens?'M7.11 82.76Q9.08 80.54 7.66 76.21Q7.22 73.47 11.24 72.69':
      'M5.14 82Q6.53 80.45 6.49 77.69Q6.39 73.21 9.11 73.22';
    line(c,outline,1.73,d);line(c,rib,.77,d);
    lockstitch(c,d,-.108,0);
  });
}
function applique(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  const digits=jerseyNumber(id,b.number,back);
  if(!digits||is.plaid(id))return;
  const dye=id==='paloma'||id==='atlas'||id==='zuri'||id==='remy'?p.edge:id==='liv'||id==='sol'||id==='lark'?cream:white;
  const key=id==='liv'||id==='reina'?ink:id==='atlas'||id==='zuri'||id==='lux'?gold:id==='remy'?p.accent:undefined;
  const small=id==='kat'&&!back;
  const y=small?72.11:id==='paz'?71.59:p.crop?72.6:back?71.62:id==='liv'?70.83:71.23;
  const x=small?3.34:id==='liv'&&!back?.69:0;
  const h=small?3.23:id==='paz'?4.21:p.crop?4.54:back?6.62:b.mens?6.12:5.52;
  const open=id==='remy'||id==='lux'||id==='hana'&&!back;
  const print=open&&p.team
    ?id==='remy'?ink:id==='lux'?white:contrastInk(p.team.secondary)
    :p.team?.print??dye;
  const shadow=open?(p.team?undefined:key):p.team?(p.team.dark?p.team.deep:p.team.shine):key;
  number(c,digits,x,y,h,print,shadow,back,id==='liv'?.88:1);
}

export function prints(id:string,b:Body,p=pattern(id)){
  const sheetsOut=new Map<string,CanvasTexture>();
  function draw(key:Panel,brush:Brush){
    const [w,y0,y1,width,height]=sheets[key];
    const sides=key==='cuff'?1:2,scale=mobileBudget()?.5:1;
    const canvas=document.createElement('canvas');
    canvas.width=sides*width*scale;canvas.height=height*scale;
    const c=canvas.getContext('2d')!;
    c.lineCap='round';c.lineJoin='round';
    const sx=scale*width/(2*w),sy=canvas.height/(y1-y0);
    for(let j=0;j<sides;j++){
      c.save();c.setTransform(sx,0,0,-sy,(j+.5)*scale*width,y1*sy);
      c.beginPath();c.rect(-w,y0,w*2,y1-y0);c.clip();
      brush(c,!!j);c.restore();
    }
    const texture=new CanvasTexture(canvas);
    texture.name=id+' / '+key;texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
    sheetsOut.set(key,texture);
  }
  draw('vest',(c,back)=>{
    let scallop='';
    if(p.crop){
      c.beginPath();
      if(id==='vivi'&&!back){
        for(let i=0;i<=78;i++){
          const x=i/3-13,h=p.crop+1.44*bell(x*b.build,4.43);
          scallop+=(i?'L':'M')+x+' '+h;
        }
        c.clip(new Path2D(scallop+'V84H-13Z'));
      }else{
        c.rect(-13,p.crop-.03,26,21);c.clip();
      }
    }
    if(numberless(id)){
      warmup(c,id,b,back,p);
      // Let the seams disappear into a crop or under the waistband.
      both(c,()=>{
        const seam=back?'M7.6 73Q5 67 6.8 59':'M6.86 71Q5.48 65 6.14 59';
        line(c,'#180E293D',.29,seam);
        line(c,'#FFF4DF38',.097,seam);
        lockstitch(c,seam,.18,.04);
      });
    }
    else {fittedTop(c,id,back,p);workTop(c,id,b,back,p);profession(c,id,b,back,p);sportTop(c,id,back,p);}
    if(['kitt','ro','drew','fader','cue','jace','reef'].includes(id))trainingFolds(c,id,back,p);
    else{
      c.save();c.globalAlpha=numberless(id)?.48:is.gi(id)?.67:.53;
      shirtFolds(c,id,back,p);c.restore();
    }
    // Leave exposed layers and dropped shoulders to their own cuts.
    if(!numberless(id)){
      const woven=is.suit(id)||is.cop(id)||is.office(id)||is.gi(id)||is.rescue(id);
      if(!is.plaid(id)&&!is.pleats(id)){
        const channel=woven?'M5.41 72.7Q5.55 66.6 4.71 60':'M6.01 72.7Q4.83 68.22 5.52 60';
        both(c,()=>weave(c,channel+'H12V72.7Z',woven?'twill':is.ninja(id)||is.pit(id)?'shell':'mesh'));
      }
      border(c,id,b,back,p);
    }
    if(scallop){
      line(c,'#4D1022',.84,scallop);
      line(c,'#ED6873',.31,scallop);
    }else if(p.crop){
      band(c,'#1C0B279C',p.crop,.19);band(c,'#1C0B2759',p.crop+1.03,.12);
      if(id!=='ro')topstitch(c,`M-13 ${p.crop+.56}H13`);
    }
    applique(c,id,b,back,p);
  });

  draw('shorts',(c,back)=>{
    if(numberless(id)){
      matchShorts(c,id,back,p);
      both(c,()=>{
        const side=`M7.9 59L7.1 ${p.hem??43}`;
        weave(c,side+'H12V59Z','mesh');
        lockstitch(c,side,.12,.03);
        line(c,'#160E283D',.21,'M3.8 58Q6.4 55 7.45 55');
        line(c,'#FFF6E73D',.09,'M3.7 58Q6.3 54.8 7.45 54.8');
      });
    }
    else {fittedBottom(c,id,back,p);workPants(c,id,p);sportBottom(c,id,back,p);}
    c.save();
    c.globalAlpha=id==='zia' ? .13 : id==='leni'||id==='cue'||id==='ro' ? .36 : numberless(id) ? .55 : .62;
    trouserFolds(c,id,back,p);c.restore();workBottom(c,id,b,back,p);
    snaps(c,id,b,back);
    if(!p.pants&&p.trim&&id!=='ren'&&id!=='kat'&&id!=='luz'){
      const hem=p.hem??50.04;
      band(c,p.trim,hem-2,2.75);band(c,'#1A0F2942',hem+.74,.093);
    }
    if(!p.pants&&!is.pleats(id)&&p.hem){
      if(!numberless(id))both(c,()=>weave(c,`M6.48 59L6.15 ${p.hem}H12V59Z`,'mesh'));
      topstitch(c,`M-13 ${p.hem+(p.trim ? .84 : .56)}H13`);
    }
  });
  if(!is.ninja(id)&&!is.suit(id)&&!is.gi(id)&&!is.pleats(id))draw('belt',(c,back)=>{
    if(id==='ren')return relay(c,p);
    if(id==='zuri'&&!back)both(c,()=>{
      bar(c,white,4.41,58,2.89,7);bar(c,p.edge,5.3,58,1.14,7);
    });
    elastic(c);
  });
  if(p.pants||p.pad||p.tights)draw('tights',(c,back)=>legs(c,id,b,back,p));
  draw('calf',(c,back)=>limbs(c,id,back,p));
  if(p.cuff)draw('cuff',c=>{
    const [,stripe]=p.cuff!;
    if(id==='riggs')band(c,stripe,52.34,.29);
    else band(c,stripe,51.94,1.27);
    band(c,'#15102266',50.85,.17);band(c,'#FFFFFF55',54.02,.18);
    if(id==='shin'||id==='jun')for(let j=0;j<5;j++){
      line(c,'#786590AA',.096,`M-4 ${49.47+j*.83}l8 1.46`);
      line(c,'#FFFFFFAA',.083,`M-4 ${49.58+j*.83}l8 1.46`);
    }
    if(id==='ember'){
      band(c,'#695C67',53.28,.61);band(c,'#08070A',51.68,.28);
    }
  });
  return sheetsOut;
}
