import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../../sim/types';
import type { Pose } from '../../cartoonRig';
import type { CourtCamera, ProjectedPoint } from '../../court';
import type { Arm, Point } from '../body';
import { attached, ballPoint, bindGrip } from '../ball';

// The pickup is visual only. Restore the authored socket for the outgoing flight.
export const authoredPocket = new WeakMap<ProjectedPoint, ProjectedPoint>();


// Only mark the confirmed rear-facing right-hand pickup, never a generic pass.
export const backWhip = new WeakSet<ProjectedPoint>();

interface Pocket {
  owner: number; live: number; mode: string; dir: number
  x: number; y: number; front: Arm; rear: Arm
  shieldGuide?: Arm
  dribble?: number; highSerial?: number; highWhip?: boolean; lowEnd?: boolean
  serial?: number; partner?: number; age?: number; drawn?: Pose; launch?: ReturnType<typeof ballPoint>
}
const pockets = new WeakMap<CourtCamera, Pocket>()

// The dribble solver finishes after the base pose has saved its pocket.
// Carry the painted guard arm into a high throw instead of the idle wrist.
export function keepShieldGuide(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (p.actionId !== EWebAction.BallProtect || a.view !== 'back' || a.ballX == null || a.ballX <= 24) return
  const grip = pockets.get(cam)
  if (grip && grip.live === s.live && grip.owner === p.index && grip.mode === '2k' &&
      a.dir === grip.dir && grip.x * a.dir > 24 && grip.y < -32) {
    grip.shieldGuide = [...a.front]
  }
}

export function liftPocket(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  isDelivery: (id: EWebAction) => boolean, joint: (pose: Pose, x: number, y: number) => Point,
  balanceJoint: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void): Pose | undefined {
  let last = pockets.get(cam)
  if (p.index !== s.owner) {
    if (last?.owner === p.index) pockets.delete(cam)
    return
  }
  pockets.delete(cam)
  if (s.phase !== PlayPhase.Carry || s.ultimate || s.oop || p.down || p.stun ||
      s.message === 'PASS TIP' || !attached(s)) return
  const mode = cam.getCameraMode()
  if (!isDelivery(p.actionId)) {
    const b = ballPoint(cam,s)
    const x = (b.x-a.x)/a.scale, y = (b.y-a.y)/a.scale
    // A one-sample dribble after an idle pose can still report a late cycle age.
    // Require consecutive actual dribble drawings before taking the high pocket.
    const dribble = p.actionId === EWebAction.Dribble ? p.actionSerial : undefined
    const continuing = dribble !== undefined && last?.dribble === dribble &&
      last.owner === p.index && last.mode === mode && last.dir === a.dir &&
      ((s.live > last.live && s.live - last.live < .085) ||
       (s.live === last.live && last.highSerial === dribble))
    const highSerial = continuing && x * a.dir > 22 && y < -30
      ? p.actionSerial : undefined
    pockets.set(cam,{owner:p.index, live:s.live, mode, dir:a.dir, dribble, highSerial,
      x, y, front:[...a.front], rear:[...a.rear]})
    return
  }
  // A high lateral dribble can turn directly into a left-hand chest whip.
  // Preserve the existing Mina and baseball paths, including their timing.
  const rear = a.ballHand === 'right' && a.view === 'back' && !s.freeze && !p.z && !p.hold &&
    (mode === 'sideline' || mode === '2k')
  const highWhip = last?.highSerial !== undefined && ((p.actionSerial - last.highSerial) & 65535) === 1 &&
    p.pose === 'OB_Pass_Whip' && p.id !== 'mina_takahashi' && !!a.illustrated &&
    (a.ballHand === 'left' || rear) && Math.abs(p.actionSpan - .5) < .001 && !s.blocked && !s.paused
  const low = last?.dribble !== undefined && ((p.actionSerial - last.dribble) & 65535) === 1 &&
    p.actionId === EWebAction.PassBounce && p.pose === 'Pass_Bounce' && !!a.illustrated &&
    last.x * a.dir > 25 && last.y > -22 && last.y < -8 && !s.blocked && !s.freeze && !s.paused && !p.z && !p.hold
  if (last?.shieldGuide && p.pose === 'OB_Pass_Baseball' && last.serial == null) {
    if (last.dir === a.dir && a.view === 'back') last = { ...last, front: last.shieldGuide }
    else last = { ...last, shieldGuide: undefined }
  }
  // A rear-to-profile turn reverses local X and swaps the painted arm layers.
  // Keep the screen-space pocket through the same baseball windup.
  if (last && mode === '2k' && last.dir !== a.dir && p.pose === 'OB_Pass_Baseball' &&
      last.serial === p.actionSerial && last.partner === p.actionPartner &&
      last.drawn?.view === 'back' && a.view === 'side' && last.x * last.dir > 24 && last.y < -32) {
    const mirror = (arm: Arm): Arm => [-arm[0], arm[1], -arm[2], arm[3], arm[4], arm[5]]
    last = { ...last, dir: a.dir, front: mirror(last.rear), rear: mirror(last.front) }
  }
  if (last?.highWhip && !highWhip) return
  if (!last || last.owner !== p.index || last.mode !== mode || last.dir !== a.dir ||
      !low && p.actionId !== EWebAction.PassChest ||
      !low && !highWhip && !(p.pose === 'OB_Pass_Baseball' || (p.pose === 'OB_Pass_Whip' && p.id === 'mina_takahashi')) ||
      p.actionFlags & WebActionFlags.ReleasePassed || !a.grip || !a.ballHand ||
      s.players[p.actionPartner]?.team !== p.team) return
  const dt = (s.live-last.live)*60, age = p.actionAge*60
  // A second draw of the same state reuses the grip without advancing the windup.
  if (last.lowEnd) {
    if (dt !== 0 || last.serial !== p.actionSerial || last.partner !== p.actionPartner || age !== last.age) return
    pockets.set(cam, last)
    return last.drawn
  }
  if (dt === 0 && last.drawn && last.launch && last.serial === p.actionSerial &&
      last.partner === p.actionPartner && age === last.age) {
    pockets.set(cam,last)
    bindGrip(cam,p,last.drawn,last.drawn.grip)
    authoredPocket.set(ballPoint(cam,s),last.launch)
    if (rear && highWhip) backWhip.add(last.launch)
    return {...last.drawn, density:0}
  }
  if (dt <= 0 || dt > (highWhip ? 4.1 : 2.1) || age <= 0 || age > (low || highWhip ? 4.1 : 3.1)) return
  if (last.serial === undefined) {
    if (age > dt + .1) return
  } else if (last.serial !== p.actionSerial || last.partner !== p.actionPartner ||
             Math.abs(age-last.age!-dt) > .1) return
  const step = Math.round(dt)
  // With only one windup drawing keep the authored launch socket.
  if (!step || (!highWhip && last.serial === undefined && age > 4-step+.1)) return
  if (low && age + step > 4.1) {
    // Keep the native last socket and wrists on the cached torso.
    const drawn = { ...a, outletArms: true }
    pockets.set(cam, { ...last, serial:p.actionSerial, partner:p.actionPartner, age, live:s.live, drawn, lowEnd:true })
    return drawn
  }
  const sx = a.dir*(1+.6*a.squish), sy = 1-a.squish
  const x0 = last.x/sx, y0 = last.y/sy
  const weight = low ? Math.min(step === 2 ? .52 : 1, 1 - age/4) : highWhip && rear && step < 4 ? Math.max(0, 1 - age/3.6) : highWhip && (step === 4 || age >= 3.9) ? 0 : step === 2 && age < 2.5 ? (age < 1.5 ? .4 : .48) : 1-age/4
  const x = a.grip[0] + (x0-a.grip[0])*weight
  const y = a.grip[1] + (y0-a.grip[1])*weight
  const pose: Pose = {...a, density:0, front:[...a.front], rear:[...a.rear], grip:[x,y], ballX:x, ballY:y}
  let nearest = Infinity
  for (const side of ['front','rear'] as const) {
    const limb = pose[side], prior = last[side]
    for (const i of [0,1,2,3] as const) limb[i] += weight*(prior[i]-limb[i])
    const [hx,hy] = joint(a,side==='front'?-8.6:8.6,-22)
    // Sweep the carrying hand around the leather instead of through it.
    const px = (prior[2]-x0)*sx, py = (prior[3]-y0)*sy
    if (weight > 0 && Math.hypot(px,py) < 19) {
      const tx = (a[side][2]-a.grip[0])*sx, ty = (a[side][3]-a.grip[1])*sy
      const angle = Math.atan2(py,px)+(1-weight)*Math.atan2(px*ty-py*tx,px*tx+py*ty)
      limb[2] = x+8.6*Math.cos(angle)/sx
      limb[3] = y+8.6*Math.sin(angle)/sy
    }
    if (low && side === 'rear') {
      limb[2] = x + (a.rear[2]-a.grip[0])*(1-weight)
      limb[3] = y + (a.rear[3]-a.grip[1])*(1-weight) - weight*8.3
    }
    const reach = Math.max(1,Math.hypot(limb[2]-hx,limb[3]-hy)/35)
    limb[2] = hx+(limb[2]-hx)/reach
    limb[3] = hy+(limb[3]-hy)/reach
    balanceJoint(limb,hx,hy,limb[2],limb[3],17.5)
    // Preserve the wrist and the inside elbow pole behind a turned jersey.
    const turningGuide = last.shieldGuide && p.pose === 'OB_Pass_Baseball' && a.view === 'side'
    if (side === 'rear' && ((highWhip && a.view === 'back') || turningGuide) &&
        Math.hypot(limb[0]-limb[2], limb[1]-limb[3]) < 7) {
      const dx = limb[2]-hx, dy = limb[3]-hy, span = Math.hypot(dx,dy)
      if (span > 8 && span < 22) {
        const along = Math.min(span-4, 16)
        const across = Math.sqrt(49-(span-along)**2)
        limb[0] = hx + (dx*along-dy*across)/span
        limb[1] = hy + (dy*along+dx*across)/span
      }
    }
    nearest = Math.min(nearest,Math.hypot((limb[2]-x)*sx,(limb[3]-y)*sy))
  }
  if (nearest > 10) return

  const launch = ballPoint(cam,s)
  pockets.set(cam,{...last,highWhip,live:s.live,serial:p.actionSerial,partner:p.actionPartner,age,drawn:pose,launch})
  bindGrip(cam,p,pose,[x,y])
  authoredPocket.set(ballPoint(cam,s),launch)
  if (rear && highWhip) backWhip.add(launch)
  return pose
}




