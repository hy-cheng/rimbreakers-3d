import {Color,type BufferGeometry} from 'three';
import {clamp,mix,smooth} from '../../../toon/mesh';
import type {Body} from '../../../toon/roster';

type Station={floor:number;rim:number};
const oak=new Color('#372927'),leather=new Color('#1A1619');
const welt=new Color('#5B463D'),thread=new Color('#917769');

// The bind-space sole has 49 full-height stations plus intermediate grip
// samples. Interpolate the former to fit the leather panels between them.
function section(stations:Map<number,Station>){
  const rows=[...stations].filter(([,s])=>s.rim-s.floor>.5).sort(([a],[b])=>a-b);
  return (z:number)=>{
    let l=0,r=rows.length-1;
    while(l+1<r){
      const mid=(l+r)>>1;
      if(rows[mid][0]<z)l=mid;else r=mid;
    }
    const [start,a]=rows[l],[end,b]=rows[r],u=clamp((z-start)/(end-start));
    return {floor:mix(a.floor,b.floor,u),rim:mix(a.rim,b.rim,u)};
  };
}

// A stacked heel ends abruptly at the shank. The narrow forepart still
// rolls off the shared toe. Only the unloaded space BETWEEN the two grip
// pads rises under the arch. Leave all tread and ground samples in place.
export function oxfordSole(g:BufferGeometry,b:Body,stations:Map<number,Station>){
  const {position:p,color,tailoring:t,uv}=g.attributes;
  const at=section(stations);
  for(let i=0;i<p.count;i++){
    const kind=Math.round(t.getY(i)*1000),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=x-Math.sign(x)*b.hip;
    const {floor,rim}=at(z);
    const h=(y-floor)/(rim-floor);
    const arch=smooth((z-.56)/.35)*smooth((3.73-z)/2.53);
    const lift=arch*Math.max(0,1.26-floor);
    const top=1.81-1.18*smooth((z-.87)/4.31)+floor*.82*smooth((z-5.1)/1.8);
    const heel=smooth((-z-2.18)/2.38);
    let width=1,level=y,depth=z;
    if(kind===58||kind===31){
      const s=stations.get(z);
      const tread=kind===58&&s&&(s.rim-s.floor<.5||y-s.floor<.067);
      uv.setXY(i,1,0);
      if(tread){
        if(arch)p.setY(i,y+lift);
        if(arch)color.setXYZ(i,leather.r,leather.g,leather.b);
        continue;
      }
      level=mix(floor+lift,top,h);
      depth-=.19*arch*(1-clamp(h));
      width-=.042*clamp(h)+.006*smooth((z-3.36)/1.2)*(1-smooth(h/.23));
      // Recess the curved insert into the block. Cut the upper layers
      // from dark leather with a fine line along the stitched welt.
      if(kind===31)width-=.19;
      const dye=h>.93?leather:h>.88?thread:h>.74?welt:z<.8&&h<.67&&h>.13?oak:leather;
      color.setXYZ(i,dye.r,dye.g,dye.b);
      t.setW(i,kind===31?0:.52);
    }else{
      const toe=smooth((z-3.01)/3.23)*smooth((y-rim)/2.15);
      level+=(top-rim-.54*toe)*smooth((7.32-y)/3.27);
      width-=.044*smooth((4.17-y)/1.68);
    }
    // Ease the square back in above the tread. Leave clearance at the
    // beveled edge when the player plants on the outside of the heel.
    const bevel=kind===58?smooth((level-floor)/.98):1;
    width+=heel*(.55+.19*heel)*bevel*smooth((5.96-y)/3.72);
    width-=.135*arch*smooth((5.12-y)/2.31);
    p.setXYZ(i,x+a*(width-1),level,depth);
  }
}
