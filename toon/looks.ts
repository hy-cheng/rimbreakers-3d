// Model-space paint. Blend broad lavender shadows with a warm top light.
// Body printing keeps a smaller wash, and the recessed seam stays unlit.
export const gouache = /* glsl */`
      {
        float uplight=smoothstep(-.48,.86,world.y);
        float shine=clamp(gloss,0.,1.);
        float pigment=dot(paper,vec3(.24,.68,.08));
        float shade=1.-clamp(lit,0.,1.);
        float lip=1.-.9*face;
        float groove=1.-.49*occ;
        vec3 finish;
        // A warm key above a lavender bounce. Broad half tones retain
        // concave form while the texture of each lock stays intact.
        float roll=smoothstep(-.58,.94,key);
        float washLight=mix(.68*roll+.32*lit,.32*roll+.68*lit,face);
        vec3 cool=paper*mix(vec3(.49,.46,.78),vec3(.72,.41,.55),skin)
                 +vec3(.022,.018,.055)*(.76+pigment*.49);
        vec3 sunny=paper*vec3(1.087,1.015,.911)+vec3(.034,.018,.022);
        vec3 clay=mix(cool,sunny,washLight);
        float ochre=(1.-smoothstep(.016,.27,abs(key-.16)))*lip;
        clay+=ochre*(paper+.04)*vec3(.14,-.072,-.09);
        float brush=.24*cut(key,.76,.052)+.76*smoothstep(.21,1.,sheen);
        finish=clay*groove+lip*brush*vec3(.061,.038,.031)*(.55+1.03*shine);
        finish+=shade*(.31+.69*uplight)*vec3(.022,.012,.045);
        finish+=lip*(1.-smoothstep(.0,.39,facing))*vec3(.066,.035,.031);
        float amount=.94;
        #ifdef PRINT
          // Leave the printed crest and jersey number legible at 1x.
          amount*=1.-.69*mark.a;
        #endif
        #ifdef GUSSET
          amount=0.;
        #endif
        base=mix(base,max(vec3(0.),finish),amount);
      }
`;
