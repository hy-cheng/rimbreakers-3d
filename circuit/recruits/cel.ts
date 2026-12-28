import {ShaderMaterial,type Material} from 'three';
import {gouache} from '../../toon/looks';
import type {Paint} from '../../toon/rig';

// Replace only the final wash on these materials. Preserve face masks,
// moving fringe depth, expression ink and stadium shadow sampling.
const cel = /* glsl */`
  {
    float value=dot(paper,vec3(.24,.68,.08));
    float soft=clamp(lit,0.,1.);
    float wrap=smoothstep(-.5,.94,key);
    float plane=mix(soft,.29*wrap+.71*soft,1.-face);
    vec3 halfTone=mix(vec3(.52,.50,.71),vec3(.81,.50,.46),skin);
    vec3 shade=paper*halfTone+vec3(.005,.004,.013)*(.62+value);
    vec3 lightInk=paper*vec3(1.055,.995,.965)+vec3(.008,.003,.003);
    vec3 cel=mix(shade,lightInk,plane)*(1.-.43*occ);
    float rim=(1.-smoothstep(.04,.32,facing))*smoothstep(-.48,.5,world.y);
    float warmth=skin*(1.-face)*smoothstep(-.43,-.05,key)*(1.-smoothstep(.01,.3,key));
    cel+=vec3(.067,.012,.002)*warmth;
    cel+=rim*(1.-.92*face)*(paper+.12)*vec3(.31,.25,.28);
    #ifdef PRINT
      float spec=cut(sheen,.944-.035*gloss,.036)*plane;
      cel+=vec3(.076,.059,.043)*spec*(.24+gloss)*(1.-.64*skin);
      base=mix(base,cel,.88-.34*mark.a);
    #else
      // Keep painted streaks continuous across small strand surfaces.
      float lock=smoothstep(.042,.23,hair);
      vec3 fibre=paper*mix(vec3(.62,.56,.71),vec3(1.09,1.01,.99),.54*wrap+.46*soft);
      fibre+=rim*vec3(.069,.052,.048)+ribbon*soft*(paper+.04)*.14;
      base=mix(base,mix(cel,fibre,lock),.81+.15*lock);
    #endif
  }
`;

export function finishPortrait(material:Material){
  if(material instanceof ShaderMaterial)finish(material);
}

function finish(m:ShaderMaterial){
  if(!m.fragmentShader.includes(gouache))throw Error('Circuit paint pass missing');
  m.fragmentShader=m.fragmentShader.replace(gouache,cel);
  return m;
}

export function celPaint(paint:Paint):Paint{
  return {...paint,cloth:(...args)=>finish(paint.cloth(...args))};
}
