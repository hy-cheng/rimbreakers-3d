import { Color, Mesh, MeshStandardMaterial } from 'three';
import { entranceSide, gateX, gateZ, mouth } from './bowlCorners';

export type BowlId = 'finals' | 'gametime' | 'solstice';

// Trace a reflected view ray to the actual ring of overhead lights and LED
// rails. Broad lobes keep the lacquer legible without an extra scene render.
const varnish = (id: BowlId) => `
  vec2 p = bowlPosition;
  vec2 q = abs(p);
  vec2 viewSlope = (p - cameraPosition.xz) / max(.5, cameraPosition.y);
  vec2 direction = sign(viewSlope);
  vec2 invSlope = 1. / max(abs(viewSlope), vec2(.001));

  // Six fixtures at four-metre intervals. The short bank wraps the ends.
  vec2 lamps = abs(p + 10.97*viewSlope);
  vec2 pitch = abs(mod(lamps,4.)-2.);
  vec2 bars = (lamps.yx - vec2(8.,12.)) * vec2(.39,.31);
  vec2 lobe = exp(-bars*bars) * (1.-smoothstep(vec2(10.,6.),vec2(13.,9.),lamps));
  vec2 rows = lobe * (.69 + .31*exp(-pitch*pitch*.57));
  float banks = rows.x + rows.y;
  vec2 ribbon = (vec2(22.58,17.18)-p*direction)*invSlope;
  float height = min(ribbon.x,ribbon.y);
  vec2 mirror = abs(p + height*viewSlope);
  float along = ribbon.x < ribbon.y ? mirror.y : mirror.x;
  float aisle = .43 + .57*smoothstep(.05,1.43,abs(mod(along,5.4)-2.7));
  float rail = aisle * (1.-smoothstep(.22,3.35,abs(height-4.31)));
  // Shorter reflections from the press table, portals and padded rail.
  vec2 lower = (vec2(16.2,10.35)-p*direction)*invSlope;
  // Trace the illuminated header on the 45-degree entrance plane.
  vec2 side = vec2(direction.x,${entranceSide(id)}.);
  vec2 offset = vec2(${gateX},${gateZ}) - ${mouth} * .707107 - side*p;
  float gateHeight = (offset.x + offset.y) / max(.001,dot(side,viewSlope));
  float across = abs(offset.x - gateHeight*abs(viewSlope.x))*1.414214;
  float portal = (1.-smoothstep(.3,2.1,abs(gateHeight-2.72))) * (1.-smoothstep(1.3,3.2,across));
  float scorer = (1.-smoothstep(.1,2.5,abs(lower.y-.85))) * (.4+.6*aisle);
  // The lower row of glass and ramps reflects a broader band of sky
  // than the bright LED above it. Project bays rather than point glints.
  float start = min(lower.x,lower.y);
  vec2 ledRay = p + start*viewSlope;
  float facet = abs(mod((lower.x < lower.y ? ledRay.y : ledRay.x)+2.7,5.4)-2.7);
  float strip = 1.-smoothstep(.55,2.7,facet);
  float glass = (1.-smoothstep(.06,3.1,abs(start-2.15))) * (.41+.59*strip);
  float bounce = .085*rail + ${id==='finals' ? '.115*portal*step(0.,direction.x) + ' : ''}.067*scorer;
  float foot = length((q-vec2(13.38,0.))*vec2(.8,1.03));
  vec2 edgeLight = smoothstep(vec2(7.6,4.4),vec2(14.9,10.1),q);
  float apron = max(edgeLight.x,edgeLight.y);
  float falloff = 1. - .36*apron - .36*(1.-smoothstep(.25,1.45,foot));
  vec3 wash = mix(bowlLed,bowlSky,.29+.69*strip);
  vec3 light = vec3(.95,.95,1.13) * banks*.093 + wash * bounce + bowlSky*.136*glass;
  outgoingLight = finishColor * falloff + light * reflectivity;
  outgoingLight *= mix(vec3(.53,.58,.67),vec3(1.),getShadowMask());
`;

// The two exports have different maple scans. Use the boards' actual grain
// and seams, then glaze them to suit each venue's house lights.
const maple = (id: BowlId) => `
  float lumber = dot(diffuseColor.rgb,vec3(.23,.64,.13));
  float grain = clamp(lumber / ${id === 'solstice' ? '.284' : '.455'},.58,1.47);
  vec3 finishColor = bowlWood * mix(1.,grain,.55);
  float reflectivity = .71 + .27*grain;
`;

const paint = `
  vec3 finishColor = diffuseColor.rgb;
  float reflectivity = .55;
`;

const surround = `
  vec3 finishColor = vec3(.006,.01,.026) + bowlLed*.003;
  float reflectivity = .18;
`;

export function dressBowlFloor(mesh: Mesh, id: BowlId, light: Color): void {
  if (!(mesh.material instanceof MeshStandardMaterial)) return;
  const boards = mesh.material.name === 'SA_Maple';
  const key = mesh.name.startsWith('CourtGraphics') &&
    (mesh.material.name === 'Paint_Coral' || mesh.material.name === 'SA_Coral');
  const apron = mesh.name.startsWith('Apron') && mesh.material.name === 'SA_Ink';
  if (!boards && !key && !apron) return;
  // Ink is shared with the baskets. The Solstice paint has already been
  // isolated for the home colour, and the Finals key owns its dashed arc.
  const m = apron ? mesh.material.clone() : mesh.material;
  if (apron) mesh.material = m;
  const previous = m.onBeforeCompile;
  const finish = boards ? maple(id) : key ? paint : surround;
  const wood = new Color(id === 'finals' ? 0xdba175 : id === 'gametime' ? 0xd3b496 : 0xe8b27e);
  const sky = new Color(id === 'finals' ? 0x87adff : id === 'gametime' ? 0x65d1ff : 0xb369ff);
  m.toneMapped = false;
  m.customProgramCacheKey = () => id + ':bowl:' + m.name;
  m.onBeforeCompile = (shader, renderer) => {
    previous.call(m, shader, renderer);
    shader.uniforms.bowlLed = {value: light};
    shader.uniforms.bowlWood = {value: wood};
    shader.uniforms.bowlSky = {value: sky};
    const varying = 'varying vec2 bowlPosition;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      bowlPosition = (modelMatrix * vec4(position,1.)).xz;
    `);
    shader.fragmentShader = varying + 'uniform vec3 bowlLed, bowlWood, bowlSky;\n' + shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>', `
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
      `)
      .replace('#include <opaque_fragment>', `
        {
          ${finish}
          ${varnish(id)}
        }
        #include <opaque_fragment>
      `);
  };
}
