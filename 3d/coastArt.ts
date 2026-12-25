import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  Object3D, Vector3 } from 'three';
import { addFan } from './arenaFans';

export type Point = [number,number,number];
const tau = Math.PI*2;
const ink = 0x211e36;

// One coloured mesh and one contact-shadow mesh per cutaway. Local +z is
// the front of the stall or seating bank, y=0 is the level of the deck.
export class Brush {
  private x=0;
  private z=0;
  private c=1;
  private s=0;
  private readonly xyz: number[]=[];
  private readonly rgb: number[]=[];
  private readonly indices: number[]=[];
  private readonly ground: number[]=[];
  private readonly rgba: number[]=[];
  private readonly footprints: number[]=[];
  private readonly color=new Color();

  constructor(readonly parent:Object3D) {}

  at(x:number, z:number, yaw=0) {
    this.x=x;
    this.z=z;
    this.c=Math.cos(yaw);
    this.s=Math.sin(yaw);
    return this;
  }

  world(x:number,y:number,z:number): Point {
    return [this.x+x*this.c+z*this.s,y,this.z-x*this.s+z*this.c];
  }

  quad(a:Point,b:Point,c:Point,d:Point,color:number,light=1) {
    const ix=this.xyz.length/3;
    this.indices.push(ix,ix+1,ix+2,ix,ix+2,ix+3);
    this.xyz.push(...this.world(...a),...this.world(...b),...this.world(...c),...this.world(...d));
    this.color.setHex(color).multiplyScalar(light);
    for(let j=0;j<4;j++) this.color.toArray(this.rgb,this.rgb.length);
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z+d/2,r=z-d/2;
    this.quad([a,u,f],[b,u,f],[b,u,r],[a,u,r],color,1.23);
    this.quad([a,l,f],[b,l,f],[b,u,f],[a,u,f],color,.98);
    this.quad([a,l,r],[b,l,r],[b,u,r],[a,u,r],color,.63);
    this.quad([b,l,f],[b,l,r],[b,u,r],[b,u,f],color,.66);
    this.quad([a,l,f],[a,l,r],[a,u,r],[a,u,f],color,.84);
    this.quad([a,l,f],[b,l,f],[b,l,r],[a,l,r],color,.36);
  }

  // Baked side-light on tapered rods makes turned timber and folding
  // parasol frames read even when the hardware is only two pixels thick.
  rod(a:Point,b:Point,r:number,col:number,tip=r,sides=7) {
    const axis=new Vector3(...b).sub(new Vector3(...a)).normalize();
    const u=(Math.abs(axis.y)>.95 ? new Vector3(1,0,0) : new Vector3(0,1,0))
      .cross(axis).normalize();
    const v=axis.clone().cross(u);
    const ring=(i:number)=>u.clone().multiplyScalar(Math.cos(tau*i/sides))
      .addScaledVector(v,Math.sin(tau*i/sides));
    const pos=(p:Point,normal:Vector3,rad:number):Point=>
      [p[0]+normal.x*rad,p[1]+normal.y*rad,p[2]+normal.z*rad];
    let p=ring(0);
    for(let i=1;i<=sides;i++) {
      const q=ring(i);
      const l=(-.5*(p.x+q.x)+.71*(p.y+q.y)+.53*(p.z+q.z))*.5;
      this.quad(pos(a,p,r),pos(b,p,tip),pos(b,q,tip),pos(a,q,r),
        col,l<-.3 ? .48 : l<.15 ? .71 : l<.65 ? .94 : 1.3);
      p=q;
    }
  }

  // The alpha falls to zero at the outer edge. A harder inner ellipse
  // anchors toes and small supports without adding dynamic shadow lights.
  shade(x:number,z:number,w:number,d:number,strength=.5,y=.01) {
    const p=this.ground.length/3;
    const put=(u:number,v:number,a:number)=>{
      this.ground.push(...this.world(u,y,v));
      this.rgba.push(.012,.006,.032,a);
    };
    put(x,z,strength);
    const sides=14;
    for(let k=0;k<2;k++){
      const r=k?1:.49;
      for(let i=0;i<sides;i++) {
        const a=tau*i/sides;
        put(x+w*r*Math.cos(a),z+d*r*Math.sin(a),k?0:strength*.64);
        const m=p+i+1,n=p+(i+1)%sides+1;
        if(!k) this.footprints.push(p,m,n);
        else this.footprints.push(m,n,n+sides,m,n+sides,m+sides);
      }
    }
  }

  fan(sheet: Parameters<typeof addFan>[1], index:number, x:number, z:number, height:number,
      shade:number, flip:boolean, tint=0xffffff) {
    const [a,,b]=this.world(x,0,z);
    addFan(this.parent,sheet,index,a,0,b,Math.atan2(this.s,this.c),height,shade,flip,tint);
    this.shade(x+.09,z-.12,.72,.49,.44);
    this.shade(x,z,.39,.185,.7);
  }

  finish(name:string) {
    for(const shadow of [false,true]) {
      const xyz=shadow?this.ground:this.xyz;
      if(!xyz.length)continue;
      const geometry=new BufferGeometry();
      geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
      geometry.setAttribute('color',new Float32BufferAttribute(shadow?this.rgba:this.rgb,shadow?4:3));
      geometry.setIndex(shadow?this.footprints:this.indices);
      const material=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false,
        transparent:shadow,depthWrite:!shadow});
      material.forceSinglePass=true;
      const mesh=new Mesh(geometry,material);
      mesh.name=shadow?name+' · shade':name;
      this.parent.add(mesh);
    }
  }
}

// A vendor cart and its linen shade share the same timber frame. The
// wooden counter runs toward the court and screens the crates below it.
export function stall(p:Brush,trim:number,linen:number,festival:boolean) {
  const wood=festival?0x874734:0x945539;
  const lit=festival?0xe99b5d:0xf7c797;
  p.shade(0,0,2.58,1.76,.54);
  p.shade(0,.19,2.05,1.1,.69);
  p.box(0,.49,0,3,.92,1.28,wood);
  p.box(0,.17,.636,2.98,.16,.09,ink);
  for(let i=-7;i<=7;i++){
    p.box(i*.185,.57,.656,.174,.68,.06,i%2?trim:festival?wood:trim);
  }
  for(const s of [-1,1]) {
    p.box(s*1.42,1.24,-.58,.095,2.43,.09,wood);
    p.box(s*1.42,1.24,.58,.095,2.43,.09,wood);
    p.box(s*1.405,.55,.688,.072,.86,.081,lit);
    p.box(s*1.394,1.67,.57,.012,1.14,.116,lit);
    p.rod([s*1.42,2.32,-.72],[s*1.42,2.32,.9],.044,ink);
  }
  p.box(0,1.01,.09,3.25,.13,1.56,ink);
  p.box(0,1.067,.09,3.28,.068,1.57,lit);
  p.box(0,1.64,-.615,2.84,1.17,.075,0x352437);
  p.box(0,2.22,.669,2.91,.103,.11,wood);
  // Backlit shelf and small bottles, on staggered levels.
  for(const y of [1.23,1.66]){
    p.box(0,y,-.427,2.86,.057,.36,wood);
    p.box(0,y-.04,-.42,2.72,.041,.12,0xffd9ac);
    for(let j=-6;j<=6;j++){
      const x=j*.204;
      const color=[0xffd6ae,trim,0x7bb5b4,0xef863e][(j+6+(y<1.4?0:1))%4];
      p.box(x,y+.143,-.412,.112,.225,.114,color);
      p.box(x,y+.281,-.412,.058,.071,.051,linen);
    }
  }
  for(const s of [-1,1]){
    p.box(.86*s,1.134,.446,.88,.078,.438,wood);
    for(let j=0;j<4;j++){
      const x=.86*s+(j-1.5)*.195;
      if(festival) {
        p.rod([x,1.2,.24],[x,1.2,.75],.009,lit,.009,5);
        for(const [z,col] of [[.37,0x6d9c62],[.49,0xffead2],[.61,0xff92a1]]) {
          p.rod([x,1.193,z],[x,1.263,z],.048,col,.064,7);
          p.rod([x,1.263,z],[x,1.313,z],.064,col,.009,7);
        }
      }else{
        p.box(x,1.224,.447,.151,.104,.35,s<0?0xe04929:0xe8a26c);
        p.box(x,1.286,.515,.141,.035,.175,linen);
      }
    }
  }
  // Gently arched ridge and separate scallops along the awning hem.
  const panels=festival?6:12;
  const half=1.82,w=2*half/panels;
  const bend=(x:number)=>.077*(x/half)**2;
  for(let i=0;i<panels;i++){
    const x=i*w-half,u=x+w;
    const tint=festival?trim:i%2?trim:linen;
    const a=bend(x),b=bend(u);
    for(const j of [-1,1]){
      p.quad([x,2.62+a,-.13],[u,2.62+b,-.13],[u,2.29+b,j*1.07],[x,2.29+a,j*1.07],
        tint,j<0 ? .75 : festival && i%2 ? .89 : 1.09);
      p.quad([x,2.29+a,j*1.07],[u,2.29+b,j*1.07],[u,2.18+b,j*1.07],[x,2.18+a,j*1.07],tint,.93);
    }
    if(festival){
      const edge=(i===2||i===3)?2.119:1.746;
      p.quad([x+.01,2.26+a,1.072],[u-.01,2.26+b,1.072],[u-.027,edge+b,1.116],
        [x+.025,edge+a,1.116],trim,i%2?1:.81);
      p.quad([x+.027,edge+.088+a,1.121],[u-.027,edge+.088+b,1.121],
        [u-.027,edge+.053+b,1.121],[x+.027,edge+.053+a,1.121],linen);
      // A small, scattered cherry-blossom print on the outer panels.
      if(edge<2) for(let k=0;k<3;k++){
        const center=x+w*(.25+.24*k), y=edge+(a+b)*.5+[.32,.223,.383][k];
        const radius=[.087,.054,.044][k];
        const point=(angle:number,r:number):Point=>[center+Math.cos(angle)*radius*r,y+Math.sin(angle)*radius*r,1.122];
        for(let f=0;f<5;f++){
          const t=tau*f/5+x;
          p.quad(point(t,0),point(t-.45,.82),point(t,1),point(t+.45,.82),linen);
        }
      }
    }else{
      p.quad([x,2.18+a,1.07],[u,2.18+b,1.07],[u-.063,2.096+b,1.1],[x+.063,2.096+a,1.1],tint,.93);
    }
  }
  p.rod([-half-.06,2.679,-.13],[half+.06,2.679,-.13],.045,wood);
}
