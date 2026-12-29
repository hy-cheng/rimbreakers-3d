import {BufferAttribute,DynamicDrawUsage,Euler,Matrix4,type Mesh} from 'three';
import type {Air,Impulse} from '../heads/strands';

type Drop={pivot:[number,number,number];start:number;end:number};
const still:Impulse=[0,0,0,0];

// The face, outline and pendants can share a mesh. Retain a pending blink
// or gaze upload and avoid growing the range list while off screen.
function mark(buffer:BufferAttribute,start:number,count:number){
  for(const range of buffer.updateRanges){
    if(range.start<=start&&range.start+range.count>=start+count)return;
  }
  buffer.addUpdateRange(start,count);
}

// Rotate a rigid drop and its ink from the fixed stud. Longer drops trail
// a cut for longer, using the same two sampled impulses as the hair.
export function jewelry(pieces:Mesh[]){
  const groups=pieces.flatMap(({geometry:g})=>{
    const ranges:Drop[]=g.userData.pendants??[];
    if(!ranges.length)return [];
    const p=g.getAttribute('position'),n=g.getAttribute('normal');
    if(!(p instanceof BufferAttribute&&n instanceof BufferAttribute))return [];
    p.setUsage(DynamicDrawUsage);
    n.setUsage(DynamicDrawUsage);
    const drops=ranges.map(({pivot,start,end})=>{
      const rest=p.array.slice(start,end),normals=n.array.slice(start,end);
      let length=0;
      for(let i=1;i<rest.length;i+=3)length=Math.max(length,pivot[1]-rest[i]);
      const lag=Math.min(.72,.18+.15*length);
      return {pivot,start,rest,normals,lag,x:0,y:0,z:0};
    });
    return [{drops,p,n,version:p.version}];
  });
  if(!groups.length)return;
  const matrix=new Matrix4(),angle=new Euler();
  return (time:number,speed:number,turn:number,pitch:number,air?:Air)=>{
    const [x,y,z,spin]=air?.near??still,[fx,fy,fz,twist]=air?.far??still;
    const lean=.064*Math.tanh(turn*.64);
    for(const group of groups){
      const {p,n,drops}=group;
      // Expression updates can restore the face position buffer through
      // the second hoop even when the pose itself has not changed.
      const reset=group.version!==p.version;
      let moved=false;
      for(const drop of drops){
        const {pivot:[ox,oy,oz],start,rest,normals,lag}=drop;
        const side=Math.sign(ox),sway=Math.sin(11*time+side*.38-lag*.52)*speed;
        const rx=.19*speed-.236*(z+lag*(fz-z))-.46*pitch;
        const ry=.173*(spin+lag*(twist-spin))+.063*sway;
        const rz=.257*(x+lag*(fx-x))+.081*sway+lean+.053*side*(y+lag*(fy-y));
        const changed=rx!==drop.x||ry!==drop.y||rz!==drop.z;
        if(!changed&&!reset)continue;
        drop.x=rx;drop.y=ry;drop.z=rz;
        if(rx===0&&ry===0&&rz===0){
          p.array.set(rest,start);
          if(changed)n.array.set(normals,start);
        }else{
          const e=matrix.makeRotationFromEuler(angle.set(rx,ry,rz,'YXZ')).elements;
          for(let i=0;i<rest.length;i+=3){
            const u=rest[i]-ox,v=rest[i+1]-oy,w=rest[i+2]-oz,j=start+i;
            p.array[j]=ox+e[0]*u+e[4]*v+e[8]*w;
            p.array[j+1]=oy+e[1]*u+e[5]*v+e[9]*w;
            p.array[j+2]=oz+e[2]*u+e[6]*v+e[10]*w;
            if(!changed)continue;
            const a=normals[i],b=normals[i+1],c=normals[i+2];
            n.array[j]=e[0]*a+e[4]*b+e[8]*c;
            n.array[j+1]=e[1]*a+e[5]*b+e[9]*c;
            n.array[j+2]=e[2]*a+e[6]*b+e[10]*c;
          }
        }
        mark(p,start,rest.length);
        if(changed){
          mark(n,start,rest.length);
          moved=true;
        }
      }
      if(moved||reset)p.needsUpdate=true;
      if(moved)n.needsUpdate=true;
      group.version=p.version;
    }
  };
}

// Find the raised centre ridge on this particular portrait, ignoring ink,
// beard, hair and eyes. Masked faces without skin receive no painted glint.
export function noseHeight(pieces:Mesh[]){
  let height=-3.79,depth=0;
  for(const {geometry:g,name} of pieces){
    if(!name.endsWith('face'))continue;
    const p=g.getAttribute('position'),art=g.getAttribute('headArt');
    if(!art)continue;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y< -4.55||y> -2.96||Math.abs(p.getX(i))>.19||art.getY(i)<.9)continue;
      if(p.getZ(i)>depth){height=y+.09;depth=p.getZ(i);}
    }
  }
  return height;
}
