import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Mesh, Uint8BufferAttribute, type Material } from 'three';
import type { Patch } from '../courtDetail';
import { add, clamp, cross, dot, front, lerp, mix, scale, sub, tau, unit, up,
  type Knot, type Point } from './mesh';

export type Tint = string | Point;
type Sweep = {
  first:number; cols:number; rows:number; phase:number; dye?:Point;
  light?:[at:number,length:number,lean?:number];
};
export type Brush = [x:number,y:number,radius:number];
export interface Expression {
  focus?:number;
  effort?:number;
  blink?:number;
  gazeX?:number;
  gazeY?:number;
}
type Key = keyof Expression | 'left' | 'down' | 'attention' | 'exert';
export type Sample = {
  p:Point; c:Tint; art?:Point; n?:Point;
  morph?:Partial<Record<Key,{p:Point;c?:Tint}>>;
};
const cache = new Map<string,Point>();
export function rgb(c:Tint):Point {
  if (typeof c !== 'string') return c;
  let v=cache.get(c);
  if (!v) {
    v=new Color(c).toArray() as Point;
    cache.set(c,v);
  }
  return v;
}
export const dye=(a:Tint,b:Tint,t:number)=>lerp(rgb(a),rgb(b),clamp(t));
export const smooth=(a:number,b:number,v:number)=>{
  const t=clamp((v-a)/(b-a));
  return t*t*(3-2*t);
};
export const line:Point=[1,0,0];
export const skinTone:Point=[.19,1,0];
export const gold='#FDD102';
export const ink='#251220';
const zero:Point=[0,0,0];

export function curve(nodes:number[][],t:number) {
  const f=clamp(t)*(nodes.length-1), j=Math.min(nodes.length-2,Math.floor(f)), h=f-j;
  const a=nodes[Math.max(0,j-1)], b=nodes[j], c=nodes[j+1], d=nodes[Math.min(nodes.length-1,j+2)];
  return b.map((x,i)=>x+h*.5*(c[i]-a[i]+h*(2*a[i]-5*x+4*c[i]-d[i]+h*(3*(x-c[i])+d[i]-a[i]))));
}

// Interpolate between cross sections specified at nonuniform heights.
export function section(cuts:number[][],y:number) {
  let j=0;
  while (j<cuts.length-2 && y>cuts[j+1][0]) j++;
  const a=cuts[Math.max(0,j-1)], b=cuts[j], c=cuts[j+1], d=cuts[Math.min(cuts.length-1,j+2)];
  const span=c[0]-b[0], t=clamp((y-b[0])/span), h=1-t;
  return b.map((x,i)=>{
    const v=c[i]-x;
    if(!v)return x;
    const start=(c[i]-a[i])*span/(c[0]-a[0]);
    const end=(d[i]-x)*span/(d[0]-b[0]);
    return mix(x,c[i],t*t*(3-2*t)) + h*t*(h*clamp(start/v,0,2)-t*clamp(end/v,0,2))*(v||0);
  });
}

export interface Frame { p:Point; n:Point; w:Point; width:number; depth:number }
export function loft(path:Knot[],axis:Point,rows:number) {
  const knots=path.map(([x,y,z,w,d])=>[x,y,z,w,d??w]);
  const cuts=Array.from({length:rows+1},(_,i)=>curve(knots,i/rows));
  const centres=cuts.map(([x,y,z]):Point=>[x,y,z]);
  let across:Point | undefined;
  return cuts.map((cut,i):Frame=>{
    const dir=unit(sub(centres[Math.min(rows,i+1)],centres[Math.max(0,i-1)]),up);
    const base=unit(cross(dir,axis),unit(cross(dir,Math.abs(dir[1])<.88?up:front)));
    across=across?unit(sub(across,scale(dir,dot(dir,across))),base):base;
    return {p:centres[i],w:across,n:unit(cross(across,dir),axis),
      width:Math.max(.004,cut[3]),depth:Math.max(.004,cut[4])};
  });
}

export const pointOn=(f:Frame,a:number,push=0):Point=>
  add(f.p,add(scale(f.w,f.width*Math.sin(a)),scale(f.n,f.depth*Math.cos(a)+push)));

/** One indexed draw for every piece sharing a rigid transform.
 *  Expression changes upload only the vertices of the eyes, brow and mouth. */
export class Sculpt {
  lobe?:(side:number)=>Point;
  private size=1;
  private origin:Point=zero;

  // Fit a whole portrait to the socket once at assembly. Carry the same
  // transform through its morph deltas, sliding lips and pendant pivots.
  // Nothing about the actor's head joint or the hair skeleton changes.
  fit(size:number,draw:()=>void){
    const previous=this.size;
    this.size*=size;
    try{draw();}finally{this.size=previous;}
  }
  offset(by:Point,draw:()=>void){
    const previous=this.origin;
    this.origin=add(previous,scale(by,this.size));
    try{draw();}finally{this.origin=previous;}
  }
  private place(p:Point):Point{
    return this.size===1&&this.origin===zero?p:add(this.origin,scale(p,this.size));
  }
  private positions:number[]=[];
  private pendants:{pivot:Point;start:number;end:number}[]=[];
  // Capture only loose jewelry. Studs and the lobe remain on the head.
  pendant(pivot:Point){
    const start=this.positions.length;
    const pin=this.place(pivot);
    return ()=>{this.pendants.push({pivot:pin,start,end:this.positions.length});};
  }
  private normals:number[]=[];
  private colors:number[]=[];
  private materials:number[]=[];
  private ribbons?:Sweep[];

  // Remember the next wrapped sweep in the same bind space as the skin.
  // The seam runs under the lock, never through its painted upper face.
  ribbon(cols:number,rows:number,seed:number,base?:Tint,light?:Sweep['light']){
    const phase=.5+.5*Math.sin(seed+2.4*(this.ribbons?.length??0));
    (this.ribbons??=[]).push({first:this.positions.length/3,cols,rows,phase,dye:base?rgb(base):undefined,light});
  }
  private faces:number[]=[];
  private patches:Patch[]=[];
  private moving:{index:number;vertex:Sample;size:number}[]=[];
  private slides:{first:number;last:number;surface:(x:number,y:number)=>number}[]=[];

  // Keep the artist's shared vertices and smooth normals on a fitted mesh.
  surface(points:Point[],normals:Point[],indices:number[],tint:(p:Point,n:Point)=>Tint,art:Point) {
    const base=this.positions.length/3;
    points.forEach((p,i)=>{
      this.positions.push(...this.place(p));
      this.normals.push(...normals[i]);
      this.colors.push(...rgb(tint(p,normals[i])));
      this.materials.push(...art);
    });
    for(const i of indices)this.faces.push(base+i);
  }

  // Slide the lips and teeth along the cheek. A straight line between
  // poses cuts through a convex surface at half-open expressions.
  slide(surface:(x:number,y:number)=>number,draw:()=>void) {
    const first=this.positions.length,size=this.size,[dx,dy,dz]=this.origin;
    draw();
    const depth=size===1&&this.origin===zero?surface:
      (x:number,y:number)=>dz+size*surface((x-dx)/size,(y-dy)/size);
    this.slides.push({first,last:this.positions.length,surface:depth});
  }

  grid(cols:number,rows:number,sample:(u:number,v:number,i:number,j:number)=>Sample,wrap=false,flip=false) {
    if(cols>=4||rows>=4)this.patches.push({start:this.faces.length,width:cols,height:rows,layout:flip?'reverse':'hair'});
    const size=cols+(wrap?0:1), first=this.positions.length/3;
    const pts=Array.from({length:rows+1},(_,j)=>
      Array.from({length:size},(_,i)=>sample(i/cols,j/rows,i,j)));
    for (let j=0;j<=rows;j++) {
      const row=pts[j];
      for(let i=0;i<size;i++) {
        const v=row[i],next=(i+1)%size,idx=first+j*size+i,adj=first+j*size+next;
        let normal=v.n;
        if (!normal) {
          const dx=sub(row[wrap?next:Math.min(cols,i+1)].p,row[wrap?(i+size-1)%size:Math.max(0,i-1)].p);
          const dy=sub(pts[Math.min(rows,j+1)][i].p,pts[Math.max(0,j-1)][i].p);
          normal=scale(unit(cross(dx,dy)),flip?-1:1);
        }
        this.positions.push(...this.place(v.p));
        this.normals.push(...normal);
        this.colors.push(...rgb(v.c));
        this.materials.push(...(v.art??zero));
        if(v.morph)this.moving.push({index:idx*3,vertex:v,size:this.size});
        if(j===rows || (!wrap && i===cols)) continue;
        if(flip)this.faces.push(idx,idx+size,adj, adj,idx+size,adj+size);
        else this.faces.push(idx,adj,idx+size, adj,adj+size,idx+size);
      }
    }
  }

  oval(p:Point,r:Point,c:Tint,art:Point=zero,cols=24,rows=16) {
    this.grid(cols,rows,(u,v)=>{
      const a=u*tau, b=(v-.5)*Math.PI*.9998, h=Math.cos(b);
      const x=Math.sin(a)*h,y=Math.sin(b),z=Math.cos(a)*h;
      return {p:add(p,[r[0]*x,r[1]*y,r[2]*z]), n:unit([x/r[0],y/r[1],z/r[2]]), c,art};
    },true);
  }

  tube(path:Knot[],c:Tint,art:Point=zero,axis:Point=front,steps=5,cols=12) {
    const rows=steps*(path.length-1), frames=loft(path,axis,rows);
    this.grid(cols,rows,(u,_v,_i,j)=>({p:pointOn(frames[j],u*tau),c,art}),true);
  }

  stroke(path:Brush[],surface:(x:number,y:number)=>Point,c:Tint,art:Point=line,steps=6) {
    const rows=(path.length-1)*steps;
    const cuts=Array.from({length:rows+1},(_,i)=>curve(path,i/rows));
    this.grid(1,rows,(u,_v,_i,j)=>{
      const [x,y,r]=cuts[j],a=cuts[Math.max(0,j-1)],b=cuts[Math.min(rows,j+1)];
      const tx=b[0]-a[0],ty=b[1]-a[1],k=(u*2-1)*Math.max(.001,r)/Math.max(.0001,Math.hypot(tx,ty));
      return {p:surface(x+ty*k,y-tx*k),c,art};
    });
  }

  disc(x:number,y:number,rx:number,ry:number,surface:(x:number,y:number)=>Point,c:Tint,art:Point=line) {
    this.grid(16,2,(u,v)=>({
      p:surface(x+rx*Math.sin(u*tau)*v,y+ry*Math.cos(u*tau)*v),c,art
    }),true);
  }

  finish(material:Material,label:string) {
    const geometry=new BufferGeometry();
    const pos=new Float32BufferAttribute(this.positions,3);
    const color=new Float32BufferAttribute(this.colors,3);
    geometry.setAttribute('position',pos);
    geometry.setAttribute('normal',new Float32BufferAttribute(this.normals,3));
    geometry.setAttribute('color',color);
    geometry.setAttribute('headArt',new Float32BufferAttribute(this.materials,3));
    if(this.ribbons){
      const flow=new Uint8Array(4*pos.count);
      for(const {first,cols,rows,phase,dye,light} of this.ribbons){
        // Tight plaits can be several colours on the same mesh. Store their
        // distant pigment in sqrt space to preserve the darkest dyes.
        if(dye){
          const bytes=dye.map(channel=>Math.round(255*Math.sqrt(clamp(channel))));
          for(let i=first;i<first+cols*(rows+1);i++)flow.set(bytes,i*4);
          continue;
        }
        for(let i=0;i<cols;i++){
          const a=tau*i/cols;
          const width=Math.round(127.5*(1+Math.sin(a)));
          // The low half of the byte measures the lock's facing. Use the
          // high half for the artist's tilted, tapered highlight boundary.
          const front=Math.max(0,Math.cos(a));
          const centre=light?light[0]+(light[2]??0)*Math.sin(a):0;
          const radius=light?Math.max(1.1/rows,light[1]*(.78+.38*Math.sin(5*a+phase*tau))):1;
          for(let j=0;j<=rows;j++){
            const k=(first+j*cols+i)*4;
            flow[k]=width;
            flow[k+1]=Math.round(255*j/rows);
            const gleam=light?smooth(1.28,.12,Math.abs(j/rows-centre)/radius):0;
            flow[k+2]=Math.round(front*121+134*gleam*smooth(.2,.76,front));
            flow[k+3]=1+Math.round(254*phase);
          }
        }
      }
      geometry.setAttribute('lockFlow',new Uint8BufferAttribute(flow,4,true));
    }
    geometry.setIndex(this.faces);
    // Expressions and lids must retain their exact topology at every distance.
    if(!this.moving.length&&!label.endsWith(' • face'))geometry.userData.patches=this.patches;
    const mesh=new Mesh(geometry,material);
    mesh.name=label;
    if(this.pendants.length){
      pos.setUsage(DynamicDrawUsage);
      geometry.userData.pendants=this.pendants;
    }
    if(!this.moving.length)return {mesh,act:undefined};
    const begin=this.moving[0].index,end=this.moving[this.moving.length-1].index+3;
    const count=end-begin;
    pos.setUsage(DynamicDrawUsage);
    color.setUsage(DynamicDrawUsage);
    const rest=pos.array.slice(begin,end);
    const slides=this.slides.map(({first,last,surface})=>{
      const w=90,h=70;
      const table=new Float32Array((w+1)*(h+1));
      for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)table[j*(w+1)+i]=surface(i/24-1.875,j/24-7.15);
      const sample=(x:number,y:number)=>{
        const a=clamp((x+1.875)*24,0,w-.0001),b=clamp((y+7.15)*24,0,h-.0001);
        const i=Math.floor(a),j=Math.floor(b),k=j*(w+1)+i;
        return mix(mix(table[k],table[k+1],a-i),mix(table[k+w+1],table[k+w+2],a-i),b-j);
      };
      const offset=new Float32Array((last-first)/3);
      for(let j=first;j<last;j+=3)offset[(j-first)/3]=pos.array[j+2]-sample(pos.array[j],pos.array[j+1]);
      return {first,last,sample,offset};
    });
    const channels:Key[]=['focus','effort','blink','gazeX','left','gazeY','down','attention','exert'];
    // A blink moves only the lids, a glance only the irises. Pack the
    // contiguous runs instead of allocating nine whole-face delta buffers
    // and walking through the unmoving cheek and ear between the eyes.
    const deltas=channels.map(key=>{
      const runs:{first:number;p:Float32Array;c?:Float32Array}[]=[];
      for(let i=0;i<this.moving.length;){
        const start=this.moving[i];
        if(!start.vertex.morph?.[key]){i++;continue;}
        let end=i+1;
        while(end<this.moving.length && this.moving[end].index===this.moving[end-1].index+3 &&
          this.moving[end].vertex.morph?.[key])end++;
        const p=new Float32Array((end-i)*3);
        let c:Float32Array|undefined;
        for(;i<end;i++){
          const {index,vertex,size}=this.moving[i],target=vertex.morph![key]!,off=index-start.index;
          for(let j=0;j<3;j++)p[off+j]=(target.p[j]-vertex.p[j])*size;
          if(target.c){
            c??=new Float32Array(p.length);
            const to=rgb(target.c),from=rgb(vertex.c);
            for(let j=0;j<3;j++)c[off+j]=to[j]-from[j];
          }
        }
        runs.push({first:start.index,p,c});
      }
      return runs;
    });
    const old=new Float64Array(channels.length),next=old.slice();
    const tinted=deltas.some(runs=>runs.some(r=>r.c));
    const shades=tinted?color.array.slice(begin,end):undefined;
    function act({focus=0,effort=0,blink=0,gazeX=0,gazeY=0}:Expression) {
      const f=clamp(focus),e=clamp(effort),open=1-clamp(blink);
      next[0]=f*(1-e);next[1]=e;next[2]=1-open;
      next[3]=clamp(gazeX)*open;next[4]=clamp(-gazeX)*open;
      next[5]=clamp(gazeY)*open;next[6]=clamp(-gazeY)*open;
      next[7]=next[0]*open;next[8]=e*open;
      // Painted irises track gaze in the shader. A glance alone must
      // not rebuild or upload the lids, lips and jewelry around them.
      if(next.every((v,i)=>v===old[i]||!deltas[i].length))return;
      const p=pos.array,c=color.array;
      const recolor=shades&&(next[0]!==old[0]||next[1]!==old[1]);
      p.set(rest,begin);
      if(recolor&&shades)c.set(shades,begin);
      for(let i=0;i<deltas.length;i++) {
        const w=next[i];
        if(!w)continue;
        for(const d of deltas[i]){
          for(let j=0;j<d.p.length;j++)p[d.first+j]+=d.p[j]*w;
          if(d.c&&recolor)for(let j=0;j<d.c.length;j++)c[d.first+j]+=d.c[j]*w;
        }
      }
      old.set(next);
      if((f>0&&f<1)||(e>0&&e<1))for(const {first,last,sample,offset} of slides) {
        for(let j=first;j<last;j+=3)p[j+2]=sample(p[j],p[j+1])+offset[(j-first)/3];
      }
      pos.clearUpdateRanges();
      pos.addUpdateRange(begin,count);
      pos.needsUpdate=true;
      if(recolor) {
        color.clearUpdateRanges();
        color.addUpdateRange(begin,count);
        color.needsUpdate=true;
      }
    }
    return {mesh,act};
  }
}
