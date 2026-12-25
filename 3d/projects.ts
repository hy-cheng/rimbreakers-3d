import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial,
  SRGBColorSpace, type Texture, Vector3,
} from 'three';
import type { CourtCamera } from '../court';
import { gold } from '../2d/ink';
import { addSpectator, courtsideSection } from './courtside';
import { addSilhouette } from './arenaFans';

type Point = [number, number, number];
type Rect = [number, number, number, number];
const ink = 0x1d2535, iron = 0x25444c, teal = 0x367c82, cream = 0xffefce;
const goldPaint = Number.parseInt(gold.slice(1),16);
const tau = Math.PI * 2;
const brick: Rect = [8, 8, 1008, 1008], mural: Rect = [1040, 8, 656, 414];
const links: Rect = [1824, 219, 208, 208];
const solidWhite:Rect = [1712, 219, 100, 208], crown: Rect = [1040, 658, 594, 350];
const flowers: Rect = [1652, 658, 380, 350];
const pane = (i:number):Rect => [1040 + 124*i, 440, 116, 196];

// Keep the tile work, glass, paint and foliage on one mipmapped sheet. The
// two courtyards use the same pigments but break up the repeated window grid.
function courtyardMap(random: () => number) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  function tile([x,y,w,h]:Rect, paint:(w:number,h:number)=>void) {
    c.save();
    c.translate(x,y);
    c.beginPath(); c.rect(0,0,w,h); c.clip();
    paint(w,h);
    c.restore();
  }
  function rect(x:number,y:number,w:number,h:number,tint:string) {
    c.fillStyle=tint;
    c.fillRect(x,y,w,h);
  }
  function path(points: number[], tint:string) {
    c.fillStyle=tint;
    c.beginPath();
    for (let i=0; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fill();
  }
  tile(brick, (w,h)=>{
    rect(0,0,w,h,'#dfa883');
    const fired = ['#b86141','#984337','#ad543b','#cc7953','#944235','#b9684b','#c86b45','#a5543b'];
    for (let y=0; y<h; y+=12) {
      for (let x=y%24 ? -18 : 0; x<w; x+=36) {
        rect(x, y, 35, 11, fired[Math.floor(random()*fired.length)]);
        rect(x+1,y+1,34,1,'#6d333366');
        if (random()<.42) rect(x+random()*5,y+8,random()*25,2,'#f8cc9b4a');
      }
    }
    // Break up the dry brick with branching planes of blue shade.
    path([0,0,233,0,354,190,220,277,478,554,64,919,0,933],'#2e254963');
    path([705,0,w,0,w,788,847,593,962,516,732,229,889,144],'#3c254745');
    for (let i=0; i<260; i++) {
      const x=random()*w, y=random()*h;
      if (x>300 && x<810 && y<654) continue;
      c.fillStyle=random()>.55?'#3122473e':'#f7cc9036';
      c.beginPath(); c.ellipse(x,y,9+random()*22,4+random()*12,random()*2,0,tau); c.fill();
    }
    // Sun catches the raised courses between pockets of cool tree shade.
    const sun=c.createLinearGradient(220,260,880,820);
    sun.addColorStop(0,'#ffbb7c85'); sun.addColorStop(.65,'#ffe5ad53'); sun.addColorStop(1,'#ffc69814');
    c.save();
    c.beginPath();
    c.moveTo(230,0); c.lineTo(838,0); c.lineTo(976,280); c.lineTo(745,250);
    c.lineTo(948,652); c.lineTo(637,498); c.lineTo(704,742); c.lineTo(319,515);
    c.lineTo(196,562); c.lineTo(481,252); c.lineTo(298,304); c.closePath();
    c.clip();
    c.fillStyle=sun; c.fillRect(0,0,w,h);
    for(let y=0;y<786;y+=12) rect(0,y,w,2,'#fff1c383');
    c.restore();
    for(let i=0;i<180;i++) {
      const x=507+443*Math.sin(i*11.88), y=484+292*Math.sin(i*3.72)+x*.09;
      const r=14+12*Math.cos(i*1.13);
      path([x-r,y+6,x,y-r*.38,x+r,y-r*.62,x+r*.36,y+3],
        i%4===0 ? '#fff6bb96' : '#f6bd7847');
    }
    const shade=c.createLinearGradient(0,h*.64,0,h);
    shade.addColorStop(0,'#251a3600'); shade.addColorStop(1,'#251a3698');
    c.fillStyle=shade; c.fillRect(0,0,w,h);
  });
  tile(mural, (w,h)=>{
    c.drawImage(canvas,...brick,0,0,w,h);
    c.globalAlpha=.92;
    rect(0,0,w,h,'#233f72');
    path([0,0,194,0,338,94,265,150,0,81],'#2a869c');
    path([0,48,248,137,45,246,158,157,0,112],'#ea634a');
    path([0,211,130,168,0,320],'#fff1cb');
    path([210,0,362,74,403,0,514,0,436,102,248,208,339,116],gold);
    path([539,0,421,147,285,231,342,163,576,23,654,21,462,122],'#ffeacf');
    path([0,h,256,195,228,242,434,117,206,296,144,343,189,281,61,h],gold);
    path([217,h,378,240,573,78,657,59,473,206,533,199,303,h],'#f55c48');
    path([287,h,425,282,474,253,464,292,657,139,657,241],'#48b5bf');
    path([405,h,657,256,657,306,558,339,593,293],'#ffeecc');
    path([505,h,654,342,657,h],'#ed7850');
    c.globalAlpha=.28;
    for (let y=0; y<h; y+=13) {
      rect(0,y,w,1,'#20162d');
      for (let x=y%26 ? 0 : 18; x<w; x+=36) {
        rect(x,y,1,13,'#140b27');
        if(random()>.83) rect(x+4,y+random()*8,random()*16,random()*7,'#ffceaa');
      }
    }
    c.globalAlpha=.65;
    for (let i=0; i<600; i++) rect(random()*w,random()*h,2,random()*5,i%2?'#47314b':'#ffeaba');
  });
  tile(solidWhite,(w,h)=>rect(0,0,w,h,'#ffffff'));
  tile(links,()=>{
    c.scale(links[2]/320,links[3]/320);
    for (const d of [-1,1]) {
      c.beginPath();
      for (let x=-320; x<640; x+=32) { c.moveTo(x,0); c.lineTo(x+d*256,320); }
      c.strokeStyle='#21353d'; c.lineWidth=3; c.stroke();
      c.strokeStyle='#9fa889'; c.lineWidth=.9; c.stroke();
    }
  });
  for (let i=0; i<8; i++) tile(pane(i),(w,h)=>{
    rect(0,0,w,h,'#2b2029');
    rect(6,9,w-12,h-14,'#a79983');
    rect(10,12,w-20,h-20,'#253344');
    if (i!==3) {
      rect(14,17,88,167,['#466579','#56737d','#364350','#262436'][i%4]);
      path([14,156,24,57,101,24,101,73],'#aec9c456');
      path([25,179,101,87,101,104],'#cce8eb4f');
      if(i===2 || i===7) path([14,53,101,17,101,53,14,115],'#ffe1a5b0');
    }
    if (i%2) {
      rect(13,13,90,38+i*6,'#ac917e');
      for (let n=0; n<4+i; n++) rect(13,13+7*n,90,3,'#d7c5a5');
    }
    if (i===0 || i>4) {
      path([13,14,47,14,25,92,43,181,13,181],i?'#d78965':'#f7dfb4');
      path([70,14,103,14,103,181,79,181,96,100],'#eee2c2');
    }
    rect(10,92,96,10,'#292333'); rect(11,92,94,3,'#c9b29c');
    if (i%3) rect(55,12,5,174,'#262732');
    if(i===6) for(let x=14;x<105;x+=13) rect(x,106,4,83,'#222234');
    rect(4,7,108,18,'#180d2659');
  });
  // Draw irregular branch sprays in three tonal layers. The transparent
  // edge breaks up the silhouette of the folded foliage cards in profile.
  for (const area of [crown,flowers]) tile(area,(w,h)=>{
    for (let i=0; i<88; i++) {
      const a=tau*random(), r=Math.sqrt(random());
      const x=w*(.5+.417*Math.cos(a)*r), y=h*(.52+.36*Math.sin(a)*r);
      const dark = y/h+.36*(x/w-.5)>.52;
      const palette=dark?['#1c3832','#365938','#58772e','#71963d']:['#45632b','#76a237','#abcd2b','#b6c93f'];
      c.fillStyle=palette[0];
      c.beginPath(); c.ellipse(x,y,w*.064,36,0,0,tau); c.fill();
      for (let n=0;n<25;n++) {
        const t=random()*tau, dx=Math.cos(t)*random()*w*.07, dy=Math.sin(t)*random()*43;
        const k=1+Math.floor(random()*3);
        c.fillStyle=area===flowers && dy<0 && random()>.62
          ? ['#ff617a','#fff5d3','#fb92ab'][k-1] : palette[k];
        const span=6+random()*10, depth=3+random()*4;
        const bx=x+dx, by=y+dy-7;
        c.beginPath(); c.ellipse(bx,by,span,depth,t,0,tau); c.fill();
        if(area===crown && dy<0 && n%2) {
          path([bx-span,by-depth,bx+3,by-2*depth,bx+span,by-depth,bx-span*.4,by+1],
            dark?'#9dae4877':'#edf99d8a');
        }
      }
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

// +Z is toward the players in each wing. All masonry and metal fittings
// share an instanced box. Painted surfaces share a single cutout mesh.
const up=new Vector3(0,1,0);
class Wing {
  readonly shadows:Rect[]=[];
  private boxes:{matrix:Matrix4;color:number}[]=[];
  private xyz:number[]=[];
  private colors:number[]=[];
  private uv:number[]=[];
  private indices:number[]=[];
  private color=new Color();

  constructor(readonly group:Group, readonly random:()=>number) {}

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    this.boxes.push({matrix:new Matrix4().makeScale(w,h,d).setPosition(x,y,z),color});
  }

  bar(a:Point,b:Point,size:number,color:number) {
    const start=new Vector3(...a), v=new Vector3(...b).sub(start);
    const center=start.addScaledVector(v,.5), dims=new Vector3(size,v.length(),size);
    const q=new Quaternion().setFromUnitVectors(up,v.normalize());
    this.boxes.push({matrix:new Matrix4().compose(center,q,dims),color});
  }

  // A series of irregular rings, narrow at the tips. Sample a white tile
  // so the shaded bark can use the same draw call as the leaf canopies.
  branch(rings:[Point,number][],sides=7) {
    const base=this.xyz.length/3;
    const u=(solidWhite[0]+solidWhite[2]/2)/2048, v=1-(solidWhite[1]+solidWhite[3]/2)/1024;
    for(const [index,[[x,y,z],r]] of rings.entries()) {
      for(let j=0;j<sides;j++) {
        const a=j*tau/sides+.12*Math.sin(index*1.84+j*.7);
        const radius=r*(1+.094*Math.sin(j*4.7+index));
        this.xyz.push(x+radius*Math.cos(a),y,z+radius*Math.sin(a));
        this.uv.push(u,v);
        const tone=-Math.cos(a)*.81+Math.sin(a)*.57;
        this.color.setHex(tone>.88?0xb38b58:tone>.42?0x895b3e:tone>-.25?0x574033:0x372735);
        this.color.toArray(this.colors,this.colors.length);
        if(!index) continue;
        const p=base+index*sides, a0=p+j, a1=p+(j+1)%sides;
        this.indices.push(a0-sides,a0,a1,a1,a1-sides,a0-sides);
      }
    }
  }

  panel([x,y,z]:Point,w:number,h:number,source:Rect, tint=0xffffff, yaw=0, lean=0) {
    const [u,v,b,a]=source;
    const base=this.xyz.length/3;
    this.color.setHex(tint);
    // Avoid the neighbouring tile bleeding into the smallest mip levels.
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]) {
      const dx=(i-.5)*w;
      this.xyz.push(x+dx*Math.cos(yaw),y+j*h,z-dx*Math.sin(yaw)+lean*j);
      this.uv.push((u+2+(b-4)*i)/2048,1-(v+2+(a-4)*(1-j))/1024);
      this.color.toArray(this.colors,this.colors.length);
    }
    this.indices.push(base,base+1,base+2,base,base+2,base+3);
  }

  finish(map: CanvasTexture) {
    attachShadows(this);
    const solid=new BoxGeometry();
    const normals=solid.getAttribute('normal'), shade:number[]=[];
    for(let i=0;i<normals.count;i++) {
      const x=normals.getX(i),y=normals.getY(i),z=normals.getZ(i);
      const light=y===1 ? 1.32 : y===-1 ? .25 : x===-1 ? .93 : x===1 ? .43 : z===1 ? .84 : .6;
      shade.push(light, light*.97, light*.94 + Math.max(0,1-light)*.1);
    }
    solid.setAttribute('color',new Float32BufferAttribute(shade,3));
    const parts=new InstancedMesh(solid,new MeshBasicMaterial({vertexColors:true,toneMapped:false}),this.boxes.length);
    for(const [i,b] of this.boxes.entries()) {
      parts.setMatrixAt(i,b.matrix);
      parts.setColorAt(i,this.color.setHex(b.color));
    }
    parts.name='Apartments · fixtures';
    this.group.add(parts);
    if (!this.xyz.length) return;
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.indices);
    const panels=new Mesh(geo,new MeshBasicMaterial({
      map, toneMapped:false, vertexColors:true, alphaTest:.28, alphaToCoverage:true, side:DoubleSide,
    }));
    panels.name='Apartments · siding and gardens';
    this.group.add(panels);
  }
}

function sapling(b:Wing, x:number, z:number, scale=1) {
  b.shadows.push([x+.08,z,.86*scale,.64*scale]);
  const local=(u:number,v:number,w:number):Point=>[x+u*scale,v*scale,z+w*scale];
  const fork=local(.3,2.54,0), lean=.11*Math.sin(x);
  b.branch([[local(0,-.026,0),.35*scale],[local(.05,.36,.04),.235*scale],
    [local(lean,1.15,.11),.194*scale],[local(.22,2.02,.04),.167*scale],
    [fork,.202*scale],[local(.29,2.85,-.04),.062*scale]],10);
  for(let i=0;i<5;i++) {
    const dx=Math.sin(i*tau/5), dz=Math.cos(i*tau/5);
    b.branch([[local(dx*.48,-.026,dz*.48),.058*scale],
      [local(dx*.26,.16,dz*.26),.118*scale],[local(dx*.09+.07,.67,dz*.09+.04),.061*scale]],5);
  }
  for(let i=0;i<6;i++) {
    const a=i*2.4;
    const dx=Math.sin(a), dz=Math.cos(a);
    const tip:Point=[fork[0]+dx*1.51*scale,(4.3+b.random()*1.4)*scale,z+dz*1.44*scale];
    const elbow=local(.3+dx*.7,2.98+.28*Math.cos(a*2),dz*.58);
    const mid=local(.28+dx*1.21,3.75+.24*dx,dz*1.18);
    b.branch([[local(.26,2.04+.052*i,0),.149*scale],[elbow,.137*scale],
      [mid,.096*scale],[tip,.04*scale]]);
    if(i%2===0) b.branch([[elbow,.079*scale],[local(.58+dx*1.6,3.65,1.26*dz),.038*scale],
      [local(.8+dx*1.74,4.12,1.5*dz),.008*scale]],5);
    for(let k=0;k<3;k++) b.panel([tip[0]+(b.random()-.5)*scale,tip[1]-(1+b.random()*.4)*scale,tip[2]],
      scale*(3.9+b.random()),(2.3+b.random())*scale,crown,k?0xffffff:0xc4d3c4,k*2.25+a,(k-1)*scale);
  }
}

function facade(b:Wing,x:number,z:number,width:number,height:number,tint:number,base=true) {
  b.box(x,height*.5,z-2.54,width,height,5,0x804434);
  const cols=Math.ceil(width/10);
  for(let i=0;i<cols;i++) {
    const span=width/cols;
    b.panel([x-width/2+span*(i+.5),0,z],span+.004,height,brick,tint);
  }
  // The alley return is visible as the camera sweeps around the end line.
  for(const edge of [-1,1]) {
    const side=x+edge*(width*.5+.018);
    b.panel([side,0,z-2.54],5.04,height,brick,0xbb9baf,edge*Math.PI*.5);
    b.box(side,.315,z-2.54,.11,.63,5.03,0x564348);
    b.box(side,height-.08,z-2.54,.27,.16,5.12,0x937369);
  }
  b.box(x,height-.23,z,width+.12,.17,.32,0x412f35);
  b.box(x,height-.08,z,width+.42,.18,.46,0xc7aa85);
  if (base) {
    b.box(x,.32,z,width,.64,.2,0x67514b);
    b.box(x,.635,z,width,.08,.3,0xd3ad87);
  }
}

function windowBay(b:Wing,x:number,y:number,z:number,index:number) {
  b.panel([x,y,z+.03],1.18,1.87,pane(index%8));
  b.box(x,y-.055,z+.105,1.36,.1,.24,0x392b30);
  b.box(x,y-.01,z+.125,1.38,.1,.27,0xe5bf98);
  b.box(x,y+1.9,z+.03,1.36,.125,.19,0xd89773);
  if(index%5===1) {
    b.box(x,y+.22,z+.235,.92,.48,.49,0xdad2bd);
    b.box(x,y+.22,z+.489,.8,.36,.024,ink);
    for(let i=0;i<5;i++) b.box(x,y+.09+.062*i,z+.505,.77,.025,.03,0x8c8980);
    b.bar([x-.33,y-.45,z+.04],[x-.33,y-.03,z+.4],.051,iron);
  } else if(index%5===3) {
    b.box(x,y+.1,z+.22,1.05,.25,.33,iron);
    b.box(x,y+.2,z+.22,1.09,.05,.36,teal);
    b.panel([x,y+.08,z+.38],1.28,.54,flowers);
  }
}

// A walk-up vestibule with a cast stone lintel, painted double doors,
// a warm porch lamp and two seats for people watching from the stairs.
function stoop(b:Wing,x:number,z:number) {
  const rise=.184, count=8, top=count*rise;
  b.box(x,top/2,z+.5,3.15,top,1,0x987764);
  b.box(x,top+1.6,z+.15,3.2,3.2,.35,0x523332);
  b.box(x,top+1.4,z+.34,2.32,2.8,.08,ink);
  for(const side of [-1,1]) {
    const u=x+side*1.34;
    b.box(u,top+1.42,z+.36,.44,2.84,.45,0xdbb087);
    b.box(u,top+.38,z+.36,.51,.76,.54,0x92766a);
    b.box(u,top+2.78,z+.36,.53,.14,.52,cream);
    b.box(x+side*.51,top+1.16,z+.4,.97,2.32,.07,0x31595d);
    b.box(x+side*.51,top+1.46,z+.45,.73,1.26,.04,0x132737);
    b.box(x+side*.51,top+.45,z+.45,.71,.52,.04,0x193738);
    b.box(x+side*.11,top+.96,z+.52,.07,.3,.07,0xd99a61);
  }
  b.box(x,top+3,z+.34,3.26,.3,.75,0xbc9676);
  b.box(x,top+3.18,z+.34,3.45,.13,.82,0xefceae);
  b.box(x,top+2.61,z+.6,.41,.45,.29,ink);
  b.box(x,top+2.61,z+.64,.34,.31,.29,0xffebaf);
  for(let i=0;i<count;i++) {
    const h=(count-i)*rise, d=z+1.15+.29*i;
    b.box(x,h*.5,d,3,h,.29,0x987d6a);
    b.box(x,h-.028,d,3.1,.05,.34,0xe6c4a1);
    if (i%2===0 || i===count-1) for (const sign of [-1,1])
      b.box(x+sign*1.41,h+.43,d,.066,.92,.066,iron);
  }
  for (const side of [-1,1]) b.bar([x+side*1.41,top+.9,z+1.15],[x+side*1.41,rise+.9,z+3.18],.083,teal);
  addSpectator(b.group,'standing',5,x-.63,top,z+.84,.15,1.67);
  addSpectator(b.group,'standing',8,x+.38,top-rise*2,z+1.65,-.07,1.7);
  addSpectator(b.group,'standing',0,x-.21,top-rise*5,z+2.58,.22,1.81);
}

function gallery(b:Wing,x:number,z:number,reverse:boolean) {
  const floor=1.44, rise=3;
  for(let f=0; f<3; f++) {
    const y=floor+f*rise;
    for(const side of [-1,1]) {
      const edge=x+side*2.01;
      b.bar([edge,y-.75,z+.06],[edge,y-.07,z+1.47],.068,iron);
      for(let i=0;i<8;i++) b.box(edge,y+.44,z+.09+.2*i,.047,.91,.047,iron);
      b.box(edge,y+.89,z+.86,.09,.074,1.64,teal);
    }
    b.box(x,y-.1,z+.82,4.17,.16,1.67,iron);
    b.box(x,y-.06,z+1.65,4.18,.13,.07,teal);
    b.box(x,y-.005,z+1.65,4.18,.031,.083,0x96b6aa);
    for (let i=0; i<=20;i++) {
      const pos=x-2.04+.204*i, thick=i%5===0?.075:.041;
      b.box(pos,y+.45,z+1.65,thick,.9,thick,i%5===0 ? iron : teal);
    }
    b.box(x,y+.91,z+1.65,4.16,.087,.089,teal);
    b.box(x,y+.974,z+1.65,4.16,.033,.096,0x9cbdb0);
    b.box(x,y+.12,z+1.65,4.07,.05,.05,teal);
    const dir=f%2===Number(reverse) ? 1 : -1;
    for(let i=0;i<14;i++) {
      const px=x+dir*(1.52-i*.231), py=y+i*rise/14;
      b.box(px,py,z+.45,.26,.084,.8,iron);
      b.box(px,py+.036,z+.45,.255,.027,.819,0x52a0a1);
      if (i%3===0) b.box(px,py+.386,z+.84,.05,.82,.05,iron);
    }
    for(const lift of [0,.78]) b.bar([x+dir*1.55,y+lift,z+.86],[x-dir*1.69,y+rise+lift,z+.86],.079,teal);
    if (f<2) {
      addSpectator(b.group,'standing',f+2+Number(reverse),x-.61,y,z+1.26,.17,1.73);
      addSpectator(b.group,'standing',7-f*3,x+.42,y,z+1.21,-.13,1.65);
    }
  }
}

function clothesline(b:Wing, x:number, z:number, y:number, clock:{value:number}) {
  const vertices:number[]=[], colors:number[]=[], weights:number[]=[], indices:number[]=[];
  const color=new Color();
  const rope=(t:number):Point=>[x+t*9,y-4.8*t*(1-t)+.32*t,z+.8*t*(1-t)];
  for(let i=0;i<16;i++) b.bar(rope(i/16),rope((i+1)/16),.026,ink);
  const fabric=[cream,0x476899,0xf35b64,goldPaint,0x6a9fa6,cream,0xd28869];
  for(const [i,tint] of fabric.entries()) {
    const shirt=i===1 || i===4 || i===6;
    const start=.117+i*.112, w=(i%3===0 || shirt) ? .076 : .091;
    const h=shirt ? .86 : i%3===2 ? .66 : 1.01;
    for(let k=0;k<=6;k++) {
      const u=start+w*k/6;
      const [a,top,d]=rope(u);
      if(k===0 || k===6) b.box(a,top+.018,d,.046,.133,.047,0xd9b484);
      const v=weights.length;
      const shade=k%3===2 ? .66 : k%3===0 ? 1.14 : 1;
      for(const depth of [0,1]) {
        const length=(i===0 || i===3) && k===3 ? .58 : h;
        vertices.push(a,top-depth*(length+.044*Math.sin(k*2)),d+depth*Math.cos(k*2)*.074);
        weights.push(depth);
        color.setHex(tint).multiplyScalar(shade-.12*depth).toArray(colors,colors.length);
      }
      if(k) indices.push(v-2,v-1,v,v,v-1,v+1);
    }
    if(shirt) for(const side of [-1,1]) {
      const [a,top,d]=rope(side<0?start:start+w);
      const base=weights.length;
      for(const [dx,depth] of [[0,0],[.18,.08],[.11,.36],[-.07,.29]]) {
        vertices.push(a+dx*side,top-depth,d-depth*.05);
        color.setHex(tint).multiplyScalar(1-depth).toArray(colors,colors.length);
        weights.push(depth/h);
      }
      indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setAttribute('hem',new Float32BufferAttribute(weights,1));
  geo.setIndex(indices);
  const mat=new MeshBasicMaterial({vertexColors:true,toneMapped:false,side:DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.yardTime=clock;
    shader.vertexShader='attribute float hem; uniform float yardTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      float flutter=sin(yardTime*2.2+position.x*3.)+.38*sin(position.x*7.-yardTime*3.1);
      transformed.z+=hem*(.17+.15*flutter);
      transformed.y+=hem*.04*flutter;`);
  };
  const flags=new Mesh(geo,mat);
  flags.name='Apartments · laundry';
  b.group.add(flags);
}

function paintedWall(b:Wing,x:number,y:number,z:number,w:number,h:number) {
  b.box(x,y+h/2,z-.17,w+.12,h+.16,.31,0x512f37);
  b.panel([x,y,z],-w,h,mural,0xffd6cd);
  b.box(x,y+h+.05,z,w+.23,.125,.26,0xc49870);
}

function railing(b:Wing,z:number,half:number,count:number) {
  const step=half*2/count;
  for(let j=0;j<=count;j++) {
    const x=-half+step*j;
    b.box(x,.565,z,.087,1.13,.087,iron);
    b.box(x,1.12,z,.103,.103,.103,0x427475);
    if(j<count) b.panel([x+step/2,.07,z],step,.96,links);
  }
  b.box(0,1.045,z,half*2,.063,.075,0x326064);
  b.box(0,.08,z,half*2,.057,.054,iron);
}

function flowerTub(b:Wing,x:number,z:number) {
  b.shadows.push([x+.09,z,1.08,.64]);
  b.box(x,.23,z,1.36,.46,.62,0x994e38);
  b.box(x,.435,z,1.46,.1,.7,0xd68055);
  b.box(x,.485,z,1.32,.04,.58,0x432e28);
  b.panel([x,.39,z],1.84,.9,flowers,0xffeecc,.08);
  b.panel([x,.41,z+.13],1.33,.58,crown,0xadc5a6,-.28);
  b.panel([x-.41,.44,z],.89,.57,flowers,0xffeedd,1.16);
}

// Batch contact shadows with the props that cast them. The near side and
// its shadows must leave together, including when portrait exposes the walk.
function attachShadows(b:Wing) {
  const vertices:number[]=[],indices:number[]=[],colors:number[]=[];
  for(const [x,z,rx,rz] of b.shadows) {
    const base=vertices.length/3;
    vertices.push(x,-.006,z);
    colors.push(1,1,1,.64);
    for(let j=0;j<10;j++) {
      vertices.push(x+rx*Math.cos(tau*j/10),-.006,z+rz*Math.sin(tau*j/10));
      colors.push(1,1,1,0);
      indices.push(base,base+1+(j+1)%10,base+1+j);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const mesh=new Mesh(geometry,new MeshBasicMaterial({
    vertexColors:true,color:0x271c33,toneMapped:false,transparent:true,depthWrite:false,
  }));
  mesh.name='Apartments · contact shade';
  b.group.add(mesh);
}

// Full apartment blocks set back behind the near wings. The windows and
// recessed entrances move independently of the trees as the camera turns.
function innerCourt(b:Wing,end:boolean,reverse:boolean) {
  const side=reverse ? -1 : 1;
  const z=end ? -24.73 : -20.45;
  const levels=4;
  const width=end ? 18.8 : 13.8;
  facade(b,0,z,width,levels*3.08+1.12,reverse ? 0xd7ac9c : 0xc6aec1);
  b.box(0,.08,z+1.4,width,.19,3.02,0x887976);
  b.box(0,1.51,z+.11,3.36,2.98,.43,0x653c37);
  b.box(0,1.47,z+.345,2.84,2.98,.14,0x282c36);
  for (const sign of [-1,1]) {
    const x=sign*.63;
    b.box(x,1.43,z+.439,1.21,2.66,.09,reverse?0x245b5a:0x395266);
    b.box(x,1.82,z+.496,.98,1.52,.046,0x172837);
    b.box(x,2.39,z+.526,.98,.34,.019,0xc79769);
    b.box(sign*.18,1.28,z+.55,.048,.56,.08,cream);
    b.box(sign*1.58,1.49,z+.34,.23,3,.39,0xae8264);
    b.box(sign*1.65,2.39,z+.58,.17,.32,.13,0xffebbf);
    b.box(sign*2.31,levels*1.54,z+.1,.1,3.08*levels,.14,0x633c38);
    for (let level=0;level<levels;level++) {
      for (let i=0;i<(end?4:3);i++) {
        if (!i && !level) continue;
        windowBay(b,sign*(1.1+2.31*i),1.03+level*3.08,z,level*3+i+3+sign*side);
      }
    }
  }
  b.box(0,3.12,z+.762,4.14,.18,1.67,iron);
  b.box(0,3.06,z+1.61,4.2,.23,.115,reverse?0x297572:0xb85636);
  b.box(0,3.19,z+1.61,4.23,.055,.136,0xefbc96);
  b.box(.66,levels*3.08+1.7,z-2,3.8,1.42,2.65,0x694639);
  b.box(.66,levels*3.08+2.42,z-2,4,.085,2.87,0x916f5b);
}

// Two separate wings leave a through-view to the next block. One bank of
// viewers gathers on steps, the other leans over blue-green iron balconies.
function apartments(b:Wing, reverse:boolean, clock:{value:number}) {
  innerCourt(b,false,reverse);
  const z=-14.7, k=reverse?1:-1;
  const left=-10.75+k*.5, right=9.65-k*.56;
  for(const side of [-1,1]) {
    const x=side*10.7;
    facade(b,x,z,16.2,10.4,side===k ? 0xffe6d6 : 0xfff4e9);
    for(let i=0;i<7;i++) for(let level=0;level<3;level++) {
      const px=x+(i-3)*2.26;
      if(side<0 && level===0 && px>-14.5) continue;
      if(side<0 && level===1 && Math.abs(px-left)<2.34) continue;
      if(side<0 && level===1 && px>-9.24 && px<-2.8) continue;
      windowBay(b,px,1.16+level*3,z,i*9+level*3+2+side);
    }
    for(const edge of [-7.95,7.95]) {
      b.box(x+edge,5.18,z+.04,.17,10.31,.16,0x74392d);
      b.box(x+edge,5.18,z+.145,.062,10.31,.062,0xaf7050);
    }
  }
  stoop(b,left,z);
  gallery(b,right,z,reverse);
  paintedWall(b,-5.75,.66,z+.36,5.67,4.6);
  railing(b,-9.79,14.5,15);
  for(let i=0;i<34;i++) b.shadows.push([-13.15+i*26.3/33,-10.32+.06*Math.sin(2.4*i),.64,.32]);
  clothesline(b,-3.9,z+.14,4.68,clock);
  sapling(b,-5.85,-13.22,1.06);
  sapling(b,14.65,-13.28,1.19);
  sapling(b,.8,-19.2,1.1);
  flowerTub(b,5.66,-13.87);
  flowerTub(b,-14.52,-13.87);
  bike(b,2.96,-13.82,reverse ? 0xf07c57 : 0x61acc8);
  for(let j=0;j<8;j++) {
    const x=j*.87-3.2;
    b.panel([x,.06,-15.02],1.86,1.15,crown,0xf6fbca,.3*(j%3));
  }
}

function cookout(b:Wing,x:number,z:number,clock:{value:number}) {
  b.shadows.push([x+.18,z+.96,2.17,1.16],[x+2.74,z+1.22,.83,.82]);
  const corners:Point[]=[[x-2,2.25,z+1.54],[x+2,2.25,z+1.54],[x+2,2.25,z-1.54],[x-2,2.25,z-1.54]];
  const peak:Point=[x,3.23,z];
  const positions:number[]=[], colors:number[]=[];
  const pigment=new Color();
  for(const [i,p] of corners.entries()) {
    const q=corners[(i+1)%corners.length];
    const mid:Point=[(p[0]+q[0])/2,2.31,(p[2]+q[2])/2];
    positions.push(...p,...mid,...peak, ...mid,...q,...peak);
    for(const col of [0x497cc3,0x2054a0,0x3773c7,0x3474c3,0x5e9bea,0x67baf7]) {
      pigment.setHex(col).multiplyScalar(i%2===0 ? 1 : .66).toArray(colors,colors.length);
    }
    b.bar([p[0],0,p[2]],p,.06,0x1e436d);
    b.bar(p,peak,.04,0x9acff0);
    b.bar(p,q,.147,0x16438d);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  const canopy=new Mesh(geo,new MeshBasicMaterial({side:DoubleSide,vertexColors:true,toneMapped:false}));
  canopy.name='Apartments · cookout canopy';
  b.group.add(canopy);

  // Gingham table and condiment bottles, enamel grill and kettle legs.
  const table=x+.18;
  b.box(table,.78,z+1,2.95,.07,.82,cream);
  b.box(table,.56,z+1.4,2.94,.44,.04,cream);
  for(let i=0;i<20;i++) for(let j=0;j<3;j++) {
    if((i+j)%2===0) b.box(table+(i-9.5)*.147,.413+.147*j,z+1.43,.147,.147,.028,goldPaint);
  }
  for(const sign of [-1,1]) b.box(x+sign*1.14,.39,z+1,.1,.78,.61,ink);
  for(let i=0;i<5;i++) {
    const px=x+.65+i*.163;
    b.box(px,.944,z+1.14,.134,.259,.135,[0xd9392b,cream,goldPaint,0xe85539,0x338a7d][i]);
    b.box(px,1.11,z+1.14,.06,.073,.06,cream);
  }
  b.box(x-.72,1.04,z+1,.79,.44,.52,0xcf4520);
  b.box(x-.72,1.27,z+1,.86,.08,.54,cream);
  addSpectator(b.group,'standing',6,x-.16,0,z+.26,.16,1.76);
  const gx=x+2.74,gz=z+1.22;
  addSpectator(b.group,'standing',1,gx-.43,0,gz-.63,.21,1.75);
  for(let i=0;i<12;i++) {
    const dx=Math.sin(i*tau/12),dz=Math.cos(i*tau/12);
    b.bar([gx+.39*dx,.96,gz+.39*dz],[gx+.245*dx,.74,gz+.245*dz],.175,ink);
    b.bar([gx+.392*dx,1.08,gz+.392*dz],[gx+.392*Math.sin((i+1)*tau/12),1.08,gz+.392*Math.cos((i+1)*tau/12)],.059,0x82513d);
    if(i%4===0) b.bar([gx+.2*dx,.78,gz+.2*dz],[gx+.37*dx,0,gz+.37*dz],.057,iron);
  }
  b.box(gx,1.024,gz,.71,.047,.68,0xed6943);
  for(let i=0;i<5;i++) b.box(gx+(i-2)*.127,1.061,gz,.046,.052,.7,ink);
  const puffs=new BufferGeometry();
  const seeds:number[]=[];
  for(let i=0;i<11;i++) seeds.push(gx,1.12,gz);
  puffs.setAttribute('position',new Float32BufferAttribute(seeds,3));
  const steam=new Points(puffs,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{yardTime:clock,viewport:{value:720}},
    vertexShader:`
      uniform float yardTime,viewport;
      varying float age;
      void main(){
        age=fract(float(gl_VertexID)/11.+yardTime*.31);
        vec3 p=position;
        p.x+=age*(.46+.17*sin(yardTime*2.+age*7.));
        p.y+=age*1.62;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(.086+age*.49)*viewport*projectionMatrix[1][1]/gl_Position.w;
      }`,
    fragmentShader:`
      varying float age;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.975,.978,1.,.13*(1.-age)*(1.-smoothstep(.02,.5,r)));
      }`,
  }));
  steam.name='Apartments · grill wisps';
  steam.onBeforeRender=r=>{ steam.material.uniforms.viewport.value=r.domElement.height; };
  b.group.add(steam);
}

// The return trip faces a pair of bikes parked by the water station.
function bike(b:Wing,x:number,z:number,color:number) {
  b.shadows.push([x,z,1.21,.24]);
  for(const dx of [-.56,.56]) {
    const wheel=(i:number):Point=>[x+dx+.335*Math.cos(i*tau/20),.353+.335*Math.sin(i*tau/20),z];
    for(let i=0;i<20;i++) {
      b.bar(wheel(i),wheel(i+1),.048,ink);
      if(i%2===0) b.bar([x+dx,.353,z],wheel(i),.012,0xa4a9a9);
    }
  }
  const hub:Point=[x-.1,.31,z+.036], neck:Point=[x+.37,.77,z+.036], saddle:Point=[x-.25,.84,z+.036];
  b.bar([x-.56,.35,z],hub,.047,color);
  b.bar([x-.56,.35,z],saddle,.036,color);
  b.bar(hub,saddle,.064,color);
  b.bar(hub,neck,.067,color);
  b.bar(saddle,neck,.054,color);
  b.bar([x+.56,.35,z],neck,.057,color);
  b.bar(neck,[x+.3,1.09,z],.047,iron);
  b.box(x+.36,1.09,z,.094,.043,.46,ink);
  b.box(x-.26,.9,z,.34,.098,.157,ink);
}

function waterStation(b:Wing) {
  b.shadows.push([6,-16,2.33,.71],[8.6,-15.75,1.67,.48]);
  for(const x of [4.96,7.34]) {
    b.box(x,.28,-16.04,.16,.56,.51,iron);
    b.box(x,.62,-16.29,.13,.91,.11,iron);
  }
  for(let j=0;j<3;j++) {
    b.box(6.15,.55,-15.83-.18*j,2.81,.075,.16,0x5a8179);
    b.box(6.15,.7+.16*j,-16.27,2.81,.14,.078,teal);
  }
  b.box(5.57,.86,-16.02,.94,.54,.51,0xce3c28);
  b.box(5.57,1.14,-16.02,1.01,.11,.57,cream);
  b.box(6.52,.918,-16.02,.48,.66,.43,0x3654a0);
  b.box(6.52,1.28,-16.02,.53,.078,.47,cream);
  b.box(6.52,.856,-15.76,.073,.084,.15,cream);
  addSpectator(b.group,'standing',2,4,0,-16.11,.06,1.72);
  addSpectator(b.group,'seated',3,8.12,0,-15.7,-.15,1.32);
  addSpectator(b.group,'seated',8,9.13,0,-15.76,-.24,1.36);
  bike(b,-6.9,-15.45,0xf46342);
  bike(b,-8.61,-15.86,0x5dacc3);
}

// The blind end of one apartment block is the painted surface. Buttresses,
// windows, coping and leaders wrap the same masonry. No detached sign.
function paintedEnd(b:Wing, art:Texture) {
  const z=-19.74, width=18.24, height=6.86;
  facade(b,0,z,32.6,10.72,0xffe3d4,false);
  const wall=new Mesh(new PlaneGeometry(width,height),
    new MeshBasicMaterial({map:art,color:0xe7d8d4,toneMapped:false}));
  wall.position.set(0,.18+height/2,z+.018);
  wall.name='Apartments · painted gable';
  b.group.add(wall);
  // The same shallow base and lintel run through the adjoining windows.
  b.box(0,.085,z+.04,32.64,.18,.33,0x644b49);
  b.box(0,7.125,z+.08,32.73,.16,.37,0xab735c);
  b.box(0,7.24,z+.09,32.78,.09,.39,0xe2b492);
  for (let i=-6;i<=6;i++) windowBay(b,2.31*i,7.62,z,8+i);
  for (const s of [-1,1]) {
    for (let j=0;j<3;j++) for (let k=0;k<2;k++)
      windowBay(b,s*(10.7+j*2.2),1.04+3.08*k,z,2+j+3*k+s);
    const x=s*(width*.5+.07);
    b.box(x,5.31,z+.077,.25,10.5,.185,0x834f3b);
    b.box(x,5.28,z+.21,.086,10.45,.121,iron);
    for (let i=0;i<6;i++) b.box(x,.33+1.79*i,z+.23,.141,.081,.15,0x6a8782);
    b.box(x,10.53,z+.12,.155,.21,.32,0x433a42);
    sapling(b,11.72*s,-17.88,s===1 ? 1.08 : .92);
  }
  flowerTub(b,8.35,-17.3);
}

function courtyardEnd(b:Wing,reverse:boolean,clock:{value:number},art:Texture) {
  const side=reverse ? -1 : 1;
  if (reverse) {
    innerCourt(b,true,reverse);
    for(const sign of [-1,1]) {
      const x=sign*10.73, z=sign===side?-23.3:-20.9;
      facade(b,x,z,13.4,10.6,sign===side?0xeec4b9:0xe1ccd5);
      for(let i=0;i<6;i++) for(let f=0;f<3;f++)
        windowBay(b,x-5.5+2.21*i,1+f*3,z,i+f+2);
    }
  } else paintedEnd(b,art);
  railing(b,-14.63,9.79,10);
  // Leave clear views of the cookout, bikes and water station on the
  // return trip. Each pocket stands against the outside of the low rail.
  const watchers=reverse ? [-5.37,-4.66,-3.28,-2.56,2.49,3.43,4.69]
    : [-4.68,-3.5,-2.83,2.46,3.17,6.37,7.13];
  for(const [i,x] of watchers.entries()) {
    const z=-14.97+.07*Math.sin(3.8*x);
    addSilhouette(b.group,'block-crowd',i,x,0,z,Math.atan2(-x,-z),
      1.72+.12*Math.cos(4.5*x),.81+.08*Math.sin(2*x),x<0,0xd5d1ea);
    b.shadows.push([x,z,.52,.29]);
  }
  for(let i=0;i<18;i++) {
    const x=-5.12+i*.61;
    b.shadows.push([x,-15.82,.88,.81]);
    b.panel([x,0,-15.49-b.random()*.79],1.96,.66+b.random()*.88,
      i%5===0 ? flowers : crown,0xe6ebd5,.86*Math.sin(i*1.35));
  }
  if (reverse) for(const [x,z,r] of [[3.92,-21.72,.87],[-5.7,-19.13,1.04],[-3.2,-23.53,1.13],[6,-21.5,1.25]]) {
    sapling(b,x*side,z,r);
  }
  if (reverse) for(let i=0;i<15;i++) {
    const x=-6.6+i*.96, z=-23.45+b.random()*.38;
    // Keep the entrance visible above the hedge behind the basket.
    const h=.94+b.random()*.82+Math.min(1.44,Math.abs(x)*.46);
    if (Math.abs(x)<2.8) continue;
    b.panel([x,-.17,z],3.6,h,crown,0xc0deeb,.48*Math.sin(i*1.8));
  }
  flowerTub(b,side*12.46,-17.49);
  if(!reverse) {
    cookout(b,-8.02,-16.89,clock);
  } else {
    flowerTub(b,-9.42,-18.14);
    sapling(b,-10.53,-19.65,.89);
    waterStation(b);
    b.box(2.55,2.65,-17.49,.087,5.3,.087,iron);
    b.box(11.55,2.71,-17.49,.087,5.42,.087,iron);
    clothesline(b,2.55,-17.49,4.97,clock);
  }
}

// Paint shade into the paving. Only the strip outside the shared asphalt
// apron is visible. No per-frame shadows or moving patterns on the court.
function paving(root:Object3D, random:()=>number) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const width=48, depth=40;
  const c=canvas.getContext('2d')!;
  c.translate(512,512);
  c.scale(1024/width,1024/depth);
  function patch(x:number,z:number,w:number,h:number,color:string) {
    c.fillStyle=color; c.fillRect(x,z,w,h);
  }
  patch(-24,-20,48,40,'#64864b');
  patch(-20.6,-16,41.2,32,'#907668');
  const stones=['#cbb19d','#ceb5a1','#dcc4ad','#d5b59b','#c5a995'];
  for(let i=-16;i<16;i++) for(let j=-15;j<15;j++) {
    if(Math.abs(i)<10 && Math.abs(j)<8) continue;
    const x=i*1.28, z=j*1.06;
    patch(x,z,1.256,1.026,stones[Math.floor(random()*stones.length)]);
    patch(x,z,1.25,.057,'#efd9bc');
    patch(x,z+.08,.08,.94,'#af8f7455');
  }
  for(let i=0;i<2800;i++) {
    const x=random()*41-20.5,z=random()*32-16;
    if(Math.abs(x)<14.6 && Math.abs(z)<9) continue;
    patch(x,z,.12*random(),.07,i%2?'#8e584b4a':'#fff5c882');
  }
  for(const sign of [-1,1]) {
    c.save();
    c.scale(sign,sign);
    const shade=c.createLinearGradient(0,-15.35,0,-10.9);
    shade.addColorStop(0,'#39253852');
    shade.addColorStop(1,'#39253800');
    c.fillStyle=shade;
    c.fillRect(-21,-16,42,5.1);
    patch(16,-10.5,4.75,20.8,'#46304755');
    patch(15,-4,3.78,8,'#537642');
    patch(17,-1.54,7,3.08,'#bfa48c');
    patch(19,-1.41,5,2.82,'#e2c5aa');
    for(let j=0;j<5;j++) {
      patch(17.09+j*1.39,-1.5,.064,3,'#5c5a5286');
      patch(17.154+j*1.39,-1.5,.078,3,'#fff3d673');
    }
    patch(17.03,-.032,7,.064,'#9175699a');
    if(sign===1) {
      patch(14.95,-9.86,3.53,3.93,'#31213892');
      patch(16.63,4,1.78,6.9,'#54324877');
    } else {
      patch(18.9,-12,.87,24,'#54324877');
    }
    patch(22.05,-6.6,1.95,13.2,'#24364924');
    for(let i=0;i<14;i++) {
      c.fillStyle=i%2?'#e9ffaa20':'#1a3c343e';
      c.beginPath();
      c.ellipse(21.9+Math.cos(i*2)*.53,i-6.5,1.1,.48,.22*Math.sin(i),0,tau);
      c.fill();
    }
    for(const [x,z] of [[-5.85,-13.22],[14.65,-13.28],[19.13,-5.7*sign],[21.72,3.92*sign]]) {
      c.fillStyle='#1c234241';
      for(let j=0;j<65;j++) {
        const a=random()*tau,r=2.74*random();
        c.beginPath();
        c.ellipse(x+.42+r*Math.cos(a),z+.14+.68*r*Math.sin(a),.12+random()*.58,.09+random()*.46,a,0,tau);
        c.fill();
      }
    }
    c.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const mesh=new Mesh(new PlaneGeometry(width,depth),new MeshBasicMaterial({map,toneMapped:false}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-.014;
  mesh.name='Apartments · shaded paving';
  root.add(mesh);
}

export function detailProjects(root:Object3D, art:Texture) {
  let seed=36717;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const map=courtyardMap(random);
  const clock={value:0};
  paving(root,random);
  for(const side of [-1,1]) {
    const bank=new Wing(courtsideSection(root,'z',side*9.79),random);
    bank.group.rotation.y=side===1?Math.PI:0;
    apartments(bank,side===1,clock);
    bank.finish(map);
    const baseline=new Wing(courtsideSection(root,'x',side*14.63),random);
    baseline.group.rotation.y=-side*Math.PI*.5;
    courtyardEnd(baseline,side===-1,clock,art);
    baseline.finish(map);
  }
  return (_cam:CourtCamera,time:number)=>{clock.value=time;};
}
