import { Color, type BufferAttribute, type BufferGeometry, type InterleavedBufferAttribute } from 'three';
import { gold } from '../2d/ink';
import { colors, isExpansion, isMens, signatureKit, type Body, type Colors, type Expansion, type MensHero, type Side, type Wear } from './roster';

// The club dyes only the uniform. Keep an athlete's own tape, compression
// layers and shoes in both team colours, as on the illustrated Live cards.
const white='#F8F7FF', navy='#212B4A', ink='#242330', mint='#9BD993';
const ice='#9DDCFF', violet='#482B73', sage='#B4B69A', copper='#A25939';
const original=(id:Expansion)=>signatureKit(id);
const ji=original('jiyeon'),ruby=original('ruby'),kira=original('kira');
const tala=original('tala'),luana=original('luana'),saran=original('saran');

// Just below the lowest triangle entering the reviewed knee (24.6484).
// Both the vertex colour and the calf print end on this measured ring.
export const tallSockTop=24.56;

export type Gear = {
  // Cross sections in the same 100-unit bind space as the base athlete.
  sleeveTop?:number;
  sleeveBase?:number;
  sleeveColor?:string;
  tape?:string;
  // Base and stripe of the wrist roll, then sock and two knitted rings.
  cuff?:[string,string];
  cuffSide?:Wear;
  sock:[string,string,string];
  roll?:string;
  tights?:string;
  trousers?:boolean;
  // A deeper free hem keeps its lining tucked above the thigh opening.
  trunksHem?:number;
  // Tongue and counter, toe and quarter, inset and lace.
  shoe:[string,string,string,string];
  midsole?:string;
  outsole?:string;
  crest?:string;
  // Studio-only substitutions. These never replace a broadcast dye.
  shorts?:string;
  neck?:string;
  hem?:string;
  piping?:string;
};

const gear:Record<Expansion,Gear>={
  jiyeon:{cuff:[ji.secondary,ji.primary],sock:[white,ji.primary,white],
    shoe:[ji.secondary,'#F3F3FC',ji.primary,white]},
  freya:{cuff:[navy,ice],sock:['#243054','#243054','#243054'],tights:'#243054',
    neck:navy,piping:navy,shoe:['#396B98',white,'#72C8F6',white]},
  ruby:{sleeveTop:67.72,shorts:'#B52739',hem:ruby.primary,
    sock:['#942032','#942032','#942032'],roll:'#B32739',shoe:['#681829','#BA283A','#ED4953',white]},
  ish:{sleeveTop:64.58,cuff:['#303045',copper],tape:copper,sock:[ink,ink,ink],
    shoe:['#302342','#673884','#B073D1',white]},
  luana:{neck:navy,hem:gold,piping:navy,sock:[white,luana.primary,gold],
    shoe:['#10394A','#08645F',gold,white]},
  tala:{cuff:[tala.primary,'#D7CDEA'],sock:[violet,violet,violet],roll:'#563681',
    shoe:['#271D4C','#3A3367',tala.secondary,white]},
  defne:{sleeveTop:67.91,tights:'#EEE7F8',sock:['#EEE7F8','#EEE7F8','#EEE7F8'],
    shoe:['#482267','#71399D','#E3D8FA',white]},
  nadege:{sleeveTop:67.84,cuff:[ink,gold],sock:[white,gold,gold],
    shoe:['#1C1B27','#302B36',gold,white]},
  saran:{sleeveTop:58.78,tape:sage,cuff:['#25232D',sage],neck:white,
    sock:['#20232B',saran.primary,gold],shoe:['#172E2B','#15503B',gold,white]},
  jade:{cuff:[ink,mint],shorts:'#181E29',neck:'#172F2B',piping:ink,
    sock:[white,'#18523D',white],shoe:[ink,white,mint,white]},
  kira:{sleeveTop:67.98,cuff:[white,kira.primary],neck:white,piping:white,
    sock:[white,kira.primary,white],shoe:['#19459E',white,kira.secondary,white]},
  roxy:{cuff:[ink,gold],sock:[white,ink,white],shoe:[ink,'#34323D',gold,white]},
};

// Covered shoulders use a single sleeve down to sleeveBase. A separate
// sleeveTop is only needed for knit starting below the bare deltoid.
const cream='#F7E2C8', forest='#193E34', black='#29262C', lilac='#BC88CC';
const green='#15524D', cobalt='#25488E', red='#E74437', citron='#B9DE46';
const men:Record<MensHero,Gear>={
  teo:{sleeveBase:58,sleeveColor:cream,neck:forest,hem:'#F6E3CA',piping:'#F6E3CA',
    sock:[cream,forest,cream],shoe:['#1C4E42','#F7DEB5','#1C4E42','#FFF5E5'],
    midsole:'#FFF2D9',crest:gold},
  ari:{sleeveBase:56,sleeveColor:black,tights:black,shorts:'#624186',neck:'#452965',piping:'#FFF6FB',
    sock:[white,'#624186',white],shoe:['#482564','#654287','#BA9FDE','#FFF6FB'],
    midsole:'#FFF6FB',crest:gold},
  dante:{sleeveBase:71,sleeveColor:'#F1EDFC',cuff:['#FFF3DB',green],cuffSide:'left',
    neck:'#82CBBB',piping:'#FFF3DB',hem:'#82CBBB',sock:[white,green,green],
    shoe:['#197667','#FFF3DB','#84CDBB','#FFFAF2'],midsole:'#FFF3DB'},
  kai:{sleeveBase:54.29,sleeveTop:68.94,sleeveColor:'#F7F5FF',cuff:[cobalt,red],cuffSide:'both',
    neck:red,shorts:cobalt,piping:red,hem:'#FFF5EB',sock:[cobalt,white,white],
    shoe:['#DF4534','#EC513E',cobalt,'#FFF5EB'],midsole:'#FFF5EB',outsole:cobalt},
  malik:{cuff:['#24212A','#C82F33'],cuffSide:'both',tights:black,neck:'#FFE5C2',piping:'#FFE5C2',hem:'#FFE5C2',
    sock:[black,black,black],shoe:['#211E25','#29262C','#C82F33','#FFE5C2'],midsole:'#FFE5C2'},
  rio:{sleeveBase:58,sleeveColor:'#243D93',shorts:'#1C2140',neck:'#F77721',piping:'#F5F1FA',hem:'#F5F1FA',
    sock:[white,'#F77721','#243D93'],shoe:['#EE681C','#FA771F','#233779',white],outsole:'#233779'},
  bo:{sleeveBase:70,sleeveColor:'#29262E',cuff:[white,'#E6DFEB'],cuffSide:'both',
    trousers:true,shorts:'#352F3B',tights:'#352F3B',neck:'#29262E',piping:'#CB9CCA',hem:'#352F3B',
    sock:['#352F3B','#352F3B','#352F3B'],shoe:['#382742','#49324D',lilac,'#F3E5FF'],midsole:'#F3E5FF'},
  kenzo:{sleeveBase:52,sleeveColor:'#9BC2AF',trousers:true,tights:'#28262C',neck:'#28262C',piping:citron,hem:'#28262C',
    sock:['#28262C','#28262C','#28262C'],shoe:['#28262C','#2F2B33',citron,citron],outsole:citron},
  zane:{sleeveBase:50.82,sleeveTop:68.94,sleeveColor:'#FF820D',tights:black,
    neck:'#FF820D',piping:'#CB2526',hem:'#FFEBDC',sock:[white,white,white],
    shoe:['#C42524','#FFEFE2','#D93328','#FFFAF2'],midsole:'#FFEFE2'},
};

export function equipment(id:Body['id']):Gear|undefined {
  return isExpansion(id)?gear[id]:isMens(id)?men[id]:undefined;
}

// Kenzo's track stripe crosses an unprinted, turned seam between two
// different maps. Continue both colours over the lining in the same
// angular coordinates as the printed leg. No changes to the cut or bones.
export const trackStripe={mint:2.87,pipe:5.11,edge:5.79};
export function kenzoSeam(b:Body,side:Side,lining:BufferGeometry,shorts:BufferGeometry) {
  const mint=new Color(signatureKit('kenzo').secondary),lime=new Color(citron);
  for(const g of [lining,shorts]){
    const {position:p,uv,color}=g.attributes;
    for(let i=0;i<p.count;i++){
      if(g===shorts&&uv.getY(i)!==0)continue;
      const x=side*p.getX(i)-b.hip;
      if(x<=0)continue;
      const a=Math.atan2(x/(.9*b.hip),(p.getZ(i)-.24)/5.29)*3.5;
      if(a<trackStripe.mint||a>trackStripe.edge)continue;
      const dye=a<trackStripe.pipe?mint:lime;
      color.setXYZ(i,dye.r,dye.g,dye.b);
    }
  }
}

// The skin shader samples one mirrored calf atlas. Inlay Teo's ink on the
// right shin itself, leaving the other leg and the pad's join untouched.
const tattoo=new Color('#332931');
export function teoCalfInk(color:BufferAttribute|InterleavedBufferAttribute,i:number,x:number,y:number,z:number,hip:number) {
  if(x>=0||y<17.1||y>22.8)return;
  const a=Math.atan2(-x-hip-.21,z+.68);
  const h=y+.14*Math.sin(a+.35);
  const edge=Math.abs(h-19.96);
  const wave=.89*Math.sin(a*4-.88)+.27*Math.cos(a*8);
  const curl=h-19.96-wave;
  const dark=edge>2.38||edge<1.55&&Math.abs(curl)>.37||edge>1.7&&edge<2.15&&Math.cos(a*12)>.07;
  if(dark)color.setXYZ(i,tattoo.r,tattoo.g,tattoo.b);
}

// A contrasting pair of shorts needs its own shadows, waist, inset and
// hem. Reusing the shirt ramp leaves a white wedge in Jade's black shorts.
export function shortsDye(c:Colors,kit?:Gear) {
  return c.signature&&kit?.shorts ? colors({...c,primary:kit.shorts}) : c;
}
