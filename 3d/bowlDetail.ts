import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3,
} from 'three';
import { addFan, type FanSheet } from './arenaFans';
import { dressBowlFloor, type BowlId } from './bowlArtFloor';
import { dressSolsticeCorners } from './solsticeCorners';
import { sunLounge, sunPortico, lowerWaves } from './solsticeLounge';
import { Gallery, undercroft } from './bowlGallery';
import { finalsHall } from './finalsHall';
import { upperLevel } from './bowlUpper';
import { gameStudio, reverseStudio } from './gametimeStudio';

type Clock = { value: number };
const clocks = new WeakMap<Object3D, Clock>();

export function animateBowl(root: Object3D, timeS: number): void {
  const clock = clocks.get(root);
  if (clock) clock.value = timeS;
}

// Each venue has its own LED program. The dim travelling sweep is shared by
// the portal header, the upper ribbon and the courtside cabinets.
function ribbonMaterial(clock: Clock, id: BowlId, led: Color) {
  const material = new MeshBasicMaterial({ toneMapped: false });
  material.customProgramCacheKey = () => id + '-strip';
  material.onBeforeCompile = shader => {
    shader.uniforms.seconds = clock;
    shader.uniforms.ribbonColor = { value: led };
    shader.vertexShader = 'varying vec2 panel;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', 'panel = uv;');
    shader.fragmentShader = 'varying vec2 panel; uniform float seconds; uniform vec3 ribbonColor;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 p = panel - .5;
        float y = abs(p.y);
        float x = abs(p.x);
        float sweep = fract(panel.x*.5 - seconds*.078);
        float flare = 1. - smoothstep(.0,.091,abs(sweep-.5));
        vec3 hot = ribbonColor;
        ${id === 'finals' ? `
          vec3 ink = vec3(.007,.018,.052);
          float blade = x + y*.122;
          float folds = 1. - smoothstep(.011,.017,abs(fract(blade*4.)*.25-.17));
          float foil = smoothstep(.07,.146,blade) * (1.-smoothstep(.146,.16,blade));
          float diamond = x + y*.13;
          float facet = 1. - smoothstep(.043,.05,diamond);
          float pin = 1. - smoothstep(.001,.005,abs(diamond-.062));
          vec3 rgb = mix(ink, hot, folds*.64 + foil*.22 + facet*(.72-.46*p.y) + pin*.56);
        ` : id === 'gametime' ? `
          vec3 ink = vec3(.008,.032,.09);
          float blade = fract((p.x + p.y*.094)*2.);
          float field = smoothstep(.06,.75,blade);
          float slash = 1. - smoothstep(.012,.028,abs(blade-.87));
          float tail = 1. - smoothstep(.028,.041,abs(blade-.759));
          float streak = 1. - smoothstep(.006,.017,abs(blade-.953));
          vec3 rgb = mix(ink,hot, .18*field + .59*tail + .42*streak);
          rgb += vec3(.54,.79,1.)*slash;
          rgb *= .67 + .33*smoothstep(.24,.49,x);
        ` : `
          vec3 ink = vec3(.032,.006,.076);
          float horizon = p.y + .122*sin(p.x*10. + seconds*.56);
          float ripple = horizon + .136*cos(p.x*17. + seconds*.36);
          float borealis = exp(-26.*ripple*ripple);
          float swell = exp(-8.*horizon*horizon);
          vec3 mist = mix(hot,vec3(.66,.047,.99),smoothstep(-.27,.27,p.x));
          vec3 rgb = ink + mist*(.52*borealis+.19*swell);
          rgb += vec3(.23,.19,.51) * exp(-477.*ripple*ripple);
        `}
        rgb += hot*(.008+.24*flare)*(1.-smoothstep(.33,.48,y));
        rgb = mix(rgb, hot, smoothstep(.403,.427,y)*.75);
        diffuseColor.rgb = rgb * (1.-smoothstep(.46,.493,y));
      `);
  };
  return material;
}

// Low shadows belong to the seating bank so they leave with its cutaway.
function contactMaterial() {
  const m = new MeshBasicMaterial({
    color: 0x020415, transparent: true, opacity: .82, depthWrite: false,
  });
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 footprint;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', 'footprint = (uv-.5)*2.;');
    shader.fragmentShader = 'varying vec2 footprint;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        diffuseColor.a *= 1.-smoothstep(.064,1.,dot(footprint,footprint));
        #include <opaque_fragment>
      `);
  };
  return m;
}

// Each shaft starts under an exported floodlight and opens towards the crowd.
// One-sided cones leave the near stands clean when a camera passes behind them.
function houseLights(group: Group, near: boolean, id: BowlId) {
  const vertices: number[] = [], uv: number[] = [], colors: number[] = [], faces: number[] = [];
  const blue = new Color(id === 'solstice' ? 0x9661ff : 0x65afff);
  const white = new Color(id === 'solstice' ? 0x30d5ff : id === 'gametime' ? 0x45e2ff : 0xe1ebff);
  for (const axis of ['x','z'] as const) {
    const long = axis === 'z';
    for (const sign of [-1,1]) {
      if (near !== (long && sign === 1)) continue;
      const half = long ? 10 : 6;
      for (let i=-half; i<=half; i+=4) {
        const index = vertices.length/3;
        const color = i % 8 === sign*2 ? white : blue;
        const yaw = long ? sign === 1 ? Math.PI : 0 : -sign*Math.PI/2;
        const turn = new Matrix4().makeRotationY(yaw);
        for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
          const x = i*(v ? 1 : 1.26) + (u-.5)*(v ? 1.4 : 4.45);
          const z = -(long ? 8 : 12) - (v ? 0 : 4.3);
          vertices.push(...new Vector3(x,v ? 10.93 : .68,z).applyMatrix4(turn).toArray());
          colors.push(color.r,color.g,color.b);
          uv.push(u,v);
        }
        faces.push(index,index+1,index+2,index,index+2,index+3);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(faces);
  const material = new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    blending: AdditiveBlending, toneMapped: false,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 beam;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', 'beam = uv;');
    shader.fragmentShader = 'varying vec2 beam;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float col = abs(beam.x-.5);
        float shaft = (1.-smoothstep(.04,.5,col))*(.057+.17*beam.y*beam.y);
        float optics = 1.-smoothstep(.0,.17,abs(col-.124));
        diffuseColor.a *= smoothstep(.01,.4,beam.y)*shaft*(.72+.28*optics);
        #include <opaque_fragment>
      `);
  };
  const lights = new Mesh(geo,material);
  lights.name = 'Bowl lights';
  group.add(lights);
}

// Preserve the glTF instance transforms (including the mirrored end layouts)
// when placing additions in the stands and their broadcast cutaway twin.
function eachModule(stands: Object3D, name: string, visit: (m: Matrix4) => void) {
  const mesh = stands.getObjectByName(name);
  if (!(mesh instanceof InstancedMesh)) return;
  const matrix = new Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    visit(matrix);
  }
}

class Batch {
  private matrices: Matrix4[] = [];
  private colors: Color[] = [];
  constructor(private geometry: BufferGeometry, private material: MeshBasicMaterial) {}

  place(base: Matrix4, x: number, y: number, z: number, width: number, height: number,
        depth: number, yaw = 0, tint?: Color, roll = 0) {
    const m = new Matrix4().makeRotationY(yaw);
    if (roll) m.multiply(new Matrix4().makeRotationZ(roll));
    m.scale(new Vector3(width, height, depth)).setPosition(x, y, z).premultiply(base);
    this.matrices.push(m);
    if (tint) this.colors.push(tint);
  }

  addTo(group: Group) {
    if (!this.matrices.length) return;
    const mesh = new InstancedMesh(this.geometry, this.material, this.matrices.length);
    this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    this.colors.forEach((color, i) => mesh.setColorAt(i, color));
    group.add(mesh);
  }
}

function solsticeFinish(node: Mesh, material: MeshStandardMaterial, accent?: Color) {
  if (material.name === 'SA_Maple') {
    // The ORM texture has very glossy patches. Keep the wood colour and
    // softened grain, with a uniform satin finish under the overhead lights.
    material.roughnessMap = null;
    material.roughness = .74;
    material.metalness = 0;
    material.normalScale.set(.45, -.45);
  } else if (node.name.startsWith('CourtGraphics') || node.name.startsWith('Apron')) {
    // Coral, ivory and ink are shared with the goal, net and screens.
    const floor = material.clone();
    if (accent && material.name === 'SA_Coral') floor.color.setHex(0x091322).lerp(accent,.21);
    floor.roughness = material.name === 'SA_Ink' ? .88 : .76;
    node.material = floor;
  } else if (node.name.startsWith('Scorers') && material.name === 'SA_Steel') {
    const desk = material.clone();
    desk.roughnessMap = null;
    desk.roughness = .78;
    desk.metalness = .18;
    node.material = desk;
  } else if (material.name === 'RimOrange') {
    material.emissive.setRGB(.86,.087,.006);
  }
}

// Bleed the light from each portal frame into the floor and deepen the
// passage behind it. The local axis points back through both mirrored doors.
function tunnelLight(node: Mesh, id: BowlId, led: Color) {
  if (!(node.material instanceof MeshStandardMaterial)) return;
  const material = node.material.clone();
  node.material = material;
  material.toneMapped = false;
  material.customProgramCacheKey = () => id + ':entry';
  material.onBeforeCompile = shader => {
    shader.uniforms.jamb = {value:led};
    shader.uniforms.backlight = {value: new Color(id==='solstice' ? 0x9e4bf7 : id==='gametime' ? 0x54b8ff : 0x648dff)};
    const varying = 'varying vec3 door;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndoor = position;');
    shader.fragmentShader = varying + 'uniform vec3 jamb, backlight;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        float depth = -door.z;
        float edge = abs(door.x);
        float arch = abs(mod(depth+.898,1.53)-.765);
        float band = 1. - smoothstep(.03,.53,arch);
        float wall = exp(-1.4*abs(edge-1.61));
        vec3 runway = (jamb*.081 + backlight*.025)*(1.-smoothstep(0.,1.,depth/6.));
        vec3 overhead = backlight*(.012+.083*band);
        vec3 portal = runway*(wall+.22) + overhead*(.55+.32*wall) + vec3(.006,.011,.026);
        if(door.y>.02) {
          portal *= .49;
          portal += jamb*.073*band*wall;
        }
        float pool = (1.-smoothstep(.1,2.1,depth))*(1.-smoothstep(.0,1.74,edge));
        portal += (backlight*.152 + jamb*.053)*pool;
        outgoingLight = portal;
        #include <opaque_fragment>
      `);
  };
}

// The imported decoration includes a suspended three-line light strip across
// each end. Those strips cross the new spectators. Keep the low trim and
// confetti, and turn the trophy steps into blue enamel with brass edges.
function finalsTrim(node: Mesh, led: Color) {
  if (!(node.material instanceof MeshStandardMaterial)) return;
  const m = node.material;
  const geo: BufferGeometry = node.geometry;
  const pos = geo.getAttribute('position');
  const index = geo.index;
  if (index) {
    const keep=[];
    for (let i=0; i<index.count; i+=3) {
      const a=index.getX(i);
      if (Math.abs(pos.getX(a))>15 && pos.getY(a)>5.4) continue;
      keep.push(a,index.getX(i+1),index.getX(i+2));
    }
    geo.setIndex(keep);
  }
  m.customProgramCacheKey = () => 'bowl-platform';
  m.onBeforeCompile = shader => {
    const varying = 'varying vec3 plinth;\n';
    shader.uniforms.lip = {value:led};
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplinth = position;');
    shader.fragmentShader = varying + 'uniform vec3 lip;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        if(abs(plinth.x)<1.32 && plinth.z<-8.88 && plinth.y>.13 && plinth.y<.51) {
          float level = floor(plinth.y*6.2+.5);
          vec2 margin = abs(plinth.xz + vec2(0.,9.9))-vec2(1.56-.25*level,1.19-.19*level);
          float trim = smoothstep(-.083,-.019,max(margin.x,margin.y));
          outgoingLight = mix(vec3(.034,.058,.115),lip*.49,trim);
        }
        #include <opaque_fragment>
      `);
  };
}

export function detailBowl(root: Object3D, id: string, accent?: Color): void {
  if (id !== 'finals' && id !== 'gametime' && id !== 'solstice') return;
  const finals = id !== 'solstice';
  const game = id === 'gametime';
  const clock = { value: 0 };
  clocks.set(root, clock);
  let state = game ? 510 : finals ? 923 : 383;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const warm = accent ?? new Color(game ? 0x3fbcff : finals ? 0xfdd102 : 0xff6249);
  const cool = new Color(game ? 0xd6f1ff : finals ? 0xaacafa : 0x54e9f5);
  const steel = new Color(game ? 0x456888 : finals ? 0x374a64 : 0x474571);
  const pad = new Color(finals ? 0x16233b : 0x211c42);
  const upholstery = new Color(game ? 0x25507e : finals ? 0x334c74 : 0x493568);
  const trim = game ? warm.clone().lerp(steel,.49)
    : finals ? warm.clone().lerp(steel,.67) : new Color(0x489cac);
  const recess = new Color(finals ? 0x0d172b : 0x15132c);
  const identity = new Matrix4();
  const plane = new PlaneGeometry(), box = new BoxGeometry();
  const footprint = new PlaneGeometry().rotateX(-Math.PI/2);
  const contact = contactMaterial();
  const houseLed = finals || accent ? warm : cool;
  const led = ribbonMaterial(clock,id,houseLed), solid = new MeshBasicMaterial({ vertexColors: true });
  // Bake face contrast into the single shared fitting, including the top
  // edges seen from the high angle. No lights or additional shadow passes.
  const shades: number[] = [];
  const normal = box.getAttribute('normal');
  for (let i = 0; i < normal.count; i++) {
    const light = .56 + .37*normal.getY(i) + .22*normal.getZ(i);
    shades.push(light, light, light);
  }
  box.setAttribute('color', new Float32BufferAttribute(shades, 3));
  // Use the original fixtures, rails and shell as the dark frame around the LEDs.
  // The court key represents the banks below the jumbotron. Keep their
  // housings, suspension and screens out of the cached court shadow map.
  root.getObjectByName('BroadcastCutawayRoof')?.traverse(node => { node.castShadow = false; });
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const mat = node.material;
    if (node.name.startsWith('Crowd')) node.visible = false;
    if (mat.name === 'SA_Cast') mat.color.setHex(finals ? 0x8d99b1 : 0x9084ab);
    if (mat.name === 'SA_Seat') mat.color.setHex(finals ? 0x202c48 : 0x302455);
    if (mat.name === 'SA_Ceiling') mat.emissive.setHex(finals ? 0x090f21 : 0x130f27);
    if (mat.name === 'SA_Amber') mat.emissive.copy(finals ? warm : cool);
    if (node.name.startsWith('Goal') && mat.name === 'SA_Coral') {
      const sleeve = mat.clone();
      sleeve.color.copy(pad).lerp(houseLed,.23);
      sleeve.emissive.copy(houseLed).multiplyScalar(.048);
      sleeve.roughness = .66;
      node.material = sleeve;
    }
    if (mat.name === 'SA_Ice') mat.emissive.copy(finals ? cool : warm);
    if (mat.name === 'Phone') mat.emissiveIntensity = .7;
    if (mat.name === 'Flag' || mat.name === 'Glow' || mat.name === 'Gold') {
      mat.color.copy(warm);
      mat.emissive.copy(warm).multiplyScalar(mat.name === 'Gold' ? .33 : mat.name === 'Flag' ? .078 : .61);
      if (mat.name === 'Flag') mat.color.lerp(steel,.41);
    }
    if (mat.name === 'Glow') finalsTrim(node,warm);
    if (node.name.startsWith('Tunnel') && (mat.name === 'SA_Ink' || mat.name === 'SA_Cast')) {
      tunnelLight(node,id,houseLed);
    }
    if (node.name==='Finals_1' && mat.name==='SA_Ink') {
      const plinth = mat.clone();
      plinth.emissive.setHex(0x152038);
      node.material = plinth;
    }
    if (!finals && mat instanceof MeshStandardMaterial) solsticeFinish(node, mat, accent);
    dressBowlFloor(node,id,houseLed);
  });

  undercroft(root,id);
  for (const near of [false, true]) {
    const stands = root.getObjectByName(near ? 'BroadcastCutawayStands' : 'Stands');
    if (!stands) continue;
    const group = new Group();
    group.name = 'BowlDetail';
    stands.add(group);
    houseLights(group,near,id);
    const panels = new Batch(plane, led), fittings = new Batch(box, solid);
    const gallery = new Gallery(group,id,houseLed,(m,x,y,z,w,h) => panels.place(m,x,y,z,w,h,1));
    const shadows = new Batch(footprint, contact);
    const person = new Vector3();
    // The GLB local zero is at the back of a seat. Paint shoes just in
    // front of the cushion and let the riser hide the feet in deeper rows.
    function paintFan(m: Matrix4, x: number, y: number, z: number, yaw: number, sheet: FanSheet,
                      index: number, height: number, shade: number, tint = 0xffffff, flip = random()>.5) {
      person.set(x,y,z).applyMatrix4(m);
      const turn = Math.atan2(m.elements[8],m.elements[10]) + yaw;
      addFan(group,sheet,index,person.x,person.y,person.z,turn,height,shade,flip,tint);
    }
    const recent = new Map<FanSheet, number[]>();
    function pick(sheet: FanSheet) {
      let choices = recent.get(sheet);
      if (!choices) recent.set(sheet,choices=[]);
      let i = Math.floor(random()*10);
      while (choices.includes(i)) i = Math.floor(random()*10);
      choices.push(i);
      if (choices.length > 6) choices.shift();
      return i;
    }
    const house = new Color(0xffffff).lerp(houseLed,.28).getHex();
    const other = finals ? 0xc4d1f9 : 0xffc0c6;
    const tintColor = new Color();
    const upper = new Color(game ? 0x659eda : finals ? 0x5879c8 : 0x8462df);
    function seat(m: Matrix4, x: number, y: number, z: number, yaw = 0) {
      if (random() < (game ? .121 : finals ? .045 : .088)) return;
      const elevation = m.elements[13] + y;
      const light = .5+.5*Math.cos((x+m.elements[12]+m.elements[14])*.81+elevation*.49);
      // The raking floodlights reach the front row. Deeper rows pick
      // up the blue/violet spill from the ceiling and lose contrast.
      const depth = Math.min(1,Math.max(0,(elevation-.58)/2.32));
      const shade = (.51+.32*light) * (.98-.22*depth-.48*Math.min(1,elevation/7.6))
        * (.77+.22*random());
      const tint = tintColor.setHex(random()<.63 ? house : other)
        .lerp(upper,depth*(2.-depth)).getHex();
      const up = elevation > 1 && random() < (game ? .19 : finals ? .29 : .22);
      const sheet = up ? (random()<.73 ? 'rally' : 'block-crowd')
        : (random()<.66 ? 'bleachers' : 'curbside');
      const index = pick(sheet);
      const raised = sheet === 'rally' ? index === 0 || index === 1 :
        sheet === 'block-crowd' && [0,4,6,8].includes(index);
      const height = (up ? raised ? 1.93 : 1.68 : 1.152) + random()*.187;
      const advance = .298+(random()-.5)*.112;
      paintFan(m,x+advance*Math.sin(yaw),y+.019,z+advance*Math.cos(yaw),
        yaw+(random()-.5)*.32,sheet,index,height,shade,tint);
    }
    eachModule(stands, 'Seats', m => {
      for (let i = 0; i < 10; i++) seat(m, (i-4.5)*.54, 0, -.398);
    });
    eachModule(stands, 'Aisle', m => {
      // The exported steps span the full bay. Keep the two handrails and
      // their central path clear, with short rows on either side.
      for (let row = 0; row < 8; row++) {
        for (const s of [-1,1]) {
          for (let i = 0; i < 3; i++) seat(m, s*(1.32+i*.55), row*.38+.08, -row*.8-.43);
          fittings.place(m, s*.76, row*.38+.115, -row*.8-.387, .195,.052,.033, 0, finals ? warm : cool);
          if (m.elements[13] < 1) {
            fittings.place(m, s*.83, row*.38+.085, -row*.8-.395, .075,.17,.079,0,trim);
          }
        }
      }
    });
    const diagonalEntries = !near && id === 'solstice';
    if (diagonalEntries) dressSolsticeCorners(fittings,seat,steel,pad,upholstery,warm,cool,trim);
    eachModule(stands, 'Corner', m => {
      for (let row = diagonalEntries ? 8 : 1; row < 16; row++) {
        const r = row*.8+.425;
        const count = Math.floor(Math.PI*.5*r/.585);
        const y = .55 + row*.38 + (row >= 8 ? .8 : 0);
        for (let i = 0; i < count; i++) {
          const a = (i+.5)*Math.PI*.5/count;
          seat(m, r*Math.sin(a), y, -r*Math.cos(a), -a);
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = (i+.5)*Math.PI/20;
        panels.place(m, 6.31*Math.sin(a), 3.847, -6.31*Math.cos(a), .994,.637,1,-a);
      }
    });
    eachModule(stands, 'Ribbon', m => panels.place(m, 0,0,.152, 5.396,.73,1));
    eachModule(stands, 'Rail', m => {
      if (m.elements[13] > 1) return;
      fittings.place(m, 0,-.124,.041, 5.396,.038,.037,0,trim);
      for (let j = 0; j < 6; j++) {
        const x = (j-2.5)*.9;
        fittings.place(m, x,-.335,.048, .887,.364,.087,0,pad);
        if (game) {
          fittings.place(m,x,-.312,.104,.482,.059,.038,0,j%3 ? warm : cool,.32);
        } else if (finals) {
          fittings.place(m, x,-.28,.103, .075,.316,.038,0,trim,-.46);
        } else if (!near) {
          // The reverse bank carries the continuous light from lowerWaves.
          // A second row of short lamps peeks out above its low points.
          const lift = .07*Math.cos((j+.5)*Math.PI/3);
          fittings.place(m, x,-.32+lift,.103, .83,.048,.032,0,j < 3 ? warm : cool,
            -.08*Math.sin((j+.5)*Math.PI/3));
        }
      }
    });
    eachModule(stands, 'Tunnel', m => {
      // The media level above the entrance is also visible side-on in
      // a Broadcast corner pan. Give the full passage a ceiling, both
      // return walls, a raised floor and risers for the crew beyond.
      fittings.place(m,0,3.287,-3.04,5.382,.564,6.202,0,pad);
      fittings.place(m,0,3.581,-3.02,5.387,.043,6.08,0,steel);
      for(const s of [-1,1]) {
        fittings.place(m,s*2.156,1.491,-3.034,.925,2.982,6.035,0,pad);
        fittings.place(m,s*2.637,3.219,-3.034,.053,.167,6.07,0,trim);
        fittings.place(m,s*2.66,3.818,-3.145,.033,.05,5.926,0,steel);
        for(let j=0;j<6;j++)fittings.place(m,s*2.66,3.68,-.31-j*1.12,.053,.457,.053,0,steel);
      }
      for (let j=0;j<3;j++) {
        fittings.place(m,0,3.671+.193*j,-2.52-.991*j,5.357,.151+.081*j,.991,0,upholstery);
        fittings.place(m,0,3.771+.232*j,-2.464-.991*j,5.23,.041,.892,0,pad);
      }
      if (id==='solstice') {
        gallery.portal(m);
        sunPortico(gallery);
      }
      fittings.place(m, 0,3.348,.048, 5.392,.603,.169,0,pad);
      panels.place(m, 0,3.348,.14, 5.29,.543,1);
      fittings.place(m, 0,3.98,-.08, 5.39,.043,.043,0,steel);
      for (let i = 0; i < 5; i++) fittings.place(m, (i-2)*1.32,3.79,-.08,.04,.44,.04,0,steel);
      for (let i = 0; i < 9; i++) {
        const x=(i-4)*.58;
        fittings.place(m,x,3.825,-1.243,.51,.442,.442,0,upholstery);
        fittings.place(m,x,4.123,-1.472,.437,.439,.068,0,pad);
        seat(m,x,3.606,-1.05);
      }
      // Bring the lintel forward of the concrete, with nested frames
      // stepping back into the passage and a pair of recessed service doors.
      fittings.place(m, 0,2.961,.065, 5.36,.19,.51,0,steel);
      fittings.place(m, 0,2.861,.078, 3.5,.053,.42,0,finals ? warm : cool);
      for (const side of [-1,1]) {
        fittings.place(m, side*2.219,1.46,.072, .94,2.92,.27,0,pad);
        fittings.place(m, side*2.219,.216,.148, .96,.432,.4,0,steel);
        if (game) {
          // Blue glass fins over a satin-black surround.
          for (let j = 0; j < 4; j++) {
            const y = .745+j*.527;
            fittings.place(m,side*2.208,y,.207,.878,.423,.12,0,upholstery,-side*.28);
            fittings.place(m,side*2.204,y+.103,.292,.846,.113,.05,0,j===1 ? cool : warm,-side*.28);
          }
        } else if (finals) {
          // Fluted brass jambs with a stepped crown.
          for (let j = 0; j < 3; j++) {
            const h = 2.42-j*.28;
            fittings.place(m, side*(1.874+j*.238),.43+h*.5,.22-j*.038,
              .148,h,.27,0,j === 0 ? trim : upholstery);
            fittings.place(m, side*(1.874+j*.238),.37+h,.365-j*.038,.148,.1,.04,0,warm);
          }
        } else {
          // Sunset-coloured fins project further at the top of the opening.
          for (let j = 0; j < 6; j++) {
            fittings.place(m, side*2.206,.712+j*.349,.212+j*.016,.78,.155,.156+j*.032,
              0,j < 2 ? trim : j < 4 ? upholstery : warm,side*.19);
          }
        }
        for (let j = 0; j < 4; j++) {
          const z = .133-j*1.53;
          const edge = j === 0 ? houseLed : finals ? trim : cool;
          fittings.place(m, side*1.664,1.433,z, .152,2.866,.26,0,steel);
          fittings.place(m, side*1.57,1.203,z, .044,2.36,.139,0,edge);
          fittings.place(m, side*1.34,2.61,z, .817,.159,.267,0,steel,-side*Math.PI/4);
          fittings.place(m, side*1.292,2.55,z, .71,.055,.146,0,edge,-side*Math.PI/4);
          fittings.place(m, side*1.605,.213,z-.75, .082,.071,1.42,0,finals ? trim : warm);
        }
        fittings.place(m, side*.536,1.19,-5.86, 1.032,2.38,.096,0,steel);
        fittings.place(m, side*.536,1.151,-5.793, .935,2.302,.05,0,recess);
        fittings.place(m, side*.536,1.73,-5.753, .56,.4,.042,0,upholstery);
        fittings.place(m,side*.033,1.178,-5.721,.047,2.36,.05,0,cool);
        fittings.place(m,side*.536,.079,-5.716,1.01,.049,.072,0,houseLed);
        fittings.place(m,side*1.31,1.25,-5.72,.069,2.48,.127,0,houseLed);
      }
      for (let j = 1; j < 4; j++) {
        fittings.place(m, 0,2.919,.133-j*1.53, 3.36,.167,.26,0,steel);
        fittings.place(m, 0,2.811,.133-j*1.53, 1.85,.057,.24,0,trim);
      }
    });

    upperLevel(gallery,near);
    if (id==='solstice') {
      lowerWaves(gallery,near);
      if (!near) sunLounge(gallery);
    }
    if (near && game) reverseStudio(gallery);
    if (id==='finals') finalsHall(gallery,near);
    if (near && finals) {
      // Low club chairs opposite the trophy. Keep them with the cutaway
      // stands so the entire row leaves the sideline view together.
      const m = new Matrix4().makeRotationY(Math.PI).setPosition(0,0,9.97);
      for (const side of [-1,1]) {
        for (let j = 0; j < 8; j++) {
          const x = side*(4.58+j*.729);
          fittings.place(m, x,.215,0, .529,.43,.439,0,pad);
          fittings.place(m, x,.46,.026, .612,.118,.562,0,upholstery);
          fittings.place(m, x,.788,-.232, .612,.663,.137,0,upholstery);
          fittings.place(m, x,1.078,-.233, .545,.055,.15,0,trim);
          fittings.place(m, x+side*.344,.539,.018, .075,.287,.469,0,steel);
          shadows.place(m,x,.014,.28,.96,1,1.07);
          if (j !== 3) paintFan(m,x,.018,.32,-side*.19,'bleachers',pick('bleachers'),
            1.32+.125*random(),.85,house);
        }
      }
    }
    if (!near) {
      // The photographers are seated or kneeling on the apron. Turn their
      // lenses inwards on each wing, including during a possession change.
      for (const end of [-1,1]) {
        const m = new Matrix4().makeRotationY(-end*Math.PI*.5).setPosition(end*15.11,0,0);
        for (const wing of [-1,1]) {
          // Leave a direct path from the angled portal to the apron.
          const shift = diagonalEntries && wing*end < 0 ? 2.8 : 0;
          for (let i = 0; i < 4; i++) {
            const x = wing*(5.52-shift+.93*i);
            const photo = pick('press');
            const turn = -wing*(.39+random()*.38);
            const h = [1,5,7,9].includes(photo) ? 1.11 : .975;
            shadows.place(m,x,.009,.275,1.36,1,1.19);
            paintFan(m,x,.012,.28,turn,'press',photo,h+.1*random(),.88,0xffffff,
              (wing > 0) !== (photo === 5));
          }
          // At a diagonal entrance the whole lid must stay on the press
          // side of the 6.82 m cutaway. Leave room for the last camera.
          const cabinet = wing*(shift ? 6.4 : 9.53);
          fittings.place(m, cabinet,.342,-.02, shift ? .75 : .798,.684,.542,0,pad);
          fittings.place(m, cabinet,.697,-.02, shift ? .78 : .825,.084,.577,0,steel);
          fittings.place(m, cabinet,.523,.262, .707,.038,.018,0,warm);
        }
      }
      if (finals) {
        // Suspend the exposed lamp banks in cases under a cross-truss.
        for (const y of [7.87,8.22]) {
          fittings.place(identity,.23,y,-10.64,29.72,.072,.2,0,steel);
        }
        for (let i=-7; i<=7; ++i) {
          const x=i*2+.23;
          fittings.place(identity,x,7.64,-10.73,.836,.322,.328,0,recess);
          fittings.place(identity,x,7.813,-10.64,.49,.051,.22,0,steel);
          for (const side of [-1,1]) {
            fittings.place(identity,x+side*.457,8.04,-10.64,.951,.049,.125,0,steel,side*.38);
          }
        }
        if (!game) shadows.place(identity,0,.011,-9.75,4.63,1,2.76);
        if (game) gameStudio(gallery,!!accent);
      } else {
        if (!accent) panels.place(identity, 0,.55,-9.235,5.947,.82,1);
        // Scoring desk staff sit behind the monitors, clear of the home name.
        for (const x of [-2.4,-.71,.71,2.4]) {
          paintFan(identity,x,.292,-10.23,0,'bleachers',pick('bleachers'),1.35,.75);
        }
        for (const x of [-2,0,2]) {
          fittings.place(identity, x,1.13,-9.7,.078,.14,.069,0,steel);
          fittings.place(identity, x,1.313,-9.648,.412,.27,.019,0,upholstery);
          fittings.place(identity, x+.155,1.217,-9.636,.05,.024,.016,0,cool);
        }
        for (const side of [-1,1]) {
          const piping = side < 0 ? warm : cool;
          for (let j = 0; j < 6; j++) {
            const x = side*7+(j-2.5)*.64;
            fittings.place(identity, x,.976,-9.824,.514,.086,.105,0,upholstery);
            fittings.place(identity, x,1.024,-9.824,.456,.028,.109,0,piping);
            fittings.place(identity, x,.445,-9.37,.493,.068,.044,0,trim);
            shadows.place(identity,x,.015,-9.38,.9,1,1.08);
            paintFan(identity,x,.022,-9.336,-side*.208,'bleachers',
              pick('bleachers'),1.385+.133*random(),.76,side<0 ? other : house);
          }
          // Low drinks cooler and a bottle rack inside each bench.
          fittings.place(identity, side*4.496,.277,-9.745,.722,.554,.541,0,upholstery);
          fittings.place(identity, side*4.496,.57,-9.745,.763,.084,.565,0,trim);
          fittings.place(identity, side*4.496,.373,-9.468,.515,.057,.025,0,piping);
          for (const offset of [-.155,0,.155]) {
            fittings.place(identity, side*4.496+offset,.734,-9.756,.107,.246,.107,0,steel);
            fittings.place(identity, side*4.496+offset,.884,-9.756,.061,.055,.061,0,piping);
          }
          fittings.place(identity, side*11.075,.446,-9.853, 3.10,.892,.443,0,pad);
          panels.place(identity, side*11.075,.462,-9.619,3.046,.783,1);
        }
      }
    }
    gallery.finish();
    for (const batch of [panels,fittings,shadows]) batch.addTo(group);
  }
}
