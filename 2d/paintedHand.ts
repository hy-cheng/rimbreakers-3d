import { freePalm } from './runVisibility';
import { study } from './courtStyles/bridge';
import type { ElbowInk } from './elbowInk';
import type { Pose } from '../cartoonRig';
import type { Arm } from './body';
import { ink, piping, shape, type Ctx } from './ink';
import { smoothStep } from './easing';
import { nearCatchArm } from './receiveFlow';

type Pocket = {
  x: number; y: number; r: number;
  wrap: number; shield: number; forward: number;
  cover: number; turn: number; out: number; tape: number;
};
const pockets=new WeakMap<Pose,Pocket>();
export function recordDribbleHand(a: Pose, pocket: Pocket) {
  pockets.set(a,pocket);
}

interface Guide {
  freeRun: boolean;
  hook: boolean;
  seated: boolean;
  pocket?: Pocket;
  liftGrip?: [number, number];
  rim?: Pose['heldRim'];
  flank?: number;
  angle: number;
  dir: number;
  contact: number;
  fingertip: number;
  volume: number;
  shadow: number;
  tape: boolean;
  cuff: number;
  cradle: number;
}
const guides = new WeakMap<Arm, Guide>();
const delta = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const limit = (angle: number, arc: number) => Math.min(arc, Math.max(-arc, angle));

// Carry finger direction in camera space. When a forearm points at the
// lens its tiny projection can swivel through pi in a single drawing.
// A catching palm follows the ball across that turn, a free hand follows
// the swing. The arm and its contact coordinates are always read-only.
export function guidePaintedHand(a: Pose, arm: Arm, far: boolean, last: Arm | undefined, dt: number, freeRun = false, hook = false) {
  const [ex, ey, x, y] = arm, dx = (x - ex) * a.dir, dy = y - ey;
  const reach = Math.hypot(dx, dy);
  const old = last && dt > 0 && dt < .12 ? guides.get(last) : undefined;
  const angle = reach > .05 ? Math.atan2(dy, dx) : old?.angle ?? Math.PI / 2;
  const bx = a.shotPocket?.[0] ?? a.ballX, by = a.shotPocket?.[1] ?? a.ballY;
  const seated = !!a.shotPocket && (a.modifier === 'pumpfake' || !!a.liveGather);
  let aim = angle, contact = 0, fingertip = 0;
  // Let the free palm show on a wide guard. As the forearm rises
  // toward vertical the wrist straightens without a left/right flip.
  const drop = (arm as Arm & { guardDrop?: number }).guardDrop;
  if (drop) aim += drop * (drop < 0 ? .58*Math.cos(angle) : limit(.68 * delta(Math.PI / 2 - angle), .56));
  const single = a.action === 'dribble' || a.action === 'cross' || (a.runCatch ?? 0) > .48;
  if (bx != null && by != null && (!single || a.dribbleSide === undefined || a.dribbleSide === (far ? 1 : -1))) {
    const gap = Math.hypot(bx - x, by - y);
    contact = smoothStep(1, 4, gap) * (1 - smoothStep(12, 16, gap));
    // In a two-hand gather the fingertips reach round the near surface.
    // A fully extended arm has less wrist flexion.
    const turn = delta(Math.atan2(by - y, (bx - x) * a.dir) - angle);
    // In rear view the wrist can cross behind the ball. Bias toward
    // the projected forearm sooner so a transfer won't turn the palm over.
    // The grip is already seated on a two-handed lift. Keep the heel
    // of the hand on the forearm when it turns toward the lens.
    const line = seated ? 1 : a.view === 'back' ? smoothStep(2.5, 5.2, reach) : smoothStep(4.4, 9.3, reach);
    const pull = a.shotPocket ? .76 : .49;
    // A guide hand rising under a shot can cross behind the ball. Lift
    // the fingertips toward the underside instead of curling through
    // the long way round as the centre moves inside the forearm.
    const under = a.shotPocket ? smoothStep(0, 5, y - by) * smoothStep(.05, -.55, Math.cos(turn)) : 0;
    const vertical = -Math.cos(angle);
    const curl = (1 - under) * Math.atan2(pull * Math.sin(turn), 1 + pull * Math.cos(turn)) + under * vertical;
    aim += contact * ((1 - line) * turn + line * curl);
    // On an extended bounce the pads meet the ball before the palm.
    // Move the solver socket back to the heel of the same painted hand,
    // then return it to the centre as the wrist folds over the bounce.
    if (a.action === 'dribble' || a.action === 'cross') {
      fingertip = smoothStep(10, 13.1, gap) * (1 - smoothStep(14, 20, gap))
        * smoothStep(8, 13, reach) * smoothStep(.38, .88, Math.cos(turn));
    }
  }
  // A receding palm catches the outside of a rising ball. Keep
  // the thumb and cuff visible as the fingers curve behind the seam.
  const pocket = single ? pockets.get(a) : undefined;
  const dribbling = a.dribbleSide === (far ? 1 : -1);
  if (pocket) {
    const across = pocket.forward * a.dir;
    if (dribbling) {
      aim += delta(Math.atan2(.86,.47*across) - aim) * pocket.wrap;
      const direction=a.view==='back' ? (far?1:-1)*a.dir : across;
      aim += delta(Math.atan2(.72,.8*direction)-aim)*pocket.turn;
      if(a.view==='back') aim+=delta(Math.atan2(1,.18*direction)-aim)*pocket.out;
    } else aim += delta(Math.atan2(-.15-.24*pocket.cover,across) - aim) * pocket.shield * .81;
  }
  if (old) {
    const step = (.33 + .21 * smoothStep(3, 11, reach) + (a.shotPocket ? .055 * contact : 0)) * Math.max(.35, 60 * dt);
    // Carry the heel of the hand through the lift in the rotating arm
    // frame. Foreshortening can still turn a projected forearm end-on,
    // so transport only the visible portion of that turn in one drawing.
    let base = old.angle;
    if (last && (seated || (old.seated && a.clip === 'TT_Hold'))) {
      const previous = Math.atan2(last[3]-last[1],(last[2]-last[0])*old.dir);
      const sweep = delta(angle - previous);
      base += limit(sweep, .65 * Math.max(.35, 60 * dt));
    }
    aim = base + limit(delta(aim - base), step);
  }
  // A recovering hand turns with its forearm. A lagging world-space palm
  // can otherwise point back through the elbow after a sharp change of view.
  const swinging = a.action === 'run' || a.action === 'guard' || a.action === 'contest' ||
    a.action === 'stun' || (a.action === 'pass' && arm[4] === 'open');
  if (old && swinging && reach > 4 && !contact && !pocket && !a.shotPocket && !a.grip &&
      a.ballX == null && arm[4] !== 'flick' && a.runCatch == null) {
    const roll = delta(aim-angle);
    const allowance = .78 + .27*(1-smoothStep(4,9,reach));
    if (Math.abs(roll) > allowance) aim = angle + limit(roll, allowance);
  }
  if (a.runCatch != null && reach > .05) {
    // A two-palm catch can turn through profile in a single step. Retain
    // the finger roll relative to the moving forearm as the guide peels.
    const tolerance = .52 + .25 * (1 - smoothStep(3,9,reach));
    aim = angle + limit(delta(aim-angle), tolerance);
  }
  if (a.view === 'back' && a.shotPocket && seated && a.paintTurn) {
    const side = far ? 1 : -1;
    const flank = Math.cos(a.paintTurn.body) * a.dir * side;
    const [bx,by] = a.shotPocket;
    const curl = smoothStep(.65,.84,flank) * smoothStep(-11,-3,bx*side)
      * smoothStep(1.5,5,y-by) * smoothStep(18,11,Math.hypot(x-bx,y-by));
    // The near fingers close under the seam while the wrist is still
    // behind the shirt. Carry that contact through the elbow turn.
    const pads = Math.atan2(-1, side*a.dir*(.33 + .27*smoothStep(-1,6,bx*side)));
    aim += delta(pads - aim)*curl;
  }
  if (hook) {
    // The release hand supports the ball from underneath. The authored
    // roll drives the flick only after the ball has left the fingers.
    const [gx, gy] = a.grip ?? [x, y - 12];
    const gap = Math.hypot(gx - x, gy - y);
    aim = Math.atan2(gy - y, (gx - x) * a.dir);
    fingertip = smoothStep(6, 12, gap);
    contact = 1;
  }
  const volume=pocket?(dribbling?Math.max(pocket.cover*pocket.wrap,.5*pocket.turn):pocket.cover):0;
  // A hand restored over a foreground ball bypasses the assembled
  // figure's shade. Carry its last shadow into the new drawing briefly.
  const tape=a.illustrated==='dani_reyes';
  const receive=tape && a.view==='back' && nearCatchArm.has(a.rear);
  const release=old && far && a.view==='back' && a.action==='dribble' && a.postDepth==='front'
    ? Math.max(0,old.cradle-dt/.12) : 0;
  // The stripes belong to Dani's kit. Only the fuller cuff and the
  // curled fingers depend on a preceding crossover or reception.
  const cuff = pocket?.tape ?? (receive ? Math.min(1,(old?.cuff ?? 0)+dt/.086)
    : a.action==='dribble' ? old?.cuff ?? 0 : 0);
  const cradle=receive && far && a.postDepth!=='front' ? cuff : release;
  const shadow = old && !pocket && dribbling && far && a.view!=='back' && a.action==='dribble'
    ? Math.max(0,(old.pocket?.out ?? old.shadow)-dt/.11) : release;
  guides.set(arm, { freeRun, hook, seated, angle: aim, dir: a.dir, contact, fingertip, volume, shadow, tape, cuff, cradle,
    rim: a.heldRim,
    flank: seated && a.view === 'back' && a.paintTurn && Math.sin(a.paintTurn.body) < 0 &&
      Math.cos(a.paintTurn.body) * a.dir * (far ? 1 : -1) > .66
      ? a.shotPocket![0] * (far ? 1 : -1) : undefined,
    liftGrip: seated && a.modifier === 'pumpfake' ? a.shotPocket : undefined,
    pocket: dribbling ? pocket : undefined });
}

interface Tile {
  image: HTMLImageElement | HTMLCanvasElement;
  x: number;
  y: number;
  rigWidth?: number;
}

// Keep the colour wash inside the original atlas alpha. The overlay
// and the sleeve can be requested more than once on the same tick.
const shadows = new WeakMap<Tile['image'],{c: Ctx; weight: number}>();
function returningHand(image: Tile['image'], cuff: number, weight: number) {
  let old=shadows.get(image);
  if (!old) {
    const surface=document.createElement('canvas');
    surface.width=image.width;
    surface.height=image.height;
    old={c:surface.getContext('2d')!,weight:0};
    shadows.set(image,old);
  }
  const {c}=old;
  if (old.weight!==weight) {
    c.globalCompositeOperation='copy';
    const h=image.height-cuff;
    c.drawImage(image,0,cuff,image.width,h,0,cuff,image.width,h);
    c.globalCompositeOperation='source-atop';
    const wash=c.createLinearGradient(0,cuff-.12*h,0,cuff+.48*h);
    wash.addColorStop(0,'#38133300');
    wash.addColorStop(1,'#38133354');
    c.fillStyle=wash;
    c.globalAlpha=weight;
    c.fillRect(0,cuff,image.width,h);
    c.globalAlpha=1;
    old.weight=weight;
  }
  return c.canvas;
}

// Dani's short painting shows a fully splayed palm. Turn it onto the
// little-finger edge while she guards, with the thumb tucked behind the
// index finger and each pad at a different point on the knuckle arc.
function guardHand(c: Ctx, x: number, y: number, angle: number, span: number, roll: number) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(span/8.65,1.18-.22*roll);
  c.lineJoin='round';
  shape(c,'M-.6-1.25 Q1-.97 2.55-1.5 L4.24-2.12 Q4.8-2.35 5.64-2.08 L6.72-1.54 Q7.07-1.22 6.6-1.09 L5.55-1.38 Q6.31-1.24 6.85-.8 L7.52-.18 Q7.7.19 7.25.26 L5.78-.41 Q6.79.04 7.26.77 Q7.4 1.17 6.89 1.14 L5.28.39 Q5.91.88 6.23 1.5 Q6.22 1.94 5.77 1.76 L4.72 1.12 Q4.04.83 3.32 1.23 Q1.3 2.09-.58 1.24Z','#ffba8a',.16,ink);
  shape(c,'M-.4.49 Q1.39 1.16 3.55.54 Q4.31.31 5.23.83 L5.73 1.57 4.7.98 Q3.99.72 3.26 1.1 Q1.28 1.89-.4 1.13Z','#ca7549');
  shape(c,'M.34-.74 Q2-.96 3.53-1.66 L4.7-1.91 3.69-1.37 2.1-.84Z M4.05-1.1 Q4.75-1.49 5.85-.94 L5.13-1.03Z','#ffe6c2');
  shape(c,'M3.62-1.29 Q4.6-1.8 5.7-1.41 L4.47-1.49Z M3.96-.4 Q4.88-.97 5.99-.39 L5.04-.5Z M4.05.28 Q4.89-.08 5.49.46 L4.81.25Z','#733a30');
  c.restore();
}

// Seen from behind, the heel supports the lower quadrant while the
// thumb reaches in and the three outer pads curl up around the seam.
function cradleHand(c: Ctx, x: number, y: number, angle: number, shade: number) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.lineJoin='round';
  const hand='M-.68-1.22 Q.63-1.16 1.38-1.81 L2.85-3.24 Q3.62-3.68 3.39-2.71 L2.8-1.57 Q3.77-1.91 4.65-2.47 Q5.46-2.65 5.29-1.99 L4.48-1.16 5.91-1.61 Q6.73-1.57 6.14-.86 L5.11-.24 6.08-.31 Q6.83-.15 6.04.55 L4.74 1.01 5.34 1.13 Q5.7 1.56 4.96 1.8 L3.29 2.02 Q1.76 2.1-.49 1.18Z';
  shape(c,hand,'#ffb885',.17,ink);
  shape(c,'M-.47.63 Q1.72 1.64 3.28 1.49 L5.14 1.33 Q5.12 1.67 4.34 1.74 Q1.88 2.32-.49 1.1Z M2.74-1.55 L3.32-2.71 Q3.36-1.96 2.74-1.55Z','#c9724c');
  shape(c,'M1.13-1.24 L2.8-2.86 1.99-1.44 3.11-1.27 1.98-.86Z M3.25-.93 L5.11-2.2 4.34-1.26Z','#ffeaca');
  shape(c,'M3.07-.51 Q3.9-.89 4.54-1.22 L4.73-1.05 3.79-.68Z M3.57.44 Q4.56-.12 5.43-.45 L5.15-.15 4.03.37Z M3.26 1.49 L4.78.91 5.07 1.11Z','#78392d');
  if (shade) { c.globalAlpha*=shade; shape(c,hand,'#38133358'); }
  c.restore();
}

// The returning arm is redrawn over a foreground ball, beyond the
// assembled silhouette shade. Carry the cool underside through the
// elbow while keeping the key along the top of the forearm.
function cradleShade(c: Ctx, ex: number, ey: number, turn: number, length: number, weight: number) {
  const end=length-2.95;
  if (end<.5) return;
  c.save();
  c.translate(ex,ey);
  c.rotate(turn);
  c.globalCompositeOperation='source-atop';
  c.globalAlpha*=weight;
  const wash=c.createLinearGradient(0,-1.95,0,1.98);
  wash.addColorStop(0,'#87312700');
  wash.addColorStop(.28,'#61212d4c');
  wash.addColorStop(.65,'#451a3968');
  wash.addColorStop(1,'#33174168');
  c.fillStyle=wash;
  c.beginPath();
  c.moveTo(-1.82,-1.36);
  c.quadraticCurveTo(-.9,-2.38,1,-2.08);
  c.lineTo(end,-1.53);
  c.lineTo(end,1.53);
  c.lineTo(.93,1.97);
  c.quadraticCurveTo(-1.86,2.22,-1.82,-1.36);
  c.fill();
  c.restore();
}

// Seat the curved edges across the forearm. The stripe follows its
// taper even when the wrist folds sharply in the other direction.
function wristTape(c: Ctx, x: number, y: number, angle: number, width: number, length: number, guide: Guide, fitted: boolean) {
  c.save();
  if (fitted) c.globalCompositeOperation='source-atop';
  c.translate(x,y);
  c.rotate(angle);
  c.scale(.44+.56*smoothStep(.75,9.4,length),width);
  c.globalAlpha*=(fitted?1:guide.cuff)*smoothStep(.55,2.4,length);
  c.lineJoin='round';
  const band='M-3.4-1.72 Q-1.88-1.83 .28-1.51 Q-.44-.06 .31 1.56 L-2.93 1.79 Q-3.78 0-3.4-1.72Z';
  shape(c,band,'#17353a',.16,ink);
  shape(c,'M-2.5-1.59 L-.98-1.54 Q-1.62.08-.79 1.52 L-2.03 1.64 Q-2.96.06-2.5-1.59Z',piping);
  shape(c,'M-2.39.93 L-1.22.82 -.79 1.52 -2.03 1.64Z','#d4ad8d');
  // The tape is drawn separately from the palm, but turns into the light with it.
  if (guide.shadow) {
    c.globalAlpha*=guide.shadow;
    shape(c,band,'#38133354');
  }
  c.restore();
}

// The atlas's end socket is in the palm. Split at the narrower wrist
// immediately below the cuff and map both pieces to the same painted edge.
// Two source rectangles avoid a clip path and retain the original line art.
export function paintedForearm(c: Ctx, tile: Tile, arm: Arm, side: number, width: number,
    wristTurn: number, val: boolean, palm: boolean, joint?: ElbowInk) {
  const [ex, ey, wx, wy] = arm, { image } = tile;
  const w = image.width, h = image.height;
  const short = tile.rigWidth !== undefined;
  const cuff = short ? 520 : 338;
  const cx = short ? (palm ? 161 : 192) : val ? 136 : 126;
  const tip = short ? (palm ? 166 : 208) : val ? 132 : 144;
  const reach = Math.hypot(wx - ex, wy - ey);
  const angle = Math.atan2(wy - ey, wx - ex);
  const guide = guides.get(arm);
  const lean = guide ? (guide.dir < 0 ? Math.PI - guide.angle : guide.angle) : angle;
  const flick = arm[4] === 'flick';
  const basis = smoothStep(2, 10, reach);
  const pitch = lean
    + wristTurn * (guide?.hook ? 0 : flick ? 1 : 1 - .55 * (guide?.contact ?? 0));
  const ux = Math.cos(pitch), uy = Math.sin(pitch);
  // An end-on view still shows the heel of the hand, thumb and fingers.
  const volume=guide?.volume ?? 0;
  const roll=(guide?.pocket?.wrap ?? 0)*(guide?.pocket?.cover ?? 0);
  const span = (6.9 + .55 * (width - 7.3)) * (guide?.freeRun ? .64 + .36 * basis : .79 + .21 * basis) * (1+.24*volume+.15*roll);
  const heel = guide?.pocket ? .9*roll : .48*volume;
  // The near end of a receding runner's cuff stays between elbow
  // and wrist, even when the fingers still trail the turn.
  const seated = guide?.freeRun || guide?.seated || guide?.hook;
  const seat = seated ? Math.min(1,reach/4) : 1;
  let back = (.36 - .28 * (guide?.fingertip ?? 0)) * span * (1-heel) * seat;
  if (guide?.liftGrip) {
    // The solver has already seated the wrist on the ball. When the
    // heel trails the fingers across that surface, limit its offset to
    // the tangent of the same grip. The elbow and wrist stay put.
    const dx = guide.liftGrip[0]-wx, dy = guide.liftGrip[1]-wy;
    const across = ux*dy-uy*dx, shear = Math.sin(angle-pitch);
    if (dx*Math.cos(angle)+dy*Math.sin(angle) > 0) {
      if (dx*ux+dy*uy < 0) back = 0;
      else if (across*shear > 0) back = Math.min(back,
        Math.max(0,Math.hypot(dx,dy)-Math.abs(across))/Math.abs(shear));
    }
  }
  // At release the hand folds over the wrist. Keep the cuff on the
  // forearm rather than pulling it past the contact point on follow-through.
  const fold = flick ? smoothStep(.55, 1.82, Math.abs(wristTurn)) : 0;
  // On a free pump the fingers trail the swing. Seat the cuff on the
  // forearm so that lag cannot draw a second bend through the shoulder.
  const flex = flick ? smoothStep(0, .9, Math.abs(wristTurn)) :
    seated ? 1 : 0;
  const cuffAngle = pitch + flex * delta(angle - pitch);
  let x = wx - back * (1 - fold) * Math.cos(cuffAngle);
  let y = wy - back * (1 - fold) * Math.sin(cuffAngle);
  if (guide?.rim) {
    const r=guide.rim, dx=(x-r.x)/r.rx, dy=(y-r.y)/r.ry;
    const radius=Math.hypot(dx,dy);
    const behind=smoothStep(1.07,.78,Math.hypot((ex-r.x)/r.rx,(ey-r.y)/r.ry));
    const cover=behind*smoothStep(1.46,1.16,radius)*Math.max(0,1-.79/Math.max(radius,.01));
    x += (r.x-x)*cover;
    y += (r.y-y)*cover;
  }
  const exposure = guide?.freeRun ? freePalm(arm,x,y,x+ux*span) : 1;
  let fingers = span*exposure;
  if (guide?.flank != null) {
    const open = smoothStep(-4,9, guide.flank);
    fingers *= .28 + .72 * open;
  }
  if (guide?.rim) {
    // When both elbow and cuff are eclipsed, an outward-pointing hand
    // curves away in depth. Stop its projected pads inside the far seam.
    const rim = guide.rim, dx=(x-rim.x)/rim.rx, dy=(y-rim.y)/rim.ry;
    const hidden = smoothStep(1.28,.99,Math.hypot(dx,dy));
    const u = ux/rim.rx, v = uy/rim.ry, along = dx*u+dy*v, square=u*u+v*v;
    const edge = Math.sqrt(Math.max(0, .83*.83*square - (dx*v-dy*u)**2));
    fingers += hidden*(Math.min(fingers,Math.max(.08,(edge-along)/square))-fingers);
  }
  study?.grips.set(arm, { cuff: [x, y], tip: [x + ux * fingers, y + uy * fingers] });
  const turn = Math.atan2(y - ey, x - ex);
  // A single cross section aligned to the fingers could collapse the
  // forearm during a strong flick. Share only the first few degrees of
  // rotation and overlap the pieces across the wrist below the cuff.
  const bend = delta(pitch - turn);
  const join = limit(bend * .5, .18);
  const axis = pitch - join;
  const size = (tile.rigWidth ?? width) * side / w * (1+.21*volume);
  const nx = size * Math.sin(axis), ny = -size * Math.cos(axis);
  const fx = size * Math.sin(turn + join), fy = -size * Math.cos(turn + join);
  const ratio = 1 / (cuff - tile.y * h), offset = cx - tile.x * w;
  const ax = (x - ex - fx * offset) * ratio, ay = (y - ey - fy * offset) * ratio;
  const px = (ux * fingers - nx * (tip - cx)) / (h - cuff);
  const py = (uy * fingers - ny * (tip - cx)) / (h - cuff);
  const edge = cuff + (short ? 1.65 : 1) * (6 + 16 * smoothStep(.36, 1.47, Math.abs(bend)));
  const pocket = guide?.pocket;
  const hidden = pocket && pocket.wrap > .02;
  if (hidden) {
    c.save();
    c.beginPath();
    c.rect(-150,-195,300,300);
    // Keep the far fingers behind the leather until the palm reaches
    // the crown. Hand orientation changes earlier than the overlap.
    const rim=pocket.wrap+(1-pocket.wrap)*smoothStep(.06,.55,pocket.wrap)*pocket.cover;
    const radius=pocket.r*(.93+.05*pocket.cover)*rim;
    c.moveTo(pocket.x+radius,pocket.y);
    c.arc(pocket.x,pocket.y,radius,0,Math.PI*2);
    c.clip('evenodd');
  }
  const first = joint?.start(fx, fy, ax, ay) ?? 0;
  // The near elbow rolls into view first. The hand remains behind
  // the torso until both wrists bring the ball around that flank.
  const flank = guide?.flank, covered = flank != null && flank < 10;
  if (covered) {
    const show = smoothStep(1,10,flank);
    const boundary = 7.7 - show * 21;
    c.save();
    c.beginPath();
    c.arc(ex,ey,2.2,0,side>0?-2*Math.PI:2*Math.PI,side>0);
    c.moveTo(side * boundary, ey - 32);
    c.lineTo(side * boundary, ey - 8);
    c.quadraticCurveTo(side * (boundary - 2),ey,side * (boundary + 1),ey + 8);
    c.lineTo(side * (boundary + 1), ey+32);
    c.lineTo(side * 64,ey+32);
    c.lineTo(side * 64,ey-32);
    c.closePath();
    c.clip();
  }
  c.save();
  c.transform(fx, fy, ax, ay, x - fx * cx - ax * cuff, y - fy * cx - ay * cuff);
  if (first) {
    c.beginPath();
    c.rect(-w, first, 3 * w, 2 * h);
    c.clip();
  }
  const cradle=short ? guide?.cradle ?? 0 : 0;
  c.drawImage(image, 0, 0, w, edge, 0, 0, w, edge);
  c.restore();
  // The palm goes out over the high arc. At the knuckles the fingers
  // curl down the distant contour with the pads hidden by the ball.
  if (pocket && roll>.01) {
    const mid=(h-cuff)*.55, split=cuff+mid;
    const arc=1.42*roll*Math.sign(pocket.forward);
    const dx=arc*Math.sin(axis),dy=-arc*Math.cos(axis);
    const a=px+dx/mid, b=py+dy/mid, d=px-dx/(h-split), e=py-dy/(h-split);
    c.save();
    c.transform(nx,ny,a,b,x-nx*cx-a*cuff,y-ny*cx-b*cuff);
    c.drawImage(image,0,cuff,w,mid+2,0,cuff,w,mid+2);
    c.restore();
    c.save();
    c.transform(nx,ny,d,e,x-nx*cx+mid*a-d*split,y-ny*cx+mid*b-e*split);
    c.drawImage(image,0,split,w,h-split,0,split,w,h-split);
    c.restore();
  } else if (short && !pocket && volume>.09) {
    guardHand(c,x,y,pitch,span,volume);
  } else {
    const curl=smoothStep(.15,.68,cradle);
    if (curl<1) {
      c.save();
      c.globalAlpha*=1-curl;
      c.transform(nx, ny, px, py, x - nx * cx - px * cuff, y - ny * cx - py * cuff);
      const hand=guide?.shadow ? returningHand(image,cuff,guide.shadow) : image;
      c.drawImage(hand, 0, cuff, w, h - cuff, 0, cuff, w, h - cuff);
      c.restore();
    }
    if (curl) {
      c.save();
      c.globalAlpha*=curl;
      cradleHand(c,x,y,pitch-.39*cradle,guide?.shadow ?? 0);
      c.restore();
    }
  }
  if (guide?.tape) {
    // Keep the stripe inside the atlas wrist as the wider edge rolls
    // into view. Only the transition needs both layers.
    const width=Math.abs(size)*(short?39:25), length=Math.hypot(x-ex,y-ey);
    if (guide.cuff<1) wristTape(c,x,y,turn,width,length,guide,true);
    if (guide.cuff>0) wristTape(c,x,y,turn,width,length,guide,false);
  }
  if (covered) c.restore();
  joint?.finish?.();
  if (cradle && guide?.shadow) cradleShade(c,ex,ey,turn,Math.hypot(x-ex,y-ey),guide.shadow);
  if(hidden)c.restore();
}
