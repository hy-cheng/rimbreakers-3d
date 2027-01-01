import { EWebAction as Action, MatchState, PlayPhase, WebActionFlags } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import { momentFor } from '../play/moment';
import { actorScale } from './ball';
import { clamp, Ctx, feedbackAlpha, feedbackLifetime as lifetime, feedbackText, gold, lime, paper, red, ink as navy, teamColor } from './ink';
import type { Charge } from '../ultimateBurn';

// Ascending priority. Only a stronger call can interrupt the current hold.
const titles = ['BUCKET  +2', 'SLAM  +2', 'SPLASH!', 'REJECTED!', 'ALLEY-OOP!',
  'ANKLE BREAKER!', 'POSTERIZED!', 'BUZZER BEATER!'] as const;
const slams = ['BOOM!', 'THROWDOWN!', 'HAMMER TIME!', 'KA-POW!', 'SLAM DUNK!',
  'RIM ROCKER!', 'SLAM!', 'JAM!', 'KABOOM!', 'SKY HIGH!'] as const;
const sweatDuration = .6;
const speechDuration = (label: string) => label === 'SCREEN!' ? 2.85 : .85;
// Simulation notices also feed audio and replays. Only authored cues get a player label.
function playerCue(label: string, player: number) {
  switch (label) {
    case 'POKE': case 'PASS TIP': case 'THIRD RAIL!':
      return { player, label, age: 0, color: lime };
    case 'REACH MISSED': case 'FUMBLE':
      return { player, label, age: 0, color: red };
    case 'TIPOFF': case 'OVERTIME': case 'POKED LOOSE':
    case 'BETWEEN THE LEGS': case 'BEHIND THE BACK': case 'IN AND OUT': case 'PUSH CROSS':
    case 'EARLY': case 'GOOD': case 'PERFECT': case 'LATE':
      return { player, label, age: 0, color: paper };
  }
}

export function laidOutByScreen(p: MatchState['players'][number], s: MatchState) {
  // ScreenContact uses the defender's ScreenSpan for the paired impact.
  // CaughtMaxS = .7, FlatMinS = 1.2. The screener has a separate clip clock.
  return p.team !== s.team && p.actionId === Action.ScreenHit && p.actionSpan >= 1.199;
}

export function knockdown(p: MatchState['players'][number], s: MatchState) {
  if (!p) return false;
  return laidOutByScreen(p, s) ||
    (p.team !== s.team && p.actionId === Action.Down && p.actionPartner >= 0 && !(p.actionFlags & WebActionFlags.Poster));
}

function dunkOop(s: MatchState) {
  return s.phase === PlayPhase.Dunk && (s.oop || s.players[s.owner]?.actionId === Action.Dunk_AlleyOop);
}

// Held pumps draw a jump. Catch pumps instead put the marked defender
// into a grounded lunge, sometimes on the last frame of the triple threat.
function soldPump(s: MatchState, prev: MatchState) {
  const h = s.players[s.owner];
  if (!h || s.phase !== PlayPhase.Carry) return;
  const last = prev.players[s.owner];
  const held = h.actionId === Action.PumpFake || (h.pose === 'PumpFake' && h.lock > 0);
  const pump = h.actionId === Action.TT_Pump ? h :
    prev.owner === s.owner && last?.actionId === Action.TT_Pump ? last : undefined;
  if (!held && !pump) return;
  return s.players.find(d => {
    if (d.team === h.team) return false;
    const before = prev.players[d.index];
    if (held && d.air > 0 && (!before?.air || last?.actionSerial !== h.actionSerial ||
      last?.actionId !== h.actionId)) return true;
    return pump?.actionPartner === d.index && d.actionId === Action.DefenderBite &&
      d.actionPartner === s.owner && before?.actionId !== Action.DefenderBite;
  });
}

export class ActionAlerts {
  speech?: { player: number; label: 'SCREEN!' | 'SWITCH!'; age: number; side?: number };
  private screened = false;
  private called = false;
  private approachAt = 0;
  private screenAt = -Infinity;

  private updateSpeech(s: MatchState, prev: MatchState, dt: number) {
    if (s.possessionId === undefined) return;
    if (s.possessionId !== prev.possessionId || s.team !== prev.team) {
      this.screened = this.called = false;
      this.speech = undefined;
    }
    const call = this.speech;
    if (call && ((call.age += dt) >= speechDuration(call.label) || s.phase === PlayPhase.Inbound ||
        s.phase === PlayPhase.Final || (call.label === 'SCREEN!' &&
        (s.owner !== call.player || s.phase !== PlayPhase.Carry)))) this.speech = undefined;
    const defender = s.interiorSwitch ?? -1;
    if (this.speech?.label !== 'SCREEN!' && defender >= 0 && defender !== prev.interiorSwitch && s.players[defender]?.team === 1 - s.team &&
        (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Pass))
      this.speech = { player: defender, label: 'SWITCH!', age: 0 };

    // The same action signals an open teammate off ball. Only the handler
    // calling for their own pick gets immediate confirmation.
    const handler = s.players[s.owner];
    if (s.phase === PlayPhase.Carry && s.human === s.team && s.selected === s.owner &&
        handler?.actionId === Action.CallForBall &&
        prev.players[s.owner]?.actionId !== Action.CallForBall) {
      this.speech = { player: s.owner, label: 'SCREEN!', age: 0 };
      return;
    }

    // A planted screen qualifies a later approach. Aborted approaches don't count.
    if (s.players.some(p => p.team === s.team && (p.pose === 'Screen_Set' || p.actionId === Action.ScreenSet))) {
      this.screened = true;
      this.approachAt = s.live;
      return;
    }
    if (s.screenTrip !== prev.screenTrip || s.owner !== prev.owner) this.approachAt = s.live;
    if (this.screened && !this.called && !this.speech && s.screenTrip === s.possessionId &&
        s.live - this.approachAt >= .2 && s.live - this.screenAt >= 35) {
      this.speech = { player: s.owner, label: 'SCREEN!', age: 0 };
      this.called = true;
      this.screenAt = s.live;
    }
  }
  steal?: { defender: number; age: number };
  readonly winded = new Map<number, number>();
  private previous?: MatchState;
  private smotheredShooter = -1;
  smothered?: { defender: number; age: number; lane?: { offset: number; top: number } };
  toughShot?: { shooter: number; age: number };
  zip?: { passer: number; age: number };
  private measuredPass = false;
  reaction?: { defender: number; age: number; label: 'PUMP FAKE!' | 'LAID OUT!' };
  private posterCalled = false;
  private lastSlam = -1;
  active?: { title: typeof titles[number]; label: string; team: number; age: number; player?: number;
    rimSide?: number; rimLift?: number };
  bounds?: { x: number; y: number; team: number; age: number };
  cue?: ReturnType<typeof playerCue>;
  shotClockAt?: number;
  ruling?: { label:string; team:number; at:number };

  update(s: MatchState, dt: number) {
    const prev = this.previous;
    this.previous = s;
    if (!prev || s.live < prev.live || s.live - prev.live >= lifetime ||
        s.players.length !== prev.players.length || s.players.some(p => prev.players[p.index]?.id !== p.id)) {
      this.steal = undefined;
      this.speech = undefined;
      this.screened = this.called = false;
      this.screenAt = -Infinity;
      this.approachAt = s.live;
      this.winded.clear();
      this.bounds = undefined;
      this.shotClockAt = undefined;
      this.ruling = undefined;
      this.cue = s.message === 'TIPOFF' && s.notice > 0 ? playerCue('TIPOFF', s.actor) : undefined;
      this.active = undefined;
      this.smotheredShooter = -1;
      this.smothered = undefined;
      this.toughShot = undefined;
      this.reaction = undefined;
      this.zip = undefined;
      // An in-flight pass on join already started before this sample.
      this.measuredPass = s.phase === PlayPhase.Pass;
      this.posterCalled = false;
      this.lastSlam = -1;
      return;
    }
    this.updateSpeech(s, prev, dt);
    // Only a single new credit identifies a live steal. A catch-up snapshot
    // may contain several historical steals, and an outlet can change owner.
    if (this.steal && (this.steal.age += dt) >= lifetime) this.steal = undefined;
    let credited = -1;
    let ambiguous = false;
    for (const p of s.players) {
      const before = prev.players[p.index];
      if (p.steals !== before.steals) {
        if (credited >= 0 || p.steals !== before.steals + 1) ambiguous = true;
        credited = p.index;
      }
      const start = this.winded.get(p.index);
      if (!p.exhausted || s.phase === PlayPhase.Inbound || s.phase === PlayPhase.Final)
        this.winded.delete(p.index);
      else if (!prev.players[p.index]?.exhausted) this.winded.set(p.index, s.live);
      else if (start !== undefined && s.live - start >= sweatDuration) this.winded.delete(p.index);
    }
    if (ambiguous || s.phase === PlayPhase.Final) this.steal = undefined;
    else if (credited >= 0) this.steal = { defender: credited, age: 0 };
    if (this.active && (this.active.age += dt) >= lifetime) this.active = undefined;
    if (this.toughShot && (this.toughShot.age += dt) >= lifetime) this.toughShot = undefined;
    if (this.smothered && (this.smothered.age += dt) >= lifetime) this.smothered = undefined;
    // Latch coverage at release. The grade can expire in flight and the
    // inbounder can already own the ball when points are posted.
    if (this.smotheredShooter >= 0) {
      const i = this.smotheredShooter;
      if (s.players[i]?.points > prev.players[i]?.points) {
        this.toughShot = { shooter: i, age: 0 };
        this.smotheredShooter = -1;
      } else if (s.phase !== PlayPhase.Shot || s.owner !== i) this.smotheredShooter = -1;
    }
    if (s.phase === PlayPhase.Shot && (prev.phase !== PlayPhase.Shot || s.owner !== prev.owner)) {
      const p = s.players[s.owner];
      this.smotheredShooter = p?.shotCoverage === 3 && p.shotGradeAge >= 0 &&
        p.shotGradeAge <= (s.playElapsed ?? 0) + .04 ? p.index : -1;
      const defender = s.releaseDefender ?? -1;
      if (this.smotheredShooter >= 0 && s.players[defender] && s.players[defender].team !== p.team)
        this.smothered = { defender, age: 0 };
    }
    if (this.zip && (this.zip.age += dt) >= lifetime) this.zip = undefined;
    // Chest passes travel linearly. Measure once between two in-flight samples
    // using simulation time so slow motion and duplicate frames don't affect the call.
    if (s.phase !== PlayPhase.Pass || prev.phase !== PlayPhase.Pass || s.owner !== prev.owner) {
      this.measuredPass = false;
    } else if (s.human < 0 && !this.measuredPass && s.playElapsed !== undefined && prev.playElapsed !== undefined &&
        s.playElapsed > prev.playElapsed) {
      this.measuredPass = true;
      const speed = Math.hypot(s.ballX - prev.ballX, s.ballY - prev.ballY) / (s.playElapsed - prev.playElapsed);
      if (!s.oop && prev.players[s.owner]?.actionId === Action.PassChest &&
          speed >= 15 && speed * (s.playDuration ?? 0) >= 4) {
        this.zip = { passer: s.owner, age: 0 };
      }
    }
    if (this.reaction && (this.reaction.age += dt) >= lifetime) this.reaction = undefined;
    const fallen = s.players.find(p => knockdown(p, s) && !knockdown(prev.players[p.index], prev));
    const target = fallen ?? soldPump(s, prev);
    if (target) this.reaction = { defender: target.index, age: 0, label: fallen ? 'LAID OUT!' : 'PUMP FAKE!' };
    const incoming = s.phase === PlayPhase.Inbound && prev.phase !== PlayPhase.Inbound;
    if (s.phase !== PlayPhase.Inbound) this.shotClockAt = undefined;
    else if (incoming && s.message === 'SHOT CLOCK') {
      this.shotClockAt = s.live;
      this.active = this.reaction = this.toughShot = undefined;
    }
    const freshNotice = s.message !== prev.message || s.notice > prev.notice || s.actor !== prev.actor;
    const whistle = s.message === 'OUT OF BOUNDS' || s.message === 'LAST TOUCH';
    if (this.ruling && s.live >= this.ruling.at + 3) this.ruling = undefined;
    if (incoming && (whistle || s.message === 'SHOT CLOCK')) {
      // The incoming team owns the restart, regardless of later steals.
      this.ruling = {label:whistle ? 'OUT OF BOUNDS' : 'SHOT CLOCK', team:s.team,
        at:s.live + (whistle ? 0 : .68)};
    }
    if (this.bounds && (this.bounds.age += dt) >= lifetime) this.bounds = undefined;
    if (whistle && (incoming || (freshNotice && !this.bounds)) && s.phase === PlayPhase.Inbound) {
      // Restart teleports the ball. Retain the closest line from the last live sample.
      const l = s.courtLen / 2, w = s.courtWid / 2;
      let x = clamp(prev.ballX, -l, l), y = clamp(prev.ballY, -w, w);
      if (l - Math.abs(x) < w - Math.abs(y)) x = Math.sign(x) * l;
      else y = Math.sign(y) * w;
      this.bounds = { x, y, team: s.team, age: 0 };
      this.active = undefined;
    }
    const message = freshNotice ? s.message.toUpperCase() : '';
    const banner = s.banner !== prev.banner ? s.banner.toUpperCase() : '';
    const scored = s.score[0] > prev.score[0] ? 0 : s.score[1] > prev.score[1] ? 1 : undefined;
    const points = scored !== undefined ? s.score[scored] - prev.score[scored] : 0;
    const fresh = (id: Action) => s.players.find(p => p.actionId === id && prev.players[p.index]?.actionId !== id);
    const poster = fresh(Action.CelebratePoster);
    const ankles = fresh(Action.AnkleBroken);
    let team = scored ?? s.team;
    let title: typeof titles[number] | undefined;
    if (s.phase === PlayPhase.Carry || (s.phase === PlayPhase.Dunk && prev.phase !== PlayPhase.Dunk))
      this.posterCalled = false;
    if (points && (s.ot > prev.ot || s.time <= 0 || (s.time <= 1 && prev.score[team] <= prev.score[1 - team] &&
        s.score[team] > s.score[1 - team]))) {
      title = 'BUZZER BEATER!';
      this.posterCalled = true;
    } else if (!this.posterCalled && (poster || (s.dunkPoster && !prev.dunkPoster) ||
        /^(POSTER|POSTERIZED!)$/.test(message) || banner === 'POSTERIZED!')) {
      title = 'POSTERIZED!';
      team = poster?.team ?? team;
      this.posterCalled = true;
    } else if (ankles || message === 'ANKLE BREAK' || banner === 'ANKLE BREAKER!') {
      title = 'ANKLE BREAKER!';
      if (ankles) team = 1 - ankles.team;
    } else if (points && !this.posterCalled && (dunkOop(prev) || dunkOop(s) || message === 'ALLEY-OOP' ||
        banner === 'ALLEY-OOP!' || s.players.some(p => p.team === team && p.actionId === Action.Dunk_AlleyOop))) {
      title = 'ALLEY-OOP!';
    } else if (message === 'BLOCK!' || message === 'SWAT!') {
      // Loose(false) also sets blocked after missed catches and failed takeoffs.
      title = 'REJECTED!';
      team = 1 - prev.team;
    } else if (points === 3) title = 'SPLASH!';
    else if (points && !this.posterCalled && (message === 'SLAM  +2' || prev.phase === PlayPhase.Dunk ||
      s.players.some(p => p.dunks > prev.players[p.index]?.dunks))) title = 'SLAM  +2';
    else if (s.human >= 0 && !this.posterCalled && message === 'BUCKET  +2') {
      title = message;
      team = scored ?? prev.team;
    }

    if (this.cue && (this.cue.age += dt) >= lifetime) this.cue = undefined;
    if (title || target) this.cue = undefined;
    else if (freshNotice && message && s.notice > 0)
      this.cue = s.human >= 0 && s.players[s.actor] ? playerCue(message, s.actor) : undefined;
    if (!title || (!points && this.active && titles.indexOf(title) <= titles.indexOf(this.active.title))) return;
    let player: number | undefined;
    if (title === 'REJECTED!') {
      if (s.players[s.actor]?.team !== team) return;
      player = s.actor;
    }
    if (title === 'ANKLE BREAKER!') {
      // The notice names the ball handler. Never put the reaction on them
      // or on another defender who was already stunned by a different play.
      player = ankles?.index ?? s.players.find(p => p.team !== team && p.stun > 0 &&
        p.stun > prev.players[p.index].stun && p.actionPartner === s.actor)?.index;
      if (player === undefined) return;
    }
    let label: string = title;
    if (title === 'SLAM  +2') {
      // Pick once at impact. Keep replay playback stable and skip the previous word.
      const pick = Math.floor(s.live * 60) % (slams.length - 1);
      this.lastSlam = (this.lastSlam + 1 + pick) % slams.length;
      label = slams[this.lastSlam];
    }
    this.active = { title, label, team, age: 0, player };
  }
}

let alerts = new ActionAlerts();
let camera: CourtCamera | undefined;
let ball: ProjectedPoint | undefined;
const heads: ProjectedPoint[] = [];
export const shotFeedbackBounds: { x: number; y: number; half: number; height: number }[] = [];

export function trackAlertHead(index: number, x: number, y: number, scale: number) {
  heads[index] = { x, y, scale };
}

export function resetActionAlerts() {
  alerts = new ActionAlerts();
  heads.length = 0;
  camera = ball = undefined;
}

export function updateActionAlerts(s: MatchState, cam: CourtCamera, dt: number) {
  alerts.update(s, dt);
  camera = cam;
}

export function shotClockAge(s: MatchState) {
  return alerts.shotClockAt === undefined ? Infinity : s.live - alerts.shotClockAt;
}

export function drawRuling(c:Ctx, w:number, top:number, s:MatchState, clubs?:string[], narrow=false) {
  const call = alerts.ruling;
  if (!call || s.phase === PlayPhase.Final) return;
  const age = s.live - call.at;
  if (age < 0 || age >= 3) return;
  const team = clubs?.[call.team] ?? (call.team ? 'AWAY' : 'HOME');
  const color = teamColor(call.team);
  // Voltage shares the call's yellow. Invert the label to keep the split.
  const invert = color.toUpperCase() === gold.toUpperCase();
  const width = narrow ? Math.min(116,w*.31) : Math.min(w-24,328);
  const height = narrow ? 46 : 32;
  c.save();
  c.globalAlpha *= Math.min(1,age/.09,(3-age)/.16);
  c.translate(w/2,top - 6*clamp(1-age/.14));
  c.save();
  c.transform(1,0,-.14,1,height*.07,0);
  c.fillStyle = navy;
  c.fillRect(-width/2-2,-2,width+4,height+4);
  c.fillStyle = invert ? navy : gold;
  c.fillRect(-width/2,0,narrow ? width : width*.46,narrow ? 22 : height);
  c.fillStyle = color;
  if (narrow) c.fillRect(-width/2,24,width,height-24);
  else c.fillRect(-width*.04+2,0,width*.54-2,height);
  c.restore();
  c.font = (narrow ? 16 : 21)+'px Bangers, Impact, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = invert ? gold : navy;
  c.fillText(call.label,narrow ? 1 : -width*.27,narrow ? 12 : 17,width*(narrow ? .9 : .42));
  c.fillStyle = navy;
  c.fillText(team.toUpperCase()+' BALL',narrow ? -1 : width*.23,narrow ? 35 : 17,width*(narrow ? .91 : .49));
  c.restore();
}

// Share the actual release-corrected flight position with the HUD.
export function trackAlertBall(point: ProjectedPoint) {
  ball = point;
}

export function liveCardOpacity(left: number, top: number, width: number, height: number) {
  if (!ball) return 1;
  const gap = Math.max(left - ball.x, ball.x - left - width, top - ball.y, ball.y - top - height);
  const t = Math.max(0, Math.min(1, (gap - 12 * ball.scale) / 32));
  return .08 + .92 * t * t * (3 - 2 * t);
}

function drawExhaustion(c: Ctx, w: number, h: number, s: MatchState, notices: number) {
  for (const [index, start] of alerts.winded) {
    const p = s.players[index];
    if (!p || p.down || p.shotCue) continue;
    const elapsed = s.live - start;
    const a = heads[index];
    if (!a || a.scale <= 0) continue;
    const size = a.scale;
    const k = .66 * clamp(size * .88, .65, 1.18);
    const side = a.x > w - 65 || (a.x > 65 && index % 2) ? -1 : 1;
    const temple = a.y - 3 * size;
    // Stagger three drops in a fan. Each tip trails its outward motion.
    for (let i = 0; i < 3; i++) {
      const t = (elapsed - i * .055) / (sweatDuration - .11);
      if (t <= 0 || t >= 1) continue;
      const x = a.x + side * (13 * size + (4 + t * (15 + i * 2)) * k);
      const y = temple + k * (-12 + i * 11 - (30 - i * 12) * t + 32 * t * t);
      if (y < notices + 10 || y > h || (ball && Math.hypot(ball.x - x, ball.y - y) < 14 * ball.scale + 8)) continue;
      c.save();
      c.translate(x, y);
      c.scale(side, 1);
      c.rotate(-.86 + .48 * i + .72 * t);
      const scale = k * (i === 1 ? 1 : .72);
      c.scale(scale, scale);
      c.globalAlpha *= .68 * clamp(t * 6) * clamp((1 - t) * 3);
      c.beginPath();
      c.moveTo(-10, 0);
      c.bezierCurveTo(-5, -1, 0, -5, 4, -5);
      c.bezierCurveTo(11, -5, 11, 5, 4, 5);
      c.quadraticCurveTo(0, 5, -10, 0);
      c.closePath();
      c.lineWidth = 1.8;
      c.strokeStyle = '#103451';
      c.fillStyle = '#68DFFF';
      c.fill();
      c.stroke();
      c.fillStyle = '#F5FFFF';
      c.beginPath();
      c.ellipse(3, -2, 3.2, 1.25, -.14, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
}

export function drawActionAlert(c: Ctx, w: number, h: number, s: MatchState, notices: number, charges: readonly Charge[] = [], showCallouts: boolean | 'highlights' = true) {
  const cam = camera;
  if (!cam) return;
  const occupied: { x: number; y: number; half: number; height: number }[] = [];
  function text(anchor: ProjectedPoint, label: string, age: number,
                color: string, size = anchor.scale, lift = 0, second = '') {
    if (anchor.scale <= 0 || anchor.x < -30 || anchor.x > w + 30 || age >= lifetime) return;
    const speech = alerts.speech?.label === label ? alerts.speech : undefined;
    const k = clamp(size * .88, .58, .9) * (speech ? .78 : 1);
    const pop = 1 + (speech ? .06 : .15) * Math.sin(Math.PI * clamp(age / .18));
    const half = (speech ? 59 : 68) * k * pop, height = (second ? 47 : 22) * k * pop;
    let x = clamp(anchor.x, half + 4, w - half - 4);
    let y = anchor.y - lift - k * (30 + 14 * Math.min(age, .85)) - (second ? 24 * k : 0);
    if (speech) {
      const side = speech.side ??= anchor.x < w / 2 ? -1 : 1;
      x = clamp(anchor.x + side * 42 * k, half + 4, w - half - 4);
      y = anchor.y - 15 * size - 25 * k * pop;
    }
    if (y < notices - height || y > h + height) return;
    y = clamp(y, notices + 23 * k, h - height - 4);
    // Stack distinct calls, keeping the release and the ball readable.
    const overlaps = () => shotFeedbackBounds.some(q => Math.abs(q.x - x) < half + q.half &&
      Math.abs(q.y - y) < height + q.height) ||
      occupied.some(q => Math.abs(q.x - x) < half + q.half &&
      y - 19 * k < q.y + q.height && y + height > q.y - 19) ||
      (ball && Math.abs(ball.x - x) < half + 12 * ball.scale &&
        ball.y + 12 * ball.scale > y - 20 * k && ball.y - 12 * ball.scale < y + height);
    // The shooter can rise through the defender's label. Once displaced,
    // keep it on one side through the landing instead of swapping sides
    // every time the ball or a head crosses the anchor.
    const stop = label === 'SMOTHERED!' && alerts.smothered;
    if (stop) {
      const obstacles = ball ? [...heads, ball] : heads;
      const covers = (q: ProjectedPoint) => q && Math.abs(q.x - x) < half + 15 * q.scale &&
        Math.abs(q.y - y) < height + 15 * q.scale;
      if (!stop.lane && (overlaps() || obstacles.some(covers))) {
        // Reserve room above the landing for a rebounder and a second call.
        // Follow the defender laterally without dropping back into the crowd.
        const badge = shotFeedbackBounds[0];
        const side = badge && x > 225 * k && x < w - 225 * k
          ? (badge.x > x ? -1 : 1) : (x < w / 2 ? 1 : -1);
        const offset = badge && Math.abs(badge.x - x) < 68 * k ? 165 : 112;
        stop.lane = { offset: side * offset, top: Math.max(notices + 23 * k, y - 45 * k) / h };
      }
      if (stop.lane) {
        x = clamp(x + stop.lane.offset * k, half + 4, w - half - 4);
        y = Math.min(y, stop.lane.top * h);
        for (const q of obstacles) if (covers(q)) y = q.y - height - 15 * q.scale;
      }
    }
    // Prefer the space beside the player before lifting a call over a
    // second player's face. Speech and SMOTHERED have their own placement.
    const personal = !speech && !stop && heads.includes(anchor);
    if (color === gold || personal) {
      const clear = () => !overlaps() && !heads.some(q => q && Math.abs(q.x - x) < half + 13 * q.scale &&
        q.y + 13 * q.scale > y - 20 * k && q.y - 13 * q.scale < y + height);
      const center = x;
      const toward = (center < w / 2 ? 1 : -1) * (personal ? -1 : 1);
      for (const offset of [1, -1, 1.6, -1.6]) {
        if (clear()) break;
        x = clamp(center + toward * offset * half, half + 4, w - half - 4);
      }
      if (!clear()) {
        x = center;
        for (let i = 0; i < 3 && !clear(); i++) y -= 30 * k;
        if (!clear()) return;
      }
    }
    if (speech) for (const q of heads) {
      if (!q || q.y < y - height - 15 * q.scale) continue;
      const clearance = clamp((half + 15 * q.scale + 20 - Math.abs(q.x - x)) / 20);
      y -= clearance * Math.max(0, y - (q.y - height - 15 * q.scale));
    }
    const rimCall = alerts.active?.label === label && alerts.active.player === undefined ? alerts.active : undefined;
    const baseY = y;
    if (rimCall) y -= (rimCall.rimLift ?? 0) * k;
    for (let i = 0; i < 6 && overlaps(); i++) y -= 30 * k;
    if (y < notices + 18 * k || overlaps()) return;
    if (rimCall) rimCall.rimLift = (baseY - y) / k;
    occupied.push({ x, y, half, height });
    c.save();
    c.translate(x, y);
    c.scale(k * pop, k * pop);
    c.globalAlpha *= .75 * feedbackAlpha(age);
    if (speech) {
      const scale = k * pop, dx = anchor.x - x;
      const tail = clamp(dx / scale * .55, -27, 27);
      const tipX = (dx - Math.sign(dx) * Math.min(Math.abs(dx), 9 * size)) / scale;
      // Crowding can lift the bubble. Limit the tail, never blink the call off.
      const tipY = clamp((anchor.y - y - 11 * size) / scale, 19, 85);
      c.beginPath();
      c.moveTo(tail+8, 18);
      c.bezierCurveTo(46, 18, 56, 12, 56, 0);
      c.bezierCurveTo(56, -29, -56, -29, -56, 0);
      c.bezierCurveTo(-56, 12, -46, 18, tail-8, 18);
      c.lineTo(tipX, tipY);
      c.closePath();
      c.fillStyle = 'rgba(9,13,22,.23)';
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = 'rgba(255,255,255,.46)';
      c.stroke();
    } else c.rotate(-.09);
    feedbackText(c, label, color);
    if (second) {
      c.translate(0, 25);
      c.scale(.86, .8);
      feedbackText(c, second, paper);
    }
    c.restore();
  }
  function over(index: number, label: string, age: number, color: string, second = '') {
    const p = s.players[index];
    if (!p || !cam) return;
    const head = heads[index];
    if (head && !knockdown(p, s)) {
      text(head, label, age, color, head.scale, 13 * head.scale, second);
      return;
    }
    const a = cam.project(p.x, p.y, p.z);
    const size = a.scale * actorScale(p);
    const fall = knockdown(p, s) ? clamp((p.actionPhase - .09) / .19) * clamp((.95 - p.actionPhase) / .15) : 0;
    // A missing head sample must not move a speech bubble down to the feet.
    const lift = (104 - 49 * fall) * size;
    if (alerts.speech?.label === label) text({ ...a, y: a.y - lift }, label, age, color, size);
    else text(a, label, age, color, size, lift, second);
  }
  // Mark the crossing point without duplicating the referee banner.
  const b = alerts.bounds;
  if (b) {
    const point = cam.project(b.x,b.y);
    c.save();
    c.globalAlpha *= feedbackAlpha(b.age);
    c.strokeStyle = red;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(point.x,point.y,14,6,0,0,2*Math.PI);
    c.stroke();
    c.restore();
  }
  // Let the physical finish carry the action. Keep official rulings, the
  // boundary and stamina indicators visible on top of it.
  const moment = momentFor(cam);
  if (!showCallouts || moment?.dunk || moment?.strength === 1) {
    if (alerts.winded.size) drawExhaustion(c, w, h, s, notices);
    return;
  }
  const all = showCallouts === true;
  if (all) {
    // Use the same spend as the burning card. A lob receiver or target can
    // share the Ultimate flag without spending a meter.
    const steal = alerts.steal;
    let namedSteal = false;
    for (const player of s.players) {
      const age = s.live - (charges[player.index]?.started ?? -Infinity);
      if (age < 0 || age >= lifetime || !player.ultName || s.phase === PlayPhase.Final) continue;
      if (steal?.defender === player.index) namedSteal = true;
      if (charges[player.index].illustratedAt === charges[player.index].started) continue;
      const name = player.ultName.toUpperCase();
      const split = name.length > 14 ? name.lastIndexOf(' ', Math.ceil(name.length / 2) + 2) : -1;
      if (split > 0) over(player.index, name.slice(0, split), age, gold, name.slice(split + 1));
      else over(player.index, name, age, gold);
    }
    const tough = alerts.toughShot;
    if (tough) over(tough.shooter, 'TOUGH SHOT!', tough.age, lime);
    const stop = alerts.smothered;
    if (stop) over(stop.defender, 'SMOTHERED!', stop.age, red);
    if (steal && !namedSteal) over(steal.defender, 'PICKPOCKET!', steal.age, lime);
  }
  const r = alerts.reaction;
  if (r && (all || r.label === 'LAID OUT!')) over(r.defender, r.label, r.age, red);
  const call = alerts.active;
  // A call lives longer than the finish and can also arrive just before
  // it. Keep the entire label out of the 3D view, including those tails.
  const physical = cam.arenaVisible && (call?.title === 'SLAM  +2' || call?.title === 'POSTERIZED!' ||
    call?.title === 'ALLEY-OOP!' || call?.title === 'REJECTED!');
  if (call && !physical && (all || call.title === 'ANKLE BREAKER!' || call.title === 'SLAM  +2' ||
      call.title === 'ALLEY-OOP!' || call.title === 'POSTERIZED!')) {
    // Ankle breakers go over the beaten defender, blocks over the blocker.
    const color = call.title === 'ANKLE BREAKER!' ? red : lime;
    if (call.player !== undefined) over(call.player, call.label, call.age, color);
    else {
      const side = call.team ? -1 : 1;
      if (cam.isGoalVisible(side)) {
        const rim = cam.project(side * (s.courtLen / 2 - s.rimInset), 0, 3.05);
        // Place the call alongside the board, clear of the shot clock.
        const offset = 70 + 55 * rim.scale;
        // Action Cam tracks the hoop across screen center during a rebound.
        const direction = call.rimSide ??= rim.x > w / 2 ? -1 : 1;
        text({ ...rim, y: rim.y + 28, x: rim.x + direction * offset }, call.label,
          call.age, color, .95);
      }
    }
  }
  const zip = alerts.zip;
  if (all && zip && s.human < 0) over(zip.passer, 'ZIP!', zip.age, lime);
  const bubble = alerts.speech;
  if (bubble && (all || bubble.label === 'SCREEN!') && !s.players[bubble.player]?.down)
    over(bubble.player, bubble.label, bubble.age * lifetime / speechDuration(bubble.label), '#FFFFFF');
  if (alerts.winded.size) drawExhaustion(c, w, h, s, notices);
  if (!all || s.human < 0 || s.paused || s.phase === PlayPhase.Final) return;
  const cue = alerts.cue;
  if (cue && cue.player !== call?.player && cue.player !== r?.defender)
    over(cue.player, cue.label, cue.age, cue.color);
}
