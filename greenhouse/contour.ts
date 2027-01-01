import {BufferAttribute, BufferGeometry} from 'three';

// Eyes, brows and other flat ink are painted directly against the face.
// Their back sides cannot define its outer silhouette. Share the animated
// vertex buffers and omit only triangles entirely inside that artwork.
export function faceContour(source:BufferGeometry){
  const ink=source.getAttribute('headArt'),indices=source.index?.array;
  if(!ink||!indices)return source;
  const stroke=(i:number)=>ink.getX(i)>.99&&ink.getY(i)===0&&ink.getZ(i)<=0;
  const outline=indices.slice();
  let count=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(stroke(a)&&stroke(b)&&stroke(c))continue;
    outline[count++]=a;
    outline[count++]=b;
    outline[count++]=c;
  }
  if(count===0||count===indices.length)return source;
  const shell=new BufferGeometry();
  for(const name in source.attributes)shell.setAttribute(name,source.attributes[name]);
  shell.setIndex(new BufferAttribute(outline.subarray(0,count),1));
  source.addEventListener('dispose',()=>shell.dispose());
  return shell;
}
