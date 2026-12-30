import type { Material } from 'three';
import { sculptWoman, type WomanFit } from '../../../toon/atelier/women';
import { clamp } from '../../../toon/heads/mesh';
import { dye, type Sculpt } from '../../../toon/heads/sculpt';
import type { Recruit } from '../profiles';
import { blush, freckles } from './details';
import { portraits } from './portraits';

// Keep Val's moving eyelids intact. Vary the ink at the outer corner and
// the resting smile independently of the focus and exertion targets.
const accents:Partial<Record<Recruit,[number,number,boolean,number]>>={
  kitt:[1.18,1.24,true,0],imani:[1.28,1.14,false,0],ro:[.94,1.03,true,1],
  nae:[1.15,1.17,false,0],zia:[1.04,1.26,true,0],indy:[1.2,1.06,true,.82],
  leni:[.88,.93,true,0],mako:[1.13,1.16,false,.92],bly:[1.28,1.3,false,0],cue:[.91,.85,false,0]
};

export function womanFace(id:Recruit,head:Sculpt,skin:string,material?:Material){
  const {jaw:[cheek,,,floor,,relief],colours:[brow,iris,light],finish:[flush,lip],
    brow:[root,crest,tail,weight,,lift],socket,smile,call,squint}=portraits[id];
  // The old cuts shared a 6.62 crown. Give the full height twice the
  // weight of cheek width, which varied only below the temples. Apply
  // that one scale to the entire sculpt, including its moving features.
  const width=cheek/4.12,height=(6.62-floor)/(6.62+7.25);
  const size=Math.round((width+2*height)*1000/3)/1000;
  const fit:WomanFit={size,socket,brow,iris,light,lip,lash:'#311A29'};
  // Carry the drawn arch and any raised eyebrow onto the shared forehead.
  const bend=clamp((crest-(root+tail)*.5)*.59,.13,.36);
  fit.brows=[bend,weight*1.12,lift*.62];
  if(id==='vera')fit.brows=[.12,.286,-.04];
  if(id==='nae')fit.brows=[.14,.225,-.02];
  if(id==='ren')fit.brows=[.29,.184,.057];
  if(call)fit.mood='call';
  else if(smile[3]>.18||smile[2]>.42)fit.mood='smirk';
  if(squint===1||squint===-1)fit.wink=squint;
  const accent=accents[id];
  if(accent){
    const [thickness,wing,lowerFlick,grin]=accent;
    fit.lashes={thickness,wing,lowerFlick};
    fit.grin=grin;
    fit.lash=id==='ro'||id==='mako'?'#471626':'#21121E';
    if(id==='nae')fit.mood=undefined;
    if(id==='cue')fit.mood='call';
  }
  const form=sculptWoman(head,skin,fit,material);

  // Project the original accents onto the new cheeks. The bridge, ear
  // folds and sockets are already part of the shared surface.
  if(accent){
    const at=form.at(.054*size);
    for(const s of [-1,1])head.stroke([[s*2.42*size,-3.18*size,.003],[s*2.89*size,-3.07*size,.062*size],
      [s*3.24*size,-2.99*size,.002]],at,dye(skin,'#FFDFCE',.44));
    if(id==='bly'||id==='zia')head.disc(-3.16*size,-3.39*size,.092*size,.086*size,at,'#49222B');
  }
  if(flush>.43){
    const bright=dye(skin,'#FFEDDA',.396-.127*relief);
    for(const s of [-1,1])blush(head,form,skin,s,bright,size);
  }
  if(id==='ro'||id==='liv'||id==='leni')freckles(head,form,skin,id==='ro',size);
  if(id==='sami')head.disc(3.248*size,-2.941*size,.128*size,.109*size,form.at(.071*size),'#26121E');
  return form;
}
