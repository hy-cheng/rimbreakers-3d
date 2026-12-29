// From Web: node --experimental-transform-types src/render/3d/indoorVenues.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
import { Box3, Matrix4, PerspectiveCamera, Raycaster, ShaderLib, TextureLoader, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx);
  },
  load(url, ctx, next) {
    return next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx);
  },
});

// Keep real room, prop and spectator geometry, including GLB instancing.
// The in-game QA covers lettering, pixel output and shader compilation.
const noop = () => {};
function canvas() {
  const element = {getContext: () => ctx};
  const gradient = () => ({addColorStop:noop});
  const ctx = new Proxy({canvas:element,createLinearGradient:gradient,createRadialGradient:gradient,
    measureText: () => ({width:120})}, {get:(o,key) => o[key] ?? noop});
  return element;
}
globalThis.self = globalThis;
globalThis.Path2D = class {};
globalThis.document = { baseURI: new URL('../../../public/', import.meta.url).href, createElement: canvas };
mock.method(TextureLoader.prototype, 'load', (url,ready) => {
  const texture = new Texture({width:1024,height:1024});
  queueMicrotask(() => ready(texture));
  return texture;
});

function checkGeometry(root) {
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const g=mesh.geometry;
    const pos=g.getAttribute('position');
    assert.ok(pos && pos.array.every(Number.isFinite),mesh.name);
    if (g.index) assert.ok(g.index.array.every(i=>i<pos.count),mesh.name);
    if (mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name);
  });
}

function checkPassage(root,bank,portal,finals) {
  root.updateMatrixWorld(true);
  const meshes=[];
  root.traverseVisible(node=>{if(node.isMesh) meshes.push(node)});
  if (finals) {
    const closed=portal(-1,bank);
    // The former left opening must have actual seating, not just a hidden door.
    for (const z of [1.12,-1.28,-3.68]) {
      const top=new Vector3(0,4.3,z).applyMatrix4(closed);
      const hit=new Raycaster(top,new Vector3(0,-1,0),0,4.29).intersectObjects(meshes,false);
      assert.ok(hit.length,'missing Finals corner seating at '+z);
    }
  }
  for (const end of finals?[1]:[-1,1]) {
    const gate=portal(end,bank), turn=-bank*end;
    function trace(x,z,u,v,h) {
      const a=new Vector3(x,h,z).applyMatrix4(gate);
      const delta=new Vector3(u,h,v).applyMatrix4(gate).sub(a);
      const distance=delta.length();
      return new Raycaster(a,delta.normalize(),.01,distance-.01).intersectObjects(meshes,false)[0]?.object.name;
    }
    for(const h of [.12,1.4,2.24]) for(const offset of [-.52,0,.52]) {
      assert.equal(trace(offset,1.4,offset,-8.55,h),undefined);
      assert.equal(trace(0,-8.55+offset,turn*4.1,-8.55+offset,h),undefined);
    }
    // The waiting player must stay out of sight until they round the bend.
    assert.equal(trace(0,-3.5,turn*4,-8.55,1.65),'Players passage concrete');
    assert.equal(trace(0,1.4,0,-10,1.65),'Players passage concrete');
  }
}

function checkGallery(id,root) {
  const stands = root.getObjectByName('Stands');
  const seats = stands.getObjectByName('Seats');
  const m = new Matrix4();
  let originalUpper = 0;
  const centerRows = [0,0], endRows = [0,0], cornerRows = [0,0];
  const entrySide = id==='solstice' ? -1 : 1;
  for (let i=0;i<seats.count;i++) {
    seats.getMatrixAt(i,m);
    const {12:x,13:y,14:z}=m.elements;
    if (Math.abs(Math.abs(x)-2.7)<.01 && z< -10.7) {
      if (y>4.2) originalUpper++;
      else centerRows[Number(x>0)]++;
    }
    if(y<4.2 && Math.abs(x)>16.19 && Math.abs(Math.abs(z)-8.1)<.01) {
      const rows = Math.sign(z)===entrySide ? cornerRows : endRows;
      rows[Number(x>0)]++;
    }
  }
  assert.equal(originalUpper,16,id+' missing upper seats');
  assert.deepEqual(centerRows,[8,8],id+' lower rows behind the scorer');
  // Only the first five rows flanking a tunnel need narrower seats.
  assert.deepEqual(endRows,[8,8],id+' missing lower end rows');
  assert.deepEqual(cornerRows,[3,3],id+' seats in a diagonal opening');
  for (const name of ['Tunnel','Tunnel_1','Tunnel_2']) {
    const bank = entrySide>0 ? root.getObjectByName('BroadcastCutawayStands') : stands;
    const tunnel = bank.getObjectByName(name);
    assert.equal(tunnel.count,id==='finals'?1:2);
    assert.equal(tunnel.visible,false);
    const ends=[];
    for (let i=0;i<tunnel.count;i++) {
      tunnel.getMatrixAt(i,m);
      const {8:dx,10:dz,12:x,14:z}=m.elements;
      ends.push(Math.sign(x));
      const setback = 3.28*Math.SQRT1_2;
      const depth = .75;
      assert.ok(Math.abs(Math.abs(x)-15.366-setback)<.01 && Math.abs(entrySide*z-9.966-setback)<.01,
        id+' '+name+' corner setback');
      assert.ok(Math.abs(Math.hypot(m.elements[0],m.elements[2])-.72)<1e-5);
      assert.ok(Math.abs(m.elements[5]-.78)<1e-5);
      assert.ok(Math.abs(dx/depth+Math.sign(x)*Math.SQRT1_2)<1e-5 && Math.abs(dz/depth+entrySide*Math.SQRT1_2)<1e-5,
        id+' '+name+' must face diagonally onto the court');
    }
    assert.deepEqual(ends.sort(),id==='finals'?[1]:[-1,1]);
  }
  if (id !== 'solstice') {
    // The exported stage shares batches with the confetti and ceiling lamps.
    // A full batch left active puts floating props back above the LED board.
    const show = root.getObjectByName(id === 'finals' ? 'Finals' : 'Gametime');
    const kept = new Set();
    show.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const name = mesh.material.name;
      kept.add(name);
      if (name === 'Phone') return;
      const {index,attributes:{position}} = mesh.geometry;
      for (let i=0; i<index.count; i++) {
        const y = position.getY(index.getX(i));
        assert.ok(name === 'SA_Lamp' ? y>7 : y<.04, id+' floating '+name);
      }
    });
    const shared = ['Phone','SA_Lamp'];
    assert.deepEqual(kept, new Set(id === 'finals' ? [...shared,'Gold','Glow','SA_Ivory'] : shared));
  }
  const b = new Box3().setFromObject(root.getObjectByName('Bowl service deck'));
  assert.ok(b.max.y<0 && b.min.x < -22 && b.max.x > 22 && b.max.z>19);
  const gallery = stands.getObjectByName('Gallery displays');
  if (id==='solstice') assert.equal(gallery,undefined,'no overhead lettering on the Solstice bank');
  else assert.ok(gallery?.material.map,id+' missing printed signs');
  assert.ok(stands.getObjectByName('Gallery fittings')?.count);
  assert.ok(stands.getObjectByName('Gallery hardware')?.count);
  assert.ok(stands.getObjectByName('Gallery relief')?.geometry.index.count);
  if (id==='finals') {
    // Check the actual trophy, independently of the decorative gold posts.
    const trophy=stands.getObjectByName('Finals trophy');
    assert.ok(trophy?.isMesh,'missing Finals trophy');
    trophy.updateWorldMatrix(true,false);
    for (const side of [-1,1]) {
      const across=new Raycaster(new Vector3(side,1.83,-9.68),new Vector3(-side,0,0));
      const handle=across.intersectObject(trophy)[0];
      assert.ok(handle && side*handle.point.x>.59,'missing curved trophy handle');
    }
    const top=new Raycaster(new Vector3(0,3,-9.68),new Vector3(0,-1,0)).intersectObject(trophy)[0];
    assert.ok(top && Math.abs(top.point.y-2.83)<.01,'missing Finals trophy ball');
    const hardware=stands.getObjectByName('Gallery hardware');
    const rope=new Raycaster(new Vector3(0,.427,-8),new Vector3(0,0,-1)).intersectObject(hardware)[0];
    assert.ok(rope && Math.abs(rope.point.z+8.85)<.07,'missing velvet barrier');
  }
}

function countSeated(root,match) {
  let count=0;
  for(const mesh of root.getObjectsByProperty('name','Spectators bleachers')) {
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i+=4) if(match(p.getX(i),p.getY(i),p.getZ(i))) count++;
  }
  return count;
}

function checkGym(root,cam,update) {
  assert.equal(countSeated(root,(x,y)=>y<.01 && Math.abs(Math.abs(x)-14.54)<.01),32);
  assert.equal(countSeated(root,(x,y,z)=>y<.01 && Math.abs(x)>10 && Math.abs(z+9.25)<.01),12);
  const end=root.getObjectByName('Retro Gym / training room');
  const lobby=root.getObjectByName('Retro Gym / trophy lobby');
  // The wide turn sees past the end walls. Probe the indexed floor,
  // since the exported bounds can include vertices that were cut away.
  root.updateMatrixWorld(true);
  const floor=root.getObjectByName('RetroGym').children.filter(m=>m.material?.name==='Cedar');
  for (const side of [-1,1]) {
    for (const z of [-7,0,7]) {
      const ray=new Raycaster(new Vector3(side*20.7,1,z),new Vector3(0,-1,0));
      const [hit]=ray.intersectObjects(floor);
      assert.ok(hit && Math.abs(hit.point.y+.02)<.01,'missing cedar under the wide camera turn');
    }
    const room=side>0 ? lobby : end;
    assert.ok(room.parent.getObjectByName('Retro Gym / cut timber')?.isMesh);
  }
  const cloth=[];
  const nearRows=new Set();
  root.getObjectByName('retrogym_details').traverse(m=>{
    if (m.material?.isMeshLambertMaterial && m.material?.map?.image?.width===1536) cloth.push(m);
    if (m.name==='Spectators bleachers' && new Box3().setFromObject(m).min.z>0) nearRows.add(m.parent);
  });
  assert.equal(cloth.length,2,'separate cuts share one banner atlas');
  assert.equal(cloth[0].material,cloth[1].material);
  // Seed 75, ticks 590 and 595ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“597. The near rows are in view at
  // 21:9 on both sides of the last step across the bleacher front.
  assert.equal(nearRows.size,1);
  const [near]=nearRows;
  for (const side of [-1,1]) {
    for (const [x,z] of [[11.21,15.12],[16.01,12.46],[16.8,11.78],[17.53,11.06]]) {
      cam.lens.position.set(side*x,6.35,z);
      update(cam);
      assert.ok(near.visible,'empty near bleachers on the possession turn');
    }
  }
  cam.lens.position.set(0,6.35,16);
  update({...cam,getCameraMode:()=>'sideline'});
  assert.equal(near.visible,false,'near crowd in the Broadcast cutaway');
  for(const x of [-21,-16,0,16,21,0]) {
    cam.lens.position.set(x,6,7);
    update(cam);
    for(const panel of cloth) {
      const side = new Box3().setFromObject(panel).max.x>0?1:-1;
      const wall = side>0 ? lobby : end;
      assert.equal(wall.parent.visible,x*side<17.5);
      assert.equal(panel.parent.visible,wall.parent.visible,'banner left after end wall cut');
    }
  }
}

function checkClub(root,cam,update) {
  for(const side of [-1,1]) {
    assert.equal(countSeated(root,(x,y,z)=>side*z>9 && Math.abs(y-.191)<.01 && Math.abs(x)>4),28);
  }
  // The 21:9 baseline turn cut through the original grille and cone faces.
  root.updateMatrixWorld(true);
  const lining=root.getObjectByName('Underground / duct linings, pipework and glazed brick');
  const drums=root.getObjectByName('underground_details').getObjectsByProperty('name','Venue_drum');
  for (const side of [-1,1]) for (const across of [-1,1]) {
    const probe=(z,y,meshes)=>{
      const ray=new Raycaster(new Vector3(side*16,y,across*z),new Vector3(side,0,0));
      const [hit]=ray.intersectObjects(meshes);
      assert.ok(hit,'missing surface at '+[side,across,z,y]);
      return Math.abs(hit.point.x);
    };
    const rim=probe(4.5,5.58,[lining]);
    assert.ok(rim>20 && rim<20.5,'exposed turbine rim');
    for(const z of [8.41,9.47]) {
      const speaker=probe(z,1.53,drums);
      assert.ok(speaker>18 && speaker<18.6,'exposed speaker stack');
    }
  }
  const banks=[];
  root.getObjectByName('underground_details').traverse(node=>{
    if (node.name==='Venue footing' && node.count===14) banks.push(node);
  });
  assert.equal(banks.length,2);
  assert.notEqual(banks[0].material,banks[1].material);
  for(const side of [-1,1]) {
    for(const [x,a] of [[13,1],[17,.5],[21,0],[17,.5],[0,1]]) {
      cam.lens.position.set(x*side,6,9);
      update(cam);
      assert.deepEqual(banks.map(m=>m.material.opacity).sort(),[a,1]);
      for(const m of banks) {
        const fans=m.parent.children.find(c=>c.name.startsWith('Spectators '));
        assert.equal(fans.material.blendAlpha,m.material.opacity);
        assert.equal(m.parent.visible,m.material.opacity>0);
      }
    }
  }
}

function checkCutaway(root,cam,cut) {
  const material = (root.getObjectByName('Gallery displays') ?? root.getObjectByName('Gallery relief')).material;
  assert.match(material.customProgramCacheKey(),/bowl-cut/);
  const shader = {...ShaderLib.basic,uniforms:{}};
  material.onBeforeCompile(shader);
  const {value:coverage} = shader.uniforms.bowlCut;
  if(root.getObjectByName('Players passage concrete')) {
    cam.lens.position.set(19,1.65,13);
    cut(cam);
    assert.deepEqual(coverage.toArray(),[0,0,0,0]);
  }
  assert.match(shader.vertexShader,/bankView = vec3/);
  assert.match(shader.fragmentShader,/sampleAt < hidden/);
  for (const side of [-1,1]) {
    for (const [x,z] of [[0,0],[14,9],[19,11],[19,-11]]) {
      cam.lens.position.set(side*x,5,z);
      cam.lens.lookAt(0,1,0);
      cam.lens.updateMatrixWorld();
      cut(cam);
      if (x===14) {
        assert.ok(coverage.x*side>0 && coverage.x*side<1);
        assert.ok(coverage.y>0 && coverage.y<1);
      } else {
        assert.equal(coverage.x,side*(x===0 ? 0 : 1));
        assert.equal(coverage.y,z>0 ? 1 : 0);
      }
      if (x) assert.ok(coverage.z*side<0 && coverage.w*z<0);
      cut({...cam,getCameraMode:()=>'sideline'});
      assert.deepEqual(coverage.toArray(),[0,0,0,0]);
    }
  }
}

try {
  const { portal } = await import('./bowlCorners.ts');
  const { layoutGallery } = await import('./bowlLayout.ts');
  const { detailBowl } = await import('./bowlDetail.ts');
  const { loadVenueArt, mountFans } = await import('./arenaFans.ts');
  const { detailVenue } = await import('./venueDetail.ts');
  const { mountBowlSightlines } = await import('./bowlSightlines.ts');
  const { mountSingleBowl } = await import('./singleBowl.ts');
  const halls=['foundry','halo','pavilion','floodlightpark'];
  for (const id of ['gametime','finals','solstice','retrogym','underground',...halls]) {
    const buf=readFileSync(new URL('../../../public/arenas/'+id+'.glb',import.meta.url));
    const { scene:root }=await new GLTFLoader().parseAsync(Uint8Array.from(buf).buffer,'');
    const art=await loadVenueArt(id);
    if (halls.includes(id)) {
      mountSingleBowl(root,id,undefined,art);
      mountFans(root,id,art);
      const tunnel=root.getObjectByName('Players tunnel');
      if(id==='floodlightpark'){
        assert.equal(root.getObjectsByProperty('name','Players tunnel').length,1);
        assert.deepEqual(tunnel.position.toArray(),[15.4,0,10.15]);
        assert.equal(tunnel.rotation.y,-3*Math.PI/4);
        assert.equal(root.getObjectsByProperty('name','Corner floodlight').length,4);
        assert.ok(!root.getObjectByName('Pro roof'));
        assert.ok(root.getObjectByName('Park district apartments and offices'));
        const skies=root.getObjectsByProperty('name','Floodlight Park skyline');
        assert.equal(new Set(skies.map(mesh=>mesh.material.map)).size,2);
        for(const s of [-1,1]){
          const top=name=>new Box3().setFromObject(root.getObjectByName(name+s)).max.y;
          assert.ok(top('Sideline seating ')>top('End seating ')+3);
        }
      }
      const {feet,facing}=tunnel.getObjectByName('Spectators silhouettes').geometry.attributes;
      let standing=0;
      for(let i=0;i<feet.count;i++) {
        if(feet.getY(i)>.04) continue;
        assert.equal(facing.getW(i),5);
        assert.ok(Math.abs(feet.getX(i))>.7 && Math.abs(feet.getX(i))<1.45);
        standing++;
      }
      assert.equal(standing,5,id+' tunnel guests');
      checkGeometry(root);
      console.log('PASS',id,'tunnel and seating');
      continue;
    }
    const bowl = id!=='underground' && id!=='retrogym';
    if (bowl) {
      layoutGallery(root,id);
      detailBowl(root,id);
      checkGallery(id,root);
      checkPassage(root,id==='solstice'?-1:1,portal,id==='finals');
    } else detailVenue(root,id,undefined,art.get('summer-park'));
    const update = mountFans(root,id,art);
    if (bowl) {
      const side=id==='solstice'?-1:1;
      for (const end of [-1,1]) {
        const inverse=portal(end,side).invert(), guests=[0,0];
        for (const mesh of root.getObjectsByProperty('name','Spectators silhouettes')) {
          const {feet,facing}=mesh.geometry.attributes;
          for (let i=0;i<feet.count;i++) {
            const p=new Vector3().fromBufferAttribute(feet,i).applyMatrix4(inverse);
            if (p.y>.04 || Math.abs(p.x)>1.2 || p.z>1.5 || p.z< -5) continue;
            if (id==='finals') assert.ok(p.z>0,'Finals guests stay at the front');
            assert.equal(facing.getW(i),5,'standing pose');
            assert.ok(Math.abs(p.x)>.7,'clear walkway');
            guests[Number(p.x>0)]++;
          }
        }
        assert.deepEqual(guests,id!=='finals'?[2,2]:end<0?[0,0]:[1,1],id+' passage '+end);
      }
      assert.equal(root.getObjectByName('Spectators press'),undefined);
      const rows=[0,0,0,0];
      root.traverse(node=>{
        if (!['Spectators bleachers','Spectators curbside'].includes(node.name)) return;
        const p=node.geometry.attributes.position;
        for(let i=0;i<p.count;i+=4) {
          if (p.getY(i)>.03) continue;
          const x=p.getX(i),z=p.getZ(i);
          if (Math.abs(Math.abs(x)-14.938)<.01) rows[Number(x>0)]++;
          if (Math.abs(Math.abs(z)-9.618)<.01) {
            if (id==='finals' && z>0) assert.ok(Math.abs(x)>4,'seat overlaps gold pedestal');
            rows[2+Number(z>0)]++;
          }
        }
      });
      const expected={gametime:[18,18,30,36],finals:[18,18,26,26],solstice:[18,18,10,26]};
      assert.deepEqual(rows,expected[id],id+' courtside rows');
    }
    const cam={lens:new PerspectiveCamera(),getCameraMode:()=>'2k'};
    if (bowl) checkCutaway(root,cam,mountBowlSightlines(root,id));
    else if (id==='retrogym') checkGym(root,cam,update);
    else checkClub(root,cam,update);
    checkGeometry(root);
    console.log('PASS',id,'gallery, seats and cutaways');
  }
} finally {
  hooks.deregister();
  mock.restoreAll();
}
