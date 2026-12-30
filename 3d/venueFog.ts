import { Fog, FogExp2, type Camera, type Scene } from 'three';

// Match the horizon of each sky. The depth range is shared with Iron Tide.
export function venueFog(id: string) {
  switch (id) {
    case 'musclebeach':
    case 'undertow': return new Fog(0xcbe0e8);
    case 'boardwalk': return new Fog(0xd3a0ae);
    case 'dockyard': return new Fog(0xf1b3a0);
    case 'moonveilmanor': return new Fog(0x455e94);
    case 'rooftop': return new FogExp2(0x8598bd, .0052);
    case 'streetcourt': return new FogExp2(0xc8dcdf, .0068);
    default: return null;
  }
}

export function positionVenueFog(fog: Scene['fog'], lens: Camera) {
  if (!(fog instanceof Fog)) return;
  // Three measures depth from the lens. Anchor the clear area to midcourt
  // through a possession change and the longer lens in Broadcast.
  const centreDepth = -lens.matrixWorldInverse.elements[14];
  fog.near = centreDepth + 31;
  fog.far = centreDepth + 71;
}

// The distant painted shores share a texture with the sky. Taper the fog
// above the waterline so the sky retains its clouds and the setting sun.
export function horizonFog(waterline: number, clearSky: number) {
  return `
    #ifdef USE_FOG
      float horizon = 1. - smoothstep(${waterline}, ${clearSky}, vMapUv.y);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, horizon * smoothstep(fogNear, fogFar, vFogDepth));
    #endif
  `;
}
