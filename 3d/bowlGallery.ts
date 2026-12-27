import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute,
  InstancedMesh, Matrix4, MeshBasicMaterial, type Object3D, SRGBColorSpace, Vector3,
} from 'three';
import { Facades } from './facades';
import { addFan } from './arenaFans';
import type { BowlId } from './bowlArtFloor';

export type Display = (basis:Matrix4,x:number,y:number,z:number,w:number,h:number)=>void;
export type Point = [number,number,number];
type Ink = Color | number;
type Batch = { matrices: Matrix4[]; colors: Color[] };
export const sides = [-1,1] as const;

export function shade(ink: Ink, factor: number) {
  return new Color(ink).multiplyScalar(factor);
}

// Coordinates in each bay start at the front of the bleachers. Local +Z
// faces the floor on both straights and on the diagonal Solstice portals.
export class Gallery {
  private readonly blocks: Batch = { matrices: [], colors: [] };
  private readonly rounds: Batch = { matrices: [], colors: [] };
  private readonly faces = new Facades();
  private readonly labels = new Facades();
  private readonly frame = new Matrix4();
  private readonly atlas = document.createElement('canvas');
  private readonly tiles = new Map<string, number>();
  private readonly tmp = new Vector3();
  private surfaces = 0;
  readonly edge: Color;
  readonly bright: Color;
  readonly ink: number;
  readonly steel: number;
  readonly blue: number;

  constructor(readonly group: Object3D, readonly id: BowlId, readonly color: Color, private readonly display:Display) {
    this.atlas.width = 1024;
    this.atlas.height = 1024;
    this.ink = id === 'solstice' ? 0x181030 : 0x091325;
    this.steel = id === 'solstice' ? 0x574878 : 0x435777;
    this.blue = id === 'solstice' ? 0x66e4ff : 0x8abcf3;
    this.edge = new Color(this.steel).lerp(color,.36);
    this.bright = color.clone().lerp(new Color(0xffffff), .32);
  }

  place(x=0,y=0,z=0,yaw=0) {
    this.frame.makeRotationY(yaw).setPosition(x,y,z);
  }

  ribbon(x:number,y:number,z:number,w:number,h:number) {
    this.display(this.frame,x,y,z,w,h);
  }

  portal(m: Matrix4) {
    this.frame.copy(m);
  }

  private world(p: Point): Point {
    return this.tmp.set(...p).applyMatrix4(this.frame).toArray();
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,c:Ink,roll=0,pitch=0,yaw=0) {
    const m = new Matrix4().makeRotationY(yaw);
    if (roll) m.multiply(new Matrix4().makeRotationZ(roll));
    if (pitch) m.multiply(new Matrix4().makeRotationX(pitch));
    m.scale(this.tmp.set(w,h,d)).setPosition(x,y,z).premultiply(this.frame);
    this.blocks.matrices.push(m);
    this.blocks.colors.push(new Color(c));
  }

  rod(a:Point,b:Point,d:number,c:Ink) {
    const start = new Vector3(...a), end = new Vector3(...b);
    const m = new Matrix4().lookAt(end, start, this.tmp.set(0,1,0));
    m.scale(this.tmp.set(d,d,start.distanceTo(end))).setPosition(start.lerp(end,.5)).premultiply(this.frame);
    this.rounds.matrices.push(m);
    this.rounds.colors.push(new Color(c));
  }

  quad(a:Point,b:Point,c:Point,d:Point,tint:Ink,light=1) {
    this.faces.quad(this.world(a),this.world(b),this.world(c),this.world(d),
      typeof tint === 'number' ? tint : tint.getHex(),light);
    this.surfaces++;
  }

  guest(x:number,y:number,z:number,index:number,lit:number,tint=0xffffff,height=1.27) {
    const yaw = Math.atan2(this.frame.elements[8],this.frame.elements[10]);
    addFan(this.group,'bleachers',index,...this.world([x,y,z]),yaw,height,lit,index%2===0,tint,y<3);
  }

  // Only the print on a sign or screen is flat. Each label occupies a
  // guttered cell, including repeated monitor feeds on the opposite end.
  sign(key:string,x:number,y:number,z:number,w:number,h:number,
       draw:(ctx:CanvasRenderingContext2D)=>void,tilt=0) {
    const tile = this.tiles.get(key) ?? this.tiles.size;
    const l = tile%4*256, t = Math.floor(tile/4)*128;
    if (!this.tiles.has(key)) {
      if (tile>=32) throw new Error('Full arena display atlas');
      this.tiles.set(key,tile);
      const ctx = this.atlas.getContext('2d')!;
      ctx.save();
      ctx.translate(l,t);
      ctx.beginPath(); ctx.rect(0,0,256,128); ctx.clip();
      draw(ctx);
      ctx.restore();
    }
    const half = h*.5*Math.cos(tilt), depth = h*.5*Math.sin(tilt);
    this.labels.quad(this.world([x-w/2,y-half,z-depth]),this.world([x+w/2,y-half,z-depth]),
      this.world([x+w/2,y+half,z+depth]),this.world([x-w/2,y+half,z+depth]),0xffffff,1,
      [(l+4)/1024,(t+4)/1024,(l+252)/1024,(t+124)/1024]);
  }

  lettering(x:number,y:number,z:number,w:number,h:number,text:string,fg:string,bg:string) {
    this.sign(text+fg+bg,x,y,z,w,h,ctx=>{
      ctx.fillStyle = bg; ctx.fillRect(0,0,256,128);
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle = fg;
      ctx.font='900 98px "Big Shoulders", sans-serif';
      ctx.fillText(text,128,66,220);
    });
  }

  finish() {
    const mount = (batch:Batch, round:boolean) => {
      if (!batch.matrices.length) return;
      const geo = round ? new CylinderGeometry(.5,.5,1,10).rotateX(Math.PI/2) : new BoxGeometry();
      const n = geo.getAttribute('normal'), colors:number[] = [];
      for (let i=0; i<n.count; i++) {
        const y=n.getY(i), z=n.getZ(i);
        const light = round ? .74+.51*y+.13*n.getX(i)
          : y>.5 ? 1.28 : y<-.5 ? .4 : z>.5 ? 1 : n.getX(i)>.5 ? .77 : .54;
        colors.push(light,light,light);
      }
      geo.setAttribute('color',new Float32BufferAttribute(colors,3));
      const mesh = new InstancedMesh(geo,new MeshBasicMaterial({vertexColors:true,toneMapped:false}),batch.matrices.length);
      batch.matrices.forEach((m,i) => {
        mesh.setMatrixAt(i,m);
        mesh.setColorAt(i,batch.colors[i]);
      });
      mesh.name = round ? 'Gallery hardware' : 'Gallery fittings';
      this.group.add(mesh);
    };
    mount(this.blocks,false);
    mount(this.rounds,true);
    if (this.surfaces) this.faces.mount(this.group,'Gallery relief');
    if (this.tiles.size) {
      const map = new CanvasTexture(this.atlas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
      this.labels.mount(this.group,'Gallery displays',map);
    }
  }
}

// Cutaways expose the service floor beneath the retractable seats.
// Keep it a small step down from the hardwood even on a wide turn.
export function undercroft(parent:Object3D,id:BowlId) {
  const floor = new Facades();
  const base = id==='solstice' ? 0x17132c : 0x10182c;
  for (const end of sides) {
    let edge=0;
    for (let i=0;i<7;i++) {
      const w=i?1.81:.54;
      const u=16.2+edge+w*.5, v=11.24+edge+w*.5;
      floor.block(end*u,-.104,0,w,.146,22.48,base,1.16-.108*i);
      floor.block(0,-.104,end*v,55.2,.146,w,base,1.16-.108*i);
      edge+=w;
      if (i===6) continue;
      floor.block(end*(u+w/2),-.025,0,.032,.021,22.48,base,.41);
      floor.block(0,-.025,end*(v+w/2),55.2,.021,.032,base,.41);
    }
  }
  floor.mount(parent,'Bowl service deck');
}
