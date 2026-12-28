// A single illustration inside the animated white of each eye. The gaze
// moves in the head's local frame. Lid edges and nose depth clip the iris.
export const amber=/* glsl */`
  #ifdef AMBER_EYES
  uniform vec2 gaze;
  vec3 iris(vec3 white,vec2 xy,vec2 pixelWidth) {
    vec2 uv=(xy-vec2(sign(xy.x)*2.174,-1.919)-gaze*vec2(.31,.194))/vec2(.63,.697);
    float r=length(uv);
    float w=clamp(.93*max(pixelWidth.x,pixelWidth.y),.007,.26);
    float sun=1.-smoothstep(-.53,.14,uv.y);
    vec3 honey=mix(vec3(.153,.013,.006),vec3(1.,.59,.033),sun);
    float glow=1.-smoothstep(.04,.31,abs(r-.68));
    honey=mix(honey,vec3(1.,.862,.188),glow*(1.-smoothstep(-.62,-.08,uv.y)));
    vec3 lid=mix(honey,vec3(.099,.016,.009),smoothstep(.81-w,.98+w,r));
    vec3 pupil=mix(vec3(.414,.084,.008),vec3(.174,.015,.006),smoothstep(-.29,.13,uv.y));
    vec3 col=mix(pupil,lid,smoothstep(.384-w,.448+w,r));
    col=mix(col,vec3(.055,.006,.015),.93*smoothstep(.02,.54,uv.y));
    col=mix(col,white,smoothstep(1.-w,1.+w,r));
    float light=length((uv-vec2(-.765,.198))*vec2(1.,1.78));
    float pin=length(uv-vec2(.582,-.43));
    col=mix(col,vec3(1.,.985,.927),1.-smoothstep(.155-w,.192+w,light));
    return mix(col,vec3(1.,.91,.63),1.-smoothstep(.043-w,.073+w,pin));
  }
  #endif
`;
