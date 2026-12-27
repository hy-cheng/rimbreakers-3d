import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, type Object3D, SRGBColorSpace, type Texture, Vector3,
} from 'three';

export type P = [number,number,number];
type Paper = CanvasRenderingContext2D;
const tau = 2*Math.PI;

export function paper(w:number,h:number) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d')!;
}

export function texture(c:Paper) {
  const map=new CanvasTexture(c.canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function wash(c:Paper,x:number,y:number,w:number,h:number,color:string) {
  c.save(); c.translate(x,y); c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
}

// Combine static paint by camera cutaway plane. The highlights are baked
// into the facets to keep the cool street and warm windows independent.
export class Lot {
  xyz:number[]=[];
  rgb:number[]=[];
  uv:number[]=[];
  indices:number[]=[];
  tint=new Color();

  face(a:P,b:P,c:P,d:P,color:number,value=1,u=0,v=1,top=0,bottom=1) {
    const k=this.xyz.length/3;
    this.xyz.push(...a,...b,...c,...d);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
    this.uv.push(u,1-bottom,v,1-bottom,v,1-top,u,1-top);
    this.tint.setHex(color).multiplyScalar(value);
    for(let i=0;i<4;i++) this.tint.toArray(this.rgb,this.rgb.length);
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,r=z-d/2;
    this.face([a,l,f],[b,l,f],[b,t,f],[a,t,f],color);
    this.face([a,l,r],[b,l,r],[b,t,r],[a,t,r],color,.58);
    this.face([a,l,r],[a,l,f],[a,t,f],[a,t,r],color,.78);
    this.face([b,l,r],[b,l,f],[b,t,f],[b,t,r],color,.46);
    this.face([a,t,r],[b,t,r],[b,t,f],[a,t,f],color,1.38);
    this.face([a,l,r],[b,l,r],[b,l,f],[a,l,f],color,.32);
  }

  pipe(a:P,b:P,r:number,color:number,end=r,n=7) {
    const axis=new Vector3(...b).sub(new Vector3(...a)).normalize();
    const u=(Math.abs(axis.y)>.95?new Vector3(1,0,0):new Vector3(0,1,0)).cross(axis).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const p=(o:P,s:number,i:number):P=>{
      const h=s*Math.cos(i*tau/n),k=s*Math.sin(i*tau/n);
      return [o[0]+h*u.x+k*v.x,o[1]+h*u.y+k*v.y,o[2]+h*u.z+k*v.z];
    };
    for(let i=0;i<n;i++){
      this.face(p(a,r,i),p(a,r,i+1),p(b,end,i+1),p(b,end,i),color,
        [.48,.35,.65,1,1.6,1,.7][Math.floor(7*i/n)]);
      this.face(b,p(b,end,i),p(b,end,i+1),b,color,1.26);
    }
  }

  mount(root:Object3D,name:string,map?:Texture,blend=false) {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3));
    if(map) g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,map:map??null,
      transparent:blend,depthWrite:!blend,alphaTest:map && !blend ? .4 : 0}));
    mesh.material.forceSinglePass=true;
    mesh.name='Night Store / '+name;
    root.add(mesh);
    return mesh;
  }
}
