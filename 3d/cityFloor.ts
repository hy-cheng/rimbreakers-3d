import {
  CanvasTexture, Color, Mesh, MeshStandardMaterial, Object3D,
  PlaneGeometry, SRGBColorSpace,
} from 'three';
import { broadcastColor, teamUniform } from '../2d/teamUniform';
import { teamColor } from '../2d/ink';
import type { CityVenue } from './courtside';
import { tourCourts, type PreviewCourt } from './previewCourts';

type Floor = CityVenue | PreviewCourt;
type PaintedFloor = Exclude<Floor,'cinemasquare'>;
const outdoorPaint = {
  financialdistrict: ['#34303c', '#235543', '#756969'],
  firehouse: ['#687b98', '#c73232', '#594b45'],
  mallatrium: ['#68aaaa', '#17747b', '#c5978c'],
  weightroom: ['#df9e60', '#ae2934', '#bd8051'],
  musclebeach: ['#ed925e', '#23848b', '#c59376'],
  moonveilmanor: ['#292957', '#542b82', '#423b60'],
  highschooltrack: ['#3d7073', '#33533c', '#ba9472'],
  cage: ['#4b6989', '#395344', '#334d3e'],
  projects: ['#626570', '#af5445', '#c9ad92'],
  undertow: ['#343849', '#eaaa34', '#51505a'],
  quartier: ['#537c9c', '#557d9e', '#a38f7f'],
  blocs: ['#bd624b', '#679fa1', '#a57660'],
  palmcove: ['#84bbab', '#b1a0bc', '#c3ac94'],
  platform: ['#486e98', '#426043', '#254e42'],
  dockyard: ['#495f83', '#495c50', '#36413e'],
  waterfront: ['#099dac', '#086374', '#102b49'],
};

type Brush = CanvasRenderingContext2D;
type Random = () => number;
const courtSize = [29.2, 18.1] as const;
const lotSize = [64, 48] as const;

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

function coastalCourt(id: Floor) {
  return id === 'blocs' || id === 'undertow' || id === 'quartier' || id === 'palmcove';
}

function asphalt(c: Brush, roll: Random, id: keyof typeof outdoorPaint) {
  const [surface, key] = outdoorPaint[id];
  c.fillStyle = surface;
  c.fillRect(-15,-10,30,20);
  for (const side of [-1,1]) {
    c.fillStyle = key;
    c.fillRect(7 * side, -1.97, 5 * side, 3.94);
  }
  if (id === 'undertow') {
    c.save();
    c.rotate(.21);
    c.fillStyle = '#10163569';
    c.fillRect(-18,-7,36,9);
    c.fillRect(-18,2.12,36,.13);
    for(let j=-16;j<17;j+=2)c.fillRect(j,2,.08,.46);
    c.restore();
  }
  if (coastalCourt(id) || id === 'dockyard') {
    // Broad sun bleaching leaves the ball and court markings legible.
    pool(c, -5, 2, 12, 8, '#f6dfb938');
    pool(c, 8, -3, 9, 7, '#f4d6b532');
    pool(c, 1, 6, 15, 4, '#392d4214');
  }
  if (Object.hasOwn(tourCourts, id)) {
    tourFinish(c, roll, id);
    return;
  }
  concreteCracks(c, roll);
}

// Paint the light cast by each court's surroundings in court space so
// the long shadows stay attached as the camera switches ends.
function tourFinish(c: Brush, roll: Random, id: Floor) {
  if (id === 'mallatrium' || id === 'weightroom') {
    const gym = id === 'weightroom';
    if (gym) {
      for (let row = -51; row < 51; row++) {
        const z = row * .18;
        for (let x = -18 + 3*roll(); x < 15;) {
          const w = 2.3 + 1.7*roll();
          c.fillStyle = roll() < .48 ? '#5f27171a' : '#ffdf9d26';
          c.fillRect(x,z,w-.012,.174);
          c.fillStyle = '#67322330';
          c.fillRect(x,z,w,.011);
          c.fillRect(x,z,.012,.18);
          for (let i=0;i<6;i++) {
            c.fillStyle = i%2 ? '#72372314' : '#ffefb926';
            c.fillRect(x+roll()*.84,z+roll()*.17,roll()*(w-.85),.012);
          }
          x+=w;
        }
      }
      for (const x of [-9.6,-4.8,0,4.8,9.6]) pool(c,x,-6,.85,7,'#fff2d843');
    }
    c.save();
    c.rotate(gym ? -.33 : .49);
    c.fillStyle=gym ? '#ffdc7e51' : '#fff4c73a';
    for(const x of gym ? [-11,-9.4] : [-8,-6.55,-5.1,3.1,4.55,6]) {
      for(let i=-5;i<6;i++)c.fillRect(x,i*1.81,1.31,1.68);
    }
    c.restore();
    for (let i=0;i<3200;i++) {
      c.fillStyle=i%2?'#ffffdc14':'#3445670b';
      c.fillRect(roll()*30-15,roll()*18-9,roll()*.58,.016);
    }
    return;
  }
  concreteCracks(c,roll);
  if (id === 'financialdistrict') {
    c.save();
    c.rotate(-.42);
    c.fillStyle='#140f2648';
    for(const x of [-13,-11,-6,2,7,12]) c.fillRect(x,roll()*5-6,1.5+roll(),15);
    c.restore();
    pool(c,-7.7,-1,1.81,14,'#ffb45174');
    pool(c,-7.7,-1,.32,12,'#ffff9667');
  } else if (id === 'moonveilmanor') {
    pool(c,4.2,.1,2.25,13,'#79adff68');
    // Broken reflections of lamps, windows and moonlight.
    for(const x of [-13,-8,-4,0,2,4.2,7,12]){
      const tint=x===4.2?'#a5caff':'#ffc675';
      for(let j=0;j<420;j++){
        const a=roll()**2;
        const u=x*(1+a*.067)+(roll()-.5)*(.26+a*1.07);
        c.fillStyle=tint+(a<.25?'29':'11');
        c.fillRect(u,-8+a*9,roll()*.37,.014+roll()*.038);
        c.fillRect(-14+a*7,u*.54,.04,roll()*.22);
        c.fillRect(14-a*7,u*.54,.04,roll()*.22);
      }
    }
    for (const x of [-11,-5,4,10.5]) {
      pool(c,x,-7,1.1,4.5,'#ff91473f');
      pool(c,x,-7,.31,3.9,'#ffcc7759');
    }
    for(let i=0;i<3800;i++){
      c.fillStyle=i%2?'#e8eeff12':'#1a143812';
      c.fillRect(roll()*30-15,roll()*18-9,roll()*.81,.034);
    }
  } else {
    pool(c,2,-3,13,9,'#ffe3a239');
  }
}

function concreteCracks(c: Brush, roll: Random) {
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

// One concrete texture runs through the parking bays, lanes and runoff.
function concrete(c: Brush, roll: Random) {
  c.fillStyle = '#41445a';
  c.fillRect(-32, -24, 64, 48);
  for (const s of [-1, 1]) {
    pool(c, 16*s,0,12,17,'#9392bb64');
    pool(c, 0,s*10,22,7,'#78759252');
  }
  pool(c, 1,-11,10,3,'#ffac6260');
  for (let i = 0; i < 380; i++) {
    let x = roll()*58-29, z = roll()*40-20;
    pool(c,x,z,roll()*3+.2,roll()*1.5+.3,i%2 ? '#e2d2c111' : '#15102d17');
    c.beginPath();
    c.moveTo(x,z);
    for (let j = 0; j < 6; j++) {
      x += roll()*.35;
      z += roll()*.61-.3;
      c.lineTo(x,z);
    }
    c.strokeStyle = '#16102255';
    c.lineWidth = .024;
    c.stroke();
  }
  for (let i = 0; i < 185000; i++) {
    c.fillStyle = i%2 ? '#a5a0c41a' : '#14112332';
    c.fillRect(roll()*64-32,roll()*48-24,.03+roll()*.04,.03);
  }
}

function paint(id: PaintedFloor, span: number, depth: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = id === 'nightstore' ? 1536 : 1270;
  const c = canvas.getContext('2d')!;
  c.translate(canvas.width/2, canvas.height/2);
  c.scale(canvas.width/span, canvas.height/depth);
  let seed = id === 'projects' ? 32711 : 15937;
  const roll = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  if (id === 'nightstore') concrete(c, roll);
  else if (id === 'penthouse') boards(c, roll);
  else asphalt(c, roll, id);

  for (const s of [-1,1]) {
    pool(c, 13*s, 0,1.14,1.07,'#11203690');
    if (id === 'penthouse') continue;
    if (Object.hasOwn(tourCourts, id) && id !== 'moonveilmanor' && id !== 'highschooltrack') {
      pool(c,0,s*9,18,1.9,'#1a132845');
      continue;
    }
    if (id === 'nightstore') {
      // Four banks along the shop side, with warm light from the windows.
      for (const x of [6, 16]) {
        pool(c, x*s,-9.4,5,5,'#ffdfc844');
        pool(c, x*s*.81,-2.6,4.7,9.6,'#d1d7ff50');
        pool(c, x*s*.92,-5.7,2.2,6.1,'#fff4df35');
      }
      pool(c, 1 + 2.6*s,-8.3,4.5,6.3,'#ffb57755');
      pool(c, 1 + 2.6*s,-8.9,2.1,3.2,'#ffdcb279');
      continue;
    }
    if (coastalCourt(id)) {
      pool(c, 0, 9*s, 19, 1.7, '#17233969');
      continue;
    }
    if (id === 'dockyard') {
      pool(c, 0,8.9*s,19,3,'#18173770');
      pool(c, 13*s,-5,6,12,'#ff965421');
      continue;
    }
    if (id === 'projects') for (let j=0; j<24; ++j) {
      pool(c, 23.6*(j/23-.5), 8.8*s, .66,.49,'#131a29ce');
    }
    // Shade beneath the trees, especially at the corners.
    for (const sign of [-1,1]) {
      if (id === 'waterfront') {
        pool(c, s*9, sign*8,4.5,5.9,'#c0eaff35');
        if (sign === 1) continue;
      }
      const x = s*(id === 'waterfront' ? 9 : 10.5 + roll()*2), z = sign*(8.3 + roll()*.5);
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
  if (id === 'palmcove' || id === 'musclebeach') {
    // Long shadows from the palms just outside the fence.
    for(const [x,z] of [[-8,-5.8],[9,-6.1],[11.3,4.5]]){
      c.save();
      c.translate(x,z);
      c.fillStyle='#15233750';
      c.fillRect(-.12,-6,.24,6);
      c.beginPath();
      for(let k=0;k<15;k++){
        c.rotate(2.4);
        const len=1.8+roll()*1.68;
        for(const sign of [-1,1])for(let j=0;j<20;j++){
          const t=j/20,u=t*len,v=.32*t*t;
          c.moveTo(u,v);
          c.lineTo(u+.39,v+sign*.39*Math.sin(t*3.14));
          c.lineTo(u+.12,v-.024);
          c.closePath();
        }
      }
      c.fill();
      c.restore();
    }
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
export function detailCityFloor(root: Object3D, id: Floor) {
  if(id==='cinemasquare')return premiereFloor(root);
  const [span,depth] = id === 'nightstore' ? lotSize : courtSize;
  const map = paint(id,span,depth);
  const apron = new Mesh(new PlaneGeometry(span,depth).rotateX(-Math.PI/2),
    new MeshStandardMaterial({ map, toneMapped: false }));
  apron.name = 'Courtside apron';
  apron.position.y = -.006;
  apron.receiveShadow = true;
  root.add(apron);
  const polished = id === 'penthouse';
  const trim = id === 'nightstore' ? null : new Color(polished ? '#1c293e' : outdoorPaint[id][2]);
  const coastal = coastalCourt(id) || Object.hasOwn(tourCourts,id);
  const border = id === 'firehouse' ? `
    vec2 edgeDist = abs(ground) - vec2(12.,7.5);
    float apronWidth = max(edgeDist.x,edgeDist.y);
    // The two lane meshes face opposite directions at the apron seam.
    float stripe = step(.5,fract((abs(ground.x) + abs(ground.y))*.84));
    outgoingLight = apronWidth < .56 ? mix(vec3(.064,.055,.071),vec3(.92,.54,.044),stripe)
                                       : vec3(.36,.245,.185);
  ` : trim ? `
    vec3 apr = vec3(${trim.toArray().map(x=>x.toFixed(5)).join(',')});
    outgoingLight = apr * (${coastal ? '.48 + 1.27 * diffuseColor.r' : '.35 + 5. * diffuseColor.r'});` : '';
  const glints = id === 'mallatrium' ? '.66' : id === 'weightroom' ? '.47'
    : id === 'moonveilmanor' ? '.13' : null;
  const customize = (m: MeshStandardMaterial, edge: string) => {
    m.toneMapped = false;
    m.customProgramCacheKey = () => id + edge;
    m.onBeforeCompile = shader => {
      const v = 'varying vec2 ground;\n';
      shader.vertexShader = v + shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        ground = position.xz;
        vMapUv = vec2(.5+ground.x/${span.toFixed(1)},.5-ground.y/${depth.toFixed(1)});
      `);
      shader.fragmentShader = v + shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
      `).replace('#include <opaque_fragment>', `
        outgoingLight = diffuseColor.rgb;
        ${edge}
        ${polished ? reflection : glints ? `{
          vec3 basePaint = outgoingLight;
          ${reflection}
          outgoingLight = mix(basePaint, outgoingLight, ${glints});
        }` : ''}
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
      const line = id === 'weightroom' ? 0x352428 : id === 'financialdistrict' ? 0xffbe56
        : id === 'moonveilmanor' ? 0xd8cbff : polished ? 0xfbf7ec : 0xfff9ed;
      m.color.setHex(line);
      m.roughness = .98;
    } else if (m.name === 'RT_Acrylic' || m.name === 'RT_Pool') {
      m.map = map;
      m.color.setHex(0xffffff);
      customize(m, border && m.name === 'RT_Pool' ? 'if(abs(ground.y)>2. || abs(ground.x)>12.) {' + border + '}' : '');
    }
  });
}

// Mirror the festival light rigs in the lacquer. Projecting their positions
// through the floor keeps the highlights moving with both gameplay cameras.
const obsidian = `
  vec2 q=abs(venuePoint);
  vec2 viewSlope=(venuePoint-cameraPosition.xz)/max(cameraPosition.y,.1);
  vec2 hit=abs(venuePoint+viewSlope*3.89);
  vec2 sideGap=abs(hit-vec2(12.2,11.16));
  vec2 endGap=abs(hit.yx-vec2(7.2,18.45));
  vec2 gap=dot(sideGap,sideGap)<dot(endGap,endGap)?sideGap:endGap;
  float beam=length(vec2(max(gap.x-1.32,0.),gap.y*.65));
  float row=1.-smoothstep(.09,.25,abs(fract(gap.x/.46+.5)-.5)*.46);
  vec3 shine=vec3(.21,.235,.28)*exp(-beam*1.42);
  shine+=vec3(.48,.46,.41)*row*exp(-beam*beam*15.);
  float grazing=1.-inversesqrt(1.+dot(viewSlope,viewSlope));
  vec3 base=vec3(.003,.004,.008);
  if(q.x>=7. && q.x<=12. && q.y<=1.97)base=opponentPaint;
  vec2 rail=abs(venuePoint+viewSlope*1.05);
  float edge=min(abs(rail.x-15.4),abs(rail.y-8.7));
  shine+=vec3(.13,.017,.024)*exp(-edge*1.4);
  outgoingLight=(base+shine+vec3(.018,.027,.046)*grazing*grazing)*mix(.52,1.,getShadowMask());
`;

function premiereFloor(root:Object3D){
  const color=new Color();
  let previous='';
  const update=(human?:number)=>{
    // Circuit coaches visit. Spectated matches retain the host colors.
    const team=human===0?1:0;
    const hex=broadcastColor(team)??teamUniform(team)?.primary??teamColor(team);
    if(hex!==previous){color.set(hex);previous=hex;}
  };
  update();
  const apron=new Mesh(new PlaneGeometry(...courtSize).rotateX(-Math.PI/2),
    new MeshStandardMaterial({name:'RT_Acrylic'}));
  apron.name='Courtside apron';
  apron.position.y=-.006;
  apron.receiveShadow=true;
  root.add(apron);
  root.traverse(obj=>{
    if(!(obj instanceof Mesh)||!(obj.material instanceof MeshStandardMaterial))return;
    const m=obj.material;
    if(m.name==='RT_Ivory'){m.color.setHex(0xfff9ed);return;}
    if(m.name!=='RT_Acrylic'&&m.name!=='RT_Pool')return;
    m.toneMapped=false;
    m.customProgramCacheKey=()=> 'cinemasquare-obsidian';
    m.onBeforeCompile=shader=>{
      shader.uniforms.opponentPaint={value:color};
      const varying='varying vec2 venuePoint;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',
        'venuePoint=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
      shader.fragmentShader=varying+'uniform vec3 opponentPaint;\n'+shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <opaque_fragment>',obsidian+'\n#include <opaque_fragment>');
    };
  });
  return update;
}
