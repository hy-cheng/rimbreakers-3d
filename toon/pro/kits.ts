import {Color, type BufferGeometry} from 'three';
import type {Gear} from '../wardrobe';
import type {Wear} from '../roster';

// Height here fits the art to the Mina, Val and Malik curve. Apart from Ellis's
// seven-foot brief these are visual estimates, not simulation ratings.
// Both production sets deliberately show unnumbered jerseys.
const white='#F8F5FF', cream='#FFF0DB', ice='#B5DFFF', coral='#FF897D', navy='#222D53';
const green='#066144', gold='#FDC335', red='#B81933', black='#241F2A';
const mint='#AEF5D5', purple='#652792', orange='#F47C13', marine='#203652';
const coal='#28232C', lime='#CBEE20', blue='#2346BE', pink='#EC2986';
const harbor=[navy,ice,coral], grove=[white,green,gold], blaze=[red,black,cream];
const tide=[purple,mint,white], flare=[orange,marine,cream], volt=[coal,lime,white], pop=[white,blue,pink];

type Fit={
  power?:boolean; tight?:Wear; pad?:Wear; sleeve?:Wear;
  shortSleeve?:boolean; threeQuarter?:boolean;
};
function player<M extends boolean>(team:string[],mens:M,inches:number,width:number,
  skin:string,gear:string,fit:Fit,shoe:Gear['shoe'],extras:Partial<Gear>={}) {
  const [primary,secondary,accent]=team;
  const outfit:Gear={
    neck:accent,hem:accent,piping:accent,sock:[white,white,white],shoe,
    ...extras,
  };
  return {primary,secondary,accent,skin,gear,mens,inches,width,number:'',socks:'crew' as const,...fit,outfit};
}

// One-sided equipment uses the wearer's own left or right. The knee colour
// lives on gear so an opposite arm can still have a different sleeve dye.
export const proKits={
  trey:player(harbor,true,72,.966,'#BF7144',white,{sleeve:'left',tight:'left'},
    ['#D54845','#E14A42',white,white],{sleeveTop:69,tights:'#23243F',outsole:'#B52B34'}),
  darius:player(harbor,true,80,1.066,'#9D502D',black,{power:true,sleeve:'right',pad:'both'},
    [navy,white,navy,white],{sleeveTop:69,sleeveBase:59,sleeveColor:'#89BCEF',outsole:'#5276AE'}),
  aya:player(harbor,false,72,.927,'#FFCFB0',white,{shortSleeve:true,pad:'left'},
    [navy,'#3665B1',ice,white],{outsole:navy}),
  lennox:player(grove,true,81,.928,'#B76336',green,{sleeve:'left',tight:'right'},
    [green,green,white,gold],{sleeveTop:69,tights:white,tape:gold,outsole:green}),
  bia:player(grove,false,78,1.125,'#E59358',white,{power:true,sleeve:'left',pad:'both'},
    ['#D38817',gold,cream,cream],{sleeveTop:68.9,sleeveBase:50.82,cuff:[green,green],cuffSide:'right'}),
  des:player(grove,true,84,1.195,'#A65532',white,{power:true,tight:'both'},
    [green,white,gold,white],{cuff:[white,white],tights:'#154735',outsole:green}),
  anika:player(blaze,false,76,.925,'#FFD2B4',black,{sleeve:'right'},
    [red,'#CE2039',cream,white],{sleeveTop:68.8,sock:[cream,red,red],outsole:'#831528'}),
  quinn:player(blaze,true,81,.994,'#9D5131',black,
    {sleeve:'both',shortSleeve:true,tight:'both',threeQuarter:true},
    [cream,'#F5E6D4','#D0AC86',white],{sleeveBase:70,sleeveColor:black,tights:black,outsole:'#B69478'}),
  mateo:player(blaze,true,73,1.045,'#E79862',black,{power:true,sleeve:'left',pad:'right'},
    [black,black,red,'#E34240'],{sleeveTop:69,sleeveColor:white,sock:[white,red,red],outsole:red}),

  marcel:player(tide,true,81,.973,'#B76640',mint,{sleeve:'right',tight:'both'},
    ['#8449BC','#A871D4',white,white],{sleeveTop:68.7,tights:white,outsole:'#6C3A89'}),
  ellis:player(tide,true,84,.854,'#AA5730',white,{sleeve:'right',tight:'both',threeQuarter:true},
    [mint,white,'#67BEA5',white],{sleeveTop:68.6,tights:'#50206C',outsole:'#5EAA93'}),
  keon:player(tide,true,72,1.033,'#C07144',white,{power:true,sleeve:'both',shortSleeve:true,tight:'right'},
    [white,white,'#8D56B2',white],{sleeveBase:70,sleeveColor:white,tights:purple,cuff:[white,white]}),
  suki:player(flare,false,67,.922,'#FFC498',marine,{sleeve:'both'},
    ['#D75F16',orange,cream,white],{sleeveTop:68.7,outsole:'#903A19'}),
  isaiah:player(flare,true,84,1.161,'#8D482D',cream,{power:true,sleeve:'both',shortSleeve:true,pad:'both'},
    [marine,'#2B4776',cream,cream],{sleeveBase:70,sleeveColor:navy,sock:[cream,cream,cream]}),
  mara:player(flare,false,79,1.075,'#FFC39A',white,{power:true,sleeve:'left',tight:'both',threeQuarter:true},
    [cream,'#F6EBD9',marine,cream],{sleeveTop:68.4,tights:marine,outsole:'#263D43'}),
  nia:player(volt,false,71,.98,'#E99455','#A49EA8',{pad:'left'},
    [coal,lime,'#5E6525',white],{outsole:'#657717'}),
  damon:player(volt,true,82,1.158,'#9F502D',coal,{power:true,sleeve:'right',tight:'both'},
    ['#625F68','#ABA9B0',white,white],{sleeveTop:68,sleeveBase:58,tights:coal,outsole:lime}),
  elias:player(volt,true,74,1.045,'#F3AA79',white,{sleeve:'both',shortSleeve:true},
    [coal,coal,lime,white],{sleeveBase:70,sleeveColor:white,midsole:lime,outsole:'#879921'}),
  ines:player(pop,false,76,.991,'#D88355',blue,{sleeve:'both',shortSleeve:true},
    [pink,'#CF1969',white,white],{sleeveTop:71.12,outsole:'#9A1251'}),
  royce:player(pop,true,78,.99,'#A85A35',blue,{sleeve:'right'},
    [blue,blue,white,white],{sleeveTop:68.7,tape:white,outsole:'#173692'}),
  yuna:player(pop,false,71,1.034,'#FFCAA9',blue,{power:true,tight:'left'},
    [pink,white,blue,pink],{tights:blue,cuff:[pink,pink],outsole:blue}),
} as const;

type Model={body:{geometry:BufferGeometry}; garments:ReadonlyMap<string,{geometry:BufferGeometry}>};

// Keep narrow bands on the weighted donor skin, avoiding a rigid second
// cylinder that slides off the shin when a player plants or bends the knee.
export function applyProDetails(id:string,model:Model){
  // The shared short-sleeve mesh is normally jersey fabric. These two
  // athletes wear a separate compression shirt under an open singlet.
  if(id==='aya'||id==='ines'){
    const dye=new Color(proKits[id].gear);
    for(const [name,mesh] of model.garments){
      if(!name.endsWith(' / arm')&&!name.endsWith('shoulder join'))continue;
      const color=mesh.geometry.attributes.color;
      for(let i=0;i<color.count;i++)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    return;
  }
  if(id!=='anika'&&id!=='suki'&&id!=='royce'&&id!=='mateo')return;
  const ink=new Color(id==='suki'?white:id==='royce'?blue:black);
  if(id==='mateo'){
    const arm=model.garments.get('Right arm gear / arm');
    if(!arm)return;
    const {position,color}=arm.geometry.attributes;
    // Sunburst wraps onto the outside plane of the right deltoid.
    for(let i=0;i<position.count;i++){
      const x=position.getX(i), y=position.getY(i)-76.7, z=position.getZ(i)-.6;
      if(x> -11.6)continue;
      const radius=Math.hypot(y,z), a=Math.atan2(y,z);
      if(radius<1.02||radius>1.44+1.32*Math.pow(.5+.5*Math.cos(12*a),4))continue;
      color.setXYZ(i,ink.r,ink.g,ink.b);
    }
    return;
  }
  const {position:p,color,tailoring}=model.body.geometry.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(y<14.8||y>30)continue;
    if(id==='royce'?y>28.4:Math.abs(y-28.2)>1.22||((id==='anika')!==(x>0)))continue;
    color.setXYZ(i,ink.r,ink.g,ink.b);
    tailoring.setXYZW(i,0,.04,.08,.87);
  }
}
