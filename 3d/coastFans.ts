import type { Object3D } from 'three';
import { addFan, addSilhouette, sidelineExtras } from './arenaFans';
import { Paint } from './platformMesh';

// Local clusters share the rail or terrace cutaway. Keep the crowd seed
// independent of the architecture, trees and existing seated spectators.
export function onlookers(bank:Object3D, shade:Paint, end:boolean, side:number){
  let seed=(end?317:769)+side*107;
  const roll=()=> (seed=seed*16807%2147483647)/2147483647;
  let extras:Object3D | undefined;
  return (depth:number, floor:number, offsets:number[], stagger=.13, light=.87,
          layer:'front'|'back'|'shade'|'regular'='regular')=>{
    const extraShade=new Paint();
    for(const [index,along] of offsets.entries()){
      const d=side*(depth+(roll()-.5)*stagger*2);
      const x=end?d:along, z=end?along:d;
      const pose=Math.floor(roll()*20);
      const yaw=Math.atan2(-x,-z)+(roll()-.5)*.66;
      const phase=index+(side>0?1:0);
      const shadow=(layer==='back'||layer==='shade') && phase%3!==1;
      const extra=layer==='front' ? phase%2===0 : layer==='back' && phase%3===1;
      const group=extra ? (extras ??= sidelineExtras(bank,side)) : bank;
      const place=shadow?addSilhouette:addFan;
      place(group,pose<10?'park-crowd':'block-crowd',pose%10,x,floor,z,yaw,
        1.58+roll()*.35,(shadow ? .35 : light)+roll()*.08,roll()<.5,0xfff4e6);
      (extra?extraShade:shade).post(x,z,floor+.002,floor+.005,.27+roll()*.06,0x75675f,0);
    }
    if(extras)extraShade.mount(extras,'Sideline foot shadows');
  };
}
