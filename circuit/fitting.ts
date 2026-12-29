import { bodySize } from '../play/height';
import { identity, type Hero } from '../toon/heads/cast';
import { athlete, type Body } from '../toon/roster';
import type { Uniform } from '../2d/teamUniform';
import type { OpponentId } from './lineup';

// The pattern selects a compatible cut and armature. Heights follow the
// Circuit player records, independently of the slot used for a substitution.
export interface Pattern {
  cut: Hero;
  inches: number;
  width: number;
  number: string;
  skin: string;
  shirt: string;
  shorts: string;
  edge: string;
  accent: string;
  tight?: boolean;
  sleeves?: boolean;
  power?: boolean;
}
const cream='#FFF1D6', brick='#A23527', blue='#233E98', orange='#FF7408', cyan='#14F3FF';
const twin={cut:'kira',inches:74,width:.961,skin:'#FFD0AD',shirt:blue,shorts:blue,edge:'#F5FAFF'} as const;

export const patterns: Record<OpponentId,Pattern> = {
  kahuna:{cut:'malik',inches:85,width:1.341,number:'73',skin:'#CB7246',shirt:'#0E4453',shorts:'#0C4151',edge:'#FFFAE9',accent:'#CD2828',power:true},
  mimic:{cut:'zane',inches:72,width:.889,number:'66',skin:'#FFE2D2',shirt:'#24202F',shorts:'#24212D',edge:'#E3E7FF',accent:'#A78DEF',tight:true},
  streamer:{cut:'jade',inches:70,width:1.018,number:'87',skin:'#C0714F',shirt:'#262336',shorts:'#2B263B',edge:'#FE2585',accent:'#21DFFF'},
  blackout:{cut:'freya',inches:75,width:1.099,number:'90',skin:'#8B4A35',shirt:'#1F202E',shorts:'#212231',edge:cyan,accent:'#15D4DE',tight:true,power:true},
  'unc-brace':{cut:'kai',inches:70,width:1.188,number:'65',skin:'#FFC398',shirt:brick,shorts:brick,edge:cream,accent:brick,power:true},
  'unc-afro':{cut:'kai',inches:83,width:.882,number:'63',skin:'#9F5638',shirt:cream,shorts:cream,edge:brick,accent:brick},
  'unc-towel':{cut:'malik',inches:79,width:1.162,number:'61',skin:'#FBB382',shirt:brick,shorts:cream,edge:cream,accent:brick,power:true},
  landlord:{cut:'bo',inches:85,width:1.345,number:'99',skin:'#A95936',shirt:'#233D2F',shorts:'#23392D',edge:'#142519',accent:orange,tight:true,sleeves:true,power:true},
  ren:{...twin,number:'18',accent:orange},
  rin:{...twin,number:'81',accent:'#05CAE8'},
  specs:{cut:'dante',inches:65,width:.846,number:'22',skin:'#FFCEA7',shirt:'#293C86',shorts:'#253578',edge:'#FC624D',accent:cream,sleeves:true},
};

export function circuitPattern(id:OpponentId,club?:Uniform):Pattern {
  const original=patterns[id];
  if(!club)return original;
  return {...original,shirt:club.primary,shorts:club.primary,edge:club.secondary,accent:club.secondary};
}

// Like athlete() and recruitBody(), return the listed height in metres.
export function opponentBody(visual:OpponentId, player:string, inches=patterns[visual].inches):Body {
  const {cut,width,number,skin,power,accent,tight,sleeves}=patterns[visual];
  const shape=athlete(cut), mens=shape.mens;
  const size=bodySize(inches);
  const height=inches*.0254;
  const build=width*(size==='small'?.965:size==='large'?1.04:1);
  const shoulder=(mens?10.45:8.25)*build;
  const hip=(mens?5:4.84)*(1+(build-1)*.53);
  const muscle=(mens?1.17:1)*(power?1.115:1)*(1+(build-1)*.65);
  // No inherited sleeves, club markings or asymmetric pads.
  return {id:identity(player),height,unit:height/100,number,skin,size,width,build,
    shoulder,hip,muscle,mens,power,accent,gear:accent,shortSleeve:sleeves,
    tight:tight?'both':undefined,sleeve:sleeves?'both':undefined};
}
