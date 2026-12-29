import { drawShotRail as drawRail } from '../../shotRail';
import { shotCoverageLabels, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { clamp, feedbackAlpha, feedbackLifetime, feedbackText, gold, ink, lime, paper, red, shape, star, type Ctx } from './ink';

const coverageColors = [lime, lime, red, red];

function drawQuality(c: Ctx, p: PlayerState) {
  const color = coverageColors[p.shotCoverage];
  shape(c, 'M-51 -12H51A12 12 0 0 1 51 12H-51A12 12 0 0 1 -51 -12Z', ink);
  shape(c, 'M-51 -9H20L15 9H-51A9 9 0 0 1 -51 -9Z', color);
  c.font = 'italic 700 13px "Tomorrow", sans-serif';
  c.fillStyle = ink;
  c.fillText(shotCoverageLabels[p.shotCoverage], -20, 0, 67);
  c.font = '700 15px Tomorrow, sans-serif';
  c.fillStyle = paper;
  c.fillText(Math.round(p.shotChancePct) + '%', 39, 0, 34);
}

type Feedback = Pick<PlayerState, 'shotGradeTag' | 'shotChancePct' | 'shotCoverage' | 'shotProgress' | 'shotSweetSpot'>;
const releases = new Map<number, Feedback & { releasedAt: number }>();
// A grade stays in snapshots for 1.1 seconds, including dead-ball frames.
// Consume its leading edge once per shooter, even after the graphic expires.
const gradeAges = new Map<number, number>();
const railSides = new Map<number, number>();
let lastLive = -Infinity;
let skipThrough = -Infinity;

export function resetShotFeedback(live = -Infinity) {
  releases.clear();
  gradeAges.clear();
  railSides.clear();
  lastLive = skipThrough = live;
}

function drawFeedback(c: Ctx, p: Feedback, compact: boolean, age: number, comicPerfect: boolean) {
  const tag = p.shotGradeTag;
  const perfect = tag === 'PERFECT!';
  const good = tag === 'GOOD';
  let label: string = tag;
  if (compact && perfect) label = 'GREEN!';
  if (!compact && good) label = p.shotProgress < p.shotSweetSpot ? 'SLIGHTLY EARLY' : 'SLIGHTLY LATE';
  const color = perfect || good ? lime : tag === 'EARLY' || tag === 'LATE' ? red : coverageColors[p.shotCoverage];
  c.globalAlpha *= feedbackAlpha(age);
  c.translate(0, -30 * age);
  if (perfect && comicPerfect) {
    const pop = 1 + .15 * Math.sin(Math.PI * clamp(age / .18));
    c.scale(pop, pop);
    shape(c, 'M-61 9L-48 2L-66 -9L-43 -7L-51 -22L-14 -10L35 -16L57 -26L49 -8L66 -12L52 4L61 15L25 10L-43 17L-39 9Z', gold, 3);
    star(c, 51, -16, 10, .23, paper);
    feedbackText(c, tag, lime);
    return;
  }
  c.font = '800 15px Tomorrow, sans-serif';
  const half = Math.min(75, Math.ceil(c.measureText(label).width / 2) + 10);
  c.fillStyle = ink;
  c.fillRect(-half, -13, half * 2, 26);
  c.fillStyle = color;
  c.fillRect(-half, 11, half * 2, 2);
  c.fillText(label, 0, 0, half * 2 - 12);
}

/** Call in screen space with the projected actor origin and positive pose scale. */
export function drawShotMeterAndQuality(
  ctx: Ctx, x: number, y: number, scale: number, p: PlayerState, state: MatchState, timeS: number,
  cam?: CourtCamera, comicPerfect = false, railTop = 0,
) {
  const active = p.shotCue !== 0 && p.index === state.owner && p.shotWindow > 0;
  if (state.live < lastLive) resetShotFeedback();
  lastLive = state.live;
  if (!active) railSides.delete(p.index);
  // The native snapshot clears at 1.1 s. Preserve timing for GOOD's early/late label.
  const previousAge = gradeAges.get(p.index);
  const graded = !active && p.shotGradeTag && p.shotGradeAge >= 0;
  if (graded) gradeAges.set(p.index, p.shotGradeAge);
  else gradeAges.delete(p.index);
  if (active) {
    releases.delete(p.index);
  } else if (graded && (previousAge === undefined || p.shotGradeAge < previousAge) &&
      state.live - p.shotGradeAge > skipThrough + .001) {
    const { shotGradeTag, shotChancePct, shotCoverage, shotProgress, shotSweetSpot } = p;
    releases.set(p.index, {
      shotGradeTag, shotChancePct, shotCoverage, shotProgress, shotSweetSpot,
      releasedAt: state.live - p.shotGradeAge,
    });
  }
  const feedback = releases.get(p.index);
  const age = feedback ? state.live - feedback.releasedAt : 0;
  if (!active && (!feedback || age >= feedbackLifetime)) {
    releases.delete(p.index);
    return;
  }

  const k = clamp(scale, 0.88, 1.2);
  const width = ctx.canvas.width / ctx.getTransform().a;
  const offset = Math.max(43 * scale, 40 * k);
  let side = x + offset + 115 * k <= width ? 1 : -1;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (active) {
    const rail = width < 600 ? clamp(scale, .58, k) : k;
    const baseY = Math.max(railTop + 117 * rail, y - 26 * scale);
    // Leave room for the shooting hand and keep the rail stable through release.
    const gap = Math.max(offset, Math.min(66 * scale, Math.max(x, width - x) - 115 * k));
    const fits = (dir: number) => (dir > 0 ? width - x : x) >= gap + 115 * k;
    if (cam && fits(1) && fits(-1)) {
      const locked = railSides.get(p.index);
      if (locked) side = locked;
      else {
        let crowd = 0;
        for (const other of state.players) {
          if (other.index === p.index) continue;
          const body = cam.project(other.x, other.y, other.z);
          if (body.y < baseY - 117 * rail || body.y - 130 * body.scale > baseY + 34 * k) continue;
          const dx = body.x - x;
          crowd += Math.sign(dx) * Math.max(0, gap + 115 * k + 46 * body.scale - Math.abs(dx));
        }
        if (crowd) side = crowd > 0 ? -1 : 1;
      }
    } else if (!fits(side)) side = -side;
    railSides.set(p.index, side);
    ctx.translate(x + side * gap, baseY);
    ctx.save();
    ctx.scale(rail, rail);
    drawRail(ctx, p, side, timeS);
    ctx.restore();
    ctx.scale(k, k);
    ctx.translate(46 * side, 21);
    drawQuality(ctx, p);
  } else if (feedback) {
    const labelX = clamp(x + side * 72 * k, 80 * k, width - 80 * k);
    let labelY = Math.max(68 * k, y - 120 * scale);
    if (cam) {
      // Clear the entire group under the label, including airborne defenders.
      for (const player of state.players) {
        const body = cam.project(player.x, player.y, player.z);
        if (Math.abs(body.x - labelX) < 76 * k + 42 * body.scale) {
          labelY = Math.min(labelY, body.y - 125 * body.scale - 30 * k);
        }
      }
    }
    const top = Math.max(68 * k, labelY, railTop + (16 + 30 * age) * k);
    ctx.translate(labelX, top);
    ctx.scale(k, k);
    drawFeedback(ctx, feedback, width < 600, age, comicPerfect);
    ctx.restore();
    // Let player callouts clear the moving timing badge.
    return { x: labelX, y: top - 30 * age * k, half: 78 * k, height: 30 * k };
  }
  ctx.restore();
}
