import {gold} from '../../../2d/ink';
import {colors,type Body,type Wear,type Colors} from '../../../toon/roster';
import type {Uniform as Club} from '../../../2d/teamUniform';
import type {Gear} from '../../../toon/wardrobe';

type Layers=Omit<Gear,'shoe'|'sock'|'midsole'|'outsole'>;
type Coverage=Partial<Pick<Body,'sleeve'|'tight'|'pad'|'shortSleeve'|'jacket'|'glove'|'threeQuarter'>>;
export type Uniform={shirt:string;edge:string;accent:string;gear:Layers;wear:Coverage;cut:Pattern};
export const white='#FFF9FA',cream='#FFF0D6',black='#29232E',ink='#191826',plum='#39213E';
export const forest='#183F32',scarlet='#CC2139',ice='#E8F1FF',mint='#ADEEDD';
export const violet='#A27AD2',raspberry='#D92355',aqua='#3FEBEE',copper='#FF7822';

// Distances are in the rig's 100-unit rest pose. The knee and the border
// of the garment are independent. A long hem can still cover a moving pad.
export type Pattern={
  shirt:string;edge:string;accent:string;
  team?:Colors;
  shorts?:string;trim?:string;hem?:number;
  cuff?:[string,string,Wear?];
  sleeve?:[Wear,string,number?,number?];
  shirtSleeve?:[string,number];
  gloves?:string;
  pants?:string;
  tights?:[Wear,string];
  pad?:[Wear,string];
  crop?:number;
};
const flannel={shirt:'#2D2429',edge:'#D23936',accent:cream,shorts:'#41373B',trim:'#FFDFC3'};
const splash={shirt:'#272A52',edge:white,accent:violet,trim:white,cuff:['#664B9C',white]} satisfies Pattern;
const ninja={shirt:plum,edge:aqua,accent:'#C735CB',pants:plum,shirtSleeve:[plum,50.8]} satisfies Pattern;
const suit={shirt:'#262126',edge:'#19181F',accent:'#AF2929',pants:'#29242A',shirtSleeve:['#262126',50.96]} satisfies Pattern;
const cop={shirt:'#B6C5F8',edge:'#3C529A',accent:gold,shorts:'#272D55',trim:gold,shirtSleeve:['#B6C5F8',67.3]} satisfies Pattern;
const gi={shirt:'#FFFAFF',edge:'#ECE6F1',pants:'#FCF6FF',shirtSleeve:['#FFFAFF',57.9]} satisfies Omit<Pattern,'accent'>;
const rescue={shirt:'#BB2735',edge:'#811928',accent:gold,pants:'#393237'};
const office={shirt:'#FFF6F9',edge:'#EEE1E5',accent:'#793042',pants:'#312C42'};
const pit={shirt:'#272735',edge:'#185265',accent:gold,pants:'#1D5060'};
const lad={shirt:'#26212B',edge:'#F83880',accent:white,trim:white};
const green='#194339',navy='#1E254B';
const additions:Record<string,Pattern>={
  kitt:{shirt:'#362E38',edge:'#161422',accent:'#C3E538',pants:'#362E38',shirtSleeve:['#362E38',51.8]},
  imani:{crop:68.26,shirt:'#FCF6ED',edge:'#394890',accent:'#CAA969',trim:'#243564',shirtSleeve:['#314691',51.3],tights:['both','#30418B'],hem:46.6},
  ro:{shirt:'#293A32',edge:'#384335',accent:cream,shorts:gold,crop:65.5,hem:39.3},
  nae:{shirt:'#951F32',edge:'#47182D',accent:'#DFDDCF',pants:'#97A0AA',crop:65.9,cuff:[white,cream,'right']},
  zia:{shirt:'#91AFE0',edge:white,accent:'#25316A',shorts:'#212031',hem:42.4},
  indy:{shirt:'#884C8B',edge:'#6F3479',accent:'#EC892D',shorts:'#292430',shirtSleeve:['#884C8B',65.8],hem:44.6,crop:64.9},
  leni:{shirt:'#4E454F',edge:'#3D3342',accent:gold,shorts:'#554647',crop:67.2,shirtSleeve:['#4E454F',57.1],hem:34.3},
  mako:{shirt:'#211C24',edge:'#211C24',accent:'#BF202C',shorts:'#C82736',hem:39.4,sleeve:['right',white,67.6,55.1],crop:66.7},
  bly:{shirt:'#FDECF4',edge:'#FBECFF',accent:'#734182',pants:'#62304B',shirtSleeve:['#FDECF4',65.1],crop:65.86},
  jace:{shirt:'#242029',edge:cream,accent:'#B42D56',shorts:'#E84F76',trim:'#312735',tights:['left','#241D27'],hem:45},
  andre:{shirt:'#FFF4E1',edge:'#BD8D54',accent:cream,trim:'#BF9761',pad:['both',cream],sleeve:['right',cream,68.8,54.5],hem:37.6},
  rui:{shirt:'#192954',edge:aqua,accent:white,trim:aqua,shirtSleeve:[white,68.5],hem:40.6,cuff:[white,white]},
  drew:{shirt:'#203B33',edge:'#152B22',accent:cream,shorts:'#2C2428',trim:cream,tights:['both',white],hem:39.7},
  taz:{shirt:'#7E252A',edge:cream,accent:'#FC7022',trim:cream,pad:['right',ink],sleeve:['right',ink,68.6,51.9],hem:42},
  buzzer:{shirt:'#20382B',edge:cream,accent:'#F58223',trim:cream,shirtSleeve:[cream,67.6],hem:39.8},
  super:{shirt:'#71775F',edge:'#424C37',accent:cream,shorts:'#1C3528',trim:cream,shirtSleeve:[cream,67],pad:['right','#2C2730'],hem:39.3},
  skip:{shirt:'#96C2B6',edge:'#144852',accent:cream,shorts:'#154F5B',trim:cream,hem:39.2},
  reef:{shirt:'#135065',edge:'#155260',accent:cream,shorts:'#A4C6B6',trim:cream,shirtSleeve:['#135065',67.9],pad:['left','#1D2939'],hem:39},
  flip:{shirt:'#292535',edge:white,accent:'#B7ADCB',trim:'#C6B6E2',hem:39,sleeve:['right','#292535',68.8,51.86]},
  facet:{shirt:'#322C40',edge:cream,accent:'#D0C7D8',trim:'#B2A4CE',hem:38,sleeve:['right','#241E32',68.3,52]},
  cue:{shirt:'#222030',edge:'#197481',accent:'#BA305E',hem:47.7,cuff:[ink,'#262535']},
  fader:{shirt:'#282437',edge:'#17798B',accent:'#BE305D',hem:37.4,pad:['left',ink]},
  trip:{shirt:'#232635',edge:'#111422',accent:'#38F5FF',trim:'#38F5FF',cuff:['#151824','#38F5FF'],hem:40.1},
  relay:{shirt:'#232635',edge:'#111422',accent:'#38F5FF',trim:'#38F5FF',cuff:['#151824','#38F5FF'],tights:['both','#202334'],hem:38.2},
};
export const numberless=(id:string)=>Object.hasOwn(additions,id);
const cuts:Record<string,Pattern>={
  ...additions,
  mack:{...flannel,hem:37.8},
  bram:{...flannel,hem:42,pad:['both','#25222A']},
  koa:{...flannel,hem:39.1,sleeve:['right','#FBF4FF',68.25,51.3]},
  lani:{...splash,hem:46.2},
  maris:{...splash,hem:45.6,pad:['both','#F1EAFF']},
  remy:{shirt:'#FAF6FF',edge:'#283D9B',accent:copper,shorts:'#292D70',trim:white,hem:35.2,cuff:[white,copper]},
  nico:{...ninja},yori:{...ninja},sami:{...ninja},
  brick:{...suit},slim:{...suit},
  kat:{shirt:'#BB3630',edge:'#93212C',accent:cream,shorts:'#FFF2DA',trim:'#B4302C',crop:66.73},
  sol:{shirt:'#CE192A',edge:cream,accent:gold,trim:cream,crop:66,hem:48.1,tights:['right',white],cuff:['#18C7CA',cream,'right']},
  lark:{shirt:'#9F0E2B',edge:cream,accent:'#600D20',trim:cream,hem:45.2,sleeve:['right','#84102E',69],cuff:['#83122A',cream]},
  len:{...cop,hem:41.7},chuck:{...cop,hem:40.3},vera:{...cop,hem:45.9},
  lux:{shirt:'#2A2431',edge:gold,accent:white,shorts:'#2E2733',trim:ink,hem:47.6,crop:67.58,cuff:[black,gold]},
  paz:{shirt:'#2C242F',edge:'#24202D',accent:white,pants:gold,crop:68.27,cuff:[black,white,'right']},
  della:{shirt:'#80BC9B',edge:forest,accent:cream,pants:'#1D4934',crop:67.38,cuff:[forest,gold]},
  tank:{shirt:'#A6D6AB',edge:gold,accent:cream,shorts:'#1A4832',trim:gold,hem:48.6,cuff:[forest,gold]},
  pip:{shirt:forest,edge:cream,accent:gold,pants:forest,shirtSleeve:[forest,57.74],cuff:[forest,gold]},
  jun:{...gi,accent:'#B92220',gloves:'#F6F0F4',cuff:[white,'#F7F0F6']},
  mei:{...gi,accent:'#235839'},odette:{...gi,accent:'#252029'},
  hana:{shirt:raspberry,edge:navy,accent:gold,crop:67.2,shorts:navy,trim:raspberry,hem:48.6,shirtSleeve:[white,51.26]},
  seoyun:{shirt:raspberry,edge:navy,accent:white,shorts:navy,trim:white,crop:67.67,hem:48.5},
  liv:{shirt:'#BE88D9',edge:mint,accent:'#303266',trim:mint,hem:46.1,cuff:['#34366A',white]},
  caspian:{...lad,hem:39.3,sleeve:['left','#29202D',68.75,51.26],cuff:[black,gold,'right']},
  shin:{...lad,hem:38.2,tights:['right','#2C2435'],cuff:[white,'#DDD5E3']},
  luz:{shirt:'#086344',edge:gold,accent:cream,shorts:'#FFF8F4',trim:'#088260',crop:68.55,pad:['left','#086344']},
  vivi:{shirt:'#AD2336',edge:'#D54950',accent:white,shorts:'#302738',trim:'#33263C',crop:66.5,hem:45.6,cuff:[white,scarlet,'right']},
  bree:{shirt:green,edge:cream,accent:gold,shorts:green,trim:cream,hem:48.5,cuff:[forest,cream,'left']},
  tess:{shirt:green,edge:forest,accent:cream,shorts:'#2D2327',trim:'#2D2327',crop:66.84,hem:46.2,cuff:[forest,cream]},
  chief:{...rescue,shirtSleeve:['#BB2735',67.4]},
  cruz:{...rescue,shirtSleeve:['#BB2735',66.94]},
  ember:{...rescue,gloves:'#2B2530',cuff:['#2B2530',gold]},
  goro:{...office,shirtSleeve:[office.shirt,67.7]},
  kenji:{...office,shirtSleeve:[office.shirt,60.33]},
  toshi:{...office,shirtSleeve:[office.shirt,61.27]},
  riggs:{...pit,shirtSleeve:[pit.shirt,62.34],cuff:[black,gold]},
  dash:{...pit,shirtSleeve:[pit.shirt,61.74],gloves:'#292630',cuff:[black,'#443946']},
  zola:{...pit,shirtSleeve:[pit.shirt,70.43],gloves:'#292630',cuff:[black,'#443946']},
  atlas:{shirt:'#FFFAEF',edge:green,accent:gold,trim:gold,hem:39.9,cuff:[black,black]},
  zuri:{shirt:'#FFF9F2',edge:green,accent:gold,shorts:gold,trim:white,hem:47.5,sleeve:['right',green,68.74],cuff:[white,gold]},
  paloma:{shirt:'#FFF2D9',edge:'#1A4438',accent:'#CE3634',trim:'#FFFAE9',hem:46.93,shirtSleeve:[white,50.76]},
  reina:{shirt:'#E62739',edge:'#2C2329',accent:white,shorts:'#332A30',trim:white,hem:46.17,sleeve:['right','#30272F',69.16],cuff:['#D52A30',white]},
  idris:{shirt:'#08BDCB',edge:'#252F57',accent:white,trim:white,hem:42.5,pad:['left',white],sleeve:['right','#20284E',69.05]},
  rhea:{shirt:'#B166A9',edge:'#8C468A',accent:'#DF83D9',shorts:'#302435',trim:'#251E2D',hem:37.26,crop:68.56},
  ren:{shirt:'#273E96',edge:ice,accent:copper,trim:'#273E96',hem:44.65,sleeve:['right',copper,69.35,50.2]},
};

export function pattern(id:string,club?:Club):Pattern {
  const p=cuts[id];
  if(!p)throw Error('No Circuit garment cut for '+id);
  if(!club)return p;
  // A player can sign for either side. Derive one local cut per model,
  // leaving the studio originals and every other player's materials intact.
  // The outer shirt and its matching panels share Val's team dye. Keep
  // separate baselayers, protective equipment and contrast trousers.
  const team=colors(club),shirt=team.primary;
  const cut:Pattern={...p,team,shirt,edge:team.secondary};
  if(p.trim)cut.trim=p.trim===p.shirt?shirt:team.secondary;
  if(!p.pants)cut.shorts=shirt;
  if(!p.pants||is.ninja(id))cut.accent=team.secondary;
  if(p.shirtSleeve&&p.shirtSleeve[0]===p.shirt)cut.shirtSleeve=[shirt,p.shirtSleeve[1]];
  if(p.pants===p.shirt||is.suit(id)||is.gi(id))cut.pants=shirt;
  return cut;
}

export const is={
  plaid:(id:string)=>id==='mack'||id==='koa'||id==='bram',
  suit:(id:string)=>id==='brick'||id==='slim',
  gi:(id:string)=>id==='mei'||id==='jun'||id==='odette',
  ninja:(id:string)=>id==='sami'||id==='nico'||id==='yori',
  cop:(id:string)=>id==='len'||id==='chuck'||id==='vera',
  rescue:(id:string)=>id==='chief'||id==='ember'||id==='cruz',
  office:(id:string)=>id==='goro'||id==='kenji'||id==='toshi',
  pit:(id:string)=>id==='riggs'||id==='dash'||id==='zola',
  pleats:(id:string)=>id==='indy'||id==='lux'||id==='bree'||id==='hana'||id==='tess',
};

// A shirt marking is independent of roster number, player key and side.
// The movers have their own tank and pocket stamps in work.ts.
export function jerseyNumber(id:string,digits:string,back:boolean) {
  if(numberless(id)||is.ninja(id)||is.gi(id)||is.rescue(id)||id==='idris'||id==='rhea'||id==='ren')return '';
  if(id==='della'||id==='tank'||id==='pip'||id==='bree'||id==='tess')return '';
  if(back&&(id==='lux'||id==='remy'||is.plaid(id)))return '';
  return digits;
}

export function uniform(id:string,club?:Club):Uniform{
  const p=pattern(id,club),{shirt,edge,accent}=p;
  const gear:Layers={shorts:p.pants??p.shorts??shirt,neck:edge,piping:edge,hem:p.trim??p.pants??edge,trunksHem:p.pants?48.43:p.hem};
  const wear:Coverage={};
  if(p.cuff){
    const [base,stripe,side]=p.cuff;
    gear.cuff=[base,stripe];gear.cuffSide=side??'both';
  }
  if(p.sleeve){
    const [side,color,top=69,base=p.cuff?54.29:50.8]=p.sleeve;
    wear.sleeve=side;gear.sleeveColor=color;gear.sleeveTop=top;gear.sleeveBase=base;
  }
  if(p.shirtSleeve){
    wear.shortSleeve=true;wear.sleeve='both';
    [gear.sleeveColor,gear.sleeveBase]=p.shirtSleeve;
    // The men's sleeve join needs a complete donor arm ring one unit below
    // the rolled cuff, before the wrist dissolves into the palm.
    if(is.suit(id)||id==='nico')gear.sleeveBase=51.86;
  }
  if(p.gloves)wear.glove='both';
  if(p.pants){gear.trousers=true;gear.tights=p.pants;wear.tight='both';}
  if(p.tights)[wear.tight,gear.tights]=p.tights;
  if(p.pad)[wear.pad,gear.tights]=p.pad;
  return {shirt,edge,accent,gear,wear,cut:p};
}
