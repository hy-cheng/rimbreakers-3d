
import {likeness} from './sculpt';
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
 hair.position.set(0,808,28);
 hair.scale.set(1.005,1.09,1.205);
 root.add(makeKit());
 likeness(root,hair);
 if(tall)lengthen(root);
 outline(root);return root;
}
