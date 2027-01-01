// From Web: node --experimental-transform-types src/render/3d/previewCourts.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
import { Box3, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, TextureLoader, Texture, SRGBColorSpace, Vector3 } from 'three';
import { isPreviewCourt, previewCourts, tourCourts } from './previewCourts.ts';
import { venues } from './venues.mjs';
import { positionVenueFog, venueFog } from './venueFog.ts';

// Compare the depth of the fog relative to the same world point across
// both ends of an Action orbit and the two Broadcast lenses.
for (const id of ['musclebeach','boardwalk','undertow','dockyard','moonveilmanor']) {
  const fog = venueFog(id);
  assert.ok(fog.isFog, id);
  const lens = new PerspectiveCamera();
  for (const eye of [[19.83,6.35,0],[-13.13,6.35,0],[1.74,6.35,14.34],[0,24.51,37.81],[1.35,13.16,39.43]]) {
    lens.position.set(...eye);
    lens.lookAt(-3,1,0);
    lens.updateMatrixWorld();
    positionVenueFog(fog,lens);
    const centre = new Vector3().applyMatrix4(lens.matrixWorldInverse);
    assert.ok(Math.abs(fog.near + centre.z - 31) < 1e-6, id);
    assert.ok(Math.abs(fog.far + centre.z - 71) < 1e-6, id);
  }
}
for (const id of ['quartier','palmcove','blocs','sakura','cage']) assert.equal(venueFog(id),null,id);
assert.equal(venueFog('rooftop').density,.0052);
assert.equal(venueFog('streetcourt').density,.0068);

// Resolve Vite-style local imports and atlas JSON in Node 24.
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx);
  },
  load(url, ctx, next) {
    return next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx);
  },
});

const expected = {
  financialdistrict: [],
  firehouse: [],
  mallatrium: [],
  weightroom: [],
  musclebeach: ['walk', 'locals', 'lifters'],
  moonveilmanor: ['backdrop'],
  cinemasquare: [],
  highschooltrack: [],
  quartier: [], blocs: ['pieces', 'tags'], palmcove: [], undertow: ['mural'],
  platform: ['backdrop', 'express', 'station', 'concourse'],
  nightstore: ['backdrop', 'stock', 'street', 'block'],
  dockyard: ['backdrop', 'steel', 'terminal'],
  waterfront: ['backdrop', 'terminal', 'shops'],
};
assert.deepEqual(Object.keys(previewCourts).sort(), Object.keys(expected).sort());
for (const id of [...venues.map(([id]) => id), '', 'constructor', '__proto__']) {
  assert.equal(isPreviewCourt(id), false, id);
}

// Exercise the real geometry and camera path in Node. The desktop game
// covers rasterization. Here we only need the bounds of a drawing surface.
const noop = () => {};
function canvas() {
  const element = { getContext: () => ctx };
  const gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy({ canvas: element, createLinearGradient: gradient, createRadialGradient: gradient },
    { get: (target, key) => target[key] ?? noop });
  return element;
}
globalThis.Path2D = class {};
globalThis.document = { baseURI: new URL('../../../public/', import.meta.url).href, createElement: canvas };
mock.method(TextureLoader.prototype, 'loadAsync', async url => {
  const data = readFileSync(new URL(url));
  assert.equal(data.toString('ascii', 0, 4), 'RIFF', url);
  assert.equal(data.readUInt32LE(4), data.length - 8, url);
  assert.equal(data.toString('ascii', 8, 12), 'WEBP', url);
  const extended = data.toString('ascii', 12, 16) === 'VP8X';
  const width = extended ? data.readUIntLE(24, 3) + 1 : data.readUInt16LE(26) & 16383;
  const height = extended ? data.readUIntLE(27, 3) + 1 : data.readUInt16LE(28) & 16383;
  return new Texture({ width, height });
});

function verifyIronTide(root,meshes,update) {
  const bounds=name=>new Box3().setFromObject(root.getObjectByName(name));
  assert.equal(previewCourts.musclebeach,'Iron Tide');
  assert.equal(root.getObjectByName('Pacific sky at infinity').frustumCulled,false);
  const surf=bounds('Pacific surf'), sand=bounds('Dry beach and wet sand');
  assert.ok(sand.min.z>18 && surf.min.z>50 && sand.max.z>surf.min.z);
  const path=root.getObjectByName('Continuous Ocean Walk paving');
  for(const x of [-58,-21,21,58])for(const z of [-18,0,16]){
    const down=new Raycaster(new Vector3(x,4,z),new Vector3(0,-1,0));
    assert.ok(down.intersectObject(path).length,'Missing land behind a basket');
  }
  const gym=bounds('Squat racks, iron and rings');
  assert.ok(gym.min.x < -12 && gym.max.x > 12 && gym.max.z < -9 && gym.max.y>2.5);
  assert.ok(bounds('Ocean Walk shop windows').max.z<gym.min.z-4);
  const pen=root.getObjectByName('Beach weight pen');
  const rail=bounds('Pen chain link').max.z, sign=bounds('Iron Tide weight yard sign');
  const courtside=[];
  for(const mesh of pen.children.filter(o=>o.name.startsWith('Spectators '))){
    const {position,corner}=mesh.geometry.attributes;
    if(!corner)continue;
    for(let i=0;i<position.count;i+=4){
      const x=position.getX(i),z=position.getZ(i);
      if(z<=rail)continue;
      assert.ok(z < -8.25 && corner.getW(i) > 0,'Fans watch from outside the sideline');
      assert.ok(corner.getY(i+2)>1.5,'Standing spectators only');
      if(Math.abs(x)<2.7)assert.ok(position.getY(i)+corner.getY(i+2)<sign.min.y,'Iron Tide sign stays clear');
      courtside.push(x);
    }
  }
  assert.ok(courtside.some(x=>Math.abs(x)<.5),'Fans gather across the open gym entrance');
  for(const side of [-1,1]){
    assert.ok(courtside.some(x=>x*side>1 && x*side<2.5));
    assert.ok(courtside.some(x=>x*side>4 && x*side<7));
    assert.ok(courtside.some(x=>x*side>10));
  }
  const courts=meshes.filter(o=>o.name==='Pickup court');
  const boxes=courts.map(o=>new Box3().setFromObject(o));
  assert.equal(courts.length,3);
  assert.ok(boxes.some(box=>box.max.x < -20) && boxes.some(box=>box.min.x > 20));
  for(const {parent} of courts){
    const people=parent.children.filter(o=>o.name==='Promenade locals'||o.name.startsWith('Spectators '));
    assert.deepEqual(people.map(o=>o.name),['Spectators silhouettes']);
    const {feet,facing,variety}=people[0].geometry.attributes;
    let onCourt=0;
    for(let i=0;i<feet.count;i++){
      assert.equal(facing.getW(i),5,'Standing pose');
      assert.ok(variety.getW(i)<0,'Bystanders stay still during cheers');
      const spot=new Vector3().fromBufferAttribute(feet,i);
      if(Math.abs(spot.x)<12 && Math.abs(spot.z)<6.7)onCourt++;
      const {x,z}=parent.localToWorld(spot);
      // Project the feet onto the backboard plane from the Action camera.
      const offset=Math.abs(z)*(14.96+12)/(14.96+Math.abs(x));
      assert.ok(offset>1.15,'Keep silhouettes clear of the glass and clock');
    }
    assert.ok(onCourt>0,'Standing group on each adjacent court');
  }
  const athletes=meshes.filter(o=>o.name==='Weightlifting sprites');
  assert.ok(athletes.length>=2 && athletes.every(o=>o.geometry.attributes.across));
  const lens=new PerspectiveCamera(43.5,16/9,5,240);
  const backboards=root.getObjectsByProperty('name','Pickup goals');
  assert.equal(backboards.length,courts.length);
  for(const side of [-1,1]){
    lens.position.set(-side*14.96,6.35,0);
    lens.lookAt(0,0,0);lens.updateMatrixWorld();
    update({lens,getCameraMode:()=>'2k'});
    for(const goals of backboards)assert.equal(goals.visible,goals.parent.position.x*side>0);
    assert.ok(athletes[0].visible);
  }
  for(const z of [39.43,-39.43]){
    lens.position.set(0,13.16,z);
    lens.lookAt(0,0,0);lens.updateMatrixWorld();
    update({lens,getCameraMode:()=>'sideline'});
    assert.equal(root.getObjectByName('Ocean Walk storefronts').visible,z>0);
    assert.equal(root.getObjectByName('Beach weight pen').visible,z>0);
    assert.equal(root.getObjectByName('Beach seating').visible,z<0);
  }
}

function verifyManor(root,meshes,update) {
  const bounds=name=>new Box3().setFromObject(root.getObjectByName(name));
  const door=bounds('Moonveil door and oriel glass');
  assert.ok(door.max.z < -16 && door.max.z-door.min.z > 4, 'Set the house beyond the garden');
  assert.ok(door.min.x > -14 && door.max.x < 14, 'Keep both ends free of buildings');
  assert.equal(root.getObjectByName('Moonveil sky at infinity').frustumCulled,false);
  const walk=bounds('Meandering woodland path'),brook=bounds('Forest brook');
  assert.ok(walk.max.x < -15.99 && walk.min.x < -46);
  assert.ok(brook.min.x > 17.99 && brook.max.x > 46);
  assert.ok(bounds('Oak walk shrubs').max.x < -14.4, 'Keep the end border behind the baseline');
  assert.ok(bounds('Stream bank shrubs').min.x > 14.4, 'Keep leaves off the paving by the brook');
  const forest=meshes.filter(m=>m.name==='Moonlit tree line').map(m=>new Box3().setFromObject(m));
  assert.ok(forest.some(box=>box.min.x < -70 && box.max.x < -20));
  assert.ok(forest.some(box=>box.max.x > 70 && box.min.x > 20));

  // The lens can start behind the trees and move inside their footprint.
  // Exercise the real cutaways and trace to both keys and all four corners.
  const lens=new PerspectiveCamera();
  for(const [x,y,z] of [[19.83,6.35,0],[-22,6.35,0],[-5.53,6.35,15.99],
    [0,24.51,37.81],[1.35,13.16,39.43],[-1.35,13.16,39.43]]){
    lens.position.set(x,y,z);
    lens.lookAt(0,0,0);
    lens.updateMatrixWorld();
    update({lens,getCameraMode:()=>y>10?'sideline':'2k'});
    const visible=[];
    root.traverseVisible(o=>{if(o.isMesh&&o.frustumCulled)visible.push(o);});
    for(const side of [-1,1]){
      for(const target of [[12*side,3.05,0],[13*side,.15,7],[13*side,.15,-7]]){
        const dir=new Vector3(...target).sub(lens.position),far=dir.length();
        const ray=new Raycaster(lens.position,dir.normalize(),0,far);
        const hit=ray.intersectObjects(visible,false)[0];
        assert.ok(!hit,'Manor sightline to '+target+' blocked by '+hit?.object.name);
      }
    }
  }
}

// The old flat backdrops passed the asset-list test. Verify the distance
// between the playable space, modelled foreground and painted horizon too.
function verifyScene(id, root, update) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse(node => {
    if (node.isMesh) meshes.push(node);
  });
  if (Object.hasOwn(tourCourts,id)) {
    const box = new Box3().setFromObject(root);
    assert.ok(box.min.x < -15 && box.max.x > 15 && box.min.z < -10 && box.max.z > 10, id);
    assert.ok(box.max.y > 4 && meshes.length > 2, id);
    if(id==='musclebeach')verifyIronTide(root,meshes,update);
    if(id==='moonveilmanor')verifyManor(root,meshes,update);
    if(id==='weightroom'){
      const glazing=meshes.filter(m=>m.name.endsWith('Westhaven training room glazing'));
      assert.equal(glazing.length,1);
      assert.ok(new Box3().setFromObject(glazing[0]).max.z < -9);
    }
    // A sky quad and a ground plane alone must not satisfy the depth check.
    const counts=[0,0,0], v=new Vector3();
    for (const mesh of meshes) {
      const points=mesh.geometry.attributes.position;
      for(let n=0;n<points.count;n++){
        v.fromBufferAttribute(points,n).applyMatrix4(mesh.matrixWorld);
        assert.ok(Number.isFinite(v.x+v.y+v.z),id);
        if(v.y<.2||v.y>5)continue;
        if(Math.abs(v.z)<9 && Math.abs(v.x)>14 && Math.abs(v.x)<26)counts[v.x<0?0:1]++;
        if(Math.abs(v.x)<14 && v.z<-9 && v.z>-19)counts[2]++;
      }
    }
    assert.ok(counts.every(count=>count>80),id+' model coverage '+counts);
    return;
  }
  function one(name) {
    const mesh = meshes.find(m => m.name.endsWith(name));
    assert.ok(mesh, id + ' missing ' + name);
    return mesh;
  }
  const bounds = name => new Box3().setFromObject(one(name));
  const horizon = {
    nightstore: 'distant hills', dockyard: 'West terminal to east shipping lane',
    platform: 'distant towers above the tree line', waterfront: 'continuous ferry, bay and glass spire panorama',
  };
  const edge = one(horizon[id] ?? 'Mediterranean skyline').geometry.attributes.position;
  for (let i = 0; i < edge.count; ++i) {
    assert.ok(Math.hypot(edge.getX(i), edge.getZ(i)) >= 90, id + ' skyline encroaches on the court');
  }
  if (!horizon[id]) {
    const sea = bounds('Inner harbour');
    assert.ok(sea.min.y < -1 && sea.min.z < -100 && sea.max.x > 100);
    assert.ok(bounds('Salt-stained paving').max.y < 0);
    if (id === 'undertow') assert.ok(one('Inner harbour').material.fog);
    const dry = one('Quay foundation').material.map;
    assert.ok(dry?.isCanvasTexture);
    const key = {
      undertow: 'concrete deck and beams', quartier: 'concrete stairs and balconies',
      blocs: 'concrete stairs and terraces', palmcove: 'concrete bleachers',
    }[id];
    for (const mesh of [one(key), one('Coastal headland and sea wall'), one('Quay foundation')]) {
      assert.equal(mesh.material.map, dry);
      const { uv, position } = mesh.geometry.attributes;
      assert.equal(uv.count, position.count);
      assert.ok(uv.array.every(Number.isFinite));
    }
    // The Action camera looks beyond both hoops. Check for actual
    // ground under the neighbourhood, even with the near row hidden.
    const headland = one('Coastal headland and sea wall');
    for (const x of [-31, 31]) for (const z of [-10, 0, 10]) {
      const down = new Raycaster(new Vector3(x, 12, z), new Vector3(0, -1, 0));
      const hit = down.intersectObject(headland)[0];
      assert.ok(hit && hit.point.y > sea.max.y, id + ' missing ground at ' + [x,z]);
    }
    if (id !== 'undertow') {
      const fronts = bounds('stepped facades');
      assert.ok(fronts.min.z < -58 && fronts.max.z < -26, id + ' needs several downhill blocks');
      assert.ok(fronts.min.x < -12 && fronts.max.x > 12);
      assert.ok(bounds('Coastal shuttle').max.z < fronts.min.z, id + ' ferry in the street');
      assert.ok(one('stepped facades').material.map.image.width > 512);
    }
    assert.ok(one('Inner harbour').material.isShaderMaterial);
    const sight = new Raycaster();
    for (const x of [-11, -6, 0, 6, 11]) for (const z of [-6, 0, 6]) {
      sight.set(new Vector3(x, 8, z), new Vector3(0, -1, 0));
      const hit = sight.intersectObject(root)[0];
      assert.ok(hit && hit.point.y < 0, id + ' obstruction at ' + [x, z]);
    }
    if (id === 'blocs') {
      // Three risers form a single design. No design should recur behind
      // either basket or on another set of steps.
      const crops = new Set();
      for (const mesh of meshes) {
        const steps = mesh.name.endsWith('painted steps');
        if (!steps && !mesh.name.endsWith('tagged end parapets')) continue;
        const uv = mesh.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i += steps ? 12 : 4) {
          crops.add(Math.floor(uv.getX(i)*2) + ':' + Math.floor((1-uv.getY(i))*6));
        }
      }
      assert.equal(crops.size, 10);
      assert.notEqual(one('Le Mistral').material.map, one('violet and gold').material.map);
    }
    if (id === 'undertow') {
      const bridge = bounds('curved motorway, girders and drainpipes');
      assert.ok(bridge.min.x < -50 && bridge.max.x > 50 && bridge.max.z < -9);
      assert.ok(bounds('painted piers').max.y > 4);
      const rocks=bounds('riprap'), footing=bounds('weathered marine concrete');
      assert.ok(rocks.min.y < sea.min.y && rocks.max.y > sea.max.y + 1);
      assert.ok(rocks.max.z < -8 && rocks.max.y < 0, 'rocks stay below the quay');
      assert.ok(footing.min.y < sea.min.y);
      assert.ok(one('peeling hull paint').material.map.isCanvasTexture);
    }
  }
  if (id === 'nightstore') {
    const road = bounds('two lane street and crosswalks'), shops = bounds('side street shop insets');
    assert.ok(road.min.z < -100 && road.max.z > 100);
    assert.ok(shops.min.z < -30 && shops.max.z > 30 && shops.max.x < road.max.x);
    assert.ok(bounds('stucco villas and bungalow porches').min.x > 20);
    assert.ok(!one('parked sedans and wagons').material.clippingPlanes);
  } else if (id === 'waterfront') {
    const base = bounds('continuous granite quay and flush court edge');
    assert.ok(base.min.y < -1.3 && base.min.x <= -24 && base.max.x >= 24);
    assert.ok(bounds('recessed cafe interiors').max.z < -25);
    assert.ok(bounds('stepped promenade, tenements and fire escapes').max.y > 15);
    const lamps = meshes.filter(m => m.name.endsWith('garden lamplight'));
    assert.equal(lamps.length, 2);
    for (const lamp of lamps) {
      const hedge = lamp.parent.children.find(m => m.name.endsWith('honey locust and hedge'));
      assert.equal(lamp.material.clippingPlanes[0], hedge.material.clippingPlanes[0]);
    }
  } else if (id === 'platform') {
    const park = bounds('bandstand, fountain and cafe garden'), train = bounds('carriages');
    assert.ok(park.min.x < -30 && park.max.z > 25 && park.max.y > 6);
    assert.ok(train.max.z - train.min.z > 2.5);
    assert.ok(bounds('vaulted concourse glazing').max.z < train.min.z - 8);
  } else if (id === 'dockyard') {
    const wall = bounds('Dockyard tidal walls'), sea = bounds('open water');
    assert.ok(wall.min.y < sea.min.y && wall.max.y > sea.max.y);
    assert.ok(one('Dockyard tidal walls').material.map.isCanvasTexture);
    assert.equal(one('Dockyard coping').material.map, one('Dockyard concrete fence sill').material.map);
    assert.equal(meshes.filter(m => m.name === 'Dockyard concrete fence sill').length, 4);
    const truck = bounds('service truck cab');
    const paving = meshes.find(m => m.geometry.type === 'PlaneGeometry' && m.geometry.parameters.width === 48);
    const deck = new Box3().setFromObject(paving);
    assert.ok(deck.min.y > bounds('open water').max.y && deck.min.z < truck.min.z && deck.max.x > truck.max.x);
    assert.ok(truck.min.x > 5 && truck.max.z < -11);
    assert.ok(bounds('harbour launch').min.x > 40 && bounds('outer channel freighter').max.z < -35);
    const steel = meshes.filter(m => m.geometry.hasAttribute('stackCenter'));
    assert.ok(steel.length);
    for (const m of steel) {
      const { stackCenter, position } = m.geometry.attributes;
      assert.equal(stackCenter.count, m.isInstancedMesh ? m.count : position.count);
    }
  }

  // Test a camera outside each corner. Near rows recede and far rows stay.
  const rows = meshes.filter(m => m.name.startsWith('Spectators '));
  if (!horizon[id]) {
    // Check the actual fan anchors on all four approaches, including
    // spectators on higher landings and behind the fence.
    const banks = [[], [], [], []];
    const dark = rows.filter(row => row.geometry.hasAttribute('feet'));
    if (id !== 'blocs') {
      assert.equal(new Set(dark.map(row => row.material.clippingPlanes[0])).size, 4);
      assert.equal(new Set(dark.map(row => row.material.map)).size, 1);
    }
    for (const row of rows) {
      const { feet, position } = row.geometry.attributes;
      const pos = feet ?? position;
      for (let i = 0; i < pos.count; i += feet ? 1 : 4) {
        const {x, z} = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(row.matrixWorld);
        const end = Math.abs(x) >= 14.8;
        const depth = end ? x : z;
        assert.ok(end || Math.abs(z) > 9.05, id + ' spectator on court');
        banks[(end ? 2 : 0) + Number(depth > 0)].push(Math.abs(depth));
      }
    }
    if (id !== 'blocs') {
      const count = { quartier: 120, palmcove: 128, undertow: 138 }[id];
      assert.equal(banks.flat().length, count, id + ' full crowd');
      const extras = root.getObjectsByProperty('name', 'Sideline extras');
      assert.equal(extras.length, 2);
      const lens = new PerspectiveCamera(50, 16 / 9, 6, 240);
      for (const x of [-17, 17]) {
        lens.position.set(x, 6, 0);
        lens.lookAt(0, 0, 0);
        lens.updateMatrixWorld();
        update({ lens, getCameraMode: () => '2k' });
        for (const group of extras) {
          const row = group.children.find(m => m.name.startsWith('Spectators '));
          const z = row.geometry.attributes.position.getZ(0);
          assert.equal(group.visible, z * x > 0, id + ' thin camera right only');
        }
        update({ lens, getCameraMode: () => 'broadcast' });
        assert.ok(extras.every(group => group.visible));
      }
    }
    for (const depths of banks) {
      assert.ok(depths.length >= 18, id + ' sparse spectator bank');
      assert.ok(Math.max(...depths) - Math.min(...depths) > 1, id + ' flat spectator bank');
    }
  }
  const cuts = new Set(rows.map(m => m.material.clippingPlanes[0]));
  assert.ok(cuts.size >= 4, id + ' requires independent sections');
  const lens = new PerspectiveCamera(50, 16 / 9, 6, 240);
  for (const x of [-17, 17]) for (const z of [-11, 11]) {
    lens.position.set(x, 6.35, z);
    lens.lookAt(0, 0, 0);
    lens.updateMatrixWorld();
    update({ lens, getCameraMode: () => '2k' });
    const offsets = [...cuts].map(cut => cut.distanceToPoint(lens.position));
    assert.ok(offsets.every(Number.isFinite) && offsets.some(d => d < 0) && offsets.some(d => d > 0), id);
  }
}

function verifyPenthouse(room, update) {
  room.updateMatrixWorld(true);
  assert.ok(room.getObjectByName('Sky glazing'));
  assert.equal(room.getObjectsByProperty('name', 'Bronze elevator doors').length, 2);
  assert.ok(room.getObjectByName('Spectators silhouettes'), 'Penthouse has seated guests');
  assert.ok(room.getObjectByName('Spectators park-crowd'), 'Penthouse has standing guests');

  // Cast down through the former chair, table and sofa positions on both sidelines.
  const floor = room.getObjectByName('Penthouse surround');
  assert.ok(floor);
  const strips = [
    [-10.42, [-8, -6, -4, -2, 0, 2, 4, 6, 8]],
    [10, [-3.37, -2.16, 2.16, 3.37]],
    [10.8, [-2.24, 2.24]],
  ];
  for (const [z, positions] of strips) for (const x of positions) {
    const ray = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0), 0, 2.1);
    assert.ok(ray.intersectObject(room)[0]?.object === floor, 'obstructed Penthouse floor at ' + [x, z]);
  }

  // The gallery walls must still cut away independently of the guests.
  const lens = new PerspectiveCamera();
  for (const z of [-14, 0, 14]) {
    lens.position.set(0, 6.35, z);
    update({ lens, getCameraMode: () => '2k' });
    assert.equal(room.getObjectByName('Gallery z-1').parent.visible, z >= 0);
    assert.equal(room.getObjectByName('Gallery z1').parent.visible, z <= 0);
  }
}

try {
  const { mountFans } = await import('./arenaFans.ts');
  const { loadCityArt, mountCity } = await import('./cityArenas.ts');
  for (const [id, paintings] of Object.entries(expected)) {
    const { art, buildVenue } = await loadCityArt(id);
    assert.equal(typeof buildVenue, 'function', id);
    const sheets = ['park-crowd', 'block-crowd', ...paintings.map(p => id + '-' + p)];
    if (!Object.hasOwn(tourCourts,id) && !paintings.includes('backdrop')) sheets.push('coast-ridge', 'coast-bay', 'coast-walls');
    if (id === 'blocs' || id === 'quartier' || id === 'palmcove') sheets.push('lower-town');
    if (id === 'musclebeach') sheets.push('stoop-seats');
    if (id === 'blocs') sheets.push('stoop-seats', 'curbside');
    if (id === 'weightroom' || id === 'firehouse') sheets.push('brick-row');
    if (id === 'platform') sheets.push('summer-park');
    assert.deepEqual(new Set(art.keys()), new Set(sheets), id);
    for (const map of art.values()) assert.equal(map.colorSpace, SRGBColorSpace);
    const root = new Group();
    const view = buildVenue(root, art);
    const banks = mountFans(root, id, art);
    const update = cam => { banks(cam); view?.(cam); };
    verifyScene(id, root, update);
  }
  for (const [id, key] of [['cage','brick-row'], ['projects','block-wall'], ['penthouse','uptown']]) {
    const { art, buildVenue } = await loadCityArt(id);
    assert.equal(buildVenue, undefined);
    assert.ok(art.has(key));
    assert.ok([...art.keys()].every(name => !name.endsWith('-backdrop')));
    if (id === 'penthouse') {
      assert.deepEqual(new Set(art.keys()), new Set(['uptown', 'east-river', 'park-west', 'park-crowd', 'block-crowd']));
      const room = new Group();
      verifyPenthouse(room, mountCity(room, id, art));
    }
  }
  // Changing visitors alone must never recolor either key.
  const { broadcastUniforms } = await import('../2d/teamUniform.ts');
  const { detailCityFloor } = await import('./cityFloor.ts');
  const { mountHomePaint } = await import('./homePaint.ts');
  const scene = new Group();
  const keys = new Mesh(undefined, new MeshStandardMaterial({ name: 'RT_Pool' }));
  keys.name = 'CourtGraphics';
  scene.add(keys);
  broadcastUniforms('#dd2244','#22bb77');
  detailCityFloor(scene,'cinemasquare');
  const apron = scene.getObjectByName('Courtside apron').material;
  const originalFinish = apron.onBeforeCompile;
  const refresh = mountHomePaint(scene);
  assert.equal(apron.onBeforeCompile, originalFinish);
  const shader = { uniforms:{},vertexShader:'#include <project_vertex>',
    fragmentShader:'#include <color_fragment>\n#include <opaque_fragment>' };
  keys.material.onBeforeCompile(shader);
  const paint = shader.uniforms.homePaint.value;
  assert.equal(paint.getHexString(),'dd2244');
  broadcastUniforms('#dd2244','#889900');
  refresh();
  assert.equal(paint.getHexString(),'dd2244');
  broadcastUniforms('#3377cc','#889900');
  refresh();
  assert.equal(paint.getHexString(),'3377cc');
  console.log('PASS sixteen preview court layouts, sight lines, assets and three existing city venues');
} finally {
  mock.restoreAll();
  delete globalThis.Path2D;
  delete globalThis.document;
  hooks.deregister();
}
