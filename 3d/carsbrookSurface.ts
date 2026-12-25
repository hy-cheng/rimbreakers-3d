import {
  CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshStandardMaterial, Object3D, RepeatWrapping,
} from 'three';

// Ground coordinates follow the GLB in metres. Green holds the canopy above the
// verges, blue the broad shade, red the repairs. Mips give leaves a penumbra
// without blurring the fractures. The junction is at (-19.25, +7.73).
function groundMaps() {
  let seed = 318581;
  function roll() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const bytes = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < bytes.length; i++) bytes[i] = roll() * 256;
  const noise = new DataTexture(bytes, 512, 512);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.magFilter = LinearFilter;
  noise.minFilter = LinearMipmapLinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;

  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.translate(1024, 512);
  ctx.scale(2048 / 96, 2048 / 96);
  // A few large limbs fan out from each crown. Keep broad openings in the
  // canopy and smaller shafts of sunlight between individual sprays.
  for (const [x, z, rx, rz, tilt, opacity] of [
    [-6.9, 1.2, 6.8, 4.1, -.52, .26], [-9.1, -6.7, 4.2, 3, -.6, .31],
    [-15.9, 6.5, 2.8, 5.8, .27, .28], [10.9, -3.8, 5.6, 4.1, .52, .3],
    [15.3, 7.1, 3.3, 5.4, -.44, .21], [19.3, -6.2, 5.2, 2.8, .28, .18],
    [-28.7, 5.4, 3.1, 6.7, -.49, .18], [-31.4, -5.2, 5.7, 3.5, .39, .22],
    [-41, 1, 3, 7.1, .31, .15], [32, -4, 5.8, 4.2, -.5, .17],
    [38.5, 4, 3.4, 5.3, .45, .22], [-17, 19, 3.8, 4, -.25, .3],
  ]) {
    ctx.fillStyle = `rgba(0,255,0,${opacity})`;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + roll() * .5, reach = .27 + roll() * .66;
      const dz = Math.sin(a) * reach * rz, dx = Math.cos(a) * reach * rx + tilt * dz;
      for (let j = 0; j < 10; j++) {
        const t = .24 + roll() * .8;
        const cx = x + dx * t + (roll() - .5) * 1.35;
        const cz = z + dz * t + (roll() - .5) * 1.35;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const px = cx + (roll() - .5) * 1.1, pz = cz + (roll() - .5) * .94;
          ctx.moveTo(px, pz);
          ctx.ellipse(px, pz, .12 + roll() * .25, .07 + roll() * .14, a, 0, 2 * Math.PI);
        }
        ctx.fill();
      }
    }
  }

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = ctx.lineCap = 'round';
  // Overlapping branches carry the shade from the verge across the keys.
  // The gaps between them leave pools of light near centre court.
  for (const [x, z, rx, rz, angle, strength] of [
    [-6.6, -1.3, 7.5, 4.6, -.48, .65], [-3.8, 2.5, 6.6, 2.4, .58, .42],
    [-12.4, -4.7, 5.1, 2.8, .26, .45], [-15.9, 3.9, 6.1, 2.2, 1.13, .36],
    [6.7, -1.2, 8.3, 3.8, -.77, .53], [10.5, 2.4, 5.1, 3.5, .44, .46],
    [1.3, -6.5, 5.7, 2.3, -.46, .26],
  ]) {
    ctx.fillStyle = `rgba(0,0,255,${strength})`;
    ctx.beginPath();
    ctx.ellipse(x, z, rx, rz, angle, 0, 2 * Math.PI);
    ctx.fill();
  }
  function fracture(x: number, z: number, u: number, v: number, jitter: number) {
    const distance = Math.hypot(u - x, v - z);
    if (distance < .075) {
      ctx.lineTo(u, v);
      return;
    }
    const offset = (roll() - .5) * jitter;
    const mx = (x + u) / 2 + offset * (v - z), mz = (z + v) / 2 - offset * (u - x);
    fracture(x, z, mx, mz, jitter);
    fracture(mx, mz, u, v, jitter);
  }
  function seam(width: number, strength: number, ...path: number[]) {
    ctx.beginPath();
    ctx.moveTo(path[0], path[1]);
    for (let i = 2; i < path.length; i += 2) {
      fracture(path[i - 2], path[i - 1], path[i], path[i + 1], width > .08 ? .11 : .32);
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(255,0,0,${strength})`;
    ctx.stroke();
  }
  // Worn tar repairs leading out of Kris Ct and smaller cracks in the wheel paths.
  seam(.31, .34, -16.8, 8, -17, 5.2, -17.8, 3.8, -18.2, 1.7, -18.95, 1.1, -20.8, 1.3, -21, 3.7);
  seam(.12, .32, -20.8, 1.3, -22.1, .45, -23.4, .48, -23.6, -1.9);
  seam(.045, .84, -15, 7.8, -15.4, 4, -17.8, 3.8, -19, 4.2, -23, 4, -26, 4.8);
  seam(.035, .71, -18.2, 1.7, -16.4, .3, -15.9, -2, -14.8, -5.7);
  seam(.024, .76, 5, 5.2, 1, 5.4, -.8, 5.15, -2.2, 5.4);
  seam(.022, .65, 9, -6.7, 11, -5.8, 14.8, -5.7, 15.6, -5);
  // Wide, faded infill and darker edges where the junction was patched.
  seam(.85, .39, -15.8, 7.4, -16.9, 5.3, -17.8, 3.8);
  seam(.47, .42, -17.8, 3.8, -19, 4.2, -21, 3.7, -21.2, 1.4, -19, 1.1);
  seam(.78, .52, -16.3, -6.5, -16.9, -6.4);
  seam(1.25, .38, -23.7, -5.6, -24.4, -3.4, -24.2, -.3);
  seam(.63, .48, 16.5, 3.1, 19.4, 3.5, 19.8, 1.2, 22.4, 1.3);
  seam(1.1, .36, 22.7, -5.6, 23.3, -2.1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 35; i++) {
      const x = side * (16 + roll() * 26), z = (roll() - .5) * 14;
      const dx = (roll() - .5) * 3, dz = roll() - .5;
      seam(.018 + roll() * .04, .69, x - dx, z - dz, x, z, x + dx * 2, z + dz);
      seam(.021, .52, x, z, x + roll(), z + roll() * 1.8);
      if (i % 5 === 0) seam(.11 + roll() * .35, .33, x, z, x + dx, z + dz, x + dx, z + dz + 1);
    }
  }
  const street = new CanvasTexture(canvas);
  street.flipY = false;
  return { street, noise };
}

const surface = `
  vec2 ground = streetWorld.xz;
  vec2 streetUV = ground / vec2(96., 48.) + .5;
  vec3 broad = texture2D(grit, ground / 1550.).rgb - .5;
  vec3 mid = texture2D(grit, ground / 211. + .32).rgb - .5;
  vec3 small = texture2D(grit, ground / 43. + .76).rgb - .5;
  vec3 grains = texture2D(grit, ground / 9.73).rgb - .5;
  float fleck = smoothstep(.27, .48, grains.g);
  float mottling = broad.r * .26 + mid.r * .13 + small.r * .1;
  float gritValue = grains.r * .32 + fleck * .38 - .025;
  float beyondCourt = smoothstep(12., 19., abs(ground.x));
  vec2 wind = (broad.gb * 1.15 + mid.gb * .32 + small.gb * .08) / vec2(96., 48.);
  float leaves = textureLod(streetMask, streetUV + wind, 2.85 + beyondCourt * 1.3).g;
  vec2 canopy = textureLod(streetMask, streetUV + wind * 1.65, 5.15).gb;
  float shade = mix(leaves, canopy.r, .32) * (.72 - .18 * beyondCourt);
  shade += (1. - shade) * canopy.g * (.76 + broad.r * .45);
`;

const asphalt = `
  // The GLB shares Paint_Coral between the lane and an outer apron. Only
  // the lane takes pigment. The same aggregate runs under both pieces.
  float lane = step(7.02, abs(ground.x)) * step(abs(ground.x), 11.98) * step(abs(ground.y), 1.97);
  diffuseColor.rgb = mix(vec3(.119,.134,.158), vec3(.071,.096,.134), lane);
  // Coarser chips survive the oblique view when the finer grit mips away.
  vec2 stone = texture2D(grit, ground / 17.6 + .17).rg - .5;
  float chips = smoothstep(.19, .42, stone.r) * .57 - smoothstep(.22, .45, stone.g) * .24;
  float wear = texture2D(streetMask, streetUV + small.gb * vec2(.00041, .00082)).r;
  float faded = smoothstep(-.16, .22, broad.b + mid.b * .56 + small.b * .23);
  float margin = abs(abs(ground.y) - 7.73);
  float corner = smoothstep(4.1, 4.52, abs(ground.x + 19.25));
  float gutter = (1. - smoothstep(.0, .52, margin + small.g * .09)) * (ground.y < 0. ? 1. : corner);
  diffuseColor.rgb *= (1. + mottling + gritValue + chips) * (1. - wear * .78) * (1. - gutter * .32);
  diffuseColor.rgb *= 1. + beyondCourt * (.04 + faded * .38);
`;

const lawn = `
  float grass = clamp(.48 + broad.g * .84 + mid.g * .54 + small.g * .41 + grains.b * .36, 0., 1.);
  diffuseColor.rgb = mix(vec3(.048,.146,.036), vec3(.208,.348,.042), grass);
  float edge = min(abs(abs(ground.y) - 8.06), abs(abs(abs(ground.y) - 10.99) - .67));
  diffuseColor.rgb *= (1. + mottling + grains.r * .53 + small.r * .36 + fleck * .38)
                    * (.77 + .23 * smoothstep(0., .26, edge + small.g * .08));
`;

const concrete = `
  float along = ground.y > 11.65 && abs(ground.x + 19.25) < 7.3 ? ground.y - 11.9 : ground.x;
  float slab = texture2D(grit, vec2(floor(along / 1.55) / 512., .54)).r;
  float joint = abs(fract(along / 1.55 + .5) - .5) * 1.55;
  diffuseColor.rgb *= 1. + mottling * .54 + gritValue * .61 + (slab - .5) * .14;
  diffuseColor.rgb *= .86 + .14 * smoothstep(0., .045, joint);
`;

const sheen = `
  // A grazing glint of sky and a soft, view-dependent reflection of the
  // padded stanchion. Intersect the mirrored sightline with its centre plane.
  vec3 eyeRay = streetWorld - cameraPosition;
  vec2 slope = eyeRay.xz / max(cameraPosition.y, .1);
  float height = dot(vec2(sign(ground.x) * 13.5, 0.) - ground, slope) / max(dot(slope,slope), .01);
  vec2 offset = ground + slope * height - vec2(sign(ground.x) * 13.5, 0.);
  float blur = .13 + max(height, 0.) * .19;
  float width = mix(.65, .29, smoothstep(.72, 1.22, height));
  float pad = (1. - smoothstep(width - blur, width + blur, length(offset) + grains.b * .06))
              * smoothstep(-.12, .1, height) * (1. - smoothstep(.45, 2.42, height));
  float sky = 1. - abs(normalize(eyeRay).y);
  outgoingLight += vec3(.009,.017,.03) * sky * sky * (1. + mid.r * .3);
  outgoingLight = mix(outgoingLight, vec3(.01,.014,.021) + vec3(.084,.01,.003) * smoothstep(.8, 1.3, height), pad * .47);
`;

// Both keys already have four ticks per side. Widen the existing quads just
// enough to read from the broadcast camera and butt them against the stripe.
function finishLaneTicks(mesh: Mesh) {
  const positions = mesh.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    const index = Math.round((Math.abs(x) - 8) / .85);
    if (index < 0 || index > 3) continue;
    const centre = Math.sign(x) * (8 + index * .85);
    if (Math.abs(Math.abs(x - centre) - .0325) > .001) continue;
    const inner = Math.abs(Math.abs(z) - 2) < .001;
    if (!inner && Math.abs(Math.abs(z) - 2.2) > .001) continue;
    positions.setX(i, centre + Math.sign(x - centre) * .041);
    positions.setZ(i, Math.sign(z) * (inner ? 2.03 : 2.235));
  }
  positions.needsUpdate = true;
}

export function finishCarsbrookSurface(root: Object3D): void {
  const { street, noise } = groundMaps();
  const seen = new Set<MeshStandardMaterial>();
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const m = node.material;
    const road = m.name === 'Road' || m.name === 'Paint_Coral';
    const line = m.name === 'Paint_Ink' || m.name === 'Paint_Ivory';
    const grass = m.name === 'Lawn';
    if (!road && !line && !grass && m.name !== 'Pave' && m.name !== 'Curb') return;
    node.receiveShadow = true;
    if (m.name === 'Paint_Ink') finishLaneTicks(node);
    if (seen.has(m)) return;
    seen.add(m);
    m.metalness = 0;
    m.roughness = road ? .74 : .94;
    if (line) m.color.setRGB(.82, .82, .78);
    if (m.name === 'Curb') m.color.setRGB(.49, .458, .404);
    if (m.name === 'Pave') m.color.setRGB(.361, .325, .278);
    const pattern = road ? asphalt : grass ? lawn : line ? 'diffuseColor.rgb *= 1. + gritValue * .36;' : concrete;
    m.customProgramCacheKey = () => 'carsbrook:' + pattern;
    m.onBeforeCompile = shader => {
      shader.uniforms.streetMask = { value: street };
      shader.uniforms.grit = { value: noise };
      const varying = 'varying vec3 streetWorld;\n';
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        streetWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
      `);
      shader.fragmentShader = varying + 'uniform sampler2D streetMask, grit;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', surface + pattern)
        .replace('#include <lights_fragment_end>', `
          #include <lights_fragment_end>
          reflectedLight.directDiffuse *= mix(vec3(1.), vec3(.13,.22,.37), shade);
          reflectedLight.directSpecular *= 1. - shade * .84;
        `)
        .replace('#include <opaque_fragment>', (road ? sheen : '') + '\n#include <opaque_fragment>');
    };
    m.needsUpdate = true;
  });
  // The arena releases all its materials together. Custom uniforms fall
  // outside its normal material texture scan, so release this pair once.
  seen.values().next().value?.addEventListener('dispose', () => {
    street.dispose();
    noise.dispose();
  });
}
