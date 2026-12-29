import {
  CanvasTexture, Color, Mesh, MeshStandardMaterial, type Object3D, PlaneGeometry, SRGBColorSpace, Vector2,
} from 'three';
import { tunnelSide } from './arenaFans';
import { haloY, radiusX, radiusZ } from './halo';

type Hall = 'foundry' | 'halo' | 'pavilion' | 'floodlightpark';
const length = 30.8, depth = 20.3;
const finishes = {
  foundry: {
    key: 0x8e2231, apron: 0x1b191d, scorer: 0xffad78,
    wood: ['#ce8749','#d28c4f','#d99554','#da9754','#d7904b','#cd8546','#d89250'],
  },
  halo: {
    key: 0x3d5063, apron: 0x28292b, scorer: 0xadc0ce,
    wood: ['#d6a97d','#e3b687','#dfb285','#e3b78f','#d2a479','#dbad7e','#e5ba8d'],
  },
  floodlightpark: {
    key: 0x673cb1, apron: 0x332253, scorer: 0xbc9aff,
    wood: ['#e5a367','#e6aa6f','#efb77f','#e0a366','#e8ad70','#eaae73','#dda061'],
  },
  pavilion: {
    key: 0x124b40, apron: 0x397f70, scorer: 0x70d5be,
    wood: ['#e3a564','#dfa466','#e7ab6e','#d99958','#e6aa69','#dea462','#d39656'],
  },
};

// Run the grain in the direction of each individual strip. The very thin
// seams and figure are part of the mipmapped wood, never screen-space noise.
function maple(id: Hall) {
  const sheet = document.createElement('canvas');
  sheet.width = 1920;
  sheet.height = 1264;
  const c = sheet.getContext('2d')!;
  const wood = finishes[id].wood;
  let seed = 18167;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = wood[0];
  c.fillRect(0,0,sheet.width,sheet.height);
  c.translate(sheet.width/2,sheet.height/2);
  c.scale(sheet.width/length,sheet.height/depth);

  function strip(x: number, y: number, w: number, h: number) {
    c.fillStyle = wood[Math.floor(random()*wood.length)];
    c.fillRect(x,y,w+.003,h+.003);
    c.fillStyle = '#69362161';
    c.fillRect(x,y,w,.009);
    c.fillRect(x,y,.008,h);
    c.fillStyle = '#ffedc247';
    c.fillRect(x,y+.01,w,.009);
    for (let i = 0; i < 5; i++) {
      const start = random() * .6;
      c.fillStyle = random() > .52 ? '#ffefcb2a' : '#84452722';
      c.fillRect(x+start*w,y+(.12+.72*random())*h,(.13+.26*random())*w,.008+.01*random());
    }
    if (random() < .26) {
      const center = y+h*(.37+.25*random());
      c.fillStyle = '#96532625';
      c.beginPath();
      c.moveTo(x+.05*w,center);
      c.quadraticCurveTo(x+.44*w,center-h*.42,x+.92*w,center+h*.15);
      c.quadraticCurveTo(x+.41*w,center-h*.12,x+.05*w,center);
      c.fill();
    }
  }
  if (id === 'foundry') {
    // Salvaged square-block parquet, six staves to each alternating block.
    const block = 1.08;
    for (let j = -10; j < 10; j++) for (let i = -15; i < 15; i++) {
      c.save();
      c.translate((i+.5)*block,(j+.5)*block);
      if ((i+j)%2) c.rotate(Math.PI/2);
      for (let k = -3; k < 3; k++) {
        const z = k*block/6;
        if (random() < .23) {
          const join = block*(random()-.5)*.48;
          strip(-block/2,z,block/2+join,block/6);
          strip(join,z,block/2-join,block/6);
        } else strip(-block/2,z,block,block/6);
      }
      c.restore();
    }
  } else {
    // Longer, blonde strips at Halo. Pavilion runs across the court.
    const cross = id === 'pavilion';
    if (cross) c.rotate(Math.PI/2);
    const along = (cross ? depth : length)/2, across = (cross ? length : depth)/2;
    const w = cross ? .19 : .145;
    for (let z = -across; z < across; z += w) {
      for (let x = -along-2*random(); x < along;) {
        const run = 1.05 + random() * (cross ? 1.31 : 1.75);
        strip(x,z,run,w);
        x += run;
      }
    }
  }
  const map = new CanvasTexture(sheet);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Mirror the eye ray into the room. Broad, low contrast lobes pick up
// the actual fixture spacing without a second scene pass or animated noise.
const wallHit = `
  vec2 h = (vec2(25.3,20.05) - sign(slope)*p) / max(abs(slope),vec2(.001));
  float wallY = min(h.x,h.y);
  bool endWall = h.x < h.y;
  vec2 hit = p + slope*wallY;
  float along = abs(endWall ? hit.y : hit.x);
`;
const lighting = {
  foundry: `
    // The enamel pendants sit on every open-web joist and every 7 m across it.
    vec2 grid = abs(p + slope*11.6);
    vec2 pitch = vec2(50.6/9.,7.);
    vec2 offset = (mod(grid+vec2(0.,3.5),pitch) - .5*pitch)*vec2(.73,.62);
    float bulbs = exp(-dot(offset,offset)) * (1.-smoothstep(19.9,22.5,grid.x))
      * (1.-smoothstep(14.,17.,grid.y));
    ${wallHit}
    float bay = along / (endWall ? 40.1/7. : 50.6/9.);
    float trim = abs(fract(bay+.5)-.5);
    float windows = endWall ? smoothstep(.1,.5,abs(bay-2.))
      : smoothstep(.08,.62,bay)*smoothstep(.1,.5,abs(bay-3.));
    float glass = smoothstep(3.9,6.,wallY)*(1.-smoothstep(7.4,10.3,wallY));
    glass *= windows*(1.-smoothstep(.1,.48,trim));
    vec3 sheen = vec3(.102,.075,.051)*bulbs + vec3(.058,.027,.026)*glass;
  `,
  halo: `
    // The diffuse oval is deliberately wider than any arc of court paint.
    vec2 oval = (p + ${haloY}*slope)/vec2(${radiusX},${radiusZ});
    float d = length(oval)-1.;
    float halo = .62*exp(-d*d*91.) + .38*exp(-d*d*18.);
    vec2 ends = abs(p + 9.88*slope);
    vec2 side = abs(p + 9.28*slope);
    vec2 a = (ends-vec2(10.89,5.6))*vec2(.48,.62);
    vec2 b = (ends-vec2(12.57,0.))*vec2(.6,.5);
    vec2 c = vec2(min(side.x,abs(side.x-5.86)),side.y-8.71)*vec2(.49,.72);
    float banks = exp(-min(dot(a,a),min(dot(b,b),dot(c,c))));
    vec3 sheen = vec3(.063)*halo + vec3(.087)*banks;
  `,
  floodlightpark: `
    vec2 bank = abs(p + slope*8.9) - vec2(21.7,13.2);
    float shine = exp(-dot(bank,bank)*.13);
    float sky = smoothstep(.45,2.4,length(slope));
    float rim = exp(-abs(abs(p.y+4.3*slope.y)-17.)*1.75);
    // Reflections from the upper fascia stretch across the gloss at grazing angles.
    vec2 fascia = abs(p + slope*4.4);
    float ribbon = exp(-abs(fascia.y-17.3)*.85)*(1.-smoothstep(15.,18.,fascia.x));
    vec3 sheen = vec3(.037,.046,.098)*sky + vec3(.46,.52,.68)*shine + vec3(.081,.037,.15)*rim
      + vec3(.056,.041,.11)*ribbon + vec3(.062,.044,.093)*exp(-abs(q.y-6.88)*1.7);
  `,
  pavilion: `
    ${wallHit}
    // The high lakeside windows stop at the curved underside of the vault.
    float vault = endWall ? 12.45 + 5.15*sqrt(max(0.,1.-pow(along/20.05,2.))) : 11.4;
    float pane = abs(fract(along/(endWall ? 20.05/8. : 2.08))-.5);
    float lake = smoothstep(3.8,6.3,wallY)*(1.-smoothstep(vault-2.5,vault+.8,wallY));
    lake *= (.78+.22*(1.-smoothstep(.09,.5,pane)))*(endWall ? 1. : .73);
    vec2 rig = abs(p + slope*12.49);
    vec2 gap = vec2(min(abs(rig.x-9.36),abs(rig.x-21.84)),rig.y-11.05)*vec2(.45,.67);
    float floods = exp(-dot(gap,gap));
    vec2 ceiling = abs(p + slope*16.2);
    float rib = abs(mod(ceiling.x+3.12,6.24)-3.12);
    float cedar = (1.-smoothstep(0.,2.9,rib))*(1.-smoothstep(17.,21.,ceiling.y))
      * (1.-smoothstep(23.,26.,ceiling.x));
    vec3 sheen = vec3(.031,.073,.117)*lake + vec3(.12,.105,.073)*floods + vec3(.025,.014,.005)*cedar;
  `,
};

const falloff = (id:Hall) => `
  // The two scorer tables straddle midcourt. Use the front face for
  // reflected light and the cabinet footprint for contact on the apron.
  float tableY = (-8.65-p.y)/min(-.001,slope.y);
  float tableX = abs(p.x+slope.x*tableY);
  float panel = (1.-smoothstep(-.14,0.,slope.y))*(1.-smoothstep(.12,1.49,abs(tableY-.56)));
  panel *= (1.-smoothstep(1.46,2.71,abs(tableX-6.55)))*smoothstep(-.7,.1,tableY);
  sheen += proTable*(panel*.094);
  vec2 table = max(vec2(abs(q.x-6.55)-1.97,abs(p.y+9.)-.26),0.)*vec2(1.1,1.9);
  vec2 foot = max(vec2(abs(q.x-13.42)-.63,q.y-.37),0.)*vec2(1.51,1.84);
  // Soft contact beneath the courtside folding chairs. Stop at the two
  // aisles, and leave the entrance and scorer tables on their own.
  // Match the seating bank cutaway in mountFans, including the near
  // sideline hidden by Broadcast. Never leave an empty stripe on the apron.
  float row = 1.-step(${depth/2},cameraPosition.z*sign(p.y));
  row *= 1.-smoothstep(13.83,14.3,q.x);
  row *= smoothstep(.29,.9,abs(q.x-7.1));
  if (p.y < 0.) {
    row *= 1.-smoothstep(2.85,3.36,q.x)+smoothstep(9.61,10.1,q.x);
  }
  if (p.y * ${tunnelSide(id)}. > 0.) {
    row *= 1.-smoothstep(10.96,11.47,p.x);
  }
  float chairs = row * (1.-smoothstep(.13,.68,abs(q.y-9.18)));
  float stand = p.x<0. ? proGoals.x : proGoals.y;
  float contact = .57*stand*exp(-dot(foot,foot)) + .43*exp(-dot(table,table)) + .39*chairs;
  vec2 edge = smoothstep(vec2(7.2,4.35),vec2(15.4,10.15),q);
  float border = max(edge.x,edge.y);
  float falloff = (1.015-.29*border)*(1.-contact);
  outgoingLight = finishColor*falloff + sheen*polish*(1.-contact)*(.43+.57*grain);
`;

function tint(hex: number, accent: Color | undefined, influence: number, maxLuma: number) {
  const base = new Color(hex);
  if (!accent) return base;
  // White or pale home swatches still need a dark field behind the lines.
  const luma = .2126*accent.r + .7152*accent.g + .0722*accent.b;
  return base.lerp(accent.clone().multiplyScalar(Math.min(1,maxLuma/Math.max(.001,luma))),influence);
}

export function singleBowlFloor(root: Object3D, id: Hall, accent?: Color) {
  const info = finishes[id], map = maple(id);
  const goals = new Vector2(1,1);
  const key = tint(info.key,accent,.63,.21);
  // Halo keeps a charcoal surround even on home dates. The key, table
  // and shirts carry the team colours against the neutral concrete.
  const apron = id === 'halo' ? new Color(info.apron) : tint(info.apron,accent,.35,id === 'pavilion' ? .24 : .052);
  const scorer = new Color(info.scorer);
  if (accent) scorer.lerp(accent,.48);

  const surround = new Mesh(new PlaneGeometry(length,depth).rotateX(-Math.PI/2),
    new MeshStandardMaterial({ name: 'Pro apron', map }));
  surround.position.y = -.006;
  surround.receiveShadow = true;
  surround.name = 'Pro perimeter';
  root.add(surround);

  // The exported RT_Pool combines six quads. Only the two inside the
  // boundaries are lanes. Keep this split stable for 14 and 15 m replays.
  const surface: Record<string, string> = {
    RT_Acrylic: 'vec3 finishColor = diffuseColor.rgb; float polish = .90;',
    RT_Pool: `
      bool lane = q.x < 12. && q.y < 2.;
      vec3 finishColor = (lane ? proKey : proApron) * mix(1.,grain,lane ? .44 : .26);
      float polish = lane ? .40 : .24;`,
    'Pro apron': 'vec3 finishColor = proApron * mix(.76,.94,grain-.45); float polish = .17;',
  };
  root.traverse(obj => {
    if (!(obj instanceof Mesh) || !(obj.material instanceof MeshStandardMaterial)) return;
    const m = obj.material, paint = m.name === 'RT_Ivory';
    if (!paint && !Object.hasOwn(surface,m.name)) return;
    m.toneMapped = false;
    m.color.setHex(paint ? 0xfffcf6 : 0xffffff);
    if (!paint) m.map = map;
    m.customProgramCacheKey = () => id + ':single-bowl:' + m.name;
    m.onBeforeCompile = shader => {
      // Do not touch the shared line geometry or the boundary's coverage.
      // The latter wraps this shader when stabilizeBoundaries runs.
      const declarations = 'varying vec2 proGround;\n';
      if (!paint) {
        shader.uniforms.proKey = { value: key };
        shader.uniforms.proApron = { value: apron };
        shader.uniforms.proTable = { value: scorer };
        shader.uniforms.proGoals = { value: goals };
        shader.vertexShader = declarations + shader.vertexShader.replace('#include <uv_vertex>', `
          #include <uv_vertex>
          proGround = (modelMatrix*vec4(position,1.)).xz;
          vMapUv = vec2(.5+proGround.x/${length},.5-proGround.y/${depth});
        `);
        shader.fragmentShader = declarations + 'uniform vec3 proKey, proApron, proTable; uniform vec2 proGoals;\n' + shader.fragmentShader;
      }
      const color = paint ? 'outgoingLight = diffuseColor.rgb;' : `
        vec2 p = proGround, q = abs(p);
        vec2 slope = (p-cameraPosition.xz)/max(.5,cameraPosition.y);
        float grain = clamp(dot(diffuseColor.rgb,vec3(.23,.64,.13))/
          ${id === 'foundry' ? '.34' : id === 'halo' ? '.49' : '.41'},.69,1.27);
        ${surface[m.name]}
        ${lighting[id]}
        ${falloff(id)}
      `;
      shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
      `).replace('#include <opaque_fragment>', `
        {
          ${color}
          outgoingLight *= mix(vec3(${paint ? '.74,.77,.83' : '.55,.60,.70'}),vec3(1.),getShadowMask());
        }
        #include <opaque_fragment>
      `);
    };
  });
  return goals;
}
