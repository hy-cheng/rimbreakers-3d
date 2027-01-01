import {
  Box3, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, MeshBasicMaterial, type Object3D, Sphere, SRGBColorSpace, Vector2, Vector4,
} from 'three';
import type { Fan } from './arenaFans';

const width = 80, height = 160, sole = 5, faces = 8, poses = 14;
const views = 8, resolution = .6;

// Each drawing projects the same pose around the shoe line. Positive depth
// points towards the court. Even the asymmetric poses have both profiles.
function paint(ctx: CanvasRenderingContext2D, face: number, pose: number, view: number) {
  const angle = view*Math.PI/4, front = Math.cos(angle), side = Math.sin(angle);
  const back = front < -.1, profile = Math.abs(side);
  const project = (x: number, z: number) => x*front+z*side;
  const seated = pose < 5, rising = pose === 10;
  const watch = pose === 1 || pose === 6, sad = pose === 4 || pose === 9;
  const clap = pose === 2 || pose === 3 || pose === 7 || pose === 8;
  const hip = seated ? 26 : rising ? 40 : 55;
  const hipZ = seated ? -17 : rising ? -9 : 0;
  const shoulder = hip + (sad ? 26 : rising ? 31 : watch ? 33 : 35);
  const shoulderZ = hipZ + (sad ? 12 : rising ? 11 : watch ? 7 : seated ? 3 : 0);
  const headZ = shoulderZ + (sad ? 8 : watch ? 4 : 2);
  const lean = (face % 3 - 1) * 1.6 + (sad ? 2 : watch ? 1.6 : pose === 13 ? -1.5 : 0);
  const span = [12,10,13,11,10,13,11,12][face];
  const wide = span >= 12;
  const seat = project(0,hipZ), chest = project(lean,shoulderZ);
  const head = project(lean+(watch ? 1.8 : sad ? 2.5 : 0),headZ);
  const far = side > 0 ? 1 : -1;
  const pants = '#232323', hair = '#282828', skin = '#404040';
  function oval(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fill();
  }
  function line(x: number, y: number, u: number, v: number, size: number, color: string) {
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  function taper(x: number, y: number, u: number, v: number, a: number, b: number, color: string) {
    const length = Math.hypot(u-x,v-y);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(v-y,u-x));
    ctx.beginPath();
    ctx.arc(0,0,a,Math.PI*.5,Math.PI*1.5);
    ctx.arc(length,0,b,-Math.PI*.5,Math.PI*.5);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  for (const s of [far,-far]) {
    ctx.save();
    const stance = 8 + face % 4 + (s > 0 ? 1.5 : 0);
    const stagger = s*(1.4+face%3);
    const ankle = project(s*stance,stagger);
    const knee = project(s*(seated ? stance+2 : rising ? stance : stance-1.6),
      stagger+(seated ? 3 : rising ? 6 : 1));
    taper(project(s*5,hipZ),hip,knee,28,wide ? 7 : 5.8,wide ? 5.4 : 4.6,pants);
    taper(knee,27,ankle,5,wide ? 5 : 4.4,wide ? 3.8 : 3.3,pants);
    if (seated) oval(knee,27,wide ? 5.5 : 4.8,6,'#303030');
    ctx.translate(ankle,0);
    const toe = project(s*3,10);
    ctx.scale(Math.sign(toe) || 1,1);
    ctx.fillStyle = '#1a1a1a';
    const end = 4+Math.abs(toe);
    ctx.beginPath();
    ctx.moveTo(-4,0);
    ctx.lineTo(-4,6);
    ctx.quadraticCurveTo(0,9,4,6);
    ctx.lineTo(end,3);
    ctx.quadraticCurveTo(end+2,2,end+1,0);
    ctx.fill();
    if (back) line(-3,3,3,3,1.8,'#393939');
    ctx.restore();
  }
  // On a rear view, the shirt and shoulders hide hands held in front.
  if (front < .5) arm(far);
  if (back) arm(-far);
  const tee = ctx.createLinearGradient(0,hip-6,0,shoulder+4);
  tee.addColorStop(0,'#2c2c2c');
  tee.addColorStop(1,wide ? '#555555' : '#494949');
  ctx.fillStyle = tee;
  ctx.beginPath();
  const hem = hip-(wide ? 6 : 3);
  const breadth = span-profile*profile*2.5;
  ctx.moveTo(seat-breadth,hem);
  ctx.quadraticCurveTo(seat-breadth+2,hip+14,chest-breadth-2,shoulder-2);
  ctx.quadraticCurveTo(chest-breadth,shoulder+3,chest,shoulder+6);
  ctx.quadraticCurveTo(chest+breadth,shoulder+3,chest+breadth+2,shoulder-2);
  ctx.quadraticCurveTo(seat+breadth-2,hip+14,seat+breadth,hem+1);
  ctx.quadraticCurveTo(seat,hem-3,seat-breadth,hem);
  ctx.fill();
  line(chest,shoulder+3,head,shoulder+9,wide ? 8 : 6,back ? hair : skin);
  if (back) {
    line(chest-5,shoulder+1,chest+5,shoulder+1,3,'#737373');
    if (face === 7) oval(chest,shoulder-3,9,9,'#353535');
  }
  ctx.save();
  ctx.translate(head,shoulder+(sad ? 8 : 13));
  if (side < 0) ctx.scale(-1,1);
  ctx.rotate(-profile*(sad ? .68 : watch ? .21 : .02));
  taper(0,2,profile*2.5,-4,6.6,4.6,back ? hair : skin);
  if (!back && profile > .5) {
    // The brow, projecting nose and chin point in the same direction as
    // the knee and toe, including when viewed from the opposite sideline.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(2,6);
    ctx.lineTo(7,3);
    ctx.lineTo(7+profile*3,-1);
    ctx.lineTo(7,-2);
    ctx.lineTo(6,-7);
    ctx.lineTo(2,-8);
    ctx.fill();
  }
  // Short crop, high knot, curls, ponytail, bob, cap, fade and hood.
  if (face === 1) oval(-profile*5,9,4.9,4.5,hair);
  if (face === 2) {
    for (const [x,y] of [[-6,2],[-4,6],[1,7],[5,5],[6,2]]) oval(x,y,4.3,4.3,hair);
  }
  if (face === 3) taper(-profile*7,4,-profile*13,-12,4,2,hair);
  if (face === 4 || face === 7) oval(-2*profile,0,face === 4 ? 9 : 10,11,hair);
  if (face === 5) line(-6,4,7+profile*7,2,3,hair);
  if (face === 6) line(-4,7,4,7,5,hair);
  oval(-profile,4,7.1,5.4,hair);
  if (back) oval(-profile,0,7.6,8.4,hair);
  else {
    if (face === 4 || face === 7) oval(3*profile,-2,5.7,6,skin);
    if (profile > .5) oval(-4,1,4,5.5,hair);
    oval(-5.6+profile*4,0,1.8,2.2,skin);
  }
  ctx.restore();
  if (front >= .5) arm(far);
  if (!back) arm(-far);

  function arm(s: number) {
    const x = project(lean+s*span,shoulderZ), y = shoulder;
    let ex = x+project(s*4,-1), ey = y-17, wx = x+project(s*2,5), wy = hip+3;
    if (sad) {
      // Some just fold over their knees, others bury their face in their hands.
      if (face%3 === 0 || (s === 1 && face !== 1 && face !== 5)) {
        ex = chest+project(s*17,12); ey = y-5; wx = head+project(s*6,5); wy = y+12;
      } else {
        ex += side*8; wx = chest+project(s*3,13); wy = hip+1;
      }
    } else if (clap || rising) {
      ex = x+project(s*4,9); ey = y-12;
      wx = chest+project(s*(pose === 3 || pose === 8 ? 2 : 11),18); wy = y+2;
    } else if (pose >= 11) {
      const pump = pose === 11 || (pose === 13 && (s < 0 || face%3 === 0));
      ex = x+project(s*(pump ? 10 : 5+face%3*2),pump ? 10 : 6+s*4); ey = y+(pump ? 3 : 15);
      wx = ex+project(s*(pump ? -2 : face%3*4-2),4+s*3); wy = ey+(pump ? 15 : 17);
      if (pose === 13 && s < 0 && face%2) {
        ex = x+project(-6,9); ey = y-10; wx = chest+project(-7,13); wy = y;
      }
    } else if (seated || watch || (face%3 === 1 && s < 0)) {
      ex += side*6; wx = project(lean+s*(watch ? 2 : 8),seated ? 5 : 13);
      wy = seated ? hip+6 : hip+14;
    }
    taper(x,y,ex,ey,wide ? 4.6 : 4,wide ? 3.5 : 3,skin);
    if (face !== 1 && face !== 6) line(x,y,(x+ex)*.5,(y+ey)*.5,wide ? 10 : 8.5,'#4c4c4c');
    taper(ex,ey,wx,wy,wide ? 3.6 : 3.2,wide ? 2.4 : 2.1,'#505050');
    const up = wy > ey;
    oval(wx,wy+(up ? 2.6 : -2),3.4,4.7,'#474747');
    if (pose === 12 && face%2) {
      for (const i of [-1,0,1]) line(wx+i*2,wy+4,wx+i*3,wy+9-Math.abs(i),1.8,'#464646');
    }
  }
}

// Four columns and two rows of views for each pose. Bake the shoulder
// light once across the whole sheet, keeping the internal joints clean.
function drawSheet() {
  const sheet = document.createElement('canvas');
  sheet.width = width*poses*4*resolution;
  sheet.height = height*faces*2*resolution;
  const ctx = sheet.getContext('2d')!;
  ctx.lineCap = 'round';
  for (let face = 0; face < faces; face++) for (let pose = 0; pose < poses; pose++) {
    for (let view = 0; view < views; view++) {
      const x = (4*pose+view%4+.5)*width;
      const y = (2*(faces-face)-Math.floor(view/4))*height-sole;
      ctx.setTransform(resolution,0,0,-resolution,x*resolution,y*resolution);
      paint(ctx,face,pose,view);
    }
  }
  ctx.resetTransform();
  const edge = document.createElement('canvas');
  edge.width = sheet.width;
  edge.height = sheet.height;
  const mask = edge.getContext('2d')!;
  mask.drawImage(sheet,0,0);
  mask.globalCompositeOperation = 'destination-out';
  mask.drawImage(sheet,.75,1.25);
  mask.globalCompositeOperation = 'source-in';
  const rim = mask.createLinearGradient(0,edge.height,0,0);
  for (let row = 0; row < 2*faces; row++) {
    rim.addColorStop(row/(2*faces),'#313131');
    rim.addColorStop((row+.52)/(2*faces),'#949494');
    rim.addColorStop((row+.87)/(2*faces),'#aeaeae');
  }
  mask.fillStyle = rim;
  mask.fillRect(0,0,edge.width,edge.height);
  ctx.drawImage(edge,0,0);
  // A narrow coverage ramp lets the alpha cutout travel between views
  // without switching an entire arm on one frame. Keep the ink sharp.
  mask.globalCompositeOperation = 'copy';
  mask.filter = 'blur(1px)';
  mask.drawImage(sheet,0,0);
  mask.filter = 'none';
  mask.globalCompositeOperation = 'source-atop';
  mask.drawImage(sheet,0,0);
  return edge;
}

// Only the neutral artwork is common to venues. The scene still owns and
// disposes its own texture, material and home-colour instance attributes.
let artwork: HTMLCanvasElement | undefined;
function crowdMaterial(state: Vector4, map: CanvasTexture, response: Vector2) {
  map.colorSpace = SRGBColorSpace;
  const material = new MeshBasicMaterial({
    map, side: DoubleSide, alphaTest: .38, toneMapped: false, vertexColors: true,
  });
  material.customProgramCacheKey = () => 'fan-silhouettes-inward';
  material.onBeforeCompile = shader => {
    shader.uniforms.crowd = {value: state};
    shader.uniforms.response = {value: response};
    const view = 'varying vec3 nextView;\n';
    shader.vertexShader = `
      ${view}
      uniform vec4 crowd;
      uniform vec2 response;
      attribute vec4 feet, facing, variety;
      const float sides[9] = float[9](0.,.707107,1.,.707107,0.,-.707107,-1.,-.707107,0.);
      vec2 tile(vec2 base, float angle, vec2 pixel) {
        float slot = mod(angle,8.);
        vec2 cell = base*vec2(4.,2.) + vec2(mod(slot,4.),floor(slot*.25));
        return (cell + vec2(.5 + pixel.x/${width}.,(pixel.y+${sole}.)/${height}.))
          / vec2(${poses*4}.,${faces*2}.);
      }
    ` + shader.vertexShader.replace('#include <uv_vertex>', '').replace('#include <begin_vertex>', `
      // The first two sets of five poses are seated and standing versions
      // of watching, leaning in, a two-frame clap and a bowed head.
      float phase = floor(mod(crowd.x + variety.x + .5, variety.y));
      float pose = facing.w + step(.56*variety.y,phase);
      if (phase < 5. && crowd.z < .2) pose = facing.w + 2. + mod(phase,2.);
      // Even a dejected supporter occasionally looks back up at the play.
      if (variety.z < crowd.z && phase > 9.) pose = facing.w + 4.;

      // A different subset answers each dunk. Read the same sequence
      // backwards as the cheer fades, landing back in the original seat.
      float delay = fract(variety.w + crowd.w*.618);
      float drive = crowd.y - delay*.74;
      // A three gets a scattered standing clap. Late ties and lead changes
      // bring the entire section up, including fans of the visiting side.
      if (response.x > 0.) {
        float seat = fract(variety.w + response.y);
        bool allUp = response.x == 1.;
        float lift = crowd.y / (allUp ? 1. : .30) - .24*fract(7.*seat);
        if (seat < response.x && lift > .14) {
          if (lift < .47 && facing.w == 0.) pose = 10.;
          else if (!allUp) pose = 7. + mod(phase,2.);
          else if (lift < .61) pose = 11.;
          else pose = 12. + mod(floor((crowd.x+variety.x)*.5),2.);
        }
      } else if (drive > .16 && delay < .94) {
        if (crowd.y < .48 || drive < .31) pose = facing.w == 0. ? 10. : 7.;
        else if (drive < .48) pose = 11.;
        else pose = 12. + mod(floor((crowd.x+variety.x)*.5),2.);
      }
      // Negative reaction seeds reserve the neutral pose for distant bystanders.
      if (variety.w < 0.) pose = facing.w;
      // The seat's forward vector stays in arena space. Project that axis
      // onto screen right to choose which profile the eye can actually see.
      vec3 eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
      vec2 ray = eye.xz - feet.xz;
      vec2 dir = dot(ray,ray) > .000001 ? normalize(ray) : facing.xy;
      vec2 right = vec2(dir.y,-dir.x);
      float front = dot(facing.xy,dir);
      float side = dot(facing.xy,right)*sign(feet.w);
      float angle = 2.*abs(side)/max(.001,abs(side)+abs(front));
      if (front < 0.) angle = 4.-angle;
      if (side < 0.) angle = 8.-angle;
      angle = mod(angle,8.);
      float a = floor(angle);

      // Match the shoe, hip, shoulder and crown lines between projections.
      // Raised arms converge in profile, so match their spread as well.
      bool seated = pose < 5.;
      bool rising = pose == 10.;
      vec2 lateral = vec2(sides[int(a)],sides[int(a)+1]);
      vec2 narrow = lateral*lateral;
      float y = 0., depth = 0.;
      vec2 width = 28. - 4.*narrow;
      if (position.y == 1.) {
        y = seated ? 28. : rising ? 40. : 55.;
        depth = seated ? -10. : rising ? -5. : 0.;
        width = pose == 9. ? vec2(31.) : 28. - 3.*narrow;
      } else if (position.y == 2.) {
        y = seated ? 58. : rising ? 71. : pose == 9. ? 80. : 90.;
        depth = seated ? (pose == 4. ? -2. : pose == 1. ? -9. : -11.)
          : pose == 9. ? 12. : pose == 6. ? 7. : rising ? 4. : 0.;
        width = pose == 9. || pose >= 11. ? vec2(34.) : 31. - 5.*narrow;
      } else if (position.y == 3.) {
        y = seated ? 92. : pose < 11. ? 122. : 136.;
        depth = seated ? (pose == 4. ? 3. : pose == 1. ? -6. : -12.)
          : pose == 9. ? 20. : pose == 6. ? 11. : rising ? 4. : pose >= 11. ? 10. : 0.;
        width = pose >= 11. ? 38. - 20.*narrow*narrow : vec2(24.);
      }
      width = min(width,38.-abs(depth*lateral));
      vec2 x = position.x*width + depth*lateral;
      vec2 base = vec2(pose,facing.z);
      vMapUv = tile(base,a,vec2(x.x,y));
      nextView = vec3(tile(base,a+1.,vec2(x.y,y)),smoothstep(.12,.88,fract(angle)));
      vec2 offset = right*(position.x*mix(width.x,width.y,fract(angle))+side*depth)*feet.w;
      vec3 transformed = feet.xyz + vec3(offset.x,y*abs(feet.w),offset.y);
    `);
    shader.fragmentShader = view + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 first = texture2D(map,vMapUv);
      vec4 second = texture2D(map,nextView.xy);
      diffuseColor *= mix(first,second,nextView.z);
    `);
  };
  return material;
}

const spill: Record<string,number> = {
  foundry: 0xd9544d, halo: 0x9a9b9c, pavilion: 0x4fbdab, floodlightpark: 0x9965eb,
  finals: 0x7897e4, gametime: 0x56b9ee, solstice: 0xb790ff, retrogym: 0xec9e91,
  underground: 0xbd87fc, trenchline: 0x93badd, sakura: 0xe08cbc, rooftop: 0xa38ee7,
  boardwalk: 0x77b9c7, streetcourt: 0x789daf, cage: 0x75b7db, projects: 0x9aabce,
};

export function createSilhouettes(id: string, homeColor?: number, singleTier = false, response = new Vector2()) {
  const state = new Vector4(0,0,0,0);
  const light = new Color(spill[id] ?? 0x7792c8);
  const home = new Color(homeColor ?? spill[id] ?? 0x7792c8);
  home.multiplyScalar(1/Math.max(.15,home.r,home.g,home.b));
  let material: MeshBasicMaterial | undefined;
  let atlas: CanvasTexture | undefined;

  function add(group: Object3D, fans: readonly Fan[], independentCut = false) {
    if (!fans.length) return;
    const geometry = new InstancedBufferGeometry();
    geometry.instanceCount = fans.length;
    geometry.setAttribute('position',new Float32BufferAttribute([
      -1,0,0, 1,0,0, -1,1,0, 1,1,0, -1,2,0, 1,2,0, -1,3,0, 1,3,0,
    ],3));
    geometry.setIndex([0,1,3,0,3,2, 2,3,5,2,5,4, 4,5,7,4,7,6]);
    // Immutable instance data. The sign of the scale mirrors the painting.
    const feet = new InstancedBufferAttribute(new Float32Array(fans.length*4),4);
    const facing = new InstancedBufferAttribute(new Float32Array(fans.length*4),4);
    const variety = new InstancedBufferAttribute(new Float32Array(fans.length*4),4);
    const colors = new InstancedBufferAttribute(new Float32Array(fans.length*3),3);
    const tint = new Color();
    for (let i = 0; i < fans.length; i++) {
      const f = fans[i];
      const seated = f.sheet === 'bleachers' || f.sheet === 'curbside' || f.sheet === 'stoop-seats';
      // Rally illustrations sometimes include raised arms in their height.
      const stature = Math.min(1.91, seated ? f.height*1.36 : f.height-.72*Math.max(0,f.height-1.78));
      let seed = Math.imul(Math.round(f.x*100),73856093) ^ Math.imul(Math.round(f.z*100),19349663)
        ^ Math.imul(Math.round(f.y*100),83492791);
      const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
      const local = random() < .68;
      const period = 76 + Math.floor(random()*71);
      feet.setXYZW(i,f.x,f.y,f.z,stature / 112 * (f.flip ? -1 : 1));
      facing.setXYZW(i,Math.sin(f.yaw),Math.cos(f.yaw),Math.floor(random()*faces),seated ? 0 : 5);
      variety.setXYZW(i,Math.floor(period*random()),period,local ? random()*.92 : .11+random(),f.bystander ? -1 : random());
      tint.setHex(f.tint ?? 0xffffff).lerp(light,.72);
      if (local) tint.lerp(home,.76+random()*.22);
      if (singleTier) {
        // Small rooms have spill from the nearby lamps. Break the back
        // rows into pools of light and let a few neutral shirts through.
        const lit=random(), wash=.5+.5*Math.cos(1.7*f.x-.82*f.z);
        if (!local && lit>.29) tint.setHex(lit>.72 ? 0xffdec5 : 0xd7e6fa).lerp(light,.2);
        tint.multiplyScalar((lit<.21 ? .68 : lit<.75 ? 1.38 : lit<.94 ? 2.42 : 3.48)*(.89+.27*wash));
      }
      tint.multiplyScalar((.3+.9*f.shade)*(.6+.57*random()));
      // Keep background figures in shadow even under bright home-kit lighting.
      if (f.tunnel || f.bystander) tint.setHex(0x9aabc1).lerp(light,.18).multiplyScalar(f.shade);
      colors.setXYZ(i,tint.r,tint.g,tint.b);
    }
    geometry.setAttribute('feet',feet);
    geometry.setAttribute('facing',facing);
    geometry.setAttribute('variety',variety);
    geometry.setAttribute('color',colors);
    geometry.boundingSphere = new Box3().setFromBufferAttribute(feet).getBoundingSphere(new Sphere());
    geometry.boundingSphere.radius += 2.7;
    // Cutaway sections share the atlas and reactions, but each material
    // needs its own camera clipping plane.
    if (!material || independentCut) {
      atlas ??= new CanvasTexture(artwork ??= drawSheet());
      material = crowdMaterial(state, atlas, response);
    }
    const mesh = new Mesh(geometry,material);
    mesh.name = 'Spectators silhouettes';
    group.add(mesh);
  }
  function update(s: {tick: number; cheer: number; disappointment: number; event: number}) {
    state.set(s.tick,s.cheer,s.disappointment,s.event);
  }
  return {add,update};
}
