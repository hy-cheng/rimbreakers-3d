import {
  BackSide, Color, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, Vector4,
  type Material, type Object3D, type Scene,
} from 'three';
import type { Moment } from '../play/moment';
import { mobileBudget } from '../mobileBudget';

// One small light shared by two scenes with separate renderers. It lives in
// the painted shaders instead of Three's light list, so the light count and
// every compiled program stay the same as a moment starts and ends.
// All zeroes means off, and the hooks then return the original color.
export function momentUniforms() {
  return {
    momentAt: { value: new Vector4() }, // world metres, 1 / reach²
    momentGlow: { value: new Vector4() }, // linear color × strength, strength
    momentDip: { value: 0 },
  };
}
type Uniforms = ReturnType<typeof momentUniforms>;

// Expects view-space positions as the vector back to the eye, which both the
// toon materials and Three's own materials already carry.
export const momentHead = /* glsl */`
  uniform vec4 momentAt, momentGlow;
  uniform float momentDip;
  // Direction to the source and the distance in metres.
  vec4 momentRay(vec3 toEye) {
    vec3 ray=(viewMatrix*vec4(momentAt.xyz,1.)).xyz+toEye;
    float d=max(.001,length(ray));
    return vec4(ray/d,d);
  }
  float momentFall(float d) {
    float reach=max(0.,1.-d*d*momentAt.w);
    return reach*reach/(1.+.12*d*d);
  }
  // Two painted planes. A surface wrapped around the source has no lit
  // side, so let the light reach all of it.
  float momentPlane(float nl,float d) {
    nl=mix(nl,.7,1.-smoothstep(.18,.6,d));
    return .58*smoothstep(.01,.10,nl)+.42*smoothstep(.48,.59,nl);
  }
  // White cloth and net cords clip before a colored light can show. Keep
  // the hue by scaling down only what the light pushed past white.
  vec3 momentAdd(vec3 base,vec3 light) {
    vec3 lit=base+light;
    float was=max(1.,max(base.r,max(base.g,base.b)));
    return lit*was/max(was,max(lit.r,max(lit.g,lit.b)));
  }
`;

// Skin and cloth, after all of the painted finishes. Ink stays dark.
export const momentCast = /* glsl */`
  if(momentGlow.a>0. || momentDip>0.) {
    vec4 ray=momentRay(vEye);
    // The bodies around the source keep their full value.
    base*=1.-momentDip*smoothstep(1.2,4.5,ray.w)*vec3(1.,.94,.76);
    float nl=dot(n,ray.xyz);
    float grazing=1.-smoothstep(.12,.46,facing);
    float edge=grazing*smoothstep(-.22,.24,nl);
    #ifdef SHORTS
      edge*=smoothstep(.95,2.44,abs(vLocal.x));
    #endif
    #ifdef GUSSET
      edge=0.;
    #endif
    float shine=smoothstep(.90,.97,dot(n,normalize(ray.xyz+eye)))*step(0.,nl);
    // Wrap the first plane past the side, so a body between the camera
    // and the iron still shows which shoulder faces it.
    vec3 tint=(paper*.72+.055)*momentPlane(nl*.8+.2,ray.w)
      +(paper*.5+.62)*edge
      +(.05+.20*clamp(gloss,0.,1.)+.07*skin)*shine;
    base=momentAdd(base,momentGlow.rgb*momentFall(ray.w)*tint*(1.-.55*face)*(1.-.35*clamp(occ,0.,1.)));
  }
`;

// The ball often carries the light in the hand. Color only its far edge
// there, so the leather and seams stay readable.
export const momentBall = /* glsl */`
  if(momentGlow.a>0.) {
    vec4 ray=momentRay(eye);
    float held=1.-smoothstep(.16,.5,ray.w);
    float side=mix(smoothstep(.02,.12,dot(n,ray.xyz)),1.,held);
    float edge=(1.-smoothstep(.36,.60,front))*step(.276,front);
    color=momentAdd(color,momentGlow.rgb*momentFall(ray.w)*side
      *(color*.42*(1.-held)+.26*edge)*(1.-seam));
  }
`;

// Venue materials without tone mapping miss the exposure dip.
const dim = `
  #ifndef TONE_MAPPING
    outgoingLight*=1.-momentDip;
  #endif
`;
const court = /* glsl */`
  if(momentGlow.a>0.) {
    vec4 momentL=momentRay(vViewPosition);
    vec3 momentV=normalize(vViewPosition);
    float momentNL=dot(normal,momentL.xyz);
    float momentNH=dot(normal,normalize(momentL.xyz+momentV));
    // Half brushed, half smooth: a shaped pool without a hard target ring.
    float pool=momentFall(momentL.w);
    pool=mix(pool,.10*smoothstep(.05,.075,pool)+.16*smoothstep(.17,.20,pool)
      +.30*smoothstep(.38,.43,pool),.42);
    // The reflection stretches toward the camera along polished boards.
    float streak=(.36*smoothstep(.925,.982,momentNH)+.64*smoothstep(.984,.996,momentNH))*step(0.,momentNL);
    MOMENT_SURFACE
  }
`;
const solid = court.replace('MOMENT_SURFACE', `
    outgoingLight=momentAdd(outgoingLight,momentGlow.rgb*pool
      *((diffuseColor.rgb*1.5+.09)*momentPlane(momentNL,momentL.w)+.62*streak));`);
// Clear panes barely scatter. Light the face and grazing edge instead,
// compensating for the low blend alpha.
const glass = court.replace('MOMENT_SURFACE', `
    float pane=pow(1.-min(1.,abs(dot(normal,momentV))),2.);
    vec3 reflection=mix(momentGlow.rgb,vec3(.88,.86,.81)*momentGlow.a,.54);
    outgoingLight=momentAdd(outgoingLight,reflection*pool
      *(.008+.11*(1.-smoothstep(.21,1.15,momentL.w))+.09*pane+.26*streak)/max(.5,diffuseColor.a));`);
const iron = /* glsl */`
  if(momentGlow.a>0.) {
    vec4 momentL=momentRay(momentEye);
    float plane=momentPlane(dot(normalize(momentNormal),momentL.xyz),momentL.w);
    outgoingLight=momentAdd(outgoingLight,momentGlow.rgb*momentFall(momentL.w)
      *(diffuseColor.rgb*.45+.10)*(.3+.7*plane));
  }
`;

type Kind = 'solid' | 'glass' | 'iron' | 'dim';
function hook(material: Material, kind: Kind, uniforms: Uniforms) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':moment-' + kind;
  material.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    // Boundary paint and bowl cutaways call their source material's hook.
    if (shader.uniforms.momentAt) return;
    Object.assign(shader.uniforms, uniforms);
    let head = momentHead;
    if (kind === 'iron') {
      const varying = 'varying vec3 momentEye, momentNormal;\n';
      head = varying + head;
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        momentEye = -mvPosition.xyz;
        momentNormal = normalMatrix * normal;
      `);
    }
    const paint = kind === 'solid' ? dim + solid : kind === 'glass' ? dim + glass : kind === 'iron' ? iron : dim;
    shader.fragmentShader = head + shader.fragmentShader.replace('#include <opaque_fragment>',
      paint + '\n#include <opaque_fragment>');
  };
  material.needsUpdate = true;
}

const smooth = MathUtils.smoothstep;
const accent = new Color(), white = new Color(1, .93, .84);

// A pure function of the observed moment. Repeated paints, a pause or a
// seek always give the same light.
function sample(m: Moment, uniforms: Uniforms, reach: number, gain: number, dip: number) {
  const hit = m.hitAge >= 0, air = m.launchAge >= 0;
  // Ease in so a finish without a windup never pops.
  let glow = smooth(m.age, 0, 6) * (air ? .34 : .34 * m.charge);
  if (m.kind === 'shake' && !hit)
    glow = Math.max(glow, .47 * smooth(m.age, 38, 52) * (1 - smooth(m.age, 56, 77)));
  let shade = smooth(m.age, 0, 6) * (air ? .7 + .3 * smooth(m.progress, .55, 1) : .7 * smooth(m.charge, .5, 1));
  if (hit) {
    // The pressure front carries the strike. Let reflected light die out before landing.
    const snap = m.reduced ? .68 : m.hitAge < 2 ? 1.10 : 1;
    glow = snap * (1 - smooth(m.hitAge, 3, 35));
    shade *= 1 - smooth(m.hitAge, 0, 8);
  } else if (m.landAge >= 0) {
    // A miss or a block lands without an impact.
    const fade = 1 - smooth(m.landAge, 0, 12);
    glow *= fade;
    shade *= fade;
  }
  const power = MathUtils.clamp(m.power, 0, 1);
  const strength = glow * power * gain;
  uniforms.momentAt.value.set(m.focus.x, m.focus.y, m.focus.z, 1 / (reach * reach));
  accent.set(m.color).lerp(white, .24);
  uniforms.momentGlow.value.set(accent.r * strength, accent.g * strength, accent.b * strength, strength);
  uniforms.momentDip.value = shade * power * dip * (m.reduced ? .5 : 1);
}

function clear(uniforms: Uniforms) {
  uniforms.momentGlow.value.set(0, 0, 0, 0);
  uniforms.momentDip.value = 0;
}

export function createCastLight(scene: Scene) {
  const reach = mobileBudget() ? 5 : 6.5;
  const sets = new Set<Uniforms>();
  let id: number | undefined;
  // Uniform values can be cloned with a costume. Find every live copy once
  // per moment and leave ordinary frames alone.
  function collect() {
    sets.clear();
    const seen = new Set<Uniforms['momentAt']>();
    scene.traverse(node => {
      if (!(node instanceof Mesh)) return;
      for (const material of [node.material].flat()) {
        if (!(material instanceof ShaderMaterial) || !material.uniforms.momentAt) continue;
        const uniforms = material.uniforms as unknown as Uniforms;
        if (seen.has(uniforms.momentAt)) continue;
        seen.add(uniforms.momentAt);
        sets.add(uniforms);
      }
    });
  }
  function off() {
    for (const uniforms of sets) clear(uniforms);
    sets.clear();
    id = undefined;
  }
  function update(m: Moment | undefined) {
    if (!m) {
      if (id !== undefined) off();
      return;
    }
    if (id !== m.id) {
      off();
      collect();
      id = m.id;
    }
    for (const uniforms of sets) sample(m, uniforms, reach, 1.45, .11);
  }
  return { update, dispose: off };
}

export function createArenaLight() {
  const uniforms = momentUniforms();
  // A ball passing in front of the glass is not a strike on the iron.
  // Share the exposure and position but gate the basket's reflected light.
  const goal = {...uniforms, momentGlow: {value:new Vector4()}};
  const pane = {...uniforms, momentGlow: {value:new Vector4()}};
  const reach = mobileBudget() ? 5.5 : 7;
  // Call after every other material pass. The light belongs on top of the
  // finished paint, and clones made earlier keep their own hooks.
  function mount(root: Object3D) {
    const kinds = new Map<Material, Kind>();
    const basket = new Set<Material>();
    root.traverse(node => {
      if (!(node instanceof Mesh)) return;
      let near = false, rim = false, stand = false;
      for (let at: Object3D | null = node; at && at !== root; at = at.parent) {
        near ||= /^(Hardwood|Acrylic|CourtGraphics|CourtBoundary|Deck|Apron|Goal|Hoop|Backboard)/.test(at.name);
        rim ||= at.name.startsWith('RimNet');
        stand ||= /^(Goal|Hoop|Backboard|Acrylic)/.test(at.name);
      }
      for (const material of [node.material].flat() as Material[]) {
        if (stand || rim || /Glass/.test(material.name)) basket.add(material);
        if (material instanceof MeshStandardMaterial && near)
          kinds.set(material, /Glass/.test(material.name) ? 'glass' : 'solid');
        else if (material instanceof MeshBasicMaterial && rim) {
          if (material.side !== BackSide) kinds.set(material, 'iron');
        } else if (!material.toneMapped && !kinds.has(material)
          && (material instanceof MeshBasicMaterial || material instanceof MeshStandardMaterial))
          kinds.set(material, 'dim');
      }
    });
    for (const [material, kind] of kinds) hook(material, kind, kind === 'glass' ? pane : basket.has(material) ? goal : uniforms);
  }
  // Returns the exposure scale for the rest of the venue.
  function update(m: Moment | undefined) {
    if (m) sample(m, uniforms, reach, 1.20, .11);
    else clear(uniforms);
    const transfer = m?.dunk && m.hitAge >= 0 ? 1 - smooth(m.hitAge, 3, 27) : 0;
    goal.momentGlow.value.copy(uniforms.momentGlow.value).multiplyScalar(transfer);
    // Brief reflected glint. The net and metal retain a longer afterglow.
    pane.momentGlow.value.copy(goal.momentGlow.value).multiplyScalar(m ? 1 - smooth(m.hitAge, 2, 12) : 0);
    return 1 - uniforms.momentDip.value;
  }
  return { mount, update };
}
