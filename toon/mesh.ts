import { BufferGeometry, Color, Float32BufferAttribute, Uint16BufferAttribute, Vector3 } from 'three';
import type { Body, Side } from './roster';
import type { Patch } from './courtDetail';

export const v = (x=0,y=0,z=0)=>new Vector3(x,y,z);
export const clamp = (x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const mix = (a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth = (x:number)=>clamp(x)**2*(3-2*clamp(x));
export const tau = Math.PI*2;
export const ankleY = 4.3, hipY = 55.1, kneeY = 32.1, shoulderY = 77.3;
export const armLength = 14.25, foreLength = 13.65;
export const elbowY = shoulderY-armLength, wristY = elbowY-foreLength;
export enum Joint {
  Hip, Spine, Chest, Neck, Head,
  RThigh, RShin, RFoot, RArm, RFore, RPalm, RFingers,
  LThigh, LShin, LFoot, LArm, LFore, LPalm, LFingers
}
export const legJoint = (s:Side)=>s===1 ? Joint.LThigh : Joint.RThigh;
export const armJoint = (s:Side)=>s===1 ? Joint.LArm : Joint.RArm;

export const digits=['Little','Ring','Middle','Index','Thumb'] as const;
export function digitIndex(s:Side,f:number){return 19+(s===1?19:0)+4*f;}
export function fingerPath(s:Side,f:number) {
  if(f===4)return [v(.91*s,-1.43,.16),v(1.74*s,-2.68,.51),v(2.26*s,-3.76,.91),v(2.39*s,-4.7,1.31)];
  const dx=(f-1.5)*.84*s,base=[3.97,4.22,4.29,4.04][f],l=[2.81,3.58,3.91,3.64][f];
  return [v(dx*.49,-1.12,0),v(dx,-base,.03),v(dx*1.13,-base-l*.46,.14),
    v(dx*1.2,-base-l*.755,.24),v(dx*1.24,-base-l,.46)];
}
export function handBinds(b:Body,s:Side){
  return digits.flatMap((_,i)=>fingerPath(s,i).slice(0,-1).map(p=>p.add(v(s*b.shoulder,wristY))));
}

export function bindPoints(b:Body) {
  const limb=(s:Side)=>{
    const a=b.shoulder*s, h=b.hip*s;
    return [v(h,hipY),v(h,kneeY),v(h,ankleY),v(a,shoulderY),v(a,elbowY),v(a,wristY),v(a,wristY-4.12)];
  };
  return [v(0,hipY),v(0,63.45),v(0,72),v(0,81),v(0,91.6,1.1),...limb(-1),...limb(1),...handBinds(b,-1),...handBinds(b,1)];
}
export type Bind = number | [number,number,number];
export type Skin = number | ((p:Vector3)=>Bind);
export type Row = [y:number,width:number,depth:number,z?:number,x?:number];
export type Dye = string | ((angle:number,row:number,y:number)=>string);

export function blend(a:number,b:number,y:number,mid:number,half:number):Bind {
  const f = smooth(.5+(y-mid)/(2*half));
  return f===0 ? a : f===1 ? b : [a,b,f];
}
export function section(rows:Row[],y:number) {
  let k=1;
  while(k<rows.length-1 && rows[k][0]<y) k++;
  const a=rows[k-1],b=rows[k],t=clamp((y-a[0])/(b[0]-a[0] || 1));
  return [y,mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3]??0,b[3]??0,t),mix(a[4]??0,b[4]??0,t)] as Row;
}
export function ring([y,w,h,z=0,x=0]:Row,angle:number) {
  return v(x+w*Math.sin(angle),y,z+h*Math.cos(angle));
}

// Independent clothing panels carry their own UVs. At a panel boundary
// the previous vertices stay intact for an exact join after skinning.
export type Finish = [skin:number, occlusion:number, gloss:number, contour:number];
export type Print = (p:Vector3,n:Vector3,u:number,t:number)=>[number,number];

// Monotone Hermite radii prevent a bulge just above a thin cuff. Non-uniform
// station spacing lets us spend vertices on changing curvature at a joint.
export function sculpt(rows:Row[], step=.58) {
  const out:Row[]=[];
  const slope=(i:number,k:number)=>((rows[i+1][k]??0)-(rows[i][k]??0))/(rows[i+1][0]-rows[i][0]);
  function end(i:number,k:number) {
    if(!i) return slope(0,k);
    if(i===rows.length-1) return slope(i-1,k);
    const a=slope(i-1,k),b=slope(i,k);
    return a*b<=0?0:2*a*b/(a+b);
  }
  for(let i=0;i<rows.length-1;i++) {
    const dy=rows[i+1][0]-rows[i][0],count=Math.max(2,Math.ceil(dy/step));
    for(let j=0;j<count;j++) {
      const t=j/count, row:Row=[rows[i][0]+t*dy,0,0,0,0];
      for(let k=1;k<5;k++) {
        row[k]=mix(rows[i][k]??0,rows[i+1][k]??0,smooth(t))+
          dy*t*(1-t)*((1-t)*end(i,k)-t*end(i+1,k));
      }
      out.push(row);
    }
  }
  out.push(rows.at(-1)!);
  return out;
}
export const bell=(d:number,r:number)=>Math.exp(-(d*d)/(r*r));
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
// Quad coordinates are recorded at cutting time, before the kit splits
// its print surfaces and reindexes the skinned vertices.
export type Cut = {name:string; start:number; width:number; height:number};
export class Tailor {
  private cuts:Cut[]=[];
  private patches:Patch[]=[];
  private tailoring:number[]=[];
  finishMask:Finish|((p:Vector3,n:Vector3)=>Finish)=[0,0,.055,1];
  private positions:number[]=[];
  private normals:number[]=[];
  private paints:number[]=[];
  private uv:number[]=[];
  private joints:number[]=[];
  private weights:number[]=[];
  private indices:number[]=[];
  private swatches=new Map<string,Color>();
  private panels:{name:string;start:number}[]=[];
  panel(name:string) {
    const start=this.indices.length;
    const last=this.panels.at(-1);
    if(last?.name===name)return;
    if(last?.start===start)this.panels.pop();
    this.panels.push({name,start});
  }
  bind:Skin=Joint.Hip;
  print?: Print;
  private put(p:Vector3,n:Vector3,color:string,u:number,t:number) {
    const i=this.positions.length/3;
    this.positions.push(p.x,p.y,p.z);
    this.normals.push(n.x,n.y,n.z);
    let c=this.swatches.get(color);
    if (!c) {c=new Color(color);this.swatches.set(color,c);}
    this.paints.push(c.r,c.g,c.b);
    this.tailoring.push(...(typeof this.finishMask==='function'?this.finishMask(p,n):this.finishMask));
    if(this.print) this.uv.push(...this.print(p,n,u,t));
    else this.uv.push(0,0);
    const skin=typeof this.bind==='number' ? this.bind : this.bind(p);
    if(typeof skin==='number') {
      this.joints.push(skin,0,0,0); this.weights.push(1,0,0,0);
    } else {
      this.joints.push(skin[0],skin[1],0,0); this.weights.push(1-skin[2],skin[2],0,0);
    }
    return i;
  }
  grid(rows:Vector3[][], dye:Dye, closed=true,cap=false,cut?:string) {
    if(cut)this.cuts.push({name:cut,start:this.indices.length,
      width:rows[0].length-(closed?0:1),height:rows.length-1});
    const w=rows[0].length, h=rows.length;
    if(w>=5||h>=5)this.patches.push({start:this.indices.length,width:closed?w:w-1,height:h-1,
      layout:'cloth',cap:cap&&closed});
    const samples=rows.map((row,j)=>row.map((p,i)=>{
      const a=row[i===0 ? (closed?w-1:0) : i-1];
      const b=row[i===w-1 ? (closed?0:w-1) : i+1];
      const u=b.clone().sub(a),r=rows[Math.max(0,j-1)][i],s=rows[Math.min(h-1,j+1)][i];
      const n=u.cross(s.clone().sub(r)).normalize();
      // At a pinched panel tip a full row can collapse to one point.
      // Take the transverse tangent one row in, following the same winding.
      if(!n.lengthSq()){
        for(const next of [j+1,j-1]){
          if(!rows[next])continue;
          const left=rows[next][i===0?(closed?w-1:0):i-1];
          const right=rows[next][i===w-1?(closed?0:w-1):i+1];
          n.subVectors(right,left).cross(rows[next][i].clone().sub(p)).multiplyScalar(next-j).normalize();
          if(n.lengthSq())break;
        }
        if(!n.lengthSq())n.set(0,j===0?-1:1,0);
      }
      return {p,n,ink:'',index:-1};
    }));
    if(closed) for(const row of samples)row.push(this.print ? {...row[0]} : row[0]);
    const sample=(i:number,j:number,c:string)=>{
      const q=samples[j][i];
      if(q.ink!==c) { q.ink=c; q.index=this.put(q.p,q.n,c,i/(closed?w:w-1),j/(h-1)); }
      return q.index;
    };
    for(let j=0;j<h-1;j++) for(let i=0;i<(closed?w:w-1);i++){
      const c=typeof dye==='string'?dye:dye((i+.5)*tau/w,j,(rows[j][i].y+rows[j+1][i].y)*.5);
      const a=sample(i,j,c),b=sample(i+1,j,c),d=sample(i,j+1,c),e=sample(i+1,j+1,c);
      this.indices.push(a,b,e,a,e,d);
    }
    if(cap&&closed){
      const row=rows[h-1],centre=v(),normal=v();
      for(let i=0;i<w;i++){centre.add(row[i]);normal.add(samples[h-1][i].n);}
      const first=samples[h-1][0];
      const top=this.put(centre.multiplyScalar(1/w),normal.normalize(),first.ink,.5,1);
      for(let i=0;i<w;i++)this.indices.push(samples[h-1][i].index,samples[h-1][i+1].index,top);
    }
  }
  loft(rows:Row[],dye:Dye,n=16,shape?:(p:Vector3,a:number,j:number)=>void,start=0,cap=false) {
    this.grid(rows.map((row,j)=>Array.from({length:n},(_,i)=>{
      const a=start+i*tau/n,p=ring(row,a);
      shape?.(p,a,j);
      return p;
    })),dye,true,cap);
  }
  band(rows:Row[],y:number,h:number,dye:Dye,raise=.1,n=16) {
    const rings=[y-h/2,y+h/2].map(t=>{
      const r=section(rows,t);
      r[1]+=raise;r[2]+=raise;
      return r;
    });
    this.loft(rings,dye,n);
  }
  // Parallel transport keeps the seam stationary through a bend in a finger.
  cord(path:Vector3[],radii:number|number[],dye:Dye,steps=7) {
    let axis=v(0,0,1);
    const rows=path.map((p,i)=>{
      const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if(Math.abs(axis.dot(dir))>.987) axis=Math.abs(dir.x)>.9?v(0,1):v(1);
      axis.addScaledVector(dir,-dir.dot(axis)).normalize();
      const z=dir.clone().cross(axis),r=typeof radii==='number'?radii:radii[i];
      return Array.from({length:steps},(_,j)=>{
        const a=j*tau/steps;
        return p.clone().addScaledVector(axis,r*Math.cos(a)).addScaledVector(z,r*Math.sin(a));
      });
    });
    this.grid(rows,dye);
  }
  // Graft a fitted mesh with its own four-influence skin weights into
  // the current part without a second skinning pass.
  include(part:BufferGeometry) {
    const base=this.positions.length/3;
    for(const i of part.index!.array)this.indices.push(i+base);
    const targets:Record<string,number[]>={
      position:this.positions,normal:this.normals,color:this.paints,uv:this.uv,
      skinIndex:this.joints,skinWeight:this.weights,tailoring:this.tailoring
    };
    for(const [id,values] of Object.entries(targets)){
      for(const n of part.getAttribute(id).array)values.push(n);
    }
    part.dispose();
  }
  finish(){
    const g=new BufferGeometry();
    g.setAttribute('tailoring',new Float32BufferAttribute(this.tailoring,4));
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new Float32BufferAttribute(this.paints,3));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setAttribute('skinIndex',new Uint16BufferAttribute(this.joints,4));
    g.setAttribute('skinWeight',new Float32BufferAttribute(this.weights,4));
    g.setIndex(this.indices);
    const groups=this.panels.map(p=>({...p}));
    if(!groups.length||groups[0].start)groups.unshift({name:'plain',start:0});
    g.userData.cuts=this.cuts;
    g.userData.patches=this.patches;
    g.userData.panels=groups.map(p=>p.name);
    groups.forEach((p,j)=>g.addGroup(p.start,(groups[j+1]?.start??this.indices.length)-p.start,j));
    return g;
  }
}
