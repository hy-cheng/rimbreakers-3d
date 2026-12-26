import { gouache } from './looks';
import { hairDepth } from './hairDepth';
import { bakeFaceLight } from './faceLight';
import { BackSide, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, type Texture } from 'three';

// The only passes are an opaque material and a recessed back hull on each
// subject. Both test against the regular scene's depth. Court, ball and UI
// never go through a colour pass, ID mask, screen edge filter or compositor.
const vertexShader = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  #ifndef CONTOUR
    #include <shadowmap_pars_vertex>
  #endif
  #ifdef PRINT
    varying vec2 vLabel;
    attribute vec4 tailoring;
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
      #ifdef PRINT
        strength *= 1.12 + .17 * vMaterial.x;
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
  #ifndef CONTOUR
    #include <shadowmap_pars_fragment>
    uniform bool receiveShadow;
    #include <shadowmask_pars_fragment>
  #endif
  #ifdef PRINT
    uniform sampler2D lettering;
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
        float away = atan(-vSide * sign(vLocal.x),vForward);
        float limit = mix(1.241,1.139,smoothstep(.67,3.77,abs(vLocal.x)));
        if(away > limit) discard;
      }
      if(vHead.z < -.5 && vHead.z > -1.5) {
        // The gum plane remains visible from a raking side view.
        // Fade enamel into its dark surrounding ink, continuously through
        // the reverse turn. Discarding white teeth used to flash at 100°.
        float enamel = smoothstep(-.234, .093, vForward);
        paper = mix(vec3(.038,.009,.018),paper,enamel);
      }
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
        float directFace=cut(reach-azimuth,0.,.015);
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
      float arc = n.y + .075*sin(vLocal.x*2.16+vLocal.z*.8) + .052*cos(vLocal.x*7.31);
      float ribbon = (cut(arc,.28,.008)-cut(arc,.41,.008)) * cut(facing,.28,.045);
      #ifdef PRINT
        float muscle = (cut(sheen,.928,.009) - .47*cut(sheen,.973,.014));
        base += skin * (.068*muscle + .086*fleck)*lit*vec3(.88,.64,.58);
        base += (1. - skin) * gloss * edge * vec3(.43,.35,.31);
      #endif
      base += hair*ribbon*lit*(vec3(.075,.035,.028)+paper*.11);
      #ifndef PRINT
        // Fine reflected red on an upward edge, deep wine on the far turn.
        float lock=smoothstep(.043,.215,hair);
        float contour=cut(facing,.31,.065);
        base *= 1.-vec3(.107,.215,.227)*lock*(1.-contour);
        base += vec3(.186,.059,.047)*lock*(1.-cut(facing,.251,.014))*cut(world.y+.35*lit,-.119,.045);
        base.gb*=vec2(1.)-.217*lock*(1.-.45*lit);
      #endif
    ${gouache}
      #ifndef PRINT
        base*=1.-fringe*vec3(.32,.51,.48)*(.76+.24*lit);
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
        faceMask:{value:mask},fringeDepth:{value:null}}});
    Object.assign(material.defaultAttributeValues,{headArt:[0,0,0],tailoring:[0,0,0,1]});
    return material;
  }
  function fitHair(material:ShaderMaterial,root:Parameters<typeof hairDepth>[0]){
    const texture=hairDepth(root);
    material.uniforms.fringeDepth.value=texture;
    material.addEventListener('dispose',()=>texture.dispose());
  }
  function cloth(label:string,texture?:Texture,arms?:Texture,offset?:Vector2) {
    const body=!!arms&&!!offset;
    const defines:Record<string,number>={PRINT:1};
    if(!texture)defines.PLAIN=1;
    if(body)defines.BODY=1;
    if(label==='vest')defines.JERSEY=1;
    if(label==='inset')defines.GUSSET=1;
    if(label==='shorts')defines.SHORTS=1;
    if(label==='torso')defines.TORSO=1;
    const mat=new ShaderMaterial({...base,lights:true,side:DoubleSide,defines,
      uniforms:{...UniformsUtils.clone(UniformsLib.lights),pixel:{value:pixel},
        lettering:{value:texture},armPaint:{value:arms},sockets:{value:offset}}});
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
