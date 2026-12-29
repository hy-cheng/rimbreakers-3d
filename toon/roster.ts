import { proKits } from './pro/kits';
import { Color } from 'three';
import clubs from '../../leagueTeams.json';
import { profiles } from '../../playerProfiles';
import { teamUniform, contrastInk, type Uniform } from '../2d/teamUniform';
import { gold } from '../2d/ink';
import { identity, type Hero } from './heads/cast';

export const sides = [-1, 1] as const; // anatomical right, left when facing +Z
export type Side = typeof sides[number];
export type Wear = 'left' | 'right' | 'both';
type Gear = {
  sleeve?: Wear; tight?: Wear; pad?: Wear; glove?: Wear; shortSleeve?: boolean;
  socks?: 'short' | 'tall' | 'crew'; gear?: string; accent:string; skin:string;
  width:number; power?:boolean; mens?:boolean; jacket?:boolean; threeQuarter?:boolean;
};
export function wears(option:Wear|undefined, side:Side) {
  return option === 'both' || option === (side === 1 ? 'left' : 'right');
}

// One bind pose. Width, cross sections and equipment change independently
// from the action clock and from the simulated height/reach statistics.
const looks:Record<Hero,Gear> = {
  dani: {skin:'#FFD0B2',width:1.015,accent:'#FF771A',gear:'#173E41',tight:'right',socks:'short'},
  val: {skin:'#FFD4BD',width:.962,accent:'#EC2539',gear:'#5B132A',pad:'left',jacket:true},
  amara: {skin:'#C16B42',width:1.055,accent:'#078563',gear:'#103730',tight:'both'},
  mina: {skin:'#FFDDC3',width:.94,accent:'#369578',gear:'#163D38',sleeve:'left',pad:'left',socks:'short'},
  camille: {skin:'#FFDBC8',width:.9,accent:'#8666BD',gear:'#362859'},
  soraia: {skin:'#FFD1B4',width:.92,accent:'#3461DC',gear:'#192F73',sleeve:'right',shortSleeve:true},
  jiyeon: {skin:'#FFD2BF',width:.92,accent:'#E22E63',gear:'#242338',pad:'right'},
  freya: {skin:'#FFD8C6',width:1.12,accent:'#77B6DD',gear:'#243054',tight:'both'},
  ruby: {skin:'#FFC1A1',width:1.16,accent:'#CA2D41',gear:'#B42738',socks:'tall',sleeve:'right',power:true},
  ish: {skin:'#F3AE88',width:.91,accent:'#BF62D1',gear:'#303045',sleeve:'both',glove:'both'},
  luana: {skin:'#B96547',width:.98,accent:'#1EA37B',gear:'#103B45',socks:'short'},
  tala: {skin:'#FFDBC6',width:.89,accent:'#B38ADD',gear:'#493473',socks:'tall'},
  defne: {skin:'#FFDACC',width:1.02,accent:'#7844AA',gear:'#472966',sleeve:'both',tight:'both'},
  nadege: {skin:'#C77B54',width:1.1,accent:'#CA7842',gear:'#282431',sleeve:'left',power:true},
  saran: {skin:'#FFC8B0',width:1.14,accent:gold,gear:'#25232D',sleeve:'both',pad:'both',glove:'both',power:true},
  jade: {skin:'#FFD4BC',width:.91,accent:'#159567',gear:'#163D2B',socks:'short'},
  kira: {skin:'#C57755',width:.96,accent:'#3C61DC',gear:'#2248AF',sleeve:'left'},
  roxy: {skin:'#FFCAAD',width:1,accent:gold,gear:'#272530',pad:'right'},
  // shortSleeve closes both armholes. The actual hem height belongs to the
  // garment, and jacket remains specific to Val's single covered shoulder.
  kai: {skin:'#FFBE94',width:.96,accent:'#E74437',gear:'#F7F5FF',sleeve:'left',mens:true},
  malik: {skin:'#AE5937',width:1.16,accent:'#BB2631',gear:'#29262C',tight:'both',power:true,mens:true},
  dante: {skin:'#FFC399',width:1,accent:'#44AB94',gear:'#212435',pad:'right',sleeve:'both',shortSleeve:true,mens:true},
  rio: {skin:'#D98A5C',width:1,accent:'#F77721',gear:'#243D93',sleeve:'both',shortSleeve:true,mens:true},
  bo: {skin:'#F3B58B',width:1.16,accent:'#CB9CCA',gear:'#29262E',sleeve:'both',shortSleeve:true,tight:'both',power:true,mens:true},
  kenzo: {skin:'#AA573A',width:.92,accent:'#B9DE46',gear:'#28262C',sleeve:'both',shortSleeve:true,tight:'both',mens:true},
  ari: {skin:'#D27B4C',width:1.06,accent:'#A67DC9',gear:'#29262C',sleeve:'both',shortSleeve:true,tight:'right',mens:true},
  teo: {skin:'#C26B3D',width:1.16,accent:'#32775A',gear:'#252432',pad:'both',sleeve:'both',shortSleeve:true,power:true,mens:true},
  zane: {skin:'#FFC49E',width:1.04,accent:'#FF7212',gear:'#FF820D',sleeve:'right',tight:'both',threeQuarter:true,mens:true},
};
const numbers = new Map(clubs.flatMap(c=>c.players.map(p=>[p.id, p.number] as const)));
export const chalk = '#FFF6E8', charcoal = '#202133';
export const tint = (a:string,b:string,k:number) => '#' + new Color(a).lerp(new Color(b),k).getHexString();

export type ProId = keyof typeof proKits;
export function isPro(id:string):id is ProId { return Object.hasOwn(proKits,id); }
type AthleteId = Hero | ProId;

function body(id:AthleteId) {
  const pro=isPro(id) ? proKits[id] : undefined;
  const gear:Gear = isPro(id) ? proKits[id] : looks[id];
  const {width, mens, power}=gear;
  const inches=pro?.inches ?? profiles[id][0];
  // Keep the existing Live size breaks for its original cast.
  const size=pro ? (inches<=72?'small':inches>=80?'large':'medium')
    : (inches<72?'small':inches>=78?'large':'medium');
  // Keep a continuous difference within each of the three size ranges.
  const height=inches*.0254;
  const build=(size==='small' ? .965 : size==='large' ? 1.04 : 1) * width;
  const shoulder=(mens ? 10.45 : 8.25) * build;
  const hip=(mens ? 5.0 : 4.84) * (1+(build-1)*.53);
  const muscle=(mens ? 1.17 : 1) * (power ? 1.115 : 1) * (1+(build-1)*.65);
  return {...gear,id,size,height,unit:height/100,build,shoulder,hip,muscle,number:pro?.number ?? String(numbers.get(id)!),...(pro && {outfit:pro.outfit})};
}
export type Body = ReturnType<typeof body> & {outfit?:import('./wardrobe').Gear};
const bodies = new Map([...Object.keys(looks),...Object.keys(proKits)].map(k => [k,body(k as AthleteId)]));
export function athlete(id:string) { return bodies.get(isPro(id) ? id : identity(id))!; }

export function uniform(team:number):Uniform {
  return teamUniform(team) ?? (team ? {primary:'#12213C',secondary:'#57B7FF'} :
    {primary:'#FF914D',secondary:'#12213C'});
}
// Studio originals follow the jersey and trim swatches in ExpansionRig,
// with the approved Rim yellow for gold. Live supplies its own club dye.
const expansion={
  jiyeon:['#D72B4B','#17274E'],freya:['#EEEEF7','#5CCAFD'],
  ruby:['#292338','#BF2839'],ish:['#9550C2','#252136'],
  luana:['#078B7B',gold],tala:['#222E53','#D32969'],
  defne:['#7540AE','#F7ECFF'],nadege:['#242431',gold],
  saran:['#146442',gold],jade:['#F5F6F3','#83CE64'],
  kira:['#2059D1','#FF863B'],roxy:[gold,'#242433'],
} as const;
export type Expansion = keyof typeof expansion;
export function isExpansion(id:AthleteId):id is Expansion { return Object.hasOwn(expansion,id); }
// Art/ExpansionRig/MenBodies/palette.cjs, jersey field and insert. Keep
// this independent of the twelve expansion fits and their portrait assets.
const men={
  kai:['#F3F0FA','#25488E'],malik:['#B82630','#24212A'],dante:['#15524D','#82CBBB'],
  rio:['#243D93','#F77721'],bo:['#603451','#29262E'],kenzo:['#28262C','#9BC2AF'],
  ari:['#A67DC9','#452965'],teo:['#193E34','#F8E5CC'],zane:['#252328','#FF820D'],
} as const;
export type MensHero = keyof typeof men;
export function isMens(id:AthleteId):id is MensHero { return Object.hasOwn(men,id); }
const originals={
  dani:['#F97712','#173D3D'],val:['#ED1726','#470E24'],
  mina:['#FFFDF8','#11544B'],amara:['#095843','#88C94B'],
  camille:['#262941','#885EB4'],soraia:['#304390','#BC2D45'],
  ...expansion,
  ...men,
} as const satisfies Record<Hero,readonly [string,string]>;
export function signatureKit(id:AthleteId) {
  if(isPro(id)){
    const {primary,secondary}=proKits[id];
    return {primary,secondary,signature:true};
  }
  const [primary,secondary]=originals[id];
  return {primary,secondary,signature:true};
}
export function starter(id:AthleteId) {
  return id==='mina'||id==='amara'||id==='camille'||id==='soraia';
}
export function colors(kit:Uniform & {signature?:boolean}) {
  const {primary,secondary}=kit;
  const dark = contrastInk(primary)==='#ffffff';
  return {primary,secondary,signature:!!kit.signature, dark, print:dark?chalk:'#101933', piping:dark?secondary:chalk,
    fold:tint(primary,'#110F29',.29),deep:tint(primary,'#110F29',.72),shadow:tint(primary,'#110F29',.46),shine:tint(primary,chalk,.17),seam:tint(secondary,'#090D16',.42)};
}
export type Colors = ReturnType<typeof colors>;
