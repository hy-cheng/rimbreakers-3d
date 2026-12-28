import { Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { teamColor } from '../2d/ink';
import { broadcastColor, teamUniform } from '../2d/teamUniform';

export function homePaintColor() {
  return broadcastColor(0) ?? teamUniform(0)?.primary ?? teamColor(0);
}

// A loaded arena can host consecutive matchups without rebuilding its materials.
export function mountHomePaint(root: Object3D) {
  const color = new Color();
  let previous = '';
  const refresh = () => {
    const hex = homePaintColor();
    if (hex !== previous) {
      color.set(hex);
      previous = hex;
    }
  };
  refresh();
  const seen = new Set<MeshStandardMaterial>();
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const m = node.material;
    const road = m.name === 'Road' && m.customProgramCacheKey().startsWith('carsbrook:');
    if (!road && (!node.name.startsWith('CourtGraphics') ||
        !['Paint_Coral', 'SA_Coral', 'RT_Pool'].includes(m.name))) return;
    if (seen.has(m)) return;
    seen.add(m);
    const before = m.onBeforeCompile;
    const cache = m.customProgramCacheKey();
    m.customProgramCacheKey = () => cache + ':home-key';
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      // The pro floors already mask their keys and apply the maple grain.
      if (shader.uniforms.proKey) {
        shader.uniforms.proKey.value = color;
        return;
      }
      shader.uniforms.homePaint = { value: color };
      const varying = 'varying vec3 keyPosition;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
        keyPosition = (modelMatrix * vec4(transformed, 1.)).xyz;
        #include <project_vertex>
      `);
      // The same material also covers the apron. Carsbrook has asphalt
      // beneath the lines instead of lane quads, so retain its chip pattern.
      shader.fragmentShader = varying + 'uniform vec3 homePaint;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec2 keyXZ = abs(keyPosition.xz);
          if (abs(keyPosition.y) < .03 && keyXZ.x >= 7. && keyXZ.x <= 12. && keyXZ.y <= 1.97) {
            diffuseColor.rgb = homePaint${road ? ' * clamp(diffuseColor.g / .13, .35, 1.5)' : ''};
          }
        `);
    };
    m.needsUpdate = true;
  });
  return refresh;
}
