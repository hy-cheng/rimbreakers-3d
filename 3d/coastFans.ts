import type { Object3D } from 'three';
import { addFan } from './arenaFans';
import type { Paint } from './platformMesh';

// Local clusters share the rail or terrace cutaway. Keep the crowd seed
// independent of the architecture, trees and existing seated spectators.
export function onlookers(bank:Object3D, shade:Paint, end:boolean, side:number){
  let seed=(end?317:769)+side*107;
  const roll=()=> (seed=seed*16807%2147483647)/2147483647;
  return (depth:number, floor:number, offsets:number[], stagger=.13, light=.87)=>{
    for(const along of offsets){
      const d=side*(depth+(roll()-.5)*stagger*2);
      const x=end?d:along, z=end?along:d;
      const pose=Math.floor(roll()*20);
      const yaw=Math.atan2(-x,-z)+(roll()-.5)*.66;
      addFan(bank,pose<10?'park-crowd':'block-crowd',pose%10,x,floor,z,yaw,
        1.58+roll()*.35,light+roll()*.08,roll()<.5,0xfff4e6);
      shade.post(x,z,floor+.002,floor+.005,.27+roll()*.06,0x75675f,0);
    }
  };
}
