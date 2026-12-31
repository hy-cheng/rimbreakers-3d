import {
  Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, type Vector3,
} from 'three';

const life = 30;

// A thin, uneven front pushes the loose dust outward. Smaller eddies lag
// behind it and rise as the front slows. All lengths are in court metres.
const vertexShader = /* glsl */`
  attribute vec4 plume;
  uniform float age, force;
  varying vec2 sheet;
  varying float seed, opacity, lift;

  void main() {
    float mass = plume.z;
    seed = plume.w;
    float t = clamp((age - seed * 1.8 + .75) / (23. + mass * 6.), 0., 1.);
    float travel = 1. - (1. - t) * (1. - t) * (1. - t);
    float roll = sin(pow(t, .74) * 3.14159);
    float front = .06 + (.98 + .76 * force) * travel;
    vec2 dir = plume.xy;
    vec2 curl = vec2(-dir.y, dir.x) * (seed - .5) * .29 * roll;
    vec2 ground = dir * front + curl;
    float height = .018 + (.09 + .17 * seed) * roll * (.40 + .75 * mass);
    vec4 eye = modelViewMatrix * vec4(ground.x, height, ground.y, 1.);

    // Face the camera at each puff's own depth. From above we see more
    // of its footprint. Fade below court level instead of drawing a seam.
    float width = (.20 + .27 * mass + .13 * seed) * (.48 + .64 * travel);
    float up = viewMatrix[1][1];
    float high = width * (.40 + .22 * seed + .40 * abs(viewMatrix[1][2]));
    sheet = position.xy;
    eye.xy += sheet * vec2(width, high);
    lift = height + sheet.y * high * up;
    opacity = smoothstep(0., .105, t) * (1. - smoothstep(.26, 1., t))
      * (.34 + .66 * force) * (.26 + .35 * mass);
    gl_Position = projectionMatrix * eye;
  }`;

const fragmentShader = /* glsl */`
  uniform float age;
  varying vec2 sheet;
  varying float seed, opacity, lift;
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
  }
  void main() {
    float r = dot(sheet, sheet);
    if (r >= 1. || lift <= 0. || opacity < .003) discard;
    vec2 p = sheet * 2.3 + seed * 47. - vec2(.009,.046) * age;
    float curl = noise(p);
    float grit = noise(p * 2.7 + curl);
    float veil = 1. - smoothstep(.0, 1., r + .30 * (curl - .5));
    float a = opacity * veil * (.05 + .86 * curl + .65 * grit)
      * smoothstep(0., .036, lift) * (1. - smoothstep(.65, 1., r));
    // A denser underside lifts into fine, dry powder. Keep contrast on both
    // light hardwood and dark pavement without changing the court material.
    float fine = smoothstep(.01, .19, lift + .18 * (curl - .55) + .08 * (grit - .5));
    vec3 dust = mix(vec3(.43,.375,.32), vec3(.98,.96,.91), fine);
    gl_FragColor = vec4(dust, min(.62, a));
  }`;

// One draw. Reuse a fixed spread at every camera angle and replay tick.
export function createTakeoffDust(mobile: boolean) {
  const count = mobile ? 32 : 52;
  const shape = new InstancedBufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  shape.setIndex([0,1,2, 0,2,3]);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996323;
    const seed = (i * .75487767 + .21) % 1;
    const mass = (i * .438579 + .56) % 1;
    const radius = (.78 + .26 * seed) * (i % 5 ? 1 : .60);
    data.set([radius * Math.cos(angle), radius * Math.sin(angle), mass, seed], i * 4);
  }
  shape.instanceCount = count;
  shape.setAttribute('plume', new InstancedBufferAttribute(data, 4));
  const uniforms = { age: { value: 0 }, force: { value: 0 } };
  const mesh = new Mesh(shape, new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, depthWrite: false, transparent: true, toneMapped: false,
  }));
  mesh.name = 'Takeoff dust';
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 10002;
  function show(at: Vector3, age: number, force: number, reduced: boolean) {
    mesh.visible = !reduced && age >= 0 && age < life && force > 0;
    if (!mesh.visible) return;
    mesh.position.copy(at).setY(0);
    // ArenaScene freezes the static venue. Upload the shoe transform ourselves.
    mesh.updateMatrixWorld(true);
    uniforms.age.value = age;
    uniforms.force.value = Math.min(1, force);
  }
  return { mesh, show };
}
