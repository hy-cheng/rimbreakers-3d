import {
  BackSide, CylinderGeometry, Mesh, MeshBasicMaterial, MirroredRepeatWrapping,
  PlaneGeometry, type MeshStandardMaterial, type Object3D, type Texture,
} from 'three';

// One long clerestory per end. The ends see different parts of the same
// distant campus, with the wood muntins and banners in front of the glass.
export function schoolWindows(root: Object3D, campus?: Texture) {
  const glass = new MeshBasicMaterial({ map: campus ?? null, toneMapped: false });
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      #ifdef USE_MAP
        float air = smoothstep(.28,.64,vMapUv.y);
        diffuseColor.rgb = diffuseColor.rgb * vec3(1.03,.67,.44)
          + mix(vec3(.24,.11,.053),vec3(.49,.33,.27), air);
        diffuseColor.rgb += vec3(.29,.14,.043) * smoothstep(.36,.8,vMapUv.x);
      #endif
    `);
  };
  for (const side of [-1,1]) {
    const pane = new PlaneGeometry(27.05,2.58);
    const uv = pane.getAttribute('uv');
    for (let i=0;i<uv.count;++i) {
      uv.setXY(i, .03 + (side>0?.35:0) + .57*uv.getX(i), .335 + .21*uv.getY(i));
    }
    const wall = new Mesh(pane,glass);
    wall.name='Clerestory';
    wall.rotation.y = -side*Math.PI/2;
    wall.position.set(17.323*side,5.74,0);
    root.add(wall);
  }
}

// Keep the snowy forest low enough for a camera looking down from eleven
// metres. Continue the sky above the peaks for the lower inspection lens.
export function forestPanorama(root: Object3D, map: Texture) {
  map.wrapS = MirroredRepeatWrapping;
  map.repeat.x = 6;
  map.offset.x = .16;
  const band = new CylinderGeometry(34,34,48,128,1,true);
  const uv = band.getAttribute('uv'), p = band.getAttribute('position');
  for (let i=0;i<p.count;++i) uv.setY(i,(p.getY(i)+5.74)/12.65);
  const sky = new MeshBasicMaterial({ map, toneMapped:false, side:BackSide });
  sky.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.22,.33,.54), smoothstep(.935,1.13,vMapUv.y));
    `);
  };
  const panorama = new Mesh(band, sky);
  panorama.name='Winter valley';
  root.add(panorama);
}

const school = `
  // Reflected windows on varnish. Trace a broad, soft image to the same
  // bays as the upper wall. A fixed diagonal pool is direct afternoon sun.
  vec3 ray = vec3(stageP.x-cameraPosition.x,cameraPosition.y,stageP.z-cameraPosition.z);
  float t = (17.32 - sign(ray.x)*stageP.x)/max(abs(ray.x),.001);
  vec3 windowP = stageP + t*ray;
  float panes = 1.-smoothstep(.91,1.69,abs(mod(windowP.z+1.51,3.02)-1.51));
  float glass = (1.-smoothstep(.61,2.49,abs(windowP.y-5.74)))
              * (1.-smoothstep(12.6,14.7,abs(windowP.z)));
  float light = abs(mod(stageP.z+stageP.x*.25+1.51,3.02)-1.51);
  float shafts = (1.-smoothstep(.88,1.28,light)) * (.56+.44*smoothstep(.12,.31,light));
  shafts *= (1.-smoothstep(1.78,2.44,abs(edge.x-8.57))) * (stageP.x>0.?1.:.52);
  outgoingLight *= vec3(.78,.87,.96) * (.81+.19*smoothstep(.0,3.5,8.9-edge.y));
  outgoingLight += reflectance * vec3(.102,.083,.047)*glass*(.18+.82*panes);
  outgoingLight += (outgoingLight + vec3(.105,.065,.031))*shafts*.19;
`;

const turbine = `
  // Shallow spill and broken reflections of the actual fan housings and
  // rail tubes. They move with the lens, with the centre kept matte.
  vec3 ray = vec3(stageP.x-cameraPosition.x,cameraPosition.y,stageP.z-cameraPosition.z);
  vec2 txz = (vec2(17.35,10.2)-sign(ray.xz)*stageP.xz)/max(abs(ray.xz),vec2(.001));
  vec3 q = stageP + ray*min(txz.x,txz.y);
  float radial = length(vec2(abs(q.z)-4.5,q.y-4.08));
  float band = abs(mod(q.z+1.5,3.)-1.5);
  float spill = smoothstep(4.,14.,edge.x);
  vec3 tube = mix(vec3(.027,.56,1.),vec3(.97,.063,.63),smoothstep(-2.42,2.42,q.z));
  float gloss = (1.-smoothstep(.0,1.15,abs(radial-1.45)))*.051;
  gloss += (1.-smoothstep(.45,2.57,radial))*.067;
  gloss += (1.-smoothstep(.0,.41,band)) * (1.-smoothstep(.8,2.9,abs(q.y-3.97))) * .049;
  float ribbon = (1.-smoothstep(.08,1.04,abs(q.y-.63))) * smoothstep(3.1,4.6,abs(q.x));
  float wall = smoothstep(4.8,9.4,edge.y);
  vec3 sideLight = mix(vec3(.76,.039,.51),vec3(.018,.57,.9),smoothstep(-3.,3.,stageP.x));
  outgoingLight *= vec3(.8,.83,.95);
  outgoingLight += vec3(.006,.009,.014);
  outgoingLight += reflectance * (tube*spill*.045 + sideLight*wall*.065);
  outgoingLight += reflectance * (txz.x < txz.y ? tube*gloss : sideLight*ribbon*.11);
`;

const alpine = `
  // Low lanterns catch the timber around the edge. Powder sits along the
  // cold outer lip, leaving the active floor and paint clear.
  vec2 lamp = vec2(mod(stageP.x+2.4,4.8)-2.4,edge.y-8.47);
  float warm = 1./(1.+lamp.x*lamp.x + lamp.y*lamp.y*.61);
  float cool = smoothstep(3.5,8.8,edge.y);
  float perimeter = max(edge.x-12.94,edge.y-8.17);
  float dust = sin(stageP.x*3.8+stageP.z*.65)*.074 + sin(stageP.z*11.33+stageP.x*2.12)*.093;
  outgoingLight *= mix(vec3(.82,.77,.75),vec3(.76,.83,.96),cool);
  outgoingLight += vec3(.009,.023,.045)*cool;
  outgoingLight += reflectance * vec3(.249,.109,.032)*warm;
  outgoingLight = mix(outgoingLight,vec3(.32,.41,.58),smoothstep(.06,.76,perimeter+dust)*.71);
`;

// One shared lighting function for the wood, lane paint and apron. Keep
// the original UVs, court markings, shadow map and dynamic boundary mesh.
export function dressPlayingSurface(m: MeshStandardMaterial, id: string) {
  const gym = id === 'retrogym', snow = id === 'trenchline';
  const paint = m.name === 'Paint_Coral';
  if (!paint) {
    m.roughnessMap = null;
    m.roughness = gym ? .77 : snow ? .91 : .72;
    m.normalScale.setScalar(.31);
    m.color.setHex(gym ? 0xf5dfbc : snow ? 0xc4bec0 : 0xd6d7f3);
  } else if (snow) m.color.setHex(0x466589);
  const light = gym ? school : snow ? alpine : turbine;
  m.customProgramCacheKey = () => id + (paint ? 'paint' : 'court');
  m.onBeforeCompile = shader => {
    const varying = 'varying vec3 stageP;\n';
    shader.vertexShader = varying + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nstageP = position;');
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 edge = abs(stageP.xz);
      float reflectance = ${paint ? '.32' : '1.'};
      ${light}
      vec2 foot = edge - vec2(13.05,0.);
      outgoingLight *= 1. - .49 * (1.-smoothstep(.36,1.37,length(foot)));
      #include <opaque_fragment>
    `);
  };
}
