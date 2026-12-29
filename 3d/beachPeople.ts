import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D,
} from 'three';
import type { Artwork } from './arenaFans';

// Walkers, gym members, seated locals and players from the adjacent pickup
// games. These are not spectators and don't cheer on the active possession.
const locals=[
  [73,7,294,329], [489,2,673,331], [858,4,1035,331], [1219,1,1454,332],
  [94,341,312,676], [482,346,666,675], [836,346,1064,676], [1247,345,1460,675],
  [52,691,336,1021], [416,702,774,1014], [811,684,1077,1020], [1196,684,1489,1020],
];
const lifters=[
  [184,3,614,507], [832,103,1390,483], [252,509,529,1017], [860,530,1337,1018],
];

type Local={ pose:number; x:number; y:number; z:number; h:number; flip:boolean; light:number };

export class BeachPeople {
  private readonly rows=new Map<Object3D,Local[]>();
  constructor(private readonly sheet:'musclebeach-locals'|'musclebeach-lifters') {}

  add(parent:Object3D,pose:number,x:number,z:number,h:number,flip=false,y=-.036,light=.84) {
    const row=this.rows.get(parent)??[];
    row.push({pose,x,y,z,h,flip,light});
    this.rows.set(parent,row);
  }

  mount(art:Artwork) {
    // Bounds in the 1536 x 1024 source paintings. Both runtime atlases
    // preserve that aspect ratio, independent of the packed resolution.
    const poses=this.sheet==='musclebeach-lifters'?lifters:locals;
    for(const [parent,row] of this.rows){
      const xyz:number[]=[],uv:number[]=[],width:number[]=[],rgb:number[]=[],indices:number[]=[];
      for(const {pose,x,y,z,h,flip,light} of row){
        const [l,t,r,b]=poses[pose],w=h*(r-l)/(b-t),k=xyz.length/3;
        for(const [a,d] of [[0,0],[1,0],[1,1],[0,1]]){
          xyz.push(x,y+d*h,z);
          width.push(w*(a-.5));
          rgb.push(light,light,light);
          uv.push((a!==Number(flip)?r:l)/1536,1-(d?t:b)/1024);
        }
        indices.push(k,k+1,k+2,k,k+2,k+3);
      }
      const g=new BufferGeometry();
      g.setAttribute('position',new Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new Float32BufferAttribute(uv,2));
      g.setAttribute('across',new Float32BufferAttribute(width,1));
      g.setAttribute('color',new Float32BufferAttribute(rgb,3));
      g.setIndex(indices);
      g.computeBoundingSphere();
      g.boundingSphere!.radius+=1.4;
      const m=new MeshBasicMaterial({
        map:art.get(this.sheet),vertexColors:true,toneMapped:false,
        side:DoubleSide,alphaTest:.45,alphaToCoverage:true,
      });
      m.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float across;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          vec3 eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
          vec2 ray=eye.xz-position.xz;
          vec3 transformed=position;
          transformed.xz+=vec2(ray.y,-ray.x)*(across/max(.001,length(ray)));
        `);
      };
      const mesh=new Mesh(g,m);
      mesh.name=this.sheet==='musclebeach-lifters'?'Weightlifting sprites':'Promenade locals';
      parent.add(mesh);
    }
  }
}
