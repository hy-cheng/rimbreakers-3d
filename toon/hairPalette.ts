import {Mesh, Vector3, type Object3D} from 'three';

const size=8,levels=40;
// Closer pigments than this read as a ramp rather than separate tones.
const spacing=.1;
// Hue counts for more than value, so charcoal never turns into deep green.
// paint.ts undoes the same weighting.
const chroma=1.8;

// How far a tone sits from the straight mix of two chosen pigments.
const along=new Vector3(),from=new Vector3();
function offRamp(t:Vector3,a:Vector3,b:Vector3){
  along.subVectors(b,a);
  const k=from.subVectors(t,a).dot(along)/along.lengthSq();
  return k<=0||k>=1?Infinity:from.addScaledVector(along,-k).length();
}

// Choose the flat pigments of one head from the area each painted colour
// covers. The largest leads. The rest favour both area and contrast, so a
// small dyed tip or clip keeps its own colour beside the main hair. Values
// are cube roots of linear colour, which spaces dark and pale hair evenly.
export function hairPalette(head?:Object3D):Vector3[] {
  const bins=new Map<string,{area:number;tone:Vector3}>();
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),tone=new Vector3();
  head?.traverse(o=>{
    if(!(o instanceof Mesh))return;
    const {position:p,color,headArt:art}=o.geometry.attributes,index=o.geometry.index;
    if(!p||!color||!art||!index)return;
    for(let j=0;j<index.count;j+=3){
      const i=index.getX(j),k=index.getX(j+1),l=index.getX(j+2);
      const tag=art.getZ(i);
      if(tag<=.002||tag>=.42||art.getY(i)>=.5)continue;
      a.fromBufferAttribute(p,i);
      const area=b.fromBufferAttribute(p,k).sub(a).cross(c.fromBufferAttribute(p,l).sub(a)).length();
      tone.fromBufferAttribute(color,i);
      tone.set(Math.cbrt(tone.x),Math.cbrt(tone.y),Math.cbrt(tone.z));
      const value=(tone.x+tone.y+tone.z)/3;
      tone.subScalar(value).multiplyScalar(chroma).addScalar(value);
      const key=[tone.x,tone.y,tone.z].map(v=>Math.round(v*levels)).join();
      const bin=bins.get(key);
      if(bin){bin.area+=area;bin.tone.addScaledVector(tone,area);}
      else bins.set(key,{area,tone:tone.clone().multiplyScalar(area)});
    }
  });
  const tones=[...bins.values()].filter(q=>q.area>0);
  for(const q of tones)q.tone.divideScalar(q.area);
  const total=tones.reduce((n,q)=>n+q.area,0);
  const chosen:Vector3[]=[];
  while(chosen.length<size){
    let best:Vector3|undefined,score=0;
    for(const {area,tone:t} of tones){
      const apart=Math.min(...chosen.map(q=>q.distanceTo(t)),.5);
      if(apart<spacing)continue;
      // A painted ramp passes through every shade between its two ends. Take
      // one of those only when it is a real flat area of the haircut.
      if(area<.1*total&&chosen.some((a,i)=>chosen.some((b,j)=>j>i&&offRamp(t,a,b)<.05)))continue;
      const s=area**.4*(chosen.length?apart:area);
      if(s>score){score=s;best=t;}
    }
    if(!best)break;
    chosen.push(best);
  }
  // The shader has a fixed count. Park unused slots out of reach of any tone.
  if(!chosen.length)chosen.push(new Vector3(.5,.5,.5));
  while(chosen.length<size)chosen.push(new Vector3(9,9,9));
  return chosen;
}
