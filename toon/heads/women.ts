import type { Material } from 'three';
import { sculptWoman, type WomanFit } from '../atelier/women';
import { amaraHair } from './amara';
import { cast, type Hero } from './cast';
import { daniHair } from './dani';
import { hair as defne } from './extended/defne';
import { hair as freya } from './extended/freya';
import { hair as ish } from './extended/ish';
import { hair as jade } from './extended/jade';
import { hair as jiyeon } from './extended/jiyeon';
import { hair as kira } from './extended/kira';
import { hair as luana } from './extended/luana';
import { hair as nadege } from './extended/nadege';
import { portraitMarks, type Extended } from './extended/portraits';
import { hair as roxy } from './extended/roxy';
import { hair as ruby } from './extended/ruby';
import { hair as saran } from './extended/saran';
import { hair as tala } from './extended/tala';
import { leagueHair } from './league';
import type { Fasten } from './mane';
import type { Man } from './men/portraits';
import { tint } from './mesh';
import { gold, type Sculpt } from './sculpt';

type Woman = Exclude<Hero,Man|'val'>;
const extendedHair={freya,jiyeon,kira,luana,nadege,saran,roxy,ruby,jade,tala,defne,ish} satisfies Record<Extended,typeof freya>;

// One uniform fit inside each existing hairstyle. The rig already scales
// the entire figure by height, including the hair, ties and their pivots.
const size:Record<Woman,number>={
  dani:1.045, amara:1.055, mina:.98, camille:.99, soraia:1.022,
  jiyeon:.995, freya:1.033, ruby:1.048, ish:.988, luana:1.025, tala:.984,
  defne:1.008, nadege:1.044, saran:1.031, jade:1.012, kira:1.016, roxy:1.019,
};

export function isWoman(id:Hero):id is Woman {
  return Object.hasOwn(size,id);
}

function fit(id:Woman):WomanFit {
  const {iris,sparkle,brow,base,smile}=cast[id];
  return {
    size:size[id], iris, light:id==='roxy'?tint(sparkle,gold,.46):sparkle,
    brow:id==='kira'?'#FFFDF9':id==='freya'?tint(brow,base,.48):brow,
    lash:'#311A29',
    right:id==='ish'?{iris:'#AA185B',light:'#FF48AC'}:undefined,
    star:id==='tala',
    mood:smile==='smirk'?'smirk':undefined,
  };
}

export function liveWoman(id:Woman,head:Sculpt,hair:Sculpt,fasten:Fasten,skin:string,material:Material) {
  const form=sculptWoman(head,skin,fit(id),material);
  hair.lobe=head.lobe;
  if(id==='dani')daniHair(hair,fasten,form);
  else if(id==='amara')amaraHair(hair,fasten);
  else if(id==='mina'||id==='camille'||id==='soraia')leagueHair(id,hair,fasten);
  else {
    portraitMarks(id,head,skin,form,size[id]);
    extendedHair[id](hair,fasten);
  }
}
