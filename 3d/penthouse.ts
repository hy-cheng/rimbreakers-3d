import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, Object3D,
  PlaneGeometry, SRGBColorSpace, type BufferGeometry,
} from 'three';
import type { CourtCamera } from '../court';
import { courtsideSection } from './courtside';

// The gallery faces +Z. All four window walls use their own local +Z inward
// so the camera can clear a complete pane, its return and its fittings.
const halfLength = 15.9, halfWidth = 11.35, cornice = 5.65;
const ink = 0x090d16, slate = 0x212a39, steel = 0x45526a, pearl = 0xfff1db;
const gold = 0xfdd102, bronze = 0x865335, oak = 0x543932;
const sides = [-1, 1];
type Paint = CanvasRenderingContext2D;

// Baked cel values keep the thin brass reveals bright against backlit glass
// without a bank of point lights. Batches are local to each camera cutaway.
class Trim {
  readonly frame = new Matrix4();
  private readonly parts: { transform: Matrix4; tint: number }[] = [];
  add(x: number, y: number, z: number, width: number, height: number, depth: number, tint: number) {
    this.parts.push({ transform: new Matrix4().makeScale(width, height, depth).setPosition(x, y, z).premultiply(this.frame), tint });
  }

  install(parent: Object3D, geometry: BufferGeometry, name: string) {
    const n = geometry.getAttribute('normal'), shade: number[] = [];
    for (let i = 0; i < n.count; i++) {
      let v = n.getY(i) > .5 ? 1.45 : n.getY(i) < -.5 ? .28 :
        .55 + .36 * n.getZ(i) - .19 * n.getX(i);
      // A slim vertical catch along the curved metal and glass.
      if (geometry instanceof CylinderGeometry && n.getY(i) === 0) {
        v *= .48 + 2 * Math.max(0, 1 - 3.5 * Math.abs(n.getX(i) + .38));
      }
      shade.push(v, v, v * (n.getY(i) > .5 ? 1.14 : 1));
    }
    geometry.setAttribute('color', new Float32BufferAttribute(shade, 3));
    const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const fittings = new InstancedMesh(geometry, material, this.parts.length);
    const color = new Color();
    this.parts.forEach(({transform, tint}, i) => {
      fittings.setMatrixAt(i, transform);
      fittings.setColorAt(i, color.setHex(tint));
    });
    fittings.name = name;
    parent.add(fittings);
  }
}

function finish(w: number, h: number, paint: (c: Paint, w: number, h: number) => void, glass = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!, w, h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshBasicMaterial({ map, toneMapped: false, transparent: glass, depthWrite: !glass });
}

function panel(parent: Object3D, material: MeshBasicMaterial, name: string,
  x: number, y: number, z: number, w: number, h: number, flat = false) {
  const mesh = new Mesh(new PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  if (flat) mesh.rotation.x = -Math.PI / 2;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

// Cool blue window spill on veined black stone. Paint once on selection.
function marble(c: Paint, w: number, h: number) {
  const light = c.createLinearGradient(0, 0, w * .23, h);
  light.addColorStop(0, '#0b101b');
  light.addColorStop(.42, '#172336');
  light.addColorStop(.72, '#101725');
  light.addColorStop(1, '#19273b');
  c.fillStyle = light;
  c.fillRect(0, 0, w, h);

  let seed = 46512;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function vein(x: number, y: number, dx: number, dy: number, width: number, steps: number) {
    c.strokeStyle = width > 1 ? '#c7d8ed40' : '#b4c4da23';
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    for (let n = 0; n < steps; n++) {
      const delta = .6 + rand();
      x += dx * delta + (rand() - .5) * 14;
      y += dy * delta + (rand() - .5) * 15;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  for (let n = 0; n < w * h / 5800; n++) {
    const x = rand() * w, y = rand() * h, dy = rand() * 10 - 5;
    vein(x, y, 5, dy, .4 + rand() * .77, 3 + rand() * 24);
    vein(x, y, -4, dy * .5, .47, 4 + rand() * 12);
  }
}

function lampWall(c: Paint, w: number, h: number) {
  marble(c, w, h);
  const edge = c.createLinearGradient(0, 0, w, 0);
  edge.addColorStop(0, '#030509e6');
  edge.addColorStop(.16, '#98c7ff1a');
  edge.addColorStop(.43, '#0e121f00');
  edge.addColorStop(.86, '#90aadd16');
  edge.addColorStop(1, '#040609b5');
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
  const glow = c.createRadialGradient(w / 2, h * .55, 8, w / 2, h * .55, w * .57);
  glow.addColorStop(0, '#fff0ccaa');
  glow.addColorStop(.43, '#ffbb704d');
  glow.addColorStop(1, '#d5954b00');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
}

function glazing(c: Paint, w: number, h: number) {
  const wash = c.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, '#31507751');
  wash.addColorStop(.33, '#96d0ff08');
  wash.addColorStop(.85, '#c2e7ff14');
  wash.addColorStop(1, '#6884b74d');
  c.fillStyle = wash;
  c.fillRect(0, 0, w, h);
  c.transform(1, 0, -.72, 1, 0, 0);
  for (const x of [.075, .43, .91]) {
    c.fillStyle = '#d8effd10';
    c.fillRect(w * x, 0, w * .05, h);
    c.fillStyle = '#f7fbff17';
    c.fillRect(w * (x + .056), 0, w * .005, h);
  }
}

// A stepped coffer return runs along the perimeter, above the glazing.
// Continue its recesses up the wall for tall portrait frames without
// placing a solid roof between the broadcast camera and the court.
function coffers(c: Paint, w: number, h: number) {
  c.fillStyle = '#1e1719';
  c.fillRect(0, 0, w, h);
  let y = h;
  // Rows widen towards the viewer. The 16:9 lens only sees the first row.
  for (let width = w / 7; y > 0; width *= 1.22) {
    const depth = width * .46;
    const beam = (column: number, row: number) => w / 2 + column * width * (1 + row * .22);
    for (let i = -3; i <= 3; i++) {
      const inset = (d: number, low: number, high: number, color: string | CanvasGradient) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(beam(i - .5 + d, low), y - low * depth);
        c.lineTo(beam(i + .5 - d, low), y - low * depth);
        c.lineTo(beam(i + .5 - d, high), y - high * depth);
        c.lineTo(beam(i - .5 + d, high), y - high * depth);
        c.fill();
      };
      // Project the fascia, shadow gap, warm cove and timber separately.
      inset(.006, .014, .986, '#0c0b11');
      inset(.016, .041, .97, '#64483a');
      inset(.024, .055, .951, '#3f2a24');
      inset(.041, .092, .913, '#100f15');
      inset(.049, .112, .898, '#977158');
      inset(.059, .138, .88, '#201719');
      inset(.064, .148, .20, '#ffc38a');
      inset(.067, .152, .168, '#ffe7bd');
      const timber = c.createLinearGradient(0, y - depth * .17, 0, y - depth * .85);
      timber.addColorStop(0, '#8c5c40');
      timber.addColorStop(.14, '#50342a');
      timber.addColorStop(.30, '#1e1619');
      timber.addColorStop(.41, '#342421');
      timber.addColorStop(.82, '#3d2c2b');
      timber.addColorStop(1, '#141016');
      inset(.069, .17, .864, timber);
      for (let k = 0; k < 19; k++) {
        const t = .19 + k * .034;
        inset(.073, t, t + .009, k % 3 ? '#b6997320' : '#0609124d');
      }
      const x = beam(i, .48);
      if (x < .09 * w || x > .91 * w) continue;
      c.save();
      c.translate(x, y - .48 * depth);
      c.scale(width, depth);
      const halo = c.createRadialGradient(0, 0, .02, 0, 0, .27);
      halo.addColorStop(0, '#ffe1aea8');
      halo.addColorStop(.37, '#ffb56c51');
      halo.addColorStop(1, '#ffb56c00');
      c.fillStyle = halo;
      c.fillRect(-.28, -.28, .56, .56);
      const ring = (r: number, tint: string) => {
        c.fillStyle = tint;
        c.beginPath();
        c.ellipse(0, 0, r, 1.21 * r, 0, 0, 2 * Math.PI);
        c.fill();
      };
      ring(.049, '#160e0e');
      ring(.036, '#f9ab65');
      ring(.025, '#fff8e4');
      c.restore();
    }
    y -= depth;
  }
  const shade = c.createLinearGradient(0, h, 0, 0);
  shade.addColorStop(0, '#07091000');
  shade.addColorStop(1, '#0b1025cf');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

// A single bevel bridges the two pilasters. This avoids stacking two
// sconces on top of one another when looking down a sideline.
function corner(wall: Object3D, t: Trim, s: number, stone: MeshBasicMaterial) {
  const x = s * (halfLength - .94), angle = -s * Math.PI / 4;
  const panelFace = panel(wall, stone, 'Veined marble', x, cornice / 2, .94, 2.18, cornice);
  panelFace.rotation.y = angle;
  t.frame.makeRotationY(angle).setPosition(x, 0, .94);
  for (const edge of sides) {
    t.add(edge * .91, cornice / 2, .012, .06, cornice, .035, ink);
    t.add(edge * .91, cornice / 2, .036, .024, cornice, .021, gold);
  }
  for (const y of [.36, 1.65, 4.52]) {
    t.add(0, y, .01, 1.8, .045, .03, ink);
    t.add(0, y + .022, .029, 1.8, .014, .01, bronze);
  }
  t.add(0, .155, .06, 1.78, .31, .12, ink);
  t.add(0, .294, .12, 1.78, .018, .016, bronze);
  t.add(0, cornice - .18, .055, 1.82, .36, .11, ink);
  t.add(0, cornice - .34, .116, 1.83, .032, .023, bronze);

  // Ribbed opal light with dark end caps.
  const y = cornice * .45;
  t.add(0, y, .05, .44, 1.34, .09, ink);
  t.add(0, y, .13, .351, 1.22, .165, bronze);
  t.add(0, y, .16, .288, 1.14, .188, 0xffd6a0);
  t.add(0, y, .26, .194, 1.08, .034, pearl);
  for (const edge of sides) {
    // Floating opal sleeve held between stepped bronze fins.
    t.add(edge * .23, y, .072, .06, 1.5, .126, ink);
    t.add(edge * .218, y, .142, .022, 1.44, .019, bronze);
    t.add(edge * .26, y, .123, .015, .84, .024, 0xffd5ac);
    t.add(edge * .155, y, .255, .03, 1.18, .04, ink);
    t.add(edge * .097, y, .284, .012, 1.14, .015, bronze);
    t.add(0, y + edge * .57, .18, .374, .063, .256, ink);
    t.add(0, y + edge * .53, .18, .356, .022, .262, gold);
  }
  t.frame.identity();
}

// The bronze inlay sits on the west baseline, centred behind the hoop.
function lobby(wall: Object3D, t: Trim, span: number, stone: MeshBasicMaterial) {
  const w=2*span;
  t.add(0,2.78,0,w,5.59,.12,0x101421);
  t.add(0,.1,.102,w,.22,.22,ink);
  t.add(0,.226,.166,w,.026,.165,0xbd8862);
  t.add(0,5.44,.167,w,.23,.31,0x352223);
  t.add(0,5.287,.154,w,.053,.17,0xffdeae);
  for(const s of sides) {
    panel(wall,stone,'West marble pier',s*7.72,2.77,.092,3.34,5.1);
    for (const edge of [6.24,9.21]) t.add(s*edge,2.74,.154,.025,5.08,.04,0xe0a572);
    t.add(s*7.72,2.8,.131,.344,1.87,.112,bronze);
    t.add(s*7.72,2.8,.226,.213,1.67,.145,pearl);
    t.add(s*7.72,2.8,.31,.028,1.86,.027,bronze);
  }
  for (const s of sides) {
    t.add(s*5.99,2.84,.17,.078,4.69,.136,bronze);
    t.add(0,2.84+s*2.31,.172,11.98,.06,.14,bronze);
    t.add(s*5.87,2.84,.178,.016,4.421,.129,0xffdeb4);
    t.add(0,2.84+s*2.21,.184,11.74,.016,.13,0xffdeb4);
  }
  const relief=finish(2048,768,(c,w,h)=>{
    marble(c,w,h);
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#070f1d80');
    sky.addColorStop(1,'#361f2566');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.save(); c.translate(w/2,h*.806);
    for(let j=0;j<198;j++) {
      c.rotate(Math.PI/99);
      c.strokeStyle='#eac68a7d';c.lineWidth=j%3?1:3;c.beginPath();
      c.moveTo(0,-285);c.lineTo(0,-1250);c.stroke();
    }
    c.restore();
    const brass=c.createLinearGradient(0,0,w,h*.55);
    for(const [j,color] of ['#8f5843','#ffe4b8','#9e6c50','#f5c794','#a96f4b','#ffe2b0','#c0875e'].entries())
      brass.addColorStop(j/6,color);
    c.fillStyle=brass;c.beginPath();c.arc(w/2,h*.806,277,0,2*Math.PI);c.fill();
    let seed=1974;
    const roll=() => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    c.fillStyle='#0d1524';c.strokeStyle=brass;c.lineWidth=3;
    function tower(x:number,y:number,width:number,tiers:number) {
      for (let i=0;i<=tiers;++i) {
        const u=width*(.35+.65*i/Math.max(tiers,1)),v=y+i*47;
        c.fillRect(x-u*.5,v,u,h);
        c.strokeRect(x-u*.5,v,u,h);
        for(let j=0;j<5;j++) c.fillRect(x-u*.34+j*u*.17,v+6,.039*u,h);
        c.save();c.fillStyle=brass;
        for(let j=0;j<5;j++) c.fillRect(x-u*.34+j*u*.17,v+10,.023*u,h);
        c.restore();
      }
    }
    for(const s of sides) {
      for(let k=0;k<20;++k) tower(w/2+s*(72+50*k),h*(.245+roll()*.488),52+roll()*93,2);
    }
    tower(w/2,57,17,1);tower(w/2,135,183,5);
    for(let j=0;j<34;++j) tower(j*64,525+roll()*162,104+roll()*39,1);
  });
  panel(wall,relief,'Bronze skyline inlay',0,2.84,.099,11.98,4.63);
}

// The gallery looks across the floor into a walnut and marble salon.
// The long wall sits clear of the two corner sconces, inside its cutaway.
function salon(wall: Object3D, t: Trim, span: number) {
  const w=2*span;
  t.add(0,2.78,0,w,5.59,.12,0x101421);
  t.add(0,.1,.102,w,.22,.22,ink);
  t.add(0,.226,.166,w,.026,.165,0xbd8862);
  t.add(0,5.44,.167,w,.23,.31,0x352223);
  t.add(0,5.287,.154,w,.053,.17,0xffdeae);
  for(const side of sides) {
    for (const x of [6.71,12.87]) {
      const a=x*side;
      t.add(a,2.73,.17,1.21,5.01,.18,0x2e2226);
      for(let n=-5; n<=5; ++n) t.add(a+n*.098,2.73,.28,.061,5.04,.057,n%2?0x674134:0x755039);
      for(const j of sides) t.add(a+j*.58,2.73,.3,.024,5.04,.05,0xefbe89);
      t.add(a,2.86,.332,.344,1.84,.15,ink);
      t.add(a,2.86,.42,.214,1.61,.163,0xffeac3);
      for(const j of sides) t.add(a+j*.114,2.86,.47,.021,1.87,.124,bronze);
    }
  }
  const back=finish(1024,512,(c,W,H)=>{
    marble(c,W,H);
    for (const v of [0,.5,1]) {
      const halo=c.createRadialGradient(v*W,0,1,v*W,0,H);
      halo.addColorStop(0,'#ffebc68a'); halo.addColorStop(.48,'#db854221'); halo.addColorStop(1,'#ad624400');
      c.fillStyle=halo; c.fillRect(0,0,W,H);
    }
  });
  for (const side of sides) panel(wall,back,'Waiting bay',side*9.8,2.77,.087,4.97,5.1);
  const doors = finish(384, 512,(c,w,h) => {
    const glow = c.createLinearGradient(0,0,w,h*.21);
    for (const [i,tint] of ['#4e3132','#ae7151','#ffe2b4','#9d6346','#815339','#ac7551','#4d332b'].entries())
      glow.addColorStop(i/6,tint);
    c.fillStyle = glow;
    c.fillRect(0,0,w,h);
    for (let j=0; j<40; ++j) {
      c.fillStyle = j % 7 ? '#140d2010' : '#ffefd222';
      c.fillRect(j*w/40,0,2,h);
    }
    c.strokeStyle = '#593535';
    c.lineWidth = 3;
    for (const s of sides) {
      c.save();
      c.translate(w/2,0);
      c.scale(s,1);
      for (let j=0; j<4; ++j) {
        c.beginPath();
        c.moveTo(w*(.08+j*.03),h);
        c.lineTo(w*(.08+j*.03),h*(.22-.032*j));
        c.lineTo(w*(.29+j*.03),h*(.13-.032*j));
        c.lineTo(w*(.29+j*.03),h);
        c.stroke();
      }
      c.restore();
    }
  });

  for (const s of sides) {
    const x = 9.8*s;
    // Recessed bronze doors, return, threshold and call station.
    t.add(x,1.99,.063,3.48,3.98,.105,0x36272a);
    t.add(x,1.76,.148,2.98,3.52,.15,ink);
    panel(wall,doors,'Bronze elevator doors',x,1.57,.231,2.26,3.14);
    t.add(x,1.58,.243,.035,3.16,.022,ink);
    t.add(x,.018,.3,2.91,.038,.45,0x977762);
    for (const edge of sides) {
      t.add(x+edge*1.49,1.76,.218,.12,3.52,.26,bronze);
      t.add(x+edge*1.415,1.76,.36,.037,3.52,.026,pearl);
      t.add(x+edge*1.185,1.62,.237,.068,3.24,.067,0x9a694e);
      t.add(x+edge*1.275,1.62,.255,.1,3.24,.05,0x4e3931);
    }
    for (let k=0; k<3; ++k) {
      t.add(x,3.52+k*.19,.149,3.11-k*.42,.19,.39-k*.043,bronze);
      t.add(x,3.6+k*.19,.352-k*.021,3.12-k*.42,.034,.036,0xffd9ae);
    }
    t.add(x,3.347,.246,.83,.198,.063,0x151a24);
    for (let k=0; k<7; ++k) {
      t.add(x+(k-3)*.1,3.347,.286,.061,.092,.025,k === (s>0 ? 4 : 2) ? gold : 0x6b5144);
    }
    t.add(x-s*1.69,1.21,.151,.16,.4,.14,slate);
    for (const side of sides) t.add(x-s*1.69,1.21+side*.09,.228,.064,.052,.033,pearl);
  }
  for (const s of sides) {
    t.add(s*5.99,2.84,.17,.078,4.69,.136,bronze);
    t.add(0,2.84+s*2.31,.172,11.98,.06,.14,bronze);
    t.add(s*5.87,2.84,.178,.016,4.421,.129,0xffdeb4);
    t.add(0,2.84+s*2.21,.184,11.74,.016,.13,0xffdeb4);
  }
  const bench=(x:number,count:number,leather:number) => {
    const w=count*.46;
    t.add(x,.18,.49,w-.15,.36,.62,ink);
    t.add(x,.3,.53,w+.13,.083,.81,bronze);
    for(let i=0; i<count; ++i) {
      const seat=x+(i-(count-1)*.5)*.46;
      t.add(seat,.414,.552,.448,.168,.82,leather);
      t.add(seat,.834,.257,.448,.655,.19,leather);
      t.add(seat,1.162,.26,.45,.018,.21,0xb98e6d);
    }
    for(const s of sides) t.add(x+s*(w*.5+.074),.53,.53,.147,.506,.864,leather);
  };
  panel(wall,back,'Blue velvet room',0,2.84,.11,11.9,4.61);
  t.add(0,4.74,.47,11.7,.48,1.04,oak);
  t.add(0,4.51,.9,11.7,.048,.064,pearl);
  for (const s of sides) {
    bench(2.24*s,7,0x145366);
    for(let i=0;i<13;++i){
      const x=s*(4.47+i*.108);
      t.add(x,2.64,.23+.06*Math.sin(i*2),.139,3.97,.21,i%2 ? 0x552534 : 0x873542);
      t.add(x,4.69,.19,.126,.45,.058,0x753042);
    }
    for(const v of [2.16,3.37]){
      t.add(s*v,.376,1.302,.05,.62,.05,bronze);
      t.add(s*v,.062,1.302,.47,.11,.36,ink);
      t.add(s*v,.708,1.302,.65,.067,.48,0xb49062);
      t.add(s*v,.751,1.302,.66,.026,.49,slate);
      t.add(s*v,.846,1.302,.104,.17,.104,0xd5cabb);
    }
  }
  for(let i=-2; i<=2; ++i){
    const x=i*1.81, y=3.55-.23*(i%2===0 ? 0:1);
    t.add(x,(y+4.6)/2,.753,.029,4.6-y,.023,bronze);
    t.add(x,y+.03,.754,.418,.54,.418,0xffe5bf);
    for(const s of sides)t.add(x,y+s*.249+.03,.756,.433,.051,.433,bronze);
    const halo=finish(192,192,(c,w,h)=>{
      const glow=c.createRadialGradient(96,96,3,96,96,96);
      glow.addColorStop(0,'#ffe0afbd');glow.addColorStop(.34,'#f4974d69');glow.addColorStop(1,'#d3743f00');
      c.fillStyle=glow;c.fillRect(0,0,w,h);
    },true);
    panel(wall,halo,'Pendant glow',x,y,.19,2.55,2.44);
  }
}

function windows(wall: Object3D, sideline: boolean,
  stone: MeshBasicMaterial, glass: MeshBasicMaterial, ceiling: MeshBasicMaterial, entrance: boolean) {
  const half = sideline ? halfLength : halfWidth, bays = sideline ? 7 : 5;
  const t = new Trim(), span = half - 1.95, h = cornice;
  if (entrance && sideline) salon(wall,t,span);
  else if (entrance) lobby(wall,t,span,stone);
  else {
    panel(wall, glass, 'Sky glazing', 0, h / 2, 0, span * 2, h);
    // Evenly spaced jambs straddle the centre line and the five seats.
    for (let i = 0; i <= bays; i++) {
      const x = (i / bays * 2 - 1) * span;
      t.add(x, h / 2, .034, .105, h, .136, ink);
      t.add(x, h / 2, .11, .064, h, .036, slate);
      t.add(x + .025, h / 2, .135, .015, h, .012, 0x829bb3);
    }
    t.add(0, 3.78, .035, 2 * span, .086, .108, ink);
    t.add(0, 3.802, .094, 2 * span, .018, .018, steel);
    t.add(0, .112, .085, 2 * span, .24, .25, ink);
    t.add(0, .22, .194, 2 * span, .065, .105, steel);
    t.add(0, .19, .25, 2 * span, .014, .024, pearl);
    t.add(0, .097, .225, 2 * span, .071, .045, 0x191926);
    t.add(0, .065, .25, 2 * span, .017, .022, bronze);
  }
  for (const s of sides) {
    const x = s * (span + (half - span) / 2);
    t.add(x, h / 2, .07, half - span, h, .28, ink);
    if (sideline) corner(wall, t, s, stone);
    for (const edge of [span + .075, span + .22, half - .18]) {
      t.add(edge * s, h / 2, .233, .083, h, .045, ink);
      t.add(edge * s, h / 2, .26, .023, h, .014, edge === span + .075 ? gold : bronze);
    }
  }

  panel(wall, ceiling, 'Coffered walnut', 0, h + 16.96, .22, 2 * half, 34);
  t.add(0, h - .06, .12, 2 * half, .22, .35, ink);
  t.add(0, h, .216, 2 * half, .105, .4, oak);
  t.add(0, h + .03, .42, 2 * half, .028, .02, pearl);
  t.add(0, h + .15, .36, 2 * half, .1, .32, 0x291e1e);
  for (let i = -3; i <= 3; i++) {
    t.add(i * 2 * half / 7, h + .206, .42, .15, .023, .025, pearl);
  }
  t.install(wall, new BoxGeometry(), 'Penthouse frames and sconces');
}

function stageSurface(c: Paint, w: number, h: number) {
  marble(c, w, h);
  const sheen = c.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, '#d3efff66');
  sheen.addColorStop(.3, '#b3d8ff5e');
  sheen.addColorStop(1, '#6789a817');
  c.fillStyle = sheen;
  c.fillRect(0, 0, w, h);
  for (let i = -3; i <= 3; i++) {
    const x = w / 2 + i * w * 4 / 24;
    const ray = c.createLinearGradient(x - w / 14, 0, x + w / 14, 0);
    ray.addColorStop(0, '#daecff00');
    ray.addColorStop(.5, '#daecff88');
    ray.addColorStop(1, '#daecff00');
    c.fillStyle = ray;
    c.fillRect(x - w / 14, 0, w / 7, h);
  }
  c.save();
  c.scale(w / 24, h / 1.88);
  for (let i = -4; i <= 4; i++) {
    c.save();
    c.translate(12 + 2 * i, i % 2 ? 1.03 : .98);
    c.scale(i % 2 ? .5 : 1.38, i % 2 ? .43 : .68);
    const shadow = c.createRadialGradient(0, 0, .08, 0, 0, 1);
    shadow.addColorStop(0, '#060917fc');
    shadow.addColorStop(.53, '#060919cf');
    shadow.addColorStop(1, '#06091900');
    c.fillStyle = shadow;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  c.restore();
}

function gallery(wall: Object3D, stone: MeshBasicMaterial) {
  const steps = new Trim(), tables = new Trim();
  // Three illuminated nosings lead up to the seated silhouettes. Match
  // the contact shadows to the chair cards at z=-10.42 and table stems.
  for (let i = 0; i < 3; i++) {
    const width = 24.6 - .3 * i, top = .18 * (i + 1), front = 2.58 - .35 * i;
    steps.add(0, top / 2 - .01, front / 2, width, top + .02, front, ink);
    steps.add(0, top - .035, front, width + .02, .068, .094, slate);
    steps.add(0, top - .055, front + .05, width, .033, .026, 0xffdfb8);
    steps.add(0, top - .081, front + .04, width - .1, .018, .024, bronze);
    if (i < 2) {
      steps.add(0, top + .001, front - .158, width, .004, .31, 0x344057);
      steps.add(0, top + .005, front - .285, width, .008, .06, 0x151b2b);
    }
  }
  for (const s of sides) {
    steps.add(s * 12.95, .244, .87, 1.9, .51, 1.74, slate);
    panel(wall, stone, 'Marble return', s * 12.95, .245, 1.75, 1.88, .49);
    steps.add(s * 12.95, .5, .87, 1.9, .034, 1.79, 0x354356);
    steps.add(s * 12.95, .46, 1.76, 1.9, .036, .025, bronze);
    steps.add(s * 12.95, .059, 1.77, 1.9, .118, .06, ink);
  }
  const deck = finish(1536, 128, stageSurface);
  panel(wall, deck, 'Polished gallery', 0, .544, .94, 24, 1.88, true);

  for (const x of [-6, -2, 2, 6]) {
    const z = halfWidth - 10.34;
    const disc = (y: number, radius: number, height: number, color: number) =>
      tables.add(x, .54 + y, z, radius * 2, height, radius * 2, color);
    disc(.029, .244, .051, ink);
    disc(.059, .231, .016, gold);
    disc(.071, .227, .013, 0x23212a);
    disc(.26, .035, .42, ink);
    for (const s of sides) {
      tables.add(x + s * .075, .8, z, .026, .42, .026, bronze);
      tables.add(x + s * .133, .8, z, .023, .42, .023, bronze);
    }
    disc(.485, .362, .037, ink);
    disc(.512, .37, .018, gold);
    disc(.536, .367, .031, 0x434459);
    disc(.609, .069, .121, 0xb6cdd3);
    disc(.672, .073, .012, pearl);
    disc(.681, .055, .011, 0x52352b);
  }
  steps.install(wall, new BoxGeometry(), 'Marble stair');
  tables.install(wall, new CylinderGeometry(.5, .5, 1, 16), 'Gallery tables');
}

// The near plane cuts through the sides of the room during a turn. Continue
// the marble below those openings, including the near Broadcast cutaway.
// Stop it at intact panes so the city remains visible through the glass.
function surround(root: Object3D) {
  const floor = finish(1024, 768, marble);
  const map = floor.map!;
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  map.repeat.set(13, 17);
  const near = { value: 5 };
  floor.onBeforeCompile = shader => {
    shader.uniforms.roomNear = near;
    shader.vertexShader = 'varying vec2 vMarble;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vMarble = (modelMatrix * vec4(transformed, 1.)).xz;
    `);
    shader.fragmentShader = 'varying vec2 vMarble; uniform float roomNear;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        const vec2 room = vec2(${halfLength}, ${halfWidth});
        vec2 ray = vMarble - cameraPosition.xz;
        vec2 exits = (room - sign(ray) * cameraPosition.xz) / max(abs(ray), vec2(.0001));
        float t = min(exits.x, exits.y);
        // t is the fraction of the eye-to-floor ray at the far wall.
        if (t < 1. && t > roomNear * gl_FragCoord.w &&
            all(lessThanEqual(abs(cameraPosition.xz + t * ray), room + .0001))) discard;
      `);
  };
  panel(root, floor, 'Penthouse surround', 0, -.025, 0,
    map.repeat.x * 2 * halfLength, map.repeat.y * 2 * halfWidth, true);
  return (cam: CourtCamera) => { near.value = cam.lens.near; };
}

export function detailPenthouse(root: Object3D) {
  const stone = finish(256, 768, lampWall);
  const glass = finish(1024, 256, glazing, true);
  const ceiling = finish(1536, 1152, coffers);
  for (const axis of ['x', 'z'] as const) {
    for (const s of sides) {
      const side = axis === 'z';
      const position = s * (side ? halfWidth : halfLength);
      const wall = new Group();
      wall.name = 'Gallery ' + axis + s;
      wall.position[axis] = position;
      wall.rotation.y = side ? (s > 0 ? Math.PI : 0) : -s * Math.PI / 2;
      courtsideSection(root, axis, position).add(wall);
      windows(wall, side, stone, glass, ceiling, side ? s > 0 : s < 0);
      if (side && s < 0) gallery(wall, stone);
    }
  }
  return surround(root);
}
