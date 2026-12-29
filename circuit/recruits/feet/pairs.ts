import {gold} from '../../../2d/ink';
import type {Body} from '../../../toon/roster';
import type {Gear} from '../../../toon/wardrobe';
import {additionalLook,type Recruit} from '../profiles';

export type Footwear=Pick<Gear,'shoe'|'sock'|'roll'|'midsole'|'outsole'> & {socks?:Body['socks']};
type Knit=Pick<Footwear,'sock'|'roll'|'socks'>;
type Cut='work'|'splash'|'ninja'|'gi'|'witch'|'rescue'|'paloma'|'reina'|
  'street'|'oxford'|'kat'|'sol'|'lark'|'security'|'lux'|'paz'|'weights'|
  'pop'|'lad'|'track'|'vivi'|'cheer'|'office'|'pit'|'highLow'|'idris'|'rhea'|'ren';
type Badge='shield'|'star'|'hourglass'|'bolt'|'vee'|'stripe'|'split'|'tab'|'plain';
export type Pair=Required<Pick<Gear,'midsole'|'outsole'|'shoe'>> & Knit & {
  hardware:string; cut:Cut; badge:Badge; facing:string; tongue:string;
};

const white='#FFF9FC',milk='#FFF3DF',chalk='#FFFAF4',plum='#39213E',coal='#28252D';
const ivory='#E9DCC4';
const violet='#453165',navy='#252C54',green='#154B3D',red='#E12A37',pink='#F62469';
const orange='#FF7310',blue='#213C91',mint='#91E8CC',aqua='#31F1F5',teal='#174A55';
const honey='#F59C3E',hide='#3D2F2D',bone='#FFE4BA',smoke='#3A3436',iron='#29262C';
const raspberry='#DE2052',whiteGi='#FFF7F6',ash='#676173';
const sock=(base:string,stripe=base,rib=base):Knit=>({socks:'crew',sock:[base,stripe,rib]});
const low=(base:string):Knit=>({...sock(base),socks:'short'});
// The calf print adds the stripe(s) above the physical ankle cuff.
const tall=(base:string):Knit=>({...sock(base),socks:'tall',roll:base});

function pair(cut:Cut,shoe:Gear['shoe'],midsole:string,outsole:string,knit:Knit,
  badge:Badge='plain',facing=shoe[1],tongue=shoe[0]):Pair {
  return {hardware:gold,cut,shoe,midsole,outsole,...knit,badge,facing,tongue};
}

// The first three dyes remain visible on the sculpted collar, eyelets
// and grip pads. Facing and tongue control the separate lace-up panels.
const pairs:Record<Recruit,Pair>={
  kitt:pair('street',[coal,iron,'#BCCE29',milk],bone,coal,low(coal),'bolt',iron),
  imani:pair('highLow',[white,blue,white,white],chalk,blue,low(white),'split',blue),
  ro:pair('work',['#46523D','#777450',milk,bone],milk,hide,sock(milk),'stripe','#777450'),
  nae:pair('kat',['#842728','#AD3538',milk,white],milk,hide,low(white),'tab','#8B252C'),
  zia:pair('lad',['#395593',white,navy,chalk],white,navy,low(white),'vee',white),
  indy:pair('lux',['#703448','#B5728F',milk,white],milk,plum,sock('#DA9EC8'),'star','#B5728F'),
  leni:pair('sol',[iron,coal,'#D8872E',iron],bone,coal,sock('#F9BE4D'),'stripe',coal),
  mako:pair('vivi',[iron,white,coal,white],chalk,iron,sock(white),'shield',white),
  bly:pair('paz',['#614765','#A386AA',white,milk],chalk,plum,low('#CCACCB'),'vee','#A386AA'),
  jace:pair('track',['#CA2352','#FF5F81',milk,white],white,red,sock(milk),'split','#FF5F81'),
  andre:pair('highLow',[milk,'#E0C7A2','#C6A16F',white],bone,'#946739',sock(milk),'shield',milk),
  rui:pair('lad',[blue,'#5394D5',white,aqua],'#7EDFFF',blue,sock(white),'bolt','#5394D5'),
  drew:pair('street',['#1A362D','#43514B',bone,milk],bone,coal,sock(milk),'tab','#43514B'),
  taz:pair('track',['#CD470F',orange,white,orange],milk,hide,sock(coal),'stripe',orange),
  buzzer:pair('highLow',[milk,ivory,'#3C6A51',white],bone,green,sock(milk),'stripe',ivory),
  super:pair('work',[green,'#496143',bone,milk],bone,coal,sock(green),'shield','#496143'),
  skip:pair('splash',['#114656','#297677',milk,bone],milk,teal,sock(milk),'split','#297677'),
  reef:pair('street',[milk,bone,'#B6A78F',white],chalk,hide,sock(milk),'tab',bone),
  flip:pair('kat',[coal,'#53495C','#9C9BB4',ash],ash,coal,sock(coal),'split','#53495C'),
  facet:pair('security',[iron,'#484653','#A29DB2',ash],ash,coal,sock(iron),'stripe','#484653'),
  cue:pair('cheer',[white,'#D8D5E6',pink,white],white,pink,sock(white),'star','#D8D5E6'),
  fader:pair('pit',[navy,coal,pink,teal],coal,pink,sock(coal),'bolt',coal),
  trip:pair('lad',[iron,coal,'#36F6FF','#71FBFF'],iron,'#30EAF8',sock(iron),'bolt','#32EAF3'),
  relay:pair('lad',[iron,coal,'#36F6FF','#71FBFF'],iron,'#30EAF8',sock(iron),'bolt','#32EAF3'),
  mack:pair('work',[hide,honey,'#BD642C',bone],bone,'#30292B',sock(chalk,smoke,smoke),'shield'),
  lani:pair('splash',[violet,'#413563','#9961C8',white],'#F4F0FF','#35265B',sock('#F4EFFF','#9664CA'),'tab'),
  sami:pair('ninja',['#351C47','#64307B',aqua,white],'#FFF4FA','#411B55',sock(plum),'stripe'),
  mei:pair('gi',[ash,whiteGi,'#C6BBC4',white],whiteGi,'#665F69',low(whiteGi),'plain',whiteGi,whiteGi),
  liv:pair('witch',[navy,'#83DECB',green,white],milk,'#175448',sock(milk,navy,navy),'star','#CEEFE0'),
  chief:pair('rescue',[iron,smoke,gold,'#676064'],'#F5E9D9','#211E24',low(iron),'hourglass',iron),
  paloma:pair('paloma',[green,milk,red,chalk],milk,green,tall('#1B4234'),'split',milk,milk),
  reina:pair('reina',[coal,red,'#AF1424',white],white,'#292327',sock(white,red,red),'split',red,red),

  koa:pair('work',[hide,'#F6A243','#AC5E32',bone],bone,'#322B2B',sock(chalk,smoke,smoke),'shield'),
  bram:pair('work',[hide,'#F8A53E','#B35C26',bone],bone,'#30292B',sock(chalk,smoke,smoke),'shield'),
  maris:pair('splash',['#3A2858','#483369','#8950BA',white],'#F2ECFF','#422963',sock('#F1EBFF','#9664CA'),'tab'),
  remy:pair('street',[navy,orange,blue,white],white,'#1B2865',sock(white,orange,blue),'vee'),
  nico:pair('ninja',['#331942','#542564',aqua,white],'#FFF5FD','#391742',sock(plum),'stripe'),
  yori:pair('ninja',['#341946','#542269',aqua,white],'#FFF6FE','#3D174D',sock(plum),'stripe'),
  brick:pair('oxford',['#151319','#282226','#302428','#171419'],'#382C2A','#1D171B',low('#1D191F')),
  slim:pair('oxford',['#171419','#262124','#322A2A','#141116'],'#3B302B','#1A1619',low('#19161B')),
  kat:pair('kat',['#962528','#C74132',milk,chalk],milk,'#A22824',tall(milk),'split','#C54132',milk),
  sol:pair('sol',['#068C99','#0ABFC1','#0D8C94',milk],milk,'#036977',sock(white),'bolt',milk,'#00A3B0'),
  lark:pair('lark',['#5F0D25','#98162D','#C9404C',chalk],chalk,'#730F27',sock(chalk,'#84142B','#84142B'),'tab'),
  len:pair('security',[navy,white,gold,white],chalk,navy,sock(white,navy,gold),'shield',navy,white),
  chuck:pair('security',[navy,chalk,gold,white],chalk,navy,sock(white,navy,gold),'shield',navy,chalk),
  vera:pair('security',['#262E5A',white,gold,white],chalk,navy,sock(white,navy,gold),'shield',navy,white),
  lux:pair('lux',[coal,'#332C32',gold,white],chalk,'#241F27',sock(white,gold,coal),'vee',gold),
  paz:pair('paz',[coal,'#312A30',gold,white],chalk,'#252127',low(coal),'vee'),
  della:pair('weights',[green,'#AFE0C6',green,chalk],milk,'#235844',low(milk),'stripe','#ABE1BE',milk),
  tank:pair('weights',[green,'#256044',gold,milk],milk,'#0E3D2B',sock(milk,gold,green),'stripe',green,milk),
  pip:pair('weights',[green,'#B9DFC6',gold,milk],milk,green,low(green),'stripe','#ACD5B5',milk),
  jun:pair('gi',[ash,'#FFF9F9','#C4BAC6',white],whiteGi,'#665F69',low(whiteGi),'plain',whiteGi,whiteGi),
  odette:pair('gi',[ash,whiteGi,'#C5BCC6',white],whiteGi,'#69616E',low(whiteGi),'plain',whiteGi,whiteGi),
  hana:pair('pop',[navy,raspberry,gold,white],white,'#282441',tall(white),'star'),
  seoyun:pair('pop',[navy,raspberry,gold,white],white,'#242342',tall(white),'tab',raspberry,raspberry),
  caspian:pair('lad',[coal,'#322B34',pink,white],white,'#241E27',sock(white,coal,gold),'split'),
  shin:pair('lad',['#211D26','#322B34',pink,white],white,'#211C29',sock(coal,pink,pink),'split'),
  luz:pair('track',['#005044','#009369','#147357',chalk],white,'#004A3E',sock(white),'plain','#008A63','#008A63'),
  vivi:pair('vivi',['#392531','#B72335','#EB3542',white],white,'#392330',sock(white),'vee','#A82534'),
  bree:pair('cheer',[green,milk,gold,milk],milk,'#134337',sock(milk,green,gold),'vee',green,milk),
  tess:pair('cheer',[green,chalk,'#276453',chalk],chalk,'#144637',sock(milk,green,green),'plain',chalk,chalk),
  cruz:pair('rescue',[iron,'#393337',gold,'#70676A'],'#EFE6DA','#201E22',low(iron),'hourglass',iron),
  ember:pair('rescue',[iron,'#373239',gold,'#6B6266'],'#F3E9DD','#211E24',sock('#E4DBD5',gold),'hourglass',iron),
  goro:pair('office',['#6C2A39','#FFF4F0','#843643',white],chalk,'#64222F',low('#48272E'),'plain',chalk,chalk),
  kenji:pair('office',['#71303E','#FFF5F3','#873546',white],chalk,'#6A2735',low('#492730'),'plain',chalk,chalk),
  toshi:pair('office',['#6B2A39','#FFF4F3','#8D3A4C',white],chalk,'#622332',low('#4A2731'),'plain',chalk,chalk),
  riggs:pair('pit',[coal,teal,gold,gold],white,'#24242A',low(coal),'stripe',teal),
  zola:pair('pit',[coal,'#205865',gold,white],white,'#24292D',low(teal),'stripe',teal),
  dash:pair('pit',[coal,'#1C4C58',gold,gold],white,'#202026',low(coal),'stripe',teal),
  atlas:pair('highLow',[green,chalk,gold,chalk],milk,'#143D35',sock('#183C33',gold,green),'shield',chalk,chalk),
  zuri:pair('highLow',[green,'#FFFBF2',gold,white],chalk,'#0E483A',sock(white,green,gold),'tab',gold,chalk),
  idris:pair('idris',['#08637F','#0AB3CA',mint,white],chalk,'#145866',sock(white,navy,navy),'stripe','#16B5C8','#16A5B8'),
  rhea:pair('rhea',['#643967','#B575B3','#E3BAE9',white],white,'#774576',low('#B77BB8'),'plain','#AC6DA6','#CC92C8'),
  ren:pair('ren',[blue,white,orange,white],white,'#142870',tall(white),'plain',white,white),
};

export function design(id:string):Pair {
  if(!Object.hasOwn(pairs,id))throw Error('Unknown Circuit footwear '+id);
  const d=pairs[id as Recruit];
  // Keep metalwork, heel tape and sole inserts in each new shoe's palette.
  return additionalLook(id)?{...d,hardware:d.shoe[2]}:d;
}

export function footwear(id:string):Footwear {
  const {shoe,sock,roll,midsole,outsole,socks}=design(id);
  return {shoe:[...shoe],sock:[...sock],roll,midsole,outsole,socks};
}
