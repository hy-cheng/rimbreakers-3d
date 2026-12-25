import { shotCoverageLabels, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { clamp, feedbackAlpha, feedbackLifetime, feedbackText, gold, ink, lime, paper, red, shape, star, type Ctx } from './ink';

const coverageColors = [lime, lime, red, red];
const travel = 104;

function drawRail(c: Ctx, p: PlayerState, side: number, timeS: number) {
  const marker = -travel * clamp(p.shotProgress);
  const half = p.shotWindow / 2;
  const top = -travel * clamp(p.shotSweetSpot + half);
  const bottom = -travel * clamp(p.shotSweetSpot - half);
  const delta = p.shotProgress - p.shotSweetSpot;
  const perfect = Math.abs(delta) <= half;
  const late = delta > half;
  const flash = perfect && Math.sin(timeS * 36) > 0;

  c.save();
  c.transform(side, 0, -0.14 * side, 1, 0, 0);
  shape(c, 'M-10 -102L-3 -109H10V2L3 8H-10Z', ink);
  c.fillStyle = '#35425F';
  c.fillRect(-6, -travel, 12, travel);
  c.fillStyle = late ? red : flash ? '#FFFFFF' : gold;
  c.fillRect(-6, marker, 12, -marker);
  shape(c, 'M-6 -104H6L-6 -92Z', '#FFFFFF55');

  // Keep the solid band at the exact simulation width, even for a tight contest.
  c.fillStyle = lime;
  c.shadowColor = lime;
  c.shadowBlur = perfect ? 10 : 5;
  c.fillRect(-10, top, 20, bottom - top);
  c.shadowBlur = 0;
  c.translate(0, marker);
  if (perfect) shape(c, 'M18 -4L26 -11L23 -3ZM19 0L32 -2L29 2ZM18 4L23 3L26 11Z', lime, 1.5);
  shape(c, 'M-14 -2H9L16 -6V6L9 2H-14Z', late ? red : flash ? gold : '#FFFFFF', 2);
  c.restore();
}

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
const railSides = new Map<number, number>();
let lastLive = -Infinity;
let skipThrough = -Infinity;

export function resetShotFeedback(live = -Infinity) {
  releases.clear();
  railSides.clear();
  lastLive = skipThrough = live;
}

function drawFeedback(c: Ctx, p: Feedback, compact: boolean, age: number) {
  const tag = p.shotGradeTag;
  const perfect = tag === 'PERFECT!';
  const good = tag === 'GOOD';
  let label: string = tag;
  if (compact && perfect) label = 'GREEN!';
  if (!compact && good) label = p.shotProgress < p.shotSweetSpot ? 'SLIGHTLY EARLY' : 'SLIGHTLY LATE';
  const color = perfect || good ? lime : tag === 'EARLY' || tag === 'LATE' ? red : coverageColors[p.shotCoverage];
  const pop = 1 + 0.15 * Math.sin(Math.PI * clamp(age / 0.18));
  c.globalAlpha *= feedbackAlpha(age);
  c.translate(0, -30 * age);
  c.rotate(-0.09);
  c.scale(pop, pop);
  if (perfect) {
    shape(c, 'M-61 9L-48 2L-66 -9L-43 -7L-51 -22L-14 -10L35 -16L57 -26L49 -8L66 -12L52 4L61 15L25 10L-43 17L-39 9Z', gold, 3);
    star(c, 51, -16, 10, 0.23, paper);
  }
  feedbackText(c, label, color);
}

/** Call in screen space with the projected actor origin and positive pose scale. */
export function drawShotMeterAndQuality(
  ctx: Ctx, x: number, y: number, scale: number, p: PlayerState, state: MatchState, timeS: number,
  cam?: CourtCamera,
) {
  const active = p.shotCue !== 0 && p.index === state.owner && p.shotWindow > 0;
  if (state.live < lastLive) resetShotFeedback();
  lastLive = state.live;
  if (!active) railSides.delete(p.index);
  // The native snapshot clears at 1.1 s. Preserve timing for GOOD's early/late label.
  if (active) {
    releases.delete(p.index);
  } else if (p.shotGradeTag && p.shotGradeAge >= 0 && state.live - p.shotGradeAge > skipThrough + .001) {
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
    const baseY = Math.max(117 * rail, y - 26 * scale);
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
    const top = Math.max(68 * k, labelY);
    ctx.translate(labelX, top);
    ctx.scale(k, k);
    drawFeedback(ctx, feedback, width < 600, age);
    ctx.restore();
    // Let player callouts clear the moving timing badge, including its burst.
    return { x: labelX, y: top - 30 * age * k, half: 78 * k, height: 30 * k };
  }
  ctx.restore();
}
