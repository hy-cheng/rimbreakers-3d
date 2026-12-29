import type { Material } from 'three';
import { sculptWoman, type WomanFit } from '../../../toon/atelier/women';
import { dye, type Sculpt } from '../../../toon/heads/sculpt';
import type { Recruit } from '../profiles';
import { blush, freckles } from './details';
import { portraits } from './portraits';

export function womanFace(id:Recruit,head:Sculpt,skin:string,material?:Material){
  const {jaw:[cheek,,,floor,,relief],colours:[brow,iris,light],finish:[flush,lip],
    smile,call,squint}=portraits[id];
  // The old cuts shared a 6.62 crown. Give the full height twice the
  // weight of cheek width, which varied only below the temples. Apply
  // that one scale to the entire sculpt, including its moving features.
  const width=cheek/4.12,height=(6.62-floor)/(6.62+7.25);
  const size=Math.round((width+2*height)*1000/3)/1000;
  const fit:WomanFit={size,brow,iris,light,lip,lash:'#311A29'};
  if(call)fit.mood='call';
  else if(smile[3]>.18||smile[2]>.42)fit.mood='smirk';
  if(squint===1||squint===-1)fit.wink=squint;
  const form=sculptWoman(head,skin,fit,material);

  // Project the original accents onto the new cheeks. The bridge, ear
  // folds and sockets are already part of the shared surface.
  if(flush>.43){
    const bright=dye(skin,'#FFEDDA',.396-.127*relief);
    for(const s of [-1,1])blush(head,form,skin,s,bright,size);
  }
  if(id==='ro'||id==='liv'||id==='leni')freckles(head,form,skin,id==='ro',size);
  if(id==='sami')head.disc(3.248*size,-2.941*size,.128*size,.109*size,form.at(.071*size),'#26121E');
  return form;
}
