import { EWebAction as Action, PlayPhase, WebActionFlags as Flags, type PlayerState, type MatchState } from '../../sim/types'
import type { Pose, ContactLayers } from '../cartoonRig'
import type { CourtCamera } from '../court'
import type { Arm, Leg, Point } from './body'
import { carryOutletFeet } from './illustratedFootwear'
import { bindGrip } from './ball'
interface Draw { pose: Pose; grip?: Point; moved: boolean; contact: ContactLayers }
interface Start {
  gapAt: number; index: number; id: string; mode: string; at: number; pose: Pose; serial: number
  turn?: { peer: number; mirror: number; at: number; age: number; released: boolean; u: number; draw?: Draw }
}
const starts = new WeakMap<CourtCamera, Start>()
// Match.h JumpPassReleaseS. The flag and Carry/Pass transition, not this
// duration, decide whether a wrist is allowed to affect the game ball.
const release = .10
export function airborneOutlet(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState,
  joint: (a: Pose, x: number, y: number) => Point,
  balanceJoint: (a: Arm, sx: number, sy: number, x: number, y: number, limit: number) => void,
  balancePose: (a: Pose, p: PlayerState, armsOnly?: boolean) => void): Draw | undefined {
  const mode = cam.getCameraMode()
  const carry = s.phase === PlayPhase.Carry
  const released = !!(p.actionFlags & Flags.ReleasePassed)
  if (p.id === 'soraia_vance' && p.actionId === Action.Floater && s.owner === p.index && carry && a.grip && p.z > .14 && a.grip[1] < -81 && a.grip[0] > 8 && !s.ultimate && !p.down && !p.stun) {
    const last = starts.get(cam)
    const valid = last && last.serial === p.actionSerial && last.index === p.index && last.mode === mode && s.live >= last.at
    const gapAt = valid ? (s.live - last.at > .048 ? s.live : last.gapAt) : -Infinity
    starts.set(cam, {
      gapAt, index: p.index, id: p.id, mode, at: s.live, serial: p.actionSerial,
      pose: { ...a, sprite: undefined, front: [...a.front], rear: [...a.rear], left: [...a.left], right: [...a.right] }
    })
    return
  }
  const memo = starts.get(cam)
  if (!memo || p.index !== memo.index) return
  const stop = () => { starts.delete(cam); return undefined }
  const peer = s.players[p.actionPartner], age = p.actionAge
  if (p.actionId !== Action.JumpPass || p.id !== memo.id || mode !== memo.mode || p.index !== s.owner ||
    ((p.actionSerial - memo.serial) & 65535) !== 1 || !(p.actionFlags & Flags.Airborne) ||
    s.live <= memo.at || s.live - memo.at > .21 || age < 0 || age > release + .037 || p.z < .2 || p.down || p.stun || s.ultimate ||
    !peer || peer.team !== p.team || peer.index === p.index || s.blocked ||
    !(carry && !released || released && s.phase === PlayPhase.Pass)) return stop()
  const prev = memo.pose, near = mode === 'sideline'
  if (!memo.turn) {
    if (!carry || s.live - memo.at > .07 || age > .07) return stop()
    const dx = (cam.project(peer.x, peer.y, 0).x - cam.project(p.x, p.y, 0).x) / a.scale
    if (!Number.isFinite(dx) || Math.abs(dx) < 12 || Math.sign(dx) * prev.dir !== (near ? -1 : 1)) return stop()
    memo.turn = { mirror: Math.sign(dx) * (near ? 1 : -1), peer: p.actionPartner, at: s.live, age, released, u: 0 }
  }
  const t = memo.turn, mirror = t.mirror
  if (t.peer !== p.actionPartner || t.at > s.live || age < t.age || t.released && !released ||
    Math.abs((s.live - t.at) - (age - t.age)) > .002) return stop()
  if (t.draw && t.at === s.live && t.released === released) {
    if (carry && t.draw.grip) bindGrip(cam, p, t.draw.pose, t.draw.grip)
    return { ...t.draw, moved: false }
  }
  const old = t.draw?.pose
  const gap = s.live - (old ? t.at : memo.at)
  if (!carry && a.tick !== old?.tick) return stop()
  let u = carry ? Math.min(1, 1.15 * age / release) : 1
  // Use only a long gap already observed on this floater. The bound
  // expires shortly after recovery, and never transfers ownership.
  const recovering = s.live - memo.gapAt < .095 && gap > .024
  if ((gap > .048 || recovering) && carry) {
    if (!old) u = age < .023 ? (near ? .32 : .27) : (near ? .64 : .71)
    else u = Math.min(Math.max(u, near ? .64 : .71), t.u + (near ? .53 : .56))
  }
  u = Math.max(u, t.u)
  // Hold the torso and both shoe layers for the original 15 Hz drawing.
  // Only the projected origin, scale, hands and socket move between ticks.
  const held = old?.tick === a.tick
  const pose: Pose = held ? old! : { ...prev, outletArms: true, tick: a.tick, density: 0, sprite: old?.sprite }
  pose.x = a.x; pose.y = a.y; pose.scale = a.scale
  let grip: Point
  const seq = (l: number[]) => { const i = Math.min(4, Math.floor(u * 5)); return l[i] + (l[i + 1] - l[i]) * (u * 5 - i) }
  if (!held) {
    if (near) {
      pose.view = u < .35 ? prev.view : 'front'
      pose.dir = ((u < .55 ? -1 : 1) * mirror) as -1 | 1
      pose.lean = prev.lean * pose.dir * prev.dir * (1 - u)
      pose.twist = prev.twist * (1 - u) + u
    }
    if (!near && u > .55) { pose.view = 'side'; pose.lean = a.lean; pose.twist = a.twist }
    const D = pose.dir
    const blend = near ? u : u * u * (3 - 2 * u)
    pose.hip = prev.hip + (a.hip - prev.hip) * blend
    for (const side of [-1, 1]) {
      const leg = side === 1 ? 'right' : 'left'
      const old = prev.dir === D ? prev[leg] : prev[side === 1 ? 'left' : 'right']
      const cur = side === 1 ? a.right : a.left
      pose[leg] = old.map((q, j) => { const from = (j === 0 || j === 2 || j === 4) ? q * prev.dir * D : q; return from + blend * (cur[j] - from) }) as Leg
    }
    pose.profile = u < .5 ? prev.profile : a.profile
    carryOutletFeet(pose, prev, a, blend)
    if (!near) pose.left[2] -= 8 * blend
    balancePose(pose, p)
  }
  const D = pose.dir
  // The ball crosses the forehead between the third and fourth keys.
  // In the trailing camera swap the reaching hand with the view change.
  const x = near ? seq([-25, -16, -3, 11, 24, 34]) : seq([-26, -22, -14, -16, -29, -40])
  const y = near ? seq([-98, -97, -96, -92, -82, -71]) : seq([-99, -98, -96, -92, -82, -71])
  const right = near ? u < .5 : pose.view !== 'back'
  const solve = (isRight: boolean, wx: number, wy: number) => {
    const side = (isRight === (pose.view === 'back') ? 1 : -1) * D * mirror
    const [sx, sy] = joint(pose, side * 8.6, -22), dx = wx * D * mirror - sx, dy = wy - sy
    const distance = Math.hypot(dx, dy) || 1, len = Math.min(33.5, distance), nx = dx / distance, ny = dy / distance
    const pole = near ? (isRight ? seq([1, 1, .88, .82, .57, .04]) : -1) : (isRight === (pose.view !== 'back') ? 1 : -1)
    const bend = Math.min(13, Math.sqrt(17 * 17 - len * len * .25)) * pole * D * mirror
    const ex = sx + nx * len * .5 + ny * bend, ey = sy + ny * len * .5 - nx * bend
    const arm: Arm = [ex, ey, sx + nx * len, sy + ny * len, 'open', 0]
    if (!near) {
      const k = u < .5 ? isRight : !isRight
      const cx = k ? seq([26, 23, 4, 3, 16, 19]) : seq([-23, -20, -8, -10, -18, -21])
      const cy = k ? seq([-59, -69, -76, -73, -72, -65]) : seq([-75, -75, -80, -77, -65, -59])
      arm[0] = cx * D * mirror; arm[1] = cy; balanceJoint(arm, sx, sy, arm[2], arm[3], 17)
    }
    pose[side === 1 ? 'rear' : 'front'] = arm; return arm
  }
  const offx = near ? seq([-3, -5, -7, 5, 5, 6]) : -5
  const l = solve(right, x - offx, y + 6)
  grip = [l[2] + D * offx * mirror, l[3] - 6]
  if (!near) solve(!right, seq([26, 13, -6, -5, 3, 6]), seq([-77, -83, -89, -84, -73, -66]))
  if (near) solve(!right, seq([26, 18, 7, 3, 13, 18]), seq([-77, -82, -85, -84, -68, -59]))
  t.at = s.live; t.age = age; t.released = released; t.u = u
  if (carry) bindGrip(cam, p, pose, grip)
  t.draw = { pose, moved: true, contact: t.draw?.contact ?? {}, grip: carry ? grip : undefined }
  return t.draw
}
