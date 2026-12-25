import {
  AdditiveBlending, BufferGeometry, Color, DataTexture, DoubleSide, Float32BufferAttribute,
  FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, SRGBColorSpace,
  Vector3, type Object3D,
} from 'three';
import { fanBank } from './arenaFans';

const tau = 2 * Math.PI;
const ceiling = 12.72;
// Raised above the low Action Cam sightline to a lob at either sideline.
export const haloY = 8.57, radiusX = 13.35, radiusZ = 9.15;
const ink = 0x0c0d0f, steel = 0x414549, opal = 0xf9faf8;
const point = (x: number, y: number, z: number) => new Vector3(x, y, z);

// Bake the rig lighting into vertex colours and the concrete into one shared
// texture. No additional lights or shadow passes for the individual fixtures.
class Batch {
  private xyz: number[] = [];
  private rgba: number[] = [];
  private faces: number[] = [];
  private tint = new Color();
  uv: number[] = [];

  private vertex(p: Vector3, color: number, alpha: number) {
    this.xyz.push(p.x, p.y, p.z);
    this.tint.setHex(color);
    this.rgba.push(this.tint.r, this.tint.g, this.tint.b, alpha);
  }

  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: number,
    end = color, alpha = 1, endAlpha = alpha, edgeAlpha = alpha) {
    const i = this.xyz.length / 3;
    this.vertex(a, color, alpha);
    this.vertex(b, color, edgeAlpha);
    this.vertex(c, end, endAlpha);
    this.vertex(d, end, endAlpha);
    this.faces.push(i,i+1,i+2, i,i+2,i+3);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number,
    front: number, top = steel, side = ink) {
    const l = x-w/2, r = x+w/2, b = y-h/2, t = y+h/2, f = z+d/2, k = z-d/2;
    const a = point(l,b,f), u = point(r,b,f), c = point(r,t,f), v = point(l,t,f);
    const e = point(l,b,k), m = point(r,b,k), g = point(r,t,k), n = point(l,t,k);
    this.quad(a,u,c,v,front);
    this.quad(e,m,g,n,side);
    this.quad(v,c,g,n,top);
    this.quad(a,u,m,e,side);
    this.quad(a,v,n,e,side);
    this.quad(u,c,g,m,side);
  }

  // Hexagonal suspension rods, flared lamp housings and their recessed lenses.
  rod(a: Vector3, b: Vector3, r: number, color: number, tip = r, lens?: number) {
    const axis = b.clone().sub(a).normalize();
    const u = axis.clone().cross(Math.abs(axis.y) < .95 ? point(0,1,0) : point(1,0,0)).normalize();
    const v = axis.clone().cross(u);
    const count = lens ? 12 : 6;
    const rim: Vector3[] = [];
    let lo = a.clone().addScaledVector(u,r), hi = b.clone().addScaledVector(u,tip);
    for (let i=1; i<=count; i++) {
      const angle = tau*i/count;
      const dir = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      const p = a.clone().addScaledVector(dir,r), q = b.clone().addScaledVector(dir,tip);
      this.quad(lo,hi,q,p,dir.y > .39 ? steel : dir.y < -.69 ? ink : color);
      rim.push(q);
      lo = p;
      hi = q;
    }
    if (lens) {
      const n = this.xyz.length / 3;
      for (const q of rim) this.vertex(q,lens,1);
      for (let i=1; i+1<count; i++) this.faces.push(n,n+i,n+i+1);
    }
  }

  mount(root: Object3D, name: string, map?: DataTexture, glow = false) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color', new Float32BufferAttribute(this.rgba,4));
    if (map) geo.setAttribute('uv', new Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.faces);
    const mat = new MeshBasicMaterial({
      side: DoubleSide, vertexColors: true, toneMapped: false, map: map ?? null,
      transparent: glow, depthWrite: !glow,
    });
    if (glow) {
      mat.blending = AdditiveBlending;
      mat.forceSinglePass = true;
    }
    const mesh = new Mesh(geo, mat);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
}

// Three lifts of cast concrete in each ten-metre bay. Work in texels so
// the formwork reveals and the recessed ties survive the first mip levels.
function castConcrete() {
  const width = 384, height = 288, bytes = new Uint8ClampedArray(width * height * 4);
  let seed = 63137;
  const grain = Float32Array.from({length: 128*128}, () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  });
  const sample = (x: number, y: number) => grain[(x&127)+((y&127)<<7)];
  function noise(x: number, y: number) {
    const a = Math.floor(x), b = Math.floor(y);
    const fx = x-a, fy = y-b, u = fx*fx*(3-2*fx), v = fy*fy*(3-2*fy);
    return (1-v)*((1-u)*sample(a,b)+u*sample(a+1,b))
      + v*((1-u)*sample(a,b+1)+u*sample(a+1,b+1));
  }
  for (let y=0; y<height; y++) {
    const h = (y+.5)/height*7.3;
    const soffit = Math.exp(-1.85*(7.3-h));
    for (let x=0; x<width; x++) {
      const u = ((x+.5)/width-.5)*10;
      // Broad white uplight, with cool ambient in the shadow of the steel.
      const wash = Math.exp(-((u/(.92+.4*h))**2)-.065*(h-.82)**2);
      const bounce = Math.exp(-.106*u*u-.065*(h-2)**2);
      const mineral = 8*noise(x*.029,y*.032)+6*noise((x+y)*.061,(x-y)*.061)
        + 5*noise(x*.21,y*.19)+4*noise(x*.43,y*.42)+7*sample(x,y);
      const streak = 3*noise(x*.32,y*.019)+3*noise(x*.088,y*.016);
      const px = x%128, py = y%96;
      const joint = (px===0 || py===0 ? -35 : px===127 || py===95 ? -19 : 0)
        + (px===1 || py===94 ? 10 : 0);
      const dx = Math.abs(px-63.5)-40, dy = Math.abs(py-47.5)-29;
      const r2 = dx*dx+dy*dy;
      const tie = r2<4 ? -49 : r2<9 ? (py<48 ? dy : -dy)*6 : 0;
      const value = (87 - 2.7*h + 49*wash + 18*bounce + mineral + streak + joint + tie)
        * (1-.57*soffit-.18*Math.exp(-h*4));
      const i = 4*(x + y*width);
      bytes[i] = value + 5*wash - 2*soffit;
      bytes[i+1] = value + 1;
      bytes[i+2] = value + 3 - 7*wash + 2*soffit;
      bytes[i+3] = 255;
    }
  }
  const map = new DataTexture(new Uint8Array(bytes.buffer),width,height);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// The four banks face local +Z. The short walls put the basket between pools
// of light, with the clock silhouetted against an unlit construction joint.
function wall(root: Object3D, axis: 'x' | 'z', sign: number, map: DataTexture) {
  const long = axis === 'z', count = long ? 5 : 4;
  const depth = long ? 20.05 : 25.3, span = long ? 50.6 : 40.1, pitch = span / count;
  const bank = fanBank(root,axis,sign*(depth-.15));
  bank.name = 'Halo concrete wall';
  bank.position[axis] = sign*depth;
  bank.rotation.y = long ? (sign < 0 ? 0 : Math.PI) : -sign*Math.PI/2;
  const frame = new Batch(), panels = new Batch();
  frame.box(0,ceiling/2,-.09,span,ceiling,.18,ink);
  frame.box(0,1.72,.22,span,3.44,.44,0x38393a,0x696965);
  frame.box(0,3.46,.34,span,.1,.45,0x282b2e,0x717273);
  frame.box(0,11.75,.21,span,2.04,.42,0x101113);
  frame.box(0,10.71,.37,span,.17,.53,0x272a2e);
  frame.box(0,10.62,.43,span,.044,.54,0x484c50);
  for (let i=0; i<count; i++) {
    const center = (i+.5)*pitch-span/2;
    const edge = center-pitch/2;
    // Alternate form faces and vary the cement tone from pour to pour.
    for (let col=0; col<3; col++) {
      const l = edge+col*pitch/3, r = edge+(col+1)*pitch/3;
      const u = i%2 ? 1-col/3 : col/3, v = u+(i%2 ? -1 : 1)/3;
      for (let row=0; row<3; row++) {
        const b = 3.5+row*7.3/3, t = 3.5+(row+1)*7.3/3;
        const shade = 242+Math.round(12*Math.sin((i*9+col*3+row)*43.7+sign));
        panels.quad(point(l,b,.18),point(r,b,.18),point(r,t,.18),point(l,t,.18),shade*0x010101);
        panels.uv.push(u,row/3,v,row/3,v,(row+1)/3,u,(row+1)/3);
      }
      frame.box((l+r)/2,11.64,.34,r-l-.055,1.46,.3,0x202326);
    }
    frame.box(center,3.61,.59,1.21,.23,.49,0x242729,0x828483);
    frame.box(center,3.744,.54,.89,.055,.19,0xacb2b3,opal);
    for (const dx of [-.58,.58]) frame.box(center+dx,3.6,.6,.08,.32,.52,0x16171a);
    frame.box(center,11.78,.65,.58,2,.85,0x303336);
    frame.box(center,10.86,.65,.78,.14,1.12,0x484a4b);
  }
  frame.mount(bank,'Halo steel lintels and uplights');
  panels.mount(bank,'Halo cast concrete',map);
}

function rafters(metal: Batch) {
  metal.quad(point(-25.3,ceiling,-20.05),point(25.3,ceiling,-20.05),
    point(25.3,ceiling,20.05),point(-25.3,ceiling,20.05),0x0e1012);
  // Deep transverse open-web girders, carried by the five piers at each side.
  for (let i=-2; i<=2; i++) {
    const x = i*10.12;
    metal.box(x,12.51,0,.42,.32,40.1,steel,ink,0x202326);
    metal.box(x,11.26,0,.32,.32,40.1,steel,ink,0x202326);
    metal.box(x,11.1,0,.43,.08,40.1,0x323537,ink,0x383c40);
    for (let j=-8; j<8; j++) {
      const y = j%2 ? 11.31 : 12.49;
      metal.rod(point(x,y,j*2.5),point(x,23.8-y,(j+1)*2.5),.102,0x25272b);
    }
  }
  for (let i=-3; i<=3; i++) {
    metal.box(0,12.41,i*5,50.6,.47,.27,0x1c1e20,ink,0x222528);
    metal.box(0,12.17,i*5,50.6,.095,.39,0x323638,ink,0x212327);
  }
}

// One continuous oval extrusion. Use the ellipse normal, so its diffuser
// stays equally thin on the end turns and the long straights. The soft spill
// is confined to the rig itself, well above the athletes and backboards.
function ring(tube: Batch, metal: Batch, spill: Batch) {
  const sections = 192;
  const edge = (i: number, offset: number, height: number) => {
    const a = tau*i/sections, x = Math.cos(a), z = Math.sin(a);
    const inv = offset/Math.hypot(x*radiusZ,z*radiusX);
    return point(x*(radiusX+inv*radiusZ),haloY+height,z*(radiusZ+inv*radiusX));
  };
  for (let i=0; i<sections; i++) {
    function strip(r: number, h: number, rr: number, hh: number, color: number, end = color) {
      tube.quad(edge(i,r,h),edge(i+1,r,h),edge(i+1,rr,hh),edge(i,rr,hh),color,end);
    }
    strip(-.092,.125,.092,.125,0x414446);
    strip(.092,.125,.092,.053,0x242729,0x898e8e);
    strip(.092,.053,.092,-.053,0xe3e8e8,0xffffff);
    strip(.092,-.053,-.092,-.053,0xfffefc);
    strip(-.092,-.053,-.092,.053,0xffffff,0xe3e8e8);
    strip(-.092,.053,-.092,.125,0x898e8e,0x242729);
    for (const s of [-1,1]) {
      for (const [lo,hi,from,to] of [[.05,.22,.27,.07],[.22,.6,.07,0]]) {
        spill.quad(edge(i,0,s*lo),edge(i+1,0,s*lo),edge(i+1,0,s*hi),edge(i,0,s*hi),
          0xe6ebea,0xc4cfd5,from,to);
      }
    }
    if (i%16===8) {
      const { x, z } = edge(i,0,0);
      metal.box(x,haloY+.185,z,.18,.15,.18,0x83898b);
      metal.box(x,ceiling-.15,z,.24,.3,.24,0x272b2e);
      metal.rod(edge(i,0,.2),point(x,ceiling-.18,z),.026,0x707679);
    }
  }
}

// Three- and four-wide banks on a common yoke, tilted into the court. Taper
// the haze below each bank into the surrounding air instead of a hard cone.
function floods(metal: Batch, spill: Batch, x: number, z: number, columns: number) {
  const center = point(x,Math.abs(x)>9 ? 9.88 : 9.28,z);
  const aim = point(-x,-13,-z).normalize();
  const right = point(-z,0,x).normalize();
  const up = aim.clone().cross(right);
  const p = (u: number, v: number, t: number) => center.clone()
    .addScaledVector(right,u).addScaledVector(up,v).addScaledVector(aim,t);
  const half = columns*.31;
  metal.rod(p(-half,0,-.36),p(half,0,-.36),.105,0x42464a);
  for (const s of [-1,1]) {
    const base = p(s*half*.78,0,-.36);
    metal.rod(base,point(base.x,ceiling,base.z),.064,0x333638);
  }
  for (const row of [-.305,.305]) {
    for (let j=0; j<columns; j++) {
      const u = (j-(columns-1)*.5)*.62;
      metal.rod(p(u,0,-.36),p(u,row,-.13),.113,0x1e2023);
      metal.rod(p(u,row,-.16),p(u,row,.21),.139,0x575d60,.254,0xbfc6c9);
      metal.rod(p(u,row,.21),p(u,row,.24),.223,opal,.218,0xffffff);
    }
  }
  // Diffuse face glow is strongest between the two rows of lenses.
  const halo = (i: number, r: number) =>
    p(r*(half+.49)*Math.cos(i*tau/16),r*1.14*Math.sin(i*tau/16),.27);
  for (let i=0; i<16; i++) {
    spill.quad(halo(i,.018),halo(i+1,.018),halo(i+1,1),halo(i,1),0xe8efef,0xbfc6cc,.22,0);
  }
  for (let j=0; j<columns; j++) {
    const u = (j-(columns-1)*.5)*.62;
    for (const s of [-1,1]) {
      const start = p(u,0,.26);
      const end = p(1.27*u,0,3.35);
      spill.quad(start,start.clone().addScaledVector(right,s*.55),
        end.clone().addScaledVector(right,s*1.07),end,0xdfe5e5,0xa1acb4,.15,0,0);
    }
  }
}

export function haloShell(root: Object3D, _accent?: Color): void {
  const map = castConcrete();
  const roof = new Group();
  roof.name = 'Pro roof';
  root.add(roof);
  const tube = new Batch(), metal = new Batch(), spill = new Batch();
  rafters(metal);
  ring(tube,metal,spill);
  for (const sign of [-1,1]) {
    wall(root,'x',sign,map);
    wall(root,'z',sign,map);
    for (const i of [-1,0,1]) {
      floods(metal,spill,sign*(i ? 10.89 : 12.57),i*5.6,i ? 4 : 3);
      floods(metal,spill,i*5.86,sign*8.71,4);
    }
  }
  const rig = metal.mount(roof,'Halo rig and reflectors');
  const diffuser = tube.mount(roof,'Halo opal ring');
  diffuser.material.side = FrontSide;
  const haze = spill.mount(roof,'Halo light spill',undefined,true);
  // On an inbound or turnover the Action Cam near plane passes through
  // the oval. Fade just the approaching tips, leaving the far side solid.
  // Window depth follows the inspection camera's shorter near plane too.
  for (const { material } of [rig,diffuser,haze]) {
    material.transparent = true;
    material.forceSinglePass = true;
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.a *= smoothstep(.014,.23,gl_FragCoord.z);
      `);
    };
  }
  haze.renderOrder = 1;
}

// Sweep the same opal diffuser around both jambs of the single entrance.
// Each corner is centred on the clear opening and curves entirely outside it.
export function haloTunnel(root: Object3D, width: number, height: number, zFront: number): void {
  const mouth = new Batch(), glow = new Batch(), half = width/2;
  for (const s of [-1,1]) {
    const path = (r: number, depth: number) => {
      const z = zFront+depth;
      const pts = [point(s*(half+r),.24,z)];
      for (let i=0; i<=10; i++) {
        const theta = i*tau/40;
        pts.push(point(s*(half+r*Math.cos(theta)),height+r*Math.sin(theta),z));
      }
      pts.push(point(0,height+r,z));
      return pts;
    };
    const trim = (r: number, d: number, rr: number, dd: number, from: number, to = from) => {
      const a = path(r,d), b = path(rr,dd);
      for (let i=1; i<a.length; i++) mouth.quad(a[i-1],a[i],b[i],b[i-1],from,to);
    };
    trim(.002,0,.002,.25,0x3c4143,0x898e90);
    trim(.002,.25,.055,.36,0x818788,0xbec4c4);
    trim(.055,.36,.104,.4,0x42484c,0xa7b0b2);
    trim(.104,.4,.176,.4,0xffffff,opal);
    trim(.176,.4,.307,.4,0xa4adb1,0x303337);
    trim(.307,.4,.35,.35,ink);
    trim(.35,.35,.39,.45,0x222629,0x797e80);
    trim(.39,.45,.54,.45,0x323639,0x1c1e20);
    trim(.54,.45,.612,.39,0x505559,0x2c2f32);
    trim(.612,.39,.628,0,0x17191b);
    mouth.box(s*(half+.36),.156,zFront+.257,.72,.312,.514,0x181a1d,steel);
    mouth.box(s*(half+.36),.225,zFront+.515,.59,.041,.014,0x6394b9);
    // Pool light along the inside of the wall without adding point lights
    // or painting over the tunnel floor, doors and threshold.
    for (const dz of [1.17,3.2,5.25]) {
      const z = zFront-dz;
      mouth.box(s*(half-.021),height*.5,z,.042,height-.49,.21,steel,ink,0x42484b);
      mouth.box(s*(half-.049),height*.5,z,.019,height-.77,.093,0xd6dcdc,opal,opal);
      const edge = (t: number, y: number) => point(s*(half-.064),y,z+t);
      for (const side of [-1,1]) {
        glow.quad(edge(0,.36),edge(0,height-.36),edge(side*.65,height-.11),edge(side*.65,.11),
          0xe3e9ea,0xb9c3c9,.32,0);
      }
    }
  }
  mouth.mount(root,'Halo entry cove');
  glow.mount(root,'Halo entry wash',undefined,true);
}
