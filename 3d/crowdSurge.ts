import { Vector4, type Material } from 'three';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import type { GoalHit } from './goalImpact';

const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;

// Zero leaves the usual crowd alone. Only the big tiers send a wave.
export function surgeStrength(hit?: GoalHit) {
  if (!hit?.dunk) return 0;
  const action = hit.action ?? hit.finish?.players[hit.finish.owner]?.actionId;
  if (action === 64 || hit.finish?.ultimate) return 1;
  if (hit.poster) return .75;
  return action === 43 || action === 45 || action === 46 ? .5 : 0;
}

// Seconds from contact until a seat answers, and how long it moves. The last
// seat finishes inside the 1.05 s life of a goal hit, so no history is kept.
export const surgeTiming = { start: .05, perMetre: .021, travel: .48, jitter: .05, length: .42 };
const { start, perMetre, travel, jitter, length } = surgeTiming;

const f = (value: number) => value.toFixed(3);
const pars = /* glsl */ `
uniform vec4 surge; // rim x, rim z, seconds since contact, strength
float surgeAge(vec3 seat, float seed) {
  vec3 world = (modelMatrix * vec4(seat,1.)).xyz;
  float away = length(world.xz-surge.xy) + .8*max(0.,world.y);
  return (surge.z - ${f(start)} - min(${f(travel)},away*${f(perMetre)}) - ${f(jitter)}*seed) / ${f(length)};
}
// Hold the general cheer until the wave reaches this seat.
float surgeGate(vec3 seat, float seed) {
  return surge.w > 0. ? smoothstep(0.,.45,surgeAge(seat,seed)) : 1.;
}
// Flinch away from the basket, then rise through the shoulders. Feet stay put.
vec3 surgeMove(vec3 seat, float tall, float seed) {
  if (surge.w <= 0.) return vec3(0.);
  float u = clamp(surgeAge(seat,seed),0.,1.);
  vec3 world = (modelMatrix * vec4(seat,1.)).xyz;
  vec2 ray = world.xz-surge.xy;
  float away = length(ray);
  float power = surge.w * mix(1.,.45,smoothstep(6.,26.,away)) * tall;
  float recoil = sin(3.14159*min(1.,u*2.2));
  float rise = sin(3.14159*clamp(u*1.35-.35,0.,1.));
  vec2 back = ray/max(.001,away) * power * (.13*recoil-.05*rise);
  return vec3(back.x,power*(.15*rise-.05*recoil),back.y) * mat3(modelMatrix);
}
`;

export class CrowdSurge {
  readonly value = new Vector4();
  private readonly attached = new WeakSet<Material>();

  update(cam: CourtCamera, state?: MatchState) {
    // Scenery previews can pass a bare lens with no baskets in play.
    const home = cam.goalHits?.[0], away = cam.goalHits?.[1];
    const a = surgeStrength(home), b = surgeStrength(away);
    // Follow the newer basket if both are still moving.
    const side = b > 0 && (a <= 0 || away!.age < home!.age) ? 1 : 0;
    const power = side ? b : a;
    if (!power) {
      this.value.w = 0;
      return;
    }
    const hit = (side ? away : home)!;
    const inset = hit.finish?.rimInset ?? state?.rimInset ?? 1.5;
    this.value.set((side ? -1 : 1) * (cam.courtLen / 2 - inset), 0, hit.age,
      power * (reducedMotion?.matches ? .3 : 1));
  }

  // GLSL expressions name the seat, height above it and a stable 0..1 seed.
  attach(material: Material, seat: string, tall: string, seed: string, scale = '1.') {
    if (this.attached.has(material)) return;
    this.attached.add(material);
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ':surge';
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.surge = { value: this.value };
      shader.vertexShader = pars + shader.vertexShader.replace('#include <project_vertex>',
        `transformed += surgeMove(${seat},${scale}*(${tall}),${seed});\n#include <project_vertex>`);
    };
  }

  // The painted poses already rise, pump and clap. Let the wave release them.
  attachSilhouettes(material: Material) {
    if (this.attached.has(material)) return;
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.vertexShader = shader.vertexShader.replaceAll('crowd.y',
        '(crowd.y*surgeGate(feet.xyz,abs(variety.w)))');
    };
    this.attach(material, 'feet.xyz', 'step(0.,variety.w)*(transformed.y-feet.y)', 'abs(variety.w)');
  }
}
