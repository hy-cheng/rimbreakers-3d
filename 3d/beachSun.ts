import { Float32BufferAttribute, Mesh, MeshBasicMaterial, NoColorSpace, type Object3D, type Texture } from 'three';
import { Paint } from './platformMesh';
import { scenicMap } from './scenicMap';

const receivers=new WeakSet<Texture>();

export class Ground extends Paint {
  override mount(parent:Object3D,name:string,map:Texture) {
    receivers.add(map);
    super.mount(parent,name,map);
  }
}

// The playable court has its own lighting. Bake one soft outdoor shadow layer
// for the surrounding decks and paths when the scene is built. Project the
// same geometry the artist placed, so the shadows of the palms, dumbbells
// and rails stay put even while the near banks cut away.
export function beachSun(root:Object3D) {
  const floors:{mesh:Mesh;material:MeshBasicMaterial}[]=[];
  root.updateWorldMatrix(true,true);
  const mask=scenicMap(2048,1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,2048,1024);
    c.fillStyle='#000';
    c.scale(2048/112,1024/56);c.translate(56,20);
    root.traverse(mesh=>{
      if(!(mesh instanceof Mesh)||!(mesh.material instanceof MeshBasicMaterial))return;
      if(mesh.material.map){
        if(receivers.has(mesh.material.map))floors.push({mesh,material:mesh.material});
        return;
      }
      // Untinted alpha cards and the distant backdrop never cast solid rectangles.
      const a=mesh.geometry.attributes.position,e=mesh.matrixWorld.elements;
      const x=[0,0,0,0],z=[0,0,0,0];
      for(let i=0;i<a.count;i+=4){
        let top=0;
        for(let j=0;j<4;j++){
          const u=a.getX(i+j),y=a.getY(i+j)+e[13],v=a.getZ(i+j);
          x[j]=e[12]+e[0]*u+e[8]*v+.52*y;
          z[j]=e[14]+e[2]*u+e[10]*v-.4*y;
          top=Math.max(top,y);
        }
        if(top<.26||Math.abs(x[0])>60||z[0]>38||z[0]<-23)continue;
        c.beginPath();c.moveTo(x[0],z[0]);c.lineTo(x[1],z[1]);
        c.lineTo(x[2],z[2]);c.lineTo(x[3],z[3]);c.closePath();c.fill();
      }
    });
  });
  mask.colorSpace=NoColorSpace;
  mask.channel=1;
  for(const {mesh:floor,material} of floors){
    const e=floor.matrixWorld.elements,a=floor.geometry.attributes.position;
    const uv=new Float32Array(a.count*2);
    for(let i=0;i<a.count;i++){
      const u=a.getX(i),v=a.getZ(i);
      uv[i*2]=(56+e[12]+e[0]*u+e[8]*v)/112;
      uv[i*2+1]=(36-e[14]-e[2]*u-e[10]*v)/56;
    }
    floor.geometry.setAttribute('uv1',new Float32BufferAttribute(uv,2));
    material.aoMap=mask;
    material.aoMapIntensity=.49;
  }
}
