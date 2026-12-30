import {
  BufferGeometry, type Texture, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, type Object3D, Vector3,
} from 'three';

const iron = 0x25283a;
const tau = Math.PI * 2;
export type Point = [number, number, number];
export type Rand = () => number;
export type Paper = CanvasRenderingContext2D;

// The park is lit in broad bands. Bake the light and dark planes into a single
// draw per section, so even the collars on the uprights survive at 1x scale.
export class Paint {
  private xyz: number[] = [];
  private rgb: number[] = [];
  protected uv: number[] = [];
  private indices: number[] = [];
  private tint = new Color();

  quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 1) {
    const k = this.xyz.length / 3;
    this.xyz.push(...a, ...b, ...c, ...d);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
    this.tint.setHex(color).multiplyScalar(light);
    for (let i=0; i<4; i++) this.tint.toArray(this.rgb, this.rgb.length);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    const u = x-w/2, v = x+w/2, s = z-d/2, t = z+d/2, lo = y-h/2, hi = y+h/2;
    this.quad([u,hi,s],[u,hi,t],[v,hi,t],[v,hi,s],color,1.25);
    this.quad([u,lo,s],[u,hi,s],[u,hi,t],[u,lo,t],color);
    this.quad([v,lo,s],[v,hi,s],[v,hi,t],[v,lo,t],color,.68);
    this.quad([u,lo,s],[v,lo,s],[v,hi,s],[u,hi,s],color,.63);
    this.quad([u,lo,t],[v,lo,t],[v,hi,t],[u,hi,t],color,.83);
    this.quad([u,lo,s],[u,lo,t],[v,lo,t],[v,lo,s],color,.4);
  }

  // A small change of section catches the light along the rolled pipe.
  rod(from: Point, to: Point, radius: number, color: number, tip = radius, faces = 7) {
    const axis = new Vector3(...to).sub(new Vector3(...from)).normalize();
    const dx = (Math.abs(axis.y)>.98 ? new Vector3(1,0,0) : new Vector3(0,1,0))
      .cross(axis).normalize();
    const dz = new Vector3().crossVectors(axis,dx);
    const step = (i: number) => dx.clone().multiplyScalar(Math.cos(tau*i/faces))
      .addScaledVector(dz,Math.sin(tau*i/faces));
    const offset = (p: Point, n: Vector3, s: number): Point =>
      [p[0]+n.x*s, p[1]+n.y*s, p[2]+n.z*s];
    let v = step(0);
    for (let i=1; i<=faces; i++) {
      const u = v;
      v = step(i);
      const value = (-.51*(u.x+v.x)+.76*(u.y+v.y)+.37*(u.z+v.z))*.5;
      const shine = color===iron && (value>.78 || Math.abs(axis.y)>.98 && value>.51);
      const light = value<-.16 ? .36 : value<.42 ? .73 : 1.27;
      this.quad(offset(from,u,radius),offset(from,v,radius),offset(to,v,tip),offset(to,u,tip),
        shine ? 0x62738a : color, light);
    }
  }

  post(x: number, z: number, lo: number, hi: number, r: number, color = iron, top = r) {
    this.rod([x,lo,z],[x,hi,z],r,color,top,10);
  }


  trunk(knots: [number,number,number,number][]) {
    // Unwrap the full bend as one piece. Each ring follows the centreline
    // through the fork, with a flared base and a taper at the crown.
    // Round the inside and outside of a bend together, including its taper.
    const path=[knots[0]];
    for(let i=1;i<knots.length-1;i++){
      const [x,y,z,r]=knots[i];
      for(const j of [i-1,i+1]){
        const [u,v,w,s]=knots[j];
        path.push([.73*x+.27*u,.73*y+.27*v,.73*z+.27*w,.73*r+.27*s]);
      }
    }
    path.push(knots[knots.length-1]);
    const sides=12;
    const rings=path.map(([x,y,z,r],k)=>{
      const a=path[Math.max(0,k-1)], b=path[Math.min(path.length-1,k+1)];
      const axis=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const u=new Vector3(0,0,1).cross(axis).normalize();
      const v=axis.clone().cross(u);
      const ring:Point[]=[];
      for (let j=0;j<sides;j++){
        const theta=tau*j/sides;
        const point=u.clone().multiplyScalar(r*Math.cos(theta)).addScaledVector(v,r*Math.sin(theta));
        ring.push([x+point.x,y+point.y,z+point.z]);
      }
      return ring;
    });
    for(let k=1;k<path.length;k++){
      const bottom=(k-1)/(path.length-1),top=k/(path.length-1);
      for(let j=0;j<sides;j++){
        const next=(j+1)%sides, theta=tau*(j+.5)/sides;
        const t=.56*Math.cos(theta)+.44*Math.sin(theta);
        const lum=t>.52 ? 1.14 : t>.14 ? .86 : t>-.2 ? .58 : .31;
        this.quad(rings[k-1][j],rings[k-1][next],rings[k][next],rings[k][j],0xffffff,lum);
        this.uv.push(j/sides,bottom,(j+1)/sides,bottom,(j+1)/sides,top,j/sides,top);
      }
    }
  }

  // Crossed, irregular-edged sprays give the canopy depth from either
  // baseline and through the full camera orbit.
  spray(x:number,y:number,z:number,w:number,h:number,angle:number,tilt:number,light:number) {
    const s = Math.sin(angle), c = Math.cos(angle);
    const p = (a:number,b:number):Point =>
      [x+w*c*a-tilt*s*b,y+h*b,z+w*s*a+tilt*c*b];
    this.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),0xffffff,light);
    this.uv.push(0,0,1,0,1,1,0,1);
  }

  skin(a:Point,b:Point,c:Point,d:Point,l:number,t:number,r:number,u:number,light=1,rightTop=t) {
    this.quad(a,b,c,d,0xffffff,light);
    this.uv.push(l,1-u,r,1-u,r,1-rightTop,l,1-t);
  }

  mount(root: Object3D, name: string, map?: Texture, shadow=false, configure?: (mat: MeshBasicMaterial) => void) {
    if (!this.xyz.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color', new Float32BufferAttribute(this.rgb,3));
    if (map) g.setAttribute('uv', new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    const mat = new MeshBasicMaterial({
      vertexColors:true, side:DoubleSide, toneMapped:false, map:map ?? null,
      alphaTest: map && !shadow ? .27 : 0, alphaToCoverage: !!map && !shadow,
      transparent:shadow,depthWrite:!shadow,
    });
    configure?.(mat);
    const mesh = new Mesh(g,mat);
    mesh.name = name;
    root.add(mesh);
  }
}
