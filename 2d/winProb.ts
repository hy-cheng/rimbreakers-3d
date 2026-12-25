import { oddsBottomInset, showsOdds } from '../oddsLayout';
import { homeWinProbability } from '../../../scripts/liveOdds.mjs';
export { homeWinProbability };
import { type MatchState, PlayPhase } from '../../sim/types';
import { type Ctx, clamp, ink, paper, lime, teamColor } from './ink';

const history: { t: number; p: number }[] = [];
let totalS = 180;
let margin = 0;
export function setRecordMargin(value:number) { margin=value; }
let lastLive = -1;
let home = -1, away = -1;

export function resetWinProb(duration = 180) {
  totalS = duration;
  history.length = 0;
  lastLive = home = away = -1;
}

export function sampleWinProbability(s: MatchState) {
  if (s.live < lastLive || (s.live < .1 && !s.score[0] && !s.score[1])) {
    resetWinProb(totalS);
  }
  const p = homeWinProbability(s, totalS, margin);
  const last = history[history.length - 1];
  if (!last || s.live - last.t >= .5 || home !== s.score[0] || away !== s.score[1] ||
      Math.abs(p - last.p) > .02 || (s.phase === PlayPhase.Final && last.p !== p)) {
    // Keep tip-off through regulation, including extra samples on score changes.
    if (s.live > totalS && history.length >= Math.max(400, totalS * 3)) history.shift();
    history.push({ t: s.live, p });
  }
  lastLive = s.live;
  [home, away] = s.score;
  return p;
}

export type LivePick = { side: number; reward?: number };

export function drawWinProbChart(c: Ctx, w: number, h: number, s: MatchState, clubs?: readonly string[], livePick?: LivePick) {
  const p = sampleWinProbability(s);
  // Keep recording while compact landscape views need the court space.
  if (!showsOdds(w,h)) return;
  const width = clamp(Math.round(w * .32), 260, 312);
  const right = width - 12;
  const mid = 41;
  const y = mid + (.5 - p) * 32;
  const percent = s.phase === PlayPhase.Final ? Math.round(p * 100) : clamp(Math.round(p * 100), 1, 99);
  c.save();
  // Keep a 12px gutter before the Live scoreboard, which sits 6% in from the right.
  const scoreboardLeft = w * .94 - Math.min(360,w * .44 - 14);
  const left = clubs ? Math.min((w-width)/2, scoreboardLeft-width-12) : (w-width)/2;
  c.translate(Math.round(left), h - oddsBottomInset);
  if (clubs && (livePick?.side === 0 || livePick?.side === 1)) {
    c.save();
    c.font = '900 25px "Big Shoulders", sans-serif';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = ink;
    c.lineWidth = 5;
    const parts = [['Your pick:', paper], [clubs[livePick.side], teamColor(livePick.side)]];
    if (livePick.reward !== undefined) {
      parts.push(['·', paper], ['+' + livePick.reward + ' PTS', lime]);
    }
    const gap = 7;
    const length = parts.reduce((n, [text]) => n + c.measureText(text).width + gap, -gap);
    const scaleX = Math.min(1, (width - 10) / length);
    c.textAlign = 'left';
    c.translate((width - length * scaleX) / 2, -18);
    c.scale(scaleX, 1);
    for (const [text, color] of parts) {
      c.strokeText(text, 0, 0);
      c.fillStyle = color;
      c.fillText(text, 0, 0);
      c.translate(c.measureText(text).width + gap, 0);
    }
    c.restore();
  }
  c.beginPath();
  c.moveTo(8, 0);
  c.lineTo(width, 0);
  c.lineTo(width - 6, 64);
  c.lineTo(0, 64);
  c.closePath();
  c.fillStyle = ink+'EB';
  c.fill();
  c.strokeStyle = '#FFFFFF36';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = teamColor(0);
  c.fillRect(9, 0, 43, 2);
  c.fillStyle = teamColor(1);
  c.fillRect(width - 47, 0, 43, 2);
  c.textBaseline = 'middle';
  c.font = clubs ? '900 14px "Big Shoulders", sans-serif' : '700 14px Tomorrow, sans-serif';
  c.textAlign = 'right';
  c.fillText(100 - percent + '% ' + (clubs?.[1] ?? 'AWAY'), right, 13, width / 2 - 50);
  c.textAlign = 'left';
  c.fillStyle = teamColor(0);
  c.fillText((clubs?.[0] ?? 'HOME') + ' ' + percent + '%', 14, 13, width / 2 - 50);
  c.textAlign = 'center';
  c.fillStyle = '#C2CBDD';
  c.font = clubs ? '900 11px "Big Shoulders", sans-serif' : '700 11px Tomorrow, sans-serif';
  c.fillText('WIN PROB', width / 2, 13);
  c.setLineDash([3, 4]);
  c.strokeStyle = '#FFFFFF66';
  c.beginPath();
  c.moveTo(12, mid);
  c.lineTo(right, mid);
  c.stroke();
  c.setLineDash([]);

  const scale = (right - 12) / Math.max(5, s.live - history[0].t);
  const start = right - (s.live - history[0].t) * scale;
  c.beginPath();
  for (const point of history) {
    c.lineTo(right - (s.live - point.t) * scale, mid + (.5 - point.p) * 32);
  }
  c.lineTo(right, y);
  c.strokeStyle = paper;
  c.lineWidth = 1.6;
  c.stroke();
  c.lineTo(right, mid);
  c.lineTo(start, mid);
  c.save();
  c.clip();
  c.globalAlpha = .48;
  c.fillStyle = teamColor(0);
  c.fillRect(12, mid - 16, right - 12, 16);
  c.fillStyle = teamColor(1);
  c.fillRect(12, mid, right - 12, 16);
  c.restore();
  c.beginPath();
  c.arc(right, y, 3, 0, 2 * Math.PI);
  c.shadowColor = c.fillStyle = p === .5 ? paper : teamColor(p > .5 ? 0 : 1);
  c.shadowBlur = 6;
  c.fill();
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}
