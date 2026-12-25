import type { CourtCamera } from '../court'
import type { Pose } from '../cartoonRig'
import type { Arm, Joint, Balance } from './body'
import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../sim/types'
import { smoothStep as ramp } from './easing'
import { ballScale } from './ballSize'
import { armLane, lateralSocket, shieldDribble } from './dribbleSocket'
import { dribbleHandTurn, recordDribbleTurn } from './dribbleHands'
import { bodyView, dribblePlane, segment } from './playerProjection'
import { activeScreenTurn, inheritShoeKeys } from './illustratedFootwear'
import { paintedRightLeg } from './illustratedVal'
import { legContinuity } from './legContinuity'
import { inMotion } from './anticipation'
import { profiles } from '../../playerProfiles'

// Exact inches match FPassRelease::Mismatch, including the 79/72 edge.
// Court drawing scale and the coarse rig groups cannot resolve that pair.
const inches = new Map(Object.entries(profiles).map(([key,[height,,simId]]) => [simId ?? key, height]))
function highRead(height: number, opponent: PlayerState) {
  const other = inches.get(opponent.id)
  return other != null && other > 0 && other <= 72 && height - other >= 8
}

type Position = { id: string; x: number; y: number }
type Sample = { time: number; court: Position[] }
export interface AttackRead {
  slot: number
  team: number
  possession?: number
  samples: Sample[]
  pressure: number
  approach: number
  engagement: number
  intent: number
  speed: number
  vx: number
  vy: number
  forward: number
  lateral: number
  charge: number
  load: number
  clear: number
  dribbling: number
}

// Step once on the actual six-player carry clock. Retain positions only, since
// the replay buffer can reuse its state and a crossover can report zero vx/vy.
export function readPressure(p: PlayerState, s: MatchState, old?: AttackRead): AttackRead | undefined {
  if (p.index !== s.owner || s.phase !== PlayPhase.Carry || p.team !== s.team ||
      s.stop || s.oop || s.ultimate || s.blocked || p.down || p.stun || p.air || p.z > .04) return
  const now = s.live, slot = p.index
  const previous = old?.samples.at(-1)
  if (!previous || previous.court[slot]?.id !== p.id || old?.slot !== slot ||
      old.team !== p.team || old.possession !== s.possessionId ||
      now < previous.time || now - previous.time > .105) old = undefined
  if (old && (now === previous!.time || s.paused || s.freeze)) return old
  const dt = old ? now - previous!.time : 1 / 60
  // At 60 Hz this spans three intervals. Keep the oldest sample just inside
  // the trailing window. Slower feeds use their actual elapsed time.
  const samples = old?.samples.filter((r, j, all) => now - r.time <= .052 || j === all.length - 1) ?? []
  const prior = samples[0]
  const hz = prior ? 1 / (now - prior.time) : 0
  const start = prior?.court[slot]
  const vx = start ? (p.x - start.x) * hz : 0
  const vy = start ? (p.y - start.y) * hz : 0
  const speed = Math.hypot(vx, vy)
  const forward = vx * p.faceX + vy * p.faceY
  const lateral = vy * p.faceX - vx * p.faceY
  samples.push({ time: now, court: s.players.map(({id, x, y}) => ({id, x, y})) })

  // A high outlet is available over a smaller defender. Leave genuine
  // plants and protected holds with their own movement and ball handlers.
  const height = p.actionId === Action.Dribble && !p.crossAge && !p.hold && !p.lay
    ? inches.get(p.id) ?? 0 : 0
  const travel = ramp(.45, 1.8, speed) * ramp(.05, .65, forward)
  let pressure = 0, drive = 0, nearby = 0
  for (const q of s.players) {
    if (q.team === p.team || q.down || q.stun) continue
    const dx = p.x - q.x, dy = p.y - q.y, gap = Math.max(.01, Math.hypot(dx, dy))
    const fx = dx / gap, fy = dy / gap
    const was = prior?.court[q.index]
    // Compare each defender to their own earlier position. The nearest
    // opponent can change on the very step when the help defender arrives.
    const inward = was?.id === q.id ? ((q.x - was.x) * fx + (q.y - was.y) * fy) * hz : 0
    const toward = -vx * fx - vy * fy
    // A guard has to be in front of the carrier. On a forward drive they
    // also have to be ahead of the lane, even while the chest scans sideways.
    // Fade the threat before reaching the hip. A second guard can still help.
    const ahead = -p.faceX * fx - p.faceY * fy
    const along = toward / Math.max(.01, speed)
    const lane = ramp(.14, .66, ahead + Math.min(0, along - ahead) * travel)
    if (!lane || (height >= 79 && highRead(height, q))) continue
    const faces = ramp(.05, .84, q.faceX * fx + q.faceY * fy)
    const targeted = q.actionId === Action.Closeout && q.actionPartner === slot
    const tight = Math.max(ramp(1.64, .94, gap), faces * ramp(2.54, 1.68, gap))
    const closing = Math.max(0, inward + Math.min(0, toward))
    const pursuit = faces * ramp(.18, 1.45, closing) * ramp(2.61, 1.95, gap - .245 * closing)
    const commit = targeted ? ramp(4.05, 3.08, gap) * ramp(-.12, .95, inward) * (.35 + .65 * faces) : 0
    pressure = Math.max(pressure, lane * Math.max(tight, pursuit, commit))
    const range = lane * ramp(4.15, 2.55, gap)
    nearby = Math.max(nearby, range)
    drive = Math.max(drive, range * ramp(.3, 1.55, toward))
  }

  const move = p.actionId
  const trained = p.crossAge > 0 || move === Action.BallProtect ||
    (move >= Action.Crossover_L && move <= Action.Hesitation)
  const moving = old && old.samples.length > 1 ? old : undefined
  // Subtract court velocities before projecting. Looking across the floor
  // during an unchanged straight run isn't a plant or a change of direction.
  const dx = vx - (moving?.vx ?? vx), dy = vy - (moving?.vy ?? vy)
  const brake = Math.min(0, dx * p.faceX + dy * p.faceY)
  const slide = dy * p.faceX - dx * p.faceY
  const turn = Math.hypot(brake, slide) / dt
  // During a cut, signed lateral velocity passes through zero while the
  // acceleration and prior load remain high. A real stop loses both cues.
  const sideBrake = Math.abs(slide) / dt
  const cut = Math.max(ramp(3.6, 12, turn), ramp(2.8, 6.6, sideBrake)) *
    Math.max(old?.charge ?? 0, ramp(.12, 1.18, speed))
  // A forward jog already has a running lean. A defender in its path,
  // a lateral probe in range or a genuine plant supplies the extra load.
  const probe = nearby * ramp(.72, 2.4, Math.abs(lateral))
  const intent = trained ? 1 : Math.max(drive, cut, probe)
  // Release only after a real opening. Retain a reversal through the zero
  // crossing. A settled, open standstill loses the remaining brake promptly.
  const clear = pressure < .07 ? (old?.clear ?? 0) + dt : 0
  const target = Math.max(intent, pressure)
  const prev = old?.charge ?? 0
  const fall = .255 - (trained ? 0 : .065 * ramp(.10, .21, clear) * ramp(.92, .4, speed))
  // A defender rocking around the edge of the drive must not pump the
  // torso each tick. Dampen only the small corrections inside that band.
  // Entry, a full opening, a real plant and authored moves keep their timing.
  const settle = (from: number, to: number) => {
    if (trained || cut > .1 || to <= .01 || to >= .99) return to
    const delta = to - from
    return to - delta * (1 - ramp(.08, .28, Math.abs(delta))) * Math.exp(-dt / .065)
  }
  const charge = Math.max(prev - dt / fall, Math.min(prev + dt / .183, settle(prev, target)))
  const load = ramp(0, 1, charge)
  // Leave the lane over a step. One defender passing the hip or turning
  // away cannot unload an already committed sprint on the next tick.
  const last = old?.engagement ?? 0
  const engagement = Math.max(last - dt / .18, Math.min(last + dt / .12, settle(last, Math.max(pressure, drive))))
  // A body brace interrupts the run without releasing the live dribble.
  // Other reactions retain an existing entry, never create one.
  const entered = old?.dribbling ?? 0
  const dribbling = !p.crossAge && (move === Action.Dribble || shieldDribble(p))
    ? entered + dt : move === Action.BallProtect ? entered : 0
  return {slot, team:p.team, possession:s.possessionId, samples, pressure, approach:drive, intent, speed,
    vx, vy, forward, lateral, charge, load, clear, dribbling, engagement}
}

type Loaded = Pose & { attackLoad?: number; pressure?: number; pressureExit?: number }
const reads = new WeakMap<CourtCamera, AttackRead>()
const nativeStride = new WeakMap<Pose, Pose>()
type Fold = {
  id: string; slot: number; team: number; possession?: number; mode: string; at: number; live: number
  dir: number; hip: number; lean: number; tilt: number; ribs: number; roll: number; height: number
  serial?: number; partner?: number
  facing?: number; opening?: number
}
const folds = new WeakMap<CourtCamera, Fold>()

// Live input has no future tape. Only a witnessed grounded throw, directly
// after this carrier's loaded dribble, can finish the remaining torso motion.
// Nothing here anticipates a decision, selects a grip, or reschedules a pass.
function passExit(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Loaded | undefined {
  const f = folds.get(cam)
  if (!f) return
  const dt = s.live - f.live, age = s.live - f.at
  const valid = p.actionId === Action.PassChest && p.index === f.slot && p.id === f.id &&
    p.team === f.team && p.team === s.team && s.possessionId === f.possession &&
    cam.getCameraMode() === f.mode && dt >= 0 && dt <= .052 && age > 0 && age < .14 &&
    p.actionPartner !== p.index && s.players[p.actionPartner]?.team === p.team &&
    (f.serial == null ? p.actionAge <= dt + .006 : p.actionSerial === f.serial && p.actionPartner === f.partner) &&
    (s.phase === PlayPhase.Pass && a.action === 'pass' || s.phase === PlayPhase.Carry && a.action === 'gather') &&
    !s.paused && a.illustrated && !p.crossAge && !p.air && p.z <= .04 && !p.down && !p.stun && !s.stop &&
    !s.ultimate && !s.blocked && !s.oop && !s.freeze && !a.liveGather && !a.outletArms
  if (!valid) { folds.delete(cam); return }
  f.live = s.live
  f.serial = p.actionSerial
  f.partner = p.actionPartner
  const w = 1 - ramp(0, .14, age)
  const turn = f.dir * a.dir * w
  const spine = a.spine ?? { ribs:0, chest:0, roll:0 }
  const q: Loaded = {
    ...a, density:0, pressureExit:w, hip:a.hip + Math.min(f.hip*w, Math.max(0, -33.6-a.hip)),
    lean:a.lean + turn*f.lean, tilt:a.tilt + turn*f.tilt,
    spine:{ ...spine, height:(spine.height ?? 1) * (1 + w*f.height),
      ribs:spine.ribs + turn*f.ribs, roll:spine.roll + turn*f.roll },
  }
  nativeStride.set(q,a)
  inheritShoeKeys(q,a)
  return q
}

// Feed the unchanged gait into both the floor and sprite solves. Even an
// unchanged ankle can pitch the instep differently if the continuity pass
// solves its knee against the lower hip. Only the painted hip should fold.
export const loadedLegs: typeof legContinuity = (cam,p,s,a,sole,steps,turns) => {
  const from = nativeStride.get(a)
  const lower = legContinuity(cam,p,s,from ?? a,sole,steps,turns)
  if (!from || !lower) return lower
  const pose = { ...lower, hip:lower.hip + (a.hip - from.hip), lean:a.lean, tilt:a.tilt, spine:a.spine }
  inheritShoeKeys(pose,lower)
  const side = paintedRightLeg.get(lower)
  if (side != null) paintedRightLeg.set(pose,side)
  return pose
}

// Pass the composed dribble after the turnover, catch and hand solvers.
// Read history through cross, hesitation and protection, but only turn an
// ongoing bounce into a new drawing. Preserve the authored switch and grip.
export function attackLoad(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    joint: Joint, balance: Balance): Loaded | undefined {
  if (p.index !== s.owner) {
    if (folds.get(cam)?.slot === p.index) folds.delete(cam)
    if (reads.get(cam)?.slot === p.index) reads.delete(cam)
    return
  }
  const prior = reads.get(cam)
  const read = readPressure(p, s, prior)
  if (read) reads.set(cam, read)
  else reads.delete(cam)
  if (p.actionId !== Action.Dribble && !shieldDribble(p)) return passExit(cam,p,s,a)
  const held = folds.get(cam)
  folds.delete(cam)
  if (!read || a.action !== 'dribble' || p.crossAge ||
      !a.illustrated || a.special || a.wrapAge != null || a.grip || a.liveGather ||
      a.nearPickup || a.runCatch != null || p.hold || p.lay || !a.dribbleSide ||
      a.ballX == null || a.ballY == null || a.hip >= -33.6) return
  const stride = a, dribbleSide = a.dribbleSide
  // Once both speed readings settle, remove only the standing dribble's
  // vertical pulse. Retain the stop, turn and recovery carried by the gait.
  const planted = ramp(1.25, .35, Math.max(read.speed, Math.hypot(p.vx, p.vy))) *
    ramp(.018, .128, read.dribbling)
  if (planted > 0) {
    const returnDip = planted * ramp(1.02, .12, s.ballZ)
    const lean = .084 * returnDip
    a = { ...stride, hip:stride.hip - 1.35*returnDip, lean:stride.lean - lean,
      tilt:stride.tilt + .53*lean + .025*returnDip, density:0 }
    recordDribbleTurn(a, dribbleHandTurn(stride))
    inheritShoeKeys(a,stride)
    nativeStride.set(a,stride)
    if (activeScreenTurn.has(stride)) activeScreenTurn.add(a)
  }
  const steady = a === stride ? undefined : a
  if (read.load <= 0) return steady

  // A serial changes on an ordinary floor strike, too. Only the real next
  // action can soften the boundary with the next authored drawing.
  const change = inMotion(s, p.index)?.different
  const passing = change && (change.action === Action.PassChest || change.action === Action.PassBounce ||
    change.action === Action.PassLob || change.action === Action.JumpPass)
  const exit = change && change.action !== Action.BallProtect && change.action !== Action.Dribble
    ? ramp(.045, passing ? .165 : .145, change.until) : 1
  // Let the guard return before the hips finish rising. Otherwise the arc
  // solver carries a defensive palm into the first throwing drawing.
  const guard = passing ? ramp(.082, .165, change.until) : 1
  const entry = ramp(.018, .128, read.dribbling)
  const drive = ramp(1.6, 4.8, read.speed)
  // Hold the lower stance into a contested lane. Preserve the long, open
  // sprint and let the shoes keep their own pressure and recovery cycle.
  const strength = read.load * entry * exit * (1 - drive * (1 - .78 * read.engagement))
  if (strength < .001) return steady
  const size = a.scale / cam.project(p.x, p.y, p.z).scale
  const axes = bodyView(cam, p, a.dir, size, 22 - a.hip)
  if (!axes) return

  // The hip stays loaded as the hand returns. Let the wrist keep its own
  // clock. Approach a target depth instead of adding a second squat.
  const dip = (1 - planted) * ramp(1.02, .15, s.ballZ)
  const target = -34.35 + .75 * dip - 1.5 * drive
  const sink = Math.min(7.7, Math.max(0, target - a.hip)) * strength
  if (sink < .015) return steady
  const amount = strength * ramp(0, 3.4, target - a.hip)
  const across = Math.max(-1, Math.min(1, axes.f[0]))
  const depth = 1 - across * across
  const pitch = (.52 + .045 * dip - .115 * drive) * across
  const lean = a.lean + amount * Math.min(.355, Math.max(-.355, pitch - a.lean))
  const spine = a.spine ?? { ribs:0, chest:0, roll:0 }
  const lane = lateralSocket(p, s)
  const q: Loaded = {
    ...a, density:0, hip:a.hip + sink, lean, tilt:a.tilt - .43 * (lean - a.lean),
    spine:{ ...spine, height:(spine.height ?? 1) * (1 - .092 * depth * amount),
      ribs:spine.ribs - .55 * amount * across, roll:spine.roll + .025 * amount * across },
    attackLoad:read.load, pressure:read.pressure,
  }

  // No new limb arrays for the legs. Keep every plant, roll, tread marker
  // and camera-specific knee projection on its original leg and shoe frame.
  // Keep the single anatomical slot exchange selected by the bounce solver.
  recordDribbleTurn(q, dribbleHandTurn(a))
  inheritShoeKeys(q, a)
  nativeStride.set(q, stride)
  if (activeScreenTurn.has(a)) activeScreenTurn.add(q)
  // Read the turn in this camera's frame. A still chest does not raise
  // its guard on every bounce. Ignore a different carry, view or action.
  const facing = p.actionId === Action.Dribble && !a.shotPocket ? axes.f[2] : undefined
  const dt = held ? s.live - held.live : 0
  const same = held && held.facing != null && held.serial == null && held.id === p.id &&
    held.slot === p.index && held.team === p.team && held.possession === s.possessionId &&
    held.mode === cam.getCameraMode() && held.dir === a.dir && dt >= 0 && dt <= .052
  const opening = same && facing != null
    ? dt ? (held.facing! - facing) / dt : held.opening ?? 0
    : 0
  const sleeve = a.dribbleShoulder
  if (sleeve?.guard != null) {
    // Leave a running swing and the unsettled rising hand to their
    // original reach. At the floor the receiving lane is still open.
    const settled = p.actionPhase < .5 ? ramp(.65,.94,Math.abs(lane) / .36) : 1
    const weight = sleeve.weight * amount * guard * ramp(.1,.75,read.engagement) *
      ramp(2.5,1.6,read.speed) * settled
    q.dribbleShoulder = { ...sleeve, weight }
  }
  const guarding = ramp(.08, .32, lane * armLane(dribbleSide, a))
  const fit = (side: -1 | 1, source: Arm) => {
    const arm = Object.assign([...source] as Arm, source)
    const [sx,sy] = joint(q, side*8.6, -22)
    const [ox,oy] = joint(a, side*8.6, -22)
    const dx = sx - ox, dy = sy - oy
    if (side === a.dribbleSide) {
      // Bias the elbow along the original forearm near the crown. Taking
      // the whole shoulder delta would swivel the fingertip off the seam.
      const vx = source[2] - source[0], vy = source[3] - source[1]
      const length = Math.max(1, Math.hypot(vx,vy))
      const along = Math.min(Math.max(0, length - 6), .5 * (dx*vx + dy*vy) / length)
      const contact = ramp(15,8,Math.hypot(source[2] - a.ballX!, source[3] - a.ballY!))
      arm[0] += .53 * dx * (1-contact) + along * vx / length * contact
      arm[1] += .53 * dy * (1-contact) + along * vy / length * contact
      // speedPush limited the wrist against the upright shoulder. Spend
      // only the reach restored by this lean, at the returning crown.
      if (a.transfer && a.outletArms && p.actionId === Action.Dribble && guarding > 0) {
        const bx = a.ballX! - source[2], by = a.ballY! - source[3]
        const gap = Math.hypot(bx, by)
        const radius = 11 * ballScale / size
        const before = Math.hypot(source[2] - ox, source[3] - oy)
        const room = before - Math.hypot(source[2] - sx, source[3] - sy)
        if (gap > radius + 1 && by > 0 && room > 0) {
          const crest = ramp(.29,.38,Math.min(p.actionPhase, 1 - p.actionPhase))
          const catchUp = ramp(23,26.5,before) * ramp(.72,.97,s.ballZ) * guarding * guard *
            crest * ramp(0,.5,by / gap) * Math.min(room, gap - radius - 1) / gap
          arm[0] += .47 * bx * catchUp
          arm[1] += .47 * by * catchUp
          arm[2] += bx * catchUp
          arm[3] += by * catchUp
        }
      }
    } else {
      arm[0] += .53 * dx
      arm[1] += .53 * dy
    }
    // Either palm may meet the next bounce at a transfer. Only the free
    // hand guards, and only once the physical side is unambiguous.
    if (side !== a.dribbleSide && guarding > 0) {
      const hand = armLane(side, a)
      const profile = ramp(.66,.96,Math.abs(across))
      // A braking arm trails the chest. Open laterally toward a
      // defender with the palm below the elbow, away from the collar.
      const cover = read.engagement
      const crown = dribblePlane(axes, Math.sign(lane), 1)
      // At a slow turn into the rear view, the far ball lane can sweep
      // across a near wrist in two drawings. Estimate where this bounce
      // will be when that lane passes the ribs. Keep a real catch free.
      let bow = 0
      if (opening > .5 && p.actionSpan > 0 && profile > 0 && axes.side[2]*hand > 0) {
        const depth = axes.f[2]
        const arrival = p.actionPhase + (depth + .15) / Math.max(.1, opening * p.actionSpan)
        const flight = arrival - Math.round(arrival)
        const air = ramp(-.23,-.215,flight) * ramp(.19,.12,flight) *
          ramp(.4,.31,Math.min(p.actionPhase, 1 - p.actionPhase))
        bow = air * ramp(.5,2,opening) * ramp(.6,.8,cover) * ramp(2.5,1.6,read.speed) *
          ramp(0,.7,axes.side[2]*hand) * ramp(.4,.25,-depth) * ramp(.16,-.025,depth)
      }
      const reach = profile * (ramp(18, 6, crown.x) * (1 - bow) + ramp(.09,.31,-axes.f[2]) * bow)
      const far = profile * ramp(0,.7,-axes.side[2]*hand)
      const upper = segment(axes, -.58 + .34*cover + .9*reach, -.76 - .1*far, (.34 + .38*cover)*hand, 14.1)
      // If the near hand owns a forward pocket, park the far
      // forearm behind it through the bounce. A crossing stays free.
      const trail = far * ramp(16,22,crown.x)
      const fore = segment(axes, .27 + .61*reach - .72*trail, -.91 + .16*cover - .28*far, (.32 + .23*cover)*hand, 11.5)
      const ex = sx + upper[0], ey = sy + upper[1]
      const tx = ex + fore[0], ty = ey + fore[1]
      // Reserve the entire returning lane for the ball. A free hand cannot
      // reach into that lane at the floor and retract every time it rises.
      // Carry the old guard with its moving shoulder before aiming
      // the wrist. Both arms must be free for the approaching exchange.
      const follow = guarding * guard
      arm[0] += .47 * dx * follow
      arm[1] += .47 * dy * follow
      arm[2] += dx * follow
      arm[3] += dy * follow
      const w = amount * follow * (.86 - .32 * drive)
      arm[0] += (ex - arm[0]) * w
      arm[1] += (ey - arm[1]) * w
      arm[2] += (tx - arm[2]) * w
      arm[3] += (ty - arm[3]) * w
      // A turning wrist can cross the far pocket while the jersey is
      // still rotating. Guard over the entire lane through the return.
      if (profile > 0 && arm[3] > sy + 8) {
        const height = Math.max(0, Math.min(1, (s.ballZ - .12) / .9))
        const laneX = a.ballX! + crown.x - dribblePlane(axes, lane/.36, height).x
        // Carry the near forearm around the ribs before the ball arrives.
        // A high descending ball needs the fingers open ahead of the elbow.
        const offset = laneX - sx
        const around = ramp(31,10,offset) * ramp(-22,10,offset) * ramp(-12,-6,offset)
        const overlap = ramp(18, 7, Math.abs(arm[2] - laneX))
        const cross = (overlap * (1 - bow) + around * bow) * profile * amount * follow
        const lift = cross * ramp(8, 19, arm[3] - sy) * (arm[3] - sy - 8)
        const high = ramp(24,17,a.ballY! - sy)
        const up = ramp(31,16,a.ballY! - sy)
        arm[0] += (-.25 + .46*high*ramp(19,12,offset)) * lift * bow
        arm[1] -= (.5*(1 - bow) + (.2 + .05*high)*bow) * lift
        arm[2] += .49*up*ramp(29,13,offset) * lift * bow
        arm[3] -= lift * (1 - bow + (.64 + .37*up + .19*high)*bow)
      }
    }
    // During a descending transfer, leave space above the departing
    // fingertips until the receiving hand enters the middle of the lane.
    if (side === q.dribbleShoulder?.guard && side !== a.dribbleSide) {
      const offset = Math.abs(lane)
      const radius = 11 * ballScale / size
      const space = ramp(.04,.13,offset) * ramp(.27,.18,offset) * ramp(.67,.79,p.actionPhase) *
        q.dribbleShoulder.weight * radius
      // The free wrist can cut through the falling ball as a fast turn
      // opens into a running swing. Lift only while their lanes overlap.
      const crossing = ramp(1.6,2.5,read.speed) * ramp(.5,2,opening) * ramp(.05,.32,guarding) *
        ramp(1.8*radius,.9*radius,Math.abs(arm[2] - a.ballX!))
      const lift = space * (.4 + .8*ramp(.5,0,guarding) + 2*crossing)
      arm[0] += .44*space
      arm[1] -= .71*lift
      arm[2] += .62*space
      arm[3] -= lift
    }
    balance(arm,sx,sy,arm[2],arm[3],18)
    return arm
  }
  q.front = fit(-1, a.front)
  q.rear = fit(1, a.rear)
  if (!change) folds.set(cam, {
    slot:p.index, id:p.id, team:p.team, possession:s.possessionId, mode:cam.getCameraMode(),
    facing, opening, at:s.live, live:s.live, dir:a.dir, hip:sink, lean:lean-a.lean, tilt:q.tilt-a.tilt,
    height:-.092*depth*amount, ribs:-.55*amount*across, roll:.025*amount*across,
  })
  return q
}
