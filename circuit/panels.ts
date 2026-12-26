import {BufferAttribute,type BufferGeometry} from 'three';
import {bell,mix,smooth} from '../toon/mesh';

// Shared fitted waist for the trunks, top, and the fastening on the belt.
export function waistAt(y:number){
  const curve=bell(y-65,4.65);
  return {w:7.92-1.73*curve,h:5.53-1.04*curve,c:mix(-.32,.44,smooth((y-60)/10))};
}

// Project a front and a back panel onto one texture. Only vertices on the
// cut need duplicating. Keep the original normals and all bone influences
// identical along that cut so it never separates when the torso twists.
export function twoSides(g:BufferGeometry){
  const index=g.index!,p=g.attributes.position,uv=g.attributes.uv;
  const side=new Int8Array(p.count),copy=new Map<number,number>();
  const shared:number[]=[];
  for(let t=0;t<index.count;t+=3){
    const face=p.getZ(index.getX(t))+p.getZ(index.getX(t+1))+p.getZ(index.getX(t+2))<0?-1:1;
    for(let j=t;j<t+3;j++){
      const src=index.getX(j);
      if(side[src]===0)side[src]=face;
      else if(side[src]!==face){
        let dst=copy.get(src);
        if(dst===undefined){
          dst=p.count+shared.length;
          copy.set(src,dst);
          shared.push(src);
        }
        index.setX(j,dst);
      }
    }
  }
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+(side[i]===1?0:1))*.5);
  for(const [name,a] of Object.entries(g.attributes)){
    const count=a.itemSize, data=a.array;
    const Type=data.constructor as {new(length:number):typeof data};
    const result=new Type(data.length+count*shared.length);
    result.set(data);
    for(let i=0;i<shared.length;i++){
      const src=shared[i],dst=data.length+count*i;
      for(let j=0;j<count;j++)result[dst+j]=data[src*count+j];
      if(name==='uv')result[dst]+=.5*side[src];
    }
    g.setAttribute(name,new BufferAttribute(result,count,a.normalized));
  }
}

// The shorts' side vents rise farther than the inseam. Read the original
// column from the pattern before laying the paint over the fitted leg.
// Flatten only the printed border so it follows the actual cut in motion.
export function alignHem(g:BufferGeometry,hem:number){
  const {position:p,uv}=g.attributes;
  const low=new Map<number,number>();
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i);
    if(u>0)low.set(u,Math.min(low.get(u)??Infinity,p.getY(i)));
  }
  return (i:number)=>{
    const y=p.getY(i),bottom=low.get(uv.getX(i));
    if(bottom===undefined)return y;
    const d=y-bottom;
    return y+(hem-bottom)*Math.min(1,Math.max(0,1.4-d/4));
  };
}
