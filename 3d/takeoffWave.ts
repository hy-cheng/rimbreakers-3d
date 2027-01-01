import {
  FramebufferTexture, Group, LinearFilter, MathUtils, Mesh, ShaderMaterial, SphereGeometry, Vector2, Vector3,
  type Camera, type WebGLRenderer,
} from 'three';
import { PlayPhase, type MatchState } from '../../sim/types';
import { orbitalShot } from '../abilities';
import { mobileBudget } from '../mobileBudget';
import type { CourtCamera } from '../court';
import type { Moment } from '../play/moment';
import { createTakeoffDust } from './takeoffDust';

// Takeoffs that ask for the full signature front without a signature play.
// The cast finds the shoe. Like a moment, the view belongs to one camera.
export interface Takeoff { slot: number; at: Vector3; age: number; reduced: boolean }
export interface Takeoffs { live: number; fronts: readonly Takeoff[] }
const takeoffs = new WeakMap<CourtCamera, Takeoffs>();
export function takeoffsFor(cam: CourtCamera) { return takeoffs.get(cam); }
export function setTakeoffs(cam: CourtCamera, t?: Takeoffs) {
  if (t) takeoffs.set(cam, t);
  else takeoffs.delete(cam);
}

// Lengths are world metres and ages are 60 Hz ticks.
interface Shell {
  ticks: number;
  from: number; // radius of the pressure front
  to: number;
  thin: number; // thickness of the front
  thick: number;
  rise: number;
  bend: number; // largest shift of the background for a full strength play
  quiet: number; // undisturbed radius in the middle
}
const launchShell: Shell = { ticks: 22, from: .28, to: 1.2, thin: .20, thick: .38, rise: .72, bend: .102, quiet: .12 };
const rimShell: Shell = { ticks: 26, from: .55, to: 1.75, thin: .27, thick: .50, rise: 0, bend: .119, quiet: .39 };

const vertexShader = /* glsl */`
  varying vec3 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    at = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// A ray bends toward denser air. Add up the density gradient of a spherical
// pressure front along each view ray, stopping where it meets the floor, and
// look up the finished arena where the bent ray lands. The middle stays clear
// because the front is crossed head on there. The displaced sample keeps
// the original venue color and exposure.
const fragmentShader = /* glsl */`
  uniform sampler2D scenery;
  uniform mat4 lens;
  uniform vec3 center;
  uniform vec2 origin, size, viewport, floorHalf;
  uniform float radius, width, bend, quiet, basket;
  varying vec3 at;

  vec2 pixelOf(vec3 p) {
    vec4 clip = lens * vec4(p, 1.);
    return (clip.xy / clip.w * .5 + .5) * viewport - origin;
  }
  vec3 look(vec2 pixel) {
    return texture2D(scenery, clamp(pixel, vec2(.5), size - .5) / size).rgb;
  }
  // Gap from a camera ray to the projected edges of a box. Separating
  // axes are the cross products of the ray with the three box axes. This
  // works at both ends, including views along the edge of the glass.
  float gap(vec3 ray, vec3 delta, vec3 extent) {
    vec3 a = abs(ray);
    vec3 separation = abs(cross(delta, ray)) - a.yzx * extent.zxy - a.zxy * extent.yzx;
    separation *= inversesqrt(max(vec3(.00001), 1. - ray * ray));
    return max(separation.x, max(separation.y, separation.z));
  }
  void main() {
    vec3 ray = normalize(at - cameraPosition);
    vec3 near = cameraPosition + ray * dot(center - cameraPosition, ray);
    vec3 away = near - center;
    float b = length(away);
    float outer = radius + 2.4 * width;
    if (b >= outer) discard;
    vec3 radial = away / max(b, .001);

    float last = sqrt(outer * outer - b * b), first = -last;
    if (ray.y < -.0001) last = min(last, -near.y / ray.y);
    if (last <= first) discard;
    float stride = (last - first) / 14., slope = 0.;
    for (int i = 0; i < 14; i++) {
      float s = first + (float(i) + .5) * stride;
      float r = sqrt(b * b + s * s);
      float q = (r - radius) / width, tail = q + 1.9;
      // Compressed front with a softer rarefaction behind it.
      float front = exp(-q * q), wake = .4 * exp(-tail * tail);
      slope -= 2. * (q * front - tail * wake) / width * b / max(r, .001);
    }
    float scale = stride * sqrt(width / (2. * radius));
    slope *= scale;

    vec2 pixel = gl_FragCoord.xy - origin;
    vec2 border = min(pixel, size - pixel) / (.10 * size);
    float open = smoothstep(0., 1., min(border.x, border.y))
      * smoothstep(quiet, quiet * 2.2, b) * (1. - smoothstep(.86, 1., b / outer));
    float air = 1.;
    if (abs(center.x) > basket - outer - 1.) {
      // The glass, frame, clock, support arms and upright move only with
      // their mount. Fade over the air beside them, never over their faces.
      float end = sign(center.x);
      vec3 toRim = vec3(end * basket, 3.05, 0.) - cameraPosition;
      float hardware = gap(ray, toRim + vec3(end*.412,.40,0.), vec3(.11,.68,.96));
      hardware = min(hardware, gap(ray, toRim + vec3(end*.42,1.39,0.), vec3(.13,.43,.38)));
      hardware = min(hardware, gap(ray, toRim + vec3(end*1.67,-.06,0.), vec3(1.36,.66,.32)));
      hardware = min(hardware, gap(ray, toRim + vec3(end*2.76,-1.36,0.), vec3(.62,1.7,.39)));
      hardware = min(hardware, gap(ray, toRim + vec3(0.,-.26,0.), vec3(.28,.33,.28)));
      open *= smoothstep(.045,.27,hardware);
      if (open <= .0001) discard;
    }
    // Both fronts cross painted lines and the edge of the apron. Keep
    // every line fixed. Dust supplies the ground response.
    if (ray.y < -.0001) {
      vec2 floorGap = abs(cameraPosition.xz - ray.xz * (cameraPosition.y / ray.y)) - floorHalf;
      air = smoothstep(1.1,2.3,max(floorGap.x, floorGap.y));
    }
    // Strongest deflection at a grazing angle. Only bend the air.
    float facing = 1. - b * b / (radius * radius);
    facing = sqrt(.5 * (facing + sqrt(facing * facing + .03)));
    float fresnel = pow(1. - min(facing, 1.), 5.);
    float shift = bend * slope / (1. + abs(slope)) * open * air * (.8 + .2 * fresnel);
    if (abs(shift) < .0005) discard;
    float room = .75 * max(b - quiet, 0.) + .001;
    if (shift < 0.) shift = -room * (1. - exp(shift / room));
    gl_FragColor = vec4(look(pixelOf(near + radial * shift)), 1.);
  }`;

// Two clocks this close are watching the same jump.
const sameJump = 12;
const ease = (t: number) => t * (2 - t);

class PressureLens {
  readonly uniforms = {
    scenery: { value: null as FramebufferTexture | null },
    lens: { value: new Mesh().matrixWorld },
    center: { value: new Vector3() },
    origin: { value: new Vector2() },
    size: { value: new Vector2() },
    viewport: { value: new Vector2() },
    floorHalf: { value: new Vector2() },
    basket: { value: 10.5 },
    radius: { value: 1 },
    width: { value: 1 },
    bend: { value: 0 },
    quiet: { value: 0 },
  };
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;

  constructor(name: string, private readonly shell: Shell, geometry: SphereGeometry,
    capture: (lens: PressureLens, renderer: WebGLRenderer, camera: Camera) => void) {
    // Refraction replaces the pixel. Blending it would leave a second,
    // unbent copy of the arena showing through.
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader,
      transparent: true, depthWrite: false, toneMapped: false,
    }));
    this.mesh.name = name;
    this.mesh.visible = false;
    // The front face of a fixed shell. Scenery ahead of it covers the air,
    // and the backboard always stays inside instead of cutting a seam.
    this.mesh.scale.setScalar(shell.to + 2.4 * shell.thick);
    this.mesh.onBeforeRender = (renderer, _scene, camera) => capture(this, renderer, camera);
  }

  // A pure function of the beat, so a pause or repeated paint holds still.
  show(at: Vector3, age: number, strength: number, reduced: boolean) {
    const { shell, uniforms: u, mesh } = this;
    mesh.visible = age >= 0 && age < shell.ticks;
    if (!mesh.visible) return;
    const t = age / shell.ticks;
    // Reduced motion gets a faint, nearly stationary swell.
    const spread = reduced ? .5 + .12 * t : ease(t);
    const power = MathUtils.smoothstep(age, -2, 3) * (1 - MathUtils.smoothstep(t, .3, 1))
      * (.5 + .5 * MathUtils.clamp(strength, 0, 1)) * (reduced ? .35 : 1);
    u.radius.value = MathUtils.lerp(shell.from, shell.to, spread);
    u.width.value = MathUtils.lerp(shell.thin, shell.thick, spread);
    u.quiet.value = shell.quiet;
    // A tight young front would fold the background over itself.
    u.bend.value = shell.bend * power * (.55 + .45 * spread);
    mesh.position.copy(at);
    mesh.position.y += shell.rise * spread;
    u.center.value.copy(mesh.position);
    mesh.updateMatrixWorld(true);
  }
}

// One pressure front leaves the last planted shoe and another leaves the rim
// on a confirmed dunk. The arena is drawn once. Each visible front copies only
// its own part of the canvas, and an idle court copies and draws nothing.
export class TakeoffWave {
  readonly mesh = new Group();
  private texture?: FramebufferTexture;
  private readonly dust = createTakeoffDust(mobileBudget());
  private readonly launch: PressureLens;
  private readonly slam: PressureLens;
  // Made on the first extra takeoff, then reused. Most games never need one.
  private readonly extras: { lens: PressureLens; dust: ReturnType<typeof createTakeoffDust> }[] = [];
  private readonly addExtra: () => void;
  private readonly calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  private readonly projected = new Vector3();
  private readonly launchAt = new Vector3();
  private launchStrength = 0;
  private fired = false;
  private owner = -1;
  private playTime = -1;
  private lastLive = -1;
  private start = -Infinity;
  private previous?: Moment;
  private stale?: Moment;

  constructor() {
    const geometry = new SphereGeometry(1, 40, 24);
    const capture = this.capture.bind(this);
    this.launch = new PressureLens('Takeoff pressure lens', launchShell, geometry, capture);
    this.slam = new PressureLens('Rim pressure lens', rimShell, geometry, capture);
    this.launch.mesh.renderOrder = 10000;
    this.slam.mesh.renderOrder = 10001;
    this.mesh.name = 'Pressure waves';
    this.mesh.add(this.launch.mesh, this.slam.mesh, this.dust.mesh);
    this.addExtra = () => {
      const lens = new PressureLens('Gear pressure lens', launchShell, geometry, capture);
      const dust = createTakeoffDust(mobileBudget());
      lens.mesh.renderOrder = 10000;
      dust.mesh.name = 'Gear takeoff dust';
      this.extras.push({ lens, dust });
      this.mesh.add(lens.mesh, dust.mesh);
    };
  }

  private capture(lens: PressureLens, renderer: WebGLRenderer, camera: Camera) {
    const { width, height } = renderer.domElement;
    const { uniforms: u, mesh } = lens;
    const cap = mobileBudget() ? 512 : 1536;
    const depth = -this.projected.copy(mesh.position).applyMatrix4(camera.matrixWorldInverse).z;
    const diameter = 1.15 * mesh.scale.x * height * camera.projectionMatrix.elements[5] / Math.max(.1, depth);
    // Grow in coarse steps so a moving camera does not reallocate each frame.
    const side = Math.min(cap, Math.ceil(diameter / 256) * 256);
    const old = this.texture?.image;
    const w = Math.min(width, Math.max(side, old?.width ?? 0));
    const h = Math.min(height, Math.max(side, old?.height ?? 0));
    if (!this.texture || old!.width !== w || old!.height !== h) {
      this.texture?.dispose();
      this.texture = new FramebufferTexture(w, h);
      this.texture.minFilter = this.texture.magFilter = LinearFilter;
    }
    const pt = this.projected.copy(mesh.position).project(camera);
    u.origin.value.set(
      Math.round(MathUtils.clamp(((pt.x + 1) * width - w) / 2, 0, width - w)),
      Math.round(MathUtils.clamp(((pt.y + 1) * height - h) / 2, 0, height - h)),
    );
    u.scenery.value = this.texture;
    u.size.value.set(w, h);
    u.viewport.value.set(width, height);
    u.lens.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    // The source is already lit, tone mapped and in display color.
    renderer.copyFramebufferToTexture(this.texture, u.origin.value);
  }

  private hide() {
    this.dust.mesh.visible = this.launch.mesh.visible = this.slam.mesh.visible = false;
    for (const { lens, dust } of this.extras) lens.mesh.visible = dust.mesh.visible = false;
  }

  private clear() {
    this.hide();
    this.fired = false;
    this.owner = this.playTime = this.lastLive = -1;
    this.start = -Infinity;
    this.previous = this.stale = undefined;
  }

  reset() {
    this.clear();
    this.texture?.dispose();
    this.texture = undefined;
    this.launch.uniforms.scenery.value = this.slam.uniforms.scenery.value = null;
    for (const { lens } of this.extras) lens.uniforms.scenery.value = null;
  }

  update(s?: MatchState, m?: Moment, gear?: Takeoffs) {
    this.hide();
    if (!s?.players) return;
    // A seek can deliver either the old moment or the new cast's first
    // observation. Only suppress a moment carried across the discontinuity.
    if (this.lastLive >= 0 && (s.live < this.lastLive - .0001 || s.live - this.lastLive > .12)) {
      const old = this.previous;
      this.clear();
      if (m === old) this.stale = m;
    }
    this.previous = m;
    this.lastLive = s.live;
    if (m !== this.stale) this.stale = undefined;
    const half = this.launch.uniforms.floorHalf.value.set((s.courtLen || 24) / 2, (s.courtWid || 15) / 2);
    this.slam.uniforms.floorHalf.value.copy(half);
    this.launch.uniforms.basket.value = this.slam.uniforms.basket.value = half.x - (s.rimInset || 1.5);
    // A view left over from before a seek is not this jump.
    const fronts = gear && s.live >= gear.live - .0001 && s.live - gear.live <= .12 ? gear.fronts : [];
    const shared = this.stale ? undefined : this.play(s, m, fronts);
    let used = 0;
    for (const f of fronts) {
      if (f === shared) continue;
      if (used === this.extras.length) this.addExtra();
      const { lens, dust } = this.extras[used++];
      lens.uniforms.floorHalf.value.copy(half);
      lens.uniforms.basket.value = this.launch.uniforms.basket.value;
      lens.show(f.at, f.age, 1, f.reduced);
      dust.show(f.at, f.age, 1, f.reduced);
    }
  }

  // Returns the gear takeoff that shares its jump with the play. One jump
  // never draws two fronts. The earlier clock leads and gear is full strength.
  private play(s: MatchState, m: Moment | undefined, fronts: readonly Takeoff[]) {
    if (m && (m.dunk || m.kind === 'ultimate' && (m.name === 'Orbital Three' || m.name === 'High Arc'))) {
      // A high jumper displaces air at the shoe, never at the basket.
      // Separate the physical impulse from the Ultimate's longer trail.
      const force = m.dunk ? m.strength : m.name === 'Orbital Three' ? .85 : .75;
      this.start = -Infinity;
      const shared = m.launchAge < 0 ? undefined
        : fronts.find(f => f.slot === m.owner && Math.abs(f.age - m.launchAge) <= sameJump);
      const first = shared && shared.age > m.launchAge ? shared : undefined;
      const at = first?.at ?? m.launch, age = first?.age ?? m.launchAge, push = shared ? 1 : force;
      this.launch.show(at, age, push, m.reduced);
      this.dust.show(at, age, push, m.reduced);
      // A board break is a maximum slam, even for a regular poster.
      // Keep the approach, takeoff, athlete and ball on their original clocks.
      if (m.dunk) this.slam.show(m.rim, m.hitAge, s.boardBreak && s.boardBreak.side === m.team ? 1 : force, m.reduced);
      return shared;
    }
    if (!m) {
      // Legacy snapshots without a cast clock have no reliable shoe position.
      this.watch(s);
      const age = (s.live - this.start) * 60;
      if (!fronts.some(f => f.slot === s.owner && Math.abs(f.age - age) <= sameJump))
        this.launch.show(this.launchAt, age, this.launchStrength, this.calm);
    }
  }

  // The simulation may deliver the same pose repeatedly during a freeze, or
  // skip over the takeoff marker at low FPS. Fire once per jump.
  private watch(s: MatchState) {
    const p = s.players[s.owner];
    const dunk = s.phase === PlayPhase.Dunk;
    const shot = orbitalShot(s);
    const elapsed = s.playElapsed ?? 0;
    if (!p || s.blocked || s.stop || s.rimHit || (!dunk && !shot)) {
      if (s.blocked || s.stop || s.rimHit) this.start = -Infinity;
      this.fired = false;
      this.owner = -1;
      return;
    }
    if (this.owner !== p.index || elapsed < this.playTime) this.fired = false;
    this.owner = p.index;
    this.playTime = elapsed;
    const takeoff = s.dunkTakeoff ?? s.playTakeoff;
    const marked = dunk && takeoff != null && takeoff >= 0 && s.playElapsed != null;
    // Older snapshots expose only the ball's 2.2 m launch socket while
    // the shooter rises. Neither the initial drift nor a regular jumper fires.
    const height = shot ? Math.max(p.z, s.ballZ - 2.2) : p.z;
    const lift = marked ? elapsed - takeoff : height - .015;
    if (this.fired || lift < 0) return;
    this.fired = true;
    // Switching stages in mid-flight must never create a new takeoff.
    if (marked ? lift < .12 : height < .6 && (!shot || elapsed < .55)) {
      this.start = s.live - (marked ? lift : 0);
      this.launchAt.set(p.x, 0, p.y);
      this.launchStrength = shot ? 1 : s.dunkPoster ? .75 : s.dunkClip?.startsWith('Power_') ? .5 : .3;
    }
  }
}
