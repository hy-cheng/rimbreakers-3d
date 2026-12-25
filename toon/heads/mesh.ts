import { BufferGeometry, Color, Float32BufferAttribute, Mesh, type Material } from 'three';

// +Z is the face. A positive X belongs to the athlete's left.
export type Point = [number, number, number];
export type UV = [number, number];
export type Knot = [x:number, y:number, z:number, radius:number, depth?:number];
export const up: Point = [0, 1, 0];
export const front: Point = [0, 0, 1];
export const tau = Math.PI * 2;
export const add = (a: Point, b: Point): Point => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
export const sub = (a: Point, b: Point): Point => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const scale = (a: Point, k: number): Point => [a[0]*k, a[1]*k, a[2]*k];
export const dot = (a: Point, b: Point) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross = (a: Point, b: Point): Point =>
  [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const mag = (a: Point) => Math.sqrt(dot(a,a));
export const unit = (a: Point, fallback: Point = front) => mag(a) > 1e-6 ? scale(a, 1/mag(a)) : fallback;
export const mix = (a: number, b: number, t: number) => a + t * (b-a);
export const lerp = (a: Point, b: Point, t: number) => add(a, scale(sub(b,a),t));
export const clamp = (v:number, a=0, b=1) => Math.max(a,Math.min(v,b));
const rgb = new Map<string, Point>();
const paint = (hex: string) => {
  let value = rgb.get(hex);
  if (!value) {
    value = new Color(hex).toArray() as Point;
    rgb.set(hex,value);
  }
  return value;
};
export const tint = (hex:string, other:string, t:number) =>
  '#' + new Color(hex).lerp(new Color(other),t).getHexString();

// Cubic interpolation of the centre line and both cross-section radii.
function smooth(path: Knot[], steps: number) {
  const p: number[][] = [];
  const nodes = path.map(([x,y,z,w,d])=>[x,y,z,w,d ?? w]);
  for (let k=0; k<nodes.length-1; k++) {
    const a=nodes[Math.max(0,k-1)], b=nodes[k], c=nodes[k+1], d=nodes[Math.min(nodes.length-1,k+2)];
    for (let j=0; j<steps; j++) {
      const t=j/steps;
      p.push(b.map((v,i) => .5 * (2*v + t*(c[i]-a[i]+t*(2*a[i]-5*v+4*c[i]-d[i]+t*(3*(v-c[i])+d[i]-a[i]))))));
    }
  }
  p.push(nodes[nodes.length-1]);
  return p;
}

export type Palette = { base: string; low: string; shine: string };
type Vertex = {p:Point; color:string; n?:Point; gain?:number};

/** One indexed mesh per independently moving part, including colour inlays. */
export class Clay {
  private readonly vertices:number[] = [];
  private readonly normals:number[] = [];
  private readonly colors:number[] = [];
  private readonly indices:number[] = [];

  mesh(material: Material, name:string) {
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.vertices,3));
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices);
    const mesh = new Mesh(g, material);
    mesh.name = name;
    return mesh;
  }

  private index(p:Point, n:Point, color:string, gain=1) {
    const i = this.vertices.length/3, c=paint(color);
    this.vertices.push(...p);
    this.normals.push(...n);
    this.colors.push(c[0]*gain,c[1]*gain,c[2]*gain);
    return i;
  }

  // Rows progress along the sweep. A row closes on itself for solids.
  grid(rows:Vertex[][], loop=true, reverse=false) {
    const count=rows[0].length, first=this.vertices.length/3;
    for (let y=0; y<rows.length; y++) {
      const row=rows[y];
      for (let x=0; x<count; x++) {
        const q=row[x], next=(x+1)%count;
        const dx=sub(row[loop?next:Math.min(count-1,x+1)].p,row[loop?(x+count-1)%count:Math.max(0,x-1)].p);
        const dy=sub(rows[Math.min(rows.length-1,y+1)][x].p,rows[Math.max(0,y-1)][x].p);
        const i=this.index(q.p,q.n ?? scale(unit(cross(dx,dy)),reverse?-1:1),q.color,q.gain);
        if (y===rows.length-1 || (!loop && x===count-1)) continue;
        const j=first+y*count+next;
        if (reverse) this.indices.push(i,i+count,j, j,i+count,j+count);
        else this.indices.push(i,j,i+count, j,j+count,i+count);
      }
    }
  }

  ellipsoid(p: Point, radii: Point, color:string, columns=10, bands=6) {
    this.grid(Array.from({length:bands+1},(_,v)=>{
      const beta=Math.PI*(v/bands-.5)*.9998, h=Math.cos(beta);
      return Array.from({length:columns},(_,u)=>{
        const a=tau*u/columns, x=h*Math.sin(a), y=Math.sin(beta), z=h*Math.cos(a);
        return {
          p: add(p,[x*radii[0],y*radii[1],z*radii[2]]), color,
          n: unit([x/radii[0],y/radii[1],z/radii[2]]),
        };
      });
    }));
  }

  // Paint follows the same surface as the face or accessory. Winding follows
  // its normal, including a reflected left eye.
  patch(points:UV[], surface:(x:number,y:number)=>Point, color:string, outward:Point=front) {
    const center=points.reduce<UV>((c,p)=>[c[0]+p[0]/points.length,c[1]+p[1]/points.length],[0,0]);
    const knot = ([x,y]:UV) => {
      const p=surface(x,y);
      let n=unit(cross(sub(surface(x+.01,y),p),sub(surface(x,y+.01),p)),outward);
      if (dot(n,outward)<0) n=scale(n,-1);
      return {p,n,i:this.index(p,n,color)};
    };
    const c=knot(center), ring=points.map(knot);
    ring.forEach((v,i)=>{
      const next=ring[(i+1)%ring.length];
      if (dot(cross(sub(v.p,c.p),sub(next.p,c.p)),c.n)>0) this.indices.push(c.i,v.i,next.i);
      else this.indices.push(c.i,next.i,v.i);
    });
  }

  // An elliptical parallel-transported stroke. A tapered, flattened stroke
  // models a lock. The edge gets a darker return plane and an optional glint.
  stroke(path: Knot[], palette: string|Palette, axis:Point=front, steps=2, sectors=7, glint=false) {
    const knots=smooth(path,steps), centres=knots.map(([x,y,z]):Point=>[x,y,z]);
    let last:Point|undefined;
    const cut = typeof palette !== 'string';
    const normals:Point[]=[], laterals:Point[]=[];
    const sample = (j:number, angle:number, push=0) => {
      const depth = Math.max(.018,knots[j][4]), width = Math.max(.018,knots[j][3]);
      return add(centres[j],add(scale(laterals[j],Math.sin(angle)*width),scale(normals[j],Math.cos(angle)*depth+push)));
    };
    this.grid(knots.map((_,j)=>{
      const t=unit(sub(centres[Math.min(j+1,centres.length-1)],centres[Math.max(0,j-1)]),up);
      let lateral:Point;
      if (last) lateral=unit(sub(last,scale(t,dot(last,t))),unit(cross(t,axis)));
      else lateral=unit(cross(t,axis),unit(cross(t,Math.abs(t[1])<.92?up:front)));
      last=lateral;
      const out=unit(cross(lateral,t));
      normals.push(out); laterals.push(lateral);
      return Array.from({length:sectors},(_,k)=>{
        const a=tau*k/sectors;
        const color = !cut ? palette : Math.cos(a)<-.22 ? palette.low : palette.base;
        const gain = !cut ? 1 : (k===1?1.18:k===sectors-1?.84:1) * (.86+.14*Math.sin(j*Math.PI/(knots.length-1)));
        return {p:sample(j,a), color, gain};
      });
    }));
    if (cut && glint && knots.length>4) {
      const first=Math.max(0,Math.floor(knots.length*.2)), end=Math.min(knots.length-1,Math.floor(knots.length*.72));
      this.grid(Array.from({length:end-first+1},(_,i)=>{
        const j=first+i, s=i/(end-first), arc=.17+.3*s;
        const w=.012+.19*Math.pow(Math.sin(s*Math.PI),1.4);
        return [-1,1].map(side=>({p:sample(j,arc+side*w,.025),n:normals[j],color:palette.shine}));
      }),false);
    }
  }
}
