import {BufferAttribute, type BufferGeometry, Mesh, type Object3D} from 'three';
import {greenhouse} from '../greenhouse/active';

// Address the two original triangles by their corners, even where a seam
// duplicates a vertex, the atlas wraps, or a fitted panel reordered its IDs.
export interface Patch {
  start:number;
  width:number;
  height:number;
  layout:'cloth'|'hair'|'reverse';
  cap?:boolean;
}
const corners={
  cloth:[0,1,5,2],   // A–D diagonal in the tailor, B–C in both hair layouts
  hair:[0,1,2,4],
  reverse:[0,2,1,5],
};

function courtIndex(g:BufferGeometry,patches:Patch[],shoe:boolean) {
  const input=g.index!.array, out=input.slice();
  const {position,normal,color,uv,skinWeight,skinIndex,headArt,lockFlow}=g.attributes;
  const p=position.array,n=normal.array,c=color.array;
  const tex=uv?.array,w=skinWeight?.array,b=skinIndex?.array;
  const hair=!!headArt;
  // Bind space is 100 units high. At the nearest switching distance
  // an error of .06 units is less than a fifth of a pixel.
  // The study's coarser weave has a maximum bind-space error of .068
  // on locks and fabric, just over .2 px at the 310 px switch.
  const tolerance=shoe?.065:greenhouse?.068:hair?.048:.044;
  const limit=tolerance*tolerance;
  function smooth(i:number,j:number,k:number) {
    const a=i*3,m=j*3,z=k*3;
    // All heel, toe and edge pressure points survive a planted or rolled foot.
    if(shoe&&p[m+1]<=1.65)return false;
    const x=p[z]-p[a],y=p[z+1]-p[a+1],d=p[z+2]-p[a+2];
    const u=p[m]-p[a],v=p[m+1]-p[a+1],r=p[m+2]-p[a+2];
    const length=x*x+y*y+d*d;
    const t=length<1e-10?.5:(u*x+v*y+r*d)/length;
    if(t<0||t>1||((u-x*t)**2+(v-y*t)**2+(r-d*t)**2)>limit)return false;
    // Preserve a hard fold or a painted line even on a straight surface.
    for(let l=0;l<3;l++){
      if(Math.abs(n[m+l]-n[a+l]-(n[z+l]-n[a+l])*t)>.26||
         Math.abs(c[m+l]-c[a+l]-(c[z+l]-c[a+l])*t)>.095)return false;
    }
    if(headArt)for(let l=0;l<3;l++){
      const art=headArt.array;
      if(Math.abs(art[m+l]-art[a+l]-(art[z+l]-art[a+l])*t)>.22)return false;
    }
    if(lockFlow)for(let l=0;l<4;l++){
      const flow=lockFlow.array;
      // Allow a narrow change of gloss in the lower detail index. Lock
      // identity and per-braid pigment must remain exact.
      const gloss=l===2&&flow[4*j+3]>0;
      if(Math.abs(flow[4*j+l]-flow[4*i+l]-(flow[4*k+l]-flow[4*i+l])*t)>(gloss?43:12))return false;
    }
    if(tex)for(let l=0;l<2;l++)
      if(Math.abs(tex[2*j+l]-tex[2*i+l]-(tex[2*k+l]-tex[2*i+l])*t)>.004)return false;
    if(w&&b)for(let l=0;l<4;l++){
      const a=i*4+l,m=j*4+l,z=k*4+l;
      if(Math.abs(w[m]-w[a]-(w[z]-w[a])*t)>.04||
        (w[m]>.04&&((b[m]!==b[a]&&w[a]>.04)||(b[m]!==b[z]&&w[z]>.04))))return false;
    }
    return true;
  }

  // Remove a sample only along an entire connected strip. Never bridge
  // two swatches or punch a T junction into the middle of a curved lock.
  function strip(at:number,count:number,stride:number,next:number,a:number,b:number,c:number,d:number){
    for(let i=0;i<count;i++,at+=stride){
      const j=at+next;
      const m=input[at+b],n=input[at+d];
      if(m!==input[j+a]||n!==input[j+c]||
        !smooth(input[at+a],m,input[j+b])||!smooth(input[at+c],n,input[j+d]))return false;
    }
    return true;
  }
  let source=0,write=0;
  for(const {start,width,height,layout,cap} of patches) {
    const [a,b,c,d]=corners[layout], row=6*width;
    const end=start+row*height;
    if(start<source||end>input.length||!width||!height)continue;
    const xs=[0],ys=[0];
    for(let i=0;i<width;){
      i+=!cap&&i+1<width&&strip(start+6*i,height,row,6,a,b,c,d)?2:1;
      xs.push(i);
    }
    for(let i=0;i<height;){
      i+=i+1<height&&strip(start+row*i,width,6,row,a,c,b,d)?2:1;
      ys.push(i);
    }
    if(xs.length>width&&ys.length>height)continue;
    // Non-grid details between two patches (embroidery, trim, caps)
    // use exactly their original indices.
    out.set(input.subarray(source,start),write);
    write+=start-source;
    for(let y=1;y<ys.length;y++)for(let x=1;x<xs.length;x++){
      const lo=start+ys[y-1]*row,hi=start+(ys[y]-1)*row;
      const left=xs[x-1]*6,right=(xs[x]-1)*6;
      const A=input[lo+left+a],B=input[lo+right+b],C=input[hi+left+c],D=input[hi+right+d];
      if(layout==='cloth'){
        out[write++]=A;out[write++]=B;out[write++]=D;out[write++]=A;out[write++]=D;out[write++]=C;
      }else{
        out[write++]=A;out[write++]=layout==='hair'?B:C;out[write++]=layout==='hair'?C:B;
        out[write++]=B;out[write++]=layout==='hair'?D:C;out[write++]=layout==='hair'?C:D;
      }
    }
    source=end;
  }
  if(!source)return;
  out.set(input.subarray(source),write);
  return out.subarray(0,write+input.length-source);
}

// Install before the first render, after all fittings. The fill and outline
// share one geometry and one element buffer. A camera change selects a range,
// never reuploads the skin or rebuilds the model.
export function courtDetail(root:Object3D) {
  const entries=new Map<BufferGeometry,number>();
  root.traverse(mesh=>{
    if(!(mesh instanceof Mesh))return;
    const g=mesh.geometry as BufferGeometry;
    const patches:Patch[]|undefined=g.userData.patches;
    if(!g.index||!patches?.length||entries.has(g)||g.index.count<480||
      g.drawRange.start!==0||g.drawRange.count!==Infinity||g.groups.length)return;
    const full=g.index.array;
    const court=courtIndex(g,patches,mesh.name.endsWith(' / shoe'));
    if(!court||court.length>=full.length*.96)return;
    const combined=new (full instanceof Uint32Array?Uint32Array:Uint16Array)(full.length+court.length);
    combined.set(full);
    combined.set(court,full.length);
    g.setIndex(new BufferAttribute(combined,1));
    g.setDrawRange(0,full.length);
    entries.set(g,full.length);
  });
  let small=false;
  return (height:number)=>{
    const next=height>0&&height<(small?310:264);
    if(small===next)return;
    small=next;
    for(const [g,count] of entries)g.setDrawRange(small?count:0,small?g.index!.count-count:count);
  };
}
