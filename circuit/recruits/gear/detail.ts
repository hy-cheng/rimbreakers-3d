import { Matrix4, SkinnedMesh } from 'three';
import type { Colors } from '../../../toon/roster';
import { gold } from '../../../2d/ink';
import { Tailor, tau, v, type Dye, type Finish } from '../../../toon/mesh';
import type { Paint } from '../../../toon/rig';
import type { GearPanel } from '../../../toon/atelier/gear';
import type { Body } from '../../../toon/roster';
import { clothing, shift, type Kit, type Pin } from './surface';

export const steps=<T>(n:number,make:(t:number,i:number)=>T)=>
  Array.from({length:n+1},(_,i)=>make(i/n,i));
export const round=<T>(n:number,make:(a:number,i:number)=>T)=>
  Array.from({length:n},(_,i)=>make(tau*i/n,i));
export const linen='#FFF7F0', steel='#D6D7DE', iron='#211D29';
export const fabric:Finish=[0,.03,.066,.42], leather:Finish=[0,.04,.14,.51];
export const metal:Finish=[0,.014,.68,.33], seam:Finish=[0,.046,.05,.14];
export type Frame=(x:number,y:number,z?:number)=>Pin;

// A clasp or stud keeps the weights of its mounting point. It can turn
// with the fabric without distorting into the individual folds beneath.
export function frame(pin:Pin, right=v(1), up=v(0,1)):Frame {
  const x=right.clone().normalize(), z=x.clone().cross(up).normalize(), y=z.clone().cross(x);
  return (u,h,d=0)=>shift(pin).addScaledVector(x,u).addScaledVector(y,h).addScaledVector(z,d);
}

export class Detail {
  readonly cloth;
  private shape=new Tailor();
  private bindings:Pin['weights'][]=[];
  private cap?:Pin;
  constructor(readonly b:Body, readonly kit:Kit, readonly team?:Colors){
    this.cloth=clothing(kit);
    // Tailor may split a vertex on a dye boundary. Carry each copy's
    // complete four-weight binding into the final geometry in draw order.
    this.shape.bind=p=>{
      this.bindings.push((p as Pin).weights??this.cap!.weights);
      return 0;
    };
  }

  panel(name:GearPanel){this.shape.panel(name);}

  grid(rows:Pin[][],dye:Dye,finish=fabric,closed=false){
    this.shape.finishMask=finish;
    this.shape.grid(rows,dye,closed);
  }

  line(path:Pin[],r:number,dye:string,finish=seam,count=6){
    let axis=v(0,0,1);
    const tube=path.map((p,i)=>{
      const d=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if(Math.abs(axis.dot(d))>.98)axis=Math.abs(d.x)>.9?v(0,1):v(1);
      axis.addScaledVector(d,-axis.dot(d)).normalize();
      const b=d.clone().cross(axis);
      return round(count,a=>shift(p).addScaledVector(axis,r*Math.cos(a)).addScaledVector(b,r*Math.sin(a)));
    });
    this.grid(tube,dye,finish,true);
  }

  mount(x:number,y:number,lift:number,sample=.48):Frame {
    const p=this.cloth.front(x,y,lift),r=.48;
    const slant=this.cloth.front(x+r,y).sub(this.cloth.front(x-r,y));
    const rise=this.cloth.front(x,y+sample).sub(this.cloth.front(x,y-sample));
    return frame(p,slant,rise);
  }

  oval(at:Frame,w:number,h:number,d:number,dye:string,finish=metal,n=12){
    this.grid(steps(6,t=>{
      const a=(t-.5)*3.12,k=Math.cos(a);
      return round(n,u=>at(Math.sin(u)*w*k,h*Math.sin(a),Math.cos(u)*d*k));
    }),dye,finish,true);
  }

  // Clockwise outline, front facing +Z. A tiny return at the centre
  // keeps the bevel's lighting independent of the flat face.
  plate(at:Frame,outline:number[][],depth:number,colors:string[],finish=metal){
    const profile=[[.9,-.036],[1,.033],[1,depth*.65],[.9,depth],[.012,depth+.011]];
    const rings=profile.map(([k,d])=>outline.map(([x,y])=>at(x*k,y*k,d)).reverse());
    this.shape.finishMask=finish;
    // The centre of the cap is the only point Tailor creates internally.
    this.cap=at(0,0);
    this.shape.grid(rings,(_,j)=>colors[j],true,true);
    this.cap=undefined;
  }

  block(at:Frame,w:number,h:number,depth:number,colors:string[],finish=leather){
    const r=Math.min(w,h)*.27;
    const outline=round(16,(_,i)=>{
      const q=Math.floor(i/4),a=(q+i%4/3)*Math.PI/2;
      return [(q<2?1:-1)*(w-r)+r*Math.sin(a),
        (q===0||q===3?1:-1)*(h-r)+r*Math.cos(a)];
    });
    this.plate(at,outline,depth,colors,finish);
  }

  stud(at:Frame,size=.31,dye=gold){
    this.oval(at,size,size,.14,iron,leather,10);
    this.oval((x,y,z=0)=>at(x,y,z+.098),size*.79,size*.79,.17,dye,metal,10);
    this.line([at(-size*.47,size*.24,.226),at(-size*.11,size*.47,.252)],.047,linen);
  }

  buckle(at:Frame,w:number,h:number,dye=steel,pin=false,r=.134,rounding=.24){
    const corners=(z:number)=>round(16,(_,i)=>{
      const q=Math.floor(i/4),a=(q+(i%4)/3)*Math.PI/2;
      const radius=Math.min(rounding,h*.62,w*.69);
      return at((q===0||q===3?1:-1)*(w-radius)+radius*Math.cos(a),
        (q<2?1:-1)*(h-radius)+radius*Math.sin(a),z);
    });
    for(const [lift,width,color] of [[-.044,r*1.51,iron],[.082,r,dye]] as const){
      const path=corners(lift);
      this.line([...path,path[0],path[1]],width,color,metal,7);
    }
    this.line([at(-w+.17,h,.093+r),at(w*.36,h,.093+r)],.04,linen);
    if(pin){
      this.line([at(-w-r*.5,0,.09),at(-.752*w,.037,.173),at(-.392*w,.02,.112)],r*.91,dye,metal);
      this.oval((x,y,z=0)=>at(x-.392*w,y+.02,z+.112),r,r,r,dye,metal,8);
    }
  }

  attach(paint:Paint){
    if(!this.bindings.length)return;
    const geometry=this.shape.finish(),{skinIndex,skinWeight}=geometry.attributes;
    for(const [i,parts] of this.bindings.entries()){
      for(let j=0;j<parts.length;j++){
        skinIndex.setComponent(i,j,parts[j][0]);
        skinWeight.setComponent(i,j,parts[j][1]);
      }
    }
    const k=this.kit, fill=paint.cloth('Costume hardware');
    for(const material of [fill,paint.bodyInk]){
      const mesh=new SkinnedMesh(geometry,material);
      mesh.frustumCulled=false;
      mesh.bind(k.skeleton,new Matrix4());
      k.root.add(mesh);
      if(material===fill){
        mesh.name='Accessories';
        k.garments.set(mesh.name,mesh);
      }else{
        mesh.name='Contour';mesh.renderOrder=2;
      }
    }
    // The kit retires the registered geometry with its other garments.
    const dispose=k.dispose;
    k.dispose=()=>{fill.dispose();dispose();};
  }
}

export const across=(colors:string[]):Dye=>(a:number)=>colors[Math.floor(a*(colors.length+1)/tau)];
export const tilted=(at:Frame,angle:number):Frame=>{
  const cs=Math.cos(angle),sn=Math.sin(angle);
  return (x,y,z)=>at(cs*x-sn*y,sn*x+cs*y,z);
};
