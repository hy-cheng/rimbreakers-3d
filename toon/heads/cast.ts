import { profiles } from '../../../playerProfiles';
import type { Palette } from './mesh';

export type Portrait = Palette & {
  iris: string; sparkle: string; brow: string;
  smile: 'smirk'|'grin'|'quiet'|'level';
  face: 'rounded'|'narrow'|'angular'|'lean'|'square';
};
const key = (base:string, low:string, shine:string, iris:string, sparkle:string,
  smile:Portrait['smile'], face:Portrait['face'], brow=low):Portrait =>
  ({base,low,shine,iris,sparkle,brow,smile,face});

// Identity colours from UIHeroes and the matching close-up card portraits.
// Hair and irises remain the same when Live swaps the club uniform.
export const cast = {
  dani: key('#6E3424','#321925','#EF6D2B','#A34017','#FF9B42','grin','rounded','#412027'),
  val: key('#DD1932','#680F2D','#FF674C','#AB3A17','#FF8C4E','grin','narrow'),
  camille: key('#CBC9F2','#6D689D','#F7F6FF','#6C3188','#D671EE','quiet','narrow','#604875'),
  soraia: key('#245CDE','#101E65','#80C0FF','#AA401B','#F28D3F','smirk','rounded'),
  amara: key('#412633','#1C1724','#A34E49','#692429','#E26549','level','angular'),
  mina: key('#FFE3C9','#B47164','#FFF9ED','#066176','#48F6D5','grin','narrow','#744134'),
  jiyeon: key('#271A44','#170F31','#9C307C','#93133F','#FF295A','quiet','narrow'),
  freya: key('#FFD09F','#AA5B4B','#FFF2DA','#214C92','#61BBFF','grin','angular','#83412E'),
  ruby: key('#512633','#22182B','#A94C52','#882021','#F5603C','smirk','angular'),
  ish: key('#47225A','#1D1233','#A747A7','#1E6E8C','#22E1F4','smirk','narrow'),
  luana: key('#5B253D','#25162D','#B85A6C','#186C4D','#79EBAC','grin','rounded'),
  tala: key('#452574','#1E1745','#AC67CA','#6137A0','#BC75FE','smirk','rounded'),
  defne: key('#3D194F','#1B1131','#A4399A','#71399E','#D677F2','quiet','narrow'),
  nadege: key('#432336','#1D1625','#A0595B','#30598D','#70C6F3','level','angular'),
  saran: key('#863446','#311932','#D47175','#7751AC','#C692EC','smirk','angular'),
  jade: key('#06604F','#10272B','#16A678','#0E7856','#46F39C','grin','rounded'),
  kira: key('#F2E2E0','#87676F','#FFFAF4','#0F5B93','#38BCFF','quiet','angular','#713D39'),
  roxy: key('#E6541B','#7E2323','#FF9953','#953414','#FF911D','grin','narrow'),
  kai: key('#27202C','#120F1B','#704E4A','#3B2924','#C57137','grin','lean'),
  malik: key('#382228','#19121C','#895348','#562F1E','#BF6729','grin','square'),
  dante: key('#70402F','#311B23','#C57846','#2B555D','#5FCEC4','quiet','lean'),
  rio: key('#EB9C5B','#602F26','#FFE2B4','#552D1E','#D16A2A','grin','lean','#381C22'),
  bo: key('#24212C','#16131C','#584A54','#47271D','#C65B38','smirk','square'),
  kenzo: key('#241F2D','#100F19','#755650','#5E2D18','#D3914D','grin','lean'),
  ari: key('#2C212D','#16121F','#624145','#582C1C','#DC7437','grin','square'),
  teo: key('#2B2029','#15121C','#63443B','#4C2C1B','#BC7231','smirk','square'),
  zane: key('#D64715','#76221D','#FF9A45','#733821','#FF903C','grin','lean','#632728'),
} satisfies Record<string,Portrait>;
export type Hero = keyof typeof cast;
const simNames = new Map(Object.entries(profiles).map(([id,[,,simId]])=>[simId ?? id,id as Hero]));
export function identity(id:string):Hero {
  return simNames.get(id) ?? (Object.hasOwn(cast,id) ? id as Hero : 'dani');
}

