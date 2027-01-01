import {
  CanvasTexture, CustomBlending, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial,
  OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4,
  WebGLRenderTarget, type Camera, type Matrix4, type Scene, type WebGLRenderer,
} from 'three';
import type { Frame } from '../play/performance';
import { mobileBudget } from '../mobileBudget';
import { clamp, Joint, smooth } from '../toon/mesh';
import type { GearActor } from './gearTypes';

// Air displaced by High Rise. The finished court behind the athlete bends
// around the growing silhouette, then lies still at full size. It is drawn
// before every athlete, hand and ball, so solid figures stay untouched.
// Lengths are metres and ages are 60 Hz ticks.
export const airTicks = 32;
const reaches = [.34, .42, .50], gains = [.7, .85, 1];
// A layer no camera or light uses. Only the silhouette pass looks at it.
const outlineLayer = 29;

const step = (tier: number) => clamp(Math.round(tier), 1, 3) - 1;
// A pure function of the cue, so a pause or repeated paint holds still. The
// size already on screen at a re-entry displaces no new air.
export function airStrength(age: number, left: number, from: number, tier: number, reduced: boolean) {
  if (reduced || age <= 0 || age >= airTicks || left <= 0) return 0;
  return gains[step(tier)] * smooth(age / 5) * (1 - smooth((age - 14) / (airTicks - 14)))
    * smooth(left / 12) ** 2 * (1 - clamp(from));
}

const vertexShader = /* glsl */`
  uniform vec4 rect;
  uniform float depth;
  varying vec2 at;
  void main() {
    at = uv;
    gl_Position = vec4(rect.xy + position.xy * rect.zw, depth, 1.);
  }`;
const fragmentShader = /* glsl */`
  uniform sampler2D figure, backdrop;
  uniform vec4 bounds; // on-screen part of the crop
  uniform vec2 metre, used, legs;
  uniform float reach, strength, age;
  varying vec2 at;
  void main() {
    // Soft coverage around this pixel. Its slope points away from the body
    // and its level lines round off fingers, hair and folds of cloth.
    float cover = 0., total = 0.;
    vec2 slope = vec2(0.);
    for (int i = 0; i < TAPS; i++) {
      float r = sqrt((float(i) + .5) / float(TAPS)), a = float(i) * 2.3999632;
      vec2 o = r * vec2(cos(a), sin(a));
      float w = 1. - r * r, m = textureLod(figure, at + o * reach * metre, 3.).a * w;
      cover += m; total += w; slope -= m * o;
    }
    cover /= total;
    if (cover < .002) discard;
    float d = clamp(1. - pow(2. * cover, .36), 0., 1.);
    vec2 away = slope / max(length(slope), .0001), side = vec2(-away.y, away.x);
    // The belt and everything above it grows. Leave the planted feet alone.
    float e = strength * (1. - smoothstep(.45, .95, d)) * smoothstep(legs.x, legs.y, at.y)
      * smoothstep(0., .02, length(slope) / total);
    vec2 p = at / metre;
    float drift = .9 * sin(7. * p.y + .23 * age) + .7 * sin(9. * p.x - 5. * p.y - .19 * age);
    float wave = 6.2831853 * (1.3 * d - age / 12.) + drift;
    vec2 shift = reach * e * (away * (.25 + .20 * sin(wave)) + side * .11 * sin(wave * .7 + 2. * drift));
    float moved = length(shift);
    if (moved < .001) discard;
    vec2 from = clamp(at - shift * metre, bounds.xy, bounds.zw);
    // Premultiplied, already lit and in display colour. Thicker air only
    // shades its own ripple by a few percent and averages to nothing.
    vec4 c = texture2D(backdrop, from * used);
    c.rgb = min(c.rgb * (1. + .11 * e * cos(wave)), c.a);
    gl_FragColor = c * smoothstep(.001, .006, moved);
  }`;

type Model = GearActor['model'];
type Lens = { mesh: Mesh<PlaneGeometry, ShaderMaterial>; actor: GearActor; frame: Frame; reach: number; strength: number };

export function createGrowthAir() {
  const mobile = mobileBudget(), cap = mobile ? 384 : 1024;
  const lenses = new Map<Model, Lens>();
  let shared: ReturnType<typeof createShared> | undefined;
  const point = new Vector3();

  function createShared() {
    const target = new WebGLRenderTarget(mobile ? 128 : 224, mobile ? 160 : 288, {
      generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
    });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const backdrop = new CanvasTexture(canvas);
    backdrop.generateMipmaps = false;
    backdrop.minFilter = backdrop.magFilter = LinearFilter;
    backdrop.premultiplyAlpha = true;
    return { target, canvas, backdrop, context: canvas.getContext('2d')!, lens: new PerspectiveCamera(),
      plane: new PlaneGeometry(2, 2), solid: new MeshBasicMaterial({ side: DoubleSide }) };
  }

  // The arena and floor shadows live on two canvases below the athletes.
  // Both are complete for this frame. Copy only the part behind the player.
  function copyCourt(rect: Vector4, W: number, H: number, used: Vector2) {
    const { canvas, context, backdrop } = shared!;
    const court = document.getElementById('court') as HTMLCanvasElement | null;
    const arena = document.getElementById('arena-3d') as HTMLCanvasElement | null;
    if (!court || court.width !== W || court.height !== H) return false;
    const w = rect.z * W, h = rect.w * H, x = (rect.x - rect.z + 1) * W / 2, y = (1 - rect.y - rect.w) * H / 2;
    const fit = Math.min(1, cap / Math.max(w, h)), cw = Math.ceil(w * fit), ch = Math.ceil(h * fit);
    if (cw > canvas.width || ch > canvas.height) {
      // Coarse steps, so a moving camera does not reallocate every frame.
      canvas.width = Math.max(canvas.width, Math.ceil(cw / 128) * 128);
      canvas.height = Math.max(canvas.height, Math.ceil(ch / 128) * 128);
      backdrop.dispose();
    }
    const top = canvas.height - ch;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const layer of [arena, court]) if (layer?.width && layer.height) {
      const sx = layer.width / W, sy = layer.height / H;
      context.drawImage(layer, x * sx, y * sy, w * sx, h * sy, 0, top, cw, ch);
    }
    backdrop.needsUpdate = true;
    used.set(cw / canvas.width, ch / canvas.height);
    return true;
  }

  // Runs inside the cast's own draw, once the grown skin has its matrices.
  // Returns false when there is no court behind the athlete to bend.
  function prepare(item: Lens, renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    const { mesh, actor: { model, b }, frame, reach } = item, u = mesh.material.uniforms;
    const { width: W, height: H } = renderer.domElement;
    const { target, lens, solid } = shared!;
    const project = (at: Vector3) => point.copy(at).add(frame.origin).multiplyScalar(b.unit).project(camera);
    if (renderer.getRenderTarget()) return false;
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const joint of frame.pose) {
      project(joint.at);
      x0 = Math.min(x0, point.x); x1 = Math.max(x1, point.x);
      y0 = Math.min(y0, point.y); y1 = Math.max(y1, point.y);
    }
    const hip = project(frame.pose[Joint.Hip].at).y;
    project(frame.pose[Joint.Chest].at);
    u.depth.value = point.z;
    const depth = -point.copy(frame.pose[Joint.Chest].at).add(frame.origin).multiplyScalar(b.unit)
      .applyMatrix4(camera.matrixWorldInverse).z;
    const P = (camera.projectionMatrix as Matrix4).elements, mx = P[0] / depth, my = P[5] / depth;
    // Flesh and hair beyond the joints, the bent air, and what it looks up.
    const pad = .34 + 1.4 * reach, feet = y0;
    x0 -= pad * mx; x1 += pad * mx; y0 -= pad * my; y1 += pad * my;
    const rect = (u.rect.value as Vector4).set((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2);
    if (!(depth > 0) || x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return false;
    if (!copyCourt(rect, W, H, u.used.value)) return false;
    const ux = (x: number) => (x - x0) / (x1 - x0), uy = (y: number) => (y - y0) / (y1 - y0);
    u.bounds.value.set(Math.max(0, ux(-1)) + .003, Math.max(0, uy(-1)) + .003,
      Math.min(1, ux(1)) - .003, Math.min(1, uy(1)) - .003);
    u.metre.value.set(mx / (x1 - x0), my / (y1 - y0));
    u.legs.value.set(uy(feet + .35 * (hip - feet)), uy(feet + 1.05 * (hip - feet)));

    lens.matrixAutoUpdate = lens.matrixWorldAutoUpdate = false;
    lens.matrixWorld.copy(camera.matrixWorld);
    lens.matrixWorldInverse.copy(camera.matrixWorldInverse);
    lens.projectionMatrix.set(1 / rect.z, 0, 0, -rect.x / rect.z, 0, 1 / rect.w, 0, -rect.y / rect.w,
      0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix);
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    lens.layers.set(outlineLayer);
    const material = scene.overrideMaterial, auto = scene.matrixWorldAutoUpdate;
    const figure: Mesh[] = [];
    model.group.traverse(o => { if (o instanceof Mesh && o.name !== 'Contour') figure.push(o); });
    try {
      for (const part of figure) part.layers.enable(outlineLayer);
      scene.overrideMaterial = solid;
      scene.matrixWorldAutoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, lens);
    } finally {
      renderer.setRenderTarget(null);
      for (const part of figure) part.layers.disable(outlineLayer);
      scene.overrideMaterial = material;
      scene.matrixWorldAutoUpdate = auto;
    }
    return true;
  }

  function create(actor: GearActor, frame: Frame): Lens {
    shared ??= createShared();
    const mesh = new Mesh(shared.plane, new ShaderMaterial({
      vertexShader, fragmentShader, defines: { TAPS: mobile ? 28 : 48 },
      uniforms: {
        figure: { value: shared.target.texture }, backdrop: { value: shared.backdrop },
        rect: { value: new Vector4() }, bounds: { value: new Vector4(0, 0, 1, 1) },
        metre: { value: new Vector2() }, used: { value: new Vector2(1, 1) }, legs: { value: new Vector2(0, 1) },
        depth: { value: 0 }, reach: { value: 0 }, strength: { value: 0 }, age: { value: 0 },
      },
      transparent: false, depthTest: true, depthWrite: false, toneMapped: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
    }));
    mesh.name = 'Gear air';
    mesh.frustumCulled = false;
    // After the goal's depth, before exhaust and every solid figure.
    mesh.renderOrder = -9.5;
    const item: Lens = { mesh, actor, frame, reach: 0, strength: 0 };
    mesh.onBeforeRender = (renderer, scene, camera) => {
      mesh.material.uniforms.strength.value = prepare(item, renderer, scene as Scene, camera) ? item.strength : 0;
    };
    return item;
  }

  // The frame locates the drawn body. Nothing here changes it.
  function show(actor: GearActor, frame: Frame, tier: number, age: number, strength: number) {
    const scene = actor.model.group.parent;
    if (!scene || strength < .004) return hide(actor.model);
    let item = lenses.get(actor.model);
    if (!item) lenses.set(actor.model, item = create(actor, frame));
    Object.assign(item, { actor, frame, strength, reach: reaches[step(tier)] });
    const { mesh } = item;
    mesh.material.uniforms.reach.value = item.reach;
    mesh.material.uniforms.age.value = age;
    if (mesh.parent !== scene) scene.add(mesh);
    mesh.visible = true;
  }
  function hide(model: Model) {
    const item = lenses.get(model);
    if (item) item.mesh.visible = false;
  }
  function reset() {
    for (const { mesh } of lenses.values()) mesh.visible = false;
  }
  function dispose() {
    for (const { mesh } of lenses.values()) { mesh.removeFromParent(); mesh.material.dispose(); }
    lenses.clear();
    if (!shared) return;
    shared.target.dispose(); shared.backdrop.dispose(); shared.plane.dispose(); shared.solid.dispose();
    shared = undefined;
  }
  return { show, hide, reset, dispose };
}
