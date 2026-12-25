import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Object3D } from 'three';

// The GLBs use four overlapping 6 cm strips. When a whole horizontal
// edge crosses an MSAA sample at once its apparent brightness jumps.
// Replace just those triangles with a single mitered ring. Its extra
// margin gives the shader room to filter the paint at long distances.
export function stabilizeBoundaries(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh) || !node.name.startsWith('CourtGraphics')
      || !(node.material instanceof MeshStandardMaterial) || !node.material.name.endsWith('_Ivory')) return;
    const geometry: BufferGeometry = node.geometry;
    const index = geometry.index;
    if (!index) return;
    const p = geometry.getAttribute('position');
    const corner = (i: number) => Math.abs(Math.abs(p.getX(i)) - 12) < .06
      && Math.abs(Math.abs(p.getZ(i)) - 7) < .06;
    const keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      if (!(corner(a) && corner(b) && corner(c))) keep.push(a, b, c);
    }
    if (index.count - keep.length !== 24) return;
    geometry.setIndex(keep);

    const ring = new BufferGeometry();
    const points: number[] = [], triangles: number[] = [];
    for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const i = points.length / 3, j = (i + 2) % 8;
      for (const margin of [.4, -.4]) points.push(x * (12 + margin), .006, z * (7 + margin));
      triangles.push(i, j, i + 1, i + 1, j, j + 1);
    }
    ring.setAttribute('position', new Float32BufferAttribute(points, 3));
    ring.setIndex(triangles);
    ring.computeVertexNormals();

    const source = node.material;
    const paint = source.clone();
    paint.transparent = true;
    paint.depthWrite = false;
    paint.polygonOffset = true;
    paint.polygonOffsetUnits = -2;
    paint.customProgramCacheKey = () => source.customProgramCacheKey() + ':boundary';
    paint.onBeforeCompile = (shader, renderer) => {
      // Keep venue-specific shading, including Carsbrook's tree shadows.
      source.onBeforeCompile(shader, renderer);
      const varying = 'varying vec2 courtPosition;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        courtPosition = position.xz;
      `);
      shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 edge = abs(courtPosition) - vec2(12., 7.);
        vec2 pixel = max(fwidth(courtPosition), vec2(.00001));
        // Maintain a two-pixel footprint when the real stripe is subpixel.
        vec2 width = max(vec2(.03), pixel);
        float outside = max((edge.x - width.x) / pixel.x, (edge.y - width.y) / pixel.y);
        float inside = max((edge.x + width.x) / pixel.x, (edge.y + width.y) / pixel.y);
        diffuseColor.a *= clamp(.5 - outside, 0., 1.) * clamp(.5 + inside, 0., 1.);
        #include <opaque_fragment>
      `);
    };
    const boundary = new Mesh(ring, paint);
    boundary.name = 'CourtBoundary';
    boundary.receiveShadow = true;
    boundary.matrixAutoUpdate = false;
    node.add(boundary);
  });
}
