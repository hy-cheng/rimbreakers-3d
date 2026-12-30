import { PerspectiveCamera, Vector4 } from 'three';
import { applyCounterPan, applyUltZoom, wantsUltZoom, type CounterView } from '../ultZoom';
import { oddsBottomInset, showsOdds } from './oddsLayout';
import { EWebAction, PlayPhase, type MatchState } from '../sim/types';
import { gold } from './2d/ink';
import { arenaLoading, renderArena } from './3d/arenaScene';
import { paintRebound } from './3d/floor';
import { glassBurst, type GoalHit } from './3d/goalImpact';
import { momentFor } from './play/moment';
import { mobileBudget } from './mobileBudget';

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
}

export type CameraMode = 'sideline' | '2k';

// Broadcast lens 45 m from the tracking point, pitched down 33 degrees.
const distance = 45;
const pitch = 33 * Math.PI / 180;

const orbitRadius = 16;
const orbitHeight = 10.25;
const turnSeconds = .8;
const dunkLandingSeconds = 1;
const reverseSeconds = .12;
const headroom = .035;

export class CourtCamera {
  readonly goalHits: (GoalHit | undefined)[] = [undefined, undefined];
  width = 1280;
  height = 720;
  floorNameScale = 1;
  courtLen = 24;
  courtWid = 14;
  camX = 0;
  zoom = 1;
  private camY = 0;
  private halfCourt = false;
  private liveBroadcast = false;
  private panX?: number;
  private mode: CameraMode = new URLSearchParams(globalThis.location?.search).get('cam') === '2k'
    ? '2k' : 'sideline';
  private useBroadcastFallback = false;
  private pivotX = 0;
  private dollyGoal = 0;
  private tracking = false;
  private turn = 0;
  private turnDirection = 1;
  private turnRate = 1;
  get turning() { return this.turn > 0 && this.turn < 1; }
  private landingHold = 0;
  private score: [number, number] = [0, 0];
  scoringTeam = 0;
  scorePulse = 0;
  arenaVisible = false;
  venueId?: string;
  playerLight?: string;
  readonly lens = new PerspectiveCamera(30, 16 / 9, 5, 240);
  private readonly clip = new Vector4();
  // Horizontal view offset in fractions of the unzoomed screen width.
  private edge?: number;
  private edgeSpeed = 0;
  private edgePoint = 0;
  private focus?: { state: MatchState; index: number; age: number; from?: CounterView };

  ultimateFocus(state: MatchState, index: number, ageSeconds: number, counterAt?:number) {
    const active = !this.liveBroadcast && wantsUltZoom(index, ageSeconds);
    if (!active && !this.focus) {
      const m=momentFor(this);
      if(m?.dunk&&m.hitAge>=0&&m.hitAge<=24&&!m.reduced)this.frameLens();
      return;
    }
    let from: CounterView | undefined;
    if(active && counterAt!==undefined){
      from=this.focus?.from;
      if(from?.at!==counterAt){
        const view=this.lens.view!;
        const scale=view.width/view.fullWidth;
        // The counter inherits the current crop relative to the same base view.
        from={at:counterAt,scale,x:view.offsetX/view.fullWidth-(this.edge ?? 0)-(1-scale)/2,
          y:view.offsetY/view.fullHeight+headroom-(1-scale)/2};
      }
    }
    this.focus = active ? { state, index, age: ageSeconds, from } : undefined;
    this.frameLens();
  }

  private frameLens() {
    const { width, height, focus } = this;
    const crop = (this.edge ?? 0) * width;
    this.lens.setViewOffset(width, height, crop, -headroom * height, width, height);
    if (focus?.from) applyCounterPan(this,focus.state,focus.index,focus.age,headroom,focus.from);
    else if (focus) applyUltZoom(this, focus.state, focus.index, focus.age, headroom);
    if (crop && focus && focus.state.players[focus.index]) {
      // Ultimate offsets are relative to the composition used to project the player.
      const v = this.lens.view!;
      this.lens.setViewOffset(width, height, crop + v.offsetX, v.offsetY, v.width, v.height);
    }
    // Always compose from the base lens. Repainting an Ultimate or a paused
    // broadcast cannot accumulate shake, and the overlay stays stationary.
    const hit=momentFor(this);
    if(hit&&!hit.reduced&&hit.dunk&&hit.hitAge>=0&&hit.hitAge<24){
      const v=this.lens.view!,t=hit.hitAge;
      const strength=hit.strength*(mobileBudget()?.43:1);
      const kick=strength*(1-t/24)**2*Math.cos(.30*t);
      const rise=(1-t/24)**3*strength;
      const w=v.width*(1-.021*rise),h=v.height*(1-.021*rise);
      const side=hit.direction.x*this.lens.matrixWorld.elements[0]+hit.direction.z*this.lens.matrixWorld.elements[2];
      this.lens.setViewOffset(width,height,v.offsetX+(v.width-w)/2+.005*v.height*side*kick,
        v.offsetY+(v.height-h)/2-.015*v.height*kick,w,h);
    }
  }

  constructor() {
    this.syncLens();
  }

  getCameraMode(): CameraMode { return this.mode; }

  setLiveBroadcast(enabled: boolean) {
    this.liveBroadcast = enabled;
    if (enabled) {
      this.focus = undefined;
      this.zoom = 1;
    }
    this.resetSideline();
    this.syncLens();
  }

  resetSideline() { this.panX = undefined; }

  private get liveSideline() {
    return this.liveBroadcast && this.mode === 'sideline' && !this.halfCourt &&
      this.width >= 961 && this.width >= 1.1 * this.height;
  }

  private openPark = false;
  setOpenPark(enabled: boolean) {
    if (this.openPark === enabled) return;
    this.openPark = enabled;
    this.syncLens();
  }

  setCameraMode(mode: CameraMode) {
    this.mode = mode;
    this.syncLens();
  }

  // The painted stands and floor rely on horizontal sidelines. Retain the
  // user's preferred view across loading screens.
  setBroadcastFallback(enabled: boolean) {
    if (enabled === this.useBroadcastFallback) return;
    this.useBroadcastFallback = enabled;
    this.syncLens();
  }

  resize(w: number, h: number, halfCourt = false) {
    this.halfCourt = halfCourt;
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.syncLens();
  }

  private syncLens(state?: MatchState, dt = 0) {
    const { lens, width, height, camX, camY } = this;
    if (this.mode === '2k' && !this.useBroadcastFallback) {
      // Ease up with the tracked group as it settles in the attacking half.
      const t = this.turn;
      const yaw = Math.PI * t * t * (3 - 2 * t);
      const facing = Math.cos(yaw);
      const limit = this.courtLen / 4;
      const progress = Math.max(0, Math.min(1, (this.pivotX * facing / limit - .4) / .6));
      const front = progress * progress * (3 - 2 * progress);
      const elevation = orbitHeight + front;
      lens.fov = 50;
      // Derive the same frontcourt position as the original high view.
      // The desktop lens changes independently of this longitudinal track.
      const inset = showsOdds(width,height) ? (oddsBottomInset + 12) / height : .12;
      const slope = (.5 - headroom - inset) * 2 * Math.tan(lens.fov * Math.PI / 360);
      const advance = slope * (orbitRadius ** 2 + elevation ** 2) / (elevation + slope * orbitRadius);
      const pivot = this.pivotX + facing * front * (advance - limit);
      const z = t === 0 || t === 1 ? 0 : orbitRadius * Math.sin(yaw);
      const eyeX = pivot - orbitRadius * facing;
      if (width >= height * 1.3) {
        // Keep the established rail and orbit. The low Action view looks
        // just below the floor at the pivot, with the far rim near 1/4 height.
        const eye = 6.35;
        // Leave a strip of sky over the low end seats without cropping the near ball handler.
        const park = this.openPark ? 1 - this.inboundRoom : 0;
        const tilt = (22.4 - 6.6 * park + 9 * this.inboundRoom) * Math.PI / 180;
        lens.position.set(eyeX, eye, z);
        lens.lookAt(pivot, eye - orbitRadius * Math.tan(tilt), 0);
        const narrow = Math.max(0, 1.67 - width / height);
        lens.fov = 43.5 + 6.5 * park + 18 * narrow + (this.liveBroadcast ? 0 :
          Math.max(16 * this.inboundRoom, (17 + 36 * narrow) * this.turnRoom));
        lens.near = 6;
      } else {
        lens.position.set(eyeX, elevation, z);
        lens.lookAt(pivot, 0, 0);
        lens.near = 10.75;
      }
    } else {
      const angle = pitch - this.landscapeTightness * 7 * Math.PI / 180;
      if (this.liveSideline) {
        // A sideline operator near the centre line pans toward the basket.
        // Hold the pitch and lens while the far boundary recedes in perspective.
        const tilt = 17 * Math.PI / 180;
        lens.position.set(camX * .45, Math.sin(tilt) * distance, camY + Math.cos(tilt) * distance);
        lens.rotation.set(-tilt, -camX / 3 * .12, 0, 'YXZ');
      } else {
        lens.position.set(camX, Math.sin(angle) * distance, camY + Math.cos(angle) * distance);
        lens.lookAt(camX, 0, camY);
      }
      lens.near = 5;
      const focalPixels = this.pixelsPerMetre * distance * this.zoom;
      lens.fov = 360 / Math.PI * Math.atan(height / (2 * focalPixels));
    }
    lens.updateMatrixWorld();
    if (this.mode !== '2k' || this.useBroadcastFallback || width >= .75 * height) this.edge = undefined;
    else if (state) this.trackEdge(state, dt);
    this.frameLens();
  }

  private trackEdge(s: MatchState, dt: number) {
    const { width: w, height: h, lens } = this;
    // Track the space for either hand at a fixed height through a dribble.
    // Follow the ball itself in flight or when a defender takes it away.
    const holding = s.phase === PlayPhase.Carry || s.phase === PlayPhase.Tell;
    const p = holding && !s.stop ? s.players[s.owner] : undefined;
    const x = p ? p.x : s.ballX, y = p ? p.y : s.ballY, z = p ? p.z + 1.2 : s.ballZ;

    // Project in the original lens before headroom, the crop or an Ultimate.
    const m = lens.matrixWorldInverse.elements;
    const focal = h / (2 * Math.tan(lens.fov * Math.PI / 360));
    const scale = focal / Math.max(lens.near, -this.getDepth(x, y, z));
    const point = (m[0] * x + m[4] * z + m[8] * y + m[12]) * scale / w;
    const prior = this.edge;
    const speed = prior === undefined || dt === 0 ? 0 : (point - this.edgePoint) / dt;
    this.edgePoint = point;

    // Allow a short lead on the way to a corner. Open the margin gradually
    // as the orbit carries the play across the screen on a possession change.
    const swing = Math.sin(Math.PI * this.turn);
    const passing = s.phase === PlayPhase.Pass;
    const lead = ((passing ? .037 : .017) + .056 * swing) * h / w;
    const target = point + Math.max(-lead, Math.min(lead, speed * .05));
    const reach = p ? 1.2 : passing ? 1.38 : .88;
    const margin = Math.min(.3, (reach * scale + 5) / w);
    const room = margin + (Math.min(.4, .145 * h / w) - margin) * swing;
    const over = Math.abs(target) - .5 + room;
    const soft = over < -.055 ? 0 : over > .055 ? over : (over + .055) ** 2 / .22;

    // On a straight approach the rim is centered. Keep it in view whenever
    // the dribbler's minimum hand clearance still fits in the same picture.
    // As a jumper gathers, the hands close on the pocket. Give that space
    // back to the rim before release, including on narrow phones.
    const gather = p?.shotCue === 1 ? Math.min(1, p.shotProgress * 3) : 0;
    const reserve = Math.min(.21, ((p ? .84 - .48 * gather : .53) * scale + 4) / w);
    const bound = .51 * h / w;
    const cap = passing ? bound : Math.min(bound, Math.max(Math.abs(point) - .5 + reserve, .44 + bound * swing));
    const goal = Math.sign(target) * Math.min(cap, soft);

    // Critically damp the shift so reversals carry their incoming velocity.
    const rate = 22 + 5 * swing;
    const decay = Math.exp(-rate * dt);
    const delta = (prior ?? goal) - goal;
    const velocity = prior === undefined ? 0 : this.edgeSpeed;
    const advance = (velocity + rate * delta) * dt;
    this.edgeSpeed = (velocity - rate * advance) * decay;
    this.edge = goal + (delta + advance) * decay;
  }

  private get pixelsPerMetre() {
    if (this.halfCourt) return Math.min(this.width / (this.courtLen * .57), this.height / 7.1);
    if (this.liveSideline) return Math.min(this.width / 18.8, this.height / 10.65);
    return Math.min(this.width * .817 / this.courtLen, this.height * 1.5 / this.courtLen,
      this.height * .88 / this.courtWid);
  }

  // Ease down toward the sideline on wide phones to keep the rim and ball below the HUD.
  private get landscapeTightness() {
    return this.halfCourt ? Math.max(0, Math.min(1, (11 - this.height / this.pixelsPerMetre) / 3.9)) : 0;
  }

  // Pan from the sideline at fixed pitch. Follow the pack on a
  // break, then settle with room for the rim and the strong-side corner.
  private followSideline(s: MatchState, left: number, right: number, dt: number) {
    const carrying = s.phase === PlayPhase.Carry || s.phase === PlayPhase.Tell;
    const handler = carrying && !s.stop ? s.players[s.owner] : undefined;
    const x = handler ? handler.x : s.ballX;
    // Centre the rail on half court with three metres of travel either way.
    const limit = 3;
    const clamp = (v: number) => Math.max(-limit, Math.min(limit, v));
    const pack = (left + right) / 2;
    const tracking = .7 * pack + .3 * x;
    const target = clamp(tracking * .65);
    const opening = this.panX === undefined;
    this.panX ??= target;
    const gap = target - this.panX;
    const slack = Math.min(.65, limit - Math.abs(target));
    const offset = Math.sign(gap) * Math.max(0, Math.abs(gap) - slack);
    const ease = opening ? 1 : 1 - Math.exp(-dt * 6);
    const speed = 3.5;
    this.panX += Math.max(-speed * dt, Math.min(speed * dt, offset * ease));
    this.camX += (this.panX - this.camX) * ease;

    this.camY = -3.6;
  }

  // Team credit can change several times during a tip or a scramble.
  // Only a controlled possession can redirect an existing orbit.
  private turnRoom = 0;
  private inboundRoom = 0;
  private possessionTeam = 0;
  private controlTime = 0;
  private previousLive = -Infinity;

  private attackDirection(s: MatchState, dt: number) {
    if (!this.tracking || s.live < this.previousLive) {
      this.possessionTeam = s.team;
      this.inboundRoom = this.turnRoom = 0;
      this.controlTime = this.landingHold = 0;
      this.turn = s.team === 0 ? 0 : 1;
    } else if (s.team === this.possessionTeam || s.stop || s.paused || s.freeze > 0) {
      this.controlTime = 0;
    } else {
      const owner = s.players[s.owner];
      const secure = owner?.team === s.team && owner.actionId !== EWebAction.Fumble &&
        (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Tell ||
         s.phase === PlayPhase.Inbound ||
         (s.phase === PlayPhase.Dunk && (s.playElapsed ?? 0) >= (s.dunkCatch ?? 0)));
      this.controlTime = secure ? this.controlTime + Math.min(dt, s.live - this.previousLive) : 0;
      // A loose pickup gets credited before the ball reaches the hand.
      // Give it roughly ten 60 Hz intervals to settle before turning.
      if (this.controlTime >= .155) {
        this.possessionTeam = s.team;
        this.controlTime = 0;
      }
    }
    this.previousLive = s.live;
    return this.possessionTeam === 0 ? -1 : 1;
  }

  update(state: MatchState, dt: number, displayDt = dt) {
    this.courtLen = state.courtLen || 24;
    this.courtWid = state.courtWid || 14;
    const step = Math.max(0, Math.min(dt, .1));
    if (!this.liveSideline) {
      this.resetSideline();
      // A powered dunk also carries the Dunk phase. Only a regular finish
      // keeps the small lens push while someone is playing.
      const punch = state.ultimate ? state.human < 0 : state.phase === PlayPhase.Dunk;
      const targetZoom = this.liveBroadcast ? 1 : punch ? 1.12 : !state.ultimate && state.freeze > 0 ? 1.045 : 1;
      this.zoom += (targetZoom - this.zoom) * (1 - Math.exp(-step * (punch ? 7 : 4)));
    }

    let left = this.courtLen / 2, right = -left;
    for (const p of state.players) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
    }
    if (this.halfCourt) {
      // Lead the break, then settle on the attacking half as the ball enters the lane.
      const lead = state.team === 0 ? 1.5 : -1.5;
      const targetX = this.courtLen * .28 * Math.tanh((state.ballX + lead) / 4.6);
      const targetY = this.landscapeTightness * (state.ballY * .52 - 1.45);
      this.camX += (targetX - this.camX) * (this.tracking ? 1 - Math.exp(-step * 5) : 1);
      this.camY += (targetY - this.camY) * (this.tracking ? 1 - Math.exp(-step * 4) : 1);
    } else if (this.liveSideline) {
      if (state.live < this.previousLive) this.resetSideline();
      this.followSideline(state, left, right, step);
    } else {
      // Keep both near corners in frame during normal tracking.
      const nearScale = this.pixelsPerMetre * distance / (distance - .5 * Math.cos(pitch) * this.courtWid);
      const room = Math.max(0, this.width * .494 / nearScale - this.courtLen / 2);
      const pan = Math.min(1.5, room) + (this.zoom - 1) * 14;
      const targetX = Math.min(pan, Math.max(-pan, state.ballX * .25));
      this.camX += (targetX - this.camX) * (1 - Math.exp(-step * 5));
      this.camY += (state.ballY * .052 - this.camY) * (1 - Math.exp(-step * 3));
    }

    // Track even in broadcast mode so V also works with the match paused.
    const restarting = !this.tracking || state.live < this.previousLive;
    const wideAction = this.width >= this.height * 1.3;
    const direction = this.attackDirection(state, step);
    if (this.turn === 0 || this.turn === 1) this.turnDirection = direction;

    // Possession can flip while the finisher is still airborne. Keep following
    // the play, but leave the viewing angle alone through the landing.
    if (state.phase === PlayPhase.Dunk) this.landingHold = dunkLandingSeconds;
    // Once the orbit leaves an endpoint, keep its opening rate through
    // the whole turn, independent of subsequent simulation speed ramps.
    const wall = Math.max(0, Math.min(displayDt, .1));
    if (!this.turning && wall > 0) this.turnRate = step / wall;
    const available = step > 0 ? Math.max(0, 1 - this.landingHold / step) : 0;
    const orbitStep = wall * this.turnRate * available;
    if (state.phase !== PlayPhase.Dunk) this.landingHold = Math.max(0, this.landingHold - step);

    // Reverse the phase velocity over 120 ms on a steal during a turn.
    // Integrate the ramp and any remaining constant-speed part of the tick.
    const delta = direction - this.turnDirection;
    const ramp = Math.min(orbitStep, Math.abs(delta) * reverseSeconds / 2);
    const change = Math.sign(delta) * 2 * ramp / reverseSeconds;
    this.turnDirection += change;
    const advance = this.turnDirection * orbitStep - change * ramp / 2;
    this.turn = Math.max(0, Math.min(1, this.turn + advance / (wideAction ? 1.08 : turnSeconds)));

    // Leave the focal length alone on short steals. Open the frame before
    // a wide change of ends and carry that width through the side view.
    const space = Math.max(right - this.pivotX, this.pivotX - left, Math.abs(state.ballX - this.pivotX));
    const width = Math.max(0, Math.min(1, (space - 5.5) / 5.5));
    const turnIn = Math.min(1, Math.min(this.turn, 1 - this.turn) / .34);
    const sweep = turnIn * turnIn * (3 - 2 * turnIn);
    const room = width * sweep;
    this.turnRoom += (room - this.turnRoom) * (1 - Math.exp(-wall * (room > this.turnRoom ? 12 : 2.7)));

    // Follow the player group. On long breaks, bias the pivot toward the
    // trailing player so their feet clear the HUD without changing the lens.
    const limit = this.courtLen / 4;
    const spread = Math.max(0, (right - left) * .5 - 7);
    const target = (left + right) * .5 + (2 * this.turn - 1) * spread;
    const centre = Math.max(-limit, Math.min(limit, target));
    if (restarting || !wideAction) {
      this.dollyGoal = centre;
      this.pivotX += (centre - this.pivotX) * (restarting ? 1 : 1 - Math.exp(-step * 3));
    } else {
      // Ignore checking steps at the edges of the group. Close the slack
      // at either end to keep the settled frontcourt composition exact.
      const behind = (this.pivotX - left) * (1 - this.turn) + (right - this.pivotX) * this.turn;
      const retreat = Math.max(0, Math.min(1, (behind - 4.5) / 2));
      const band = Math.min(1.25, limit - Math.abs(centre)) * (1 - retreat);
      const error = centre - this.dollyGoal;
      const move = Math.sign(error) * Math.max(0, Math.abs(error) - band);
      const ease = 1 - Math.exp(-step * (4.25 + 3.5 * retreat));
      const travel = step * (6 + 3 * retreat);
      this.dollyGoal += Math.max(-travel, Math.min(travel, move * ease));
      this.pivotX += (this.dollyGoal - this.pivotX) * ease;
    }
    // An inbound signal at the far basket must not immediately tilt the lens.
    const baseline = Math.max(0, Math.min(1, (4 + this.pivotX * Math.cos(this.turn * Math.PI)) / 4));
    const arrival = state.team === 1 ? this.turn : 1 - this.turn;
    const reveal = Math.max(0, Math.min(1, (arrival - .28) / .42));
    const need = state.phase === PlayPhase.Inbound ? baseline * baseline * (3 - 2 * baseline) * reveal * reveal * (3 - 2 * reveal) : 0;
    this.inboundRoom += (need - this.inboundRoom) * (restarting ? 1 : 1 - Math.exp(-wall * (need > this.inboundRoom ? 9 : 2.7)));
    this.tracking = true;
    this.syncLens(state, step);

    this.scorePulse = Math.max(0, this.scorePulse - step * .85);
    for (const team of [0, 1] as const) {
      if (state.score[team] > this.score[team]) {
        this.scoringTeam = team;
        this.scorePulse = 1;
      } else if (state.score[team] < this.score[team]) {
        this.scorePulse = 0;
      }
      this.score[team] = state.score[team];
    }
  }

  // Signed view-space Z. Sort ascending for far-to-near sprite painting.
  getDepth(wx: number, wy: number, wz = 0) {
    const m = this.lens.matrixWorldInverse.elements;
    return m[2] * wx + m[6] * wz + m[10] * wy + m[14];
  }

  isGoalVisible(side: number) {
    // Cut the near stanchion and rim together before they cross the inbounds view.
    if (this.mode === '2k' && !this.useBroadcastFallback) {
      return side * this.lens.position.x < this.courtLen / 2 - 2;
    }
    return side * this.lens.matrixWorld.elements[8] < .5;
  }

  project(wx: number, wy: number, wz = 0): ProjectedPoint {
    // Blender (x, -simY, height) becomes glTF (x, height, simY).
    // Keep homogeneous w for the local pixels/metre of a camera-facing sprite.
    const { projectionMatrix, matrixWorldInverse } = this.lens;
    const p = this.clip.set(wx, wz, wy, 1).applyMatrix4(matrixWorldInverse).applyMatrix4(projectionMatrix);
    const invW = 1 / p.w;
    return {
      x: this.width * .5 * (1 + p.x * invW),
      y: this.height * .5 * (1 - p.y * invW),
      scale: this.height * .5 * projectionMatrix.elements[5] * invW / 42,
    };
  }
}

export function drawArenaAndCourt(
  ctx: CanvasRenderingContext2D, cam: CourtCamera, state: MatchState, timeS: number, crowdHype: number
) {
  ctx.save();
  ctx.lineJoin = 'round';
  cam.arenaVisible = renderArena(ctx.canvas, cam, crowdHype, state);
  if (cam.arenaVisible) {
    ctx.clearRect(0, 0, cam.width, cam.height);
    paintRebound(ctx, cam, state, timeS);
  } else {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, cam.width, cam.height);
    ctx.fillStyle = gold;
    ctx.textAlign = 'center';
    ctx.font = '900 24px "Big Shoulders", sans-serif';
    ctx.fillText(arenaLoading(ctx.canvas) ? 'LOADING 3D COURT...' : '3D COURT UNAVAILABLE',
      cam.width / 2, cam.height / 2);
  }
  ctx.restore();
}

export function drawHoop(
  ctx: CanvasRenderingContext2D, cam: CourtCamera, side: 0 | 1, state: MatchState, netSwish: number
) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  if (cam.arenaVisible && netSwish > 0 && !cam.goalHits[side]?.dunk && cam.isGoalVisible(side ? -1 : 1)) {
    // A comic flash tracing the actual 235 mm rim, expanding after a make.
    const x = (side ? -1 : 1) * (cam.courtLen / 2 - (state.rimInset || 1.5));
    const r = .235 + .5 * (1 - netSwish);
    ctx.globalAlpha = netSwish;
    ctx.strokeStyle = '#fff2a3';
    ctx.lineWidth = 3 * cam.project(x, 0, 3.05).scale;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = i * Math.PI / 20;
      const p = cam.project(x + r * Math.cos(a), r * Math.sin(a), 3.05);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  const hit = cam.goalHits[side];
  if (hit?.poster && (!cam.arenaVisible || cam.isGoalVisible(side ? -1 : 1))) {
    ctx.globalAlpha = 1;
    glassBurst(ctx, cam, side, hit.age);
  }
  ctx.restore();
}
