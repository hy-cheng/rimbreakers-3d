import { flatKit } from './flatKit';
import { soraiaHemFold } from './soraiaKit';
import type { Point } from './body';
import { clamp, type Ctx } from './ink';
import { stridePelvis } from './strideFlow';

type Image = HTMLImageElement | HTMLCanvasElement;
type Tile = { image: Image; x: number; y: number };
type Bone = (c: Ctx, tile: Tile, from: Point, to: Point, width: number, side: number, u: number, v: number) => void;
type Stance = {
  guardPanel?: { image?: Image; nearest: number; open: number };
  right?: readonly number[]; view?: string; profile?: boolean; faceQuarter?: string;
  hip: number; twist: number; lean: number; dir: number;
  keySide?: number; illustrated?: string; quarter?: string; spine?: { chest: number };
};

// Centre and inner radius of the armhole in the authored profile drawings.
// Kenzo's unbroken jacket already has a continuous shoulder.
const armholes: Record<string, [number,number,number,number]> = {
  amara_okafor: [61,122,27,32], ari: [59,118,25,30], bo: [77,119,32,34],
  camille_laurent: [60,120,27,31], dani_reyes: [56,129,25,30], dante: [61,117,29,33],
  defne_aksoy: [56,114,26,30],
  freya_lindqvist: [57,114,27,30], ishani_menon: [57,121,27,30],
  nour_el_sayed: [58,125,28,32], ji_yeon_park: [58,124,27,32], kai: [58,125,27,32],
  kira: [57,125,27,32], luana_ferraz: [60,125,27,33], malik: [59,123,27,32],
  mina_takahashi: [53,125,26,32], nadege_pierre_louis: [59,123,27,33],
  rio: [45,115,32,43], roxy: [53,109,27,36], sina_taufa: [46,113,28,38],
  saran_batbayar: [51,114,27,36], soraia_vance: [59,109,30,36], tala_dizon: [45,113,29,37],
  teo: [42,113,32,43], val_kovacs: [56,103,26,37], zane: [45,115,27,37],
};
const profiles = new WeakMap<Image, HTMLCanvasElement>();

// The round, flat socket is baked into the colour art. Continue the actual
// deltoid or sleeve beneath its piping and leave a crease at the armpit.
// The key is the final dyed shirt. Never read back a player's canvas.
export function profileCloth(id: string, img: Image, arm: Image): Image {
  const opening = armholes[id];
  if (!opening) return img;
  const hit = profiles.get(img);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const c = canvas.getContext('2d')!;
  c.drawImage(img,0,0);
  const [x,y,w,h] = opening;
  c.translate(x,y);
  c.scale(w+1.6,h+2.1);
  // Keep the double welt visible around Dante's white undershirt.
  const rear = id === 'dante' ? 1.02 : 1.39;
  c.beginPath();
  c.moveTo(-rear,-.1);
  c.bezierCurveTo(id === 'dante' ? -1.06 : -1.31,-.88,-.72,-1.22,.05,-1.05);
  c.bezierCurveTo(.67,-.98,1.04,-.62,1.02,0);
  c.bezierCurveTo(1.03,.67,.62,1.08,-.05,1.05);
  c.quadraticCurveTo(-1.06,1.01,-rear,-.1);
  c.clip();
  c.globalCompositeOperation = 'source-atop';
  // Use the source's shaded and sunlit swatches. The central strip
  // avoids the cream chevrons and the narrow stripes on sleeved kits.
  c.drawImage(arm,arm.width*.31,arm.height*.08,arm.width*.07,arm.height*.062,-1.48,-1.29,2.7,2.53);
  if (id === 'dante') {
    c.fillStyle = '#14092045';
    c.fillRect(-1.5,-1.3,2.8,2.6);
  }
  c.beginPath();
  c.moveTo(-1.43,-1.25);
  c.lineTo(-.77,-1.07);
  c.quadraticCurveTo(-.77,-.04,-.27,.34);
  c.lineTo(-.36,.09);
  c.quadraticCurveTo(-.06,.54,.68,.44);
  c.lineTo(.51,.29);
  c.lineTo(1.18,.38);
  c.lineTo(1.25,1.33);
  c.lineTo(-1.47,1.35);
  c.clip();
  c.drawImage(arm,arm.width*.059,arm.height*.119,arm.width*.037,arm.height*.049,-1.48,-1.29,2.7,2.53);
  c.fillStyle = '#180B2026';
  c.fill();
  profiles.set(img,canvas);
  return canvas;
}

// Draw the actual painted waistband under the tops of the two openings.
// It continues the fabric through the notch when the thighs turn apart.
function waistWidth(a: Stance, w: number, inset: number) {
  return inset && a.twist > 0 ? w * (.55/a.twist+.17) : w;
}
const seatPath = new Path2D('M-.315 -1.93 H.315 C.48 1 .47 4.81 .14 5.84 Q0 6.5 -.14 5.84 C-.47 4.81 -.48 1 -.315 -1.93 Z');
const seatProfile = new Path2D('M-.5 -2 H.5 V.42 C.5 3.52 .39 4.96 .12 6 Q0 6.31 -.12 6 C-.39 4.96 -.5 3.52 -.5 .42Z');

// Preserve the Vance and Reyes folds and Kovacs' belt hardware.
export function sharedCloth(id?: string) {
  return !!id && id !== 'soraia_vance' && id !== 'dani_reyes' && id !== 'val_kovacs';
}
const roundedSeat = new Path2D('M-.413 -2 H.48 V.42 C.48 3.52 .39 4.96 .12 6 Q0 6.31 -.12 6 C-.325 5.11 -.403 3.13 -.423 1.36 Q-.43 -.45 -.413 -2Z');
const yoke = new Path2D('M-.27 -1.9H.27V9.4 Q.016 5.22 0 5.22 Q-.016 5.22 -.27 9.4Z');
const gather = new Path2D('M-.315 -1.93 H.315 C.42 -.5 .44 3.07 .365 4.2 L.194 8.45 Q.048 6.03 0 5.78 Q-.048 6.03 -.194 8.45 L-.365 4.2 C-.44 3.07 -.42 -.5 -.315 -1.93 Z');
export function drawSeat(c: Ctx, a: Stance, img: Image, width: number, inset: number) {
  const seat = stridePelvis(a);
  if (a.profile && flatKit(a.illustrated)) inset = 1;
  const shared = sharedCloth(a.illustrated);
  const bridge = !inset && a.view === 'front' && shared;
  const w = waistWidth(a,width,inset);
  c.save();
  c.translate(seat?.shift ?? 0, a.hip - (a.guardPanel ? .76 * (1 - a.guardPanel.open) : 0));
  c.rotate(inset ? a.lean : .28*a.lean+.72*(seat?.roll ?? 0));
  c.scale((inset ? 1 : a.dir)*w,1);
  if (bridge && flatKit(a.illustrated)) {
    const off = (a.quarter || a.faceQuarter) ? a.dir*.064 : 0;
    c.translate(off,0);
    c.clip(yoke);
    c.translate(-off,0);
    c.drawImage(img,0,img.height*.705,img.width,img.height*.245,-.5,-1.935,1,11.5);
  } else {
    c.clip(inset ? shared ? roundedSeat : seatProfile : bridge ? gather : seatPath);
    c.drawImage(img,0,img.height*.705,img.width,img.height*(bridge ? .257 : .195),-.5,-1.935,1,bridge ? 10.385 : 8.385);
  }
  c.restore();
}

// These thigh paintings already contain a second, undyed cuff. The
// inner edge ends near row 340 or 425 in the 675-pixel tile. Cover it
// at its projected length, with room for the curvature of the piping.
const longCuffs = new Set(['malik','rio','teo','zane']);
const shortCuffs = new Set(['ari','dante','kai']);

// The clip is local to the moving opening. Tuck the rounded thigh cap
// inside, leaving the exposed leg and knee at their original projection.
const legWindow = new Path2D('M-.47 .44 H.47 L.695 .844 L2 1.315 V6 H-2 V1.315 L-.695 .844Z');
const opening = new Path2D('M-1 .068 C-.45 .005 .68 -.052 .89 .247 Q1 .36 1 .86 V1.015 H-1 Z');
const fall = new Path2D('M-3.9 -2.65 H3.9 L3.74 .68 Q.6 1.14 -3.72 .7Z');

// A raised thigh turns the open edge of a rear three-quarter panel toward
// the camera. Read the supporting opening and the lifted one from the same
// knee, even when the support is painted second.
function liftAtSeat(a: Stance, w: number, shift: number, roll: number) {
  if (a.illustrated !== 'dani_reyes' || (a.quarter !== 'torso_back_left' &&
      a.quarter !== 'torso_back_right') || !a.right) return 0;
  const x = w*.225;
  const dx = a.right[0]-shift-x, dy = a.right[1]-a.hip-1-x*roll;
  // Read height independently from forward travel. A foreshortened foot
  // behind a low knee can have a large sideways reach in the raw pose.
  const t = clamp((11-dy)/6.5)*clamp((dx-4)/4);
  return t*t*(3-2*t);
}

// Draw the mouth of the folded opening in panel coordinates, outer to
// inner. Its binding follows the very same spline a little further in.
function foldedEdge(c: Ctx, near: boolean, lift: number, inset: number) {
  const outer = 1-(near ? .25 : .106)*lift;
  const inner = 1-(near ? .045 : .185)*lift;
  const edge = 1-(near ? .238 : .165)*lift;
  if (inset) {
    c.moveTo(1.1,edge-inset);
    c.lineTo(outer,edge-inset);
  } else {
    c.moveTo(-1,-.1);
    c.lineTo(1,-.1);
    c.lineTo(1,.245);
    c.bezierCurveTo(1,.404,outer,.53,outer,edge);
  }
  if (near) {
    c.bezierCurveTo(outer,1-inset,.21,1+.069*lift-inset,-.33,1-.027*lift-inset);
    c.bezierCurveTo(-.84,1-.126*lift-inset,-inner,1-.239*lift-inset,-inner,1-.32*lift-inset);
  } else {
    c.bezierCurveTo(outer,1-.045*lift-inset,.738,1-.105*lift-inset,.49,1-.143*lift-inset);
    c.bezierCurveTo(.18,1-.21*lift-inset,-inner,1-.205*lift-inset,-inner,1-.137*lift-inset);
  }
  if (inset) {
    c.lineTo(-1.1,1-.12*lift-inset);
    c.lineTo(-1.1,1.1);
    c.lineTo(1.1,1.1);
  } else c.quadraticCurveTo(-1,.38,-1,.08);
  c.closePath();
}

function rollOpening(c: Ctx, img: Image, side: number, facing: number, lift: number, compact = false) {
  const near = compact || side > 0;
  const left = side*facing < 0;
  c.beginPath();
  foldedEdge(c,near,lift,0);
  c.clip();
  c.save();
  c.scale(side*facing,1);
  const height = .271-.035*Math.min(1,lift*1.52);
  const gutter = compact ? 0 : .071;
  c.drawImage(img,img.width*(left ? gutter : .5),img.height*.729,img.width*(.5-gutter),img.height*height,-1,0,2,1);
  c.restore();
  // Let the source piping recede as its replacement rolls into view.
  if (lift <= .16) return;
  c.globalAlpha *= clamp((lift-.16)/.36);
  c.beginPath();
  foldedEdge(c,near,lift,(near ? .117 : .091)*lift);
  c.clip();
  // Borrow the binding from the final dyed tile, away from the fold.
  c.drawImage(img,img.width*(left ? .31 : .702),img.height*(compact ? .971 : .957),img.width*.096,img.height*.01,-1,0,2,1);
  c.fillStyle = '#140B172C';
  c.fill();
}

// Freya's side drawing carries a white binding and a single rising stripe.
// Track both stripe edges from the painted shirt into the same rolled V.
// All cloth and binding colours come from the final dyed profile.
const foldOpen = new Path2D('M-1 -1.88 H1 V.91 Q.65 .977 .34 .956 L-.008 .815 L-.36 .965 Q-.71 .979 -1 .908 Z');
const foldPiping = new Path2D('M-1 .823 Q-.68 .885 -.39 .88 L-.008 .718 L.385 .87 Q.72 .878 1 .825 V1H-1Z');
const foldHighlight = new Path2D('M-1 .85 Q-.68 .907 -.38 .899 L-.008 .754 L.373 .897 Q.72 .905 1 .85 V1H-1Z');
function flexTrim(c: Ctx, img: Image, off: number, top: number, half: number,
  drop: number, bend: number, roll: number, waist: number, classic: boolean) {
  const ca = Math.cos(bend), sa = Math.sin(bend), x = waist*ca, y = waist*sa;
  const a = half*Math.cos(roll), b = half*Math.sin(roll), h = drop-top;
  const lift = clamp((bend-.4)/1.1);
  c.beginPath();
  c.moveTo(off-.36*x,top-.36*y);
  c.lineTo(off+.36*x,top+.36*y-3.38*lift);
  c.quadraticCurveTo(a+.14,drop+b-1.9,a,drop+b);
  c.lineTo(-a,drop-b);
  c.bezierCurveTo(-a,drop-b-h*.45,off-.36*x-.88,top-.36*y+2,off-.36*x,top-.36*y);
  c.closePath();
  c.clip();
  c.transform(a,b,-off,h,off,top);
  c.clip(foldOpen);
  // Express the belt tangent and the first crease in cuff coordinates.
  const d = a*h+b*off, tx = (h*x+off*y)/d, ty = (a*y-b*x)/d;
  const nx = 1.5*(-h*sa+off*ca)/d, ny = 1.5*(b*sa+a*ca)/d;
  const sample = (u: number, width: number) =>
    c.drawImage(img,img.width*u,img.height*.823,img.width*width,img.height*.056,-1,-1.2,2,2.2);
  function stripe(left: number, right: number, radius: number, u: number, width: number) {
    c.save();
    c.beginPath();
    c.moveTo(left*tx,left*ty);
    c.bezierCurveTo(left*tx+nx,left*ty+ny,-radius,.46,-radius,1);
    c.lineTo(radius,1);
    c.bezierCurveTo(radius,.51,right*tx+nx,right*ty+ny,right*tx,right*ty);
    c.closePath();
    c.clip();
    sample(u,width);
    c.restore();
  }
  sample(.715,.065);
  if (classic) stripe(-.211,.129,.448,.293,.017);
  stripe(classic ? -.17 : -.182,.115,.368,classic ? .325 : .314,.005);
  stripe(classic ? -.147 : -.148,classic ? .054 : .08,.292,.401,.094);
  c.clip(foldPiping);
  c.fillStyle = '#151529';
  c.fill(foldPiping);
  c.clip(foldHighlight);
  c.drawImage(img,img.width*.185,img.height*(classic ? .962 : .976),img.width*.06,img.height*.009,-1,.75,2,.23);
}

// Keep the top edge registered to the shirt while the opening follows its
// own thigh. A slight overlap across the diagonal covers bilinear edges.
const frontUpper = new Path2D('M0 0H1V1L0 .035Z');
const frontLower = new Path2D('M0 0L1 1H0Z');
function frontCloth(c: Ctx, a: Stance, img: Image, w: number, side: number, root: Point,
  turn: number, half: number, drop: number, shift: number, slant: number, u: number, span: number) {
  const outer = .496*side*w, inner = slant*a.dir*w-.86*side;
  const ca = Math.cos(turn), sa = Math.sin(turn), bias = a.lean-turn;
  const forward = (shift-root[0])*ca+(a.hip-.42-root[1])*sa;
  const depth = -(shift-root[0])*sa+(a.hip-.42-root[1])*ca;
  const ax = side*(forward+inner*Math.cos(bias)), ay = depth+inner*Math.sin(bias);
  const bx = side*(forward+outer*Math.cos(bias)), by = depth+outer*Math.sin(bias);
  const width = half*.935, grade = side*Math.sin(bias*.35)*width;
  const cx = -width-.82, cy = drop-grade, tx = width-.82, ty = drop+grade;
  const flip = side*a.dir < 0;
  c.scale(side,1);
  function patch(shape: Path2D, xx: number, xy: number, yx: number, yy: number) {
    c.save();
    c.transform(xx,xy,yx,yy,ax,ay);
    c.clip(shape);
    if (flip) c.scale(-1,1);
    c.drawImage(img,img.width*u,img.height*.749,img.width*span,img.height*.251,flip ? -1 : 0,0,1,1);
    c.restore();
  }
  patch(frontUpper,bx-ax,by-ay,tx-bx,ty-by);
  patch(frontLower,tx-cx,ty-cy,cx-ax,cy-ay);
}

// The raised far thigh turns its front edge under the waistband.
function innerSeam(c: Ctx, turn: number) {
  const t = clamp((-turn-.18)/.79);
  c.beginPath();
  c.moveTo(-.51,.04);
  c.quadraticCurveTo(-.11,-.04,.57-.23*t,.12);
  c.bezierCurveTo(1.16-.63*t,.23,1.03-.23*t,.62,.89,1);
  c.lineTo(-1,1);
  c.bezierCurveTo(-1,.64,-1,.16,-.51,.04);
  c.closePath();
  c.clip();
}
const shadeUnder = new Path2D('M-1 .14 L.93 .07 Q.45 .48 .16 .59 L.21 .48 Q-.24 .75 -.74 .87 L-.32 .83 Q-.71 .96 -1 .93Z');
const hemShade = new Path2D('M-3.35 -1.3 H3.26 L3.07 1.9 Q2.7 2.8 1.2 3.85 L1.78 2.3 Q.5 1.19 -2.92 .69 Z');

// Carry the single side stripe on the visible leg. The other panel samples
// unbroken cloth. Only a diagonal view needs the offset painted inseam.
function drape(c: Ctx, img: Image, a: Stance, w: number, inset: number, side: number,
  root: Point, turn: number, half: number, drop: number, lined: boolean, shift: number) {
  const facing = inset ? 1 : a.dir, left = side*facing < 0;
  const far = !!inset && side > 0, flat = flatKit(a.illustrated);
  const diagonal = !inset && flat && (a.quarter || a.faceQuarter);
  const slant = diagonal ? (a.view === 'back' ? -.13 : .12)*a.dir : 0;
  const cut = .5+slant;
  const u = inset ? far ? .736 : .108 : left ? 0 : cut;
  const span = inset ? far ? .071 : .774 : left ? cut : 1-cut;
  if (!inset && flat && !a.guardPanel && a.view === 'front') {
    frontCloth(c,a,img,w,side,root,turn,half,drop,shift,slant,u,span);
    return;
  }
  const anchor = inset ? far ? .18-.298*clamp((turn+.55)/.58) : -.014 : side*.227+.5*slant*facing;
  const waist = waistWidth(a,w,inset), x = anchor*waist;
  const dx = shift+x*Math.cos(a.lean)-root[0];
  const dy = a.hip-(inset && !far ? .22 : .72)+x*Math.sin(a.lean)-root[1];
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const offset = clamp(dx*cos+dy*sin,far ? -5.6 : -3.5,3.5);
  const top = clamp(-dx*sin+dy*cos,-3.5,2.16);
  const roll = lined ? 0 : clamp((a.lean-turn)*(far ? .065 : inset ? .22 : .16),-.37,.37);
  const freya = a.illustrated === 'freya_lindqvist';
  if (inset && !far && freya) {
    flexTrim(c,img,offset,top,half,drop,a.lean-turn,roll,waist,!flat);
    return;
  }
  c.transform(side*half*Math.cos(roll),side*half*Math.sin(roll),-offset,drop-top,offset,top);
  if (far) innerSeam(c,turn);
  else c.clip(opening);
  // The near opening keeps a single stripe. Slide it towards the outside
  // edge before handing it to the broad drawing of the same leg.
  const wrap = a.guardPanel;
  if (wrap?.image && side === wrap.nearest && wrap.open < .9) {
    const t = Math.min(1, wrap.open / .78);
    const upper = .108 + .28 * t, region = .774 - .25 * t;
    const src = wrap.image;
    if (wrap.open > .58) {
      const k = (wrap.open - .58) / .32;
      c.save();
      c.scale(side*facing,1);
      c.drawImage(img,img.width*u,img.height*.76,img.width*span,img.height*.24,-1,0,2,1);
      c.restore();
      c.globalAlpha *= 1-k*k*(3-2*k);
    }
    c.scale(-1,1);
    c.drawImage(src,src.width*upper,src.height*.76,src.width*region,src.height*.24,-1,0,2,1);
    return;
  }
  c.scale(side*facing,1);
  const start = far && freya && flat ? .817 : .76;
  c.drawImage(img,img.width*u,img.height*start,img.width*span,img.height*(lined && !inset ? .21 : 1-start),-1,0,2,1);
  if (far) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#130c231c';
    c.fill(shadeUnder);
  }
}

export function drawHem(c: Ctx, a: Stance, img: Image, inset: number, w: number,
  side: number, root: Point, knee: Point, thigh: Tile, width: number, bone: Bone) {
  const dx = knee[0]-root[0], dy = knee[1]-root[1], length = Math.hypot(dx,dy);
  const fold = a.illustrated === 'soraia_vance' ? soraiaHemFold(a,length) : 0;
  const shared = sharedCloth(a.illustrated);
  if (a.profile && flatKit(a.illustrated)) inset = 1;
  // A knee projected into the seat shortens only its own painted opening.
  const tuck = shared && a.view === 'back'
    ? clamp((12.2-length)/7.2+clamp((9-dy)/7)*clamp((14-length)/4)) : 0;
  const compact = tuck*tuck*(3-2*tuck);
  const angle = Math.atan2(-dx,dy+8*(fold+compact));
  const turn = angle + .04*Math.sin(a.lean-angle);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const facing = inset ? 1 : a.dir;
  const half = 6.12 - .36*inset + .34*(width-11.3);
  const long = a.illustrated && longCuffs.has(a.illustrated);
  const lined = long || (a.illustrated && shortCuffs.has(a.illustrated));
  const cap = lined ? clamp(length*.534+.86,9.8,12.7) : 9.83;
  const flex = a.view === 'front' && flatKit(a.illustrated) ? 1.4*clamp((19-dy)/7) : 0;
  const seam = clamp(length*.53+2.42,6.8,cap) - 1.08*fold - 1.03*compact - flex;
  const drop = long ? Math.max(seam,Math.min(17.6,length*.662+1.36)) : seam;
  c.save();
  c.transform(cos*half,sin*half,-sin*drop,cos*drop,root[0],root[1]);
  c.clip(legWindow);
  // Change back to the original rig space without dropping the clip.
  c.transform(cos/half,-sin/drop,sin/half,cos/drop,
    -(root[0]*cos+root[1]*sin)/half,(root[0]*sin-root[1]*cos)/drop);
  bone(c,thigh,root,knee,width,-side,.41,.92);
  c.restore();
  c.save();
  c.transform(cos,sin,-sin,cos,root[0],root[1]);
  if (a.keySide !== undefined && length > drop+2) {
    const drift = clamp(-a.keySide*cos+.8*sin,-1,1);
    const cast = clamp(a.keySide*sin+.8*cos,.1,1);
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha *= clamp((length-drop-2)*.5);
    c.fillStyle = '#1E112838';
    c.transform(1,.15*drift,0,cast,0,drop);
    if (shared) {
      c.scale((drift < 0 ? -1 : 1)*width/11.3,clamp((length-drop-1.5)/5));
      c.fill(hemShade);
    } else c.fill(fall);
    c.restore();
  }
  // Project the attachment at the belt into the thigh frame. Shear only
  // the top of the panel. The opening stays perpendicular to the thigh.
  const seat = stridePelvis(a);
  if (shared) {
    drape(c,img,a,w,inset,side,root,turn,half,drop,!!lined,seat?.shift ?? 0);
    c.restore();
    return;
  }
  const anchor = side*waistWidth(a,w,inset)*.239;
  const ox = (seat?.shift ?? 0) + anchor*Math.cos(a.lean)-root[0];
  const oy = a.hip-.89 + anchor*Math.sin(a.lean)-root[1];
  const offset = clamp(.72*(ox*cos+oy*sin),-1.46,1.46);
  const top = clamp((-ox*sin+oy*cos),-3.5,-1.55);
  c.transform(side*half,0,-offset,drop-top,offset,top);
  c.clip(opening);
  const lift = fold || liftAtSeat(a,w,seat?.shift ?? 0,seat?.roll ?? 0);
  if (lift > 0) {
    rollOpening(c,img,side,facing,lift,fold > 0);
    c.restore();
    return;
  }
  c.scale(side*facing,1);
  // Dani's diagonal art has transparent gutters around both leg openings.
  const gutter = a.quarter ? .071 : inset && side>0 ? .021 : 0;
  const coverage = inset && side < 0 ? .708 : .5-gutter;
  // The front and rear drawings on lined kits end above a clear margin.
  const panel = lined && !inset ? .241 : .271;
  c.drawImage(img, img.width * (side*facing<0 ? gutter : 1-coverage-gutter),img.height*.729,
    img.width*coverage,img.height*panel,-1,0,2,1);
  c.restore();
}

// One shadow plane continues down the unlit flank. Use the same incident
// direction as the assembled player rim, transformed into the jersey's frame.
// The rim offsets are (-2.05 * keySide, 1.65) before the player's reflection.
const flank = new Path2D('M.86 -22.4 Q.79 -18 .52 -16.5 L.73 -16.7 Q.74 -13.4 .57 -10.2 L.69 -11.35 Q.66 -8.2 .48 -6.4 L.63 -7.15 L.49 -3 L.61 -3.68 Q.62 -1.8 .45 2.8 L.55 2.3 .56 3.7 .93 1.4 .97 -9.8 1.02 -20Z');
export function kitShade(c: Ctx, a: Stance, chest: number, facing: number) {
  if (a.keySide === undefined) return;
  const x = .80*Math.sin(a.lean) - a.keySide*Math.cos(a.lean);
  if (Math.abs(x)<.01) return;
  const side = Math.sign(x);
  const waist = (stridePelvis(a)?.shift ?? 0)*Math.cos(a.lean);
  const tilt = (waist-(a.spine?.chest ?? 0))/22;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha *= Math.min(1,Math.abs(x)*1.15);
  c.transform(side*facing*chest*.5,0,tilt*facing,1,waist*facing,0);
  c.fillStyle = '#1B102331';
  // The profile panel supplies the fold below the .76 shirt crop.
  if (a.profile && sharedCloth(a.illustrated)) {
    c.beginPath();
    c.rect(-1,-23,3,23.43);
    c.clip();
  }
  c.fill(flank);
  c.restore();
}
