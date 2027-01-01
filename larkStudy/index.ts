
import {makeHead} from './head';
import {makeKit} from './kit';
import {body} from './body';
import {outline} from './surface';

export function build(bare=false){
 const root=body(bare);
 if(bare){
  for(const o of root.children)if(o.name==='Footwear')o.visible=false;
  return root;
 }
 const hair=makeHead();
 hair.position.set(0,807,32);
 hair.scale.set(1.025,1.195,1.24);
 root.add(hair,makeKit());
 outline(root);return root;
}
