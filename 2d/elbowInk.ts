import type { Arm, Point } from './body';
import { clamp, type Ctx } from './ink';

type Art = HTMLImageElement | HTMLCanvasElement;
type Tile = { image: Art; x: number; y: number; endX?: number; endY?: number; rigWidth?: number };
export interface ElbowInk {
  start(fx: number, fy: number, ax: number, ay: number): number;
  finish?(): void;
}

interface Cut {
  row: number;
  left: number;
  right: number;
  split: number;
  face: string;
  shade: string;
  stripe?: string;
  panel?: string;
  skin: boolean;
}

const cuts = new WeakMap<Art, Cut>();

// Read one cross-section of the original art per tile. Keep the actual
// skin, sleeve and team colours. No readback of the assembled player.
function section(image: Art, y: number, detail?: 'flash' | 'panel'): Cut {
  const previous = cuts.get(image);
  if (previous) return previous;
  const row = Math.round(y * image.height);
  const swatch = document.createElement('canvas');
  swatch.width = image.width + 1;
  swatch.height = 1;
  const c = swatch.getContext('2d')!;
  c.drawImage(image, 0, row, image.width, 1, 0, 0, image.width, 1);
  if (detail === 'flash') c.drawImage(image, 93, 64, 1, 1, image.width, 0, 1, 1);
  const data = c.getImageData(0, 0, swatch.width, 1).data;
  let left = 0, right = image.width;
  while (left < right && data[4 * left + 3] < 128) left++;
  while (right > left && data[4 * right - 1] < 128) right--;
  const at = (t: number) => 4 * Math.floor(left + t * (right - left));
  const colour = (i: number) => 'rgb(' + data[i] + ',' + data[i+1] + ',' + data[i+2] + ')';
  const mid = at(.63);
  let i = at(.49);
  for (; i > at(.06); i -= 4) {
    if (Math.abs(data[i]-data[mid]) + Math.abs(data[i+1]-data[mid+1]) + Math.abs(data[i+2]-data[mid+2]) > 24) break;
  }
  const dark = at(Math.max(.15, .7*(i*.25-left)/(right-left)));
  const skin = data[mid] > 120 && data[mid+1] > 65 && data[mid] > data[mid+2];
  const stripe = detail === 'flash' && !skin ? colour(4 * image.width) : undefined;
  const panel = detail === 'panel' ? colour(4*(right-4)) : undefined;
  const cut = { row, left, right, split: (i*.25-left)/(right-left), face: colour(mid),
    shade: panel ? '#191727' : colour(dark), stripe, skin, panel };
  cuts.set(image, cut);
  return cut;
}

interface End {
  nx: number; ny: number; // right normal along the shoulder to wrist chain
  l: number; r: number; yl: number; yr: number;
  split: number;
}

type Rail = [number,number,number,number,number,number,number,number,number,number,number,number,number,number];

// Trace the same silhouette through the triceps, point of the elbow and
// the first swell of the forearm. The inside of a bend has a short crease;
// the longer outside turns through a smooth arc.
function rail(u: End, f: End, r: number, side: number, s: number, bend: number, turn: number,
    key: number, shade: boolean): Rail {
  const inside = s*turn < 0;
  const end = (e: End) => (s > 0 ? e.r : e.l) - (shade && s === -side ? s*(e.r-e.l)*e.split : 0);
  const su = end(u) - s*.068, sf = end(f) - s*.085;
  const uy = (s > 0 ? u.yr : u.yl) - .19, fy = (s > 0 ? f.yr : f.yl) + .19;
  const ax = u.nx*su-u.ny*uy, ay = u.ny*su+u.nx*uy;
  const bx = f.nx*sf-f.ny*fy, by = f.ny*sf+f.nx*fy;
  const span = Math.hypot(u.nx+f.nx,u.ny+f.ny);
  const nx = span > .001 ? (u.nx+f.nx)/span : -u.ny*s;
  const ny = span > .001 ? (u.ny+f.ny)/span : u.nx*s;
  const fall = (x: number, y: number) => shade ? clamp(.14+.55*s*(-key*x+.81*y),0,.76) : 0;
  const ru = fall(u.nx,u.ny), rf = fall(f.nx,f.ny);
  const material = fall(nx,ny);
  const radius = inside ? Math.min(3.6,r*2/Math.max(.1,span)) : r*(1+.075*bend);
  const width = shade && inside ? (.24*ru+.24*rf+.52*material+.2*bend) : material;
  const kx = s*nx*(radius-r*width), ky = s*ny*(radius-r*width);
  const grip = inside ? Math.max(0,1-bend*1.6) : 1;
  const a = Math.min(1.45,-uy*.42)*grip*(1-.42*width);
  const b = Math.min(1.68,fy*.56)*grip*(1-.42*width);
  const leg = inside ? .47-.28*bend : .61;
  const ha = -uy*leg, hb = fy*leg;
  const adjust = inside ? 1-bend : 1;
  const wa = s*(.01-r*ru*.52)*adjust, wb = s*(r*.26-r*rf*.5)*adjust;
  return [ax,ay,ax-u.ny*ha+u.nx*wa,ay+u.nx*ha+u.ny*wa,kx+ny*a,ky-nx*a,
    kx,ky,kx-ny*b,ky+nx*b,bx+f.ny*hb+f.nx*wb,by-f.nx*hb+f.ny*wb,bx,by];
}

// As one bone passes behind the other, pull the hidden half of each
// curve around the visible tip. Interpolate geometry only. The two
// paintings are never cross-faded, even at a complete fold.
function tuck(p: Rail, e: End, r: number, s: number, key: number, turn: number,
  palm: boolean, t: number, shade: boolean) {
  const d = palm ? -1 : 1;
  const h = d * (s > 0 ? e.yr : e.yl);
  const lean = -.16*turn*r;
  const shadeWidth = shade ? clamp(.16+.54*s*(-key*e.nx+.81*e.ny),0,.75) : 0;
  const shadow = shade ? clamp(d*(.81*e.nx+key*e.ny),0,1)*.44 : 0;
  const x = s*r*(1-shadeWidth);
  const y = r*(.97-shadow);
  const point = (index: number, u: number, v: number) => {
    const i = palm ? 12-index : index;
    p[i] += t*(e.nx*u-d*e.ny*v-p[i]);
    p[i+1] += t*(e.ny*u+d*e.nx*v-p[i+1]);
  };
  const a = palm ? 12 : 0;
  const start = p[a]*e.nx+p[a+1]*e.ny;
  point(2,start+s*(palm ? .27 : -.055),h*.77);
  point(4,x*1.04+lean,h*.32);
  point(6,x+lean,0);
  point(8,.96*x+lean,y*.67);
  point(10,.58*x+lean,y);
  point(12,lean,y);
}

function along(c: Ctx, p: Rail) {
  c.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7]);
  c.bezierCurveTo(p[8],p[9],p[10],p[11],p[12],p[13]);
}
function back(c: Ctx, p: Rail) {
  c.lineTo(p[12],p[13]);
  c.bezierCurveTo(p[10],p[11],p[8],p[9],p[6],p[7]);
  c.bezierCurveTo(p[4],p[5],p[2],p[3],p[0],p[1]);
}

// Keep the diagonal flashes printed on the compression sleeves. Bare
// arms get a short, tapered light plane on the side facing the court key.
function plane(c: Ctx, f: End, r: number, side: number, key: number, paint: Cut) {
  const light = f.nx*key-.81*f.ny;
  const s = paint.stripe ? side : Math.sign(light);
  if (!paint.stripe && (!paint.skin || Math.abs(light) < .25)) return;
  const w = s > 0 ? f.r : -f.l, h = f.yl;
  c.save();
  c.transform(s*f.nx,s*f.ny,-f.ny,f.nx,0,0);
  c.beginPath();
  if (paint.stripe) {
    c.fillStyle = paint.stripe;
    c.moveTo(.29*r,-.23*r);
    c.quadraticCurveTo(.83*r,.11*h,.86*w,.36*h);
    c.lineTo(.9*w,.94*h);
    c.lineTo(.59*w,.48*h);
    c.lineTo(.71*w,.77*h);
  } else {
    c.globalAlpha *= clamp((Math.abs(light)-.25)*.65);
    c.fillStyle = '#FFF0DF';
    c.moveTo(.62*r,.04*h);
    c.quadraticCurveTo(1.03*r,.43*h,.84*w,.86*h);
    c.lineTo(.72*w,.56*h);
    c.lineTo(.76*w,.69*h);
  }
  c.closePath();
  c.fill();
  c.restore();
}

function connect(c: Ctx, u: End, f: End, top: Cut, bottom: Cut, r: number, side: number, key: number, palm: boolean, fold: number) {
  const dot = clamp(u.nx*f.nx+u.ny*f.ny,-1,1);
  const turn = u.nx*f.ny-u.ny*f.nx;
  const bend = Math.sqrt(Math.max(0,(1-dot)*.5));
  const edge = (s: number, shade: boolean) => {
    const p = rail(u,f,r,side,s,bend,turn,key,shade);
    if (fold) tuck(p,palm ? f : u,r*1.06,s,key,turn,palm,fold,shade);
    return p;
  };
  const left = edge(-1,false), right = edge(1,false);
  c.beginPath();
  c.moveTo(left[0],left[1]);
  along(c,left);
  back(c,right);
  c.closePath();
  if (top.skin && bottom.skin && top.face !== bottom.face) {
    // The diagonal and straight Dani drawings have slightly different
    // base tones. Continue one into the other across the whole bend.
    const skin = c.createLinearGradient(-u.ny*u.yl,u.nx*u.yl,-f.ny*f.yl,f.nx*f.yl);
    skin.addColorStop(0,top.face);
    skin.addColorStop(1,bottom.face);
    c.fillStyle = skin;
  } else c.fillStyle = bottom.face;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = bottom.shade;
  for (const s of [-1,1]) {
    const out = s < 0 ? left : right;
    c.beginPath();
    c.moveTo(out[0],out[1]);
    along(c,out);
    back(c,edge(s,true));
    c.closePath();
    c.fill();
  }
  const opacity = c.globalAlpha;
  if (!palm) c.globalAlpha *= 1-fold;
  plane(c,f,r,side,key,bottom);
  c.globalAlpha = opacity;
  if (bend > .12 && fold < 1) {
    const inner = turn > 0 ? left : right;
    const x = (u.ny-f.ny)/(2*bend), y = (f.nx-u.nx)/(2*bend);
    const near = palm ? -1 : 1;
    c.save();
    c.transform(x*r,y*r,-near*y*r,near*x*r,inner[6],inner[7]);
    c.globalAlpha *= clamp((bend-.12)*1.4)*(1-fold);
    c.fillStyle = bottom.skin ? '#772E285F' : '#21152755';
    c.beginPath();
    c.moveTo(.53,-.37);
    c.quadraticCurveTo(-.35,-.12,-1.07,.14);
    c.quadraticCurveTo(-.29,.09,.46,.18);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
  c.strokeStyle = '#121729';
  c.lineWidth = .18;
  c.lineJoin = 'round';
  c.beginPath();
  for (const p of [left,right]) {
    c.moveTo(p[0],p[1]);
    if (!fold) along(c,p);
    else if (palm) {
      c.moveTo(p[6],p[7]);
      c.bezierCurveTo(p[8],p[9],p[10],p[11],p[12],p[13]);
    } else c.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7]);
  }
  c.stroke();
  if (fold > 0 && fold < 1) {
    c.globalAlpha *= 1-fold;
    c.beginPath();
    for (const p of [left,right]) {
      const i = palm ? 0 : 6;
      c.moveTo(p[i],p[i+1]);
      c.bezierCurveTo(p[i+2],p[i+3],p[i+4],p[i+5],p[i+6],p[i+7]);
    }
    c.stroke();
  }
}

// Carry the forearm into a rolled cuff. Ink only the long edges. The
// curved underside of the cloth supplies the single line across the arm.
function underCuff(c: Ctx, e: End, paint: Cut, r: number, side: number, key: number,
  swing: number, coat?: { u: End; tilt: number; length: number }) {
  const l = -e.r, h = -e.l, top = -e.yl-.18, lean = -.18*r*swing;
  c.save();
  c.transform(-e.nx,-e.ny,e.ny,-e.nx,0,0);
  c.beginPath();
  c.moveTo(l,top);
  c.lineTo(h,top);
  c.bezierCurveTo(h+.25,top*.78,r*1.02,top*.35,r+lean,0);
  if (paint.panel) {
    c.quadraticCurveTo(lean+r,.44*r,lean+.36*r,.73*r);
    c.lineTo(lean-.33*r,.76*r);
    c.quadraticCurveTo(lean-r,.62*r,lean-r,0);
  } else {
    c.bezierCurveTo(.94*r+lean,r*.72,.53*r+lean,r*.94,lean,r*.94);
    c.bezierCurveTo(lean-.62*r,r*.94,lean-r,r*.71,lean-r,0);
  }
  c.bezierCurveTo(-r*1.02,top*.4,l-.25,top*.78,l,top);
  c.closePath();
  c.fillStyle=paint.face;
  c.fill();
  c.clip();
  const light = key*e.nx-.81*e.ny;
  for (const s of [-1,1]) {
    const start = s>0?h:l;
    const lip = start - (s===side ? s*(h-l)*e.split : 0);
    const x = s*r*(1-clamp(.13+.56*s*light,0,.76));
    c.fillStyle=paint.shade;
    c.beginPath();
    c.moveTo(lip,top-.2);
    c.quadraticCurveTo(x,top*.5,x+lean,0);
    c.quadraticCurveTo(x+lean,.63*r,lean+.48*x,r);
    c.lineTo(3*r*s,1.25*r);
    c.lineTo(3*r*s,top-.66);
    c.fill();
    c.fillStyle='#121729';
    c.beginPath();
    c.moveTo(start-.18*s,top);
    c.quadraticCurveTo(start-.17*s,top*.46,lean+r*s,.11*r);
    c.lineTo(3*r*s,top);
    c.fill();
  }
  if (paint.panel) {
    // Kenzo's mint side panel turns over the black inset at the elbow.
    // Continue the last dyed pixels of the panel as the forearm shortens.
    const edge = -side, rim = edge > 0 ? h : l;
    const fall = clamp(.81*e.nx+key*e.ny);
    c.beginPath();
    c.moveTo(rim+edge*.1,top-.15);
    c.lineTo(rim-edge*.24,top-.15);
    c.quadraticCurveTo(lean+.87*edge*r,top*.53,lean+.73*edge*r,.31*r);
    c.lineTo(lean+.39*edge*r,.49*r);
    c.lineTo(lean+.68*edge*r,.43*r);
    c.quadraticCurveTo(lean+.34*edge*r,r*(.69-.09*fall),lean-.31*edge*r,.78*r);
    c.lineTo(lean+edge*1.1*r,1.1*r);
    c.lineTo(lean+edge*1.14*r,0);
    c.closePath();
    c.fillStyle = paint.panel;
    c.fill();
  }
  if (coat) {
    const {u,tilt,length} = coat;
    c.transform(-e.nx,e.ny,-e.ny,-e.nx,0,0);
    c.transform(u.nx,u.ny,-u.ny,u.nx,0,0);
    const drop = clamp(.81*u.nx+key*u.ny,.03,1.14);
    c.transform(1,tilt,0,1,0,length*.075);
    c.fillStyle = paint.skin ? '#66221E54' : '#210F2B50';
    c.beginPath();
    c.moveTo(-2.5,-1.52);
    c.lineTo(2.5,-1.52);
    c.lineTo(2.35,.73*drop);
    c.quadraticCurveTo(.31,.55*drop,-.37,1.33*drop);
    c.lineTo(-.23,.82*drop);
    c.lineTo(-2.53,1.13*drop);
    c.fill();
  }
  c.restore();
}

// Turn the opening of a rolled jacket toward the forearm. Keep the
// closures, piping and stripes of the dyed tile, with the folds above
// them taking the shear. The three generated jackets have a second
// triangle of skin baked under the bound edge. Stop at that edge.
function jacket(c: Ctx, tile: Tile, u: End, drawUpper: () => void, ex: number, ey: number,
  du: number, dv: number, length: number, pixel: number, side: number, tilt: number, val: boolean) {
  trim(c,u,drawUpper,ex,ey);
  c.save();
  c.transform(u.nx,u.ny,-u.ny,u.nx,ex,ey);
  const slope = (u.yr-u.yl)/(u.r-u.l);
  const cut = u.yl-slope*u.l-.29;
  c.beginPath();
  c.moveTo(-9,cut-9*slope);
  c.lineTo(9,cut+9*slope);
  c.lineTo(9,9);
  c.lineTo(-9,9);
  c.clip();
  c.transform(1,tilt,0,1,0,-.16*length/15);
  c.scale(side*pixel,length/Math.hypot(du,dv));
  c.rotate(Math.atan2(du,dv));
  c.translate(-tile.image.width*.72,-tile.image.height*.91);
  if (!val) {
    c.beginPath();
    c.moveTo(0,0);
    c.lineTo(301,0);
    c.lineTo(301,596);
    c.lineTo(0,674);
    c.clip();
  }
  c.drawImage(tile.image,0,0);
  c.restore();
}

function trim(c: Ctx, u: End, drawUpper: () => void, ex: number, ey: number) {
  const ax = ex + u.l*u.nx - u.yl*u.ny, ay = ey + u.l*u.ny + u.yl*u.nx;
  const bx = ex + u.r*u.nx - u.yr*u.ny, by = ey + u.r*u.ny + u.yr*u.nx;
  const dx = bx-ax, dy = by-ay;
  c.save();
  c.beginPath();
  c.moveTo(ax-dx*5,ay-dy*5);
  c.lineTo(bx+dx*5,by+dy*5);
  c.lineTo(bx+dx*5+u.ny*64,by+dy*5-u.nx*64);
  c.lineTo(ax-dx*5+u.ny*64,ay-dy*5-u.nx*64);
  c.closePath();
  c.clip();
  drawUpper();
  c.restore();
}

export function elbowInk(c: Ctx, upper: Tile, fore: Tile, shoulder: Point,
  arm: Arm & { palmForward?: boolean }, side: number, width: number, id: string, key: number | undefined,
  drawUpper: () => void, afterShoulder?: () => void): ElbowInk {
  // The hand painter has already solved pitch, cuff angle and flick.
  // Defer the join until it supplies that exact forearm basis. The
  // shoulder and arm arrays stay read-only, including on a ball redraw.
  const [ex,ey] = arm;
  const palm = !!arm.palmForward;
  const cuff = id === 'val_kovacs' || id === 'kenzo' || id === 'teo' || id === 'rio';
  // Stay above Bo's wrist wrap and Ari's partial sleeve, and leave
  // Kenzo's diagonal piping in the original lower drawing.
  const top = section(upper.image, cuff ? .79 : upper.rigWidth ? .65 : .715);
  const stripe = id === 'kira' || id === 'nadege_pierre_louis' || id === 'defne_aksoy';
  const bottom = section(fore.image, fore.rigWidth ? .32 : id === 'ari' ? .186 : id === 'kenzo' ? .16 : .267,
    stripe ? 'flash' : id === 'kenzo' ? 'panel' : undefined);
  return { start(fx,fy,ax,ay) {
    const dx = ex-shoulder[0], dy = ey-shoulder[1], length = Math.hypot(dx,dy);
    const nx = length ? dy/length : 1, ny = length ? -dx/length : 0;
    const w = upper.image.width, h = upper.image.height;
    const qx = w*(upper.endX ?? .72), qy = h*(upper.endY ?? .91);
    const du = qx-upper.x*w, dv = qy-upper.y*h, span = Math.hypot(du,dv);
    const pixel = (upper.rigWidth ?? width) / w;
    const lx = top.left-qx, rx = top.right-qx, ty = top.row-qy;
    const l = (lx*dv-ty*du)*pixel/span, hix = (rx*dv-ty*du)*pixel/span;
    const yl = (lx*du+ty*dv)*length/(span*span), yr = (rx*du+ty*dv)*length/(span*span);
    const u: End = { nx,ny,l:side>0?l:-hix,r:side>0?hix:-l,yl:side>0?yl:yr,yr:side>0?yr:yl,split:top.split };
    // Draw a far upper arm beneath its strap. Its cuff and palm can still
    // cross the shirt, using this same fitted elbow and hand on both layers.
    if (afterShoulder) {
      trim(c, u, drawUpper, ex, ey);
      afterShoulder();
      drawUpper = () => {};
    }
    const size = Math.hypot(fx,fy), vx = fx*side/size, vy = fy*side/size;
    const x = fore.x*fore.image.width, y = bottom.row-fore.y*fore.image.height;
    const slide = (vx*ax+vy*ay)*y, reach = (-vy*ax+vx*ay)*y;
    const f: End = { nx:vx,ny:vy,l:slide+side*size*((side>0?bottom.left:bottom.right)-x),
      r:slide+side*size*((side>0?bottom.right:bottom.left)-x),yl:reach,yr:reach,split:bottom.split };
    const r = cuff ? Math.min(2.4,(bottom.right-bottom.left)*size*.562) : (u.r-u.l)*.425;
    const dot = clamp(nx*vx+ny*vy,-1,1), cross = nx*vy-ny*vx;
    if (cuff) {
      const tilt = .425*cross*clamp(length/11);
      const draw = () => {
        c.save();
        c.translate(ex,ey);
        underCuff(c,f,bottom,r,side,key ?? 0,cross,{u,tilt,length});
        c.restore();
        jacket(c,upper,u,drawUpper,ex,ey,du,dv,length,pixel,side,tilt,id === 'val_kovacs');
        // Across the chest the leading forearm comes back over the
        // ribbing. Reveal it from the wrist end without a depth switch.
        const rise = clamp(Math.max((.15-dot)/.77, (1-reach/(1.4*r))*clamp((.83-dot)/.76)));
        if (palm && rise > 0) {
          const y0 = reach+.93*r-rise*(reach+2.17*r);
          c.save();
          c.transform(vx,vy,-vy,vx,ex,ey);
          c.beginPath();
          c.moveTo(-r*1.25,y0+r*.81);
          c.bezierCurveTo(-r*.7,y0-r*.92,r*.75,y0-r*.92,r*1.25,y0+r*.81);
          c.lineTo(r*2,reach+1);
          c.lineTo(-r*2,reach+1);
          c.clip();
          c.transform(vx,-vy,vy,vx,0,0);
          underCuff(c,f,bottom,r,side,key ?? 0,cross);
          c.restore();
        }
      };
      if (palm) draw();
      else this.finish = draw;
      return bottom.row;
    }
    // Distance from the elbow to the inside tangent of the two shafts.
    // Changing depth order is a continuous uncovering of the rear artwork.
    const space = Math.min(reach,-yl,-yr);
    const tangent = r * Math.sqrt((1-dot)/Math.max(.001,1+dot));
    const v = clamp(Math.max((tangent/Math.max(.12,space)-.54)/.92, (r-.96*space)/(.78*r)));
    const fold = v*v*(3-2*v);
    const uncover = fold*(2-fold);
    const draw = () => {
      if (palm) {
        const drop = (.13*r - .5*(yl+yr))*uncover;
        trim(c,{ ...u,yl:u.yl+drop,yr:u.yr+drop },drawUpper,ex,ey);
      }
      c.save();
      c.translate(ex,ey);
      connect(c,u,f,top,bottom,r,side,key ?? 0,palm,fold);
      c.restore();
      if (!palm) trim(c,u,drawUpper,ex,ey);
    };
    if (palm) draw();
    else this.finish = draw;
    return palm ? bottom.row : bottom.row - uncover * (bottom.row - .95*fore.y*fore.image.height);
  }};
}
