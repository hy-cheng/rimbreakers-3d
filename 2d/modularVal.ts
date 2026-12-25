import { PlayPhase, type MatchState, type PlayerState } from '../../sim/types'
import { clamp, oval, shape, type Ctx } from './ink'

const names = ['head_front', 'head_back', 'braid', 'torso_front', 'torso_back',
  'upper_arm', 'forearm_hand', 'thigh', 'calf_sneaker', 'portrait'] as const
type Part = typeof names[number]
type Point = [number, number]
type Tile = HTMLImageElement & { pivot: Point }
type Kit = Record<Part, Tile>
type Manifest = Record<Part, { file: string; pivotX: number; pivotY: number }>
type View = 'front' | 'side' | 'back'
// Optional camera-space hints. The game paints its tracked basketball separately.
// ballTarget is relative to the actor origin, in unmirrored rig units.
type Actor = PlayerState & { screenDir?: number; ballTarget?: readonly [number, number] }
let kit: Kit | undefined
let loading = false

export function preloadModularVal(): void {
  if (kit || loading || typeof Image === 'undefined') return
  loading = true
  const url = new URL('sprites/val/manifest.json', document.baseURI)
  fetch(url).then(async response => {
    if (!response.ok) throw Error('Val manifest HTTP ' + response.status)
    const parts: Manifest = await response.json()
    const decoded = await Promise.all(names.map(async name => {
      const entry = parts[name]
      const img = new Image() as Tile
      img.pivot = [entry.pivotX, entry.pivotY]
      img.decoding = 'async'
      img.src = new URL(entry.file, url).href
      await img.decode()
      return [name, img] as const
    }))
    // Publish atomically. Callers can keep painting the vector fallback until then.
    kit = Object.fromEntries(decoded) as Kit
  }).catch(error => console.warn('Val illustration unavailable', error))
    .finally(() => { loading = false })
}

export function isModularValReady(): boolean { return !!kit }

export function drawModularValPortrait(c: Ctx, x: number, y: number, size: number): boolean {
  if (!kit) return false
  const img = kit.portrait
  const side = Math.min(img.width, img.height)
  c.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, x, y, size, size)
  return true
}

function offset([x, y]: Point, dx: number, dy: number, angle = 0): Point {
  const co = Math.cos(angle), si = Math.sin(angle)
  return [x + co * dx - si * dy, y + si * dx + co * dy]
}

// The two socket centres live inside the ink contours, leaving overlap at
// both ends. Rotate the source bone onto its parent/child joint vector.
function bone(c: Ctx, image: Tile, from: Point, to: Point, width: number,
  end: Point, side = 1, heel = false) {
  const start = image.pivot
  const dx = to[0] - from[0], dy = to[1] - from[1]
  const sx = (end[0] - start[0]) * width * side
  const sy = (end[1] - start[1]) * width * image.height / image.width
  c.save()
  c.translate(...from)
  c.rotate(Math.atan2(dy, dx))
  c.scale(Math.hypot(dx, dy) / Math.hypot(sx, sy), 1)
  c.rotate(-Math.atan2(sy, sx))
  c.scale(side * width / image.width, width / image.width)
  c.translate(-start[0] * image.width, -start[1] * image.height)
  c.drawImage(image, 0, 0)
  if (heel) {
    // Cover the lacing on the shared front shoe when viewed from behind.
    c.scale(image.width / 219, image.height / 1063)
    shape(c, 'M31 808Q94 830 154 808L169 997Q86 979 11 1000Z', '#a00d23', 4, '#310f25')
    shape(c, 'M43 842L102 867L150 837L151 872L104 913L36 871Z', '#fff4dc')
    shape(c, 'M23 936Q107 914 162 937L163 971Q103 962 20 977Z', '#ed281f')
  }
  c.restore()
}

interface Motion {
  tick: number
  phase: number
  drag: number[]
  speed: number
  z: number
  landed: number
}
const motions = new Map<number, Motion>()

function advance(p: Actor, tick: number, speed: number) {
  let m = motions.get(p.index)
  if (!m || m.tick > tick || tick - m.tick > 6) {
    m = { tick, phase: tick * .83, drag: [speed, speed, speed, speed], speed, z: p.z, landed: -100 }
    motions.set(p.index, m)
  }
  // Advance once per exposure, including skipped exposures on slow devices.
  while (m.tick < tick) {
    m.tick++
    if (m.z > .04 && p.z <= .04) m.landed = m.tick
    m.phase += clamp(speed * .18 + .27, .3, 1.24)
    let driver = speed + (speed - m.speed) * .8 - (p.z - m.z) * 5
    for (let i = 0; i < m.drag.length; i++) {
      const previous = m.drag[i]
      m.drag[i] += (driver - previous) * .56
      driver = previous
    }
    m.z = p.z
    m.speed = speed
  }
  return m
}

function plait(c: Ctx, img: HTMLImageElement, root: Point, m: Motion, sweep: number) {
  c.save()
  c.translate(...root)
  let previous = 0
  const step = img.height / m.drag.length, length = 6.5
  for (let i = 0; i < m.drag.length; i++) {
    const angle = sweep + clamp(m.drag[i] * .19, -.25, 1.2) +
      (.07 + .045 * i) * Math.sin(m.tick * .44 - i * .7)
    c.rotate(angle - previous)
    const extra = i ? step * .14 : 0
    c.drawImage(img, 0, i * step - extra, img.width, step + extra,
      -3, -extra * length / step, 6, length + extra * length / step)
    c.translate(0, length)
    previous = angle
  }
  c.restore()
}

type Chain = [Point, Point, Point]

// The kit is drawn as one piece. Pivot the two hems independently under
// the waistband so a raised knee cannot emerge through the side of the shorts.
function uniform(c: Ctx, img: HTMLImageElement, hip: Point, neck: Point,
  legs: Chain[], lean: number, width: number, dir: number) {
  const height = Math.hypot(neck[0] - hip[0], neck[1] - hip[1]) / .64
  const spread = legs.some(([root, knee]) => Math.abs(knee[0] - root[0]) > 6)
  if (spread) {
    c.save()
    c.translate(...hip)
    c.rotate(lean * .4)
    oval(c, 0, .5, width * .43, 5.1, '#830924')
    c.restore()
    for (const [root, knee] of legs) {
      const sign = root[0] < hip[0] ? -1 : 1
      const angle = Math.atan2(root[0] - knee[0], knee[1] - root[1])
      c.save()
      c.translate(...root)
      c.rotate(angle * .88 + lean * .12)
      c.scale(dir, 1)
      c.drawImage(img, sign * dir < 0 ? 0 : img.width / 2, img.height * .723,
        img.width / 2, img.height * .277, -5.45, -1.5, 10.9, 10.5)
      c.restore()
    }
  }
  const crop = spread ? .747 : 1
  c.save()
  c.translate(...hip)
  c.rotate(lean)
  // Counter-mirror the lettering even when the actor turns left.
  c.scale(dir, 1)
  c.drawImage(img, 0, 0, img.width, img.height * crop,
    -width / 2, -height * .75, width, height * crop)
  c.restore()
}

function shadow(c: Ctx, legs: Chain[], arms: Chain[], hip: Point, neck: Point, elevation: number, dir: number) {
  c.save()
  c.translate(0, elevation)
  const ink = 'rgba(26,16,44,.27)'
  for (const [, , foot] of legs) {
    if (foot[1] > -2 && elevation < 2) oval(c, foot[0], 0, 5.2, 1.15, ink)
  }
  // Single nonzero-fill silhouette so overlapping limbs never darken twice.
  c.transform(1, 0, .41 * dir, .184, 0, 0)
  c.translate(0, -elevation)
  c.beginPath()
  function segment(a: Point, b: Point, r: number) {
    const theta = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2
    c.moveTo(a[0] + r * Math.cos(theta), a[1] + r * Math.sin(theta))
    c.arc(...a, r, theta, theta + Math.PI)
    c.arc(...b, r, theta + Math.PI, theta + Math.PI * 2)
    c.closePath()
  }
  for (const [root, knee, foot] of legs) {
    segment(root, knee, 4.5)
    segment(knee, foot, 3)
  }
  for (const [shoulder, elbow, hand] of arms) {
    segment(shoulder, elbow, 3.5)
    segment(elbow, hand, 1.9)
  }
  segment(hip, neck, 9)
  segment(neck, offset(neck, 0, -10), 7)
  c.fillStyle = ink
  c.fill()
  c.restore()
}

function crossoverFX(c: Ctx, foot: Point, ball: Point, tick: number) {
  c.save()
  c.translate(...foot)
  const dust = tick % 3
  c.scale(.63 + .03 * dust, 1 - .08 * dust)
  shape(c, 'M2 0Q-12 2 -24 -1Q-30 -3 -25 -6Q-29 -12 -21 -9Q-18 -14 -13 -7Q-8 -7 -7 -4Z', '#ffdfa3')
  shape(c, 'M0 0L-18 -2Q-23 -2 -22 -5L-17 -4Q-18 -9 -12 -5Z M-30 -10L-36 -14L-28 -12Z', '#fffce7')
  c.restore()
  c.save()
  c.translate(...ball)
  shape(c, 'M-73 -10Q-41 27 3 -9L1 6Q-35 35 -73 -10Z', '#ffba0b')
  shape(c, 'M-75 -12Q-42 30 3 -8L-1 0Q-39 30 -75 -12M-49 13Q-30 21 -11 10Q-27 24 -49 13', '#fffde0')
  shape(c, 'M-78 -5L-63 6L-72 2ZM-45 18L-34 20L-41 21Z', '#ffcf23')
  c.restore()
}

export function drawModularVal(c: Ctx, x: number, y: number, scale: number,
  p: Actor, state: MatchState, timeS: number, viewMode: View): boolean {
  if (!kit) return false
  const back = viewMode === 'back', profile = viewMode === 'side'
  const own = p.index === state.owner
  const dunk = own && state.phase === PlayPhase.Dunk
  const jump = own && state.phase === PlayPhase.Shot && (p.z > .04 || /Jumper|Layup|Hook/.test(p.pose))
  const cross = own && state.phase === PlayPhase.Carry && p.crossAge > 0
  const gather = own && (state.phase === PlayPhase.Tell || !!p.hold || !!p.lay)
  const dribble = own && state.phase === PlayPhase.Carry && !cross && !gather
  const dir = Math.sign(p.screenDir ?? p.faceX) || 1
  const tick = Math.floor((state.live ?? timeS) * 15)
  const speed = Math.hypot(p.vx, p.vy)
  const m = advance(p, tick, speed)
  const run = jump || dunk || cross || gather ? 0 : clamp((m.speed - .35) / 3)
  const stride = Math.sin(m.phase) * run, lift = Math.cos(m.phase) * run
  const breath = Math.sin(tick * .27)
  const impact = Math.exp(-.72 * (tick - m.landed))
  const ascent = clamp(m.z / (dunk ? .81 : .54))
  const lean = cross ? .43 : dunk ? .39 - .16 * ascent : jump ? .1 - .15 * ascent : .035 + run * (p.sprinting ? .34 : .21)
  const hip: Point = [cross ? -4 : 0, cross ? -32 : dunk ? -45 : -49 + 4 * run + 2 * Math.abs(stride) + 4 * impact]
  const twist = profile ? .78 : back ? .89 : 1
  const joint = (dx: number, dy: number) => offset(hip, dx * twist, dy, lean)
  const neck = joint(0, -24 + .38 * breath)
  const bounce = -10 - clamp((state.ballZ - .12) / .9) * 32
  const ball: Point = p.ballTarget ? [...p.ballTarget] : dunk ? [34, -76 - ascent * 31] : gather ? [26, -60] :
    cross ? [32 * Math.cos(p.crossAge * 13), Math.max(-28, bounce)] : [31, bounce]
  function leg(side: number): Chain {
    const root = offset(hip, side * 4.4 * twist, 0, lean * .4)
    if (dunk) return side < 0 ? [root, [-12, -24], [-15 - 20 * ascent, -19 * ascent]] :
      [root, [22, -31 - 19 * ascent], [18, -7 - 19 * ascent]]
    if (jump) return side < 0 ? [root, [-9, -25], [-14, -2 * ascent]] :
      [root, [16, -25 - 7 * ascent], [10, -10 * ascent]]
    if (cross) return side < 0 ? [root, [-19, -14], [-39, 0]] : [root, [21, -22], [26, 0]]
    const up = Math.max(0, -side * lift)
    const reach = profile ? 18 : 8
    return [root, [side * (8 + stride * reach * .56) + 9 * up, -24 - up * 9 + 2 * run],
      [side * (10 + stride * reach) - up * 17, -23 * up]]
  }
  function arm(side: number): Chain {
    const start = joint(8.35 * side, -19)
    const local = (dx: number, dy: number) => offset(start, side * dx, dy)
    if (dunk) return side > 0 ? [start, [27, -60 - 20 * ascent], [ball[0] - 2, ball[1] + 8]] :
      [start, local(15, 8), local(33, 0)]
    if (jump) return side > 0 ? [start, [10, -73 - 12 * ascent], [16, -90 - 15 * ascent]] :
      [start, [-18, -70 - 11 * ascent], [-10, -87 - 12 * ascent]]
    if (gather) return [start, local(6, 13), offset(ball, side * 8, 1)]
    if (cross || dribble) {
      if (side * ball[0] >= 0) {
        const hand: Point = [ball[0] - side * 2, Math.min(ball[1] - 7, start[1] + 34)]
        return [start, [start[0] + .34 * (hand[0] - start[0]) - side * 3, (start[1] + hand[1]) / 2 + 2], hand]
      }
      if (cross) return [start, local(16, 9), local(34, 4)]
    }
    const swing = stride * side
    if (run) {
      const pump = clamp((swing + 1) / 2)
      const elbow = local(14 - 5 * pump, 7 + 5 * pump)
      const angle = 2.72 - 4.28 * pump
      return [start, elbow, offset(elbow, side * 15 * Math.cos(angle), 15 * Math.sin(angle))]
    }
    return side < 0 ? [start, local(10, 14), local(0, 22)] : [start, local(4, 15), local(7, 32)]
  }
  const legs = [leg(-1), leg(1)]
  const arms = [arm(-1), arm(1)]
  const squash = cross ? .05 : dunk || jump ? -.035 : .055 * impact + .008 * breath
  c.save()
  c.translate(x, y)
  c.scale(scale * dir, scale)
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  shadow(c, legs, arms, hip, neck, Math.max(0, p.z) * 42, dir)
  c.scale(1 + squash * .4, 1 - squash)
  function paintArm(i: number) {
    const [shoulder, elbow, hand] = arms[i]
    const side = i ? 1 : -1
    bone(c, kit!.forearm_hand, elbow, hand, 6.9, [.73, .90], side)
    bone(c, kit!.upper_arm, shoulder, elbow, 8.7, [.72, .91], side)
  }
  const trail = back || cross || dunk || run > .2
  const paintBraid = () => plait(c, kit!.braid, offset(neck, back ? -2 : trail ? -5.7 : 6, -8),
    m, cross ? .59 : dunk ? .98 : back ? .3 : -.14)
  if (trail && !back) paintBraid()
  paintArm(1)
  for (const i of [1, 0]) {
    const [root, knee, foot] = legs[i]
    const side = i ? 1 : -1
    bone(c, kit.calf_sneaker, knee, foot, 7, [.40, .987], -side, back)
    bone(c, kit.thigh, root, knee, 9.5, [.41, .92], -side)
  }
  uniform(c, back ? kit.torso_back : kit.torso_front, hip, neck, legs, lean, 21.6 * twist, dir)
  paintArm(0)
  if (!trail) paintBraid()
  const head = back ? kit.head_back : kit.head_front
  c.save()
  c.translate(...neck)
  c.rotate(lean * .32 + .027 * breath - (jump || dunk ? .18 : 0))
  c.drawImage(head, -head.pivot[0] * 18 + (profile ? 1.3 : .45), -head.pivot[1] * 24 - 2, 18, 24)
  c.restore()
  if (back) paintBraid()
  if (cross) crossoverFX(c, legs[0][2], ball, tick)
  c.restore()
  return true
}
