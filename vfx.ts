import { deliveryPoint, deliveryBehind } from './2d/receiveFlow';
import { meetFlight } from './2d/moves/meetPass';
import { baseballSocket, markBaseball, setReceiver } from './2d/baseball';
import { chestFlight, placeChest, type ChestFlight } from './2d/chestFlight';
import { bouncePocket, markBounceArrival, directBounce, placeDirectBounce, tagDirectBounce, type DirectBounce } from './2d/moves/directBounce';
import { clearDirectChest, directChest, placeDirectChest, rememberDribble, type DirectChest } from './2d/moves/directChest';
import { gatheredBounce, markShort, shortPoint, shortPush, type ShortPush } from './2d/moves/shortBounce';
import { tagRecovery, startBounce, projectBounce, type RecoveryGrip, type BounceLaunch } from './2d/moves/recoveryBounce';
import { cupPassDepth } from './2d/cupPass';
import { resetActionAlerts, trackAlertBall, updateActionAlerts } from './2d/actionAlerts';
import { Ctx, clamp, oval, paper, shape } from './2d/ink';
import { continueReverse } from './2d/dunks/playback';
import { clearRimContact, takeRimContact } from './play/rim';
import { actorScale, attached, ballHalo, ballMotion, ballPoint, facing, startsAtWrist, viewMotion } from './2d/ball';
import type { FootPlant } from './cartoonRig';
import { legacyEffects } from './legacyEffects';
import { throwWrist } from './2d/baseball';
import { EWebAction, MatchState, PlayPhase, WebActionFlags } from '../sim/types';
import type { CourtCamera, ProjectedPoint } from './court';
import { hasDoubleHelix, orbitalShot } from './abilities';
import { finishTake } from './2d/finishTake';
import { looseBallRecovery } from './2d/looseBallRecovery';
import { lowRecoveryPoint } from './2d/lowRecovery';
import { releasesFakePass, resetFakePass } from './2d/pumpStep';
import { observeChestRelease, resetChestRelease } from './2d/moves/chestRelease';
import { threatPass } from './2d/threatExit';
import { minaReceiver } from './2d/minaReturn';
import { farWhip } from './2d/whipCatch';
import { farReturn, quickReturn } from './2d/moves/delivery';
import { jumpReceiver } from './2d/jumpReceipt';
import { clearLaunch, farBaseball, gripAt, leaveGrip, stillPassing, type ReleaseGrip } from './2d/moves/longPass';
import { authoredPocket, backWhip } from './2d/moves/preThrow';

const rearFeedMarkers = new WeakSet<object>();

interface DustPuff extends FootPlant {
  age: number;
}

const puffLife = 0.15, edge = '#352331';

// The court shader owns the takeoff accent. Keep the basketball and net clean.
export function cleanFinish(s: MatchState) {
  if (s.phase === PlayPhase.Dunk || (s.phase === PlayPhase.Pass && s.oop)) return true;
  if (s.phase === PlayPhase.Tell) return !hasDoubleHelix(s.players[s.owner]?.ultName);
  return orbitalShot(s);
}

export class VfxManager {
  constructor(private readonly trackAlerts = true) {}

  puffs: DustPuff[] = [];
  netSwish: [number, number] = [0, 0];
  crowdHype = 0;

  private camera?: CourtCamera;
  private prevScore: [number, number] = [0, 0];
  private readonly prevDunks: number[] = [];
  private prevMessage = '';
  private lastDunk?: MatchState;
  private clean = false;
  private lastCover?: { id: string; index: number; serial: number; time: number };
  private recovery?: MatchState['players'][number];
  private live = 0;
  private grip?: RecoveryGrip;
  private protectedLaunch?: PressureThrow;
  private flight?: {
    phase: PlayPhase; start: number; dx: number; dy: number; pushY?: number;
    runOff?: number; protectedThrow?: PressureThrow; raised?: boolean;
    feed?: { passer: number; serial: number; receiver: number; catchSerial?: number };
    grip?: ReleaseGrip;
    kick?: BounceLaunch;
    short?: ShortPush;
    gathered?: ReturnType<typeof gatheredBounce>;
    palm?: ChestFlight;
    direct?: DirectChest;
    bouncePass?: DirectBounce;
    receipt?: {
      baseball?: { mode: string; id: string; live: number };
      passer: number; receiver: number; catchSerial?: number;
      step?: { x: number; y: number; z: number; live: number; span: number };
    };
    dribble?: ShortLift;
  };
  private previousBall?: { live: number; x: number; y: number; z: number; phase: PlayPhase; rimHit: boolean; elapsed: number };
  private spin = 0;
  private spinDir = 1;
  private compression = 0;
  private bounce?: { x: number; y: number; age: number; pass?: boolean };
  private rimSpin = 0;

  reset(baseline?: MatchState) {
    this.camera?.goalHits.fill(undefined);
    this.lastDunk = undefined;
    if (this.camera) {
      clearRimContact(this.camera);
      clearDirectChest(this.camera);
      resetChestRelease(this.camera);
      farReturn.delete(this.camera);
      legacyEffects.takeFootPlants?.(this.camera);
      resetFakePass(this.camera);
    }
    this.camera = undefined;
    this.recovery = undefined;
    this.lastCover = undefined;
    if (this.trackAlerts) resetActionAlerts();
    this.puffs = [];
    this.netSwish = [0, 0];
    this.crowdHype = 0;
    this.prevScore = baseline ? [...baseline.score] : [0, 0];
    this.live = baseline?.live ?? 0;
    this.prevDunks.length = 0;
    if (baseline) for (const p of baseline.players) this.prevDunks[p.index] = p.dunks;
    this.prevMessage = baseline?.message ?? '';
    this.clean = false;
    this.grip = undefined;
    this.protectedLaunch = undefined;
    this.flight = undefined;
    this.previousBall = this.bounce = undefined;
    this.rimSpin = 0;
    this.spin = this.compression = 0;
    this.spinDir = 1;
  }

  // Preserve hand contact at release. The simulation launches from body centre,
  // so taper the difference to zero during the first part of the flight.
  private flightPoint(cam: CourtCamera, s: MatchState, floor?: ProjectedPoint) {
    if (s.stop) return ballPoint(cam,s);
    const b = lowRecoveryPoint(cam, s, ballPoint(cam, s));
    if (s.phase === PlayPhase.Carry && attached(s)) {
      this.protectedLaunch = pressureThrow(this.protectedLaunch, cam, s);
      this.grip = gripAt(cam, s, authoredPocket.get(b) ?? b);
      tagRecovery(this.grip, s);
      markShort(this.grip, s);
      rememberDribble(this.grip, s);
      tagDirectBounce(this.grip, s);
      markLift(this.grip, cam, s);
      const p = s.players[s.owner];
      const rearFeed = cam.getCameraMode() === 'sideline' && backWhip.has(authoredPocket.get(b) ?? b);
      if ((rearFeed || (p?.id === 'tala_dizon' && cam.getCameraMode() === '2k')) &&
          p?.pose === 'OB_Pass_Whip' &&
          !s.paused && !s.freeze && !s.blocked && !s.ultimate && !s.oop && !p.stun && !p.down &&
          facing(cam, p).depth < -.3 && p.actionId === EWebAction.PassChest) {
        this.grip.rearWhip = { serial: p.actionSerial, partner: p.actionPartner };
        if (rearFeed) rearFeedMarkers.add(this.grip.rearWhip);
      }
    }
    const f = this.flight;
    if (f?.palm && !placeChest(f.palm, cam, s, b)) f.palm = undefined;
    if (f?.direct && !placeDirectChest(f.direct, cam, s, b)) f.direct = undefined;
    if (f?.bouncePass && !placeDirectBounce(f.bouncePass, cam, s, b)) f.bouncePass = undefined;
    if (f?.short && f.phase === s.phase) {
      shortPoint(f.short, cam, s, b);
    } else if (f && !f.palm && !f.direct && f.phase === s.phase) {
      const u = clamp((s.live - f.start) / (f.phase === PlayPhase.Shot ? 0.38 : 0.16));
      const weight = (1 - u * u * (3 - 2 * u)) * b.scale;
      if (f.protectedThrow && f.start === s.live && !f.raised && f.runOff != null) {
        const wrist = throwWrist(cam, s);
        if (wrist) {
          // Behind the passer the near hand may be the lowered guide.
          // Start at the high fingertips and retain the original flight target.
          const end = f.dx + f.runOff;
          const axis = Math.sign(f.runOff), open = axis === wrist.dir;
          f.dx = (wrist.x - b.x) / b.scale + axis * (open ? 10 : 2);
          f.dy = (wrist.y - b.y) / b.scale + (open ? 1 : -8);
          f.runOff = end - f.dx;
          f.raised = true;
        }
      }
      const drift = f.runOff ? f.runOff * clamp((s.live - f.start) / (f.raised ? .16 : .054)) : 0;
      b.x += (f.dx + drift) * weight;
      const p = s.players[s.owner];
      if (f.pushY !== undefined && p) {
        // Looking down the throw, follow the palm into depth without a
        // second upward kick from the first simulated flight sample.
        const root = cam.project(p.x,p.y,p.z);
        const initial = root.y+f.pushY*root.scale;
        b.y = initial+(b.y-initial)*clamp((s.live-f.start)/.134);
      } else b.y += f.dy * weight;
      // The simulated pass ends at body centre. Ease the last stretch
      // toward the same open hands that will take possession in ballPoint.
      const feed = f.feed ?? f.receipt, remaining = (s.playDuration ?? 1)-(s.playElapsed ?? 0);
      const approach = f.receipt ? .12 : .102;
      if (feed && feed.catchSerial !== undefined && remaining >= 0 && remaining < approach && s.live > f.start) {
        const q = s.players[feed.receiver];
        const target = cam.project(q.x+q.vx*remaining,q.y+q.vy*remaining,q.z);
        const k = target.scale*actorScale(q), { dir, across } = facing(cam,q);
        const e = clamp((Math.abs(across)-.65)/.33);
        const socket = f.receipt?.baseball ? baseballSocket(cam, s, q) : undefined;
        const reach = socket?.x ?? (f.receipt ? 24 : 24+10*clamp(remaining/.04))*e*e*(3-2*e);
        // Keep the upward speed after the bounce. Easing all the way to
        // rest here would bring the ball into the hands before possession.
        const t = clamp(1 - remaining / approach);
        const w = f.receipt ? t * t / (1 + 3 * (1 - t)) : t*t*(3-2*t);
        const step = f.receipt?.step;
        const from = step ? cam.project(step.x, step.y, step.z) : b;
        const blend = step ? clamp((s.live - step.live) / step.span) : w;
        b.x = from.x + (target.x + dir*k*reach - from.x) * blend;
        b.y = from.y + (target.y + (socket?.y ?? -61) * k - from.y) * blend;
      }
    }
    if (f?.gathered && !f.gathered(cam, s, b)) f.gathered = undefined;
    if (f?.dribble && !liftBall(f.dribble, cam, s, b)) f.dribble = undefined;
    if (f?.kick && !projectBounce(f.kick, cam, s, b)) f.kick = undefined;
    if (f?.grip && f.phase === s.phase) leaveGrip(f.grip, cam, s, b);
    if (s.phase === PlayPhase.Pass) {
      threatPass(cam,s,b);
      if (f && !f.feed && !f.direct && !f.palm && !f.grip && !f.short && !f.dribble && !f.kick && !f.gathered) deliveryPoint(cam,s,b,floor);
      meetFlight(cam, s, b);
      observeChestRelease(cam, s, f?.grip, b);
    }
    return b;
  }

  private updateBall(s: MatchState, cam: CourtCamera, dt: number, screenX: number) {
    const prev = this.previousBall;
    if (this.bounce && (this.bounce.age += dt) >= 0.18) this.bounce = undefined;
    this.rimSpin = Math.max(0, this.rimSpin - dt);
    if (s.rimHit && !prev?.rimHit) {
      this.rimSpin = 0.23;
      this.spinDir *= -1;
    }

    // Use court displacement in the current camera basis, excluding camera pan.
    // Integrate the seams continuously even when the direction reverses.
    const step = Math.max(0.001, dt);
    const vx = prev ? viewMotion(cam, s.ballX - prev.x, s.ballY - prev.y).across / step : 0;
    const down = prev ? (prev.z - s.ballZ) / step : 0;
    const held = attached(s);
    if (!this.rimSpin) {
      if (held) this.spinDir = facing(cam, s.players[s.owner]).dir;
      else if (Math.abs(vx) > 0.25) this.spinDir = Math.sign(vx) * (s.phase === PlayPhase.Shot ? -1 : 1);
    }
    const rate = this.rimSpin ? 17 : held ? 5 + Math.min(6, Math.abs(down)) : Math.min(13, 4 + Math.abs(vx));
    this.spin = (this.spin + dt * rate * this.spinDir) % (Math.PI * 2);

    // Trigger once on descent through the contact band. Let the ball recover
    // its round shape at rest and re-arm when the next bounce clears the band.
    this.compression = Math.max(0, this.compression - dt * 14);
    if (prev?.phase === s.phase && (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Loose)) {
      if (s.ballZ <= 0.22 && down > 0) this.compression = Math.max(this.compression, clamp(down / 3));
      if (prev.z > 0.22 && s.ballZ <= 0.22 && down > 2) {
        const player = held ? s.players[s.owner] : undefined;
        let x = s.ballX, y = s.ballY;
        if (player) {
          // The drawn dribble is offset from the sim socket for readability.
          const root = cam.project(player.x, player.y, 0);
          const offset = (screenX - root.x) / (42 * root.scale);
          const right = cam.lens.matrixWorld.elements;
          x = player.x + offset * right[0];
          y = player.y + offset * right[2];
        }
        this.bounce = { x, y, age: 0 };
      }
    }
    // PassFlight hits the floor at 60% of flight. Interpolate across skipped
    // ticks so the ink stays on the hardwood as the ball travels away.
    const elapsed = s.playElapsed ?? 0;
    const contact = .6 * (s.playDuration ?? 0);
    if (prev?.phase === PlayPhase.Pass && s.phase === PlayPhase.Pass &&
        prev.elapsed < contact && elapsed >= contact && elapsed - prev.elapsed < .12 &&
        Math.min(prev.z, s.ballZ) < .8 && !s.oop && !s.blocked && s.message !== 'PASS TIP') {
      const u = (contact - prev.elapsed) / (elapsed - prev.elapsed);
      this.bounce = { x: prev.x + (s.ballX - prev.x) * u, y: prev.y + (s.ballY - prev.y) * u,
        age: elapsed - contact, pass: true };
    }
    ballMotion.set(s, { angle: this.spin, impact: this.compression });
    this.previousBall = { live: s.live, x: s.ballX, y: s.ballY, z: s.ballZ, phase: s.phase, rimHit: s.rimHit, elapsed };
  }

  // During a rear-to-side turn the ball clears Tala's hands two ticks
  // after release. Keep the original depth order until it clears her arm.
  private whipShoulder(cam: CourtCamera, s: MatchState) {
    const chest = deliveryBehind(cam,s);
    if (chest) return chest;
    const grip = this.flight?.grip, p = s.players[s.owner];
    if (grip?.rearWhip && rearFeedMarkers.has(grip.rearWhip) && cam.getCameraMode() === 'sideline' && p?.pose === 'OB_Pass_Whip' &&
        grip.rearWhip.serial === p.actionSerial && grip.rearWhip.partner === p.actionPartner &&
        !s.blocked && !s.paused && !s.freeze && !s.rimHit && stillPassing(grip, cam, s) &&
        (s.playElapsed ?? -1) >= 0 && (s.playElapsed ?? 1) < .09 &&
        s.live >= grip.live && s.live - grip.live < .16 && facing(cam, p).depth < -.7) return p;
    if (!grip?.rearWhip || rearFeedMarkers.has(grip.rearWhip) || p?.id !== 'tala_dizon' || cam.getCameraMode() !== '2k' ||
        grip.rearWhip.serial !== p.actionSerial || grip.rearWhip.partner !== p.actionPartner ||
        !stillPassing(grip, cam, s) || p.pose !== 'OB_Pass_Whip' || s.blocked || s.paused ||
        s.freeze || s.rimHit || s.playElapsed == null || s.playElapsed < 0 || s.playElapsed > .04 ||
        s.live < grip.live || s.live - grip.live > .105) return;
    const depth = facing(cam, p).depth;
    if (depth < 0 && depth > -.32) return p;
  }

  private farBounce(cam: CourtCamera, s: MatchState) {
    if (!this.flight?.gathered || s.phase !== PlayPhase.Pass || cam.getCameraMode() !== "2k" ||
        (s.playElapsed ?? 1) > .067 || s.owner !== s.actor) return;
    const p = s.players[s.owner], q = p && s.players[p.actionPartner];
    if (!p || !q || p.actionId !== EWebAction.PassBounce || !(p.actionFlags & WebActionFlags.ReleasePassed)) return;
    const root = cam.getDepth(p.x,p.y,0);
    if (cam.getDepth(q.x,q.y,0) < root && cam.getDepth(s.ballX,s.ballY,0) < root &&
        facing(cam,p).depth < -.3) return p;
  }

  ballDepth(cam: CourtCamera, s: MatchState) {
    const depth = cupPassDepth(cam, s, cam.getDepth(s.ballX, s.ballY, s.ballZ));
    const back = this.farBounce(cam,s);
    if (back) return Math.min(depth,cam.getDepth(back.x,back.y,back.z)-.001);
    if (this.flight?.grip?.high && s.phase === PlayPhase.Pass && farBaseball(cam, s.players[s.owner], s)) {
      const p = s.players[s.owner];
      return Math.min(depth, cam.getDepth(p.x, p.y, p.z) - .001);
    }
    const whip = this.whipShoulder(cam, s) ?? minaReceiver(cam, s) ?? farWhip(cam, s);
    if (whip) return Math.min(depth, cam.getDepth(whip.x, whip.y, whip.z) - .001);
    const far = farReturn.get(cam);
    if (!far || s.phase !== PlayPhase.Pass) return depth;
    const q = s.players[far.receiver];
    // Ball height can otherwise sort a far-side pass over the receiver's neck.
    return Math.min(depth, cam.getDepth(q.x, q.y, q.z) - .001);
  }

  update(s: MatchState & { finishAge?: number }, cam: CourtCamera, dt: number, hudState: MatchState = s) {
    // Joining, switching cameras or seeking to a score establishes a
    // baseline. A displayed total alone is never a new basket.
    const continuous = this.prevDunks.length > 0 && (!this.camera || cam === this.camera) &&
      s.live >= this.live && s.live - this.live <= .21 && s.score.every((n, i) => n >= this.prevScore[i]);
    if (!continuous) {
      cam.goalHits.fill(undefined);
      this.netSwish.fill(0);
      if (this.camera) clearRimContact(this.camera);
    }
    if (s.dunkPoster && continuous) continueReverse(s, this.lastDunk);
    const owner = s.players[s.owner];
    this.recovery = s.phase === PlayPhase.Carry && cam.getCameraMode() === '2k' &&
      owner?.air && owner.actionId === EWebAction.Block ? owner : undefined;
    if (!this.recovery || cam !== this.camera || s.live < this.live) this.lastCover = undefined;
    this.live = s.live;
    clearDirectChest(cam);
    if (this.camera && this.camera !== cam) {
      resetChestRelease(this.camera);
      farReturn.delete(this.camera);
      resetFakePass(this.camera);
    }
    this.camera = cam;
    if (s.phase !== PlayPhase.Pass) resetChestRelease(cam);
    const fakePass = releasesFakePass(cam, s);
    this.crowdHype = Math.max(0, this.crowdHype - dt * 0.74);
    const shooter = s.players[s.owner];
    const clean = cleanFinish(s);
    if (this.flight?.protectedThrow) {
      this.flight.protectedThrow = pressureThrow(this.flight.protectedThrow, cam, s);
      if (!this.flight.protectedThrow) {
        this.flight.dx = this.flight.dy = 0;
        this.flight.runOff = undefined;
      }
    }
    if (this.flight?.phase !== s.phase || s.blocked || s.rimHit) this.flight = undefined;
    if (
      !clean && !this.flight && !finishTake(cam, s) &&
      shooter &&
      !s.blocked &&
      !s.rimHit &&
      (s.phase === PlayPhase.Shot || s.phase === PlayPhase.Pass)
    ) {
      const root = cam.project(shooter.x, shooter.y, shooter.z);
      const raw = ballPoint(cam, s),
        shot = s.phase === PlayPhase.Shot;
      const k = root.scale * actorScale(shooter);
      const dx = (root.x + facing(cam, shooter).dir * k * (shot ? 29 : 46) - raw.x) / raw.scale;
      const dy = (root.y - k * (shot ? 114 : 64) - raw.y) / raw.scale;
      // The pickup already brought the ball to the simulated passing shoulder.
      // Do not pull the first free sample back to the generic extended wrist.
      const outlet = !shot && !s.ultimate && !s.oop &&
        (shooter.actionId === EWebAction.PassChest || shooter.actionId === EWebAction.PassBounce) &&
        looseBallRecovery(cam, s).hasReleasedOutlet();
      // The bounce out of a pump fake already leaves from the low wrist.
      const feed = !shot && this.previousBall?.phase === PlayPhase.Carry && quickReturn(cam,shooter,s);
      if (fakePass || outlet || startsAtWrist(raw)) {
        this.flight = { phase: s.phase, start: s.live, dx: 0, dy: 0 };
      } else if (this.grip && this.grip.cam === cam && this.grip.owner === s.owner && clearLaunch(s, dt)) {
        this.flight = {
          phase: s.phase, start: s.live, dx: 0, dy: 0,
          grip: { ...this.grip, serial: shooter.actionSerial, partner: shooter.actionPartner },
        };
      } else if (feed) {
        this.flight = {
          phase: s.phase, start: s.live,
          feed: { passer: shooter.index, serial: shooter.actionSerial, receiver: shooter.actionPartner },
          dx: (root.x+k*(feed.x+feed.axis*18)-raw.x)/raw.scale,
          dy: (root.y+k*(feed.y-3)-raw.y)/raw.scale,
          pushY: Math.abs(feed.axis) < .4 ? (feed.y+2)*actorScale(shooter) : undefined,
        };
      } else {
        this.flight = { phase: s.phase, start: s.live, dx: clamp(dx,-60,60), dy: clamp(dy,-92,24) };
        // In traffic a centered overhead throw leaves the fingers before the
        // arm extends. Start close to the last grip and ease into flight.
        const g = this.grip;
        const launch = !shot && this.protectedLaunch && pressureThrow(this.protectedLaunch, cam, s);
        const elapsed = s.playElapsed ?? 1;
        if (launch && g?.high && g.cam === cam && g.owner === s.owner && s.live > g.live && s.live - g.live <= .07 &&
            shooter.pose === 'OB_Pass_Baseball' && elapsed <= .07 && (s.playDuration ?? 0) > .32 &&
            Math.abs(g.x * root.scale) < k * 16 &&
            Math.abs((root.x + g.x * root.scale - raw.x) / raw.scale - this.flight.dx) > 31 &&
            s.players.some(q => q.team !== shooter.team && !q.down && Math.hypot(q.x - shooter.x, q.y - shooter.y) < 1)) {
          const face = facing(cam, shooter);
          if (elapsed < .066) {
            const startX = (root.x + face.dir * k * 8 - raw.x) / raw.scale;
            if (face.depth < .33) this.flight.runOff = this.flight.dx - startX;
            this.flight.dx = startX;
            this.flight.dy = (root.y - 59 * k - raw.y) / raw.scale;
            this.flight.protectedThrow = launch;
          } else if (cam.getCameraMode() === '2k' && face.depth < .33) {
            // Four ticks into flight the hand has already withdrawn. Keep
            // the ball in flight and halve the fallback reach in depth.
            this.flight.dx *= .5;
            this.flight.dy *= .5;
            this.flight.protectedThrow = launch;
          }
        }
        this.flight.kick = startBounce(this.grip, cam, s, dx);
        if (!this.flight.kick && !shot) this.flight.short = shortPush(this.grip, cam, s);
        this.flight.palm = chestFlight(this.grip, cam, s);
        if (!shot && !this.flight.palm && !this.flight.kick && !this.flight.short)
          this.flight.direct = directChest(this.grip, cam, s, raw.x + dx*raw.scale);
        if (!shot && !this.flight.direct && !this.flight.palm && !this.flight.kick && !this.flight.short) {
          this.flight.dribble = releaseLift(this.grip, cam, s);
          if (!this.flight.dribble) {
            this.flight.gathered = gatheredBounce(this.grip, cam, s);
            const pocket = bouncePocket(this.grip, cam, s);
            if (pocket) {
              this.flight.bouncePass = directBounce(this.grip, cam, s, raw, pocket);
              if (this.flight.bouncePass) this.flight.dx = this.flight.dy = 0;
              this.flight.receipt = { passer: s.owner, receiver: shooter.actionPartner };
            }
          }
        }
      }
    }
    if (this.flight && this.flight.start === s.live && s.phase === PlayPhase.Pass &&
        shooter?.actionId === EWebAction.PassChest && shooter.pose === 'OB_Pass_Baseball' &&
        !s.ultimate && !s.oop && !s.blocked && !s.rimHit && (s.playDuration ?? 0) > .39 &&
        (s.playElapsed ?? 1) < .07 && !this.flight.receipt && s.players[shooter.actionPartner]) {
      this.flight.receipt = {
        baseball: { mode: cam.getCameraMode(), id: s.players[shooter.actionPartner].id, live: s.live },
        passer: s.owner, receiver: shooter.actionPartner,
      };
    }
    if (s.phase !== PlayPhase.Carry) {
      this.grip = undefined;
      this.protectedLaunch = undefined;
    }
    if (this.flight?.grip && (s.live < this.flight.start || !stillPassing(this.flight.grip, cam, s)))
      this.flight.grip = undefined;
    if (this.trackAlerts) updateActionAlerts(hudState, cam, dt);
    // The passer can return to idle before the receiver starts catching.
    const receipt = this.flight?.receipt;
    if (this.flight && receipt) {
      const q = s.players[receipt.receiver];
      const catching = q?.actionId === EWebAction.CatchBall && q.actionPartner === receipt.passer;
      // A trailing pass can outlast the thrower's follow-through.
      const high = receipt.baseball;
      const lost = high && (!q || !shooter || high.mode !== cam.getCameraMode() || high.id !== q.id ||
        s.live < high.live || s.live - high.live > .075 || s.paused || s.freeze ||
        (catching && (s.ballZ < 1.29 || q.hold || q.crossAge ||
          ((shooter.x - q.x) * q.faceX + (shooter.y - q.y) * q.faceY > -3 && !setReceiver(q, shooter)))));
      if (high) high.live = s.live;
      if (!q || !shooter || lost || s.owner !== receipt.passer || q.team !== shooter.team ||
          q.stun || q.down || q.air || q.z > .04 || s.ultimate || s.oop || s.message === 'PASS TIP' ||
          s.live < this.flight.start || (receipt.catchSerial !== undefined && (!catching || q.actionSerial !== receipt.catchSerial))) {
        this.flight.receipt = undefined;
      } else if (catching) {
        receipt.catchSerial = q.actionSerial;
        const remaining = (s.playDuration ?? 1) - (s.playElapsed ?? 0);
        const prev = this.previousBall;
        // Spread the rise from the last observed ball position over the
        // remaining drawings. Reproject the start if the camera pans.
        const interval = prev ? s.live - prev.live : 0;
        if (!receipt.step && interval >= (high ? .005 : .025) && interval <= .068 && remaining > 0 && remaining < .12 &&
            prev?.phase === PlayPhase.Pass && (high || s.ballZ > prev.z) && !s.paused && !s.freeze) {
          receipt.step = { x: prev.x, y: prev.y, z: prev.z, live: prev.live,
            span: interval * (1 + Math.ceil(remaining / interval)) };
        }
        if (high) markBaseball(cam, s, q);
        markBounceArrival(cam, q, s);
      }
    }
    const pass = this.flight?.feed;
    if (this.flight && pass) {
      const q = s.players[pass.receiver];
      const catching = q?.actionId === EWebAction.CatchBall && q.actionPartner === pass.passer;
      // CatchBall may start a tick after release. Once interrupted, never
      // reacquire a new receiver on a deflection or a cancelled action.
      if (!q || !shooter || s.owner !== pass.passer || shooter.actionSerial !== pass.serial ||
          shooter.actionPartner !== pass.receiver || q.team !== shooter.team || q.stun || q.down ||
          s.ultimate || s.oop || s.message === 'PASS TIP' || s.live < this.flight.start ||
          (pass.catchSerial !== undefined && (!catching || q.actionSerial !== pass.catchSerial))) {
        this.flight.feed = undefined;
      } else if (catching) pass.catchSerial = q.actionSerial;
    }
    const far = farReturn.get(cam);
    const feed = this.flight?.feed;
    const receiver = feed && s.players[feed.receiver];
    if (feed && receiver && feed.catchSerial !== undefined && cam.getCameraMode() === '2k' &&
        (s.playDuration ?? 1) - (s.playElapsed ?? 0) < .102 && facing(cam, receiver).depth < -.34 &&
        cam.getDepth(shooter.x, shooter.y, 0) < cam.getDepth(receiver.x, receiver.y, 0)) {
      farReturn.set(cam, { receiver: receiver.index, serial: feed.catchSerial, passer: feed.passer, live: s.live });
    } else if (far && (cam.getCameraMode() !== '2k' || s.phase !== PlayPhase.Carry ||
        !shooter || shooter.index !== far.receiver || shooter.actionSerial !== far.serial ||
        shooter.actionId !== EWebAction.CatchBall || shooter.actionPartner !== far.passer ||
        shooter.stun || shooter.down || s.blocked || s.rimHit || s.ultimate || s.oop || s.message === 'PASS TIP' ||
        s.live < far.live || s.live - far.live > .18)) {
      farReturn.delete(cam);
    }
    const b = this.flightPoint(cam, s);
    this.updateBall(s, cam, dt, b.x);
    if (clean) this.bounce = undefined;
    const message = s.message !== this.prevMessage ? s.message.toUpperCase() : '';
    const pull = takeRimContact(cam, s);
    // Live and TV can show a held final at any sub-frame age, even on the
    // first draw. Only the dunk that ended the game follows this clock.
    const atHorn = s.phase === PlayPhase.Final;
    const finishAge = atHorn ? s.finishAge : undefined;
    for (const team of [0, 1] as const) {
      const hit = cam.goalHits[team];
      if (hit) {
        hit.age = hit.atHorn && finishAge !== undefined ? finishAge : hit.age + dt;
        if (hit.age >= 1.05) cam.goalHits[team] = undefined;
      }
      this.netSwish[team] = Math.max(0, this.netSwish[team] - dt * 1.9);
      const pts = s.score[team] - this.prevScore[team];
      if (!continuous || pts <= 0) continue;
      // The box score identifies the scorer even after possession changes
      // or a streak replaces the slam message. Never pull on a cue alone.
      const scorer = s.players.find(p => p.team === team && p.dunks > this.prevDunks[p.index]);
      if (scorer && !s.blocked && !s.rimHit) {
        const grip = pull?.finish.owner === scorer.index && pull.finish.team === team ? pull : undefined;
        const finish = grip?.finish;
        const action = finish?.players[scorer.index].actionId ?? scorer.actionId;
        const poster = !!finish?.dunkPoster || !!(scorer.actionFlags & WebActionFlags.Poster) ||
          scorer.actionId === EWebAction.CelebratePoster || /^(POSTER|POSTERIZED!)$/.test(message);
        const age = finishAge ?? (grip?.ageTicks ?? 0) / 60;
        const broken = s.boardBreak?.side === team;
        cam.goalHits[team] = age >= 1.05 ? undefined :
          { age, dunk: true, poster, broken, finish, action, holdTicks: grip?.holdTicks, atHorn };
      } else cam.goalHits[team] = { age: 0, dunk: false, poster: false };
      this.netSwish[team] = 1;
      this.crowdHype = 1;
    }
    this.lastDunk = s.phase === PlayPhase.Dunk ? s : undefined;
    this.clean = clean;
    this.prevScore = [...s.score];
    for (const p of s.players) this.prevDunks[p.index] = p.dunks;
    this.prevMessage = s.message;

    for (const puff of this.puffs) puff.age += dt;
    this.puffs = this.puffs.filter(p => p.age < puffLife);
  }

  drawBallAndTrail(c: Ctx, cam: CourtCamera, s: MatchState) {
    // The overtime reset moves the dead ball to the other basket while
    // players take their places. Elapsed starts only at the inbound pickup.
    const pickup = s.ot && s.phase === PlayPhase.Inbound && s.message === 'OVERTIME'
      ? clamp((s.playElapsed ?? .1) / .1) : 1;
    if (!pickup) return;
    c.save();
    c.globalAlpha *= pickup;
    const player = attached(s) ? s.players[s.owner] : undefined;
    const floor = cam.project(player?.x ?? s.ballX, player?.y ?? s.ballY, 0);
    const b = this.flightPoint(cam, s, floor);
    if (this.trackAlerts) trackAlertBall(b);
    // A normal jumper leaves the fingers before its painted arc meets
    // the simulated arc. Restore perspective gradually under that path.
    const shooter = s.players[s.owner];
    if (!player && this.flight?.phase === PlayPhase.Shot && s.phase === PlayPhase.Shot &&
        shooter?.actionId === EWebAction.Jumper && startsAtWrist(b) &&
        !s.stop && !s.blocked && !s.rimHit && !s.ultimate && !s.oop) {
      const raw = cam.project(s.ballX, s.ballY, s.ballZ);
      const base = cam.project(shooter.x, shooter.y, 0);
      const u = clamp((shooter.actionAge - 1/60) / Math.min(.23, .4 * (s.playDuration || .9)));
      const w = u*u*(3 - 2*u);
      floor.x = b.x + (floor.x - raw.x)*w;
      floor.y = base.y + (floor.y - base.y)*w;
    }
    const shadow = b.scale * Math.max(0.35, 1 - s.ballZ * 0.13);
    oval(c, player ? b.x : floor.x, floor.y, 11 * shadow, 3.4 * shadow, '#150F236B');
    if (this.bounce) {
      const f = this.bounce.age / 0.18;
      const p = cam.project(this.bounce.x, this.bounce.y, 0);
      c.save();
      c.translate(p.x, p.y);
      if (this.bounce.pass) {
        const spread = .72 + .55 * (1 - (1 - f) ** 3);
        c.scale(p.scale * spread, p.scale * (.8 + .3 * f));
        c.globalAlpha *= .84 * (1 - f) ** 1.4;
        shape(c, 'M-18 0Q-19 -4 -8 -4Q-24 1 -5 4Q-14 4 -18 0ZM6 4Q24 0 9 -4Q20 -3 18 1Q16 4 6 4Z', paper, .75, edge);
        shape(c, 'M-11 -2L-23 -6L-15 -1ZM-8 -4L-14 -11L-12 -4ZM12 -2L23 -7L16 -1ZM9 -4L13 -10L12 -4Z', paper, .8, edge);
      } else {
        c.scale(p.scale * (0.55 + f * 0.6), p.scale * 0.62);
        c.globalAlpha *= (1 - f) * 0.2;
        shape(c, 'M-18 0Q-24 -6 -7 -6Q-16 -4 -13 -1L-8 3Q-13 3 -18 0ZM9 4Q22 -1 12 -5Q30 0 9 4ZM-8 5L5 4L-1 7Z', paper, 0.55, edge);
      }
      c.restore();
    }
    if (!attached(s)) {
      // A far-side throw briefly passes behind the throwing shoulder.
      // Other players can still trigger the locator during this release.
      const age = s.playElapsed ?? -1;
      const ignoredThrower = this.flight?.grip?.high && s.phase === PlayPhase.Pass &&
        age >= 0 && age < .1 && farBaseball(cam, s.players[s.owner], s)
        ? s.owner : undefined;
      // A back-facing receiver hides the incoming ball against their chest.
      // Intervening defenders can still trigger the locator.
      const far = farReturn.get(cam);
      const feed = this.flight?.feed;
      const receiving = far && feed && s.phase === PlayPhase.Pass && far.live === s.live &&
        far.passer === s.owner && far.receiver === feed.receiver && far.serial === feed.catchSerial
        ? far.receiver : farWhip(cam, s)?.index ?? jumpReceiver(cam, s);
      legacyEffects.drawTrackedBall?.(c, cam, s, b, undefined, ignoredThrower ?? this.farBounce(cam,s)?.index ?? this.whipShoulder(cam, s)?.index ??
        minaReceiver(cam, s, b)?.index ?? receiving);
    }
    c.restore();
  }

  drawPuffs(c: Ctx) {
    const cam = this.camera;
    if (!cam) return;
    const plants = legacyEffects.takeFootPlants?.(cam);
    if (plants) for (const plant of plants) {
      if (plant.strength >= 0.95) this.puffs.push({ ...plant, age: 0 });
    }
    for (const p of this.puffs) {
      const t = p.age / puffLife;
      const pos = cam.project(p.x, p.y);
      const { across, depth } = viewMotion(cam, p.vx, p.vy);
      const side = Math.abs(across) > 0.45 ? Math.sign(across) : 1;
      const size = pos.scale * p.strength * (0.32 + 0.26 * Math.sqrt(t));
      c.save();
      c.translate(pos.x - across * pos.scale * t * 2, pos.y - depth * pos.scale * t);
      c.scale(size * side, size);
      c.rotate(clamp(depth * 0.085, -0.45, 0.45));
      c.globalAlpha *= 0.24 * (1 - t);
      c.lineJoin = 'round';
      shape(c, 'M2 -1L-12 5L-9 2L-26 6Q-36 5 -32 1C-41 -1 -36 -9 -31 -8C-35 -17 -20 -16 -22 -8Q-16 -10 -15 -4Q-10 -6 -10 -2L-3 -4L-7 -1Z', '#F4E7CB', 0.55, edge);
      shape(c, 'M-1 0L-18 4L-15 2L-31 5Q-36 4 -31 0Q-39 -1 -34 -6Q-34 -2 -27 -3Q-29 -7 -24 -6L-22 -4Q-24 -2 -20 -3L-17 -1L-9 -2L-12 0Z', '#BAA78F');
      shape(c, 'M-28 -12Q-22 -13 -23 -9Q-26 -12 -28 -10ZM-23 1L-15 -1L-17 1Z', '#FFFBED');
      c.translate(-5 * t, -7 * t);
      shape(c, 'M-40 -8C-46 -8 -43 -14 -40 -12Q-37 -13 -37 -10Q-35 -7 -40 -8ZM-19 -12Q-22 -16 -17 -16Q-14 -14 -17 -11Z', '#F4E7CB', 0.55, edge);
      c.restore();
    }
  }

  drawOverlays(c: Ctx) {
    c.save();
    c.lineJoin = 'round';
    const ball = legacyEffects.takeBallOverlay?.(c);
    // A defender's arm can reveal the ball for only a drawing or two during
    // an airborne recovery. Fade just the outline at the current ball position.
    const p = this.recovery;
    let outline = 0;
    if (!ball || !p || this.clean) {
      this.lastCover = undefined;
    } else if (ball?.occluded) {
      this.lastCover = { id:p.id, index:p.index, serial:p.actionSerial, time:this.live };
    } else if (this.lastCover) {
      const prev = this.lastCover;
      if (prev.id === p.id && prev.index === p.index && prev.serial === p.actionSerial)
        outline = 1 - (this.live - prev.time) / .067;
      if (outline <= 0) this.lastCover = undefined;
    }
    if (ball && !this.clean && (ball.occluded || outline > 0)) {
      const { x, y, scale } = ball.point;
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      if (ball.occluded) {
        ballHalo(c, 11 + 4 / 2);
        oval(c, 0, 0, 11, 11, '#FF792099', 4);
      } else {
        c.globalAlpha *= outline;
        c.beginPath();
        c.arc(0, 0, 11, 0, Math.PI * 2);
      }
      c.strokeStyle = paper;
      c.lineWidth = 2;
      c.setLineDash([Math.PI * 11 / 5, Math.PI * 11 / 20]);
      c.stroke();
      if (ball.occluded) {
        c.setLineDash([]);
        c.rotate(this.spin);
        shape(c, 'M-9 0Q0 -3 9 0M0 -9Q-4 1 0 9M-6 -7Q1 0 -6 7M6 -7Q0 0 6 7', '', 1.5, '#090D16CC');
      }
      c.restore();
    }
    c.restore();
  }
}

// A running dribble may go straight to a released pass without one held pose.
const fromPalm = new WeakMap<RecoveryGrip, { id: string; serial: number }>();
interface ShortLift {
  grip: RecoveryGrip; peer: number; id: string; serial: number; elapsed: number; time: number;
  whip: boolean;
}

function markLift(g: RecoveryGrip, cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner];
  if (p?.actionId === EWebAction.Dribble && cam.getCameraMode() === '2k' &&
      !p.stun && !p.down && !p.air && !p.hold && !p.lay && !p.crossAge &&
      !s.blocked && !s.paused && !s.oop && !s.ultimate && !s.freeze &&
      s.ballZ > .82 && g.y < -26 && Math.abs(g.x) > 18)
    fromPalm.set(g, { id: p.id, serial: p.actionSerial });
}

function liftPass(cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner], q = s.players[p?.actionPartner];
  return s.phase === PlayPhase.Pass && cam.getCameraMode() === '2k' &&
    p?.actionId === EWebAction.PassChest && p.actionSpan >= .39 && p.actionSpan <= .41 &&
    (p.pose === 'OB_Pass_Chest' || p.pose === 'OB_Pass_Whip') &&
    !!(p.actionFlags & WebActionFlags.ReleasePassed) && q && q.team === p.team &&
    !q.down && !q.stun && !p.down && !p.stun && !s.blocked && !s.rimHit &&
    !s.ultimate && !s.oop && !s.freeze && !s.paused && s.message !== 'PASS TIP';
}

function releaseLift(g: RecoveryGrip | undefined, cam: CourtCamera, s: MatchState) {
  if (!g || g.owner !== s.owner || g.cam !== cam || !liftPass(cam, s)) return;
  const previous = fromPalm.get(g), p = s.players[s.owner], q = s.players[p.actionPartner];
  const t = s.playElapsed ?? 0, whip = p.pose === 'OB_Pass_Whip';
  if (!previous || previous.id !== p.id || ((p.actionSerial-previous.serial) & 65535) !== 1 ||
      t <= 0 || t > .07 || s.live-g.live < t-.001 || s.live-g.live > .075 ||
      (s.playDuration ?? 0) < .16) return;
  const face = facing(cam,p);
  if (whip ? face.depth < .33 || face.dir*g.x > 0 : face.depth > -.34 || face.dir*g.x < 0) return;
  return { grip: g, peer: q.index, id: q.id, serial: p.actionSerial, elapsed: t, time: s.live, whip };
}

function liftBall(m: ShortLift, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  const g = m.grip, p = s.players[s.owner], t = s.playElapsed ?? 0;
  if (!liftPass(cam,s) || g.cam !== cam || g.owner !== s.owner || p.id !== fromPalm.get(g)?.id ||
      p.actionPartner !== m.peer || s.players[m.peer]?.id !== m.id || p.actionSerial !== m.serial ||
      (p.pose === 'OB_Pass_Whip') !== m.whip || t < m.elapsed || t >= .1 ||
      s.live < m.time || s.live-m.time > .08 || (s.live === m.time && t !== m.elapsed)) return false;
  const root = cam.project(p.x,p.y,p.z), u = t/.1, w = 1-u*u*(3-2*u);
  const v = m.whip ? Math.min(1, t/.092) : u;
  b.x += (root.x+g.x*root.scale-b.x)*(1-v*v*(3-2*v));
  b.y += (root.y+g.y*root.scale-b.y)*w;
  // A front-facing cross-body whip travels below the retracting wrists.
  if (m.whip) b.y += Math.sin(Math.PI*u)*22*root.scale;
  m.time = s.live;
  m.elapsed = t;
  return true;
}

type PressureThrow = {
  cam: CourtCamera; mode: string; id: string; owner: number; serial: number;
  partner: number; live: number; shield: boolean;
};

// Track the actual shield and its next pass. A nearby defender alone also
// occurs on ordinary outlet passes, where the longer reach is intentional.
function pressureThrow(prev: PressureThrow | undefined, cam: CourtCamera, s: MatchState): PressureThrow | undefined {
  const p = s.players[s.owner];
  if (!p || s.blocked || s.paused || s.freeze || s.ultimate || s.oop || p.down || p.stun || s.message === 'PASS TIP') return;
  const mode = cam.getCameraMode();
  if (p.actionId === EWebAction.BallProtect && s.phase === PlayPhase.Carry) {
    return { cam, mode, id: p.id, owner: s.owner, serial: p.actionSerial, partner: -1, live: s.live, shield: true };
  }
  if (!prev || prev.cam !== cam || prev.mode !== mode || prev.id !== p.id || prev.owner !== s.owner ||
      s.live < prev.live || s.live - prev.live > .07 || p.actionId !== EWebAction.PassChest ||
      s.players[p.actionPartner]?.team !== p.team) return;
  if (prev.shield) {
    if (s.phase !== PlayPhase.Carry || ((p.actionSerial - prev.serial) & 65535) !== 1) return;
    return { ...prev, live: s.live, serial: p.actionSerial, partner: p.actionPartner, shield: false };
  }
  if (prev.partner !== p.actionPartner || prev.serial !== p.actionSerial ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass)) return;
  return { ...prev, live: s.live };
}
