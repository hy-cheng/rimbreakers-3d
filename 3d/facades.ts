import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  type Object3D, type Texture,
} from 'three';

type P = [number, number, number];
type Rect = [number, number, number, number];

// Static scenery, built once per block. Use a single set of vertex colours
// per draw to keep the many small returns and shaded reveals inexpensive.
export class Facades {
  private readonly xyz: number[] = [];
  private readonly rgb: number[] = [];
  private readonly uv: number[] = [];
  private readonly ix: number[] = [];
  private readonly c = new Color();

  quad(a:P,b:P,c:P,d:P,tint:number,light=1,rect?:Rect) {
    const i=this.xyz.length/3;
    this.xyz.push(...a,...b,...c,...d);
    this.ix.push(i,i+1,i+2,i,i+2,i+3);
    this.c.setHex(tint).multiplyScalar(light);
    for(let j=0;j<4;++j)this.c.toArray(this.rgb,this.rgb.length);
    if(rect) {
      const [l,t,r,u]=rect;
      this.uv.push(l,1-u,r,1-u,r,1-t,l,1-t);
    }
  }

  block(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,light=1){
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    this.quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],tint,light);
    this.quad([b,c,f],[a,c,f],[a,e,f],[b,e,f],tint,light*.65);
    this.quad([a,c,f],[a,c,g],[a,e,g],[a,e,f],tint,light*.52);
    this.quad([b,c,g],[b,c,f],[b,e,f],[b,e,g],tint,light*.77);
    this.quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],tint,light*1.32);
    this.quad([a,c,f],[b,c,f],[b,c,g],[a,c,g],tint,light*.41);
  }

  mount(parent:Object3D,name:string,map?:Texture) {
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    geometry.setAttribute('color',new Float32BufferAttribute(this.rgb,3));
    if(map)geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geometry.setIndex(this.ix);
    const material=new MeshBasicMaterial({map:map??null,vertexColors:true,toneMapped:false,side:DoubleSide});
    const mesh=new Mesh(geometry,material);
    mesh.name=name;
    parent.add(mesh);
    return mesh;
  }
}
