import {ShaderMaterial,type Material} from 'three';
import type {Paint} from '../../toon/rig';

// The additional kits carry heavier shadow shapes in their painted
// texture. Let more of that pigment through the shared cel lighting.
export function finishPortrait(material:Material){
  if(material instanceof ShaderMaterial)finish(material);
}

function finish(m:ShaderMaterial){
  m.defines={...m.defines,ILLUSTRATED_KIT:1};
  return m;
}

export function celPaint(paint:Paint):Paint{
  return {...paint,cloth:(...args)=>finish(paint.cloth(...args))};
}
