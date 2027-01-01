import {
  CustomBlending, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3,
  type Scene,
} from 'three';
import type { MatchState } from '../../sim/types';
import { mobileBudget } from '../mobileBudget';
import { clamp, Joint, mix, smooth, v } from '../toon/mesh';
import type { GearActor, GearCue } from './gearTypes';

// Exhaust for the footwear gear. Every position comes from the drawn shoe.
// Lengths are metres, speeds metres a second and times 60 Hz ticks.
type Colour = readonly [number, number, number];
type Smoke = {
  rate: number;    // Puffs a tick from each shoe
  size: number; life: number; alpha: number; tone: Colour;
  glow: number;    // How long the fire behind a puff still lights it
  rise: number; push: number;
  pulse?: number;  // Ticks between beats of a chugging exhaust
};
type Style = {
  flame?: { length: number; radius: number; edge: Colour; body: Colour; core: Colour; diamonds?: number };
  smoke: Smoke;
  lean?: number;   // Backward tilt at takeoff
  burst?: number;  // A kick that is spent after this many ticks
  delay?: number;  // Ticks before the exhaust builds
};

const ember: Colour = [.86, .20, .035], orange: Colour = [1, .54, .10], cream: Colour = [1, .96, .77];
const rocket: Smoke = { rate: 2.5, size: .084, life: 54, alpha: .50, tone: [.96, .93, .89], glow: .20, rise: .09, push: 1.1 };
const ground: Record<string, Style> = {
  // One straight, deep red thrust. Its heading never follows a steer.
  oneWay: {
    flame: { length: .46, radius: .047, edge: [.70, .07, .04], body: [1, .33, .08], core: [1, .90, .68] },
    smoke: { rate: 2.5, size: .046, life: 28, alpha: .27, tone: [.84, .78, .75], glow: .20, rise: .06, push: 1.1 },
  },
  // A kick of compressed air. Nothing burns.
  headStart: {
    flame: { length: .34, radius: .070, edge: [.70, .80, .86], body: [.88, .94, .96], core: [1, 1, 1] },
    smoke: { rate: 3, size: .078, life: 26, alpha: .30, tone: [.93, .96, .97], glow: 0, rise: .05, push: 2.4 },
    burst: 20,
  },
  // Lean, blue and nearly smokeless, with standing shocks down the core.
  afterburner: {
    flame: { length: .54, radius: .040, edge: [.10, .27, .84], body: [.28, .66, 1], core: [.94, .99, 1], diamonds: 1 },
    smoke: { rate: 2, size: .030, life: 11, alpha: .11, tone: [.80, .86, .93], glow: 0, rise: .05, push: 1.6 },
  },
  overdrive: {
    flame: { length: .32, radius: .052, edge: ember, body: orange, core: cream },
    smoke: { ...rocket, rate: 2.5, size: .050, life: 24, alpha: .25 },
  },
  runway: {
    flame: { length: .26, radius: .046, edge: [.77, .36, .03], body: [1, .70, .17], core: [1, .97, .78] },
    smoke: { rate: 2, size: .060, life: 22, alpha: .17, tone: [.84, .77, .66], glow: .10, rise: .03, push: 1.9 },
  },
  // Soot first. A dull burner only shows once the engine is up to speed.
  diesel: {
    flame: { length: .15, radius: .036, edge: [.48, .13, .05], body: [.90, .36, .09], core: [1, .72, .34] },
    smoke: { rate: 3, size: .078, life: 40, alpha: .40, tone: [.27, .25, .25], glow: .05, rise: .46, push: .7, pulse: 12 },
    delay: 60,
  },
};
const launch: Record<string, Style> = {
  overdrive: {
    flame: { length: .60, radius: .072, edge: ember, body: orange, core: cream },
    smoke: rocket,
  },
  // Blast swept back along the floor as the dunker leaves it.
  runway: {
    flame: { length: .48, radius: .060, edge: [.77, .36, .03], body: [1, .70, .17], core: [1, .97, .78] },
    smoke: { rate: 2.5, size: .084, life: 36, alpha: .34, tone: [.84, .77, .66], glow: .14, rise: .03, push: 2.2 },
    lean: 1.15,
  },
  // Two fine, cold contrails that outlast the jump.
  frequentFlyer: {
    flame: { length: .20, radius: .034, edge: [.60, .80, .90], body: [.84, .95, .98], core: [1, 1, 1] },
    smoke: { rate: 3, size: .030, life: 60, alpha: .46, tone: [.95, .98, 1], glow: 0, rise: .015, push: .35 },
  },
};
// A shoe carries one exhaust at a time. The first active entry wins.
const groundOrder = Object.keys(ground), launchOrder = Object.keys(launch);
const shoes = [Joint.LFoot, Joint.RFoot];
const jets = 12, sides = 14, rings = 9;

// Drawn in the opaque pass right after the goal's depth and before every
// athlete and the ball. Solid figures always paint over the exhaust.
const surface = {
  transparent: false, depthTest: true, depthWrite: false, toneMapped: false,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;
const noise = /* glsl */`
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
      mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
  }`;

function flames() {
  const shape = new InstancedBufferGeometry(), grid: number[] = [], index: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) grid.push(j / sides, i / rings, 0);
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  shape.setAttribute('position', new Float32BufferAttribute(grid, 3));
  shape.setIndex(index);
  const add = (name: string, size: number) => {
    const a = new InstancedBufferAttribute(new Float32Array(jets * size), size).setUsage(DynamicDrawUsage);
    shape.setAttribute(name, a);
    return a;
  };
  const data = {
    nozzle: add('nozzle', 4), thrust: add('thrust', 4), along: add('along', 4),
    edge: add('edge', 3), body: add('body', 3), core: add('core', 4),
  };
  shape.instanceCount = 0;
  const tick = { value: 0 };
  const mesh = new Mesh(shape, new ShaderMaterial({
    ...surface, uniforms: { tick },
    vertexShader: /* glsl */`
      attribute vec4 nozzle, thrust, along; // at+radius, axis+length, sole+power
      attribute vec3 edge, body;
      attribute vec4 core; // Colour+shock cells
      uniform float tick;
      varying vec3 cEdge, cBody, cCore, norm, eye, way;
      varying vec4 burn;
      varying float high;
      void main() {
        float a = position.x * 6.2831853, t = position.y, seed = nozzle.x * 3.1 + nozzle.z * 1.7;
        vec3 z = normalize(along.xyz - thrust.xyz * dot(along.xyz, thrust.xyz));
        vec3 x = cross(thrust.xyz, z);
        // Wide across the tread at the nozzle, round by the middle.
        float r = nozzle.w * mix(.82, 1.08, smoothstep(0., .2, t)) * pow(1. - t, .62);
        float shake = 1. + .09 * t * sin(tick * 2.1 + t * 9. + a * 2. + seed);
        vec3 radial = x * cos(a) + z * sin(a) * mix(1.45, 1., smoothstep(0., .55, t));
        float len = thrust.w * (1. + .055 * sin(tick * 2.7 + seed) + .035 * sin(tick * 4.3));
        vec3 p = nozzle.xyz + radial * r * shake + thrust.xyz * len * t;
        // A rounded tip stays bright when the lens looks straight up the jet.
        norm = normalize(mat3(viewMatrix) * (radial * (1. - .8 * t * t) + thrust.xyz * (.22 + t)));
        vec4 q = viewMatrix * vec4(p, 1.);
        eye = -q.xyz; high = p.y; way = mat3(viewMatrix) * thrust.xyz;
        burn = vec4(position.x, t, along.w, core.w);
        cEdge = edge; cBody = body; cCore = core.rgb;
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: /* glsl */`
      uniform float tick;
      varying vec3 cEdge, cBody, cCore, norm, eye, way;
      varying vec4 burn;
      varying float high;
      ${noise}
      void main() {
        float facing = abs(dot(normalize(norm), normalize(eye)));
        // Straight up the jet only its tip faces the lens. Look through to the
        // hot throat there so a sprint still reads from behind.
        float deep = smoothstep(.55, .95, abs(dot(way, normalize(eye))));
        float t = burn.y * mix(1., .38, deep);
        float lick = noise(vec2(facing * 3. + burn.x * 2., t * 5. - tick * .55));
        float heat = facing * (1.12 - t) + .16 * (lick - .5);
        // Standing pressure cells, fixed to the nozzle.
        heat += burn.w * .30 * pow(.5 + .5 * cos(t * 25.), 3.) * facing * (1. - t);
        float a = smoothstep(.05, .44, facing) * (1. - smoothstep(.50, 1., t + .24 * (lick - .5)));
        a *= burn.z * smoothstep(.0, .03, high) * smoothstep(.5, 1.3, eye.z);
        if (a < .004) discard;
        vec3 c = mix(cEdge, cBody, smoothstep(.16, .44, heat));
        c = mix(c, cCore, smoothstep(.50, .74, heat));
        gl_FragColor = vec4(c * a, a);
      }`,
  }));
  mesh.name = 'Gear exhaust'; mesh.renderOrder = -8; mesh.frustumCulled = false;
  return { mesh, shape, data, tick };
}

function plume(count: number) {
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  shape.setIndex([0,1,2, 0,2,3]);
  const add = (name: string) => {
    const a = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
    shape.setAttribute(name, a);
    return a;
  };
  const data = { birth: add('birth'), drift: add('drift'), tone: add('tone'), trait: add('trait') };
  shape.instanceCount = count;
  const tick = { value: 0 };
  const mesh = new Mesh(shape, new ShaderMaterial({
    ...surface, uniforms: { tick },
    vertexShader: /* glsl */`
      attribute vec4 birth, drift, tone, trait; // at+tick, push+life, colour+size, alpha+seed+rise+glow
      uniform float tick;
      varying vec2 sheet;
      varying vec3 dye;
      varying vec4 look;
      varying float high;
      void main() {
        float age = tick - birth.w, t = age / max(1., drift.w), s = age / 60.;
        if (age < 0. || t >= 1. || trait.x <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        // Air stops the jet quickly. The puff then widens where it hangs.
        vec3 p = birth.xyz + drift.xyz * (1. - exp(-7. * s)) / 7.;
        float size = tone.w * (.72 + 1.75 * (1. - exp(-2.6 * t)));
        p.y = max(p.y + trait.z * s, size * .45);
        p.x += .05 * t * sin(trait.y * 51.); p.z += .05 * t * cos(trait.y * 37.);
        vec4 q = viewMatrix * vec4(p, 1.);
        sheet = position.xy;
        q.xy += sheet * size * vec2(1., .92);
        high = p.y + sheet.y * size * viewMatrix[1][1];
        dye = tone.rgb;
        float fade = smoothstep(-.02, .07, t) * (1. - smoothstep(.38, 1., t));
        fade *= mix(.45, 1., smoothstep(.04, .45, p.y)) * smoothstep(.6, 1.6, -q.z);
        look = vec4(trait.x * fade, trait.y, t, trait.w);
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 sheet;
      varying vec3 dye;
      varying vec4 look;
      varying float high;
      ${noise}
      void main() {
        float r = dot(sheet, sheet);
        if (r >= 1. || high <= 0.) discard;
        float curl = noise(sheet * 1.9 + look.y * 47. - vec2(0., look.z * 1.3));
        float fine = noise(sheet * 4.6 + look.y * 91. + curl);
        float a = look.x * (1. - smoothstep(.10, 1., r + .55 * (curl - .5) + .2 * look.z))
          * (.72 + .5 * fine) * smoothstep(0., .05, high);
        if (a < .004) discard;
        // Lit from above with a cooler belly, like the takeoff dust.
        vec3 c = dye * mix(.70, 1.05, smoothstep(-.75, .65, sheet.y + .5 * (curl - .5)));
        float warm = look.w > 0. ? 1. - smoothstep(0., look.w, look.z) : 0.;
        c = min(vec3(1.), mix(c, vec3(1., .58, .20), .78 * warm));
        gl_FragColor = vec4(c * a, a);
      }`,
  }));
  mesh.name = 'Gear smoke'; mesh.renderOrder = -9; mesh.frustumCulled = false;
  return { mesh, data, tick };
}

const memory = () => ({
  key: '', seen: -1, climb: 0, spent: false, hip: 0,
  heading: v(), from: [v(), v()], at: [v(), v()],
});

export function createGearJets(scene: Scene) {
  const small = mobileBudget(), cap = small ? 144 : 320;
  const slots = Array.from({ length: 6 }, memory);
  const axis = v(), sole = v(), back = v(), from = v(), point = v();
  let fire: ReturnType<typeof flames> | undefined, smoke: ReturnType<typeof plume> | undefined;
  let last: MatchState | undefined, now = 0, until = -1, head = 0, serial = 0, dirty = false, dead = false;

  function reset() {
    last = undefined; now = head = serial = 0; until = -1;
    for (const m of slots) { m.key = ''; m.seen = -1; m.spent = false; }
    if (fire) { fire.mesh.visible = false; fire.shape.instanceCount = 0; }
    if (smoke) {
      smoke.mesh.visible = false;
      smoke.data.trait.array.fill(0); smoke.data.trait.needsUpdate = true;
    }
  }
  // Games without this gear never reach the GPU.
  function open() {
    if (fire && smoke) return;
    fire = flames(); smoke = plume(cap);
    fire.mesh.visible = smoke.mesh.visible = false;
    scene.add(smoke.mesh, fire.mesh);
  }
  function puff(at: Vector3, push: Vector3, born: number, power: number, s: Smoke, splash: number, thin: number) {
    const { birth, drift, tone, trait } = smoke!.data;
    const i = head, n = serial++, seed = (n * .75487767 + .21) % 1, angle = n * 2.39996323;
    head = (head + 1) % cap;
    const out = (.10 + splash) * (.5 + seed), life = s.life * (.78 + .3 * seed) * (.72 + .28 * power);
    birth.setXYZW(i, at.x, at.y, at.z, born);
    drift.setXYZW(i, push.x * s.push + out * Math.cos(angle), push.y * s.push * (1 - Math.min(.8, splash)),
      push.z * s.push + out * Math.sin(angle), life);
    // Less thrust makes a narrower puff, so the column tapers to the apex.
    tone.setXYZW(i, ...s.tone, s.size * (.30 + .70 * Math.sqrt(power)) * (.86 + .28 * seed) * (small ? 1.2 : 1));
    trait.setXYZW(i, s.alpha * thin * (.45 + .55 * power), seed, s.rise * (.6 + .8 * seed), s.glow);
    until = Math.max(until, born + life);
    dirty = true;
  }

  function pick(cues: readonly GearCue[], slot: number, flying: boolean) {
    const order = flying ? launchOrder : groundOrder;
    for (const id of order) for (const c of cues) {
      if (c.slot !== slot || c.id !== id || c.age < 0 || c.age >= c.duration) continue;
      if (flying ? c.phase !== 'launch' : c.phase !== 'trigger') continue;
      if (!flying && c.age >= (ground[id].burst ?? Infinity)) continue;
      return c;
    }
  }

  function sample(s: MatchState, actors: readonly GearActor[], _ball: Vector3, cues: readonly GearCue[], reduced: boolean) {
    if (dead) return;
    if (reduced) { if (last) reset(); return; }
    if (last && (s.live < last.live - .0001 || s.live - last.live > .12 || s.ot !== last.ot)) reset();
    // A pause or a second paint of the same tick holds the smoke. The
    // clock stops at the final horn while athletes are still landing.
    let dt = 0;
    if (!last) dt = 1;
    else if (s !== last && !s.paused) {
      dt = Math.round((s.live - last.live) * 60);
      if (s.phase === 7) dt = Math.max(1, dt); // PlayPhase.Final
    }
    last = s; now += dt;
    let count = 0;
    for (const p of s.players) {
      const m = slots[p.index], actor = actors[p.index], f = actor?.frame;
      if (!m || !f) continue;
      const air = pick(cues, p.index, true), c = air ?? (p.z > .06 || p.air ? undefined : pick(cues, p.index, false));
      if (!c) { m.key = ''; continue; }
      open();
      const u = actor.b.unit, style = (air ? launch : ground)[c.id];
      const key = c.id + c.phase + c.serial, hip = (f.origin.y + f.pose[Joint.Hip].at.y) * u;
      const speed = Math.hypot(p.vx, p.vy);
      const fresh = m.key !== key || now - m.seen > 8;
      if (fresh) {
        m.key = key; m.spent = false; m.climb = Math.max(0, 3.1 - 9.8 * c.age / 60);
        if (speed > .2) m.heading.set(p.vx / speed, 0, p.vy / speed);
        else m.heading.set(p.faceX, 0, p.faceY).normalize();
      } else if (dt) {
        m.climb = mix(m.climb, (hip - m.hip) * 60 / dt, 1 - .55 ** dt);
      }
      if (!fresh && dt && c.id !== 'oneWay' && speed > .6) m.heading.set(p.vx / speed, 0, p.vy / speed);
      m.hip = hip;
      if (dt) m.seen = now;

      // Thrust follows the climb at takeoff and the push during a sprint.
      let power = smooth((c.age + 1.5) / 3) * smooth((c.duration - c.age) / 7);
      if (air) {
        // Closed at the apex. A later hop cannot light it again.
        if (m.climb < -.25) m.spent = true;
        power *= m.spent ? 0 : clamp((m.climb + .1) / 2.5) ** .72;
      } else {
        power *= smooth((speed - .9) / 1.6);
        if (style.burst) power *= 1 - smooth(c.age / style.burst);
      }
      const tier = 1 + .09 * (clamp(c.tier, 1, 3) - 1);
      for (let side = 0; side < 2; side++) {
        const foot = f.pose[shoes[side]], at = m.at[side];
        // The middle of the tread in flight, the back of the heel on the run.
        if (air) at.set(0, -3.75, 2.1); else at.set(0, -2.5, -3.9);
        at.applyQuaternion(foot.rotation).add(foot.at).add(f.origin).multiplyScalar(u);
        back.copy(m.heading).negate();
        sole.set(0, 0, 1).applyQuaternion(foot.rotation);
        if (air) {
          axis.set(0, -1, 0).applyQuaternion(foot.rotation).multiplyScalar(.62);
          axis.y -= .48;
          axis.addScaledVector(back, style.lean ?? 0).normalize();
        } else {
          axis.copy(back).setY(.07).normalize();
          sole.set(0, 1, 0);
        }
        if (Math.abs(sole.dot(axis)) > .96) sole.set(axis.y, axis.z, axis.x);
        // The heel leaving the floor opens the nozzle on each stride.
        const thrust = power * (air ? 1 : .55 + .45 * smooth((at.y - .05) / .17));
        const broken = fresh || at.distanceTo(m.from[side]) > .34 * Math.max(1, dt);
        let length = 0;
        if (style.flame && thrust > .03) {
          const burner = style.delay ? smooth((c.age - style.delay) / 20) : 1;
          length = style.flame.length * tier * (.30 + .70 * thrust) * burner;
          // Stop at the court until the shoe has made room for the jet.
          if (axis.y < -.1) length = Math.min(length, Math.max(.05, at.y / -axis.y + .04));
          if (length > .02 && count < jets) {
            const d = fire!.data;
            d.nozzle.setXYZW(count, at.x, at.y, at.z, style.flame.radius * tier * (.45 + .55 * thrust));
            d.thrust.setXYZW(count, axis.x, axis.y, axis.z, length);
            d.along.setXYZW(count, sole.x, sole.y, sole.z, Math.min(1, thrust * 2.2));
            d.edge.setXYZ(count, ...style.flame.edge);
            d.body.setXYZ(count, ...style.flame.body);
            d.core.setXYZW(count, ...style.flame.core, style.flame.diamonds ?? 0);
            count++;
          }
        }
        if (dt && thrust > .05) {
          const q = style.smoke, rate = q.rate * (small ? .5 : 1);
          // A swinging shoe that hangs in place does not stack up a pillar.
          const thin = air || broken ? 1 : clamp(at.distanceTo(m.from[side]) / (.09 * dt), .2);
          const first = broken ? dt - 1 : 0;
          for (let k = first; k < dt; k++) {
            const born = now - dt + k + 1;
            if (q.pulse && (born + side * (q.pulse >> 1)) % q.pulse > 4) continue;
            const amount = Math.floor((born + 1) * rate + side * .5) - Math.floor(born * rate + side * .5);
            for (let n = 0; n < amount; n++) {
              const t = broken ? 1 : (k + (n + 1) / amount) / dt;
              from.copy(broken ? at : m.from[side]).lerp(at, t);
              point.copy(from).addScaledVector(axis, length * .62 * thrust);
              point.y = Math.max(.02, point.y);
              const splash = air ? .9 * (1 - smooth((from.y - .05) / .35)) : 0;
              puff(point, axis, born, thrust, q, splash, thin);
            }
          }
        }
        if (dt || fresh) m.from[side].copy(at);
      }
    }
    if (!fire || !smoke) return;
    fire.shape.instanceCount = count;
    fire.mesh.visible = count > 0;
    fire.tick.value = now % 6000;
    if (count) for (const a of Object.values(fire.data)) a.needsUpdate = true;
    smoke.tick.value = now;
    smoke.mesh.visible = now < until;
    if (dirty) { for (const a of Object.values(smoke.data)) a.needsUpdate = true; dirty = false; }
  }

  function dispose() {
    if (dead) return;
    dead = true; last = undefined;
    for (const part of [fire, smoke]) {
      if (!part) continue;
      part.mesh.removeFromParent();
      part.mesh.geometry.dispose();
      part.mesh.material.dispose();
    }
    fire = smoke = undefined;
  }
  return { sample, reset, dispose };
}
