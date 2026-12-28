import { amber } from './atelier/amber';
import {studio} from './atelier/lighting';
import {clothFinish,textile} from './atelier/textile';
import { gouache } from './looks';
import { hairDepth } from './hairDepth';
import { bakeFaceLight } from './faceLight';
import { BackSide, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, type Texture } from 'three';

// The only passes are an opaque material and a recessed back hull on each
// subject. Both test against the regular scene's depth. Court, ball and UI
// never go through a colour pass, ID mask, screen edge filter or compositor.
// Shared by both the league wash and the Circuit cel pass. Material
// response stays on the existing skin and cloth surfaces, including in replays.
const surfaceFinish = /* glsl */`
  {
    float grazing=1.-smoothstep(.06,.42,facing);
    float rim=grazing*smoothstep(-.28,.68,world.y+.31*world.x);
    #ifdef SHORTS
      rim*=smoothstep(.95,2.44,abs(vLocal.x));
    #endif
    float shine=clamp(gloss,0.,1.);
    #ifndef PRINT
      // Hardware and hair share a mesh but use different paint tags.
      float metal=smoothstep(.61,.87,hair);
      float locks=smoothstep(.035,.11,hair)*(1.-metal);
      float sweep=smoothstep(-.52,.79,dot(normalize(vLocal+vec3(0.,1.,.44)),vSunLocal));
      // Group locks by the crown's light direction. The individual
      // facet only steers the edge of the large painted shadow.
      float mass=.88*sweep+.12*smoothstep(-.32,.59,key);
      float plane=cut(mass,.44,.024);
      vec3 fibre=paper*mix(vec3(.46,.37,.61),vec3(1.06,1.01,1.02),plane);
      fibre*=.75+.25*cut(mass,.16,.024);
      fibre+=vec3(.004,.002,.01)*(1.-plane);
      vec3 glint=vec3(.046,.042,.072)+paper*.43;
      float split=1.-smoothstep(.06,.17,abs(band+.26));
      // A dark lock has less diffuse return. Let its authored edge
      // carry the shape instead of painting a pale stripe across it.
      float reflection=mix(.39,1.,smoothstep(.025,.30,max(paper.r,max(paper.g,paper.b))));
      float breakUp=cut(sheen+.18*sin(phase*1.7),.39,.065);
      fibre+=glint*(reflection*(ribbon*(.32+.68*breakUp)*(.66+.34*plane)
        +.22*split*closeUp*breakUp)+.63*rim);
      base=mix(base,fibre,locks*.94);
      base+=metal*(vec3(.38,.34,.26)*cut(sheen,.913,.033)+rim*paper*.4);
      float skinArea=skin;
    #else
      float skinArea=skin*(1.-mark.a);
      #ifndef GUSSET
        float fabric=1.-skin;
        #ifdef FOOTWEAR
          // A soft leather upper, matte outsole and waxed piping.
          float upper=smoothstep(1.48,2.68,vLocal.y);
          float reflection=smoothstep(.79,.99,sheen);
          base+=upper*lit*(.034*reflection+.084*shine*cut(sheen,.966,.012));
          base*=.93+.07*upper;
        #else
          // Painted transfer ink and fabric stay separate at a fold.
          float thread=closeUp*shine*cut(sheen,.916,.038);
          float hem=smoothstep(.12,.32,shine)*smoothstep(.18,.95,lit);
          base+=fabric*(1.-.78*mark.a)*(paper+.092)*(.32*thread+.18*hem+.14*rim);
        #endif
      #endif
    #endif
    float scatter=skinArea*(1.-smoothstep(.02,.32,abs(lit-.47)));
    base+=scatter*vec3(.043,.008,.004);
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
      vMaterial = vec4(headArt.y, 0., max(0.,headArt.z), 1.);
    #endif
    gl_Position = projectionMatrix * mvPosition;
    #ifdef CONTOUR
      vec3 n = transformedNormal;
      vec2 axis = n.xy;
      if (!isOrthographic) axis += mvPosition.xy * n.z / max(.01,-mvPosition.z);
      float ink = clamp(1.06 - .46 * n.y + .12 * n.x, .54, 1.4);
      ink *= mix(1.04,.76,smoothstep(-.18,.86,n.y));
      float strength = vMaterial.w * (1. - .76*vHead.x);
      strength *= mix(1.52,1.08,smoothstep(-.46,.73,n.y-.25*n.x));
      #ifdef PRINT
        strength *= 1.12 + .17 * vMaterial.x;
        strength*=1.+.42*vMaterial.x*smoothstep(.12,.77,n.y);
      #else
        // Pale, paint-protected locks need an ink floor where the
        // normal turns upward. Exclude linework, eyes and jewellery.
        float pearl=step(.005,vHead.z)*(1.-step(.42,vHead.z))
          *smoothstep(.43,.78,vPaint.g)*smoothstep(.28,.76,vHead.x);
        strength=max(strength,pearl*1.14/max(.48,ink));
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
  #ifndef PRINT
    uniform float portraitMask,noseY;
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
    #ifdef AMBER_EYES
      vec2 eyePixel=fwidth(vLocal.xy);
      if(vHead.z < -4.5)paper=iris(paper,vLocal.xy,eyePixel);
    #endif
    float protectedInk = vHead.x;
    #ifdef CONTOUR
      // Thinner and warmer on the key side, deep plum on the shadow side.
      float upper=smoothstep(-.63,.8,n.y-.22*n.x);
      vec3 ink=mix(vec3(.009,.005,.022),vec3(.069,.013,.024),skin)
        +paper*mix(.016,.068,upper);
      gl_FragColor = vec4(ink, 1.);
    #else
      if(!gl_FrontFacing) n = -n;
      vec3 world = n * mat3(viewMatrix);
      vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(vEye);
      float facing = clamp(dot(n, eye),0.,1.);
      float ndl = dot(world,light);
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
      float direct = cut(key,.108,.027+skin*.031+face*.038);
      float exposure = mix(cut(shadow,.40,.145),1.,.48*face);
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
      base *= 1. + clamp(key-.47,-.5,.5)*(.035+.084*skin);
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
      float ribbon=0.;
      #ifdef PRINT
        float muscle = (cut(sheen,.928,.009) - .47*cut(sheen,.973,.014));
        base += skin * (.068*muscle + .086*fleck)*lit*vec3(.88,.64,.58);
        base += (1. - skin) * gloss * edge * vec3(.43,.35,.31);
      #endif
      #ifndef PRINT
        // Sweep across the crown in head space. Strand normals break
        // the reflection locally without sliding it as the camera orbits.
        float phase=vLocal.x*.91+vLocal.z*.54;
        float band=vLocal.y+.064*vLocal.x*vLocal.x+.24*sin(phase)-2.04
          +.038*vLocal.z*(vLocal.z-4.);
        ribbon=(1.-cut(abs(band),.32,.065))*smoothstep(.05,.74,facing);
      #endif
    ${gouache}
    ${surfaceFinish}
      #ifndef PRINT
        base*=1.-cut(fringe,.45,.08)*vec3(.22,.39,.34)*(.66+.34*lit);
      #endif
      ${studio}
      ${textile}
      #ifdef HARDWARE
        // Split the reflection into gold, a dark return and a white glint.
        float brass=smoothstep(.36,.68,gloss)*smoothstep(.09,.38,paper.r-paper.b);
        float facet=dot(world,normalize(vec3(-.28,.82,.56)));
        float flash=cut(facet,.69,.052);
        vec3 metal=paper*mix(vec3(.54,.32,.26),vec3(1.18,.99,.64),cut(facet,.02,.053));
        metal+=vec3(.88,.71,.46)*(flash*.72+.47*cut(facing,.96,.018));
        base=mix(base,metal,brass*.88);
      #endif
      gl_FragColor = vec4(mix(base,paper,protectedInk),1.);
    #endif
    #include <colorspace_fragment>
  }
`;

export function createPaint() {
  const pixel = new Vector2(1.7/1600,1.7/900);
  const base = {vertexShader,fragmentShader,vertexColors:true,toneMapped:false};
  const mask = bakeFaceLight();
  function portrait() {
    const material = new ShaderMaterial({...base,lights:true,side:DoubleSide,
      uniforms:{...UniformsUtils.clone(UniformsLib.lights),pixel:{value:pixel},
        illustration:{value:.52},portraitMask:{value:.93},noseY:{value:-3.79},
        faceMask:{value:mask},fringeDepth:{value:null}}});
    Object.assign(material.defaultAttributeValues,{headArt:[0,0,0],tailoring:[0,0,0,1]});
    return material;
  }
  function fitHair(material:ShaderMaterial,root:Parameters<typeof hairDepth>[0]){
    const texture=hairDepth(root);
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
    if(label==='inset')defines.GUSSET=1;
    if(label==='shorts')defines.SHORTS=1;
    if(label==='torso')defines.TORSO=1;
    if(label==='shoe')defines.FOOTWEAR=1;
    const finish=clothFinish(label,texture?.name);
    if(finish)defines.TEXTILE=finish;
    const mat=new ShaderMaterial({...base,lights:true,side:DoubleSide,defines,
      uniforms:{...UniformsUtils.clone(UniformsLib.lights),pixel:{value:pixel},
        illustration:{value:.52},lettering:{value:texture},armPaint:{value:arms},sockets:{value:offset}}});
    mat.name=label;
    return mat;
  }
  const fill = portrait();
  const ink = new ShaderMaterial({...base,side:BackSide,defines:{CONTOUR:1},uniforms:{pixel:{value:pixel}}});
  for (const mat of [fill,ink]) Object.assign(mat.defaultAttributeValues,{headArt:[0,0,0],tailoring:[0,0,0,1]});
  function resize(w:number,h:number) {
    const width = Math.min(3.15,Math.max(1.24,h/438));
    pixel.set(width/w,width/h);
  }
  const bodyInk=new ShaderMaterial({...base,side:BackSide,defines:{PRINT:1,CONTOUR:1},uniforms:{pixel:{value:pixel}}});
  const dispose=()=>{fill.dispose();ink.dispose();bodyInk.dispose();mask.dispose();};
  return {fill,portrait,fitHair,cloth,ink,bodyInk,resize,dispose};
}
