// Finish the pigment and thread passes with broad, bounded reflections.
// Head paint, transfers and hardware use their existing material treatment.
export const greenhouseFabric = /* glsl */`
  #ifdef SOFT_KIT
  {
    float openFold = 1. - smoothstep(.035, .42, occ);
    float reflected = (1. - smoothstep(.12, .69, facing))
      * smoothstep(-.44, .48, world.x - .37 * world.y)
      * (1. - smoothstep(.04, .22, key));
    float glint = smoothstep(.79, .974, sheen) * exposure;
    float finish = mix(.061, .171, smoothstep(.096, .211, gloss));
    vec3 lightReturn = vec3(.117, .166, .209) * reflected
      + glint * vec3(1., .95, .89) * (bareSkin * .086 + yarn * finish);
    // Let a saturated channel run out of highlight room before the others.
    vec3 headroom = 1. - smoothstep(vec3(.68), vec3(1.), base);
    vec3 tint = (paper + .029) * lightReturn * openFold * headroom;
    base = mix(base, min(base + tint, vec3(1.)), bareSkin + yarn);
  }
  #undef SOFT_KIT
  #endif
`;
