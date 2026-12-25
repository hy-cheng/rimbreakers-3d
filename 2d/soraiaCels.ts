import type { Pose } from '../cartoonRig';
import type { Painting } from './paintedTypes';
import { runningCurls } from './rubyHair';

type Ctx = CanvasRenderingContext2D;
type Point = [number, number];
const tile = 224;
let sheet: HTMLImageElement | undefined;
let loading: Promise<boolean> | undefined;

// One transaction for the face, acting, and hair. If it fails, paintedRoster
// can load the complete previous kit, including its own matching ponytail.
export function loadSoraiaCels() {
  return loading ??= (async () => {
    try {
      const art = new Image();
      art.src = new URL('sprites/soraia/cels/turn.png', document.baseURI).href;
      await art.decode();
      if (art.naturalWidth !== tile * 4 || art.naturalHeight !== tile * 5) return false;
      sheet = art;
      return true;
    } catch {
      return false;
    }
  })();
}

type Drawing = {
  width: number;
  pivot: Point;
  throat: Point;
  nape: Point;
  tie: Point;
};

// Landmarks use the original 887 px half-sheets. The short arc behind the
// jaw is cut away in the atlas so the moving throat can reach the collar.
const views: Drawing[] = [
  { width: 17.15, pivot:[457,748], throat:[327,680], nape:[592,680], tie:[461,79] },
  { width: 17.35, pivot:[493,731], throat:[360,748], nape:[625,596], tie:[564,116] },
  { width: 16.95, pivot:[508,708], throat:[360,730], nape:[646,594], tie:[680,128] },
  { width: 16.62, pivot:[515,693], throat:[359,728], nape:[658,608], tie:[748,148] },
  { width: 17.45, pivot:[497,690], throat:[367,689], nape:[622,634], tie:[625,124] },
  { width: 17.55, pivot:[417,690], throat:[288,657], nape:[545,657], tie:[417,130] },
];
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const ramp = (n: number) => clamp(n, 0, 1);

// Signed turn around the camera axis. Positive faces screen right. The
// endpoint is shared, so a rear view can cross the axis without a reversal.
function direction(a: Pose, head: Pose) {
  if (a.boardTurn === 'profile') return head.dir * 3;
  const q = head.quarter;
  if (head.view === 'back') return q ? (q.endsWith('right') ? 4 : -4) : 5;
  // A receiver can look over a rear shoulder without facing through it.
  if (!a.paintTurn && a.view === 'back') return head.dir * 3;
  if (head.profile) return head.dir * 3;
  if (q) return (q.endsWith('right') ? 1 : -1) * (head.deepTurn ? 2 : 1);
  return head.square ? 0 : head.dir * 2;
}

type Motion = {
  turn: number;
  aim: number;
  frame: number;
  changed: number;
  trail: number;
  rest: number;
  crossing: number;
  roll: number;
  depth: number;
};

function poseTurn(a: Pose, head: Pose, frame: number, prev?: Motion): Motion {
  const target = direction(a, head);
  const old = prev && frame >= prev.frame && frame <= prev.frame + 8 ? prev : undefined;
  if (old?.frame === frame) return old;
  const dt = old ? frame - old.frame : 0;
  let turn = target;
  if (old) {
    // Expose the head on twos. The second sample confirms a change of
    // direction before the face can reverse for a stray projection.
    const delta = (old.aim - old.turn + 15) % 10 - 5;
    const next = (target - old.turn + 15) % 10 - 5;
    const step = delta * next > 0 && frame - old.changed >= 2;
    turn = old.turn + (step ? Math.sign(delta) : 0);
    if (turn > 5) turn -= 10;
    if (turn <= -5) turn += 10;
  }
  const side = Math.abs(turn) === 5 || turn === 0 ? old?.rest ?? -a.dir : -Math.sign(turn);
  const match = Math.abs(turn) === 5 ? .32 : turn === 0 ? .48 : Math.abs(turn) === 4 ? .63 : 1;
  const rest = Math.sign(side);
  const goal = rest * match;
  const trail = old ? old.trail + clamp((goal - old.trail) * .16 * dt, -.125 * dt, .125 * dt) : goal;
  // Carry angular inertia in screen space so a reflection of the *body*
  // never reflects the knot or throws the free ends to the other side.
  const crossing = !old || trail * rest > .76 || Math.abs(trail - goal) < .055 ? 0
    : old.rest !== rest ? rest : old.crossing;
  const pitch = a.lean * a.dir * .2 + head.tilt * head.dir * .76;
  const roll = old ? old.roll + clamp(pitch - old.roll, -.042 * dt, .042 * dt) : pitch;
  const rear = ramp((Math.abs(turn) - 3) * .5);
  const depth = old ? old.depth + clamp(rear - old.depth, -.22 * dt, .22 * dt) : rear;
  return { turn, aim:target, frame, changed:old?.turn === turn ? old.changed : frame, trail, rest, crossing, roll, depth };
}

const half = '#BB7456', light = '#FFC69F', deep = '#995D45', ink = '#492837';
function neck(c: Ctx, a: Pose, flip: number, throat: Point, nape: Point, rear: boolean) {
  // The shoulder shelf stays in the shirt's frame even when a glance crosses
  // the body axis. The top of the neck is carried by the ear, not the ribs.
  const facing = a.dir * flip;
  const slope = a.lean * facing;
  const cos = Math.cos(slope), sin = Math.sin(slope);
  // Same upper spine shear and projection as the yoke in drawSpine.
  const chest = (x: number, y: number): Point => {
    const dx = x - y * facing * (a.spine?.roll ?? 0);
    const dy = (y + x * facing * (a.spine?.slope ?? 0)) * (a.spine?.height ?? 1);
    return [dx * cos - dy * sin, dx * sin + dy * cos];
  };
  // In profile the throat disappears inside the upright piping before
  // the far trapezius does. Use the same signed turn as the painted shirt.
  const yaw = a.shirtYaw ?? (a.view === 'back' ? -1 : a.view === 'front' ? 1 : 0);
  const shirtFacing = (a.shirtDir ?? a.dir) * flip;
  const narrow = 1 - ramp(Math.abs(yaw) * 2.5);
  const open = ramp((yaw - .17) * 2);
  const edge = 1.19 + .36 * ramp(-yaw * 2);
  const spread = 2.54 + .48 * ramp(-yaw * 2) + .31 * ramp(yaw * 2 - 1);
  const l = shirtFacing < 0 ? narrow : 0, r = shirtFacing > 0 ? narrow : 0;
  const L = chest(-spread + 1.48*l, edge + .3*l), R = chest(spread - 1.48*r, edge + .3*r);
  const leftEdge = chest(-spread + .69*l, edge - .4), rightEdge = chest(spread - .69*r, edge - .4);
  const [tx, ty] = throat, [nx, ny] = nape;
  const left = chest(-2.07, -.08), right = chest(2.07, -.08);
  c.save();
  c.beginPath();
  c.moveTo(...L);
  c.bezierCurveTo(...leftEdge, ...left, tx, ty);
  c.lineTo(tx + .28, ty - 2.1);
  c.lineTo(nx - .28, ny - 2.1);
  c.lineTo(nx, ny);
  c.bezierCurveTo(...right, ...rightEdge, ...R);
  // Round both corners inside the binding. A straight base becomes a
  // visible step in front of the far shoulder when the camera is broadside.
  const bottom = edge + 1.1 - .49 * ramp(-yaw * 2);
  c.bezierCurveTo(...chest(spread - 1.6*r, bottom), ...chest(-spread + 1.6*l, bottom), ...L);
  c.closePath();
  c.fillStyle = light;
  c.fill();
  const mid = tx * .43 + nx * .57;
  // Follow the open V with one tapered clavicle shadow. Its tip extends
  // onto the matching skin inset, with no line across the base of the neck.
  const reach = -.54 + shirtFacing * (1 - ramp(yaw * 2 - 1)) * .58;
  const tip = chest(-.28 + reach * open, edge + 2.22 * open);
  if (open) {
    c.moveTo(...L);
    c.lineTo(...chest(.28, edge));
    c.lineTo(...tip);
    c.closePath();
  }
  c.clip();
  c.fillStyle = half;
  c.beginPath();
  c.moveTo(tx - 2, ty - 2.5);
  c.lineTo(mid + .24, ny - .85);
  c.quadraticCurveTo(mid + .35, ty, ...tip);
  c.lineTo(...chest(-4, edge + .54 - open));
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(tx - 1, ty - 2.5);
  c.lineTo(nx, ny - 1);
  c.lineTo(mid - .04, ny + .14);
  c.lineTo(...chest(-1.95, -.04));
  c.lineTo(tx - 1, ty + .4);
  c.closePath();
  c.fillStyle = deep;
  c.fill();
  if (!rear) {
    c.beginPath();
    c.moveTo(mid + .24, ny + .52);
    c.lineTo(...chest(.48, .62));
    c.lineTo(...chest(1.46, edge + .1));
    c.fillStyle = half;
    c.fill();
  }
  c.restore();
  c.lineWidth = .14;
  c.strokeStyle = ink;
  c.beginPath();
  c.moveTo(...L);
  c.bezierCurveTo(...leftEdge, ...left, tx, ty);
  c.moveTo(nx, ny);
  c.bezierCurveTo(...right, ...rightEdge, ...R);
  c.stroke();
}

function pony(c: Ctx, image: HTMLImageElement, a: Pose, state: Motion, root: Point, load: number) {
  const hair = a.curls;
  const wave = hair && runningCurls(hair, state.trail);
  const drive = .49 + load * .51;
  const sway = hair && wave ? .034 * hair.fan.x + .025 * wave.fan : 0;
  const end = hair && wave ? .15 * hair.curl.x + .12 * wave.curl + .08 * hair.lock.x : 0;
  const trail = state.trail * drive + sway;
  // A turn sends the light curl over the crown before the heavier interior
  // catches up. Both locks originate in the same tie. They return to the
  // single original painting at rest, without a second head or elastic.
  if (state.crossing) {
    const u = state.trail * state.crossing;
    const lead = ramp(1 - Math.abs(u) / .76);
    const lag = ramp(1 - Math.abs(u + .15) / .57);
    // Leaving a rear view, let the heavy lock trail the shoulder before
    // crossing the nape. Release it once the swing has passed the tie.
    const carry = ramp((state.depth - .35) * 2.5) * ramp((.25 - u) * 4);
    const main = .38 * lead * (1 - carry) - .12 * carry;
    const curl = .34 * lag * (1 - carry) + .12 * carry;
    lock(c, image, root, trail + state.crossing * main, end, a.whip, 16);
    lock(c, image, root, trail - state.crossing * curl, end, a.whip, 18);
  } else {
    lock(c, image, root, trail, end, a.whip, 6);
  }
}

function lock(c: Ctx, image: HTMLImageElement, root: Point, path: number, end: number, whip: number, cell: number) {
  const trail = clamp(path, -1, 1);
  const side = trail < 0 ? -1 : 1;
  const width = 29.4, height = width / 2;
  c.save();
  c.translate(...root);
  c.scale(side, 1);
  c.rotate(1.32 - 1.29 * Math.abs(trail));
  // Stretch the motion down the lock. Adjacent bands share a tangent at
  // the attachment, which never drifts off the crown as the free end moves.
  const count = 12;
  const bend = (t: number) => {
    const u = ramp((t - .13) / .87);
    return u * u * (side * end + .9 * whip);
  };
  for (let i = 0; i < count; i++) {
    const t = i / count, start = bend(t), overlap = i ? .5 : 0;
    const x = (tile * 2 / count) * i;
    const w = width / count, pad = width * overlap / (tile * 2);
    c.save();
    c.transform(1, (bend(t + 1/count) - start) / w, 0, 1, (t - 220/1774) * width, start - height * 319/887);
    c.drawImage(image, cell%4*tile + x - overlap, Math.floor(cell/4)*tile,
      2*tile/count + overlap, tile, -pad, 0, w + pad, height);
    c.restore();
  }
  c.restore();
}

export function soraiaCels(a: Pose, head: Pose, previous: unknown, ready: boolean, frame60 = a.tick * 4): Painting | undefined {
  const image = sheet;
  if (!image) return;
  const state = poseTurn(a, head, frame60, previous as Motion | undefined);
  const index = Math.abs(state.turn);
  const frame = views[index];
  const flip = !index || index === 5 ? 1 : -Math.sign(state.turn);
  const lean = a.lean * a.dir * flip;
  const load = ramp((Math.abs(lean) - .08) * 2.15);
  const roll = state.roll * flip;
  // Seat the ear just above the near rim while the chin clears the far
  // sleeve. Move the whole skull toward the clavicle, including the tie.
  // The rear already meets the binding, so the drop eases out with yaw.
  const seat = (2.18 + .22 * load) * (1 - state.depth);
  const x = Math.sin(lean) * (3.6 - .38 * seat) - (index > 0 && index < 4 ? .37 : 0);
  const y = -2.4 + .48 * load + 1.18 * state.depth + seat * Math.cos(.5 * lean);
  const k = frame.width / 887, cos = Math.cos(roll), sin = Math.sin(roll);
  const point = ([u,v]: Point): Point => {
    const dx = k * (u - frame.pivot[0]), dy = k * (v - frame.pivot[1]);
    return [x + cos*dx - sin*dy, y + sin*dx + cos*dy];
  };
  const tie = point(frame.tie);
  const root: Point = [tie[0] * flip, tie[1]];
  const rear = index >= 4;
  const acting = index < 4 && (head.mood === 'blink' ? 8 : ready || head.mood === 'roar' ? 12 : 0);
  const cell = index + (acting || 0);
  return {
    state,
    hair: rear ? undefined : c => {
      c.scale(head.dir, 1);
      pony(c, image, a, state, root, load);
    },
    head(c) {
      c.save();
      c.scale(head.dir * flip, 1);
      neck(c, a, flip, point(frame.throat), point(frame.nape), rear);
      c.translate(x,y);
      c.rotate(roll);
      c.drawImage(image, (cell % 4) * tile, Math.floor(cell / 4) * tile, tile, tile,
        -frame.pivot[0]*k, -frame.pivot[1]*k, frame.width, frame.width);
      c.restore();
      if (rear) {
        c.scale(head.dir, 1);
        pony(c, image, a, state, root, load);
      }
    }
  };
}
