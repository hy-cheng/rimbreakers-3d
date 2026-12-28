import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial,
  type Object3D, RedFormat, RepeatWrapping,
} from 'three';

// One small field per venue. Different scales of the same grain break up
// the edges of long scuffs without laying down circular decals.
function grain(id: string) {
  let seed = 113;
  for (const ch of id) seed = Math.imul(seed, 31) + ch.charCodeAt(0);
  const data = new Uint8Array(256 * 256);
  for (let i = 0; i < data.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    data[i] = seed >>> 24;
  }
  const map = new DataTexture(data, 256, 256, RedFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const wear = `
  {
    vec2 p = wearPoint, q = abs(p);
    vec2 uvWear = mat2(.97,.24,-.24,.97) * p / 256.;
    float broad = texture2D(wearGrain, uvWear * vec2(.44,.69) + .31).r;
    float drag = texture2D(wearGrain, uvWear * vec2(1.3,3.9) + .58).r;
    float grit = texture2D(wearGrain, uvWear * 10.7).r;
    float fleck = texture2D(wearGrain, uvWear * 38.).r;
    float dust = .33*broad + .28*drag + .23*grit + .16*fleck;
    // Pivots under each rim, the free throw lanes and the middle circle.
    float keyWear = 1.-smoothstep(.5,2.4,length((q-vec2(9.6,0.))*vec2(.59,1.)));
    float midWear = 1.-smoothstep(.9,2.4,length(p));
    float arcWear = 1.-smoothstep(.04,.86,abs(length(q-vec2(10.5,0.))-6.75));
    float traffic = max(keyWear,midWear) + .38*arcWear;
    float stain = smoothstep(.54,.82,dust + .137*traffic);
    float chalk = smoothstep(.48,.83,1.-dust + .06*traffic);
    float strength = wearAmount * (1.-smoothstep(12.,13.,q.x)) * (1.-smoothstep(7.,8.,q.y));
    vec3 oldPaint = outgoingLight;
    float lightness = dot(oldPaint,vec3(.21,.72,.07));
    vec3 bleached = mix(oldPaint, vec3(min(.7,lightness+.31)), .028 + .145*chalk);
    vec3 rubbed = bleached * (1. - .54*stain + .22*(fleck-.5) + .12*(grit-.5));
    outgoingLight = mix(oldPaint, rubbed, strength);
  }
`;

// Use the same coordinates across the lane overlay and the floor. Wrap
// the existing venue shader so team colours, shadows and reflections stay
// intact. Ivory markings and the boundary retain their original contrast.
export function weatherCourt(root: Object3D, id: string) {
  const timber = id === 'boardwalk' || id === 'sakura' || id === 'trenchline';
  if (!timber && !['cage', 'projects', 'rooftop', 'streetcourt', 'undertow', 'quartier',
    'blocs', 'palmcove', 'platform', 'nightstore', 'dockyard', 'waterfront',
    'financialdistrict', 'firehouse', 'musclebeach', 'moonveilmanor', 'cinemasquare', 'highschooltrack'].includes(id)) return;
  const amount = timber ? .6 : 1;
  const map = grain(id);
  const seen = new Set<MeshStandardMaterial>();
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const m = node.material;
    const lane = node.name.startsWith('CourtGraphics') && /_(Coral|Pool)$/.test(m.name);
    if (!lane && !/^(Hardwood|Acrylic)/.test(node.name)) return;
    if (seen.has(m)) return;
    seen.add(m);
    // The arena release pass collects texture properties on the material.
    Object.assign(m, { wearGrain: map });
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + ':court-wear';
    m.onBeforeCompile = function(shader, renderer) {
      before.call(this, shader, renderer);
      shader.uniforms.wearGrain = { value: map };
      shader.uniforms.wearAmount = { value: amount };
      const varying = 'varying vec2 wearPoint;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>',
        'wearPoint = (modelMatrix * vec4(transformed,1.)).xz;\n#include <project_vertex>');
      shader.fragmentShader = varying + 'uniform sampler2D wearGrain; uniform float wearAmount;\n'
        + shader.fragmentShader.replace('#include <opaque_fragment>', wear + '\n#include <opaque_fragment>');
    };
  });
}
