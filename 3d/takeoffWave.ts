import { FramebufferTexture, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { PlayPhase, type MatchState } from '../../sim/types';
import { orbitalShot } from '../abilities';

const duration = .44;

// One pressure front per launch. The simulation may deliver the same pose
// repeatedly during a freeze, or skip over the takeoff marker at low FPS.
export class TakeoffWave {
  private readonly uniforms = {
    court: { value: null as FramebufferTexture | null },
    origin: { value: new Vector2() },
    size: { value: new Vector2() },
    viewport: { value: new Vector2() },
    progress: { value: 0 },
  };
  readonly mesh = new Mesh(new PlaneGeometry(5.4, 5.4), new ShaderMaterial({
    uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 offsetM;
      varying vec3 eye;
      varying vec2 screenDirection;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        offsetM = world.xz - modelMatrix[3].xz;
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
        vec4 center = projectionMatrix * viewMatrix * modelMatrix[3];
        screenDirection = gl_Position.xy / gl_Position.w - center.xy / center.w;
      }`,
    fragmentShader: `
      uniform sampler2D court;
      uniform vec2 origin, size, viewport;
      uniform float progress;
      varying vec2 offsetM;
      varying vec3 eye;
      varying vec2 screenDirection;
      void main() {
        float radius = .19 + 2.12 * progress * (2. - progress);
        float dist = length(offsetM);
        float q = (dist - radius) / (.115 + .095 * progress);
        float crest = exp(-q*q);
        float echo = exp(-pow(abs(q + 2.3), 2.)) * .33;
        float fade = 1. - smoothstep(.21, 1., progress);
        if ((crest + echo) * fade < .005) discard;
        vec2 radial = offsetM / max(.001, dist);
        float slope = 3.2 * (q * crest + (q + 2.3) * echo);
        vec3 normal = normalize(vec3(radial.x * slope, 1., radial.y * slope));
        float fresnel = pow(1. - abs(dot(normal, normalize(eye))), 3.);
        vec2 pixel = gl_FragCoord.xy - origin;
        vec2 edge = min(pixel, size - pixel);
        float alpha = smoothstep(0., 10., min(edge.x, edge.y)) * fade;
        // Refract a copy of the lit court, including paint, wood and shadows.
        // Both the source and output are in the display's color space.
        vec2 delta = screenDirection * viewport * .5;
        vec2 warp = delta * (.085 * slope / max(.45, dist));
        vec3 floorColor = texture2D(court, clamp((pixel + warp) / size, 0., 1.)).rgb;
        float shine = (crest + echo) * (.27 + .86 * fresnel);
        vec3 color = mix(floorColor * (1. - .23 * max(-slope, 0.)), vec3(.88,.97,1.), min(shine,1.));
        gl_FragColor = vec4(color, alpha);
      }`,
  }));

  private fired = false;
  private owner = -1;
  private playTime = -1;
  private lastLive = -1;
  private start = -Infinity;
  private readonly projected = new Vector3();

  constructor() {
    const { mesh, uniforms } = this;
    mesh.name = 'Takeoff pressure wave';
    mesh.visible = false;
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 10000;
    // A single depth-tested floor patch. Avoid a second arena pass and
    // allocate nothing while the wave is idle.
    mesh.onBeforeRender = (renderer, _scene, camera) => {
      const { width, height } = renderer.domElement;
      uniforms.viewport.value.set(width, height);
      const w = Math.min(768, width), h = Math.min(512, height);
      if (uniforms.size.value.x !== w || uniforms.size.value.y !== h) {
        uniforms.court.value?.dispose();
        const texture = new FramebufferTexture(w, h);
        texture.minFilter = texture.magFilter = LinearFilter;
        uniforms.court.value = texture;
        uniforms.size.value.set(w, h);
      }
      const pt = this.projected.copy(mesh.position).project(camera);
      uniforms.origin.value.set(
        Math.round(Math.max(0, Math.min(width - w, ((pt.x + 1) * width - w) / 2))),
        Math.round(Math.max(0, Math.min(height - h, ((pt.y + 1) * height - h) / 2))),
      );
      renderer.copyFramebufferToTexture(uniforms.court.value!, uniforms.origin.value);
    };
  }

  reset() {
    this.mesh.visible = this.fired = false;
    this.owner = this.playTime = this.lastLive = -1;
    this.start = -Infinity;
    this.uniforms.court.value?.dispose();
    this.uniforms.court.value = null;
    this.uniforms.size.value.set(0, 0);
  }

  update(s?: MatchState) {
    this.mesh.visible = false;
    if (!s?.players) return;
    if (s.live < this.lastLive) this.reset();
    this.lastLive = s.live;
    const p = s.players[s.owner];
    const dunk = s.phase === PlayPhase.Dunk;
    const shot = orbitalShot(s);
    const elapsed = s.playElapsed ?? 0;
    if (!p || (!dunk && !shot)) {
      this.fired = false;
      this.owner = -1;
    } else {
      if (this.owner !== p.index || elapsed < this.playTime) this.fired = false;
      this.owner = p.index;
      this.playTime = elapsed;
      const takeoff = s.dunkTakeoff ?? s.playTakeoff;
      const marked = dunk && takeoff != null && takeoff >= 0 && s.playElapsed != null;
      // Older snapshots expose only the ball's 2.2 m launch socket while
      // the shooter rises. Neither the initial drift nor a regular jumper fires.
      const height = shot ? Math.max(p.z, s.ballZ - 2.2) : p.z;
      const lift = marked ? elapsed - takeoff : height - .015;
      if (!this.fired && lift >= 0) {
        this.fired = true;
        // Switching stages in mid-flight must never create a new takeoff.
        if (marked ? lift < .12 : height < .6 && (!shot || elapsed < .55)) {
          this.start = s.live - (marked ? lift : 0);
          this.mesh.position.set(p.x, .035, p.y);
          this.mesh.updateMatrixWorld(true);
        }
      }
    }
    const t = (s.live - this.start) / duration;
    this.uniforms.progress.value = t;
    this.mesh.visible = t >= 0 && t < 1;
  }
}
