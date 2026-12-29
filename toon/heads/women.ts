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
const fits:Record<Woman,Pick<WomanFit,'size'|'socket'|'brows'>>={
  dani:{size:1.045,socket:[2.37,-2.16,.2,-.39,1.04,.97],brows:[.33,.195,.093]},
  amara:{size:1.055,socket:[2.41,-1.9,.26,.52,1.15,.94],brows:[.2,.24,-.065]},
  mina:{size:.98,socket:[2.15,-2.13,.21,-.22,1.02],brows:[.31,.16,-.04]},
  camille:{size:.99,socket:[2.21,-1.84,.025,.43,.91,.96],brows:[.18,.131,.09]},
  soraia:{size:1.022,socket:[2.2,-1.96,.31,.16,1.09],brows:[.29,.176,-.065]},
  jiyeon:{size:.995,socket:[2.19,-1.92,.42,.49,1.16,.91],brows:[.14,.205,.035]},
  freya:{size:1.033,socket:[2.36,-2.01,.34,.18,1.08,.95],brows:[.21,.19,-.057]},
  ruby:{size:1.048,socket:[2.13,-2.06,.29,-.05,1.17,.98],brows:[.25,.23,.07]},
  ish:{size:.988,socket:[2.26,-1.86,.385,.37,1.18,.97],brows:[.3,.17,-.12]},
  luana:{size:1.025,socket:[2.39,-1.99,.335,.32,1.12,.94],brows:[.24,.214,.09]},
  tala:{size:.984,socket:[2.23,-2.23,.04,-.62,.9,1.055],brows:[.345,.145,.04]},
  defne:{size:1.008,socket:[2.32,-2.12,.19,-.27,1.08,1.03],brows:[.315,.172,-.12]},
  nadege:{size:1.044,socket:[2.31,-1.8,.22,.46,1.12,.91],brows:[.16,.238,.041]},
  saran:{size:1.031,socket:[2.12,-1.89,.35,.08,.96,.89],brows:[.18,.27,-.035]},
  jade:{size:1.012,socket:[2.38,-2.18,.17,-.49,.96,1.035],brows:[.31,.18,.067]},
  kira:{size:1.016,socket:[2.44,-1.83,.28,.47,1.26,.93],brows:[.25,.219,.085]},
  roxy:{size:1.019,socket:[2.2,-2.14,.37,.13,1.15,.91],brows:[.22,.199,-.088]},
};

export function isWoman(id:Hero):id is Woman {
  return Object.hasOwn(fits,id);
}

function fit(id:Woman):WomanFit {
  const {iris,sparkle,brow,base,smile}=cast[id];
  return {
    ...fits[id], iris, light:id==='roxy'?tint(sparkle,gold,.46):sparkle,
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
    portraitMarks(id,head,skin,form,fits[id].size);
    extendedHair[id](hair,fasten);
  }
}
