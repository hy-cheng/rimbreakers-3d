import { amber } from './atelier/amber';
import {studio} from './atelier/lighting';
import {clothFinish,textile} from './atelier/textile';
import { gouache } from './looks';
import { hairDepth } from './hairDepth';
import { hairPalette } from './hairPalette';
import { greenhouse } from '../greenhouse/active';
import { lockPaint } from '../greenhouse/locks';
import { greenhouseFabric } from './atelier/greenhouseFabric';
import { bakeFaceLight } from './faceLight';
import { BackSide, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, type Texture } from 'three';

// The only passes are an opaque material and a recessed back hull on each
// subject. Both test against the regular scene's depth. Court, ball and UI
// never go through a colour pass, ID mask, screen edge filter or compositor.
// Shared by both the league wash and the Circuit cel pass. Material
// response stays on the existing skin and cloth surfaces, including in replays.
const surfaceFinish = /* glsl */`
  {
    float rim=(1.-cut(facing,.2,.008))*cut(world.y+.31*world.x,.34,.012);
    #ifdef SHORTS
      rim*=smoothstep(.95,2.44,abs(vLocal.x));
    #endif
    float shine=clamp(gloss,0.,1.);
    #ifndef PRINT
      // Hardware and hair share a mesh but use different paint tags.
      float metal=smoothstep(.61,.87,hair);
      float locks=smoothstep(.035,.11,hair)*(1.-metal);
      // Light the whole haircut as one rounded volume in head space. Loose
      // lengths share those bind coordinates, so a tail continues the crown.
      // Below the ears the volume is a column and only its heading counts.
      vec3 volume=vec3(vLocal.x,max(vLocal.y+1.,.08*vLocal.y),vLocal.z+.44);
      float mass=dot(normalize(volume),vSunLocal);
      // A lock only nudges the shared terminator into points.
      float plane=cut(mass+.3*key+.16*(teeth-.5),.2,.006);
      // Locks folded well away from the light become drawn gaps.
      float gap=1.-cut(key,-.36,.006);
      vec3 fibre=paper*mix(vec3(.56,.46,.68),vec3(1.05,1.01,1.01),plane);
      fibre*=1.-gap*mix(vec3(.30,.32,.22),vec3(.40,.44,.30),plane);
      // Dark hair returns less light. Its accent is a brighter version of
      // the same hue rather than a grey veil.
      float peak=max(paper.r,max(paper.g,paper.b));
      float reflection=smoothstep(.025,.40,peak);
      vec3 glint=paper*mix(1.9,.6,reflection)+vec3(.13,.115,.15)*mix(.1,1.,reflection);
      fibre+=glint*max(ribbon*plane*(1.-gap),.22*rim*plane);
      ${greenhouse ? lockPaint : ''}
      base=mix(base,fibre,locks);
      base+=metal*(vec3(.38,.34,.26)*cut(sheen,.913,.008)+rim*paper*.4);
      float skinArea=skin;
    #else
      float skinArea=skin*(1.-mark.a);
      #ifndef GUSSET
        float fabric=1.-skin;
        #ifdef FOOTWEAR
          // A soft leather upper, matte outsole and waxed piping.
          float upper=smoothstep(1.48,2.68,vLocal.y);
          base+=upper*lit*.084*shine*cut(sheen,.966,.006);
          base*=.93+.07*upper;
        #else
          // Painted transfer ink and fabric stay separate at a fold.
          float thread=closeUp*shine*cut(sheen,.916,.01);
          float hem=smoothstep(.12,.32,shine)*cut(lit,.58,.012);
          base+=fabric*(1.-.78*mark.a)*(paper+.092)*(.32*thread+.18*hem+.14*rim);
        #endif
      #endif
    #endif
    base+=skinArea*(1.-.84*face)*rim*(paper+.16)*vec3(.15,.136,.17);
  }
`;

const vertexShader = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  #ifndef CONTOUR
    #include <shadowmap_pars_vertex>
  #endif
  #ifdef PRINT
    varying vec2 vLabel;
    attribute vec4 tailoring;
    #ifdef TEXTILE
      varying float vSideWeave;
    #endif
  #else
    attribute vec3 headArt;
    attribute vec4 lockFlow;
    varying vec4 vFlow;
    varying vec3 vSunLocal;
    varying float vForward;
    varying float vSide;
  #endif
  varying vec3 vPaint;
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec4 vMaterial;
  varying vec3 vHead;
  varying vec3 vLocal;
  uniform vec2 pixel;
  void main(){
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
    vec3 transformedNormal = normalize(normalMatrix * objectNormal);
    vNormal = transformedNormal;
    vEye = -mvPosition.xyz;
    vLocal = position;
    vPaint = color.rgb;
    #ifdef PRINT
      vLabel = uv;
      #ifdef TEXTILE
        vSideWeave = smoothstep(.37,.88,abs(normal.x));
      #endif
      vMaterial = tailoring;
      vHead = vec3(0.);
    #else
      vec3 atHead = isOrthographic ? vec3(0.,0.,1.) : normalize(-modelViewMatrix[3].xyz);
      vForward = dot(normalize(modelViewMatrix[2].xyz),atHead);
      vSide = dot(normalize(modelViewMatrix[0].xyz),atHead);
      vSunLocal = normalize(vec3(-.50,.76,.48) * mat3(modelMatrix));
      vHead = headArt;
      vFlow = lockFlow;
      vMaterial = vec4(headArt.y, 0., max(0.,headArt.z), 1.);
      if(headArt.x < 0.) {
        // Project one bind-space unit in outline widths. Preserve the weave
        // close up, then merge its subpixel grooves and thin the inner ink.
        float unit = length(modelViewMatrix[1].xyz) * projectionMatrix[1][1]
          / (pixel.y * max(.001, isOrthographic ? 1. : -mvPosition.z));
        float detail = smoothstep(2.5, 7., unit);
        vHead.x = -headArt.x;
        vMaterial.w = mix(.12, 1., detail);
      }
    #endif
    gl_Position = projectionMatrix * mvPosition;
    #ifdef CONTOUR
      vec3 n = transformedNormal;
      vec2 axis = n.xy;
      if (!isOrthographic) axis += mvPosition.xy * n.z / max(.01,-mvPosition.z);
      float ink = clamp(1.06 - .46 * n.y + .12 * n.x, .54, 1.4);
      ink *= mix(1.04,.76,smoothstep(-.18,.86,n.y));
      float strength = vMaterial.w * (1. - .76*vHead.x);
      #ifdef PRINT
        strength *= 1.12 + .17 * vMaterial.x;
      #elif defined(GREENHOUSE)
        if(lockFlow.w>0.) {
          float tip=smoothstep(0.,.065,lockFlow.y)*(1.-smoothstep(.83,1.,lockFlow.y));
          float projected=length(modelViewMatrix[1].xyz)*projectionMatrix[1][1]
                         /(pixel.y*max(.001,isOrthographic ? 1. : -mvPosition.z));
          strength*=mix(.32,1.,tip)*mix(.44,1.,smoothstep(2.5,7.,projected));
        }
      #endif
      gl_Position.xy += axis * pixel * ink * strength * gl_Position.w;
      gl_Position.z += (isOrthographic ? .000094 : .000009) * gl_Position.w;
    #else
      vec4 worldPosition = modelMatrix * vec4(transformed,1.);
      #include <shadowmap_vertex>
    #endif
  }
`;

const fragmentShader = /* glsl */`
  #include <common>
  uniform float illustration;
  #if defined(GREENHOUSE) && !defined(CONTOUR)
    uniform vec3 flarePosition, flareTint;
    uniform float waveRadius;
  #endif
  #ifndef PRINT
    uniform float portraitMask,noseY;
    varying vec4 vFlow;
    uniform vec3 palette[8];
  #endif
  #ifndef CONTOUR
    #include <shadowmap_pars_fragment>
    uniform bool receiveShadow;
    #include <shadowmask_pars_fragment>
  #endif
  #ifdef PRINT
    uniform sampler2D lettering;
    #ifdef TEXTILE
      varying float vSideWeave;
    #endif
    #ifdef BODY
      uniform sampler2D armPaint;
      uniform vec2 sockets;
    #endif
    varying vec2 vLabel;
  #else
    varying vec3 vSunLocal;
    varying float vForward;
    varying float vSide;
    uniform sampler2D faceMask;
    uniform sampler2D fringeDepth;
    float covered(vec3 point) {
      vec2 coord=(point.xy+vec2(6.,2.))/vec2(12.,8.);
      float depth=10.*texture2D(fringeDepth,coord).r;
      return smoothstep(.015,.32,depth-point.z);
    }
  #endif
  varying vec3 vPaint;
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec4 vMaterial;
  varying vec3 vHead;
  varying vec3 vLocal;

  ${amber}
  float cut(float x,float c,float softness) {
    float w = clamp(.52*fwidth(x),.002,.085)+softness;
    return smoothstep(c-w,c+w,x);
  }
  void main() {
    vec3 n = normalize(vNormal);
    vec3 light = normalize(vec3(-.50,.76,.48));
    vec3 paper = vPaint;
    float skin = vMaterial.x;
    float occ = vMaterial.y;
    float gloss = vMaterial.z;
    float face = vHead.y * smoothstep(1.08,3.24,vLocal.z);
    float hair = max(0.,vHead.z);
    #ifndef PRINT
      // At grazing angles the projecting far liner can emerge past the
      // bridge of the nose. Hide it progressively from the outer corner.
      if(vHead.z < -2.5 && vHead.z > -3.5) {
        // Test the far-side half-plane directly. A signed zero at exact
        // center must never send one eye to the back of the face.
        float away = -vSide * sign(vLocal.x);
        float limit = mix(1.241,1.139,smoothstep(.67,3.77,abs(vLocal.x)));
        if(away>0. && away*cos(limit)>vForward*sin(limit)) discard;
      }
      if(vHead.z < -.5 && vHead.z > -1.5) {
        // The gum plane remains visible from a raking side view.
        // Fade enamel into its dark surrounding ink, continuously through
        // the reverse turn. Discarding white teeth used to flash at 100°.
        float enamel = smoothstep(-.234, .093, vForward);
        paper = mix(vec3(.038,.009,.018),paper,enamel);
      }
    #endif
    #if defined(GREENHOUSE) && defined(CONTOUR) && !defined(PRINT)
      // Ink uses just a trace of the dye. Skip the eight palette searches
      // on this second, back-facing pass.
      paper=mix(vFlow.rgb*vFlow.rgb,paper,vMaterial.w);
    #elif !defined(PRINT)
      // Hair and headwear carry hand-painted ramps. Snap every pixel to the
      // nearest flat pigment chosen for this head, so no ramp survives.
      // The same weighted cube root space as hairPalette.ts.
      vec3 tone=pow(max(paper,0.),vec3(1./3.));
      tone=mix(vec3(dot(tone,vec3(1./3.))),tone,1.8);
      float spread=max(.0005,length(fwidth(tone)));
      if(hair>.002 && hair<.42 && vHead.y<.5) {
        vec3 first=palette[0],second=palette[0];
        float near=9.,next=9.;
        for(int i=0;i<8;i++) {
          float d=distance(tone,palette[i]);
          if(d<near) {next=near;second=first;near=d;first=palette[i];}
          else if(d<next) {next=d;second=palette[i];}
        }
        // Blend only across the one pixel where two pigments meet.
        float gap=next-near;
        vec3 flatTone=mix(first,second,.5-.5*smoothstep(0.,spread,gap));
        flatTone=max(mix(vec3(dot(flatTone,vec3(1./3.))),flatTone,1./1.8),0.);
        paper=flatTone*flatTone*flatTone;
        paper=mix(vFlow.rgb*vFlow.rgb,paper,vMaterial.w);
      }
    #endif
    #ifdef AMBER_EYES
      vec2 eyePixel=fwidth(vLocal.xy);
      if(vHead.z < -4.5)paper=iris(paper,vLocal.xy,eyePixel);
    #endif
    float protectedInk = vHead.x;
    #ifdef CONTOUR
      vec3 ink = mix(vec3(.028,.019,.065),vec3(.143,.036,.045),skin)+paper*.051;
      gl_FragColor = vec4(ink, 1.);
    #else
      if(!gl_FrontFacing) n = -n;
      vec3 world = n * mat3(viewMatrix);
      vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(vEye);
      float facing = clamp(dot(n, eye),0.,1.);
      #ifdef JERSEY
        // The vest tucks under the chest across a single row of vertices.
        // Limit that tilt so its side shadow stays one continuous shape.
        float ndl = dot(normalize(vec3(world.x,max(world.y,-.06),world.z)),light);
      #else
        float ndl = dot(world,light);
      #endif
      #ifdef PRINT
        #ifdef BODY
          float y=vLocal.y;
          float side=abs(vLocal.x);
          float leg=1.-smoothstep(48.8,50.9,y);
          float outer=atan(side-sockets.x,vLocal.z+.52);
          float arm=atan(side-sockets.y,vLocal.z-.07);
          vec2 legUV=vec2(fract(.25+outer/(2.*PI)),clamp((y-11.)/40.,0.,1.));
          vec2 armUV=vec2(fract(.25+arm/(2.*PI)),clamp((y-48.)/26.,0.,1.));
          vec4 calf=texture2D(lettering,mix(vec2(.01172,.0088),vec2(.98828,.9912),legUV));
          vec4 fore=texture2D(armPaint,mix(vec2(.01758,.01172),vec2(.98242,.98828),armUV));
          vec4 mark=mix(fore,calf,leg);
          if(y<49.6 && side>sockets.y-2.24 && y>40.)mark.a*=1.-smoothstep(sockets.y-2.24,sockets.y-1.76,side);
        #elif defined(PLAIN)
          vec4 mark=vec4(0.);
        #else
          vec4 mark=texture2D(lettering,vLabel);
        #endif
        paper = mix(paper, mark.rgb, mark.a);
      #endif
      float shadow = getShadowMask();
      float key = ndl + .092*facing + .045 - .86*occ;
      // Smooth skin gets a broad lit cheek. Protect lashes and pupils.
      key += skin*.075 + face*(.21+.085*facing);
      float direct = cut(key,.108,.006);
      float exposure = mix(cut(shadow,.40,.03),1.,.48*face);
      float lit = direct * ((.27 + .73*exposure)+.19*(1.-exposure)*(1.-skin));
      float deep = (1. - cut(key,-.28,.035)) * (1.-face*.92);
      float satin = cut(key,.76,.017+.025*skin);
      #ifndef PRINT
        // Cast a short, softened edge from this model's hair and visor.
        // Sample the lit side of the lock as the head turns under the key.
        float fringe=0.;
        if(face>0. && vLocal.y> -2. && vLocal.y<5.) {
          vec3 ray=vec3(vSunLocal.x*.5,.77+.23*vSunLocal.y,vSunLocal.z*.5);
          float shadeWeight=covered(vLocal+.31*ray)*.37 + covered(vLocal+.55*ray)*.41
            + covered(vLocal+.83*ray)*.22;
          fringe=face*smoothstep(-2.,-.95,vLocal.y)*smoothstep(.07,.97,shadeWeight);
        }
        vec2 uv = vec2(.5 + vLocal.x/10.4, (vLocal.y+7.75)/11.5);
        float ambient = texture2D(faceMask,uv).g;
        float azimuth = abs(atan(vSunLocal.x,vSunLocal.z))/PI;
        if(vSunLocal.x>0.) uv.x = 1.-uv.x;
        float reach=texture2D(faceMask,uv).r+.049*vSunLocal.y;
        float directFace=cut(reach-azimuth,0.,.009);
        lit=mix(lit,.165+.835*directFace,face);
        occ+=ambient*face;
        satin*=1.-face;
      #endif
      #ifdef JERSEY
        // Reflective ink stays readable at the back side of a fold.
        float transfer=step(.397,mark.g)*step(.487,mark.r)*mark.a;
        lit=mix(lit,max(lit,.89),transfer);
        deep*=1.-transfer;
      #endif
      #ifdef TORSO
        float under=abs(vLocal.x)*.81+82.93;
        float halfTone=smoothstep(under-.14,under+.13,vLocal.y)
          *smoothstep(-.69,.5,vLocal.z)*smoothstep(1.2,1.92,skin+1.);
        lit*=1.-.83*halfTone;
        occ+=.09*halfTone;
      #endif
      #ifdef PRINT
        // Paint the reflected plane on the dark side, leaving a small
        // warm break between the key and the cool turning surface.
        lit *= 1. - .26 * skin * (1. - cut(key,.284,.021));
        deep *= 1. - .24 * skin;
      #endif
      float red = smoothstep(.0,.38,paper.r-paper.b);
      vec3 wash = mix(vec3(.40,.39,.5),vec3(.49,.275,.36),red);
      wash = mix(wash,vec3(.82,.565,.525),skin);
      vec3 base = paper*mix(wash,vec3(1.0,.992,.987),lit);
      base *= 1. - deep * mix(.39,.20,skin);
      base *= 1. - occ * vec3(.34,.48,.46);
      base += vec3(.014,.002,.005)*(1.-lit)*(.18+skin);
      // A narrow hard glint over a larger light plane distinguishes
      // stretched fabric, satin, sleeve ribs and hardware.
      vec3 halfDir = normalize(light + eye * mat3(viewMatrix));
      float sheen = max(0.,dot(world,halfDir));
      float fleck = cut(sheen,.972-.018*gloss,.002)*lit;
      float edge = (1.-cut(facing,.206,.011)) * cut(dot(world,normalize(vec3(.71,.76,-.30))),.42,.07);
      float bounce = (1.-cut(facing,.43,.055))*max(0.,-world.y);
      #ifdef SHORTS
        // Occluded folds face each other at the inseam. Attenuate the
        // rim there, preserving the chalk binding and the outside leg.
        edge*=mix(1.,smoothstep(.95,2.44,abs(vLocal.x)),smoothstep(.062,.091,gloss));
      #endif
      #ifdef GUSSET
        // The inner fold sits between two opaque panels. A bright rim
        // on that recessed surface reads as a split in the fabric.
        edge=0.;
        base*=.86;
      #endif
      base += satin*lit*(paper*vec3(.055,.054,.043)+vec3(.007,.005,.004));
      base += fleck * (1.-face) * mix(vec3(.02,.017,.016),vec3(.55,.41,.26),gloss) * (.33+gloss*.74);
      base += edge*(1.-.86*face)*(.12+skin*.14+gloss*.16)*(vec3(.47,.56,.59)+paper*.35);
      base += (bounce * (1.-lit)) * (paper*.19+vec3(.009,.004,.004));
      // Width of a pixel on the bind surface. Dissolve fine highlights
      // before they start to crawl in the broadcast camera.
      float footprint=max(length(dFdx(vLocal)),length(dFdy(vLocal)));
      float closeUp=1.-smoothstep(.065,.39,footprint);
      float ribbon=0.,teeth=0.;
      float band=0.;
      #ifdef PRINT
        float muscle = (cut(sheen,.928,.009) - .47*cut(sheen,.973,.014));
        base += skin * (.068*muscle + .086*fleck)*lit*vec3(.88,.64,.58);
        base += (1. - skin) * gloss * edge * vec3(.43,.35,.31);
      #endif
      #ifndef PRINT
        // Sweep across the crown in head space. Strand normals break
        // the reflection locally without sliding it as the camera orbits.
        float phase=vLocal.x*.91+vLocal.z*.54;
        band=vLocal.y+.064*vLocal.x*vLocal.x+.24*sin(phase)-4.1
          +.038*vLocal.z*(vLocal.z-4.);
        // One halo with a zigzag edge, broken into a few long shards. The
        // teeth follow the head, never the profile of an individual tube.
        float around=atan(vLocal.x,vLocal.z+.44);
        // Uneven spacing keeps neighbouring shards from repeating.
        float drift=around+.21*sin(3.1*around+.8)+.09*sin(7.3*around);
        teeth=abs(fract(drift*2.3+.2)-.5)*2.;
        float fine=abs(fract(drift*7.1)-.5)*2.;
        float height=.78*smoothstep(.12,.62,teeth)*(.42+.58*fine);
        ribbon=1.-cut(abs(band+.34*fine-.3*teeth),height,.012);
        ribbon*=step(.02,height);
      #endif
    ${gouache}
    ${surfaceFinish}
      #ifndef PRINT
        base*=1.-cut(fringe,.45,.02)*vec3(.22,.39,.34)*(.66+.34*lit);
      #endif
      ${studio}
      ${textile}
      ${greenhouse ? greenhouseFabric : ''}
      #ifdef HARDWARE
        // Split the reflection into gold, a dark return and a white glint.
        float brass=smoothstep(.36,.68,gloss)*smoothstep(.09,.38,paper.r-paper.b);
        float facet=dot(world,normalize(vec3(-.28,.82,.56)));
        float flash=cut(facet,.69,.012);
        vec3 metal=paper*mix(vec3(.54,.32,.26),vec3(1.18,.99,.64),cut(facet,.02,.012));
        metal+=vec3(.88,.71,.46)*(flash*.72+.47*cut(facing,.96,.018));
        base=mix(base,metal,brass*.88);
      #endif
      #ifdef GREENHOUSE
        vec3 toLight=(viewMatrix*vec4(flarePosition,1.)).xyz+vEye;
        float d2=dot(toLight,toLight);
        float glow=max(0.,1.-d2*.105);
        if(waveRadius>=0.){
          vec3 delta=toLight*mat3(viewMatrix);
          float edge=abs(length(delta.xz)-waveRadius);
          glow=max(glow,1.38*(1.-smoothstep(.1,1.65,edge)));
        }
        float turn=max(0.,dot(n,toLight)*inversesqrt(.002+d2));
        base+=flareTint*glow*glow*(.13+.58*turn+.29*(1.-facing))*(1.-.78*face)*(1.-base*.63);
      #endif
      gl_FragColor = vec4(mix(base,paper,protectedInk),1.);
    #endif
    #include <colorspace_fragment>
  }
`;

export function createPaint() {
  const flare={flarePosition:{value:new Float32Array(3)},flareTint:{value:new Float32Array(3)},waveRadius:{value:-1}};
  const pixel = new Vector2(1.7/1600,1.7/900);
  const mode=greenhouse?'#define GREENHOUSE 1\n':'';
  const base = {vertexShader:mode+vertexShader,fragmentShader:mode+fragmentShader,vertexColors:true,toneMapped:false};
  const mask = bakeFaceLight();
  function portrait() {
    const material = new ShaderMaterial({...base,lights:true,side:DoubleSide,
      uniforms:{...UniformsUtils.clone(UniformsLib.lights),...flare,pixel:{value:pixel},
        illustration:{value:1},portraitMask:{value:.93},noseY:{value:-3.79},palette:{value:hairPalette()},
        faceMask:{value:mask},fringeDepth:{value:null}}});
    Object.assign(material.defaultAttributeValues,{headArt:[0,0,0],tailoring:[0,0,0,1],lockFlow:[0,0,0,0]});
    return material;
  }
  function fitHair(material:ShaderMaterial,root:Parameters<typeof hairDepth>[0]){
    const texture=hairDepth(root);
    material.uniforms.palette.value=hairPalette(root);
    const facial=bakeFaceLight(root);
    material.uniforms.faceMask.value=facial;
    material.addEventListener('dispose',()=>facial.dispose());
    material.uniforms.fringeDepth.value=texture;
    material.addEventListener('dispose',()=>texture.dispose());
  }
  function cloth(label:string,texture?:Texture,arms?:Texture,offset?:Vector2) {
    const body=!!arms&&!!offset;
    const defines:Record<string,number>={PRINT:1};
    if(!texture)defines.PLAIN=1;
    if(body)defines.BODY=1;
    if(label==='zip'||label==='loops'||label==='strap'||label==='Costume hardware')defines.HARDWARE=1;
    if(label==='vest')defines.JERSEY=1;
    if(greenhouse&&label==='belt')defines.BELT=1;
    if(label==='inset')defines.GUSSET=1;
    if(label==='shorts')defines.SHORTS=1;
    if(label==='torso')defines.TORSO=1;
    if(label==='shoe')defines.FOOTWEAR=1;
    const finish=clothFinish(label,texture?.name);
    if(finish)defines.TEXTILE=finish;
    const mat=new ShaderMaterial({...base,lights:true,side:DoubleSide,defines,
      uniforms:{...UniformsUtils.clone(UniformsLib.lights),...flare,pixel:{value:pixel},
        illustration:{value:1},lettering:{value:texture},armPaint:{value:arms},sockets:{value:offset}}});
    mat.name=label;
    return mat;
  }
  const fill = portrait();
  const ink = new ShaderMaterial({...base,side:BackSide,defines:{CONTOUR:1},uniforms:{pixel:{value:pixel}}});
  for (const mat of [fill,ink]) Object.assign(mat.defaultAttributeValues,{headArt:[0,0,0],tailoring:[0,0,0,1],lockFlow:[0,0,0,0]});
  function resize(w:number,h:number) {
    const width = Math.min(3.15,Math.max(1.24,h/438));
    pixel.set(width/w,width/h);
  }
  const bodyInk=new ShaderMaterial({...base,side:BackSide,defines:{PRINT:1,CONTOUR:1},uniforms:{pixel:{value:pixel}}});
  const dispose=()=>{fill.dispose();ink.dispose();bodyInk.dispose();mask.dispose();};
  return {fill,portrait,fitHair,cloth,ink,bodyInk,resize,dispose,flare};
}
