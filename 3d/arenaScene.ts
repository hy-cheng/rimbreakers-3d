import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, Box3, BoxGeometry, BufferGeometry, Color, DirectionalLight,
  Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, Material, Matrix4,
  Mesh, MeshDepthMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, Plane, PointLight,
  Points, Scene, ShaderMaterial, Texture, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gamePixelRatio, mobileBudget } from '../mobileBudget';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { CameraMode, CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { positionVenueFog, venueFog } from './venueFog';
import { mountGoalClocks } from './goalClock';
import { mountHomeSign, homeForVenue } from './homeCourt';
import { mountGoals } from './goalImpact';
import { animateRooftop, detailRooftop } from './rooftopDetail';
import { rooftopParty } from './rooftopParty';
import { loadEntryArt } from './bowlPassage';
import { animateBowl, detailBowl } from './bowlDetail';
import { layoutGallery } from './bowlLayout';
import { mountBowlSightlines } from './bowlSightlines';
import { animateOutdoors, detailOutdoors } from './outdoorDetail';
import { animateVenue, detailVenue } from './venueDetail';
import { detailCarsbrook } from './carsbrook';
import { weatherCourt } from './courtWear';
import { mountHomePaint } from './homePaint';
import { mountCourtLines } from './courtLines';
import { stabilizeBoundaries } from './courtBoundary';
import { TakeoffWave } from './takeoffWave';
import { createArenaLight } from './momentLight';
import { momentFor } from '../play/moment';
import { createMomentFloor } from '../play/momentFloor';
import type { mountCity } from './cityArenas';
import { loadVenueArt, mountFans, type Artwork } from './arenaFans';

import { createArenaInk, paintArena } from './arenaToon';
import { venues } from './venues.mjs';
import { isPreviewCourt, previewCourts } from './previewCourts';
export { venues };

const standard = {
  sky: 0x0c1126, ambient: 0xfff6ee, key: 0xffdfba, intensity: 1.7,
  fill: 0x88bdff, overhead: 0xfff1d4, power: 125,
};
const lighting: Record<string, typeof standard> = {
  foundry: {
    sky: 0x18171f, ambient: 0xe5dee3, key: 0xffe5d4, intensity: 1.7,
    fill: 0x9eafdb, overhead: 0xffe1c4, power: 133,
  },
  halo: {
    sky: 0x191a1c, ambient: 0xe5e5e5, key: 0xfffefa, intensity: 1.75,
    fill: 0xb7babf, overhead: 0xf8f8f7, power: 141,
  },
  floodlightpark: {
    sky: 0x252565, ambient: 0xdadfff, key: 0xfff3ef, intensity: 1.86,
    fill: 0x939fff, overhead: 0xfff6ff, power: 138,
  },
  pavilion: {
    sky: 0xa2c9ed, ambient: 0xdaecff, key: 0xffe3c6, intensity: 1.85,
    fill: 0x96bdee, overhead: 0xfff1dc, power: 72,
  },
  cage: { ...standard, sky: 0xacddff, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  projects: { ...standard, sky: 0xa2d4ff, ambient: 0xd8e6ff, key: 0xffdfb8, intensity: 2.2, power: 26 },
  undertow: { ...standard, sky: 0x2887e1, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  quartier: { ...standard, sky: 0x2887e1, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  blocs: { ...standard, sky: 0x2887e1, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  palmcove: { ...standard, sky: 0x2887e1, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  financialdistrict: { ...standard, sky: 0xfcba86, ambient: 0xf9e1df, key: 0xffcf91, intensity: 2.3, power: 23 },
  firehouse: { ...standard, sky: 0x67b4f2, ambient: 0xddeaff, key: 0xfff2db, intensity: 2.3, power: 23 },
  mallatrium: { ...standard, sky: 0xc7e8f5, ambient: 0xe4f6ff, key: 0xfff1da, intensity: 2.3, power: 23 },
  weightroom: { ...standard, sky: 0xc2d5da, ambient: 0xfff4ed, key: 0xffe3bb, intensity: 2.3, power: 23 },
  musclebeach: { ...standard, sky: 0x1686ee, ambient: 0xdcf4ff, key: 0xfff1ce, intensity: 2.3, power: 23 },
  moonveilmanor: { ...standard, sky: 0x101834, ambient: 0xadbaff, key: 0xc5c6ff, intensity: 2.3, power: 23 },
  cinemasquare: { ...standard, sky: 0x060813, ambient: 0xccdaff, key: 0xffd9b2, intensity: 2.3, power: 23 },
  highschooltrack: { ...standard, sky: 0xf5bd91, ambient: 0xf6eceb, key: 0xffe4b7, intensity: 2.3, power: 23 },
  platform: { ...standard, sky: 0xacddff, ambient: 0xdaedff, key: 0xffefce, intensity: 2.4, power: 24 },
  nightstore: {
    sky: 0x120e2c, ambient: 0x9ba9e6, key: 0xe5eeff, intensity: 1.65,
    fill: 0xbea7ff, overhead: 0xfff2ed, power: 98,
  },
  dockyard: {
    sky: 0xfd9782, ambient: 0xe7d0ef, key: 0xffc290, intensity: 2.1,
    fill: 0x969ee1, overhead: 0xffd3b0, power: 42,
  },
  waterfront: {
    sky: 0xe193bb, ambient: 0xc5d3ff, key: 0xffd4ce, intensity: 1.95,
    fill: 0x8fbfff, overhead: 0xd5faff, power: 62,
  },
  penthouse: { ...standard, sky: 0x192538, ambient: 0xdaebff, key: 0xffefdc, intensity: 1.8, power: 50 },
  boardwalk: { ...standard, key: 0xffc282 },
  rooftop: {
    sky: 0x778bb4, ambient: 0xe4ecff, key: 0xffd3aa, intensity: 2.05,
    fill: 0x95acdf, overhead: 0xffe1b2, power: 215,
  },
  underground: {
    sky: 0x0b1024, ambient: 0x777ad7, key: 0x60dbff, intensity: 1.25,
    fill: 0xca65ff, overhead: 0xabffff, power: 170,
  },
  sakura: {
    sky: 0x694466, ambient: 0xffb9c9, key: 0xffcca1, intensity: 1.35,
    fill: 0xd09aff, overhead: 0xffdaa6, power: 135,
  },
  trenchline: {
    sky: 0x374560, ambient: 0x808faa, key: 0xd0e5ff, intensity: 2.15,
    fill: 0x6a8baf, overhead: 0xffebc3, power: 225,
  },
  streetcourt: {
    sky: 0xc7e1f4, ambient: 0xd3eaff, key: 0xffefcc, intensity: 2.9,
    fill: 0xb6d5f5, overhead: 0xfff6e3, power: 22,
  },
};

function stageMaterial(material: MeshStandardMaterial) {
  switch (material.name) {
    case 'SA_Maple':
      // Break up the sharp point-light reflection without losing the grain.
      material.roughness = 1.55;
      break;
    case 'SA_Glass':
      material.opacity = .34;
      material.roughness = .24;
      break;
    case 'Dusk':
      material.color.setHex(0x382d53);
      material.emissive.setHex(0xc88167);
      break;
    case 'Ocean':
    case 'Sea':
      // Boardwalk's far plane and shore grid meet inside the low 2K view.
      material.color.setHex(0x245870);
      material.metalness = .12;
      material.roughness = .55;
      material.emissive.setHex(0x33576c);
      break;
  }
}

// In these compact halls the glass sits against faces in the first rows.
// Lighten the pane and the painted target, keeping the original transmission.
// The chrome rails share a mesh with the floor support. Only the two rails
// within the thickness of the board get the softer satin finish.
function singleBowlBoard(material: MeshStandardMaterial) {
  switch (material.name) {
    case 'SA_Glass': material.color.setRGB(.49,.685,.775); break;
    case 'SA_Ivory': material.color.setRGB(1,.99,.958); break;
    case 'SA_Chrome':
      surfaceLight(material, 'if (stageLocal.x < .46 && stageLocal.y > 2.9) metalnessFactor = .63;');
      break;
  }
}

// Local coordinates follow the glTF module. World coordinates keep the spill
// continuous across adjacent modules and across both sides of the court.
function surfaceLight(material: MeshStandardMaterial, light: string, vertex = '') {
  material.customProgramCacheKey = () => light + vertex;
  material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 stageLocal, stageWorld;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      stageLocal = position;
      stageWorld = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      ${vertex}
    `);
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      ${light}
    `);
  };
}

// The exported high-rises extend far below street level. Reposition each whole
// tower (including its trim and aerials) to open sightlines between rings.
// Do this before computing world matrices and the broadcast prop bounds.
function rooftopSkyline(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Group)) return;
    const facade = node.children[0];
    if (!(facade instanceof Mesh) || !facade.material.name.startsWith('RT_Window')) return;
    const ring = Number(facade.material.name.slice(-1));
    const geometry = facade.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const roof = geometry.boundingBox!.max.y;
    const height = [2.5, 4, 7][ring] + Math.max(0, roof) * [.08, .1, .1][ring];
    node.position.y += height - roof;
    // Let foreground depth reject occluded city fragments, near ring first.
    for (const part of node.children) part.renderOrder = ring + 1;
  });
}

// An infinite sky behind the geometry. Draw last among opaque meshes so
// depth rejection limits the gradient to the gaps between towers.
function duskSky() {
  const sky = new Mesh(new BoxGeometry(), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        float altitude = normalize(direction).y;
        vec3 horizon = mix(vec3(.43, .48, .62), vec3(.68, .58, .63), smoothstep(-.2, -.025, altitude));
        vec3 sky = mix(horizon, vec3(.23, .34, .53), smoothstep(-.04, .09, altitude));
        gl_FragColor = vec4(sky, 1.);
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 4;
  return sky;
}

// Keep the scuffed acrylic map, with a matte, weathered finish under the lamps.
function rooftopMaterial(material: MeshStandardMaterial) {
  switch (material.name) {
    case 'RT_Window0':
    case 'RT_Window1':
    case 'RT_Window2':
      material.color.setHex([0x313953, 0x37476a, 0x4f6084][Number(material.name.slice(-1))]);
      material.roughness = .78;
      material.emissiveIntensity = .92;
      // Break up repeated suites on instanced towers, then add blue skylight
      // above and a muted rose haze towards the street.
      surfaceLight(material, `
        float lum = dot(totalEmissiveRadiance, vec3(.3, .55, .15));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, lum * vec3(1.52, .89, .41), .87);
        totalEmissiveRadiance += mix(vec3(.056, .034, .044), vec3(.011, .019, .04),
          smoothstep(-8., 7., stageWorld.y));
      `, `
        vec3 origin = modelMatrix[3].xyz;
        #ifdef USE_INSTANCING
          origin += instanceMatrix[3].xyz;
        #endif
        vEmissiveMapUv = vEmissiveMapUv * vec2(2.5, 3.85) + fract(origin.xz * .317);
      `);
      break;
    case 'RT_Rubber':
      material.emissive.setHex(0x252737);
      break;
    case 'RT_Link':
      // Each fence panel is a single quad. Keep both faces, but skip the
      // separate back-face draw and shading the holes between wires.
      material.forceSinglePass = true;
      material.alphaTest = .005;
      material.metalness = .4;
      material.roughness = 1.4;
      surfaceLight(material, `
        float cable = 3.6 - stageWorld.y;
        totalEmissiveRadiance += vec3(.08, .043, .012) / (1. + 4. * cable * cable);
      `);
      break;
    case 'RT_Metal':
      material.metalness = .52;
      material.roughness = 1.6;
      material.emissive.setHex(0x1d2331);
      break;
    case 'RT_Rust':
      material.color.setHex(0x554a48);
      material.roughness = .84;
      surfaceLight(material, `
        vec2 edge = abs(stageWorld.xz) - vec2(15., 10.);
        float d = max(edge.x, edge.y);
        totalEmissiveRadiance += vec3(.048, .032, .019) / (1. + d * d * .7);
      `);
      break;
    case 'RT_Acrylic':
      material.roughnessMap = null;
      material.roughness = .82;
      material.normalScale.setScalar(.36);
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          float value = dot(diffuseColor.rgb, vec3(.16, .65, .19));
          diffuseColor.rgb = mix(vec3(value * 1.43, value * 1.38, value * 1.32), diffuseColor.rgb, .22);
        `);
      };
      break;
    case 'RT_Pool':
      material.color.setHex(0xae6944);
      material.roughness = .76;
      break;
    case 'RT_Ivory':
      material.roughness = .72;
      break;
    case 'RT_Warm':
      material.emissive.setRGB(1, .46, .115);
      material.emissiveIntensity = 4;
      break;
    case 'RT_Alu':
      material.metalness = .36;
      material.emissive.setHex(0x332c25);
      break;
  }
}

function finalsMaterial(mesh: Mesh, material: MeshStandardMaterial) {
  if (mesh.name.startsWith('Tunnel') && (material.name === 'SA_Cast' || material.name === 'SA_Ink')) {
    // The same concrete and ink are used outside the tunnel. Keep this
    // bounce from the two amber strips local to the six-metre passage.
    const tunnel = material.clone();
    mesh.material = tunnel;
    surfaceLight(tunnel, `
      float depth = smoothstep(0., 6., -stageLocal.z);
      vec2 strip = vec2(abs(stageLocal.x) - 1.72, stageLocal.y - 2.77);
      totalEmissiveRadiance += vec3(.18, .087, .023) / (1. + 2.5 * dot(strip, strip))
        + vec3(.012, .022, .05) * (.4 + depth);
    `);
    return;
  }
  switch (material.name) {
    case 'SA_Maple':
      material.roughnessMap = null;
      material.roughness = .68;
      material.normalScale.setScalar(.52);
      // Keep the grain subtle beneath the gold aisle light.
      surfaceLight(material, `
        float maple = dot(diffuseColor.rgb, vec3(.23, .64, .13));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.13, 1., .85) * maple, .28);
      `);
      break;
    case 'Paint_Coral':
      // This slot holds both the painted lane and the out-of-bounds strip.
      material.color.setHex(0x16284b);
      material.roughness = .72;
      surfaceLight(material, `
        vec2 lane = abs(stageWorld.xz);
        vec2 freeThrow = lane - vec2(7., 0.);
        float edge = abs(length(freeThrow) - 1.65);
        float aa = max(.006, fwidth(edge));
        float dash = step(.03, cos(20. * atan(freeThrow.y, freeThrow.x)));
        float mark = dash * (1. - smoothstep(.023 - aa, .023 + aa, edge));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.87, .82, .71), mark);
      `);
      break;
    case 'SA_Ivory':
      material.roughness = .58;
      break;
    case 'SA_Fan0':
    case 'SA_Fan1':
    case 'SA_Fan2':
    case 'SA_Fan3':
      surfaceLight(material, `
        float high = smoothstep(3.5, 7., stageWorld.y);
        float light = smoothstep(.45, 1.35, stageLocal.y);
        vec3 spill = mix(vec3(.022, .032, .055), vec3(.012, .019, .044), high);
        totalEmissiveRadiance += spill * (.28 + light) + diffuseColor.rgb * (.22 - high * .14);
      `);
      break;
    case 'SA_Seat':
    case 'SA_Pad':
      material.emissive.setHex(0x141f34);
      break;
    case 'RimOrange':
      material.emissive.setRGB(.95, .105, .008);
      break;
    case 'SA_Glass':
      material.color.setHex(0x6997ba);
      material.opacity = .44;
      break;
  }
}

// One depth-tested point per bulb, batched by exported string set. Derive
// centres from the actual sagging cable so both end runs line up on reverse.
function festoonGlow(bulbs: Mesh) {
  const positions = bulbs.geometry.getAttribute('position');
  const lamps = new Map<number, Box3>();
  const v = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    v.fromBufferAttribute(positions, i);
    // Festoon5 has ten lamps at half-metre intervals.
    const slot = Math.floor(v.x * 2);
    if (!lamps.has(slot)) lamps.set(slot, new Box3());
    lamps.get(slot)!.expandByPoint(v);
  }
  const matrix = new Matrix4();
  const centres: number[] = [];
  const count = bulbs instanceof InstancedMesh ? bulbs.count : 1;
  for (let i = 0; i < count; i++) {
    if (bulbs instanceof InstancedMesh) bulbs.getMatrixAt(i, matrix);
    for (const box of lamps.values()) {
      box.getCenter(v).applyMatrix4(matrix);
      centres.push(v.x, v.y, v.z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(centres, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { height: { value: 1 } },
    vertexShader: `
      uniform float height;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = clamp(.38 * height * projectionMatrix[1][1] / gl_Position.w, 4., 128.);
      }`,
    fragmentShader: `
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        float glow = max(0., exp(-4.8 * r) - .009);
        gl_FragColor = vec4(1., .59, .23, glow * .85);
      }`,
  });
  const glow = new Points(geometry, material);
  glow.onBeforeRender = renderer => { material.uniforms.height.value = renderer.domElement.height; };
  bulbs.add(glow);
}

// Three reuses its opaque shadow material between arenas. Keep disposed
// color maps out of that pass. Only cutouts need to sample their texture.
const prepareShadow: Mesh['onBeforeShadow'] = (_renderer, _scene, _camera, _light, _geometry, depth) => {
  if (depth instanceof MeshDepthMaterial && !depth.alphaTest) depth.map = null;
};

// Metres, including the backboard frames and the bases beyond the baselines.
const goals = { halfX: 14.25, halfZ: 1, top: 4.6 };

// At fraction t from the target box to the eye, its cross section shrinks
// linearly to a point. Intersect the allowed t intervals on all three axes.
// The eye can be inside either horizontal interval or beyond either end.
function blocksView({ min, max }: Box3, eye: Vector3, halfX: number, halfZ: number, top: number) {
  let start = Math.max(0, (min.y - top) / (eye.y - top));
  let end = Math.min(1, max.y / eye.y);
  for (const axis of horizontal) {
    const half = axis === 'x' ? halfX : halfZ;
    const low = eye[axis] + half, high = eye[axis] - half;
    // -half + low*t <= max, and half + high*t >= min.
    if (low > 0) end = Math.min(end, (max[axis] + half) / low);
    else if (low < 0) start = Math.max(start, (max[axis] + half) / low);
    else if (max[axis] < -half) return false;
    if (high > 0) start = Math.max(start, (min[axis] - half) / high);
    else if (high < 0) end = Math.min(end, (min[axis] - half) / high);
    else if (min[axis] > half) return false;
  }
  return start <= end;
}
const horizontal = ['x', 'z'] as const;

interface ForegroundProp {
  bounds: Box3;
  goalSide?: number;
  visible: boolean;
  setVisible: (visible: boolean) => void;
}

function foregroundProps(root: Object3D) {
  const props: ForegroundProp[] = [];
  const hidden = new Matrix4().makeScale(0, 0, 0);
  // Skip venue shells that span the court, but include both baseline stands.
  const candidate = ({ min, max }: Box3) => max.y > 0 && max.z > -7
    && (min.z >= 0 || min.x >= 0 || max.x <= 0);
  root.traverseVisible(node => {
    // GLTFLoader groups the material primitives of one exported prop.
    // Test them together so hiding a crown also hides its trunk.
    if (node === root || (node.parent instanceof Group && node.parent !== root)) return;
    if (!(node instanceof Mesh || node instanceof Group)) return;
    if (/^(Hardwood|Acrylic|CourtGraphics|Apron|Deck)/.test(node.name)) return;
    if (/^(Goal|Hoop|Backboard|Rim)/.test(node.name)) {
      const bounds = new Box3().setFromObject(node);
      props.push({ bounds, goalSide: Math.sign(bounds.min.x + bounds.max.x),
        visible: true, setVisible: v => { node.visible = v; } });
      return;
    }
    const parts = node instanceof Mesh ? [node] : node.children;
    if (!parts.length || !parts.every(part => part instanceof InstancedMesh)) {
      const bounds = new Box3().setFromObject(node);
      if (candidate(bounds)) props.push({ bounds, visible: true, setVisible: v => { node.visible = v; } });
      return;
    }

    // A batch may straddle both sidelines. All material primitives of a
    // glTF instanced node share the same transforms and instance ordering.
    const local = new Box3();
    for (const part of parts) {
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      local.union(part.geometry.boundingBox!);
    }
    const matrix = new Matrix4();
    for (let i = 0; i < parts[0].count; i++) {
      parts[0].getMatrixAt(i, matrix);
      const bounds = local.clone().applyMatrix4(matrix).applyMatrix4(parts[0].matrixWorld);
      if (!candidate(bounds)) continue;
      const original = matrix.clone();
      props.push({ bounds, visible: true, setVisible(v) {
        for (const part of parts) {
          part.setMatrixAt(i, v ? original : hidden);
          part.instanceMatrix.needsUpdate = true;
        }
      } });
    }
  });
  return props;
}

function release(root: Object3D) {
  root.removeFromParent();
  const geometries = new Set<Mesh['geometry']>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const bitmaps = new Set<ImageBitmap>();
  root.traverse(obj => {
    if (!(obj instanceof Mesh || obj instanceof Points)) return;
    if (obj instanceof InstancedMesh) obj.dispose();
    geometries.add(obj.geometry);
    for (const m of [obj.material].flat()) materials.add(m);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof Texture) textures.add(value);
    }
    material.dispose();
  }
  for (const texture of textures) {
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) bitmaps.add(texture.image);
    texture.dispose();
  }
  for (const bitmap of bitmaps) bitmap.close();
}

function selector() {
  const label = document.createElement('div');
  label.id = 'arena-selector';
  const caption = document.createElement('span');
  caption.textContent = 'ARENA';
  caption.setAttribute('aria-live', 'polite');
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Arena');
  for (const [id, name] of venues) select.add(new Option(name, id));
  const slot = document.getElementById('arena-slot');
  const quickplay = slot?.hasAttribute('data-quickplay');
  if (quickplay) for (const [id, name] of Object.entries(previewCourts)) select.add(new Option(name, id));
  const scheduled = slot?.dataset.venue;
  if (scheduled && venues.some(([id]) => id === scheduled)) select.value = scheduled;
  const requested = new URLSearchParams(location.search).get('arena');
  if (requested && isPreviewCourt(requested)) {
    if (!quickplay) select.add(new Option(previewCourts[requested], requested));
    select.value = requested;
  }
  select.addEventListener('keydown', event => event.stopPropagation());
  const views = document.createElement('div');
  views.id = 'camera-mode';
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'Camera view');
  views.title = 'Switch camera (V)';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'camera-toggle';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', 'Action Cam');
  toggle.setAttribute('aria-checked', 'false');
  toggle.setAttribute('aria-keyshortcuts', 'V');
  toggle.innerHTML = '<b>Broadcast Cam</b><i aria-hidden="true"></i><b>Action Cam</b>';
  views.append(toggle);
  const style = document.createElement('style');
  style.textContent = `
    #arena-selector {
      position:absolute; top:10px; left:12px; z-index:19; display:grid;
      grid-template-columns:auto auto; align-items:center; max-width:195px;
      background:#0b111cf2; border-bottom:2px solid #ff914d; padding:0 8px 0 13px;
      clip-path:polygon(7px 0,100% 0,calc(100% - 7px) 100%,0 100%);
      font:700 13px "Tomorrow",sans-serif; letter-spacing:.09em; color:var(--rim-yellow);
    }
    #arena-selector:focus-within, #arena-selector:hover { color:#fff; }
    #arena-selector select {
      min-width:0; background:#0b111c; color:#f7f9fc; border:0; font:inherit; text-transform:uppercase;
      letter-spacing:.04em; padding:5px 4px; margin-left:6px; cursor:pointer; color-scheme:dark;
    }
    #camera-mode { grid-column:1/-1; display:flex; align-items:center; }
    #camera-mode .camera-toggle {
      display:flex; align-items:center; justify-content:center; gap:8px; width:100%; min-height:36px;
      border:0; background:transparent; padding:0 4px; color:#a5b7d1; cursor:pointer;
      white-space:nowrap; text-transform:uppercase; letter-spacing:.025em;
      font:700 13px "Tomorrow",sans-serif;
    }
    #camera-mode b { font-weight:700 }
    #camera-mode i {
      display:block; width:40px; height:22px; border-radius:20px; padding:3px;
      box-sizing:border-box; background:#22324d; box-shadow:inset 0 0 0 1px #536883;
    }
    #camera-mode i:before {
      content:""; display:block; width:16px; height:16px; border-radius:50%;
      background:var(--rim-yellow); box-shadow:0 1px 4px #0008;
    }
    #camera-mode [aria-checked=true] i:before { transform:translateX(18px) }
    #camera-mode [aria-checked=false] b:first-child, #camera-mode [aria-checked=true] b:last-child { color:var(--rim-yellow) }
    #camera-mode button:disabled { opacity:.5; cursor:default }
    @media(prefers-reduced-motion:no-preference) {
      #camera-mode i:before { transition:transform .18s ease-out }
      #camera-mode b { transition:color .18s }
    }
    @media(max-width:500px) {
      #camera-mode .camera-toggle { font-size:clamp(10px,2.9vw,13px); gap:4px; padding:0 }
    }`;
  label.append(style, caption, select, views);
  return { label, select, caption, toggle };
}

const exposure = 1.05;

class ArenaScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly toon = new URLSearchParams(location.search).get('toon');
  private ink?: ReturnType<typeof createArenaInk>;
  private toonVenue?: 'rooftop' | 'streetcourt' | 'sakura' | 'boardwalk';
  private readonly takeoff = new TakeoffWave();
  private readonly shoeMarks = createMomentFloor();
  private readonly moment = createArenaLight();
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly controls = selector();
  private readonly key = new DirectionalLight();
  private readonly fill = new DirectionalLight();
  private readonly ambient = new HemisphereLight(standard.ambient, 0x927ea5, 1.05);
  private readonly overhead = new PointLight(standard.overhead, standard.power, 23);
  private readonly baseline = new Plane();
  private readonly sideline = new Plane(new Vector3(0, 0, -1));
  private readonly broadcastPlanes = [this.baseline, this.sideline];
  private readonly fullView: Plane[] = [];
  private readonly cutaways: Object3D[] = [];
  private readonly lastEye = new Vector3();
  private lastMode?: CameraMode;
  private root?: Object3D;
  private updateClocks?: (state: MatchState) => void;
  private updateLines?: ReturnType<typeof mountCourtLines>;
  private updateGoals?: ReturnType<typeof mountGoals>;
  private animateVenue?: (root: Object3D, timeS: number) => void;
  private updateCity?: ReturnType<typeof mountCity>;
  private updatePaint?: () => void;
  private updateSightlines?: ReturnType<typeof mountBowlSightlines>;
  private updateFans?: ReturnType<typeof mountFans>;
  private props: ForegroundProp[] = [];
  private request = 0;

  constructor(overlay: HTMLCanvasElement, context: WebGL2RenderingContext, cam: CourtCamera) {
    const canvas = context.canvas as HTMLCanvasElement;
    const parent = overlay.parentElement!;
    this.renderer = new WebGLRenderer({ canvas, context, antialias: !mobileBudget() });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
    this.key.position.set(-13, 25, 10);
    // Only the sprites move. Cache the stage shadow map between arena swaps.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(mobileBudget() ? 1024 : 2048);
    Object.assign(this.key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 60 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.normalBias = .025;
    this.key.shadow.bias = -.0003;
    this.key.shadow.radius = 2;
    this.fill.position.set(7, 6, -4);
    this.overhead.position.set(0, 10, 3);
    this.scene.add(this.ambient, this.key, this.fill, this.overhead, this.takeoff.mesh, this.shoeMarks.mesh);

    canvas.id = 'arena-3d';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
    Object.assign(overlay.style, { position: 'absolute', inset: '0', zIndex: '1', background: 'transparent' });
    parent.insertBefore(canvas, overlay);
    canvas.addEventListener('webglcontextrestored', () => { this.renderer.shadowMap.needsUpdate = true; });
    const { label, select, toggle } = this.controls;
    (document.getElementById('arena-slot') ?? parent).append(label);
    const switchCamera = () => cam.setCameraMode(cam.getCameraMode() === '2k' ? 'sideline' : '2k');
    toggle.addEventListener('click', event => {
      if (event.target === toggle.firstElementChild) cam.setCameraMode('sideline');
      else if (event.target === toggle.lastElementChild) cam.setCameraMode('2k');
      else switchCamera();
      if (event.detail) toggle.blur();
    });
    window.addEventListener('keydown', event => {
      if (event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.metaKey || event.altKey
        || !select.value || event.defaultPrevented || !label.isConnected
        || (event.target instanceof HTMLElement && event.target.matches('input,textarea,select,[contenteditable]'))) return;
      switchCamera();
    });
    select.addEventListener('change', () => {
      select.blur();
      void this.load(select.value);
    });
    void this.load(select.value);
  }

  private unload() {
    this.toonVenue = undefined;
    this.takeoff.reset();
    this.shoeMarks.reset();
    if (!this.root) return;
    this.props = [];
    this.cutaways.length = 0;
    this.lastMode = undefined;
    this.updateClocks = undefined;
    this.updateLines = undefined;
    this.updateGoals = undefined;
    this.animateVenue = undefined;
    this.updateCity = undefined;
    this.updatePaint = undefined;
    this.updateFans = undefined;
    this.updateSightlines = undefined;
    release(this.root);
    this.root = undefined;
    // Release the draw list even if loading the next venue fails.
    this.renderer.renderLists.dispose();
  }

  loading = false;

  private async load(id: string) {
    const club = homeForVenue(id);
    const accent = club && new Color(club.color);
    const championshipBowl = id === 'gametime' || id === 'finals';
    const singleBowl = id === 'foundry' || id === 'halo' || id === 'pavilion' || id === 'floodlightpark';
    const request = ++this.request;
    const { caption, select } = this.controls;
    this.unload();
    this.loading = !!id;
    caption.textContent = id ? 'LOADING' : 'ARENA';
    select.title = 'Change arena';
    if (!id) return;
    try {
      // Cage exports only the shared floor, regulation lines and baskets.
      const shell = isPreviewCourt(id) ? 'cage' : id;
      const url = new URL('arenas/' + shell + '.glb', document.baseURI);
      const { scene } = await this.loader.loadAsync(url.href);
      // Keep scenery and illustrated crowd downloads out of the common
      // bundle. An arena swap can supersede either phase of the load.
      let mountRoom: (() => ReturnType<typeof mountCity>) | undefined;
      let venueArt: Artwork | undefined;
      let entryArt: HTMLImageElement[] | undefined;
      if (request === this.request && (id === 'cage' || id === 'projects' || id === 'penthouse' || isPreviewCourt(id))) {
        try {
          const { loadCityArt, mountCity } = await import('./cityArenas');
          const { art, buildVenue } = await loadCityArt(id);
          if (request !== this.request) {
            for (const map of art.values()) map.dispose();
          } else mountRoom = () => {
            const update = mountCity(scene, id, art, buildVenue);
            // The Apartments mural can start behind the camera. Upload it
            // with the room so the first possession turn only draws it.
            const mural = art.get('block-wall');
            if (mural) this.renderer.initTexture(mural);
            return update;
          };
        } catch (error) {
          release(scene);
          throw error;
        }
      } else if (request === this.request) {
        try {
          if (singleBowl) {
            const { mountSingleBowl } = await import('./singleBowl');
            mountRoom = () => mountSingleBowl(scene, id, accent, venueArt);
          }
          [venueArt,entryArt] = await Promise.all([loadVenueArt(id),loadEntryArt(id)]);
        } catch (error) {
          release(scene);
          throw error;
        }
      }
      if (request !== this.request) {
        if (venueArt) for (const texture of venueArt.values()) texture.dispose();
        release(scene);
        return;
      }
      this.renderer.localClippingEnabled = isPreviewCourt(id);
      this.root = scene;
      this.scene.add(scene);
      if (id === 'solstice' || id === 'gametime' || id === 'finals') layoutGallery(scene,id);
      this.updateClocks = mountGoalClocks(scene);
      if (id === 'rooftop') rooftopSkyline(scene);
      // Stage and light transforms are fixed. Only the camera and light intensities change.
      this.scene.updateMatrixWorld(true);
      this.scene.matrixWorldAutoUpdate = false;
      // traverseVisible in foregroundProps must skip entire cutaway trees,
      // including glTF material groups and GPU-instanced children.
      scene.traverse(node => {
        if (node.name.startsWith('BroadcastCutaway')) {
          node.visible = false;
          this.cutaways.push(node);
        }
      });
      this.props = foregroundProps(scene);
      scene.traverse(obj => {
        obj.matrixAutoUpdate = false;
        if (!(obj instanceof Mesh)) return;
        const parent = obj.parent?.name ?? '';
        const floor = obj.name.startsWith('Hardwood') || obj.name.startsWith('Acrylic')
          || parent.startsWith('CourtGraphics');
        if (obj.material instanceof MeshStandardMaterial) {
          stageMaterial(obj.material);
          if (singleBowl && parent.startsWith('Goal_placed')) singleBowlBoard(obj.material);
          if (championshipBowl) finalsMaterial(obj, obj.material);
          if (accent && obj.material.name === 'Paint_Coral')
            obj.material.color.setHex(0x091322).lerp(accent, .21);
          if (accent && obj.material.name === 'Wine')
            obj.material.color.setHex(0x091322).lerp(accent, .29);
          if (id === 'rooftop') {
            rooftopMaterial(obj.material);
            if (obj.material.name === 'RT_Warm' && obj.name.includes('Festoon')) festoonGlow(obj);
          }
        }
        // The arena key models the lights beneath the ceiling.
        obj.castShadow = !floor && !obj.material.transparent && !obj.name.startsWith('City') && obj.name !== 'GameClock'
          && !obj.name.startsWith('RoofShell') && !parent.startsWith('RoofShell');
        if (obj.castShadow) obj.onBeforeShadow = prepareShadow;
        obj.receiveShadow = floor || ['Boardwalk', 'RetroGym', 'Underground', 'StreetCourt',
          'TrenchLine', 'SakuraTemple'].includes(parent) || parent.startsWith('Deck');
      });
      // Add batched detail after the imported meshes have their material
      // and shadow settings. Each scene owns one lightweight animation pass.
      if (mountRoom) {
        this.updateCity = mountRoom();
      } else if (id === 'rooftop') {
        scene.add(duskSky());
        detailRooftop(scene);
        rooftopParty(scene);
        this.animateVenue = animateRooftop;
      } else if (championshipBowl || id === 'solstice') {
        detailBowl(scene, id, accent, entryArt);
        this.animateVenue = animateBowl;
      } else if (id === 'boardwalk' || id === 'sakura') {
        detailOutdoors(scene, id);
        this.animateVenue = animateOutdoors;
      } else if (id === 'retrogym' || id === 'underground' || id === 'trenchline') {
        detailVenue(scene, id, club, venueArt?.get(id === 'retrogym' ? 'summer-park' : 'alpine'));
        this.animateVenue = animateVenue;
      } else if (id === 'streetcourt') {
        detailCarsbrook(scene);
      }
      if (venueArt) this.updateFans = mountFans(scene, id, venueArt, accent?.getHex());
      weatherCourt(scene, id);
      this.updatePaint = mountHomePaint(scene);
      stabilizeBoundaries(scene);
      this.updateLines = mountCourtLines(scene);
      if (club) mountHomeSign(scene, club, id);
      scene.updateMatrixWorld(true);
      this.updateGoals = mountGoals(scene);
      if (championshipBowl || id === 'solstice') this.updateSightlines = mountBowlSightlines(scene,id);
      if (this.toon !== 'off' && (id === 'rooftop' || id === 'streetcourt' || id === 'sakura' || id === 'boardwalk')) {
        this.toonVenue = id;
        this.ink ??= createArenaInk(this.toon !== 'print');
        paintArena(scene, this.toon !== 'print');
      }
      this.moment.mount(scene);
      this.shoeMarks.surface(id);
      this.renderer.shadowMap.needsUpdate = true;
      const lights = lighting[id] ?? standard;
      this.scene.background = new Color(lights.sky);
      this.scene.fog = venueFog(id);
      // Include the intersection and park in the sun's footprint. A 20 m
      // shadow frustum bisects the far curb and the playground canopy.
      const street = id === 'streetcourt';
      const extent = street ? 48 : 20;
      this.key.position.set(-13, 25, 10).multiplyScalar(street ? 2 : 1);
      this.key.updateMatrixWorld(true);
      Object.assign(this.key.shadow.camera, {
        left: -extent, right: extent, top: extent, bottom: -extent, far: street ? 120 : 60,
      });
      this.key.shadow.camera.updateProjectionMatrix();
      this.key.shadow.radius = street ? 2.8 : 2;
      this.ambient.color.setHex(lights.ambient);
      this.key.color.setHex(lights.key);
      this.key.intensity = lights.intensity;
      this.fill.color.setHex(lights.fill);
      if (accent && id !== 'halo') this.fill.color.lerp(accent, .2);
      this.overhead.color.setHex(lights.overhead);
      this.overhead.intensity = lights.power;
      caption.textContent = 'ARENA';
    } catch (error) {
      if (request !== this.request) return;
      this.unload();
      console.warn('Could not load arena', id, error);
      select.value = '';
      select.title = 'Arena unavailable. Choose it again to retry.';
      caption.textContent = 'OFFLINE';
    } finally {
      if (request === this.request) this.loading = false;
    }
  }

  render(cam: CourtCamera, hype: number, state?: MatchState) {
    const { select, toggle } = this.controls;
    cam.setOpenPark(select.value === 'floodlightpark');
    const light = lighting[select.value] ?? standard;
    cam.playerLight = '#' + light.key.toString(16).padStart(6,'0');
    const mode = select.value ? cam.getCameraMode() : 'sideline';
    const checked = String(mode === '2k');
    if (toggle.getAttribute('aria-checked') !== checked) toggle.setAttribute('aria-checked', checked);
    if (toggle.disabled !== !select.value) toggle.disabled = !select.value;
    if (!this.root || this.renderer.getContext().isContextLost()) return false;
    if (state) {
      this.updateLines?.(state);
      this.updateClocks?.(state);
    }
    this.updateGoals?.(cam, state);
    this.animateVenue?.(this.root, state?.live ?? 0);
    cam.setBroadcastFallback(false);
    this.updateCity?.(cam, state);
    this.updatePaint?.();
    this.updateFans?.(cam, state);
    this.updateSightlines?.(cam);
    // Share the camera's CSS dimensions, independent of the cartoon overlay's DPR.
    const dpr = gamePixelRatio(true);
    const canvas = this.renderer.domElement;
    if (this.renderer.getPixelRatio() !== dpr || canvas.width !== Math.floor(cam.width * dpr)
      || canvas.height !== Math.floor(cam.height * dpr)) {
      this.renderer.setDrawingBufferSize(cam.width, cam.height, dpr);
      // Three rounds viewport sizes but floors buffer sizes at fractional DPR.
      this.renderer.setViewport(0, 0, canvas.width / dpr, canvas.height / dpr);
    }
    this.fill.intensity = 1 + .45 * Math.max(hype, cam.scorePulse);
    const eye = cam.lens.position;
    const broadcast = mode === 'sideline';
    positionVenueFog(this.scene.fog, cam.lens);
    const switched = this.lastMode !== mode;
    if (switched) {
      this.lastMode = mode;
      this.renderer.clippingPlanes = broadcast && !this.updateCity ? this.broadcastPlanes : this.fullView;
      for (const node of this.cutaways) node.visible = !broadcast;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (broadcast) {
      this.baseline.normal.x = eye.x < 0 ? 1 : -1;
      this.baseline.constant = Math.abs(eye.x) > cam.courtLen / 2
        ? cam.courtLen / 2 + .25 : cam.lens.far;
      this.sideline.constant = eye.z > cam.courtWid / 2 ? cam.courtWid / 2 + 3.7 : cam.lens.far;
    }
    // The orbit can pass behind baseline and sideline props. Retest the
    // sight lines to the floor and baskets as the eye moves in either view.
    if (broadcast || switched || !this.lastEye.equals(eye)) for (const prop of this.props) {
      const visible = prop.goalSide !== undefined
        ? cam.isGoalVisible(prop.goalSide)
        : !blocksView(prop.bounds, eye, cam.courtLen / 2, cam.courtWid / 2, 0)
          && !blocksView(prop.bounds, eye, goals.halfX, goals.halfZ, goals.top);
      if (prop.visible !== visible) {
        prop.visible = visible;
        prop.setVisible(visible);
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.lastEye.copy(eye);
    const moment = momentFor(cam);
    this.shoeMarks.update(state, moment);
    this.takeoff.update(state, moment);
    // Dip the venue by exposure so its lights and shadow bands hold still.
    this.renderer.toneMappingExposure = exposure * this.moment.update(moment);
    this.renderer.render(this.scene, cam.lens);
    if (this.toonVenue) this.ink?.(this.renderer, this.toonVenue === 'sakura');
    return true;
  }
}

const scenes = new WeakMap<HTMLCanvasElement, ArenaScene | null>();

export function arenaLoading(overlay: HTMLCanvasElement) {
  return scenes.get(overlay)?.loading ?? false;
}

export function renderArena(overlay: HTMLCanvasElement, cam: CourtCamera, hype: number, state?: MatchState) {
  if (overlay.id !== 'court' || !overlay.parentElement) return false;
  let arena = scenes.get(overlay);
  if (arena === undefined) {
    try {
      const context = document.createElement('canvas').getContext('webgl2', {
        antialias: !mobileBudget(), powerPreference: 'high-performance',
      });
      arena = context ? new ArenaScene(overlay, context, cam) : null;
    } catch (error) {
      console.warn('WebGL arena unavailable', error);
      arena = null;
    }
    scenes.set(overlay, arena);
  }
  return arena?.render(cam, hype, state) ?? false;
}
