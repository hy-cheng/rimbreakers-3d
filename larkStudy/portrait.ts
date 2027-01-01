import * as T from 'three';
import {valEye,eyeOffset} from '../toon/atelier/eyes';
import {Sculpt,dye} from '../toon/heads/sculpt';
import {portraits} from '../circuit/recruits/face/portraits';
import {profiles} from '../circuit/recruits/profiles';
import {unlit,key} from './surface';

const skin=profiles.lark.skin;
export function eyes(){
 const head=new Sculpt();
 const {socket,colours:[brow,iris,light],brow:[root,crest,tail,weight,,lift]}=portraits.lark;
 const offset=eyeOffset(socket),lash='#311A29';
 const z=(x:number,y:number)=> (83.2-.0128*(x*8.25)**2+.34*(y+2))/8.25;
 for(const s of [-1,1]){
  const dx=s*offset.x,dy=offset.y;
  valEye(head,s,skin,false,z,{socket,brow,iris,light,lash},
    (x,y,d)=>[x+dx,y+dy,z(x+dx,y+dy)+d]);
  const bend=T.MathUtils.clamp((crest-(root+tail)*.5)*.59,.13,.36);
  head.grid(42,5,(u,v)=>{
    const a=Math.sin(Math.PI*u),x=s*(.664+2.906*u)+.59*dx;
    const y=.74*dy+.87*(socket[2]-.138)*(u-.48)-1.028+.183*u+bend*a
      +weight*1.12*(v-.51)*a**.61*(1.43-u)+lift*.62*s;
    return {p:[x,y,z(x,y)+.24],c:dye(brow,lash,.41*(1-v))};
  });
 }
 const {mesh}=head.finish(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'Lark eyes');
 mesh.scale.set(8.25,9.6,8.25);mesh.position.y=886;
 return mesh;
}

export function complexion(){
 const mat=new T.ShaderMaterial({
  uniforms:{key,unlit,paper:{value:new T.Color(skin)}},
  vertexShader:`attribute vec3 rest;
   varying vec3 n,p;
   void main(){p=rest;n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n,p;
  uniform vec3 key,paper;
  uniform bool unlit;
  float bell(vec2 a){return exp(-dot(a,a));}
  float cut(float x,float w){return smoothstep(-w,w,x);}
  void main(){
   if(p.y<65.)discard;
   vec3 N=normalize(n);
   float y=p.y,x=abs(p.x),f=clamp(N.z,0.,1.);
   float face=smoothstep(805.,830.,y)*smoothstep(31.,67.,p.z);
   float light=dot(N,key)+.092*f+.12;
   float direct=cut(light-.108,.035),deep=1.-cut(light+.28,.035);
   float cheek=bell(vec2((x-23.)/12.,(y-855.)/6.));
   float orbit=bell(vec2((x-18.)/14.,(y-871.)/7.));
   float fringe=smoothstep(882.,898.,y+3.*sin(p.x*.18))*.62;
   float mask=bell(vec2(x/22.,(y-838.)/10.));
   float facial=cut(mix(light+.135,.62,clamp(2.5*mask,0.,1.)),.07)*(1.-fringe);
   direct=mix(direct,facial,face);
   float neck=smoothstep(784.,812.,y)*(1.-smoothstep(810.,822.,y))*(1.-smoothstep(39.,72.,p.z));
   direct*=1.-neck;
   vec3 c=mix(vec3(.72,.268,.177),paper,direct);
   c=mix(c,vec3(.42,.107,.095),(.63*deep+.34*neck)*(1.-face));
   c=mix(c,vec3(1.,.824,.713),.64*cut(light-.91,.03)*(1.-face));
   c+=vec3(.18,.12,.09)*(1.-smoothstep(.02,.24,f))*(1.-face);
   c=mix(c,vec3(.99,.176,.162),face*(.27*cheek+.18*orbit+.23*bell(vec2(x/7.,(y-851.)/5.))));
   c=mix(c,vec3(.87,.23,.18),.21*bell(vec2((x-76.)/25.,(y-262.)/16.)));
   float elbow=bell(vec2((x-181.)/22.,(y-636.)/15.));
   c=mix(c,vec3(.88,.29,.18),elbow*.18);
   float collar=bell(vec2((x-26.)/17.,(y-755.-.29*x)/1.55))*smoothstep(35.,49.,p.z);
   c=mix(c,vec3(.67,.255,.17),.59*collar);
   if(face>.45){
    float nose=bell(vec2((p.x-1.1+.48*(y-849.))/1.22,(y-849.)/2.1));
    float tip=bell(vec2((p.x-1.7)/.67,(y-850.)/1.15));
    c=mix(c,vec3(.63,.201,.133),.58*smoothstep(.17,.41,nose));
    c=mix(c,vec3(.34,.084,.073),tip*.54);
    float line=832.65+.012*x*x-.052*p.x;
    float lips=bell(vec2(x/10.,(y-line+.6)/2.25));
    c=mix(c,vec3(.74,.163,.172),.50*lips);
    float stroke=(1.-smoothstep(.31,.88,abs(y-line)))*(1.-smoothstep(10.,13.,x));
    c=mix(c,vec3(.084,.019,.025),stroke);
    c=mix(c,vec3(1.,.91,.80),bell(vec2((p.x+1.4)/1.8,(y-853.)/1.1))+
      bell(vec2((p.x+1.)/3.,(y-830.2)/.56)));
   }
   gl_FragColor=vec4(unlit?paper:c,1.);
   #include <colorspace_fragment>
  }`
 });
 mat.userData.ink=.78;mat.userData.base=skin;
 return mat;
}
