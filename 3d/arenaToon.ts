import * as THREE from 'three';
import { Mesh, MeshStandardMaterial, type Object3D } from 'three';

﻿// A painted animation background. Use the venue's real light and shadow maps
// to drive the ramp. Only the solid scenery and playing surface receive paint.
const ramp = /* glsl */ `
{
  vec3 nWorld = normalize(normal * mat3(viewMatrix));
  vec3 sun = normalize(vec3(-13.,25.,10.));
  float facingSun = dot(nWorld,sun);
  vec3 paperLuma = vec3(.2126,.7152,.0722);
  float albedoY = dot(diffuseColor.rgb,paperLuma);
  float direct = dot(reflectedLight.directDiffuse,paperLuma) / max(.018,albedoY);
  float light = .38 * facingSun + .62 * min(direct*1.32,1.);
  // Feather a narrow strip at each terminator so a moving camera does not
  // produce a crawling sawtooth across distant railings.
  float aa = clamp(fwidth(light)*.65,.019,.085);
  float sky = smoothstep(-.17-aa,-.17+aa,light);
  float key = smoothstep(.26-aa,.26+aa,light);
  float crest = smoothstep(.69-aa,.69+aa,light);
  vec3 tint = mix(vec3(.38,.45,.84),vec3(.61,.78,1.14),sky);
  tint = mix(tint,vec3(1.08,.97,.98),key);
  tint = mix(tint,vec3(1.39,1.16,.94),crest);
  #ifdef ARENA_ROSE
    tint = mix(tint,vec3(1.48,.98,1.19),.68*crest);
    tint.rb += vec2(.10,.04)*sky;
  #endif
  vec3 source = max(totalDiffuse,vec3(0.));
  float sourceY = dot(source,paperLuma);
  vec3 chroma = max(vec3(0.),mix(vec3(sourceY),source,1.27));
  vec3 underpaint = vec3(.013,.018,.061) * (1.-key) * (1.-smoothstep(.07,.5,sourceY));
  vec3 pigment = chroma * tint + underpaint;
  float gloss = dot(totalSpecular,paperLuma);
  vec3 shine = totalSpecular*(.20+.71*smoothstep(.13,.18,gloss));
  // Place a broken highlight only on the sunward, grazing side.
  float edge = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float rim = smoothstep(.62,.76,edge)*smoothstep(-.18,.35,facingSun);
  vec3 painted = pigment + shine + totalEmissiveRadiance;
  #ifdef ARENA_ROSE
    vec3 rimColor = vec3(.32,.075,.18);
  #else
    vec3 rimColor = vec3(.24,.115,.08);
  #endif
  #ifndef ARENA_NO_RIM
    painted += rim * rimColor * (.33+min(1.,albedoY*3.));
  #endif
  #ifdef ARENA_PAINT_FLOOR
    // The lines are separate meshes. Keep reflections subdued so the ball
    // and both teams still separate from a bright patch of hardwood.
    painted = mix(outgoingLight,painted,.14);
  #endif
  outgoingLight = painted;
}
`;

export function paintArena(scene: Object3D, pink: boolean) {
  const seen = new Set<MeshStandardMaterial>();
  scene.traverse(obj => {
    if (!(obj instanceof Mesh)) return;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!(mat instanceof MeshStandardMaterial) || mat.transparent || seen.has(mat)) continue;
      if (/Paint_|Glass|RimOrange|Lamp|Glow|Badge|Clock|Decal|Marking/i.test(mat.name)) continue;
      seen.add(mat);
      const floor = /^(Hardwood|Acrylic)/.test(obj.name) || /SA_Maple|RT_Acrylic/.test(mat.name)
        || mat.name === 'Road'; // Street Court's asphalt
      const before = mat.onBeforeCompile;
      const key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + (pink ? ':rose' : '') + (floor ? ':paint-floor-v1' : ':paint-v1');
      mat.onBeforeCompile = function(shader, renderer) {
        before.call(this,shader,renderer);
        shader.defines ??= {};
        if (pink) shader.defines.ARENA_ROSE = 1;
        if (floor) shader.defines.ARENA_PAINT_FLOOR = 1;
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
          ramp + '\n#include <opaque_fragment>');
      };
      mat.needsUpdate = true;
    }
  });
}

// One composite per arena canvas, reused across venue switches and cached frames.
export function createArenaInk(pink: boolean) {
  const pass = new THREE.Scene();
  const camera = new THREE.Camera();
  const size = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    toneMapped: false, depthWrite: false, depthTest: false,
    uniforms: { maple: { value: false }, rose: { value: pink }, plate: {value:null as THREE.FramebufferTexture | null}, px:{value:new THREE.Vector2()} },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D plate;
      uniform vec2 px;
      uniform bool maple, rose;
      float luma(vec3 c){ return dot(c,vec3(.24,.66,.10)); }
      void main(){
        vec2 dx=vec2(px.x,0.), dy=vec2(0.,px.y);
        vec3 c=texture2D(plate,coord).rgb;
        vec3 l=texture2D(plate,coord-dx).rgb, r=texture2D(plate,coord+dx).rgb;
        vec3 u=texture2D(plate,coord+dy).rgb, d=texture2D(plate,coord-dy).rgb;
        vec3 ink=vec3(.035,.051,.105);
        float y=luma(c);
        // Use the dark side of a boundary. White paint, bulbs and court lettering keep their width.
        float rise=max(max(luma(l),luma(r)),max(luma(u),luma(d)))-y;
        // Leave fine grain alone. Ink only the stronger silhouette edges.
        float edge=smoothstep(.16,.40,rise);
        float chromaEdge=smoothstep(.44,.95,max(length(l-r),length(u-d)));
        edge=max(edge,.48*chromaEdge*(1.-smoothstep(.43,.84,y)));
        // Soft shoulders around the ink, shadow, midtone, sunshine and paper-white plates.
        float tone=.055+.13*smoothstep(.115,.17,y)+.17*smoothstep(.264,.326,y)
                   +.21*smoothstep(.443,.509,y)+.22*smoothstep(.632,.718,y)
                   +.20*smoothstep(.836,.926,y);
        float value=mix(y,tone,.38);
        vec3 paint=vec3(value)+(c-y)*1.02;
        float shade=1.-smoothstep(.19,.59,y);
        paint+=shade*vec3(-.024,-.011,.038);
        paint+=smoothstep(.51,.84,y)*(1.-smoothstep(.86,.99,y))*(rose ? vec3(.059,-.022,.036) : vec3(.021,.014,.004));
        // Keep Sakura's warm maple grain from clipping into flat orange.
        if (maple) {
          float wood=smoothstep(.16,.38,c.r-c.g)*smoothstep(.13,.27,c.g-c.b)*smoothstep(.48,.80,c.r);
          paint=mix(paint,vec3(y)+(c-y)*.81,wood*.87);
        }
        paint=mix(paint,ink,.78*edge);
        gl_FragColor=vec4(clamp(paint,ink*.72,vec3(1.)),1.);
      }`
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  pass.add(quad);

  let texture: THREE.FramebufferTexture | undefined;
  return (renderer: THREE.WebGLRenderer, sakura: boolean) => {
    renderer.getDrawingBufferSize(size);
    if (!size.x || !size.y) return;
    if (!texture || texture.image.width !== size.x || texture.image.height !== size.y) {
      texture?.dispose();
      texture = new THREE.FramebufferTexture(size.x, size.y);
      material.uniforms.plate.value = texture;
      material.uniforms.px.value.set(1 / size.x, 1 / size.y);
    }
    material.uniforms.maple.value = sakura;
    renderer.copyFramebufferToTexture(texture);
    renderer.render(pass, camera);
  };
}
