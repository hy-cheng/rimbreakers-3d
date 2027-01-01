import * as T from 'three';
import data from './anatomy.json';
import {paint} from './surface';
import {loft,line,add} from './shape';
import {footwear} from './footwear';
const wine=paint('#740c2c','#420e22',1,'#98213e'),cream=paint('#fff2e6','#d9b3ac',.65,'#fffdf4');
export function body(hero:boolean){
 const g=new T.Group();
 const positions=[],arms=[],rest=[];
 for(let i=0;i<data.points.length;i+=4){
  let x=data.points[i]/100,y=data.points[i+1]/100,z=data.points[i+2]/100;
  const arm=data.points[i+3]/100;
  rest.push(y);if(hero&&arm<0){
   const mix=T.MathUtils.smoothstep(-arm,.05,.96);
   const a=-.53*T.MathUtils.smoothstep(756-y,0,62);
   const b=1.37*T.MathUtils.smoothstep(655-y,0,65);
   const twist=-1.15*T.MathUtils.smoothstep(555-y,0,67);
   const wx=x+139,wz=z-8;
   x=-139+wx*Math.cos(twist)-wz*Math.sin(twist);
   z=8+wx*Math.sin(twist)+wz*Math.cos(twist);
   const c=Math.cos(a),s=Math.sin(a),dx=x+123,dy=y-622;
   const ex=-95-28*c+118*s,ey=740-28*s-118*c;
   const u=Math.cos(b)*dx-Math.sin(b)*dy,v=Math.sin(b)*dx+Math.cos(b)*dy;
   x+=mix*(ex+c*u-s*v-x);y+=mix*(ey+s*u+c*v-y);
   z+=mix*T.MathUtils.smoothstep(-dy,0,152)*55;
  }
  positions.push(x,y,z);arms.push(arm);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('arm',new T.Float32BufferAttribute(arms,1));
 geo.setAttribute('rest',new T.Float32BufferAttribute(rest,1));geo.setIndex(data.indices);geo.computeVertexNormals();
 const skin=paint('#ffc6a6','#dc896e',.64,'#ffe0c6');
 skin.vertexShader='attribute float arm,rest;varying float ry;varying float a;varying vec3 p;'+skin.vertexShader.replace('n=normalize','ry=rest;p=position;a=arm;n=normalize');
 skin.fragmentShader='varying float ry;varying float a;varying vec3 p;'+skin.fragmentShader.replace('gl_FragColor=vec4(unlit?base:c,1.);',`
    if(unlit)c=base;
    float y=ry;
    if(a<-.66&&y<690.&&y>493.) c*=vec3(.20,.008,.047);
    if(abs(a)>.7&&y>489.&&y<517.)c*=abs(y-503.)<5.?vec3(1.,1.48,1.72):vec3(.16,.006,.039);
    if(!unlit&&y>789.&&y<834.)c*=mix(1.,.52,smoothstep(795.,817.,y)*(1.-smoothstep(809.,824.,y)));
    gl_FragColor=vec4(c,1.);`);
 add(g,geo,skin,'Anatomy');
 for(const s of [-1,1]){
 const sock=(m:T.Material,y:number,end:number,r:number)=>{
  loft(g,m,'Ribbed knit',[[68*s,y,-13,r-1,r-1],[68*s,y-1.5,-13,r,r],[68*s,end+1,-13,r,r],[68*s,end,-13,r-.5,r-.5]]);
 };
 sock(cream,143,69,19.4);sock(cream,144,136,21);
 sock(wine,133,125,20.4);sock(wine,119,111,20.2);
 const knit=paint('#e8c9c0','#bd8f87',0);
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,x=68*s+19.4*Math.sin(a),z=-13+19.4*Math.cos(a);
  line(g,knit,.37,[x,109,z],[x,97,z],[x,84,z]);
 }
 footwear(g,s);
}
return g;
}
