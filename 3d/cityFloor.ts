import {
  CanvasTexture, Color, Mesh, MeshStandardMaterial, Object3D,
  PlaneGeometry, SRGBColorSpace,
} from 'three';
import type { CityVenue } from './courtside';

type Brush = CanvasRenderingContext2D;
type Random = () => number;
const span = 29.2, depth = 18.1;

function pool(c: Brush, x: number, z: number, w: number, h: number, color: string) {
  c.save();
  c.translate(x, z);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, .06, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function asphalt(c: Brush, roll: Random, cage: boolean) {
  c.fillStyle = cage ? '#4b6989' : '#626570';
  c.fillRect(-15,-10,30,20);
  for (const side of [-1,1]) {
    c.fillStyle = cage ? '#395344' : '#af5445';
    c.fillRect(7 * side, -1.97, 5 * side, 3.94);
  }
  for (let i = 0; i < 210; ++i) {
    pool(c, roll()*30-15, roll()*20-10, .4 + roll()*2.7, .34 + roll()*1.7,
      roll() < .44 ? '#2c36541a' : '#e3d7bd13');
  }
  // Irregular brush marks and aggregate cluster around a few worn spots.
  // Keep the area between them quiet even at oblique viewing angles.
  for (let i = 0; i < 420; ++i) {
    const x = roll()*28-14, z = roll()*18-9;
    const rough = i % 5 === 0 || (!cage && Math.abs(x) > 7 && Math.abs(z) < 2);
    const radius = rough ? .65 : .36;
    c.fillStyle = rough ? '#efd4b675' : '#dadee533';
    for (let j = 0; j < (rough ? 35 : 11); ++j) {
      const r = roll() ** 2 * radius, a = roll()*Math.PI*2;
      const size = .008 + roll() ** 2 * .07;
      c.fillRect(x + r*Math.cos(a), z + r*Math.sin(a)*.6, size, size * (.3 + roll()*.7));
    }
  }
  c.lineWidth = .018;
  c.strokeStyle = '#23283775';
  for (const [x, z, angle] of [[-11.2,-7.6,1.18], [-1,7.5,-2.09], [5,-7.5,2.4],
    [-4,4.9,-.6], [9.5,7.5,-1.2], [12,-3.6,-2.95]]) {
    let u = x, v = z;
    c.beginPath();
    c.moveTo(u,v);
    for (let i = 0; i < 24; ++i) {
      const a = angle + (roll() - .5)*2.5;
      u += Math.cos(a)*.18;
      v += Math.sin(a)*.18;
      c.lineTo(u,v);
      if (roll() < .13) {
        c.lineTo(u + Math.sin(a)*.19, v - Math.cos(a)*.19);
        c.moveTo(u,v);
      }
    }
    c.stroke();
  }
}

function boards(c: Brush, roll: Random) {
  c.fillStyle = '#302e36';
  c.fillRect(-15, -10, 30, 20);
  for (let j = 0; j < 94; ++j) {
    const z = -9.2 + j*.2;
    for (let x = -18 + roll()*2; x < 15;) {
      const w = 2.35 + roll()*1.8;
      c.fillStyle = ['#46414a','#484249','#4c454c','#403f4c','#51474b'][Math.floor(roll()*5)];
      c.fillRect(x, z, w-.009, .191);
      c.fillStyle = '#f2cb9e28';
      c.fillRect(x, z, w, .009);
      for (let k = 0; k < 5; ++k) {
        c.fillStyle = roll() < .5 ? '#ffc99914' : '#171c311b';
        c.fillRect(x + roll()*.9, z + .17*roll(), (w-.9)*roll(), .009 + .01*roll());
      }
      x += w;
    }
  }
  for (const side of [-1, 1]) {
    c.fillStyle = '#112e52cf';
    c.fillRect(7 * side, -1.97, 5 * side, 3.94);
    pool(c, 0, 7.5*side, 15, 6.9, '#87bbf92f');
  }
}

function paint(id: CityVenue) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1270;
  const c = canvas.getContext('2d')!;
  c.translate(canvas.width/2, canvas.height/2);
  c.scale(canvas.width/span, canvas.height/depth);
  let seed = id === 'projects' ? 32711 : 15937;
  const roll = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  if (id === 'penthouse') boards(c, roll);
  else asphalt(c, roll, id === 'cage');

  for (const s of [-1,1]) {
    pool(c, 13*s, 0,1.14,1.07,'#11203690');
    if (id === 'penthouse') continue;
    if (id === 'projects') for (let j=0; j<24; ++j) {
      pool(c, 23.6*(j/23-.5), 8.8*s, .66,.49,'#131a29ce');
    }
    // Shade beneath the trees, especially at the corners.
    for (const sign of [-1,1]) {
      const x = s*(10.5 + roll()*2), z = sign*(8.3 + roll()*.5);
      pool(c, x,z,5,4, '#17233948');
      for (let i=0; i<52; ++i) {
        const u = x + roll()*6-3, v = z + roll()*5-2.5;
        const size = .12 + roll()*.72;
        pool(c,u,v,size,size*.9, '#14264256');
        c.fillStyle = '#14223d2b';
        for (let j=0; j<10; ++j) {
          const a = roll()*6.28;
          c.beginPath();
          c.ellipse(u + Math.cos(a)*size*.64, v + Math.sin(a)*size*.53, .15, .058, a, 0, 2*Math.PI);
          c.fill();
        }
      }
    }
    pool(c, 0,8.9*s,19,1.43,'#10203b83');
  }
  const map = new CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = SRGBColorSpace;
  return map;
}

// Trace the reflected view to the four window walls. The wide lobe and
// softened mullions suggest a varnished floor without a second scene pass.
const reflection = `
  vec3 ray = vec3(ground.x - cameraPosition.x, cameraPosition.y, ground.y - cameraPosition.z);
  vec2 distanceToGlass = (vec2(15.9,11.35) - sign(ray.xz) * ground) / max(abs(ray.xz),vec2(.001));
  float t = min(distanceToGlass.x, distanceToGlass.y);
  vec3 windowPoint = vec3(ground.x,0.,ground.y) + ray*t;
  bool sideWall = distanceToGlass.y < distanceToGlass.x;
  // Seven long-wall panes and five end bays, centred on the basket.
  float pane = .5 + (sideWall ? windowPoint.x / (27.9/7.) : windowPoint.z / (18.8/5.));
  float sx = smoothstep(.0,.23, abs(fract(pane+.5)-.5));
  float glass = smoothstep(.1, 1., windowPoint.y) * (1.-smoothstep(3.7,8.,windowPoint.y));
  // The five lounge chairs break up the lower part of the reflected
  // windows. Keep this soft so it reads through the wood, away from play.
  if(sideWall && windowPoint.z < 0.) {
    float seat = 1.-smoothstep(.52,1.28,abs(mod(windowPoint.x+2.,4.)-2.));
    float cover = seat*(1.-smoothstep(.9,2.8,windowPoint.y))*(1.-smoothstep(8.8,9.6,abs(windowPoint.x)));
    glass *= 1.-.64*cover;
  }
  float edge = abs(sideWall ? windowPoint.x : windowPoint.z) - (sideWall ? 13.95 : 9.4);
  float sconce = (1.-smoothstep(.0,1.64,abs(edge-.65))) * (1.-smoothstep(.6,4.,abs(windowPoint.y-2.6)));
  glass *= 1.-smoothstep(-.7,.6,edge);
  float polish = mix(.68,1.,smoothstep(.03,.105,diffuseColor.r));
  if(sideWall ? windowPoint.z > 0. : windowPoint.x < 0.) {
    float bronze = sideWall ? 1.-smoothstep(.54,1.72,abs(abs(windowPoint.x)-9.8))
                            : 1.-smoothstep(.15,1.31,abs(abs(windowPoint.z)-7.72));
    sconce += .58*glass*bronze;
    glass = 0.;
  }
  outgoingLight += polish * glass * mix(vec3(.02,.035,.06), vec3(.13,.21,.33), sx);
  outgoingLight += polish * sconce * vec3(.165,.095,.044);
`;

// The in-bounds surface and lane overlay share a world-space map so
// width changes in replays never stretch the grain or wear marks.
export function detailCityFloor(root: Object3D, id: CityVenue) {
  const map = paint(id);
  const apron = new Mesh(new PlaneGeometry(span,depth).rotateX(-Math.PI/2),
    new MeshStandardMaterial({ map, toneMapped: false }));
  apron.name = 'Courtside apron';
  apron.position.y = -.006;
  apron.receiveShadow = true;
  root.add(apron);
  const polished = id === 'penthouse';
  const trim = new Color(id === 'projects' ? '#c9ad92' : id === 'cage' ? '#334d3e' : '#1c293e');
  const border = `
    vec3 apr = vec3(${trim.toArray().map(x=>x.toFixed(5)).join(',')});
    outgoingLight = apr * (.35 + 5. * diffuseColor.r);`;
  const customize = (m: MeshStandardMaterial, edge: string) => {
    m.toneMapped = false;
    m.customProgramCacheKey = () => id + edge;
    m.onBeforeCompile = shader => {
      const v = 'varying vec2 ground;\n';
      shader.vertexShader = v + shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        ground = position.xz;
        vMapUv = vec2(.5+ground.x/29.2,.5-ground.y/18.1);
      `);
      shader.fragmentShader = v + shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
      `).replace('#include <opaque_fragment>', `
        outgoingLight = diffuseColor.rgb;
        ${edge}
        ${polished ? reflection : ''}
        outgoingLight *= mix(vec3(.56,.62,.74),vec3(1.),getShadowMask());
        #include <opaque_fragment>
      `);
    };
  };
  customize(apron.material, border);
  root.traverse(obj => {
    if (!(obj instanceof Mesh) || !(obj.material instanceof MeshStandardMaterial)) return;
    const m = obj.material;
    if (m.name === 'RT_Ivory') {
      m.color.setHex(polished ? 0xfbf7ec : 0xfff9ed);
      m.roughness = .98;
    } else if (m.name === 'RT_Acrylic' || m.name === 'RT_Pool') {
      m.map = map;
      m.color.setHex(0xffffff);
      customize(m, m.name === 'RT_Pool' ? 'if(abs(ground.y)>2. || abs(ground.x)>12.) {' + border + '}' : '');
    }
  });
}
