import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry,
  DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { detailPromenade } from './coastArtPier';
import { townLanding } from './boardwalkLanding';
import { detailMatsuri } from './coastArtSakura';

type Clock = { value: number };
const clocks = new WeakMap<Object3D, Clock>();
const up = new Vector3(0, 1, 0);
const yaw = (angle: number) => new Quaternion().setFromAxisAngle(up, angle);

// Boardwalk's plank texture already contains blue stain. Recover the grain
// from the green channel and keep subtle golden wear on the white oak.
function whiteOak(material: MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'boardwalk-white-oak-v2';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 deck;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
      deck = (modelMatrix * vec4(transformed,1.)).xz;
      // Preserve the original 3.2 m grain scale when trimming the apron.
      #ifdef USE_MAP
        vMapUv = deck / 3.2 + vec2(0.,1.);
      #endif
      #include <project_vertex>`);
    shader.fragmentShader = 'varying vec2 deck;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float grain = clamp((diffuseColor.g - .30) * 2.1, -.36, .36);
      vec2 p = deck;
      float wear = .41 + .17*sin(p.x*.87 + sin(p.y*1.6)) + .12*sin(p.y*2.7 + p.x*.6);
      wear += .05*sin(p.y*14. + sin(p.x*2.));
      float traffic = 1.-smoothstep(1.,4.4,abs(p.y));
      float stain = smoothstep(.02,1.,wear - grain*.91 + .24*(1.-traffic));
      vec3 oak = vec3(.85,.723,.48);
      vec3 worn = vec3(.60,.484,.293);
      diffuseColor.rgb = mix(oak,worn,stain*.60) * (1. + grain*.42);
      // The exposed apron catches reflected ocean light under the rail.
      float edge = smoothstep(6.25,9.,abs(p.y)) + smoothstep(10.5,14.,abs(p.x));
      diffuseColor.rgb *= mix(vec3(1.),vec3(.64,.78,.97),min(.71,edge*.6));
      float sun = 1.-smoothstep(0.,4.6,abs(p.x*.53+p.y+2.7));
      diffuseColor.rgb += vec3(.044,.027,.011)*sun;
    `);
  };
}

// Soft reflections from the shoji and the existing stone lanterns.
// A broad pennant of warm light follows the varnish along each end.
function templeMaple(material:MeshStandardMaterial, clock:Clock) {
  shade(material,clock,`
    vec2 p=localPoint.xz;
    vec2 eye=(cameraPosition.xz-p)/max(.5,cameraPosition.y-localPoint.y);
    vec2 end=abs(p-2.6*eye);
    float paper=smoothstep(13.6,17.6,end.x)*(1.-smoothstep(17.6,21.7,end.x));
    float streak=.8+.2*cos(3.14*end.y);
    float pool=1.-smoothstep(0.,4.,abs(abs(p.x)-12.));
    vec2 d=vec2(p.x-7.*round(p.x/7.),p.y+10.);
    float rim=smoothstep(5.55,9.,abs(p.y));
    diffuseColor.rgb *= mix(vec3(.78,.85,.97),vec3(.47,.52,.76),max(pool*.68,rim));
    totalEmissiveRadiance += vec3(.153,.063,.025)*(paper*streak+.43*pool);
    totalEmissiveRadiance += vec3(.18,.07,.041)/(1.+.71*dot(d,d));
  `);
}

export function animateOutdoors(root: Object3D, timeS: number): void {
  const clock = clocks.get(root);
  if (clock) clock.value = timeS;
}

// All motion runs in the vertex/fragment stages. The arena can freeze its
// matrices, reuse the shadow pass and dispose of these meshes with the GLB.
export function detailOutdoors(root: Object3D, id: string): void {
  if (id !== 'boardwalk' && id !== 'sakura') return;
  const clock = { value: 0 };
  clocks.set(root, clock);
  // Sun glints on the varnish and key used to erase the sideline and lane
  // ticks. Keep the colour grain, and isolate paint shared with the hoops.
  root.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    const material = node.material;
    if (material.name === 'SA_Maple') {
      if (id === 'boardwalk') {
        // Finish the oak underneath the red border. The pier planks
        // continue from there to the rails on all four sides.
        node.name = 'Hardwood_Boardwalk';
        node.geometry.scale(12.38 / 14, 1, 7.38 / 9);
        whiteOak(material);
      } else templeMaple(material,clock);
      material.roughnessMap = null;
      material.roughness = .72;
      material.metalness = 0;
    } else if (node.name.startsWith('CourtGraphics') || node.parent?.name.startsWith('CourtGraphics')) {
      const paint = material.clone();
      if (id === 'boardwalk') {
        if (material.name === 'Paint_Coral') paint.color.setHex(0xb14237);
        if (material.name === 'Paint_Ink') paint.color.setHex(0x243c49);
      }
      paint.roughness = .78;
      node.material = paint;
    }
  });
  const stage = new Group();
  stage.name = 'Outdoor scenery';
  const haze = id === 'boardwalk' ? 0xe69c91 : 0x9976a3;
  const batch = new Scenery(stage, clock, haze, id === 'sakura' ? gardenSpill : '');
  sky(stage, clock, id);
  if (id === 'boardwalk') waterfront(root, batch);
  else temple(root, batch);
  batch.finish();
  root.add(stage);
}

type Shape = 'box' | 'round' | 'cone' | 'rock';
type Piece = { matrix: Matrix4, color: number };

// One instanced draw per shape and motion. Distant details use a baked palette
// with directional shading and aerial perspective, independent of score pulses.
export class Scenery {
  private readonly parts = new Map<Shape, Piece[]>();
  private seed = 2669;
  constructor(readonly stage: Group, readonly clock: Clock, readonly haze: number,
              private readonly illumination = '') {}

  random() {
    this.seed = Math.imul(1664525, this.seed) + 1013904223 | 0;
    return (this.seed >>> 0) / 4294967296;
  }

  put(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
      shape: Shape = 'box', rotation = new Quaternion()) {
    const matrix = new Matrix4().compose(new Vector3(x, y, z), rotation, new Vector3(w, h, d));
    if (!this.parts.has(shape)) this.parts.set(shape, []);
    this.parts.get(shape)!.push({ matrix, color });
  }

  beam(x: number, y: number, z: number, endX: number, endY: number, endZ: number,
       width: number, color: number) {
    const axis = new Vector3(endX - x, endY - y, endZ - z);
    const length = axis.length();
    this.put((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2, width, length, width,
      color, 'box', new Quaternion().setFromUnitVectors(up, axis.normalize()));
  }

  finish(motion = '') {
    const material = new ShaderMaterial({
      fog: true,
      uniforms: { ...UniformsUtils.clone(UniformsLib.fog), time: this.clock, haze: { value: new Color(this.haze) } },
      clipping: true,
      vertexShader: `
        #include <clipping_planes_pars_vertex>
        #include <fog_pars_vertex>
        uniform float time;
        uniform vec3 haze;
        varying vec3 tint;
        void main() {
          vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
          // The stones and planting are flattened independently on each axis.
          mat3 basis = mat3(instanceMatrix);
          vec3 n = normalize(basis * (normal / vec3(dot(basis[0],basis[0]),
            dot(basis[1],basis[1]), dot(basis[2],basis[2]))));
          ${motion}
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
          #include <clipping_planes_vertex>
          gl_Position = projectionMatrix * mvPosition;
          float direct = max(0., dot(n, normalize(vec3(-.52, 1., .4))));
          vec3 shade = vec3(.58, .62, .72) + .46 * direct + .12 * n.y;
          float lit = smoothstep(.86, .99, instanceColor.r);
          vec3 surface = instanceColor * mix(shade, vec3(1.), lit);
          ${this.illumination}
          #include <fog_vertex>
          #ifdef USE_FOG
            tint = surface;
          #else
            float mist = .59 * smoothstep(20., 142., length(mvPosition.xyz));
            tint = mix(surface, haze, mist * (1. - .75 * lit));
          #endif
        }`,
      fragmentShader: `
        #include <clipping_planes_pars_fragment>
        #include <fog_pars_fragment>
        varying vec3 tint;
        void main() {
          #include <clipping_planes_fragment>
          gl_FragColor = vec4(tint, 1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    for (const [shape, parts] of this.parts) {
      const geometry = shape === 'box' ? new BoxGeometry()
        : shape === 'round' ? new CylinderGeometry(.5, .5, 1, 12)
        : shape === 'cone' ? new ConeGeometry(.5, 1, 10)
        : new IcosahedronGeometry(.5, 0);
      const mesh = new InstancedMesh(geometry, material, parts.length);
      mesh.name = 'City ' + shape;
      const color = new Color();
      parts.forEach(({ matrix, color: hex }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setHex(hex));
      });
      mesh.frustumCulled = !motion;
      this.stage.add(mesh);
    }
  }
}

const noise = `
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float field(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
  }
`;

// The low baseline camera looks slightly below horizontal. Place the far
// ridge in that band so it remains visible beneath the top of the frame.
function sky(stage: Group, clock: Clock, id: string) {
  const sky = new Mesh(new BoxGeometry(), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: id === 'boardwalk',
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), time: clock },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      varying vec3 ray;
      ${noise}
      void main() {
        vec3 d = normalize(ray);
        float a = d.y + .047;
        vec2 uv = vec2(d.z * 6. + d.x * 1.5, a * 46.);
        float clouds = .61 * field(uv + time*.014) + .27 * field(uv*2.7) + .12 * field(uv*6.);
        ${id === 'boardwalk' ? `
          vec3 col = mix(vec3(1.,.74,.53), vec3(.69,.43,.59), smoothstep(.0,.12,a));
          col = mix(col, vec3(.23,.27,.53), smoothstep(.08,.38,a));
          col += (clouds-.5)*vec3(.25,.27,.28);
          float sun = length(d - normalize(vec3(-1.,-.022,.428)));
          col += vec3(.34,.29,.12)*exp(-sun*5.);
          col = mix(col, vec3(1.,.98,.79), 1.-smoothstep(.014,.0155,sun));
          float land = .004 + .028 * field(d.xz*7.) + .006*field(d.xz*49.);
          land *= smoothstep(.075,.34,sun);
          col = mix(vec3(.61,.43,.55),col,smoothstep(land-.001,land,a));
          #ifdef USE_FOG
            // Carry the marine layer up the ridge without veiling the sun.
            float band = (1.-smoothstep(-.024,.064,a)) * smoothstep(.02,.25,sun);
            col = mix(col,fogColor,band);
          #endif
        ` : `
          vec3 col = mix(vec3(1.,.66,.64),vec3(.29,.23,.48),smoothstep(.0,.24,a));
          col += (clouds-.5)*.22;
          for(int i=0; i<3; i++) {
            float k = float(i);
            float peak = .17 - .057*k + .13 * field(d.xz*6.+k) + .018*field(d.xz*36.);
            col = mix(vec3(.62,.46,.62)-k*.093,col,smoothstep(peak-.002,peak,a));
          }
        `}
        gl_FragColor = vec4(col,1.);
      }`,
  }));
  sky.name = 'City sky';
  sky.frustumCulled = false;
  sky.renderOrder = 8;
  stage.add(sky);
}

function lamps(b: Scenery, centers: number[], radius: number) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(centers, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, clipping: true,
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), pixels: { value: 1 }, time: b.clock },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      #include <fog_pars_vertex>
      uniform float pixels, time;
      varying float power;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        #include <clipping_planes_vertex>
        mvPosition.xyz -= normalize(mvPosition.xyz)*.42;
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(pixels * projectionMatrix[1][1] / gl_Position.w, 3., 160.);
        #include <fog_vertex>
        power = .88+.07*sin(time*1.7+position.x);
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      #include <fog_pars_fragment>
      varying float power;
      void main() {
        #include <clipping_planes_fragment>
        float r = length(gl_PointCoord-.5)*2.;
        gl_FragColor = vec4(1.,.48,.17,power*max(0.,exp(-3.8*r)-.023));
        #ifdef USE_FOG
          gl_FragColor.a *= 1. - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
      }`,
  });
  const halos = new Points(geometry, material);
  halos.onBeforeRender = renderer => { material.uniforms.pixels.value = renderer.domElement.height * radius; };
  b.stage.add(halos);
}

// Apply local light spill to the authored surfaces without adding renderer
// lights or changing the shared key. All three exterior shells use world metres.
function shade(m: MeshStandardMaterial, clock: Clock, fragment: string, vertex = '') {
  m.customProgramCacheKey = () => vertex + fragment;
  m.onBeforeCompile = shader => {
    shader.uniforms.outdoorTime = clock;
    const prefix = 'uniform float outdoorTime; varying vec3 localPoint;\n';
    shader.vertexShader = prefix + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      localPoint = position;
      ${vertex}
    `);
    shader.fragmentShader = prefix + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      ${fragment}
    `);
  };
}

function deckEdge(b: Scenery) {
  const timber = 0x65414a, tar = 0x342e42, brass = 0xe9a76a;
  // The exported planking ends at z=12.196. Wrap the exposed ends and
  // continue the deeper stringer below the rails on the other three sides.
  for (const sign of [-1,1]) {
    b.put(0,-.38,sign*12.17,34,.7,.28,timber);
    b.put(0,-.69,sign*12.26,34,.15,.24,tar);
    b.put(0,.026,sign*12.17,34.2,.13,.31,0xb77854);
    b.put(sign*17,-.31,0,.23,.59,24.05,timber);
    b.put(sign*17,.018,0,.22,.1,24.03,0xbd825d);
    for (let z=-10; z<=10; z+=4) {
      if (sign>0 && Math.abs(z)<6) continue;
      b.put(sign*17,-.9,z,.37,1.98,.37,tar,'round');
      b.put(sign*17,.09,z,.4,.075,.4,brass,'round');
    }
    // Striped life rings lashed to the two end rails.
    const x = sign*16.69, z = sign*7;
    for (let i=0; i<16; i++) {
      const a = i*Math.PI/8, c = a+Math.PI/8;
      b.beam(x,.63+.355*Math.cos(a),z+.355*Math.sin(a),
        x,.63+.355*Math.cos(c),z+.355*Math.sin(c),.146,i%4 ? 0xeb5534 : 0xffefd3);
    }
  }
  // The cap is clear for a matching rail above the timber stringers.
  for (let i=-4; i<=4; i++) {
    const x=i*4.2;
    for(const side of [-1,1]) b.put(x,-.89,side*12.14,.46,2,.46,tar,'round');
    if (i===4) break;
    b.beam(x,-1.31,12.2,x+1.3,-.36,12.2,.17,timber);
    b.beam(x+4.2,-1.31,12.2,x+2.9,-.36,12.2,.17,timber);
  }
}

function waterfront(root: Object3D, b: Scenery) {
  deckEdge(b);
  const strand:number[]=[];
  detailPromenade(b.stage,strand);
  townLanding(root,b,strand);
  lamps(b,strand,.62);
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const m = node.material;
    if (['Ocean', 'Sea', 'Dusk'].includes(m.name)) node.visible = false;
    if (m.name === 'Palm' || m.name === 'Frond') {
      shade(m, b.clock, `
        float sun = smoothstep(4.,8.,localPoint.y);
        totalEmissiveRadiance += mix(vec3(.008,.033,.027),vec3(.065,.122,.025),sun);
        diffuseColor.rgb *= vec3(.92,1.37,1.11);
      `, `
        transformed.z += .064*sin(position.x*1.8+position.z*.72+outdoorTime*1.35);
      `);
    }
    if (m.name === 'Bark') {
      shade(m,b.clock,`
        float collar = smoothstep(.71,.86,fract(localPoint.y*4.4));
        diffuseColor.rgb *= 1.28-.54*collar;
        totalEmissiveRadiance += vec3(.043,.013,.014);
      `);
    }
    if (m.name === 'SA_Lamp') m.emissive.setRGB(1.6,.87,.46);
    if (m.name === 'Cedar' || m.name === 'Ochre') {
      shade(m, b.clock, `
        vec2 p = abs(localPoint.xz);
        vec2 offset = vec2(min(abs(p.x-5.),abs(p.x-14.)),localPoint.z+11.);
        float lamp = min(length(offset),length(vec2(p.x-16.,localPoint.z+1.)));
        totalEmissiveRadiance += vec3(.18,.07,.022)/(1.+lamp*lamp*.4);
        float planks = .5+.5*sin(.38*p.x+1.7*sin(localPoint.z*18.));
        diffuseColor.rgb *= mix(vec3(.72,.78,.9),vec3(.91,.97,1.02),planks);
        if(localPoint.y>.01) diffuseColor.rgb *= vec3(.65,.78,.88);
        vec2 post = vec2(p.x-4.2*round(p.x/4.2),localPoint.z-12.2);
        diffuseColor.rgb *= .49+.51*smoothstep(.18,.62,length(post));
        diffuseColor.rgb *= .76+.24*smoothstep(0.,.34,min(17.-p.x,12.2-p.y));
      `);
    }
  });
  lamps(b, [-14,4.92,-11, -5,4.92,-11, 5,4.92,-11, 14,4.92,-11, -16,4.92,-1, 16,4.92,-1], 1.55);

  // A single continuous sea replaces the seam between the two exported grids.
  const sea = new Mesh(new PlaneGeometry(350, 350), new ShaderMaterial({
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), time: b.clock },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 world;
      void main(){
        world = (modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(world,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 world;
      uniform float time;
      ${noise}
      void main(){
        vec3 d = normalize(world-cameraPosition);
        vec2 p = world.xz;
        vec2 edge = abs(p)-vec2(17.,12.2);
        float pierEdge = length(max(abs(p-vec2(20.4,0.))-vec2(3.4,6.1),0.));
        float reach = min(length(max(edge,0.)),min(pierEdge, max(0.,23.8-p.x)));
        float horizon = smoothstep(21.,75.,length(p));
        float fine = 1.-smoothstep(.12,.78,length(fwidth(p)));

        // Two travelling swells bend the long brush strokes in world space.
        vec2 q = vec2(p.x+.23*p.y,p.y-.23*p.x);
        float swell = sin(q.x*.64+q.y*1.27-time*.86);
        float crossSea = sin(q.x*.34-q.y*1.84+time*1.12);
        q.y += .26*swell+.16*crossSea;
        float pool = field(q*vec2(.24,.49)+time*vec2(.032,-.11));
        float chop = field(q*vec2(.51,1.48)+time*vec2(-.06,-.36));
        float wave = .58*pool+.42*chop+.075*swell;
        float aa = clamp(fwidth(wave)*.72,.014,.11);
        float shallow = 1.-smoothstep(1.,15.,reach+3.*swell+2.*crossSea);
        vec3 col = mix(vec3(.075,.32,.56),vec3(.06,.64,.69),shallow);
        col += vec3(.035,.12,.105)*smoothstep(.36-aa,.36+aa,wave);
        col += vec3(.075,.075,.06)*smoothstep(.59-aa,.59+aa,wave);
        col = mix(col,vec3(.93,.66,.66),horizon*.83);

        // Broken caps along the lit face of a swell, with a softer band below.
        float ridge = chop+.18*pool+.09*crossSea;
        float width = clamp(fwidth(ridge),.018,.13);
        float lit = smoothstep(.56,.83,pool)*fine;
        float cap = smoothstep(.82-width,.82+width,ridge)*lit;
        float lip = (1.-smoothstep(.025,.045+width,abs(ridge-.83)))*lit;
        col = mix(col,vec3(.53,.92,.91),.74*cap);
        col = mix(col,vec3(.92,1.,.98),.81*lip);

        // Reflections break into warm ribbons underneath the sun and pier.
        float sun = length(normalize(d.xz)-normalize(vec2(-1.,.428)));
        float drift = .44*swell+.29*crossSea;
        float pier = (1.-smoothstep(3.,8.,abs(p.y+7.+drift-(p.x-25.)*.24))) * smoothstep(16.,23.,p.x);
        float light = (1.-smoothstep(.08,1.6,abs(p.y+10.+drift-(-p.x-35.)*.3))) * smoothstep(19.,33.,-p.x);
        float glow = min(1.,exp(-sun*5.)+pier*.45+light);
        float glint = smoothstep(.71-width,.71+width,ridge)*fine;
        col = mix(col,vec3(1.,.77,.62),glow*(.34+.61*glint));
        // A broken reflection widens under the pier, with a narrow
        // sunward streak and a dark wake at the waterline of each boat.
        float quay = smoothstep(20.,23.7,p.x+drift)*(.55+.45*smoothstep(.1,2.,-p.y));
        col *= 1.-.47*quay;
        col = mix(col,vec3(1.,.72,.45),quay*.7*glint);
        vec2 mooring = p.x>0.?vec2(20.6,14.1):vec2(-38.,9.);
        vec2 hull = p - mooring;
        float wake=length(vec2(hull.x+.34*drift,hull.y*.36));
        col *= .55+.45*smoothstep(.1,2.1,wake);
        col += .27*(1.-smoothstep(.08,.34,abs(wake-1.08)))*chop;

        // A scalloped wash pulls away from the deck and curls round the piles.
        float post = min(length(vec2(p.x-4.2*round(p.x/4.2),edge.y))+max(edge.x,0.),
                         length(vec2(edge.x,p.y-4.*round(p.y/4.)))+max(edge.y,0.));
        float front = min(reach-.16,post-.46)-.32*chop-.13*swell;
        float wash = abs(front-.14*sin(2.*time+pool*5.));
        float feather = clamp(fwidth(front),.025,.18);
        col *= .54+.46*smoothstep(.1,2.8,reach);
        col = mix(col,vec3(.45,.9,.86),.42*(1.-smoothstep(.08,.45,wash)));
        col = mix(col,vec3(.9,1.,.97),(1.-smoothstep(.05,.09+feather,wash))*smoothstep(.12,.48,chop));
        gl_FragColor = vec4(col,1.);
        #include <fog_fragment>
        #ifdef USE_FOG
          // Warm light scattered in the haze still follows the sunset and swell.
          gl_FragColor.rgb += fogFactor * (vec3(.17,.11,.038)*exp(-sun*5.)
            + vec3(.039,.054,.071)*(wave-.47));
        #endif
      }`,
  }));
  sea.name = 'City ocean';
  sea.position.y = -1.4;
  sea.rotation.x = -Math.PI / 2;
  sea.renderOrder = 6;
  b.stage.add(sea);

  // The midway meets the town deck at the east end. The lighthouse
  // stays anchored to its rocks independently at the seaward end.
  const wharf = new Group();
  wharf.name = 'Town stalls';
  wharf.position.set(-5.8,-.087,4.62);
  wharf.scale.set(.625,.68,.64);
  b.stage.add(wharf);
  const midway = new Scenery(wharf,b.clock,b.haze);
  shoreStalls(midway);
  midway.finish();
  const rocks = new Group();
  rocks.name = 'Lighthouse';
  rocks.position.set(0,-.448,4.62);
  rocks.scale.copy(wharf.scale);
  b.stage.add(rocks);
  const point = new Scenery(rocks,b.clock,b.haze);
  beacon(point);
  point.finish();
  launches(b);
}

function shoreStalls(b:Scenery) {
  const iron = 0x453b52, cream = 0xffdf93, cherry = 0xc84d52;
  b.put(51, -.11, -36.4, 8, .54, 39.2, 0x785255);
  for (let z = -55; z <= -17; z += 2) {
    for (const x of [47.3,54.7]) b.put(x,-.94,z,.32,1.9,.32,iron);
    b.put(47.2,.62,z,.08,1.05,.08,iron);
    b.put(47.2,1.15,z,.13,.12,.13,cream);
    b.beam(47.3,-1.48,z,47.3,-.2,z+2,.14,iron);
  }
  b.put(47.2,1.02,-36.4,.09,.09,39.2,iron);
  for (const [z,h,paint] of [[-49,2.8,cherry],[-43.7,2.3,0x367d81],[-35,3.1,0xa46675],[-29.5,2.1,0xbb653f]]) {
    b.put(50,.16+h*.5,z,4,h,4.6,paint);
    b.put(47.97,h*.59,z,.08,h*.46,3.5,0xffbb62);
    b.put(47.87,h*.36,z,.38,.13,3.9,iron);
    for (const k of [-1,1]) b.put(47.84,h*.58,z+k*.75,.12,h*.46,.09,iron);
    for(let i=0; i<10; i++) b.put(49.7,h+.27,z-2.25+i*.5,5,.27,.5,i%2 ? paint : 0xe4bd98);
  }

  const bulbs:number[]=[];
  for(let i=-54;i<=-17;i+=2){
    b.put(47.16,1.29,i,.13,.21,.13,0xffe8ae);
    bulbs.push(47.16,1.29,i);
  }
  lamps(b,bulbs,.75);
}

function beacon(b:Scenery) {
  const iron = 0x453b52, cream = 0xffdf93, cherry = 0xc84d52;
  for(let i=0;i<62;i++) {
    const size = 1.5+b.random()*2.6;
    b.put(-56+b.random()*4,-1.38+b.random()*.45,-24-i*.6,size,size*.81,2.7,
      i%3 ? 0x51465e : 0x726071,'rock',yaw(b.random()*3));
  }
  b.put(-56,-.76,-23,3.5,1.61,3.5,0x574861,'round');
  for(let i=0;i<5;i++) {
    const w = 2.9-i*.27;
    b.put(-56,.43+i*.88,-23,w,.9,w,i%2 ? cherry : 0xe0c0a6,'round');
  }
  b.put(-56,4.47,-23,2.55,.24,2.55,iron,'round');
  b.put(-56,5.03,-23,1.39,.92,1.39,cream,'round');
  b.put(-56,5.88,-23,2.2,.86,2.2,cherry,'cone');
  for(const d of [-.63,.63]) b.put(-55.74,5.03,-23+d,.084,.91,.084,iron);
  for(const y of [1.54,3.19]) b.put(-54.75-.33*(y-1.54),y,-23,.26,.39,.28,iron);
  lamps(b, [-55.32,5.03,-22.74], 3.6);
}

function launches(b:Scenery) {
  // The two low launches break up the skyline of the sailboats. Keep each
  // hull, cabin and rig on the same heading, including the oblique views.
  const iron = 0x453b52, cream = 0xffdf93;
  const boats = new Scenery(b.stage,b.clock,b.haze);
  const sails: number[] = [], colors: number[] = [];
  for (const [x,z,h,heading,paint,launch] of [
    [20.6,14.1,4.3,1.28,0xd65340,false], [-38,9,4.9,-1.88,0x26848a,true],
    [-47,23,5.6,1.95,0xda724f,false], [5,-41,4.1,-1.23,0x477892,false],
    [-11,-23,4.2,.31,0xc65949,true], [14,-28,4.9,2.68,0x278a92,false],
  ] as const) {
    const rot = yaw(-heading), dx = Math.cos(heading), dz = Math.sin(heading);
    const y = -.89, canvas = 0xffe2b5;
    boats.put(x,-1.36,z,h*1.28,1.02,1.62,iron,'rock',rot);
    boats.put(x,-1.07,z,h*.97,.22,1.25,paint,'box',rot);
    boats.put(x,-.936,z,h*.99,.09,1.28,canvas,'box',rot);
    if (launch) {
      boats.put(x,y+.29,z,h*.45,.61,1.09,canvas,'box',rot);
      boats.put(x,y+.77,z,h*.38,.43,1.02,0x39465b,'box',rot);
      boats.put(x,y+1.03,z,h*.53,.13,1.28,paint,'box',rot);
      boats.put(x,y+1.49,z,.061,.85,.061,iron);
      boats.put(x,y+1.94,z,.14,.13,.14,cream);
      continue;
    }
    boats.put(x,y+h*.5,z,.063,h,.063,iron);
    const triangle = (color: number, ...vertices: number[]) => {
      const tint = new Color(color);
      for (let i=0; i<vertices.length; i+=2) {
        sails.push(x+dx*vertices[i],y+vertices[i+1],z+dz*vertices[i]);
        colors.push(tint.r,tint.g,tint.b);
      }
    };
    const w = h*.43, top = h*.94;
    // A narrow coloured panel along the boom and a separate, shorter jib.
    triangle(canvas, .025,top, w*.89,.65, .025,.65);
    triangle(paint, .025,.65, w*.89,.65, w,.28);
    triangle(paint, .025,.65, w,.28, .025,.28);
    if (h>4.2) triangle(0xf2b98e, -.025,h*.77, -w*.72,.29, -.025,.18);
    triangle(paint, 0,h, -.54,h-.08, 0,h-.2);
  }
  const bob = 'p.y += .078*sin(time*1.25+p.x*.5+p.z*.23);';
  boats.finish(bob);
  const canvas = new BufferGeometry();
  canvas.setAttribute('position',new Float32BufferAttribute(sails,3));
  canvas.setAttribute('color',new Float32BufferAttribute(colors,3));
  const rig = new Mesh(canvas,new ShaderMaterial({
    fog: true, uniforms: { ...UniformsUtils.clone(UniformsLib.fog), time: b.clock },
    side: DoubleSide, vertexColors: true, clipping: true,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      #include <fog_pars_vertex>
      varying vec3 cloth;
      uniform float time;
      void main() {
        cloth = color;
        vec3 p = position;
        ${bob}
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        #include <fog_vertex>
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      #include <fog_pars_fragment>
      varying vec3 cloth;
      void main() {
        #include <clipping_planes_fragment>
        gl_FragColor = vec4(cloth,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
  rig.name = 'City sails';
  b.stage.add(rig);
}

// Fold around the four lanterns at x = ±4 and ±12. Evaluate the same falloff
// on the paving, the raked gravel and the faces of the surrounding planting.
const gardenPool = `
  vec2 lanternDelta = vec2(abs(abs(p.x)-8.)-4.,p.y-11.46);
  float lanternLight = 1./(1.+1.45*dot(lanternDelta,lanternDelta));
`;
const gardenSpill = `
  if (p.z > 9. && p.y < 3.) {
    vec3 toLight = vec3(sign(p.x)*(abs(p.x)<8. ? 4. : 12.),1.22,11.46)-p;
    float d2 = dot(toLight,toLight);
    float facing = max(0.,dot(n,toLight)*inversesqrt(.01+d2));
    surface += vec3(.48,.183,.045)*(.24+.76*facing)*(1.-lit)/(1.+1.45*d2);
  }
`;

// A shallow dry stream winds between the clipped moss banks. Bake contact
// shadows into its grid once, so even the smallest rocks can sit in shade
// without joining the arena's dynamic shadow pass.
function garden(b: Scenery, lights: number[]) {
  const bed = new PlaneGeometry(45, 12.5, 90, 25);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, .018, 16.75);
  const points = bed.attributes.position;
  const occlusion = new Float32Array(points.count);
  function shadow(x: number, z: number, rx: number, rz: number) {
    const u = (x + 22.5) * 2, v = (z - 10.5) * 2;
    for (let j = Math.max(0, Math.floor(v - rz*2)); j <= Math.min(25, v + rz*2); j++) {
      for (let i = Math.max(0, Math.floor(u - rx*2)); i <= Math.min(90, u + rx*2); i++) {
        const a = Math.max(0, 1 - ((i-u)/(rx*2))**2 - ((j-v)/(rz*2))**2);
        const index = j*91 + i;
        occlusion[index] = Math.max(occlusion[index], a*a);
      }
    }
  }
  const stream = (x: number) => 14.4 + 1.14*Math.sin(.39*x) + .35*Math.sin(.93*x);
  const bank = new Float32Array(points.count);
  for (let i = 0; i < points.count; i++) bank[i] = points.getZ(i) - stream(points.getX(i));
  bed.setAttribute('bank', new Float32BufferAttribute(bank, 1));

  // Granite edging and the inset gravel channel between the path and moss.
  // Keep both front faces inside the broadcast cut at z=10.70. A face
  // on the plane flips between visible and clipped as the camera pans.
  const curbZ = 10.46;
  b.put(0,.035,curbZ + .01,34,.11,.38,0x403343);
  for (let i = 0; i < 32; i++) {
    b.put((i-15.5)*1.05,.09,curbZ,1.035,.15,.32,i%3 ? 0x90788a : 0xa18a92);
  }

  const moss = [0x466553,0x67805a,0x537662,0x748d62];
  const slate = [0x645968,0x837582,0x534e62,0x776874];
  function mound(x: number, z: number, w: number, h: number, d: number, color: number) {
    // Move stones clear of the full width of the two gate approaches.
    const radius = Math.max(w,d)*.5;
    if (Math.abs(x)+radius>13.6 && Math.abs(z-15.8)<1.75+radius)
      z = 15.8 + (z<15.8 ? -1 : 1)*(1.75+radius);
    // The lowest ring of vertices is always buried, even on the small stones.
    b.put(x,.018+.23*h,z,w,h,d,color,'rock',yaw(b.random()*Math.PI));
    shadow(x+.07*h,z-.06*h,w*.88+.35,d*.88+.35);
  }
  function cluster(x: number, z: number, size: number) {
    mound(x,z,1.85*size,1.09*size,1.62*size,slate[Math.floor(b.random()*4)]);
    for (let k=0; k<6; k++) {
      const a = k*1.047+b.random()*.51;
      const w = (.55+b.random()*.72)*size;
      const px = x+Math.cos(a)*size, pz = z+Math.sin(a)*size*.73;
      mound(px,pz,w,w*(k%3 ? .54 : .86),w*.92,(k%3 ? moss : slate)[Math.floor(b.random()*4)]);
    }
  }
  for (let i=0; i<14; i++) {
    const x = -15.3+i*2.34+b.random()*.6;
    cluster(x,stream(x)+2.28,1.24+b.random()*.53);
    // Leave pockets of open sand between isolated stones on the inner bank.
    if (i%3 !== 1) cluster(x,Math.max(12.54,stream(x)-1.78),.72+b.random()*.42);
  }
  for (let i=0; i<56; i++) {
    const x = -16.5+i*.6, w = .34+b.random()*.72;
    mound(x,11.12+b.random()*.41,w,w*.48,w*.85,i%4 ? moss[i%4] : slate[i%3]);
    if ([1,7,12,15,22,26,33,39,42,48,54].includes(i)) {
      // Flowering azaleas, in intermittent drifts rather than a solid hedge.
      mound(x,11.95,1.54,.89,1.19,0x40594f);
      for (let k=0; k<8; k++) {
        const a = k*2.4, r = .16+.045*k;
        b.put(x+Math.cos(a)*r,.65-r*.44,11.95+Math.sin(a)*r*.76,
          .38,.24,.32,[0xdb788a,0xf5a4ac,0xac4769][k%3],'rock',yaw(a));
      }
    }
  }

  // Crooked, cloud-pruned pines frame the torii without filling their openings.
  for (const [x,z,h,lean] of [[-19.9,20,5.3,1],[-12.5,19.4,4.1,-1],
    [-6,20.8,4.8,1],[3.5,20.6,4.2,-1],[11.8,19.1,4.7,1],[20.2,19.9,5.5,-1]]) {
    cluster(x,z,1.44);
    const bark = 0x49313c;
    b.beam(x,0,z,x+lean*.58,h*.51,z,.34,bark);
    b.beam(x+lean*.58,h*.51,z,x-lean*.25,h,z+.21,.23,bark);
    for (let j=0; j<4; j++) {
      const y = h*(.48+j*.165), dx = lean*(j%2 ? -1 : 1)*(1.85-j*.43);
      const px = x+dx, pz = z+Math.sin(4*j)*.79;
      b.beam(x+lean*(.58-j*.27),y-.16,z+j*.065,px,y+.27,pz,.15,bark);
      for (let k=0; k<5; k++) {
        const a = k*2.4, r = .26*k;
        b.put(px+Math.cos(a)*r,y+.52-r*.19,pz+Math.sin(a)*r*.64,
          2-r*.42,.88-r*.28,1.64,[0x527561,0x466556,0x385553,0x355052,0x294248][k],'rock',yaw(a));
      }
    }
  }
  for (const sign of [-1,1]) {
    for (const x of [16.8,20.7]) {
      cluster(x*sign,12.29,.97);
      cluster(x*sign,19.18,1.03);
    }
    for (let i=0; i<6; i++) b.put(sign*(14.45+i*1.53),.204,15.8,1.49,.06,3.34,0x93808a);
  }

  // Low stone lanterns with a flared roof, corner mullions and a warm paper core.
  for (const x of [-12,-4,4,12]) {
    const z = 11.46, stone = 0x96818a, tile = 0x403549;
    shadow(x,z,1.16,1.13);
    b.put(x,.15,z,.92,.29,.92,0x756171);
    b.put(x,.36,z,.67,.16,.67,stone);
    b.put(x,.63,z,.39,.44,.39,stone);
    b.put(x,.88,z,.85,.14,.85,0xc19684);
    b.put(x,1.22,z,.55,.56,.55,0xffce78);
    for (const dx of [-.28,.28]) for (const dz of [-.28,.28])
      b.put(x+dx,1.22,z+dz,.06,.58,.06,0x77525a);
    b.put(x,1.55,z,1.02,.13,1.02,tile);
    b.put(x,1.76,z,1.23,.39,1.23,0x605166,'cone');
    b.put(x,2,z,.23,.29,.23,stone,'rock');
    lights.push(x,1.22,z);
  }
  bed.setAttribute('occlusion', new Float32BufferAttribute(occlusion, 1));
  const ground = new Mesh(bed, new ShaderMaterial({
    clipping: true,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute float bank, occlusion;
      varying vec4 gardenPoint;
      void main() {
        gardenPoint = vec4(position.xz,bank,occlusion);
        vec4 mvPosition = modelViewMatrix*vec4(position,1.);
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix*mvPosition;
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec4 gardenPoint;
      ${noise}
      void main() {
        #include <clipping_planes_fragment>
        vec2 p = gardenPoint.xy;
        float grain = field(p*4.)-.5;
        float bank = abs(gardenPoint.z);
        float rake = cos(bank*33.)*(1.-smoothstep(.04,.13,fwidth(bank)));
        vec3 sand = vec3(.42,.326,.305)*(.93+.22*grain+.08*rake);
        vec3 moss = mix(vec3(.036,.062,.067),vec3(.13,.18,.092),field(p*.86));
        vec3 col = mix(sand,moss,smoothstep(.72,1.28,bank+.34*grain));
        col *= 1.-.7*smoothstep(17.,23.,p.y);
        ${gardenPool}
        col += vec3(.55,.226,.064)*lanternLight;
        col *= (1.-.79*gardenPoint.w)*smoothstep(10.42,10.88,p.y);
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  ground.name = 'Dry garden';
  b.stage.add(ground);
}

function temple(root: Object3D, b: Scenery) {
  detailMatsuri(b.stage,b.clock);
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const m = node.material;
    // Replace the flat cards and their trunks as a unit. The original
    // windblown petals remain on their own simulation clock below.
    if (['Pine','Bloom','Blush','Sakura','Bark','Petal'].includes(m.name)) node.visible = false;
    if (m.name === 'Shoji') {
      shade(m,b.clock,`
        float along = abs(localPoint.x)>16. && localPoint.z>-14. ? localPoint.z : localPoint.x;
        vec2 delta = vec2(sin(along*1.5708),localPoint.y-2.45);
        float glow = .9/(1.+dot(delta,delta));
        totalEmissiveRadiance = vec3(.21,.063,.048)+vec3(1.2,.56,.16)*glow;
        diffuseColor.rgb *= .37;
      `);
    }
    if (m.name === 'Paper') m.emissive.setRGB(1.6,.72,.23);
    if (m.name === 'Paving' || m.name === 'Stone' || m.name === 'Wood') {
      shade(m,b.clock,`
        vec2 p = localPoint.xz;
        vec2 end = vec2(abs(p.x)-15.2,abs(p.y)-4.);
        vec2 side = vec2(p.x-7.*round(p.x/7.),p.y+10.);
        float r2 = min(dot(end,end),dot(side,side));
        float pool = 1./(1.+.59*r2);
        float wash = exp(-.86*min(abs(abs(p.x)-17.4),abs(p.y+15.9)));
        diffuseColor.rgb *= .62+.28*pool;
        totalEmissiveRadiance += vec3(.51,.182,.054)*(pool+.47*wash);
        ${gardenPool}
        totalEmissiveRadiance += vec3(.94,.37,.104)*lanternLight;
      `);
    }
    if (m.name === 'Drift') {
      shade(m,b.clock,'totalEmissiveRadiance += vec3(.38,.125,.18);',`
        // The GLB stores each petal as four consecutive indexed vertices.
        float phase = float(gl_VertexID / 4)*2.4;
        transformed.y = .13+mod(phase-outdoorTime*(.59+.14*sin(phase)),8.)
          + (float(gl_VertexID % 4)<2. ? .039 : 0.);
        transformed.xz += vec2(.72*sin(outdoorTime+phase),.37*cos(outdoorTime*1.6+phase));
      `);
    }
  });
  const lights = [-13.8,1.98,-10, -7,1.98,-10, 0,1.98,-10.42, 7,1.98,-10, 13.8,1.98,-10];
  const gold = 0xffbe5e, red = 0xb53b2f, ink = 0x312136;
  for(const s of [-1,1]) {
    lights.push(s*15.2,1.98,4,s*15.2,1.98,-4);
    // Silk lanterns hang under the eaves at the ends of the gallery.
    for (const z of [-10,-6,6,10]) {
      const x = s*16.8;
      b.put(x,4.66,z,.04,.87,.04,ink);
      b.put(x,3.91,z,.55,.76,.55,0xff7440,'round');
      for(const y of [3.53,4.29]) b.put(x,y,z,.42,.093,.42,ink,'round');
      for(let j=-2;j<=2;j++) b.put(x,3.91+j*.128,z,.558,.018,.558,0xd04528,'round');
      b.put(x,3.35,z,.06,.26,.06,gold,'round');
      lights.push(x,3.91,z);
    }

    // The open corners beyond the stone terrace have their own shrine gates.
    const x = 18.6*s, z = 15.8;
    for (const k of [-1,1]) {
      b.put(x,2.31,z+k*1.85,.38,4.62,.38,red,'round');
      b.put(x,.46,z+k*1.85,.47,.94,.47,ink,'round');
      b.put(x,.12,z+k*1.85,.82,.26,.82,0x66536a);
      b.put(x,4.62,z+k*1.85,.59,.15,.59,gold);
      b.beam(x,4.79,z,x,4.91,z+2.47*k,.34,red);
      b.beam(x,4.91,z+2.47*k,x,5.09,z+3.29*k,.34,red);
      b.beam(x,5.02,z,x,5.14,z+2.47*k,.21,ink);
      b.beam(x,5.14,z+2.47*k,x,5.32,z+3.29*k,.21,ink);
    }
    b.put(x,3.84,z,.24,.24,5.2,red);
    b.put(x,4.28,z,.32,.76,.53,ink);
    b.put(x,.09,z,10,.23,3.5,0x6b576d);

    // Tiled boundary wall at the foot of the grove.
    b.put(s*22.7,.79,15.5,.45,1.71,15,0x9e7483);
    b.put(s*22.7,1.7,15.5,.95,.22,15.3,ink);
    for(let j=0;j<8;j++) b.put(s*22.7,.93,8.6+j*2,.63,2,.18,ink);
  }
  garden(b,lights);
  lamps(b,lights,1.48);

  // Replace the black pointed perimeter with overlapping cedar boughs.
  for(let i=0;i<134;i++) {
    const a = i*2.4, r = 33+b.random()*19;
    const x = Math.cos(a)*r, z = Math.sin(a)*r;
    const h = 6+b.random()*11;
    b.put(x,h*.36-1,z,.4,h*.8,.4,ink);
    for(let j=0;j<6;j++) {
      const w = (1-j*.116)*h*.48;
      b.put(x,h*(.24+j*.12),z,w,h*.39,w,[0x28273e,0x2f3147,0x3e3c53][i%3],'cone');
    }
  }
  b.put(0,-.62,0,110,.5,110,0x382e47);
}
