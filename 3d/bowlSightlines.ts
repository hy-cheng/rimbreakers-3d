import { type Material, MathUtils, Mesh, type Object3D, Vector4 } from 'three';
import type { CourtCamera } from '../court';

// A low turn can enter a portal from behind. The lens near plane slices
// through the lintel and leaves the farther jamb across the paint. Clear
// the whole end, up to its join with the far row or diagonal entrance.
// On the sideline only the closest part of the long bank needs to clear.
function soften(material: Material, cut: Vector4, anchor: string, corner: number) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':bowl-cut:' + anchor + corner;
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.bowlCut = {value: cut};
    const common = 'uniform vec4 bowlCut; varying vec3 bankView;\n';
    shader.vertexShader = common + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec2 fromEye = ${anchor};
        bankView = vec3(cameraPosition.xz + fromEye,dot(fromEye,bowlCut.zw));
      `);
    // Test the seam per fragment so long panels stay solid up to the
    // edge, including triangles that span multiple bays. Use the same
    // coverage sample for all the layers as the camera crosses the wall.
    shader.fragmentShader = common + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        float endBank = bankView.x * sign(bowlCut.x) > 14.26 && bankView.y > ${corner}
          ? abs(bowlCut.x) : 0.;
        float sideBank = bankView.y > 8.29 ? bowlCut.y*(1.-smoothstep(9.65,10.42,bankView.z)) : 0.;
        float hidden = max(endBank,sideBank);
        if (hidden > 0.) {
          float sampleAt = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if (sampleAt < hidden) discard;
        }
      `);
  };
}

export function mountBowlSightlines(root: Object3D, id: string) {
  const corner = id === 'solstice' ? -6.82 : -10.81;
  const cut = new Vector4();
  const banks = new Set<Mesh>();
  for (const name of ['Stands','BroadcastCutawayStands']) {
    root.getObjectByName(name)?.traverse(node => {
      if (node instanceof Mesh) banks.add(node);
    });
  }

  // Some exported materials (notably steel and ink) also cover goals
  // or the apron. Preserve those originals and their shader hooks.
  const shared = new Set<Material>();
  root.traverse(node => {
    if (node instanceof Mesh && !banks.has(node)) {
      for (const m of [node.material].flat()) shared.add(m);
    }
  });
  const patched = new Map<Material,Material>();
  for (const node of banks) {
    // Fans have a common foot anchor, even in silhouette instances
    // whose heads and arms are generated in the vertex shader.
    const anchor = node.geometry.hasAttribute('feet')
      ? '(modelMatrix * vec4(feet.xyz,1.)).xz - cameraPosition.xz'
      : node.geometry.hasAttribute('profileCell')
        ? '(modelMatrix * vec4(position,1.)).xz - cameraPosition.xz'
        : '(mvPosition.xyz * mat3(viewMatrix)).xz';
    const patch = (source: Material) => {
      const cached = patched.get(source);
      if (cached) return cached;
      const m = shared.has(source) ? source.clone() : source;
      m.onBeforeCompile = source.onBeforeCompile;
      m.customProgramCacheKey = source.customProgramCacheKey;
      soften(m,cut,anchor,corner);
      patched.set(source,m);
      return m;
    };
    node.material = Array.isArray(node.material) ? node.material.map(patch) : patch(node.material);
  }

  return (cam: CourtCamera) => {
    // A floor-level camera inside the players' entrance looks along
    // the passage. Only the high orbit needs to see through the seats.
    if (cam.getCameraMode() !== '2k' || (id !== 'finals' && cam.lens.position.y < 2.5)) {
      cut.set(0,0,0,0);
      return;
    }
    const eye = cam.lens.position;
    const view = cam.lens.matrixWorld.elements;
    const length = Math.hypot(view[8],view[10]) || 1;
    cut.set(
      Math.sign(eye.x) * MathUtils.smoothstep(Math.abs(eye.x),12.9,15.28),
      MathUtils.smoothstep(eye.z,7.68,9.84),
      -view[8]/length, -view[10]/length);
  };
}
