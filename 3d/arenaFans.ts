import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, type Matrix4, Mesh, MeshBasicMaterial,
  Object3D, Plane as CutPlane, SRGBColorSpace, TextureLoader, type Texture, Vector2, Vector3,
} from 'three';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { createSilhouettes } from './fanSilhouettes';
import { FanReactions } from './fanReactions';
import { CrowdSurge } from './crowdSurge';
import { canRise, risenPortraits, riseShader } from './portraitRise';
import { undergroundSightline } from './undergroundCrowd';
import { isPreviewCourt, type PreviewCourt } from './previewCourts';
import city from './fanAtlas.json';
import venue from './venueAtlas.json';

const atlas = { ...city, ...venue };
export type FanSheet = keyof typeof atlas;
export type Illustration = FanSheet | 'summer-park' | 'uptown' | 'east-river' | 'park-west'
  | 'blocs-pieces' | 'blocs-tags' | 'lower-town' | 'coast-ridge' | 'coast-bay' | 'coast-walls' | 'undertow-mural' | 'alpine' | 'brick-row' | 'block-wall' | `${PreviewCourt}-backdrop`
  | 'floodlight-west' | 'floodlight-east'
  | 'musclebeach-walk' | 'musclebeach-locals' | 'musclebeach-lifters'
  | 'platform-express' | 'platform-station' | 'waterfront-terminal' | 'waterfront-shops'
  | 'nightstore-stock' | 'nightstore-street' | 'nightstore-block' | 'dockyard-steel' | 'dockyard-terminal' | 'platform-concourse';
export type Artwork = Map<Illustration, Texture>;

// The scene owns these maps and disposes them on selection change. Avoid
// fetching unrelated sheets or making a second copy of shared city art.
const bowl = ['bleachers','rally','press','curbside','block-crowd'] as const;
// Standalone games use house colours. Live supplies the home uniform instead.
// Broadcast looks toward negative Z. Floodlight Park keeps the
// players' entrance on the camera side, opposite the scorer tables.
export const tunnelSide = (id: keyof typeof hallColors) => id==='floodlightpark' ? 1 : -1;
export const hallColors = { foundry: 0xbb2934, halo: 0x62666b, pavilion: 0x197963, floodlightpark: 0x814dcc };
const artByVenue: Record<string, readonly Illustration[]> = {
  finals: bowl, gametime: bowl, solstice: bowl,
  foundry: bowl, halo: bowl, pavilion: bowl, floodlightpark: [...bowl,'floodlight-west','floodlight-east'],
  retrogym: ['bleachers','rally','park-crowd','press','summer-park'],
  underground: ['bleachers','rally','block-crowd'],
  trenchline: ['winter','alpine'],
  sakura: ['matsuri','festival'],
  boardwalk: ['park-crowd','block-crowd','bleachers'],
  rooftop: ['park-crowd','block-crowd','bleachers','rally'],
  streetcourt: ['park-crowd','block-crowd','curbside','stoop-seats'],
};

export function loadVenueArt(id: string) {
  return loadIllustrations(artByVenue[id] ?? []);
}

export async function loadIllustrations(names: readonly Illustration[]) {
  const art: Artwork = new Map();
  const loader = new TextureLoader();
  const results = await Promise.allSettled(names.map(async name => {
    const url = new URL('arenas/courtside/' + name + '.webp', document.baseURI);
    const texture = await loader.loadAsync(url.href);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 2;
    art.set(name, texture);
  }));
  const failed = results.find(result => result.status === 'rejected');
  if (failed?.status === 'rejected') {
    for (const map of art.values()) map.dispose();
    throw failed.reason;
  }
  return art;
}

type Plane = { axis: 'x' | 'z'; offset: number };
export type Fan = {
  sheet: FanSheet; index: number; x: number; y: number; z: number;
  yaw: number; height: number; shade: number; flip: boolean; tint?: number;
  silhouette?: boolean; portrait?: boolean; tunnel?: boolean; bystander?: boolean;
};
const planes = new WeakMap<Object3D, Plane>();
const guests = new WeakMap<Object3D, Fan[]>();

// Each side of a court has an independent sight line. Group transforms
// remain local to the venue artist.
export function fanBank(root: Object3D, axis: Plane['axis'], offset: number) {
  const group = new Group();
  planes.set(group, { axis, offset });
  root.add(group);
  return group;
}

// Extra spectators are children of the normal bank so they inherit its
// clipping plane. Only the camera-right sideline thins out in Action.
const extraSides = new WeakMap<Object3D, number>();
export function sidelineExtras(parent: Object3D, side: number) {
  const group = new Group();
  group.name = 'Sideline extras';
  extraSides.set(group, side);
  parent.add(group);
  return group;
}

function place(group: Object3D, fan: Fan) {
  const row = guests.get(group);
  if (row) row.push(fan);
  else guests.set(group, [fan]);
}

export function addFan(group: Object3D, sheet: FanSheet, index: number,
  x: number, y: number, z: number, yaw: number, height: number, shade = 1, flip = false, tint = 0xffffff, portrait = false) {
  place(group, {sheet,index,x,y,z,yaw,height,shade,flip,tint,portrait});
}

// Keep groups directly behind a basket subdued without changing their reactions.
export function addSilhouette(group: Object3D, sheet: FanSheet, index: number,
  x: number, y: number, z: number, yaw: number, height: number, shade = 1, flip = false, tint = 0xffffff) {
  place(group, {sheet,index,x,y,z,yaw,height,shade,flip,tint,silhouette:true});
}

// People talking away from the game keep their own facing and standing pose.
export function addBystander(group: Object3D, x: number, y: number, z: number,
  yaw: number, height: number, shade: number, flip: boolean) {
  place(group,{sheet:'block-crowd',index:0,x,y,z,yaw,height,shade,flip,silhouette:true,bystander:true});
}

// Keep shoes in the local passage frame so the same cutaway hides the
// people and the walls. Stagger each side and keep the centre walk clear.
export function tunnelGuests(group: Object3D, offset: number, frame?: Matrix4, frontOnly = false) {
  const yaw = frame ? Math.atan2(frame.elements[8],frame.elements[10]) : 0;
  const p = new Vector3();
  const mirror = frame && frame.elements[12] < 0 ? -1 : 1;
  function guest(x: number, depth: number, height: number, turn: number) {
    p.set(mirror*x,.013,depth);
    if (frame) p.applyMatrix4(frame);
    place(group,{sheet:'block-crowd',index:0,x:p.x,y:p.y,z:p.z,yaw:yaw+mirror*turn,
      height,shade:.53+.06*depth,flip:x<0,silhouette:true,tunnel:true});
  }
  if (frontOnly) {
    guest(-offset+.09,1.07,1.82,.79);
    guest(offset,.46,1.69,-.18);
    return;
  }
  // A pair talking near the rail, a lone onlooker across the walk and
  // someone farther inside. Wider halls have room for a second cluster.
  guest(-offset+.16,1.18,1.69,-2.54);
  guest(-offset-.08,.37,1.88,.67);
  guest(offset-.14,-1.32,1.82,-.26);
  guest(offset+.04,-4.59,1.72,-1.12);
  if (!frame) guest(offset-.45,-3.95,1.9,2.38);
}

// Keep the illustrated regulars close to play. The bulk of the bowl is
// made up of the much cheaper, independently posed shadow figures.
function showPortrait(id: string, f: Fan, index: number) {
  if (f.silhouette) return false;
  if (f.portrait || f.sheet === 'press' || f.sheet === 'lounge') return true;
  // These small standing groups are directly beside the play on every side.
  if (isPreviewCourt(id) || id === 'streetcourt') return true;
  if (index === 0 && (id === 'sakura' || id === 'boardwalk')) return true;
  // At hardwood level there is no fascia hiding the seated figures. Paint
  // both courtside rows, then taper off to the lightweight crowd up high.
  const chance = id==='floodlightpark' && f.y>.6 ? (f.y<3.5 ? .42 : .24)
    : Object.hasOwn(hallColors,id) ? (f.y < .1 ? 1 : f.y < .6 ? .64 : f.y < 1.4 ? .37 : .13)
    : artByVenue[id] === bowl ? (f.y < .64 ? 1 : f.y < 1.4 ? .58 : f.y < 2.3 ? .29 : f.y < 4 ? .14 : .045)
    : id === 'retrogym' || id === 'underground' ? (f.y < .55 ? 1 : f.y < 1 ? .8 : f.y < 1.7 ? .59 : .41)
    : id === 'cage' || id === 'projects' ? Math.abs(f.z) > 10 ? .13 : .37
    : id === 'rooftop' ? .228 : .32;
  const raw = Math.sin(f.x * 127.1 + f.y * 19.7 + f.z * 311.7) * 43758.5453;
  return raw - Math.floor(raw) < chance;
}

// Seat banks sharing court coordinates can reuse a face
// farther along the row, never in the next chair or immediately behind it.
// This is a one-time choice when the stadium loads, including the corners.
function separateFaces(f: Fan, placed: Map<FanSheet, Fan[]>) {
  if (f.sheet === 'press') return;
  const seats = placed.get(f.sheet) ?? [];
  const distances = Array<number>(atlas[f.sheet].boxes.length).fill(3.2 ** 2);
  for (const p of seats) {
    const distance = (p.x-f.x)**2 + (p.z-f.z)**2 + (p.y-f.y)**2;
    distances[p.index] = Math.min(distances[p.index],distance);
  }
  const start = f.index;
  for (let i=1; i<distances.length; i++) {
    const candidate = (start+i) % distances.length;
    if (distances[candidate] > distances[f.index]) f.index = candidate;
  }
  seats.push(f);
  placed.set(f.sheet,seats);
}

function spectators(group: Object3D, fans: Fan[], art: Artwork, beat: Vector3, response: Vector2, surge: CrowdSurge, hall: boolean, fixedFront: boolean, home?: Color) {
  for (const sheet of new Set(fans.map(f => f.sheet))) {
    const { w, h, boxes, profile, rear } = atlas[sheet];
    const map = art.get(sheet);
    if (!map) throw new Error('Missing fan illustration ' + sheet);
    const tint = new Color();
    const positions: number[] = [], uv: number[] = [], corners: number[] = [];
    const profiles: number[] = [], backs: number[] = [];
    const colors: number[] = [], indices: number[] = [];
    const row = fans.filter(f => f.sheet === sheet), rises = canRise(sheet);
    const isFixed = (f: Fan) => fixedFront || (hall && f.z < -8.6 && Math.abs(f.x) < 3.2);
    for (const f of row) {
      const [left, top, right, bottom] = boxes[f.index];
      const [pl, pt, pr, pb] = profile[f.index], [bl, bt, br, bb] = rear[f.index];
      tint.setHex(f.tint ?? 0xffffff).multiplyScalar(f.shade);
      const width = (right - left) * f.height / (bottom - top);
      // On a pan through a bank, blending an asymmetric pose with its
      // mirror gives one fan two heads. Keep a fixed front per chair.
      const fixed = isFixed(f);
      const base = positions.length / 3;
      for (const [i, j] of [[0,0], [1,0], [1,1], [0,1]]) {
        positions.push(f.x, f.y, f.z);
        corners.push((i - .5) * width, j * f.height, Math.sin(f.yaw), Math.cos(f.yaw));
        // A single packed map. Each view has its own silhouette width,
        // but the height and ground anchor stay fixed through a turn.
        const frontU = ((fixed && f.flip ? 1-i : i) ? right+1 : left-1)/w;
        uv.push(frontU, 1 - (j ? top-1 : bottom+1)/h);
        profiles.push((i ? pr+1 : pl-1)/w, 1 - (j ? pt-1 : pb+1)/h, (i ? pl-1 : pr+1)/w,
          (i-.5) * (pr-pl) * f.height / (pb-pt));
        backs.push(((f.flip ? 1-i : i) ? br+1 : bl-1)/w, 1 - (j ? bt-1 : bb+1)/h, fixed ? frontU : (i ? left-1 : right+1)/w,
          (i-.5) * (br-bl) * f.height / (bb-bt));
        colors.push(tint.r, tint.g, tint.b);
      }
      indices.push(base, base+1, base+2, base, base+2, base+3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('corner', new Float32BufferAttribute(corners, 4));
    geometry.setAttribute('profileCell', new Float32BufferAttribute(profiles, 4));
    geometry.setAttribute('rearCell', new Float32BufferAttribute(backs, 4));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += 2.5;
    const material = new MeshBasicMaterial({
      map, side: DoubleSide, alphaTest: .42, toneMapped: false, vertexColors: true,
    });
    const club = home && sheet !== 'press' && sheet !== 'lounge';
    const movement = sheet === 'lounge' ? .26 : sheet === 'press' ? .18 : 1;
    material.customProgramCacheKey = () => 'spectator-' + movement + (club ? '-club' : '') + (rises ? '-rises' : '');
    const dye = club ? `
          // Club dye on the shirt, preserving skin, faces and shoes.
          vec3 pigment = diffuseColor.rgb;
          float jersey = smoothstep(.34,.44,outfit.x) * (1.-smoothstep(.64,.755,outfit.x));
          float skin = smoothstep(.012,.085,pigment.r-pigment.g)*smoothstep(.008,.06,pigment.g-pigment.b);
          float luma = dot(pigment, vec3(.32,.52,.16));
          vec3 dye = clubTint * min(1.,1.9*luma) + vec3(.16*luma*luma);
          diffuseColor.rgb = mix(pigment, dye, jersey*outfit.y*(1.-skin)*.89);
        ` : '';
    material.onBeforeCompile = shader => {
      shader.uniforms.beat = { value: beat };
      shader.uniforms.response = { value: response };
      const views = 'varying vec3 nextView; varying vec2 outfit;\n';
      shader.vertexShader = views + 'attribute vec4 corner, profileCell, rearCell; uniform vec3 beat; uniform vec2 response;\n'
        + (rises ? riseShader : '')
        + shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
        vec2 ray = eye.xz - position.xz;
        // The view plane follows perspective. The person faces a fixed
        // point on the court, including on the near side of the camera.
        vec2 dir = dot(ray,ray) > .000001 ? normalize(ray) : corner.zw;
        vec2 right = vec2(dir.y,-dir.x);
        float front = dot(corner.zw,dir), side = dot(corner.zw,right);
        float turn = smoothstep(.665,.86,abs(side));
        vec2 forward = vec2(side < 0. ? rearCell.z : uv.x,uv.y);
        vMapUv = front < 0. ? rearCell.xy : forward;
        nextView = vec3(side < 0. ? profileCell.z : profileCell.x,profileCell.y,turn);
        float width = mix(front < 0. ? rearCell.w : corner.x,profileCell.w,turn);
        if (front > 0. && abs(side) < .09) {
          vMapUv = vec2(rearCell.z,uv.y);
          nextView = vec3(uv,smoothstep(-.09,.09,side));
        }
        float seed = dot(position, vec3(5.32, 8.91, 3.21));
        float phase = seed + beat.x * (.29 + .08*sin(seed));
        float cheer = beat.y * surgeGate(position,fract(seed));
        // Standing artwork keeps one pose. Let the same fraction answer
        // a three without moving every seat. Keep the shoes on the floor.
        if (response.x > 0.) {
          float chosen = fract(seed + response.y);
          cheer *= chosen < response.x ? (response.x == 1. ? 1.8 : 2.) : 0.;
        }
        float lean = .024 * sin(phase) + .053 * cheer * sin(phase * 1.84);
        float bounce = (.03 + .026*cos(phase*1.92))*cheer - .034*beat.z;
        vec2 local = vec2(width,corner.y) + ${movement.toFixed(2)} * corner.y * vec2(lean, bounce);
        vec3 transformed = position + vec3(dir.y*local.x,local.y,-dir.x*local.x);
        outfit = vec2(step(.01,corner.y),step(-.32,sin(seed*5.3)));
      ` + (rises ? `
        // The risen drawing takes over in this chair until the cheer fades.
        if (riseAmount(beat.y*surgeGate(position,fract(seed)),response,seed) > 0.) transformed = position;
      ` : ''));
      // Give the entire figure the depth of its feet. The four vertices
      // fan out in the shader and must never be cut one arm at a time.
      if (material.clippingPlanes) shader.vertexShader = shader.vertexShader.replace(
        '#include <clipping_planes_vertex>', 'vClipPosition = -(modelViewMatrix * vec4(position,1.)).xyz;');
      if (club) shader.uniforms.clubTint = { value: home };
      shader.fragmentShader = views + (club ? 'uniform vec3 clubTint;\n' : '')
        + shader.fragmentShader.replace('#include <map_fragment>', `
          vec4 first = texture2D(map,vMapUv);
          vec4 second = texture2D(map,nextView.xy);
          float a = first.a * (1. - nextView.z), b = second.a * nextView.z;
          diffuseColor *= vec4((first.rgb*a + second.rgb*b) / max(.001,a+b),a+b);
        ` + dye);
    };
    surge.attach(material, 'position', 'corner.y', 'fract(seed)', movement.toFixed(2));
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Spectators ' + sheet;
    group.add(mesh);
    if (rises) {
      const risen = risenPortraits(sheet,row,map,beat,response,surge,isFixed,home,dye);
      row.forEach((f,i) => risen.tint(i,tint.setHex(f.tint ?? 0xffffff).multiplyScalar(f.shade)));
      group.add(risen.mesh);
    }
  }
}

export function mountFans(root: Object3D, id: string, art: Artwork, homeColor?: number) {
  const reactions = new FanReactions();
  const hall = Object.hasOwn(hallColors,id);
  const response = new Vector2();
  const shadows = createSilhouettes(id,homeColor,hall,response);
  const beat = new Vector3();
  const surge = new CrowdSurge();
  const kit = homeColor ?? (hall ? hallColors[id as keyof typeof hallColors] : undefined);
  const home = kit == null ? undefined : new Color(kit);
  const indoor = hall || artByVenue[id] === bowl || id === 'retrogym' || id === 'underground';
  const coastal = id === 'blocs' || id === 'undertow' || id === 'quartier' || id === 'palmcove';
  const placed = indoor || id === 'streetcourt' || coastal ? new Map<FanSheet, Fan[]>() : undefined;
  const preview = isPreviewCourt(id);
  const sections: (Plane & { group: Object3D; cut?: CutPlane; show?: ReturnType<typeof undergroundSightline> })[] = [];
  const banks: Object3D[] = [];
  const extras: { group: Object3D; side: number }[] = [];
  root.traverse(group => {
    const plane = planes.get(group);
    if (plane) sections.push({ group, ...plane });
    if (guests.has(group)) banks.push(group);
    const side = extraSides.get(group);
    if (side) extras.push({group, side});
  });
  for (const group of banks) {
    const drawn: Fan[] = [], silhouettes: Fan[] = [];
    const center = group.worldToLocal(new Vector3());
    guests.get(group)!.forEach((f,i) => {
      // Row normals on the outer corners can run past an end line. Aim
      // into the middle 11 metres of play, preserving some seat angle.
      // Calculate once in section space, including rotated balconies.
      const x = center.x-f.x, z = center.z-f.z;
      const ahead = Math.atan2(x,z), offset = f.yaw-ahead;
      const angle = Math.atan2(Math.sin(offset),Math.cos(offset));
      const limit = Math.asin(Math.min(.52, 5.5/Math.hypot(x,z)));
      if (!f.tunnel && !f.bystander) f.yaw = ahead + Math.max(-limit,Math.min(limit,angle*.72));
      if (group.name !== 'Players tunnel' && showPortrait(id,f,i)) {
        // Retain the DJs chosen for each sound desk.
        if (placed && !(id === 'underground' && Math.abs(f.x) < 2)) separateFaces(f,placed);
        drawn.push(f);
      } else silhouettes.push(f);
    });
    shadows.add(group,silhouettes,preview);
    for (const child of group.children) {
      if (child instanceof Mesh && child.name === 'Spectators silhouettes') surge.attachSilhouettes(child.material);
    }
    spectators(group,drawn,art,beat,response,surge,hall,indoor && !hall,home);
    guests.delete(group);
  }
  if (id === 'underground') for (const section of sections) {
    section.show = undergroundSightline(section.group, section.axis, section.offset);
  }
  // A low orbit can see both the far end of a row and the court past
  // the near end. Cut back along the viewing direction on outdoor turns.
  // Each side has its own materials, even where the texture is shared.
  if (preview) for (const section of sections) {
    const cut = section.cut = new CutPlane();
    section.group.traverse(child => {
      if (child instanceof Mesh) child.material.clippingPlanes = [cut];
    });
  }
  return (cam: CourtCamera, state?: MatchState) => {
    if (state && reactions.update(state)) {
      beat.set(reactions.tick, reactions.cheer, reactions.disappointment);
      response.set(reactions.share, reactions.selection);
      shadows.update(reactions);
    }
    surge.update(cam, state);
    const eye = cam.lens.position;
    const action = cam.getCameraMode() === '2k';
    // Z component of the lens's right vector. Leave both sides filled
    // through the side-on part of a possession change.
    for (const {group, side} of extras) {
      group.visible = !action || side * cam.lens.matrixWorld.elements[2] < .5;
    }
    for (const { group, axis, offset, cut, show } of sections) {
      if (show) {
        group.visible = show(eye, action);
        continue;
      }
      if (cut) {
        // As the eye crosses a rail, clear the near corner first. A metre
        // outside the rail clears ~6 m. At 4 m the whole baseline clears.
        const beyond = eye[axis] * Math.sign(offset) - Math.abs(offset);
        group.visible = beyond < 6.5;
        if (!group.visible) continue;
        const view = cam.lens.matrixWorld.elements;
        cut.normal.set(-view[8], 0, -view[10]).normalize();
        const depth = beyond * (5.4 + .428 * beyond);
        cut.constant = beyond <= 0 ? cam.lens.far : -cut.normal.dot(eye) - depth;
        continue;
      }
      // Leave the open-air sideline intact until the low fence and
      // branches could cross the court. Baselines and windows cut
      // away as soon as the camera passes outside their plane.
      const openSide = action && (id === 'cage' || id === 'projects') && axis === 'z';
      // The 16 m Action orbit looks along the near bleachers on a turn.
      // Keep the seated fans with the wooden steps until Broadcast.
      const gymSeats = action && id === 'retrogym' && axis === 'z' && offset > 0;
      const limit = openSide ? 12.25 : gymSeats ? 17 : Math.abs(offset);
      group.visible = eye[axis] * Math.sign(offset) < limit;
    }
  };
}
