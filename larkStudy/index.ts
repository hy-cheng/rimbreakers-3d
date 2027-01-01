import * as T from 'three';
import {makeHead} from './head';
import {makeKit} from './kit';
import {body} from './body';
import {outline} from './surface';

export function build(hero=false){
 const root=new T.Group(),head=makeHead();
 head.position.y=824;
 if(hero)head.rotation.set(-.14,-.14,-.065);
 root.add(body(hero),makeKit(),head);
 outline(root);return root;
}
