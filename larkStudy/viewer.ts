import * as T from 'three';
import {build} from './index';
import {unlit} from './surface';
export function studio(){
 const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.localClippingEnabled=true;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,4000);
 const models=[build(),build(true),build(false,true),build(true,true)];scene.add(...models,new T.HemisphereLight(0xe2eeff,0x9390ad,1.58));
 for(const [x,y,z,f] of [[-4,7,4,2.45],[3,3,-4,2.6]]){
  const l=new T.DirectionalLight(0xffffff,f);l.position.set(x,y,z);scene.add(l);
 }
 const draw=(angle:number,height:number,y:number,w:number,h:number,bare=false,flat=false,tall=true)=>{
   unlit.value=flat;r.setSize(w,h,false);
   models.forEach((model,i)=>model.visible=i===Number(bare)+2*Number(tall));
   for(const model of models)model.rotation.y=angle*Math.PI/180;
   cam.position.set(0,y,2000);cam.top=height/2;cam.bottom=-cam.top;
   cam.right=cam.top*w/h;cam.left=-cam.right;cam.updateProjectionMatrix();r.render(scene,cam);
   return r.domElement;
 };
 return {draw,canvas:r.domElement};
}
