
import {makeHead} from './head';
import {makeKit} from './kit';
import {body} from './body';
import {lengthen} from './proportions';
import {outline} from './surface';

export function build(bare=false,tall=false){
 const root=body(bare);
 if(bare){
  for(const o of root.children)if(o.name==='Footwear')o.visible=false;
  if(tall)lengthen(root);
  return root;
 }
 const hair=makeHead();
 hair.position.set(0,807,32);
 hair.scale.set(1.025,1.195,1.24);
 root.add(hair,makeKit());
 if(tall)lengthen(root);
 outline(root);return root;
}
