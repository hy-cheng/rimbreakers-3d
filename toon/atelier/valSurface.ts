import { add, clamp, cross, mix, scale, sub, unit, type Point } from '../heads/mesh';
import cage from './valHead.json';

// Val's control cage is a fitted derivative of Blender Studio's CC0 Human
// Base Meshes v1.4.1, GEO-body_female_realistic (head only).
// https://download.blender.org/demo/asset-bundles/human-base-meshes/
// Positive X half in 1/10000 bind units. The jaw, bridge, orbits, ears and
// vault were fitted in 3D. The oral and orbital cavities are closed under
// the animated features. The underside terminates inside the neck.
function head() {
  const points:Point[]=cage.points.map(([x,y,z])=>[x/10000,y/10000,z/10000]);
  const mirror=points.map(([x,y,z],i)=>x===0?i:points.push([-x,y,z])-1);
  const faces=cage.faces.concat(cage.faces.map(face=>face.map(i=>mirror[i]).reverse()));
  return {points,faces};
}

// One Catmull-Clark step, with shared edge vertices even at the midline.
function refine({points,faces}:ReturnType<typeof head>) {
  const next=points.slice(), sums:Point[]=points.map(()=>[0,0,0]);
  const degree=new Uint16Array(points.length);
  const edges=new Map<number,number>(), quads:number[][]=[];
  for(const face of faces) {
    const n=face.length;
    const centre=scale(face.reduce<Point>((p,i)=>add(p,points[i]),[0,0,0]),1/n);
    const middle=next.push(centre)-1;
    const rim=face.map((a,j)=>{
      const b=face[(j+1)%n], key=Math.min(a,b)*points.length+Math.max(a,b);
      // The sum of incident face centres and adjacent control points.
      sums[a]=add(sums[a],add(centre,points[b]));
      degree[a]++;
      const first=edges.get(key);
      if(first!==undefined) {
        next[first]=scale(add(next[first],centre),.25);
        return first;
      }
      const edge=next.push(add(centre,add(points[a],points[b])))-1;
      edges.set(key,edge);
      return edge;
    });
    face.forEach((a,j)=>quads.push([a,rim[j],middle,rim[(j+n-1)%n]]));
  }
  points.forEach((p,i)=>{
    const n=degree[i];
    next[i]=add(scale(p,1-2/n),scale(sums[i],1/(n*n)));
  });
  return {points:next,faces:quads};
}

// Project the actual cheek and brow triangles once. Every lash, eyelid,
// expression and lip samples the same surface, independent of the camera.
function relief(points:Point[],index:number[]) {
  // Continue the same projection up the forehead for headbands, face
  // paint and glasses. Keep row zero on the original eye sampling grid.
  const rate=40,width=221,height=641,above=320;
  const h=new Float32Array(width*height);
  for(let k=0;k<index.length;k+=3){
    const a=points[index[k]],b=points[index[k+1]],c=points[index[k+2]];
    if(Math.max(a[0],b[0],c[0])<0||Math.max(a[2],b[2],c[2])<1)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1];
    const det=dx*ey-dy*ex;
    if(det<1e-9)continue;
    const left=Math.max(0,Math.ceil(rate*Math.min(a[0],b[0],c[0])));
    const right=Math.min(width-1,Math.floor(rate*Math.max(a[0],b[0],c[0])));
    const top=Math.max(-above,Math.ceil(-rate*Math.max(a[1],b[1],c[1])));
    const bottom=Math.min(height-1-above,Math.floor(-rate*Math.min(a[1],b[1],c[1])));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const u=x/rate-a[0],v=-y/rate-a[1];
      const r=(u*ey-v*ex)/det,s=(v*dx-u*dy)/det;
      if(r< -1e-6||s< -1e-6||r+s>1.000001)continue;
      const i=(y+above)*width+x;
      h[i]=Math.max(h[i],a[2]+r*(b[2]-a[2])+s*(c[2]-a[2]));
    }
  }
  return (x:number,y:number)=>{
    const u=clamp(Math.abs(x)*rate,0,width-1.001),v=clamp(-y*rate,-above,height-above-1.001);
    const i=Math.floor(u),j=Math.floor(v),a=(j+above)*width+i,b=a+width;
    return mix(mix(h[a],h[a+1],u-i),mix(h[b],h[b+1],u-i),v-j);
  };
}

// Measure the same skull for fitted caps and mask returns. A slice
// intersects the edges of the actual surface, including the nape.
function sections(points:Point[],index:number[]) {
  let low=Infinity,high=-Infinity;
  for(const [,y] of points){low=Math.min(low,y);high=Math.max(high,y);}
  const count=52,step=(high-low)/count;
  const cuts=Array.from({length:count+1},(_,i)=>[low+i*step,0,-Infinity,Infinity]);
  for(let i=0;i<index.length;i++){
    const a=points[index[i]],b=points[index[i%3===2?i-2:i+1]];
    if(b[1]<=a[1])continue;
    const first=Math.max(0,Math.ceil((a[1]-low)/step-1e-7));
    const last=Math.min(count,Math.floor((b[1]-low)/step+1e-7));
    for(let j=first;j<=last;j++){
      const cut=cuts[j],t=clamp((cut[0]-a[1])/(b[1]-a[1]));
      const x=mix(a[0],b[0],t),z=mix(a[2],b[2],t);
      cut[1]=Math.max(cut[1],Math.abs(x));
      cut[2]=Math.max(cut[2],z);
      cut[3]=Math.min(cut[3],z);
    }
  }
  return cuts;
}

function fit() {
  const {points,faces}=refine(head()),index:number[]=[];
  const normals:Point[]=points.map(()=>[0,0,0]);
  for(const [a,b,c,d] of faces){
    index.push(a,b,c,a,c,d);
    const normal=cross(sub(points[c],points[a]),sub(points[d],points[b]));
    for(const i of [a,b,c,d])normals[i]=add(normals[i],normal);
  }
  return {points,index,normals:normals.map(n=>unit(n)),depth:relief(points,index),cuts:sections(points,index)};
}

let fitted:ReturnType<typeof fit>|undefined;
export function valSurface(){return fitted??=fit();}
