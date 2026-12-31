import {DataTexture, LinearFilter, Mesh, RedFormat, UnsignedByteType, type BufferGeometry, type Group} from 'three';

// The fringe, fitted locks and hat bill share head space before posing.
// Depth keeps curls behind the head from casting over the forehead.
const width=144,height=96,scale=12;
function project(g:BufferGeometry,depth:Uint8Array){
  const p=g.getAttribute('position'),art=g.getAttribute('headArt');
  const index=g.index?.array;
  if(!index||!art)return;
  const xyz=p.array,material=art.array;
  for(let k=0;k<index.length;k+=3){
    const a=index[k]*3,b=index[k+1]*3,c=index[k+2]*3;
    // Skip bright metal rims and lenses, which sit ahead of the brow.
    if(material[a+2]>.52&&material[b+2]>.52&&material[c+2]>.52)continue;
    if(material[a+2]<=0&&material[b+2]<=0&&material[c+2]<=0)continue;
    const za=xyz[a+2],zb=xyz[b+2],zc=xyz[c+2];
    if(za<1&&zb<1&&zc<1)continue;
    const ya=xyz[a+1],yb=xyz[b+1],yc=xyz[c+1];
    if(ya< -1.8&&yb< -1.8&&yc< -1.8)continue;
    const ax=xyz[a]*scale+width/2-.5,ay=(ya+2)*scale-.5;
    const bx=xyz[b]*scale+width/2-.5,by=(yb+2)*scale-.5;
    const cx=xyz[c]*scale+width/2-.5,cy=(yc+2)*scale-.5;
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));
    const right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const low=Math.max(0,Math.ceil(Math.min(ay,by,cy)));
    const high=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    if(left>right||low>high)continue;
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(Math.abs(area)<1e-6)continue;
    for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      const u=((i-ax)*(cy-ay)-(j-ay)*(cx-ax))/area;
      const v=((j-ay)*(bx-ax)-(i-ax)*(by-ay))/area;
      if(u< -1e-5||v< -1e-5||u+v>1.00001)continue;
      const z=za+(zb-za)*u+(zc-za)*v,n=j*width+i;
      depth[n]=Math.max(depth[n],Math.min(255,Math.round(z*25.5)));
    }
  }
}

// Both court head builders mount the portrait first, then the hair pieces.
// Exclude the portrait so brows, eyelids and wrinkles cannot self-shadow.
export function hairDepth(head:Group){
  const data=new Uint8Array(width*height);
  for(const piece of head.children.slice(1))if(piece instanceof Mesh)project(piece.geometry,data);
  const t=new DataTexture(data,width,height,RedFormat,UnsignedByteType);
  t.name=head.name+' / hair relief';
  t.minFilter=t.magFilter=LinearFilter;
  t.needsUpdate=true;
  return t;
}

// The luminance that covers most of the haircut. Painted ramps are stepped
// around it, so a character's main hair colour keeps its exact value.
export function hairPigment(head:Group){
  const bins=new Float32Array(64),sums=new Float32Array(64);
  for(const piece of head.children)piece.traverse(o=>{
    if(!(o instanceof Mesh))return;
    const c=o.geometry.getAttribute('color'),art=o.geometry.getAttribute('headArt');
    if(!c||!art)return;
    for(let i=0;i<c.count;i++){
      const tag=art.getZ(i);
      if(tag<.05||tag>.42||art.getX(i)>.4||art.getY(i)>=.5)continue;
      const y=.3*c.getX(i)+.59*c.getY(i)+.11*c.getZ(i)+.012;
      const k=Math.max(0,Math.min(63,Math.round(56+8*Math.log2(y))));
      bins[k]++;sums[k]+=y;
    }
  });
  const main=bins.indexOf(Math.max(...bins));
  return bins[main]?sums[main]/bins[main]:.2;
}
