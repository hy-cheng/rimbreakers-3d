// Paint three values per swatch. Lighting chooses the plane, not the
// hue. Keep a trace of the underlying finish for metal and printed ink.
export const gouache = /* glsl */`
  #if defined(GREENHOUSE) && defined(PRINT) && !defined(HARDWARE) && !defined(GUSSET) && !defined(FOOTWEAR)
    #define SOFT_KIT
    // Share the surface masks with the thread and highlight stages. Some
    // shirts are printed edge to edge, so alpha alone cannot identify ink.
    float bareSkin = skin * (1. - mark.a) * (1. - face);
    #ifdef TORSO
      float neck = bareSkin * smoothstep(78., 81., vLocal.y) *
        (1. - smoothstep(2.94, 4.1, abs(vLocal.x))) * smoothstep(-.55, .42, vLocal.z);
    #endif
    vec3 delta = abs(vPaint - paper);
    float appliedInk = smoothstep(.12, .46, max(delta.r, max(delta.g, delta.b)));
    float yarn = (1. - skin) * (1. - appliedInk) * (1. - smoothstep(.24, .36, gloss));
  #endif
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
    #ifdef SOFT_KIT
      // Select the pigments here so there is only one shadow boundary.
      // The projected key widens it as a fold shrinks below a pixel.
      float amount = bareSkin + yarn;
      float pen = min(.19, .05 + .64 * fwidth(key));
      float lightPlane = smoothstep(.15 - pen, .15 + pen, key) * exposure;
      #ifdef TORSO
        lightPlane *= 1. - .83 * halfTone;
      #endif
      sun = mix(sun, lightPlane, amount);
      core = mix(core, smoothstep(-.26 - pen, -.26 + pen, key), amount);
      #ifdef TORSO
        // A single projected jaw shadow crosses the curved throat. The
        // tiny triangles where the clavicles meet can't split it into dots.
        float arc = vLocal.y - .117*vLocal.x*vLocal.x;
        float edgeWidth = .245 + .59 * fwidth(arc);
        sun = mix(sun, 1. - smoothstep(81.87-edgeWidth,81.87+edgeWidth,arc), neck);
        core = mix(core, 1., neck);
      #endif

      // Saturated fantasy skin keeps a neutral falloff. For human skin
      // warm the reflected half-tone and keep the deepest colour local.
      float natural = smoothstep(-.03, .05, paper.r - paper.g);
      vec3 warm = mix(vec3(.66), vec3(.86, .66, .61), natural);
      vec3 low = mix(vec3(.47), vec3(.73, .50, .47), natural);
      float cool = smoothstep(-.15, .18, max(paper.b, paper.g) - paper.r);
      vec3 shade = mix(vec3(.61, .43, .50), vec3(.45, .52, .69), cool);
      float wrap = 1. - smoothstep(.09, .86, key);
      vec3 undertone = 1. - wrap * mix(vec3(.06), vec3(.04, .067, .08), natural);
      shadowColor = mix(shadowColor, paper * warm * undertone, bareSkin);
      depthColor = mix(depthColor, paper * low * undertone, bareSkin);
      localColor = mix(localColor, paper * undertone, bareSkin);
      shadowColor = mix(shadowColor, paper * shade, yarn);
      depthColor = mix(depthColor, paper * shade * vec3(.61, .60, .69), yarn);
      localColor = mix(localColor, paper * (1.045 - .13 * wrap), yarn);
    #endif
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
