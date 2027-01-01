import * as T from 'three';
import {build} from './index';
import {unlit} from './surface';
export function studio(){
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,4000);
 const models=[build(),build(true)];scene.add(...models);
 const draw=(angle:number,height:number,y:number,w:number,h:number,hero=false,flat=false)=>{
   unlit.value=flat;r.setSize(w,h,false);
   models[0].visible=!hero;models[1].visible=hero;
   scene.rotation.y=angle*Math.PI/180;
   cam.position.set(0,y,2000);cam.top=height/2;cam.bottom=-cam.top;
   cam.right=cam.top*w/h;cam.left=-cam.right;cam.updateProjectionMatrix();r.render(scene,cam);
   return r.domElement;
 };
 return {draw,canvas:r.domElement};
}
