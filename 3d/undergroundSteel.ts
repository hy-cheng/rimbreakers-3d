import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, SRGBColorSpace,
} from 'three';
import type { Stage } from './venueStage';

type Point = [number, number, number];
const tau = Math.PI * 2;

// Grayscale finishes are shared by both halves of the room. The colours of
// the light and the falloff down the tunnels are baked into the vertices.
function finishes() {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 512;
  const c = paper.getContext('2d')!;
  let n = 47;
  const random = () => (n = Math.imul(n, 16807) >>> 0) / 4294967296;
  c.fillStyle = '#fff';
  c.fillRect(0,0,512,512);
  // Running bond tile with streaks of grime under the pipe racks.
  c.fillStyle = '#757575';
  c.fillRect(0,0,256,256);
  for (let row = 0; row < 16; row++) for (let col = -1; col < 8; col++) {
    const x = col*32 + (row%2)*16, y = row*16;
    c.fillStyle = 'rgba(255,255,255,' + (.6 + .4*random()) + ')';
    c.fillRect(x,y,31,15);
    c.fillStyle = '#11111144';
    c.fillRect(x,y+13,31,2);
  }
  // Painted sheet with folded edges, welds, recessed fasteners and scuffs.
  c.fillStyle = '#eaeaea';
  c.fillRect(256,0,256,256);
  for (let x = 256; x < 512; x += 128) {
    c.strokeStyle = '#696969';
    c.lineWidth = 4;
    c.strokeRect(x+3,3,122,250);
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.strokeRect(x+6,6,116,244);
    for (const u of [12,116]) for (const v of [13,128,243]) {
      c.fillStyle = '#555';
      c.fillRect(x+u-2,v-2,5,6);
      c.fillStyle = '#fff';
      c.fillRect(x+u-2,v-2,4,2);
    }
  }
  for (let i=0; i<380; i++) {
    c.fillStyle = '#0909090f';
    c.fillRect(random()*512,random()*234,1+random()*4,random()*64);
  }
  for (let i=0; i<5800; i++) {
    c.fillStyle = i%2 ? '#15151538' : '#ffffff70';
    c.fillRect(random()*512,random()*256,1+random()*3,1+random()*2);
  }
  for (const x of [0,256]) {
    const pool = c.createRadialGradient(x+128,57,6,x+128,57,215);
    pool.addColorStop(0,'#ffffff33');
    pool.addColorStop(.5,'#09090930');
    pool.addColorStop(1,'#090909aa');
    c.fillStyle = pool;
    c.fillRect(x,0,256,256);
  }
  // A round source behind the impeller casts light into the lined shaft.
  const backlight = c.createRadialGradient(128,384,1,128,384,130);
  backlight.addColorStop(0,'#777');
  backlight.addColorStop(.74,'#fff');
  backlight.addColorStop(.92,'#bbb');
  backlight.addColorStop(1,'#222');
  c.fillStyle = backlight;
  c.fillRect(0,256,256,256);
  // Scopes on the consoles. Reserve a clean white swatch at bottom right
  // for the untextured sections of the same metalwork.
  c.fillStyle = '#131c29';
  c.fillRect(256,256,256,256);
  c.fillStyle = '#506680';
  for (let i=0;i<8;i++) {
    c.fillRect(268+32*i,294,2,145);
    c.fillRect(266,299+18*i,230,2);
  }
  c.fillStyle = '#fff';
  c.fillRect(267,271,107,9);
  c.fillRect(413,271,79,9);
  for (let i=0;i<37;i++) {
    const h=16+45*random();
    c.fillRect(269+6*i,481-h,4,h);
  }
  c.beginPath();
  for (let i=0;i<=92;i++) c.lineTo(269+i*2.4,363+39*Math.sin(i*.24)+16*Math.sin(i*.52));
  c.lineWidth=10;
  c.strokeStyle='#fff';
  c.stroke();
  c.fillRect(492,492,20,20);
  const map = new CanvasTexture(paper);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

export class Steel {
  private positions: number[] = [];
  private rgb: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];
  private tint = new Color();
  constructor(private stage: Stage) {}

  private face(a: Point,b: Point,c: Point,d: Point,color: number,light=1,far=light,cell=4) {
    const k = this.positions.length/3;
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
    const u = (cell%2)*.5+.004, v = cell<2 ? .504 : .004;
    if (cell===4) this.uv.push(.98,.02,.98,.02,.98,.02,.98,.02);
    else this.uv.push(u,v,u+.492,v,u+.492,v+.492,u,v+.492);
    this.tint.setHex(color);
    for (const p of [a,b,c,d]) {
      this.stage.point(...p).toArray(this.positions,this.positions.length);
      const value = p === a || p === b ? light : far;
      this.rgb.push(this.tint.r*value,this.tint.g*value,this.tint.b*value);
    }
  }

  panel(x: number, y: number, z: number, w: number, h: number, color: number, cell=1) {
    const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2;
    this.face([l,b,z],[r,b,z],[r,t,z],[l,t,z],color,1,1,cell);
  }

  gangway() {
    // Broadcast looks down onto the passage floor. Put the slats and
    // hazard paint on that plane so they recede under the door jambs.
    for (const sign of [-1,1]) {
      const point = (x:number,z:number,h=.029): Point => [x*sign,h,z];
      for (let i=0; i<6; i++) {
        const z=1-i*1.16;
        this.face(point(.02,z),point(2.91,z),point(2.91,z-1.14),point(.02,z-1.14),
          sign<0?0x635079:0x40668e,.89,.98,1);
        for (let j=0;j<5;j++) {
          const u=z-.22*j;
          this.face(point(1.97,u,.033),point(2.38,u,.033),point(2.38,u-.103,.033),
            point(1.97,u-.103,.033),0x1c2545);
        }
      }
      for (let j=0;j<11;j++) {
        const z=.92-j*.592;
        this.face(point(1.34,z,.034),point(1.62,z-.26,.034),point(1.62,z-.49,.034),
          point(1.34,z-.23,.034),0xfdd102,.32);
      }
    }
  }

  // Turn a section about the local Z axis. Changing radius between two
  // rings forms the bevel, keeping the intake open to the blades behind.
  rim(x: number,y: number,r: number,z: number,end: number,depth: number,color: number,shade=1,n=36) {
    const p = (i: number,radius: number,d: number): Point =>
      [x+radius*Math.cos(tau*i/n),y+radius*Math.sin(tau*i/n),d];
    for (let i=0;i<n;i++) {
      const key = Math.sin(tau*(i+.5)/n-.46);
      const lit = r===end ? 1-.56*key : 1+.19*key;
      this.face(p(i,r,z),p(i+1,r,z),p(i+1,end,depth),p(i,end,depth),color,lit,lit*shade);
    }
  }

  // One continuous sweep through the elbows, with a thin reflected strip
  // along the top. Coordinates are in the current wall's vertical plane.
  pipe(knots: [number,number][], z: number | ((x: number) => number), r: number, color: number, bend=.44) {
    const path = [knots[0]];
    for (let i=1;i<knots.length-1;i++) {
      const [x,y] = knots[i];
      const ends = [knots[i-1],knots[i+1]].map(([u,v]) => {
        const t = Math.min(.49,bend/Math.hypot(u-x,v-y));
        return [(u-x)*t,(v-y)*t];
      });
      // Sample the trunk as it crosses from the recessed pump room
      // to the forward elbows. Flat runs only need the end rings.
      if (typeof z === 'function') {
        const [u,v]=path[path.length-1];
        const n=Math.max(1,Math.ceil(Math.abs(x+ends[0][0]-u)/.76));
        const dx=(x+ends[0][0]-u)/n, dy=(y+ends[0][1]-v)/n;
        for (let j=1;j<n;j++) {
          const q=u+dx*j;
          if (z(q-dx)!==z(q+dx)) path.push([q,v+dy*j]);
        }
      }
      for (let j=0;j<=5;j++) {
        const a=(1-j/5)**2, b=(j/5)**2;
        path.push([x+ends[0][0]*a+ends[1][0]*b,y+ends[0][1]*a+ends[1][1]*b]);
      }
    }
    path.push(knots[knots.length-1]);
    const rings = path.map(([x,y],i) => {
      const a=path[Math.max(i-1,0)], b=path[Math.min(i+1,path.length-1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const depth=typeof z==='number'?z:z(x);
      return (j:number):Point => {
        const u = r*Math.cos(tau*j/10);
        return [x-u*Math.sin(angle),y+u*Math.cos(angle),depth+r*Math.sin(tau*j/10)];
      };
    });
    const shine = [1.42,1.86,.88,.52,.35,.27,.31,.43,.7,.98];
    for (let k=1;k<rings.length;k++) for (let j=0;j<10;j++) {
      const a=rings[k-1], b=rings[k];
      this.face(a(j),a(j+1),b(j+1),b(j),color,shine[j]);
    }
  }

  mount() {
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3));
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    const m = new MeshBasicMaterial({ vertexColors:true, side:DoubleSide, map:finishes(), toneMapped:false });
    const mesh = new Mesh(g,m);
    mesh.name = 'Underground / duct linings, pipework and glazed brick';
    this.stage.group.add(mesh);
  }
}
