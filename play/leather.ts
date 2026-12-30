import {BackSide,Color,Group,Mesh,ShaderMaterial,SphereGeometry} from 'three';
import {momentBall,momentHead,momentUniforms} from '../3d/momentLight';

// The color planes and twin white edge come from the original Live
// basketball. Seams follow the rotating leather. The light stays in
// camera space, like the warm top-left brush stroke in the drawing.
export function paintedBall(){
  const ball=new Group();
  const sphere=new SphereGeometry(6.65,80,56);
  const vertexShader=`
    varying vec3 surface,eye,local;
    void main(){
      surface=normalMatrix*normal;
      local=normal;
      vec4 p=modelViewMatrix*vec4(position,1.);
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`;
  const leather=new ShaderMaterial({toneMapped:false,vertexShader,
    uniforms:{...momentUniforms(),base:{value:new Color('#DF7435')},shadow:{value:new Color('#A74625')},
      shine:{value:new Color('#FA9D51')},glint:{value:new Color('#FFE6BC')},
      ink:{value:new Color('#411D1D')}},
    fragmentShader:`
      varying vec3 surface,eye,local;
      uniform vec3 base,shadow,shine,glint,ink;
      ${momentHead}
      float cut(float d,float t){
        float a=max(.003,.58*fwidth(d));
        return smoothstep(t-a,t+a,d);
      }
      void main(){
        vec3 n=normalize(surface),v=normalize(eye),p=normalize(local);
        float front=max(dot(n,v),0.);
        vec2 uv=n.xy-v.xy*front;
        float sun=dot(n,normalize(vec3(-.33,.83,.54)));
        float plane=sun+.047*sin(uv.x*6.4+uv.y);
        vec3 color=mix(shadow,base,cut(plane,.065));
        color=mix(color,shine,cut(plane,.838)*.93);
        color=mix(color,glint,.77*(1.-cut(front,.36))*cut(uv.y+.52*uv.x,.64));
        vec2 mark=mat2(.85,-.53,.53,.85)*(uv-vec2(-.41,.65));
        color=mix(color,glint,.89*(1.-cut(length(mark*vec2(1.,3.1)),.155)));
        float bend=.37+.25*(p.x*p.x-p.z*p.z)/max(.001,dot(p.xz,p.xz));
        float d=min(min(abs(p.x),abs(p.z)),abs(abs(p.y)-bend));
        float aa=max(.001,fwidth(d)*.62);
        float seam=1.-smoothstep(.031-aa,.031+aa,d);
        color=mix(color,ink,max(seam,1.-cut(front,.276)));
        ${momentBall}
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`});
  const core=new Mesh(sphere,leather);
  core.castShadow=true;
  ball.add(core);

  // A depth-tested back shell lets fingers, the rim-side arm and defenders
  // occlude the white stroke. No blur filter on the court or the HUD.
  const edge=new ShaderMaterial({toneMapped:false,transparent:true,depthWrite:false,
    side:BackSide,vertexShader,fragmentShader:`
      varying vec3 surface,eye;
      void main(){
        float view=abs(dot(normalize(surface),normalize(eye)));
        float r=1.235*sqrt(max(0.,1.-view*view));
        float a=.68*(1.-smoothstep(1.06,1.137,r))+.21*(1.-smoothstep(1.10,1.235,r));
        gl_FragColor=vec4(1.,1.,1.,a);
        #include <colorspace_fragment>
      }`});
  const halo=new Mesh(sphere,edge);
  halo.scale.setScalar(1.235);halo.name='White halo';
  ball.add(halo);ball.name='Basketball';
  return ball;
}
