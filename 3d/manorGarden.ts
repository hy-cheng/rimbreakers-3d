import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, type MeshBasicMaterial, type Object3D,
} from 'three';
import { Paint, type Point } from './platformMesh';
import type { ManorMaterials } from './manorMaterials';

export const iron=0x17182d, stone=0x605f80, cap=0x8683a2, slate=0x3c3a55;

// The same canopy openings illuminate the ground, limbs and leaves. Work in
// the grove's local coordinates so the light stays put during a camera turn.
export function throughCanopy(mat:MeshBasicMaterial) {
  mat.onBeforeCompile=shader=>{
    const prefix='varying vec3 grove;\n';
    shader.vertexShader=prefix+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      grove = position;
    `);
    shader.fragmentShader=prefix+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p = grove.xz - grove.y * vec2(.61, -.37);
      float reach = smoothstep(15., 31., -grove.z);
      float dapple = sin(p.y*.68 + sin(p.x*1.8)) * sin(p.x*1.39 + p.y*.77);
      float gap = .5 + .5*cos(dot(p,vec2(.52,.25)) + dapple*.41);
      float spill = gap*gap*(.69+.31*dapple);
      diffuseColor.rgb *= mix(vec3(.94, .96, 1.13), vec3(1.53, 2.31, 3.03), spill);
      diffuseColor.rgb += vec3(.02,.083,.232) * reach * (.32+1.04*spill);
    `);
  };
}

function patch(p:Paint,x:number,y:number,z:number,w:number,d:number,light:number) {
  p.skin([x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d],0,0,1,1,light);
}

// A batch follows a single sight line. Lantern glass, its halo and the
// light on the stone disappear together when the camera crosses that bank.
export class Garden {
  readonly solid=new Paint();
  readonly foliage=new Paint();
  readonly flowers=new Paint();
  readonly paving=new Paint();
  private spill=new Paint();
  private shade=new Paint();
  private lights:number[]=[];

  path(x:number,z:number,w:number,d:number,y:number,farY=y,light=1) {
    this.paving.skin([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,farY,z-d/2],[x-w/2,farY,z-d/2],
      (x-w/2)/4,(z-d/2)/4,(x+w/2)/4,(z+d/2)/4,light);
  }

  shadow(x:number,y:number,z:number,w:number,d:number){
    patch(this.shade,x,y+.009,z,w,d,1);
  }

  pool(x:number,y:number,z:number,w:number,d:number,light=.57){
    patch(this.spill,x,y+.015,z,w,d,light);
  }

  lamp(x:number,y:number,z:number,h:number,pier=false,light=true) {
    const p=this.solid;
    if(pier) {
      p.box(x,y+h*.5,z,.46,h,.46,slate);
      p.box(x,y+.09,z,.58,.18,.58,stone);
      for(const b of [-.2,-.04]) p.box(x,y+h+b,z,.58,.08,.58,b===-.2?stone:cap);
      for(const s of [-1,1]){
        p.box(x+s*.178,y+h*.48,z+.237,.043,h*.57,.04,stone);
        p.box(x+.237,y+h*.48,z+s*.178,.04,h*.57,.043,stone);
      }
    } else {
      p.post(x,z,y,y+.16,.19,iron,.14);
      p.post(x,z,y+.16,y+h,.076,iron,.051);
      p.post(x,z,y+h-.18,y+h,.06,0x544253,.135);
    }
    const a=y+h;
    p.post(x,z,a,a+.064,.154,iron);
    p.post(x,z,a+.065,a+.52,.098,0xffd075,.171);
    p.post(x,z,a+.105,a+.45,.102,0xfff2be,.165);
    for(const u of [-1,1])for(const v of [-1,1]){
      p.rod([x+.075*u,a+.06,z+.075*v],[x+.13*u,a+.52,z+.13*v],.015,iron,.025,4);
    }
    p.post(x,z,a+.52,a+.57,.218,iron);
    p.post(x,z,a+.57,a+.74,.22,0x4a4157,.045);
    p.post(x,z,a+.74,a+.85,.046,0xb3895a,.004);
    this.lights.push(x,a+.32,z);
    if(light) {
      this.shadow(x,y,z,.96,.76);
      this.pool(x,y,z,2.5,2.35);
    }
  }

  flowersAt(x:number,y:number,z:number,r:number,h:number,angle:number,light:number,tile:number){
    for(let j=0;j<3;j++){
      const a=angle+j*1.09,w=j===0?r:r*.62;
      const u=((tile+j)%2)*.5,v=(Math.floor((tile+j)/2)%2)*.5;
      const point=(side:number,t:number):Point=>[x+Math.cos(a)*side*w+.13*j-.1,
        y+t*h*(1-j*.086),z+Math.sin(a)*side*w*.66+(t-.5)*.115-.084*j];
      this.flowers.skin(point(-1,0),point(1,0),point(1,1),point(-1,1),u,v,u+.5,v+.5,light*(1-j*.09));
    }
  }

  shrub(x:number,y:number,z:number,r:number,h:number,angle:number,light:number){
    const bush=this.foliage;
    for(const turn of [0,1.17,2.24]) {
      bush.spray(x+Math.sin(angle+turn)*r*.14,y+h*.47,z+Math.cos(angle+turn)*r*.14,
        r,h*.64,angle+turn,.22*r,light*(1-turn*.11));
    }
    // A tilted top covers the intersection in the steep Broadcast view.
    bush.spray(x,y+h*.72,z,r*.91,h*.3,angle-.57,r*.8,light*1.13);
  }

  mount(root:Object3D,m:ManorMaterials,name:string) {
    this.paving.mount(root,name+' flagstones',m.paving);
    this.solid.mount(root,name+' masonry and ironwork');
    this.foliage.mount(root,name+' shrubs',m.leaves,false,throughCanopy);
    this.flowers.mount(root,name+' hydrangeas',m.flowers);
    this.shade.mount(root,name+' contact shadows',m.shadow,true);
    this.spill.mount(root,name+' pools of light',m.glow,true,mat=>{mat.blending=AdditiveBlending;});
    if (!this.lights.length) return;
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.lights,3));
    const mat=new PointsMaterial({map:m.glow,transparent:true,opacity:.73,depthWrite:false,
      blending:AdditiveBlending,toneMapped:false,fog:false,size:2.1});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        mvPosition.z += .20;
        gl_Position = projectionMatrix * mvPosition;
      `).replace('#include <logdepthbuf_vertex>',`
        gl_PointSize *= projectionMatrix[1][1];
        #include <logdepthbuf_vertex>
      `);
    };
    const lights=new Points(g,mat);
    lights.name=name+' lantern glow';
    root.add(lights);
  }
}
