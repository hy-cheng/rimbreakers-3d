import {
  Data3DTexture, LinearFilter, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector3,
  type IUniform,
} from 'three';
import { mobileBudget } from '../mobileBudget';

// A single, moving volume along the ball's recent path. The coordinate system
// is in ball radii. Each sample is a parcel of gas, including its upward drift.
// A small tile supplies four independent, smoothly filtered noise channels.
function makeTurbulence() {
  const size=32, bytes=new Uint8Array(size**3*4);
  let seed=0xa761ff25;
  for(let i=0;i<bytes.length;i++){
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    bytes[i]=seed>>>24;
  }
  const tex=new Data3DTexture(bytes,size,size,size);
  tex.wrapS=tex.wrapT=tex.wrapR=RepeatWrapping;
  tex.minFilter=tex.magFilter=LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

const vertexShader=/* glsl */`
  uniform vec3 centre, spine[4];
  uniform float radius;
  varying vec3 aim;
  varying vec2 depthMap;
  void main(){
    // Fit a small quad to the curved wake, even when it points at the lens.
    vec3 base=(viewMatrix*vec4(centre,1.)).xyz;
    vec2 lo=base.xy,hi=base.xy;
    for(int j=0;j<4;j++){
      vec3 p=base+mat3(viewMatrix)*(spine[j]*radius);
      vec2 box=p.xy*base.z/min(-.01,p.z);
      vec2 pad=vec2(2.6*radius)*abs(base.z)/max(.1,abs(p.z)-2.6*radius);
      lo=min(lo,box-pad); hi=max(hi,box+pad);
    }
    vec3 at=vec3(mix(lo,hi,uv),base.z);
    aim=at*mat3(viewMatrix);
    depthMap=vec2(projectionMatrix[2].z,projectionMatrix[3].z);
    gl_Position=projectionMatrix*vec4(at,1.);
  }`;

const fragmentShader=/* glsl */`
  uniform highp sampler3D turbulence;
  uniform vec3 centre, spine[4], drift;
  uniform vec4 guard[3];
  uniform float radius, age, width, alpha, level, clock;
  varying vec3 aim;
  varying vec2 depthMap;

  // Closest point on the bent plume, distance squared and age fraction.
  vec2 nearest(vec3 p){
    vec2 best=vec2(dot(p,p),0.);
    for(int j=0;j<3;j++){
      vec3 a=p-spine[j], b=spine[j+1]-spine[j];
      float t=clamp(dot(a,b)/max(dot(b,b),.0001),0.,1.);
      vec3 gap=a-t*b;
      float d=dot(gap,gap);
      if(d<best.x) best=vec2(d,(float(j)+t)/3.);
    }
    return best;
  }

  void main(){
    vec3 ray=normalize(aim), eye=(cameraPosition-centre)/radius;
    float front=-dot(eye,ray);
    vec3 foot=eye+front*ray;
    bool smoke=level<1.5;
    // The real painted leather terminates the ray. A little vapour can
    // drift across the front, but leave the orange panels and seams clear.
    float dist=length(foot), cover=smoothstep(.80,1.045,dist);
    float lo=0.,hi=0.;
    for(int i=1;i<4;i++){
      float z=dot(spine[i],ray);
      lo=min(lo,z); hi=max(hi,z);
    }
    lo-=2.22; hi+=2.22;
    if(dist<1.) hi=min(hi,-sqrt(max(.0,1.-dist*dist)));
    float stepSize=(hi-lo)/float(STEPS);
    vec3 axis=normalize(spine[2]+vec3(.0001));
    vec3 sum=vec3(0.);
    float opacity=0.,depth=0.;
    // Advect noise with the shed gas. At rest the updraft carries the
    // folds. In flight the ball tears through that same field.
    vec3 offset=drift-vec3(.021,.17,.014)*clock;
    float swell=smoothstep(.0,6.,age);
    // Rotate the three grids independently. A straight-on shot can align
    // a world axis with the camera for its entire flight.
    const mat3 turn=mat3(.36,.48,-.8, -.8,.6,.0, .48,.64,.6);
    const mat3 twist=mat3(.64,-.6,.48, .48,.8,.36, -.6,.0,.8);
    for(int i=0;i<STEPS;i++){
      float z=lo+stepSize*(float(i)+.5);
      vec3 p=foot+z*ray;
      float r=length(p);
      if(r<.97||centre.y+p.y*radius<.004) continue;
      vec2 rough=nearest(p);
      if(rough.x>6.25)continue;

      vec3 flow=offset+p-.28*dot(p,axis)*axis;
      // The long folds roll into smaller sheets. Erode those sheets
      // independently so the tail can tear off instead of ending in a cone.
      vec4 curl=texture(turbulence,(turn*flow*.88+vec3(.0,-clock*.022,.0))/32.)-.5;
      vec4 folds=texture(turbulence,(twist*flow*1.78+curl.xyz*1.85)/32.)-.5;
      vec3 warped=p+curl.xyz*(.88+rough.y*1.36)+folds.xyz*.42;
      vec2 track=nearest(warped);
      float u=track.y;
      float grain=.70*curl.w+.30*folds.w;
      float streak=texture(turbulence,(turn*twist*flow*3.28+folds.zyx*1.66+curl.yzw*3.)/32.).y-.5;
      float spread=width*(.91+.09*swell);
      // Supply heat at the shoulders of the ball. Farther back the
      // envelope opens, cools, breaks into scraps and disappears.
      float rim=dot(p,axis)/max(r,.01);
      float feed=smoothstep(-.86,.42,rim+.36*grain);
      float body=spread*(.88+.21*sin(3.14159*u));
      body*=smoke?1.+.20*u:1.-.50*u;
      body-=.45*(1.-feed)*(1.-smoothstep(.0,.27,u));
      float d=sqrt(track.x);
      float fuel=body-d+grain*(1.55+1.65*u)+.50*folds.x;
      // Let heat disperse laterally and thin out at the broken tail.
      // The second envelope is measured before turbulence, so a hot
      // noise cell cannot push a straight edge across the whole wake.
      float taper=smoke?1.:1.-.48*rough.y;
      float edgeDistance=sqrt(rough.x)/(spread*taper);
      float envelope=1.-smoothstep(.72,1.34,edgeDistance);
      float decay=(1.-smoothstep(.57,1.,u))*envelope;
      float mass=smoothstep(-.24,.22,fuel)*smoothstep(.95,1.06,r)*decay;
      if(mass<.002) continue;

      vec3 color;
      float k;
      if(smoke){
        // Use one luminance for all channels. Dark folds hold up on
        // concrete and the soft grey edges separate from the trees.
        float shadow=.47*fuel+.78*curl.y-.38*folds.x+.15*streak;
        float light=1.-smoothstep(-.08,.55,shadow);
        color=vec3(mix(.018,.43,light));
        mass*=smoothstep(-.15,.09,.20-.32*u+grain+.7*folds.z);
        k=1.42;
      }else{
        // Heat is concentrated along a broken combustion front. Cool
        // pockets in the middle keep the air between the flames visible.
        float sheet=.56-abs(fuel-.63)+.46*folds.y+.31*streak;
        float burn=.86*grain+.68*folds.x+.22*streak+.1+sheet*.26;
        mass*=smoothstep(-.035,.12,burn-.34*u);
        mass*=1.-.53*smoothstep(.28,.91,u);
        mass*=.22+.78*smoothstep(-.24,.17,sheet);
        float hot=smoothstep(-.08,.50,sheet+.12*grain-.31*u);
        vec3 edge=level<2.5?vec3(.94,.35,.005):vec3(.006,.024,.81);
        vec3 bodyColor=level<2.5?vec3(1.,.79,.014):vec3(.004,.32,1.);
        vec3 core=level<2.5?vec3(1.,.98,.58):vec3(.57,.94,1.);
        color=mix(mix(edge,bodyColor,smoothstep(.04,.56,hot)),core,smoothstep(.61,1.,hot));
        k=level<2.5?1.53:2.30;
      }
      float w=(1.-opacity)*(1.-exp(-mass*stepSize*k));
      sum+=color*w;
      depth+=z*w;
      opacity+=w;
    }
    if(opacity<.008)discard;
    float rayDepth=radius*(front+depth/opacity);
    float a=opacity*alpha*mix(.055,1.,cover);
    for(int i=0;i<3;i++){
      vec3 to=guard[i].xyz-cameraPosition;
      float reach=dot(to,ray), w=guard[i].w;
      float inside=1.-smoothstep(.54*w,max(.001,w),length(to-ray*reach));
      a*=1.-.92*inside*step(.001,w)*smoothstep(-.06,.05,reach-rayDepth);
    }
    if(a<.005)discard;
    // Test at the absorbing gas, not the proxy, so a player's hand or
    // the near side of the rim can pass cleanly in front of the trail.
    float viewZ=(mat3(viewMatrix)*ray).z*rayDepth;
    gl_FragDepth=.5-.5*(depthMap.x+depthMap.y/viewZ);
    gl_FragColor=vec4(sum/opacity,a);
    #include <colorspace_fragment>
  }`;

export function createShotPlume(shared:Record<string,IUniform>, path:Vector3[]){
  const spine=Array.from({length:4},()=>new Vector3());
  const turbulence=makeTurbulence();
  const drift=new Vector3(), level={value:1};
  const geometry=new PlaneGeometry(2,2);
  const material=new ShaderMaterial({
    uniforms:{...shared,centre:{value:path[0]},level,drift:{value:drift},spine:{value:spine},turbulence:{value:turbulence}},
    vertexShader,fragmentShader,defines:{STEPS:mobileBudget()?10:16},
    toneMapped:false,transparent:true,depthWrite:false,depthTest:true,
  });
  function sample(tier:number, distance:number, reach:number, growth:number){
    level.value=tier;
    const radius=shared.radius.value;
    // Gas starts with some of the ball's velocity, then bends away.
    // Cap the wake in the hands and let the released ball outrun it.
    const loft=(tier===1?3.4:tier===2?3.85:4.65)*growth;
    for(let i=1;i<4;i++){
      const u=i/3, t=distance*u*(.56+.44*u), j=Math.min(path.length-2,Math.floor(t));
      const p=spine[i].copy(path[j]).lerp(path[j+1],t-j).sub(path[0]).divideScalar(radius);
      p.y+=loft*u*(.82+.18*u)*(1-.30*reach);
    }
    // Keep the swirling cells in world space, with a small fraction of
    // launch velocity to avoid strobing as the ball crosses them.
    drift.copy(path[0]).multiplyScalar(.62/radius);
  }
  function dispose(){geometry.dispose();material.dispose();turbulence.dispose();}
  return {geometry,material,sample,dispose};
}
