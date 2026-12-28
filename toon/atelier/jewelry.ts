import {BufferAttribute,Euler,Quaternion,Vector3,type Mesh} from 'three';
import type {Air} from '../heads/strands';

type Drop={pivot:[number,number,number];start:number;end:number};

// Animate the hoops and their highlights around each stud, sharing the
// existing buffers with the contour. Always sample from the original pose.
export function jewelry(pieces:Mesh[]){
  const pendants=pieces.flatMap(({geometry:g})=>{
    const ranges:Drop[]=g.userData.pendants??[];
    if(!ranges.length)return [];
    const p=g.getAttribute('position'),n=g.getAttribute('normal');
    if(!(p instanceof BufferAttribute&&n instanceof BufferAttribute))return [];
    return ranges.map(({pivot,start,end})=>({
      origin:new Vector3(...pivot),start,p,n,
      rest:p.array.slice(start,end),normals:n.array.slice(start,end)
    }));
  });
  if(!pendants.length)return;
  const q=new Quaternion(),angle=new Euler(),v=new Vector3();
  return (time:number,speed:number,turn:number,pitch:number,air?:Air)=>{
    const [x,y,z,spin]=air?.near??[0,0,0,0];
    for(const {origin,start,p,n,rest,normals} of pendants){
      const side=Math.sign(origin.x);
      const sway=Math.sin(11*time+side*.38)*speed;
      q.setFromEuler(angle.set(.16*speed-.17*z-.46*pitch,.11*spin+.05*sway,
        .17*x+.06*sway+.08*Math.tanh(turn*.2)+.04*side*y,'YXZ'));
      for(let i=0;i<rest.length;i+=3){
        const j=(start+i)/3;
        v.fromArray(rest,i).sub(origin).applyQuaternion(q).add(origin);
        if(q.w===1)p.setXYZ(j,rest[i],rest[i+1],rest[i+2]);
        else p.setXYZ(j,v.x,v.y,v.z);
        v.fromArray(normals,i).applyQuaternion(q);
        n.setXYZ(j,v.x,v.y,v.z);
      }
      // A culled mesh can carry dirty ranges across several samples.
      // Keep the expression upload queued on the shared face buffer.
      if(!p.updateRanges.some(r=>r.start===start&&r.count===rest.length))p.addUpdateRange(start,rest.length);
      if(!n.updateRanges.some(r=>r.start===start&&r.count===rest.length))n.addUpdateRange(start,rest.length);
      p.needsUpdate=n.needsUpdate=true;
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
