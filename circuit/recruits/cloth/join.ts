import type {BufferGeometry} from 'three';
import {bell,clamp,mix,smooth} from '../../../toon/mesh';
import type {Body} from '../../../toon/roster';
import {is} from './design';

// A rolled shorts opening contains several coincident cut edges. Unfold
// its rings in order so none of the bands in the return collapse to a
// zero-height row on the fitted trousers.
function returns(g:BufferGeometry){
  const {position:p,uv}=g.attributes;
  const index=g.index!,keys=new Map<string,number>();
  const point=new Map<number,number>(),links:Set<number>[]=[];
  const order:number[]=[],distance:number[]=[];
  function get(i:number){
    if(point.has(i))return point.get(i)!;
    const name=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
    let k=keys.get(name);
    if(k===undefined){
      k=keys.size;keys.set(name,k);links.push(new Set());
      if(Math.abs(p.getY(i)-48.17)<.001){distance[k]=0;order.push(k);}
    }
    point.set(i,k);
    return k;
  }
  for(let t=0;t<index.count;t+=3){
    if(uv.getX(index.getX(t)))continue;
    for(let j=0;j<3;j++){
      const a=get(index.getX(t+j)),b=get(index.getX(t+(j+1)%3));
      links[a].add(b);links[b].add(a);
    }
  }
  for(let j=0;j<order.length;j++){
    const k=order[j];
    for(const n of links[k])if(distance[n]===undefined){
      distance[n]=distance[k]+1;
      order.push(n);
    }
  }
  const steps=distance[order.at(-1)!];
  return (i:number)=>48.17+.31*distance[point.get(i)!]/steps;
}

// Replace the rolled shorts opening with one continuous section through the
// seat, lining and thigh. Give both ends of the bridge the same tangent,
// radius and cloth finish before either projection is split for printing.
export function longSeam(g:BufferGeometry,b:Body,id:string,panel:'shorts'|'lining'|'tights'){
  const {position:p,normal:n,tailoring:f,uv}=g.attributes;
  const snug=is.ninja(id),tearaway=id==='paz'||id==='della';
  const width=(snug?.9:tearaway?1.12:.958)*b.hip,depth=snug?5.14:tearaway?5.95:5.42;
  const edge=new Map<number,number>();
  const height=panel==='shorts'?returns(g):undefined;
  // The two mirrored panels can cross x=0 on a deep inside fold. The
  // original panel order remains authoritative there.
  const leg=(i:number)=>i<p.count/2?-1:1;
  const column=(i:number)=>leg(i)*uv.getX(i);
  if(panel==='shorts'){
    for(let i=0;i<p.count;i++){
      const u=column(i);
      if(u)edge.set(u,Math.min(p.getY(i),edge.get(u)??Infinity));
    }
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y<42.18||y>51.19)continue;
    const s=panel==='shorts'?leg(i):x<0?-1:1,dx=x-s*b.hip;
    const u=uv.getX(i);
    let h=y;
    if(panel==='shorts'){
      if(!u){
        h=height!(i);
      }else{
        const hem=edge.get(column(i))!;
        if(y<50.66)h=48.48+(50.66-48.48)*clamp((y-hem)/(50.66-hem));
      }
    }
    const a=Math.atan2(dx/(.95*b.hip),(z-.24)/5.32);
    const sn=Math.sin(a),cs=Math.cos(a);
    const t=smooth((51.19-h)/2.32)*smooth((h-42.18)/4.96);
    const w=(width+.056*(h-48))*(tearaway?mix(.795,1,smooth(.5+s*sn)):1),d=depth+.048*(h-48);
    p.setXYZ(i,x+t*(sn*w-dx),h,z+t*(.24+cs*d-z));
    const front=bell(h-47.91,1.97);
    f.setY(i,mix(f.getY(i),.02,front));
    f.setZ(i,mix(f.getZ(i),.063,t));
    f.setW(i,mix(f.getW(i),.079,t));
  }

  g.computeVertexNormals();
  for(let i=0;i<p.count;i++){
    const t=smooth((2.76-Math.abs(p.getY(i)-48.1))/1.76);
    if(t===0)continue;
    const x=p.getX(i),z=p.getZ(i);
    const dx=(x-Math.sign(x)*b.hip)/width,dz=(z-.24)/depth;
    const nx=mix(n.getX(i),dx,t),ny=mix(n.getY(i),-.05,t),nz=mix(n.getZ(i),dz,t);
    const length=Math.hypot(nx,ny,nz)||1;
    n.setXYZ(i,nx/length,ny/length,nz/length);
  }
}
