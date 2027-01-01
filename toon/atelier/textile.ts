// Choose the grain at kit construction. Team colour changes the pigment,
// never the material. The workwear and jersey cuts share a vest panel.
const woven = new Set([
  'landlord','mack','bram','koa','brick','slim','len','vera','chuck',
  'jun','odette','mei','kenji','toshi','goro','riggs','dash','zola',
  'cruz','chief','ember','ro','buzzer','super','reef','fader','kitt','leni','bly','indy'
]);

export function clothFinish(panel:string,sheet=''){
  switch(panel){
    // Short sleeves share a material with bare arms. The per-vertex skin
    // channel, rather than the panel label, marks the exact cuff boundary.
    case 'skin': case 'arm': return woven.has(sheet.split(' ')[0])?2:4;
    case 'vest': return woven.has(sheet.split(' ')[0])?2:1;
    case 'shorts': case 'Folded cloth': return 2;
    case 'Costume hardware': return 5;
    case 'belt': case 'sock': case 'cuff': case 'collar': return 3;
    case 'jacket': case 'tights': return 4;
    default: return 0;
  }
}

// Project in bind space so yarn moves with the skinned garment, including
// across atlas splits. Fade the fine return first, then the larger loops.
// The weave is a faint print over the flat tone. It never adds a sheen.
export const textile = /* glsl */`
  #ifdef TEXTILE
  {
    float cloth=(1.-skin)*(1.-smoothstep(.24,.43,gloss));
    #if TEXTILE == 5
      // Only the sewn pockets and fabric tapes share the garment grain.
      // The same batch includes leather, painted enamel and metal.
      cloth*=1.-smoothstep(.076,.119,gloss);
    #endif
    float illumination=.28+.72*lit;
    float detail=1.-smoothstep(.144,.327,footprint);
    float fine=1.-smoothstep(.067,.146,footprint);
    float returnLight=smoothstep(.58,.96,sheen)*illumination;
    float grain=0.;
    #if TEXTILE == 1
      // Jersey: staggered vent holes with a raised loop on the sunward lip.
      if(detail>0.){
        vec2 u=vLocal.xz*8.9;
        float v=vLocal.y*9.7;
        vec2 weft=cos(u)*cos(v);
        float hole=mix(weft.x,weft.y,vSideWeave);
        float lip=mix(sin(u.x),sin(u.y),vSideWeave)*cos(v);
        grain=.023*hole-.36*smoothstep(.45,.965,hole)
             +.145*lip*smoothstep(.02,.58,hole)*illumination;
        grain+=fine*.052*cos(v*2.);
      }
    #elif TEXTILE == 2 || TEXTILE == 5
      // Twill: broad bias with the return thread picked out in close-up.
      if(detail>0.){
        vec2 bias=vLocal.xz*8.6+vLocal.y*6.7;
        vec2 ridges=sin(bias);
        grain=mix(ridges.x,ridges.y,vSideWeave)*(.077+.06*returnLight);
        grain+=fine*.044*cos(vLocal.y*22.);
        // Bright cotton needs a broken bias rather than a continuous stripe.
        grain*=mix(.71,.28,smoothstep(.23,.83,dot(paper,vec3(.3,.59,.11))));
        grain*=.82+.18*cos(vLocal.y*13.);
      }
    #elif TEXTILE == 3
      #if defined(GREENHOUSE) && defined(BELT)
        // One continuous elastic knit around the waist. Differentiate
        // the angle analytically so the back seam wraps with no blank rib.
        vec2 at = vLocal.xz;
        vec2 tangent = vec2(at.y, -at.x) * (96. / (2. * PI * max(.01, dot(at, at))));
        vec2 pitch = vec2(dot(tangent, dFdx(at)), dot(tangent, dFdy(at)));
        detail = 1. - smoothstep(1. / 8., 1. / 3., length(pitch));
        if (detail > 0.) {
          float phase = 96. * atan(at.x, at.y);
          float rib = cos(phase);
          grain = .18 * rib - .073 * rib * rib + .061 * sin(phase) * illumination;
        }
      #else
        // Rib knit: rounded vertical wales over finer crosswise stitches.
        if(detail>0.){
          vec2 wale=cos(vLocal.xz*10.9);
          float rib=mix(wale.x,wale.y,vSideWeave);
          grain=.132*rib-.058*rib*rib+fine*.06*cos(vLocal.y*23.+rib);
        }
      #endif
    #else
      // Stretch shell: low relief with a rolling satin highlight.
      if(detail>0.){
        vec2 knit=cos(vLocal.xz*12.1);
        grain=.126*mix(knit.x,knit.y,vSideWeave)*cos(vLocal.y*8.2);
        grain+=fine*.054*sin(vLocal.y*22.)*returnLight;
      }
    #endif
    // Leave ink edges crisp, including opaque club artwork on darker dye.
    float finish=cloth*(1.-.21*mark.a);
    #if defined(JERSEY) && TEXTILE == 2
      // Cutouts and open jackets carry opaque skin in the printed sheet.
      finish*=1.-smoothstep(.94,1.,mark.a);
    #endif
    base+=finish*(base+.014)*detail*grain*.45;
    #ifdef SOFT_KIT
      // Folded tape is sewn with a .16 contour and a raised .235 crest.
      // A narrow contour alone can also be a whole trouser leg.
      float tape = 1. - smoothstep(.001, .005, abs(vMaterial.w - .16));
      float crest = smoothstep(.114, .225, gloss) * (1. - smoothstep(.031, .135, occ));
      base += (paper + .032) * yarn * tape * crest * detail * (.135 + .23 * illumination);
    #endif
    base=max(base,vec3(0.));
  }
  #endif
`;
