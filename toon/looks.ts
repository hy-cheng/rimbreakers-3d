// Paint three values per swatch. Lighting chooses the plane, not the
// hue. Keep a trace of the underlying finish for metal and printed ink.
export const gouache = /* glsl */`
  {
    float skinMask=skin;
    float transferMask=0.;
    #ifdef PRINT
      skinMask*=1.-mark.a;
      transferMask=mark.a;
    #endif
    // Use the fitted angular map for the face, not the polygon normal.
    float sun=cut(lit,.58,.012);
    float core=cut(key,-.32,.008)*(1.-face)+face;
    vec3 shadowInk=mix(vec3(.46,.39,.62),vec3(.79,.48,.45),skinMask);
    vec3 shadowColor=paper*shadowInk+vec3(.006,.002,.01)*(1.-skinMask);
    vec3 depthColor=shadowColor*mix(vec3(.58,.56,.76),vec3(.79,.68,.74),skinMask);
    vec3 localColor=paper*mix(vec3(1.06,1.01,1.),vec3(1.07,.99,.94),skinMask);
    vec3 flatColor=mix(mix(depthColor,shadowColor,core),localColor,sun);
    flatColor*=1.-vec3(.15,.21,.22)*cut(occ,.38,.02);
    float weight=1.-.33*transferMask;
    #ifdef ILLUSTRATED_KIT
      weight-=.14*transferMask;
    #endif
    #ifdef GUSSET
      weight=0.;
    #endif
    base=mix(base,flatColor,weight);
  }
`;
