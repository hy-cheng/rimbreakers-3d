import type { Mood } from './cast';
import type { Ctx } from './ink';
import type { Action } from './poseBlend';

interface DaniPose {
  paintTurn?: { head: number; headCell: number; reset: boolean };
  quarter?: string;
  faceQuarter?: string;
  deepTurn?: boolean;
  gaze?: { side: number; depth: number };
  dir: number;
  boardTurn?: string;
  ballX?: number;
  view: string;
  profile: boolean;
  lean: number;
  tilt: number;
  whip?: number;
  squish?: number;
  tick: number;
  sprite?: Ctx;
  mood?: Mood;
  action?: Action;
}

type Tile = { image: HTMLImageElement | HTMLCanvasElement; x: number; y: number };
type Entry = {
  file: string; pivotX: number; pivotY: number; rigWidth: number; rigHeight: number;
  smallFile?: string; smallWidth?: number; smallHeight?: number;
};
const legacy = new Map<string, Entry & { image: HTMLImageElement }>();
type Sheets = { movement: HTMLImageElement; acting?: HTMLImageElement };
let sheets: Sheets | undefined;
let loading: Promise<void> | undefined;
const width = 300, height = 200;

async function image(url: URL, file: string, w?: number, h?: number) {
  try {
    const im = new Image();
    im.src = new URL(file, url).href;
    await im.decode();
    if (im.naturalWidth && im.naturalHeight && (!w || im.naturalWidth === w) &&
        (!h || im.naturalHeight === h)) return im;
  } catch { /* The built-in kit can always supply a head. */ }
}

async function load() {
  const url = new URL('sprites/dani/illustrated/manifest.json', document.baseURI);
  const [movement, acting] = await Promise.all([
    image(url, 'movement.webp?v=2', width * 3, height * 4),
    image(url, 'acting.webp?v=3', width * 5, height * 2),
  ]);
  if (movement) {
    // Publish both layers at once. A missing expression keeps the matching
    // neutral crown, with its normal angle and silhouette.
    sheets = { movement, acting };
    return;
  }
  // Older packages. The optical tiles already exceed the match raster cap.
  try {
    const response = await fetch(url);
    if (!response.ok) return;
    const entries: Record<string, Entry> = await response.json();
    await Promise.all(Object.entries(entries).map(async ([name, entry]) => {
      const { file, pivotX, pivotY, rigWidth, rigHeight, smallFile, smallWidth, smallHeight } = entry;
      if (![pivotX, pivotY].every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
          ![rigWidth, rigHeight].every(n => Number.isFinite(n) && n > 0)) return;
      const small = smallFile && await image(url, smallFile, smallWidth, smallHeight);
      const tile = small || await image(url, file);
      if (tile) legacy.set(name, { ...entry, image: tile });
    }));
  } catch { /* Missing legacy manifest. Use the base kit. */ }
}

export function loadDaniHeads() {
  return loading ??= load();
}

// Clockwise around the neck in screen space. The grip can hold one facing
// through a crossover while the face, jersey and camera turn independently.
const angles = ['front', 'turn', 'drive', 'backTurn', 'back'] as const;
function direction(a: DaniPose) {
  if (a.boardTurn) return a.dir * (a.boardTurn === 'profile' ? 2 : 1);
  if (a.paintTurn) return a.paintTurn.headCell;
  if (a.gaze) {
    // headPose already reflects a full glance. It leaves smaller glances
    // facing the original way, including those just past the centre line.
    const { side, depth } = a.gaze;
    const sign = side < 0 && side >= -.63 ? -a.dir : a.dir;
    if (a.view === 'back') return Math.abs(side) < .36 ? 4 : sign * 3;
    if (Math.abs(side) < .36 && depth > 0) return 0;
    return sign * (depth < (!a.deepTurn && a.faceQuarter ? .4 : .54) ? 2 : 1);
  }
  const q = a.faceQuarter ?? a.quarter;
  if (q) {
    const sign = q.endsWith('right') ? 1 : -1;
    return sign * (q.startsWith('torso_back') ? 3 : a.deepTurn || a.profile ? 2 : 1);
  }
  return a.view === 'back' ? 4 : a.profile ? a.dir * 2 : 0;
}

// Cross a skipped view with one intact drawing. Never dissolve two faces
// into each other or advance again on a contact redraw or a lighting pass.
interface Turn {
  tick: number;
  target: number;
  facing: number;
  drawn: number;
  lost?: number;
  sight?: number;
}
const previous = new WeakMap<Ctx, Turn>();
function facing(a: DaniPose) {
  const target = direction(a);
  const overShoulder = sheets?.acting && a.deepTurn && !a.boardTurn &&
    (!a.paintTurn || Math.sin(a.paintTurn.head) < 0);
  if (!a.sprite) return target;
  const old = a.paintTurn?.reset ? undefined : previous.get(a.sprite);
  if (old?.tick === a.tick && old.target === target) return old.drawn;
  let next = target, drawn = target, lost: number | undefined;
  if (old && a.tick >= old.tick && a.tick <= old.tick + 1 && !a.boardTurn) {
    // A handoff can briefly clear the scan or push a rear catch into
    // profile. Let the quarter settle for at most two pose ticks.
    const handoff = a.action === 'dribble' && !a.gaze && target === 4;
    const catching = a.action === 'catch' && a.gaze && Math.abs(target) >= 1 &&
      target === old.facing - Math.sign(old.facing) && Math.abs(old.facing) <= 3;
    if (!a.paintTurn && ((Math.abs(old.facing) === 3 && handoff) || catching)) {
      lost = old.lost ?? a.tick;
      if (a.tick - lost < 2) next = old.facing;
    }
    const delta = (next - old.facing + 12) % 8 - 4;
    if (Math.abs(delta) > 1) {
      const step = delta === -4 ? a.dir : Math.sign(delta);
      next = old.tick === a.tick ? old.facing : old.facing + step;
      if (next > 4) next -= 8;
      if (next <= -4) next += 8;
    }
    drawn = next;
    // One painted intermediate reveals the bill before the ear, and
    // follows the strap back across the nape on the reverse turn.
    if (sheets && old.facing === 4 && Math.abs(next) === 3) drawn = Math.sign(next) * 3.5;
    if (sheets && next === 4 && Math.abs(old.facing) === 3) drawn = Math.sign(old.facing) * 3.5;
  }
  // A receiver tracking a pass across the back shoulder sees the ball
  // through the handoff. Keep the cheek in view until the eyes lift.
  let sight: number | undefined;
  if (overShoulder && Math.abs(next) === 2 && a.gaze && a.action === 'catch') {
    sight = a.tick;
  } else if (overShoulder && old?.sight != null && a.action === 'dribble' &&
      a.tick >= old.tick && a.tick - old.sight < 3 && next * old.facing > 0 && Math.abs(next) === 3) {
    sight = old.sight;
  }
  // Visit profile before looking over the shoulder. On the return
  // keep the cheek and follow drawings while the ball changes hands.
  if (sight != null && a.tick - sight < 2 && (!a.paintTurn || !old || Math.abs(old.drawn) >= 2))
    drawn = Math.sign(next) * (a.tick > sight ? 2.75 : 2.5);
  previous.set(a.sprite, { tick: a.tick, target, facing: next, drawn, lost, sight });
  return drawn;
}

// Head width and nape in rig units. Rows come in pairs, crown then puffs.
// The expression plate shares the exact crown registration and silhouette.
const drawings = {
  front:    { col: 0, row: 0, w: 39.12, x: 21.35, y: 22.58, forward: 0,    drop: 1.0, tuck: .48, roll: 0 },
  turn:     { col: 1, row: 0, w: 41.52, x: 21.02, y: 23.27, forward: 1.05, drop: 1.6, tuck: .95, roll: -.06 },
  drive:    { col: 2, row: 0, w: 42.72, x: 27.23, y: 24.21, forward: 1.55, drop: 1.6, tuck: 1.8, roll: -.20 },
  profile:  { col: 3, row: 0, w: 40,    x: 21.88, y: 22.68, forward: .45,  drop: 2.2, tuck: .88, roll: -.04 },
  follow:   { col: 4, row: 0, w: 41.4,  x: 23.88, y: 23.34, forward: .95,  drop: 1.7, tuck: .75, roll: -.20 },
  backTurn: { col: 0, row: 2, w: 40.56, x: 24.17, y: 23.07, forward: 1.65, drop: .6,  tuck: .48, roll: -.05 },
  nearBack: { col: 2, row: 2, w: 37.8,  x: 22.4,  y: 22.05, forward: 0,    drop: .85, tuck: .48, roll: -.025 },
  back:     { col: 1, row: 2, w: 38.64, x: 19.08, y: 22.38, forward: 0,    drop: .95, tuck: .48, roll: 0 },
};

function movementHead(c: Ctx, a: DaniPose, under: boolean, art: Sheets) {
  const turn = facing(a);
  const index = Math.abs(turn);
  const angle = index === 2.5 ? 'profile' : index === 2.75 ? 'follow' :
    index === 3.5 ? 'nearBack' : angles[index];
  const frame = drawings[angle];
  const blink = a.mood === 'blink';
  const effort = a.mood === 'roar' || a.action === 'dunk' || a.action === 'block';
  const expression = !under && index <= 2 && (blink || effort) && art.acting;
  const source = expression || (index > 2 && index < 3 && art.acting) || art.movement;
  const col = expression ? index : frame.col;
  const row = expression ? (blink ? 0 : 1) : frame.row + Number(under);
  const flip = (turn < 0 ? -1 : 1) * a.dir;
  const load = Math.min(1, Math.max(0, a.lean * flip * 2.15));

  // Keep the neck attached while cancelling the landing squash on the face.
  if (a.squish) c.scale(1 / (1 + a.squish * .6), 1 / (1 - a.squish));
  c.rotate(a.lean * .35 + a.tilt);
  c.scale(flip, 1);
  // One cap and skull size around the nape in every view. As the player
  // drops into a drive, the chin and trailing curls tuck behind the shoulder.
  const tuck = Math.max(0, 2 * load - 1);
  c.translate(0, -1.45 + 2.1 * tuck);
  c.scale(.75, .75);
  // The ball leaves the ribs over several 60 Hz samples within one pose
  // tick. Lead the turn with the bill, then settle on the rear drawing.
  const leaving = angle === 'backTurn' && a.sprite && previous.get(a.sprite)?.sight != null;
  const reach = Math.abs(a.ballX ?? 0);
  const lift = angle === 'follow' ? Math.min(1, Math.max(0, (reach - 20) / 3.5)) :
    leaving && reach ? -Math.min(1, Math.max(0, (26 - reach) / 2)) : 0;
  c.translate(frame.forward + lift * 1.05, frame.drop + load * frame.tuck - 1.42 * lift);
  // Dip with the spine into the receiving step. The visor leads the
  // shoulder back up as the passing arm extends away from the body.
  const settle = Math.max(0, Math.min(1, (load - .2) * 3));
  const nod = angle === 'profile' ? .16 * settle - .085 :
    angle === 'follow' ? Math.min(.09, .58 * settle - .13) : 0;
  c.rotate(frame.roll * (.6 + .4 * load) + nod - .16 * lift);
  if (under && a.whip) {
    // Only the painted puff layer follows the rig's damped hair spring.
    c.translate(0, -10);
    c.rotate(Math.max(-.033, Math.min(.033, .056 * a.whip * flip)));
    c.translate(0, 10);
  }
  c.drawImage(source, col * width, row * height, width, height,
    -frame.x, -frame.y, frame.w, frame.w * height / width);
}

export function drawDaniCurls(c: Ctx, a: DaniPose) {
  if (sheets && a.action) movementHead(c, a, true, sheets);
}

export function drawDaniHead(c: Ctx, a: DaniPose, front: Tile, back: Tile, side?: Tile) {
  if (sheets && a.action) return movementHead(c, a, false, sheets);

  // Hero and jersey previews always use the original head from the base kit.
  c.rotate(a.lean * .35 + a.tilt);
  c.translate(0, -.8);
  const turn = a.action ? facing(a) : 0;
  const angle = angles[Math.abs(turn)];
  const grin = a.mood === 'grin' || a.action === 'idle';
  const expression = a.mood === 'blink' ? (grin ? 'grin_blink' : 'blink')
    : a.action === 'dunk' || a.action === 'block' || a.mood === 'roar' ? 'fierce'
    : grin ? 'grin' : 'focus';
  const key = angle === 'back' ? 'back' : angle === 'backTurn' ? 'back_turn'
    : (angle === 'drive' ? 'right_' : angle + '_') + expression;
  const tile = a.action && legacy.get(key);
  const rear = angle === 'back' || angle === 'backTurn';
  const base = rear ? back : angle === 'drive' && side ? side : front;
  c.scale((turn < 0 ? -1 : 1) * a.dir, 1);
  if (angle === 'front' || (!tile && base === front)) c.rotate(Math.PI / 30);
  if (rear && !tile) {
    c.translate(0, -.85);
    c.scale(.79, .79);
  }
  const w = tile?.rigWidth ?? 26, h = tile?.rigHeight ?? 17.2;
  c.drawImage(tile?.image ?? base.image, -(tile?.pivotX ?? base.x) * w, -(tile?.pivotY ?? base.y) * h, w, h);
}
