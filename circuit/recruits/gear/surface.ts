import type { BufferGeometry, Vector3 } from 'three';
import type { athleteKit } from '../../../toon/kit';
import { v } from '../../../toon/mesh';

export type Kit = ReturnType<typeof athleteKit>;
type Weights = [bone:number, weight:number][];
export type Pin = Vector3 & { weights: Weights };

export const shift = (p:Pin, x=0, y=0, z=0):Pin =>
  Object.assign(v(p.x+x,p.y+y,p.z+z), {weights:p.weights});

// Bone indices here already refer to the final skeleton. In particular,
// the two extra influences on a moving shirt fold are actual cloth bones.
function weights(g:BufferGeometry, i:number, a:number, b:number):Weights {
  const {skinIndex,skinWeight}=g.attributes, tris=g.index!.array;
  const parts:Weights=[];
  for(let j=0;j<3;j++){
    const at=tris[i+j], scale=j===0?1-a-b:j===1?a:b;
    for(let k=0;k<4;k++){
      const amount=scale*skinWeight.getComponent(at,k);
      if(amount<=0)continue;
      const bone=skinIndex.getComponent(at,k), prior=parts.find(p=>p[0]===bone);
      if(prior)prior[1]+=amount;
      else parts.push([bone,amount]);
    }
  }
  return normalize(parts);
}

function normalize(parts:Weights):Weights {
  if(parts.length>4){
    parts.sort((x,y)=>y[1]-x[1]);
    parts.length=4;
  }
  const sum=parts.reduce((n,p)=>n+p[1],0);
  for(const p of parts)p[1]/=sum;
  return parts;
}

// A hanging tie or belt can span two pieces of clothing. Feather the
// joint change along the hanging length, retaining the actual adjacent
// cloth bones, so the rigid hem edge doesn't show up as a hard hinge.
export function drape(rows:Pin[][],radius:number){
  const smoothed=rows.map((row,i)=>row.map((_,j)=>{
    const parts:Weights=[];
    for(let k=Math.max(0,i-radius);k<=Math.min(rows.length-1,i+radius);k++){
      const scale=radius+1-Math.abs(k-i);
      for(const [bone,weight] of rows[k][j].weights){
        const prior=parts.find(part=>part[0]===bone);
        if(prior)prior[1]+=weight*scale;
        else parts.push([bone,weight*scale]);
      }
    }
    return normalize(parts);
  }));
  rows.forEach((row,i)=>row.forEach((p,j)=>p.weights=smoothed[i][j]));
}

// Webbing spans shallow wrinkles under tension. Leave the two attachment
// rows in place, and limit how far the strip may recede into a raised fold.
export function tauten(rows:Pin[][],radius:number,inset:number,back=false){
  const sign=back?-1:1;
  const depths=rows.map(row=>row.map(p=>p.z*sign));
  for(let i=1;i<rows.length-1;i++)for(let j=0;j<rows[i].length;j++){
    let sum=0,total=0;
    for(let k=Math.max(0,i-radius);k<=Math.min(rows.length-1,i+radius);k++){
      const w=radius+1-Math.abs(k-i);
      sum+=w*depths[k][j];
      total+=w;
    }
    rows[i][j].z=sign*Math.max(depths[i][j]-inset,sum/total);
  }
}

type Strip = { g:BufferGeometry; faces:number[] };

// Fit against the finished, creased panels in bind space. Horizontal
// sections serve both a front projection and a wrap around the waist.
// A vertical section takes a strap right over the shoulder to the back.
// Only build the index for a cut that the current outfit actually uses.
export class Surface {
  private horizontal?:Strip[][];
  private vertical?:Strip[][];
  constructor(private pieces:BufferGeometry[], private cx=0) {}

  private index(over:boolean){
    const rows:Strip[][]=[];
    for(const g of this.pieces){
      const p=g.attributes.position, triangles=g.index!.array;
      const cuts:number[][]=[];
      for(let i=0;i<triangles.length;i+=3){
        const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
        if(this.cx&&(p.getX(a)+p.getX(b)+p.getX(c))*this.cx<0)continue;
        if(over&&Math.max(p.getY(a),p.getY(b),p.getY(c))<73)continue;
        const h=over?0:1, u=p.getComponent(a,h),w=p.getComponent(b,h),q=p.getComponent(c,h);
        const lo=Math.floor(Math.min(u,w,q)*2),hi=Math.floor(Math.max(u,w,q)*2);
        for(let j=lo;j<=hi;j++)(cuts[j+40]??=[]).push(i);
      }
      cuts.forEach((faces,i)=>(rows[i]??=[]).push({g,faces}));
    }
    return rows;
  }

  private hit(h:number, angle:number, offset:number, lift:number, over=false):Pin|undefined {
    const rows=over?(this.vertical??=this.index(true)):(this.horizontal??=this.index(false));
    const strips=rows[Math.floor(h*2)+40];
    if(!strips)return;
    const cs=Math.cos(angle), sn=Math.sin(angle), centre=over?74:this.cx;
    const axis=over?0:1, across=1-axis, u=offset+centre*cs;
    let depth=-Infinity, panel:BufferGeometry|undefined, face=0, beta=0, gamma=0;
    for(const {g,faces} of strips){
      const p=g.attributes.position, ix=g.index!.array;
      for(const i of faces){
        const a=ix[i],b=ix[i+1],c=ix[i+2];
        const ay=p.getComponent(a,axis)-h,by=p.getComponent(b,axis)-h,cy=p.getComponent(c,axis)-h;
        if(Math.min(ay,by,cy)>0||Math.max(ay,by,cy)<0)continue;
        const x0=p.getComponent(a,across),x1=p.getComponent(b,across),x2=p.getComponent(c,across);
        const z0=p.getZ(a),z1=p.getZ(b),z2=p.getZ(c);
        const ax=x0*cs-z0*sn-u,bx=x1*cs-z1*sn-u,cx=x2*cs-z2*sn-u;
        if(Math.min(ax,bx,cx)>.00001||Math.max(ax,bx,cx)<-.00001)continue;
        const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
        if(Math.abs(det)<1e-10)continue;
        const s=(ay*cx-ax*cy)/det,t=(ax*by-ay*bx)/det;
        if(s<-.00001||t<-.00001||s+t>1.00001)continue;
        const d=sn*(x0+(x1-x0)*s+(x2-x0)*t-centre)+cs*(z0+(z1-z0)*s+(z2-z0)*t);
        if(d<=depth||d<0)continue;
        depth=d;panel=g;face=i;beta=s;gamma=t;
      }
    }
    if(!panel)return;
    const x=centre+offset*cs+sn*(depth+lift),z=cs*(depth+lift)-offset*sn;
    return Object.assign(over?v(h,x,z):v(x,h,z),{weights:weights(panel,face,beta,gamma)});
  }

  front(x:number,y:number,lift=0,back=false):Pin {
    const a=back?Math.PI:0, dx=(x-this.cx)*(back?-1:1);
    // At a shirt opening, seat the edge on the nearest intact facing.
    for(const dy of [0,-.14,.14,-.36,.36]){
      const p=this.hit(y+dy,a,dx,lift);
      if(p)return p.setY(y);
    }
    for(let i=1;i<=8;i++){
      const p=this.hit(y,a,dx*(1-.1*i),lift);
      if(p)return p;
    }
    throw Error('Missing garment at '+[x,y]);
  }

  wrap(angle:number,y:number,lift=0):Pin {
    for(const dy of [0,-.14,.14,-.38,.38,-.72,.72]){
      const p=this.hit(y+dy,angle,0,lift);
      if(p)return p.setY(y);
    }
    throw Error('Missing section at '+[angle,y]);
  }

  shoulder(x:number,angle:number,lift=0):Pin {
    for(const dx of [0,.15,-.15,.36,-.36,.8,-.8]){
      const p=this.hit(x+dx,angle,0,lift,true);
      if(p)return p.setX(x);
    }
    throw Error('Missing shoulder at '+[x,angle]);
  }
}

export function clothing(k:Kit){
  const pieces:BufferGeometry[]=[];
  for(const [name,part] of k.garments){
    if((!name.startsWith('Left ')&&!name.startsWith('Right '))||/ leg gear \/ (tights|lining)$/.test(name))
      pieces.push(part.geometry);
  }
  return new Surface(pieces);
}
