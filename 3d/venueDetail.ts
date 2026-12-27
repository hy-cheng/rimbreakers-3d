import {
  BackSide, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Mesh,
  MeshLambertMaterial, MeshStandardMaterial, Object3D, ShaderMaterial, type Texture,
} from 'three';
import type { HomeClub } from './homeCourt';
import { addFan, fanBank } from './arenaFans';
import { dressPlayingSurface, forestPanorama } from './hallArt';
import { snowFirs } from './hallArtFirs';
import { Stage, type Clock, pi, sides, iron, amber } from './venueStage';
import { retroGym } from './retroGym';
import { underground } from './underground';

const clocks = new WeakMap<Object3D, Clock>();

export function animateVenue(root: Object3D, timeS: number): void {
  const clock = clocks.get(root);
  if (clock) clock.value = timeS;
}

function winterSky() {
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
        vec3 d = normalize(direction);
        float h = d.y;
        float az = dot(d.xz, vec2(.72, .67));
        // The low trailing lens sees the horizon between -6 and -1 degrees.
        float peak = -.05 + .019*sin(az*16.) + .014*cos(d.x*39.) + .006*sin(d.z*123.);
        vec3 clouds = mix(vec3(.89,.75,.65), vec3(.45,.55,.69), smoothstep(-.06, .055, h));
        vec3 ridge = mix(vec3(.45,.53,.63), vec3(.73,.77,.81), smoothstep(peak-.03,peak,h));
        vec3 sky = mix(ridge, clouds, smoothstep(peak-.003, peak, h));
        float forest = -.104 + .012*sin(az*28.) + .009*cos(d.z*83.) + .006*cos(d.x*375.);
        gl_FragColor = vec4(mix(vec3(.31,.39,.49), sky, smoothstep(forest-.005, forest, h)), 1.);
      }`,
  }));
  sky.name = 'CityWinterSky';
  sky.frustumCulled = false;
  sky.renderOrder = 5;
  return sky;
}

function snowbank(s: Stage) {
  const { add, random } = s;
  s.wall(0, 0);
  // Bridge the two end ridges. Leave a level, trodden shelf behind the sacks.
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const shade = new Color();
  const stride = 49, shelf = [12.43, 12.82, 13.12, 14.48];
  for (let j = 0; j <= 26; j++) {
    for (let i = 0; i < stride; i++) {
      const x = (i - 24) * .85;
      const z = shelf[j] ?? 14.48 + (j - 3) * .89 + random() * .31;
      const roll = .5 + .5 * Math.sin(z * .86 + .68 * Math.sin(x * .63) + .23 * Math.cos(x * 1.7));
      let y = .24 + roll * (.57 + j * .029 + .21 * Math.cos(x * .73)) + random() * .23;
      if (j === 0 || j === 26 || i === 0 || i === stride - 1) y = -.16;
      else if (j === 1) y = .12 + random() * .24;
      else if (j < shelf.length) y = .09;
      positions.push(x, y, z);
      shade.setHex(j <= 1 ? 0x8998af : j < shelf.length ? 0xb3c4d6 : 0xcedeea)
        .multiplyScalar(j < shelf.length ? .94 + random() * .09 : .68 + roll * .23 + random() * .11)
        .toArray(colors, colors.length);
      const k = positions.length / 3 - 1;
      if (i && j) indices.push(k - stride - 1, k - 1, k, k - stride - 1, k, k - stride);
    }
  }
  const bank = new BufferGeometry();
  bank.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bank.setAttribute('color', new Float32BufferAttribute(colors, 3));
  bank.setIndex(indices);
  bank.computeVertexNormals();
  const mesh = new Mesh(bank, new MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x374253 }));
  mesh.name = 'Snowbank';
  s.group.add(mesh);

  for (let i = 0; i < 44; i++) {
    const x = -13.2 + i * .61;
    const z = 13.75 + .23 * Math.sin(x * .72) + (i % 2 ? .13 : -.13);
    add(x, .092, z, .38, .048, .2, 0x8295ad, 0, 0, 'round');
  }
  // Windblown snow collects at the foot of the revetment, off the duckboards' centre.
  for (let i = 0; i < 47; i++) {
    const x = random() * 30 - 15;
    add(x, -1.1, 12.14, .58 + random() * 1.7, .23 + random() * .37, .46 + random(), 0xa5b8cc, .14, 0, 'round');
  }
}

// A pair of warming huts shelters the stands on the open trench side.
// The overhang stops behind the Broadcast cutaway plane.
function warmingHut(s: Stage, x: number) {
  const { add, glow, line } = s;
  const frost = 0xe2efff, timber = 0x493633, slate = 0x334359;
  s.wall(x,13.45,pi);
  add(0,1.42,0,6.05,2.66,1.31,timber);
  for (let j=0;j<12;++j) {
    add(0,.3 + j*.175,.657,6.26,.165,.155,j%2 ? 0x915946 : 0x885141);
  }
  for (const side of sides) {
    const u = side*1.59;
    add(u,1.64,.764,2.49,1.42,.12,timber);
    for (let j=-1;j<=1;++j) {
      for (const b of sides) {
        add(u+.735*j,1.63+b*.292,.832,.694,.53,.028,b<0?0xffba66:0xffe1ac,.77+s.random()*.42);
      }
    }
    add(u,.976,.946,2.56,.089,.452,frost);
    add(side*2.96,1.43,1.24,.2,2.76,.19,timber);
    line(2.09*side,2.69,2.96*side,2,1.24,.15,timber);
    glow(u,1.38,1.03,3.13,amber,.35);
    add(0,3,.73*side,6.84,.21,1.94,slate,0,0,'box',side*.3);
    add(0,3.16,.73*side,6.97,.19,1.97,frost,0,0,'box',side*.3);
  }
  add(0,2.698,1.65,6.93,.16,.13,timber);
  for (let j=0;j<38;++j) {
    const h = .054+s.random()**2*.267;
    add(-3.26 + j*.174,2.698-h/2,1.74,.037+s.random()*.042,h,.057,0xc6dfea,.11,0,'round');
  }
  add(-2.3,3.61,-.21,.32,1.41,.32,slate);
  add(-2.3,4.35,-.21,.47,.09,.47,timber);
  add(-2.3,4.41,-.21,.48,.075,.48,frost);
}

function winterRail(s: Stage, side: number) {
  const { random } = s;
  const near = side>0, yaw = near ? pi : 0;
  // Set the near rail back from the sideline. From the high Broadcast
  // lens its lamp caps project over the apron, clear of live play.
  const z = near ? 10.81 : -9.02;
  const pine = 0x725349, boot = 0x303447, powder = 0xd4e4eb;
  s.wall(0,z,yaw);
  const bank = fanBank(s.group,'z',z);
  const width = near ? 3.42 : 1.03;
  const base = near ? .443 : -.07;
  const depth = near ? 1.31 : .09;
  s.add(0,-depth*.5,base,25.15,depth,width,pine);
  for(let j=-45;j<=45;++j) {
    s.add(j*.276,.045,base,.268,.09,width,random()<.5?0x946e56:0x8b6653);
  }
  // Hide the elevated barrier, lamps, shadows and people together.
  // Retain the underlying planks on the court apron in either view.
  const rail = near ? new Stage(s.clock) : s;
  rail.wall(0,z,yaw);
  const { add, glow, shadow } = rail;
  const front = near ? .32 : .29;
  for (let j=-5;j<=5;++j) {
    const x = 2.4*j;
    add(x,.61,front,.126,1.07,.12,pine);
    add(x,.143,front,.235,.15,.201,boot);
    add(x,1.17,front,.155,.085,.147,boot);
    if (!(j % 2)) {
      add(x,1.33,front,.182,.256,.18,0xffc37d,2.26,0,'drum');
      add(x,1.492,front,.256,.067,.25,boot,0,0,'drum');
      add(x,1.542,front,.254,.044,.252,powder,.13,0,'drum');
      glow(x,1.33,front+.13,1.98,amber,.8);
    }
  }
  add(0,1.012,front,24.12,.09,.09,pine);
  add(0,.53,front,24.12,.052,.052,boot);
  // Keep the irregular snow lip on the rail clear of the warm bulbs.
  for (let i=-47;i<=47;++i) {
    const x=i*.251;
    if (random() < .16) continue;
    add(x,1.078,front,.43,.067+.044*random(),.124,powder,.09,0,'round');
  }
  for (let i=0; i<30; i++){
    const x = (i-14.5)*.79 + (random()-.5)*.11;
    if (Math.abs(x)<.56 || (i%7===4 && random()<.79)) continue;
    const v = (random()-.5) * (near ? .22 : .09);
    const p=s.point(x,.092,v);
    addFan(bank,'winter',(i*7+(near?5:0)+Math.floor(i/10))%10,
      p.x,p.y,p.z,yaw,1.64+random()*.26,.74+random()*.23,random()<.5,0xedf6ff);
    shadow(x,.09,v,1,.54);
  }
  if (near) {
    rail.finish(false,false);
    bank.add(rail.group);
  }
}

function trenchLine(s: Stage, panorama?: Texture) {
  const { add, line, glow, random } = s;
  const timber = 0x604e43, roof = 0x485664, frost = 0xcddeec;
  if (panorama) forestPanorama(s.group,panorama);
  else s.group.add(winterSky());
  snowFirs(s.group);
  for (const k of sides) {
    warmingHut(s,k*7.2);
    winterRail(s,k);
  }
  for (let wall = 0; wall < 4; wall++) {
    s.wall(0, 0, wall * pi / 2, -2.15);
    const end = wall % 2 !== 0;
    const x = wall < 2 ? -8.6 : 8.6;
    const z = end ? -25 : -28;
    for (const a of sides) {
      for (const b of sides) {
        add(x + a * 1.48, 2, z + b * 1.48, .28, 7.4, .28, timber);
        add(x + a * 1.6, 6.75, z + b * 1.63, .18, 2.76, .18, timber);
        line(x - 1.48 * a, .6, x + 1.48 * a, 5.38, z + b * 1.48, .18, timber);
      }
      add(x + a * 1.62, 6.85, z, .15, 2.38, 3.26, roof);
      add(x + a * 1.71, 7.2, z, .06, .71, 2.7, amber, .84);
      for (let j = 0; j < 5; j++) add(x + a * 1.75, 7.2, z - 1.35 + j * .675, .08, .79, .074, timber);
    }
    add(x, 5.52, z, 4.58, .36, 4.24, timber);
    for (let i = 0; i < 6; i++) add(x, 5.8 + i * .16, z + 1.59, 3.31, .152, .19, i % 2 ? timber : 0x715e4e);
    add(x, 7.15, z + 1.57, 3.26, .84, .16, amber, .94);
    for (let j = -3; j <= 3; j++) {
      add(x + .534 * j, 7.17, z + 1.68, .072, .95, .09, iron);
      add(x + .685 * j, 6.19, z + 2, .064, 1.03, .07, timber);
    }
    add(x, 6.68, z + 2, 4.35, .094, .094, timber);
    add(x, 7.86, z, 4.47, .44, 4.4, roof);
    add(x, 8.12, z, 4.56, .13, 4.47, frost);
    for (let i=-7;i<=7;++i) {
      const h = .2+random()*.32;
      add(x + i*.277,7.98-h*.5,z + 2.19,.074,h,.065,frost,.18,0,'round');
    }
    add(x + 1.53, 9.45, z, .071, 3.15, .071, iron);
    add(x + 1.53, 11.08, z, .13, .19, .13, 0xff4e30, 3);
    glow(x + 1.53, 11.09, z + .09, 1.9, 0xff5726);
    glow(x, 7.26, z + 1.93, 5, amber, .56);

    s.wall(0, 0, wall * pi / 2);
    const d = end ? -18.32 : -14.06;
    const span = end ? 9.45 : 14.7;
    for (const a of sides) {
      add(a * span, 2.17, d, .235, 7.02, .235, timber);
      add(a * span, 5.21, d, 1.7, .15, .15, timber);
      for (const b of sides) add(a * span + .61 * b, 5.41, d, .125, .32, .125, 0x8d9d9f, .1, 0, 'drum');
      add(a * span, 4.42, d + .24, .75, .58, .48, iron);
      for (let j = -1; j <= 1; j++) add(a * span + .214 * j, 4.42, d + .5, .17, .4, .09, 0xffe1a9, 3);
      glow(a * span, 4.43, d + .68, 5.5, amber, 1.1);
      if (end) {
        // Low timber supply boxes with iron bands and powder on the lids.
        for (let j = 0; j < 5; j++) {
          const u = a * (4.7 + j * .99);
          const h = .58 + random() * .32;
          const p = -16.21 + random() * .48;
          add(u, h * .5 - .32, p, .96, h + .65, .84, j % 2 ? 0x71624f : 0x63614a);
          add(u, h + .03, p, .99, .083, .88, frost);
          for (const y of [.13, h - .09]) add(u, y, p + .43, .94, .09, .048, 0x8d8068);
          add(u, h * .53, p + .43, .23, .096, .03, 0xbab295);
          for (const b of sides) add(u + b * .32, h * .5, p + .427, .058, h, .04, iron);
        }
      }
    }
    if (end) {
      // A sheltered end walkway covers the trench behind the goal.
      add(0,-.271,-15.74,18.61,.5,2.84,0x62514a);
      for (let i=-39;i<=39;++i) {
        add(i*.235,-.014,-15.74,.229,.059,2.84,random()>.47 ? 0x685548 : 0x705d4e);
      }
      for (const a of sides) {
        s.shadow(a*6.65,.016,-15.69,6.67,1.52);
        add(a*3.4,.61,-15.74,.25,1.2,.25,timber);
        add(a*3.4,1.34,-15.74,.22,.31,.228,amber,2.8,0,'drum');
        add(a*3.4,1.536,-15.74,.32,.09,.32,iron);
        add(a*3.4,1.605,-15.74,.312,.052,.312,frost);
        glow(a*3.4,1.34,-15.57,2.24,amber,.89);
      }
    }
    for (const wire of sides) {
      const height = (u: number) => 5.5 - (1 - u * u) * (wire > 0 ? 1.38 : .87);
      for (let j = -12; j < 12; j++) {
        const a = j / 12, b = (j + 1) / 12;
        line(a * span + wire * .61, height(a), b * span + wire * .61, height(b), d, .033, iron);
      }
    }
    for (const u of [-.78, -.43, .43, .78]) {
      const y = 5.5 - (1 - u * u) * 1.38;
      const p = u * span + .61;
      add(p, y - .15, d, .042, .34, .042, iron);
      add(p, y - .41, d, .245, .32, .245, amber, 3.8, 0, 'drum');
      for (const h of [.25, .58]) add(p, y - h, d, .32, .072, .32, iron, 0, 0, 'drum');
      glow(p, y - .41, d + .18, 2.83, amber, .94);
    }
  }

  s.wall(0, -9.5);
  for (const x of [-11.4, -6.72, -2.3, 2, 6.3, 11.9]) {
    add(x, .52, 0, .097, 1.95, .097, timber);
    add(x, 1.57, 0, .176, .28, .176, amber, 3.57, 0, 'drum');
    add(x, 1.73, 0, .28, .08, .28, roof);
    glow(x, 1.58, .16, 2.36, amber, 1.11);
  }
  snowbank(s);
}

// The imported shells and floor are authored directly in stage coordinates.
// Bake the visual spill into their existing passes instead of adding lights.
function spill(material: MeshStandardMaterial, source: string) {
  material.customProgramCacheKey = () => source;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stageP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nstageP = position;');
    shader.fragmentShader = 'varying vec3 stageP;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', source + '\n#include <opaque_fragment>');
  };
}

function finishSurfaces(root: Object3D, id: string) {
  const gym = id === 'retrogym', snow = id === 'trenchline';
  const seen = new Set<MeshStandardMaterial>();
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const m = node.material;
    if (snow && m.name === 'Char') {
      // The inked treeline replaces the exported bare sticks.
      node.visible = false;
      return;
    }
    if (snow && m.name === 'Timber') {
      // The old post tops sit under the new walkways.
      const p = node.geometry.getAttribute('position');
      for (let i=0;i<p.count;++i) {
        const x = Math.abs(p.getX(i)), z = p.getZ(i);
        if ((z>9.1 && z<9.42 && x<12.56) || (x>14.3 && x<17.15 && Math.abs(z)<9.2))
          p.setY(i,Math.min(p.getY(i),.001));
      }
      p.needsUpdate = true;
    }
    if (snow && m.name === 'Mud') {
      // Leave just a snow shelf beyond the revetment. The distant rock
      // faces would otherwise cut into the bottom of the painted pines.
      const p = node.geometry.getAttribute('position');
      for (let i=0;i<p.count;++i) if (p.getY(i)>0) p.setY(i,p.getY(i)*.24);
      p.needsUpdate = true;
      node.geometry.computeVertexNormals();
      node.geometry.computeBoundingBox();
      node.geometry.computeBoundingSphere();
    }
    if (seen.has(m)) return;
    seen.add(m);
    if (m.name === 'SA_Maple' || m.name === 'SA_Cast' || m.name === 'Paint_Coral') {
      dressPlayingSurface(m,id);
    } else if (gym && ['Wine','Cedar','Plaster','Wood'].includes(m.name)) {
      spill(m, `
        vec3 p = abs(stageP);
        float lamp = min(min(abs(p.z-3.35),abs(p.z-7.69)),min(abs(p.z-10.42),abs(p.z-13.7)));
        vec3 delta = vec3(p.x-17.,p.y-3.36,lamp);
        float glow = .37/(1.+2.7*dot(delta,delta));
        outgoingLight += vec3(1.,.52,.19)*glow + diffuseColor.rgb*.16;
        outgoingLight *= .73+.27*smoothstep(0.,.52,p.y);
        if (p.y < .02) {
          float rib = abs(mod(stageP.z+1.51,3.02)-1.51);
          float glowBand = exp(-1.73 * pow(abs(p.x-15.5), 2.));
          outgoingLight += vec3(.127,.057,.025) * (1.-smoothstep(.4,1.54,rib))*glowBand;
        }
        ${m.name === 'Cedar' ? `
          if (stageP.y < 0.) {
            float board = floor(stageP.z*5.);
            vec2 uv = vec2(stageP.x*.42 + board*.39, stageP.z*5.);
            float tone = fract(sin(dot(floor(uv),vec2(8.4,31.7)))*143.6);
            vec2 seam = abs(fract(uv)-.5);
            outgoingLight *= .86 + .19*tone - .09*smoothstep(.445,.5,seam.y);
            outgoingLight *= 1.-.32*smoothstep(15.5,17.2,p.x);
          }
        ` : ''}
      `);
    } else if (!gym && !snow) {
      if (m.name === 'Wall' || m.name === 'Ash' || m.name === 'Slab') {
        m.color.setHex(m.name === 'Ash' ? 0x45455c : 0x383e59);
        m.emissive.setHex(0x111529);
      }
      if (m.name === 'Rubber') m.color.setHex(0x38384a);
      if (['Wall', 'Ash', 'Slab', 'Rubber', 'Wood', 'Shutter'].includes(m.name)) {
        spill(m, `
          vec3 p = abs(stageP);
          float end = smoothstep(10.,18.,p.x);
          float side = smoothstep(6.7,12.,p.z);
          float glow = max(end,side);
          float strip = max(.0,cos((p.z+p.x)*2.094));
          vec3 tint = mix(vec3(.025,.44,.73),vec3(.57,.053,.46),smoothstep(-2.,2.,stageP.z + (p.x-15.)*.45));
          outgoingLight += tint * glow * (.055 + .115*strip*strip) + vec3(.007,.01,.021);
          ${m.name === 'Slab' ? `
            vec2 tile = stageP.xz / vec2(2.1,1.6);
            vec2 edge = abs(fract(tile)-.5);
            float seam = max(edge.x,edge.y);
            float variation = fract(dot(floor(tile),vec2(.57,.31)));
            outgoingLight *= .89 + variation*.14 - .32*smoothstep(.483,.499,seam);
            outgoingLight *= 1.-.35*smoothstep(15.6,17.9,p.x);
          ` : ''}
        `);
      }
    } else if (snow && (['Mud','Frost','Timber','Board','Camo','Olive','Tarp','Sack','Hessian','Zinc'].includes(m.name)
      || (m.name === 'SA_Steel' && !node.geometry.hasAttribute('uv')))) {
      // Only the corrugated shell and loose metal lack UVs. The goals use a
      // separate, UV-mapped steel material that retains the shared textures.
      if (m.name === 'SA_Steel') {
        m.map = m.normalMap = m.roughnessMap = m.metalnessMap = null;
        m.color.setHex(0x68737a);
        m.metalness = .12;
        m.roughness = .85;
      }
      spill(m, `
        vec2 p = abs(stageP.xz);
        float dist = length(max(p - vec2(14.,10.), 0.));
        float mist = smoothstep(1.,25.,dist);
        ${m.name === 'Mud' ? `
          float slope = abs(dot(normal,viewMatrix[1].xyz));
          outgoingLight = mix(vec3(.093,.142,.21),vec3(.389,.478,.684),
            smoothstep(.60,.98,slope)*smoothstep(-.10,.21,stageP.y));
        ` : ''}
        outgoingLight += vec3(.024,.034,.055);
        ${m.name === 'Board' ? `
          float grain = sin(stageP.x*93. + sin(stageP.z*4.));
          float wear = smoothstep(.4, 1.42, abs(p.y-10.76));
          outgoingLight *= .94 + .04*grain - .18*wear;
          outgoingLight += vec3(.036,.055,.082)*wear;
        ` : ''}
        ${['Frost', 'Timber', 'SA_Steel'].includes(m.name) ? `
          // Snow-dusted fragments on the lip should read as one quiet band.
          if (stageP.z > -9.23 && stageP.z < -8.2 && stageP.y < .09)
            outgoingLight = mix(outgoingLight, vec3(.165,.174,.19), .71);
        ` : ''}
        outgoingLight = mix(outgoingLight,vec3(.23,.31,.44),mist*.93);
        float lamp = min(min(abs(p.x-11.6),abs(p.x-6.52)),abs(p.x-2.15));
        vec3 delta = vec3(lamp, stageP.y-1.6, stageP.z+9.5);
        outgoingLight += vec3(.45,.19,.04)/(1.+3.*dot(delta,delta));
      `);
    }
  });
}

export function detailVenue(root: Object3D, id: string, club?: HomeClub, panorama?: Texture): void {
  if (clocks.has(root) || !['retrogym', 'underground', 'trenchline'].includes(id)) return;
  const clock = { value: 0 };
  const stage = new Stage(clock);
  stage.group.name = id + '_details';
  finishSurfaces(root, id);
  if (id === 'retrogym') retroGym(stage, root, club, panorama);
  else if (id === 'underground') underground(stage, root);
  else trenchLine(stage,panorama);
  stage.finish(id === 'trenchline');
  root.add(stage.group);
  clocks.set(root, clock);
}
