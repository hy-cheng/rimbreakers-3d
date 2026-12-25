import { receiveShirt } from './receiveShirt';
import { profileCloth } from './kitFlow';
import { expansionVariants } from './expansionFabric';

type Paint = HTMLImageElement | HTMLCanvasElement;
type Part = { image: Paint };
import { flatKit } from './flatKit';

type Quarter = 'torso_front_right' | 'torso_front_left' | 'torso_back_right' | 'torso_back_left';
type Cloth = Parameters<typeof receiveShirt>[0] & Partial<Record<Quarter, Part>> & {
  upper_arm: Part;
  cels?: Partial<Record<string, Paint>>;
};
type Pose = Parameters<typeof receiveShirt>[1] & {
  faceQuarter?: string;
  quarter?: Quarter;
  paintTurn?: { body: number };
  turnLook?: { across: number; depth: number; weight: number; frame: number };
};

// The manifests do not label material. Register the unnumbered finishes
// by sprite folder. These affect only how the cloth is sampled.
type Outerwear = 'zip' | 'lapels' | 'hood';
const finishes: Partial<Record<string, Outerwear>> = {
  kenzo:'zip', teo:'lapels', rio:'lapels', bo:'hood',
};
type Cut = Outerwear | 'cropped' | 'tank';

const w = 144, h = 256, rows = Math.ceil(.77*h), steps = 24;
const mix = (a: number,b: number,t: number) => a+(b-a)*t;
function curve(a: number,b: number,x: number) {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function surface() {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

type Sheet = { ink: Uint32Array; l: Int16Array; r: Int16Array };
const sheets = new WeakMap<Paint,Sheet>();
const turns = new WeakMap<Cloth,Map<number,Paint>>();

// Register each dyed painting once. This reads only source artwork.
export function shirtRows(image:Paint) {
  const {l,r}=sheet(image);
  return {l,r,width:w,height:h};
}

function sheet(image: Paint) {
  const prior = sheets.get(image);
  if (prior) return prior;
  const c = surface();
  c.drawImage(image,0,0,w,h);
  const rgba = c.getImageData(0,0,w,rows).data;
  const l = new Int16Array(rows), r = new Int16Array(rows);
  for (let j=0;j<rows;++j) {
    const start = 4*j*w+3;
    let a=0, b=w-1;
    while (a<w && rgba[start+4*a]<96) ++a;
    while (b>a && rgba[start+4*b]<96) --b;
    l[j]=a;
    r[j]=b;
  }
  const result = { ink:new Uint32Array(rgba.buffer,rgba.byteOffset,w*rows), l, r };
  sheets.set(image,result);
  return result;
}

// Pin two interior marks while interpolating the rest of the fabric.
function register(u: number, from: number, to: number, a: number, b: number) {
  if (u<from) return a*u/from;
  if (u>to) return 1-(1-b)*(1-u)/(1-to);
  return mix(a,b,(u-from)/(to-from));
}

function project(a: Sheet,b: Sheet,back: boolean,right: boolean,t: number,cut: Cut,broad: boolean) {
  const c=surface(), pixels=c.createImageData(w,rows);
  const out=new Uint32Array(pixels.data.buffer,pixels.data.byteOffset,w*rows);
  const towardRight = right !== back;
  const diagonal = cut==='cropped' || cut==='tank';
  const swing = 4*t*(1-t);
  const roll = curve(0,.25,t);
  const sine = Math.sin(t*Math.PI/2);
  const fastening = mix(.42,.36,roll)*(1-sine);
  const jacket = curve(0,.8,t);
  // The right-facing profile is the only one-sided source. Painted quarter
  // views already carry the correct physical sleeve and lapel.
  const mirror = !broad && !right;
  for (let y=0;y<rows;++y) {
    const base = w*y, v = y/h;
    // Keep the cropped jacket's belt aligned with the waist.
    const offset = !broad && cut==='cropped' ? -.046*curve(.5,.616,v)*curve(.762,.645,v) : 0;
    const ay = Math.round(y+h*t*offset), by = Math.round(y-h*(1-t)*offset);
    const al = mirror ? w-1-a.r[ay] : a.l[ay], ar = mirror ? w-1-a.l[ay] : a.r[ay];
    const bl = b.l[by], br = b.r[by];
    if (ar<=al || br<=bl) continue;
    const l = Math.round(mix(al,bl,t)), r = Math.round(mix(ar,br,t));
    const collar = curve(.13,.29,v), hem = curve(.46,.69,v);
    const open = t + swing*(.045*collar-.028*hem);
    const seam = 1-open, trim = (.34+.04*collar)*seam;
    const flank = 1-.67*open;
    const mark = (x: number,l: number,r: number) =>
      Math.min(.98,Math.max(.02,(x*(w-1)-(towardRight ? l : w-1-r))/(r-l)));
    // Keep the fastening vertical below the collar, independent of the
    // changing contour at the chest, pocket and ribbed hem.
    const zip = Math.min(.949,mark(.5+fastening*curve(.1,.23,v),l,r));
    const fold = curve(.13,.215,v), hood=cut==='hood';
    const nearA = hood ? .73 : .775;
    const nearB = hood ? .32 : .41-.235*curve(.2,.64,v);
    const near = mix(nearA,nearB,sine);
    const far = mix(1,1-nearB,curve(0,1,t));
    const rear = 1-(hood ? .17 : .32)*curve(0,.2,t);
    const seamBack = rear*(1-jacket);
    const shoulder = mix(1-jacket,back ? seamBack : near*(1-curve(.22,.7,t)),fold);
    const zipperEdge = mix(1-roll,zip*(1-roll),fold);
    const pocket = (1-roll)*curve(.453,.474,v)*curve(.69,.62,v);
    const piping = (1-roll)*curve(.285,.34,v)*curve(.507,.457,v);
    for (let x=l;x<=r;++x) {
      const u = (towardRight ? x-l : r-x)/(r-l);
      let first: boolean, p: number;
      if (cut==='zip') {
        first = u<zipperEdge;
        if (first && back) p=mix(u,.08+.88*u/zipperEdge,fold);
        else if (first) {
          p=mix(u,.92*u/zip,fold);
          if (pocket>0) p=mix(p,register(u/zip,.19+.269*pocket,.665+.173*pocket,.44,.81),pocket);
        } else {
          p=register(u,zip-.025,zip+.025,.475,.525);
          if (!back && p<.475 && pocket>0)
            p=.475*register(p/.475,.19+.269*pocket,.665+.173*pocket,.19,.665);
        }
      } else if (!diagonal) {
        // Run the seam along the near lapel. Carry the button row or
        // drawstrings on just one panel. On the back, the front opening
        // rolls off first, before the sleeve yields to the rear chevron.
        first = u<shoulder;
        if (first && back) p=mix(u,mix(.24*curve(0,.19,t),rear,u/shoulder),fold);
        else if (first) p=mix(u,nearA*u/near,fold);
        else if (back) {
          const opening = (u-shoulder)/(1-shoulder);
          p=mix(u,register(opening,.5+.17*(1-t),.56+.17*(1-t),.5,.56),fold);
        } else p=mix(u,register(u,near,far,nearB,1-nearB),fold);
      } else if (broad) {
        // Follow the projected cloth continuously all the way to square.
        first = u<seam;
        p = u;
      } else {
        first = u<seam;
        p = first ? mix(back ? 1-flank : 0,back ? 1 : flank,u/seam) :
          mix(trim,1,(u-seam)/open);
        if (cut==='tank' && v<.45) {
          // The diagonal and side each include the same upper arm. Keep
          // their armhole rims together as the side stripe moves under it.
          const lo=back ? .37 : .09, hi=back ? .91 : .63;
          const socket=register(u,mix(lo,.04,t),mix(hi,.33,t),first ? lo : .04,first ? hi : .33);
          p=mix(p,socket,curve(.12,.20,v)*curve(.45,.32,v));
        }
      }
      const src = first ? a : b;
      const normal = first && !broad ? !back : towardRight;
      let row = first ? ay : by;
      if (cut==='zip' && !first && piping>0) {
        // Kenzo's diagonal chest stripe is higher at the zipper.
        const q = Math.min(1,u/zip);
        const profile = .468-.110*(back ? .892-.86*q : .91*q);
        const body = .434-.105*q;
        row += Math.round(h*piping*(body-profile));
      }
      const sx = mix(src.l[row],src.r[row],normal ? p : 1-p);
      out[base+x] = src.ink[row*w+Math.round(sx)];
    }
  }
  c.putImageData(pixels,0,0);
  return c.canvas;
}

function reflect(side: Paint) {
  const c=document.createElement('canvas');
  c.width=side.width;
  c.height=side.height;
  const g=c.getContext('2d')!;
  g.translate(c.width,0);
  g.scale(-1,1);
  g.drawImage(side,0,0);
  return c;
}

// Ordinary turns use a signed camera heading, independent of the rig's
// drawing slots. A running catch owns its own path and contact timing.
export function turnShirt(kit: Cloth,a: Pose,id: string,size: number) {
  const look = a.paintTurn ? { across: Math.cos(a.paintTurn.body), depth: Math.sin(a.paintTurn.body), weight: 1 } : a.turnLook;
  // A hand-painted turn sequence already has a continuous selector.
  if (!look || !(look.weight>0) || (a.receiveLook && !a.paintTurn) || !kit.torso_side || kit.cels?.front1R ||
      !Number.isFinite(look.across+look.depth) || (!look.across && !look.depth)) return;
  const weight = Math.min(1,look.weight);
  const native = kit.torso_front_right && kit.torso_back_right;
  const atlas = kit.cels?.torso_front_right && kit.cels.torso_back_right;
  const fabric = expansionVariants[id]?.folder ?? 'jersey';
  const cut = native || (atlas && flatKit(id)) ? 'tank' : atlas ? 'cropped' : finishes[fabric];
  const turned = a.quarter && kit[a.quarter] ? a.quarter : undefined;
  const profile = !turned && a.view==='side' && a.profile;
  const quarter = turned || (atlas && !native && !a.profile && a.faceQuarter);
  const startRight = turned ? turned.endsWith('_right') : a.dir>0;
  const startBack = turned ? turned.startsWith('torso_back_') : a.view==='back';
  const start = profile ? (startRight ? 0 : Math.PI) :
    (startBack ? -1 : 1)*Math.PI*(quarter ? (startRight ? .25 : .75) : .5);
  const target = Math.atan2(look.depth,look.across), delta = target-start;
  const angle = weight===1 ? target : start+weight*Math.atan2(Math.sin(delta),Math.cos(delta));
  const right = Math.cos(angle)>0, back = Math.sin(angle)<0;
  const reveal = Math.abs(Math.sin(angle));
  const step = cut ? Math.round(Math.asin(reveal)*2*steps/Math.PI) :
    Math.round(16*reveal)<3 ? 0 : Math.round(16*reveal)===16 ? steps : Math.round(16*reveal);
  const key = (step+1+(back && step ? steps+1 : 0))*(right ? 1 : -1);
  let cache = turns.get(kit);
  if (!cache) turns.set(kit,cache=new Map());
  let image = cache.get(key);
  if (!image) {
    const bib = (back ? kit.torso_back : kit.torso_front).image;
    const panel: Quarter = back ? right ? 'torso_back_right' : 'torso_back_left' :
      right ? 'torso_front_right' : 'torso_front_left';
    const diagonal = kit.cels?.[panel] ?? kit[panel]?.image;
    if (step===steps) image=bib;
    else if (step===0) {
      const side=atlas ? kit.torso_side.image : profileCloth(id,kit.torso_side.image,kit.upper_arm.image);
      image=right ? side : reflect(side);
    }
    else if (!cut) {
      // Share only the registered fabric swatches. The receive pose,
      // its contact clock and the game's original selector stay untouched.
      const sample = {across:Math.cos(angle),depth:Math.sin(angle),weight:1};
      const cloth = profileCloth(id,kit.torso_side.image,kit.upper_arm.image);
      image=receiveShirt(kit,{dir:a.dir,twist:a.twist,view:a.view,profile,receiveLook:sample},fabric,size,cloth)?.image;
      if (!image) return;
    }
    else if (diagonal && step===steps/2) image=diagonal;
    else if (diagonal && step>steps/2) image=project(sheet(diagonal),sheet(bib),back,right,2*step/steps-1,cut,true);
    else {
      const side=atlas ? kit.torso_side.image : profileCloth(id,kit.torso_side.image,kit.upper_arm.image);
      image=project(sheet(side),sheet(diagonal || bib),back,right,step/(diagonal ? steps/2 : steps),cut,false);
    }
    // A long session can visit all four quadrants in both uniforms.
    if (cache.size>=12) cache.delete(cache.keys().next().value!);
    cache.set(key,image);
  }
  // Project from the unblended bearing. Fading a second time from an
  // already faded angle would overshoot the stock width on recovery.
  const yaw = Math.atan2(Math.abs(look.depth),Math.abs(look.across))*2/Math.PI;
  const depth = Math.sin(yaw*Math.PI/2);
  const side = .55+.17*a.twist;
  const width = !cut ? mix(side,mix(.657+.205*depth*depth,a.twist,curve(.72,.985,depth)),curve(2.5/16,.38,depth)) :
    atlas || native ? mix(.676,.952,curve(0,.5,yaw))+.048*curve(.5,1,yaw) :
    mix(.67+.27*depth*depth,a.twist,curve(.72,1,yaw));
  const base = turned ? .62+.38*a.twist : profile ? side : a.twist;
  return { image, width:size*mix(base,width,weight) };
}
