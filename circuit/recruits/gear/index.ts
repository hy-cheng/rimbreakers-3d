import type { athleteKit } from '../../../toon/kit';
import type { Paint } from '../../../toon/rig';
import type { Body, Colors } from '../../../toon/roster';
import { belt } from './belts';
import { suspenders } from './braces';
import { Detail } from './detail';
import { officer } from './duty';
import { formal } from './formal';
import { outerwear, workSuit, zipJacket } from './jackets';
import { necklace, popChains, waistBow } from './jewelry';
import { bangles, brace, watch } from './limbs';
import { gi, ninja } from './sash';

// Fit after the wardrobe has finished shaping and weighting the panels.
// Leave outfits with only printed trim or wrist cuffs to the cloth pass.
export function fitGear(id:string,b:Body,k:ReturnType<typeof athleteKit>,paint:Paint,team?:Colors):void {
  const g=new Detail(b,k,team);
  switch(id){
    case 'mack':case 'koa':case 'bram':
    case 'chief':case 'cruz':case 'ember':suspenders(g,id);break;
    case 'mei':case 'jun':case 'odette':gi(g,id);break;
    case 'sami':case 'nico':case 'yori':ninja(g,id);break;
    case 'brick':case 'slim':
    case 'goro':case 'kenji':case 'toshi':formal(g,id);break;
    case 'chuck':case 'len':case 'vera':officer(g,id);break;
    case 'atlas':brace(g);break;
    case 'tank':belt(g,'lift');break;
    case 'della':belt(g,'lift');necklace(g,id);break;
    case 'pip':belt(g,'lift');zipJacket(g,id);break;
    case 'riggs':case 'dash':case 'ren':zipJacket(g,id);break;
    case 'zola':workSuit(g);break;
    case 'kat':zipJacket(g,id);waistBow(g,id);bangles(g,-1,1);break;
    case 'seoyun':popChains(g);break;
    case 'luz':case 'vivi':necklace(g,id);bangles(g,1,2);break;
    case 'paz':necklace(g,id);waistBow(g,id);bangles(g,1,1);break;
    case 'rhea':waistBow(g,id);bangles(g,-1,2,true);break;
    case 'remy':case 'lux':case 'tess':case 'hana':outerwear(g,id);break;
    default:return;
  }
  if(id==='cruz'||id==='kenji')watch(g,id==='kenji');
  g.attach(paint);
}
