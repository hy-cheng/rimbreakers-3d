// Lock-space taper, stepped shadow wedges and broken specular band adapted
// from Honey Greenhouse, src/character/hair.js (MIT, see NOTICE.md).
// Only the front half of an authored sweep gets a streak. The broad light
// field is anchored to the head, including the roots of moving sections.
export const lockPaint = /* glsl */`
  {
    float x = vFlow.x, t = vFlow.y;
    float readable = 1. - smoothstep(.13,.56,footprint);
    float width = max(fwidth(x),.002);
    float resolve = readable * (1. - smoothstep(.13,.42,width));
    float frontLock = smoothstep(.055,.31,vFlow.z)*step(.001,vFlow.w);
    float braid = 1. - vMaterial.w;
    float loose = smoothstep(.32,.94,t);
    float cheek = smoothstep(-3.8,2.3,vLocal.z);
    float rear = (1.-cheek)*(1.-smoothstep(-6.,.5,vLocal.y));
    float wedge = smoothstep(.66,.96,t + .11*vFlow.z)
                * smoothstep(.69-width,.77+width,x+.09*t);
    float faceLight = smoothstep(-.56,.54,key);
    float wash = mix(.18,.055,resolve);
    float bandLight = smoothstep(.17-wash,.17+wash,
      mass+mix(.055,.14,resolve)*key*(1.-.75*braid));
    float warmHair = smoothstep(.03,.32,paper.r-paper.b);
    vec3 halfInk = mix(vec3(.49,.53,.72),vec3(.67,.37,.51),warmHair);
    vec3 bounceInk = mix(vec3(.22,.33,.55),vec3(.58,.21,.36),warmHair);
    vec3 litInk = mix(vec3(1.045,1.023,1.04),vec3(1.14,1.01,.98),warmHair);
    vec3 toneHair = paper * mix(halfInk,litInk,bandLight);
    toneHair *= 1. - .18*rear - .17*(1.-faceLight)*(1.-.86*braid);
    toneHair *= 1. - frontLock*resolve*(.17*wedge + .06*(1.-loose));
    float bounceLight = smoothstep(.30,.93,dot(world,normalize(vec3(.86,-.22,.20))))
                       * (1.-bandLight)*smoothstep(.29,.84,1.-facing);
    toneHair += (.26*paper+.012)*bounceInk*bounceLight;

    // The broken edge travels down the sweep, even as the plait swings.
    // Fade the tiny split first, then the teeth, then the band itself.
    float path = x+.18*t;
    float tooth = abs(fract(2.35*path+vFlow.w)-.5)*2.;
    float reach = smoothstep(.06,.24,x)*(1.-smoothstep(.81,.96,x));
    float level = band + (.19*sin(7.8*path+13.*vFlow.w) + .48*(vFlow.w-.5))*resolve;
    float radius = mix(.33,.19+.49*tooth*tooth*tooth,resolve)*reach;
    float aa = max(.027,.58*fwidth(level));
    float crest = (1.-smoothstep(radius-aa,radius+aa,abs(level))) * min(1.,radius/aa);
    float lineAt = abs(x-.28-.095*sin(4.5*t));
    float taper = sin(PI*clamp((t-.15)/.71,0.,1.));
    float split = (1.-smoothstep(.021*taper,.021*taper+width,lineAt)) * taper;
    toneHair *= 1.-.20*split*frontLock*resolve;
    float fall = abs(t-.36-.08*vFlow.w-.06*x);
    float hairline = (1.-smoothstep(.014,.03+fwidth(fall),fall))*resolve;
    float fallback = 1.-smoothstep(.05,.44+aa,abs(band));
    float softEdge = min(.19,.55*fwidth(vFlow.z));
    float tail = .67+.16*tooth-.074*smoothstep(.36,.96,t);
    float painted = smoothstep(tail-softEdge,tail+.046+softEdge,vFlow.z)*resolve;
    // Keep the painter's stroke even when a curved bang faces away
    // from the key. An offset echo is much fainter than the main edge.
    float glass = max(.72*crest,painted) + .26*hairline*reach*rear;
    float glimmer = mix(.32*fallback*readable,glass,frontLock);
    float brightness = smoothstep(.43,.82,peak);
    vec3 accent = mix(vec3(.16,.21,.33),vec3(.88,.22,.23),warmHair);
    vec3 headroom = max(vec3(0.),1.-toneHair);
    float spec = mix(.405,.14,brightness) * (.64+.36*bandLight)
               * mix(.74,1.,faceLight) * vMaterial.w;
    toneHair += glimmer*spec*min(headroom,accent+paper*.53);
    toneHair += .13*rim*bandLight*min(headroom,paper+.06)*vMaterial.w;
    // Hair tags above .42 include helmets, jewellery and other equipment.
    fibre = mix(fibre,toneHair,1.-smoothstep(.40,.42,hair));
  }
`;
