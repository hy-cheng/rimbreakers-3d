// A single illustration inside the animated white of each eye. The gaze
// moves in the head's local frame. Lid edges and nose depth clip the iris.
export const amber=/* glsl */`
  #ifdef AMBER_EYES
  uniform vec2 gaze;
  #ifdef CAST_EYES
  uniform vec3 leftDye,leftLight,rightDye,rightLight;
  uniform float eyeSize,starLight,irisScale;
  uniform vec2 eyeOffset;
  #endif
  vec3 iris(vec3 white,vec2 xy,vec2 pixelWidth) {
    #ifdef CAST_EYES
    // Work in the original socket coordinates at every head size.
    xy/=eyeSize;
    pixelWidth/=eyeSize;
    // Invert the lid projection before sampling the iris and gaze.
    xy-=vec2(sign(xy.x)*eyeOffset.x,eyeOffset.y);
    #ifdef MENS_EYE_HEIGHT
    xy.y/=MENS_EYE_HEIGHT;
    pixelWidth.y/=MENS_EYE_HEIGHT;
    #endif
    #endif
    vec2 uv=(xy-vec2(sign(xy.x)*2.174,-1.919)-gaze*vec2(.31,.194))/vec2(.63,.697);
    #ifdef CAST_EYES
    uv/=irisScale;
    pixelWidth/=irisScale;
    #endif
    float r=length(uv);
    float w=clamp(.93*max(pixelWidth.x,pixelWidth.y),.007,.26);
    float sun=1.-smoothstep(-.53,.14,uv.y);
    float glow=1.-smoothstep(.04,.31,abs(r-.68));
    #ifdef CAST_EYES
    vec3 base=xy.x<0.?rightDye:leftDye;
    vec3 tint=xy.x<0.?rightLight:leftLight;
    vec3 dark=mix(base,vec3(.003,.002,.01),.78);
    vec3 honey=mix(base,tint,sun);
    honey=mix(honey,vec3(1.,.94,.62),.42*glow*(1.-smoothstep(-.62,-.08,uv.y)));
    vec3 lid=mix(honey,dark,smoothstep(.81-w,.98+w,r));
    vec3 pupil=mix(dark,base,.61*(1.-smoothstep(-.29,.13,uv.y)));
    vec3 col=mix(pupil,lid,smoothstep(.384-w,.448+w,r));
    col=mix(col,dark,.93*smoothstep(.02,.54,uv.y));
    #else
    vec3 honey=mix(vec3(.153,.013,.006),vec3(1.,.59,.033),sun);
    honey=mix(honey,vec3(1.,.862,.188),glow*(1.-smoothstep(-.62,-.08,uv.y)));
    vec3 lid=mix(honey,vec3(.099,.016,.009),smoothstep(.81-w,.98+w,r));
    vec3 pupil=mix(vec3(.414,.084,.008),vec3(.174,.015,.006),smoothstep(-.29,.13,uv.y));
    vec3 col=mix(pupil,lid,smoothstep(.384-w,.448+w,r));
    col=mix(col,vec3(.055,.006,.015),.93*smoothstep(.02,.54,uv.y));
    #endif
    col=mix(col,white,smoothstep(1.-w,1.+w,r));
    float light=length((uv-vec2(-.765,.198))*vec2(1.,1.78));
    #ifdef CAST_EYES
    vec2 ray=abs(uv-vec2(-.765,.198));
    light=mix(light,min(dot(ray,vec2(.62,3.4)),dot(ray,vec2(3.1,.69))),starLight);
    #endif
    float pin=length(uv-vec2(.582,-.43));
    col=mix(col,vec3(1.,.985,.927),1.-smoothstep(.155-w,.192+w,light));
    return mix(col,vec3(1.,.91,.63),1.-smoothstep(.043-w,.073+w,pin));
  }
  #endif
`;
