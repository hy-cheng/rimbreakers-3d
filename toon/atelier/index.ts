import {Mesh,ShaderMaterial} from 'three';
import fit from '../cuts.json';
import {signatureKit,type Body} from '../roster';
import {makeModel,type Paint} from '../rig';

// Optional light comparison for the same production character.
export function valStudy(body:Body,paint:Paint){
  if(body.id!=='val')throw new Error('Val fitting only');
  const model=makeModel(body,signatureKit('val'),paint,fit.val);
  const lines:Mesh[]=[];
  const seen=new Set<ShaderMaterial>();
  model.group.traverse(o=>{
    if(!(o instanceof Mesh)||!(o.material instanceof ShaderMaterial))return;
    const mat=o.material;
    if(mat.defines.CONTOUR){lines.push(o);return;}
    seen.add(mat);
  });
  function light(mode:'natural'|'hybrid'|'anime'|'portrait'){
    for(const mat of seen){
      mat.uniforms.illustration.value=mode==='natural'?0:mode==='hybrid'?.52:1;
      if(mat.uniforms.portraitMask)mat.uniforms.portraitMask.value=mode==='portrait'?.93:0;
    }
    for(const edge of lines)edge.visible=mode!=='natural';
  }
  return {...model,light};
}
