import { Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, type Object3D } from 'three';

// Separate the short wind ripples from the long swell. The colour falls off
// with depth near the quay and becomes hazier towards the painted shoreline.
export function harbourWater(root:Object3D,level:number) {
  const time={value:0};
  const water=new Mesh(new PlaneGeometry(254,254).rotateX(-Math.PI/2),new ShaderMaterial({
    toneMapped:false, fog:true, uniforms:{...UniformsUtils.clone(UniformsLib.fog),time},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 place;
      void main(){
        place=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(place,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 place;
      uniform float time;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=place.xz;
        vec3 ray=normalize(place-cameraPosition);
        float dist=length(p);
        float swell=noise(.16*p+vec2(.07,-.11)*time);
        vec2 q=vec2(.82*p.x+.23*p.y,p.y*3.1-.32*p.x+2.*swell);
        float chop=noise(q+vec2(.28,-.67)*time);
        float crest=noise(q*2.8+vec2(-.23,.54)*time);
        float fine=1.-smoothstep(.3,1.6,length(fwidth(q)));
        float wave=mix(chop,.52*chop+.48*crest,fine);
        float shoal=1.-smoothstep(19.,55.,dist+swell*12.);
        vec3 blue=mix(vec3(.035,.31,.54),vec3(.05,.50,.61),shoal);
        blue+=vec3(.06,.18,.19)*(swell-.45);
        blue+=vec3(.26,.4,.38)*(wave-.5);
        float sun=pow(max(0.,dot(ray.xz,vec2(.68,-.733))),12.);
        blue+=vec3(.87,.89,.81)*smoothstep(.78-.2*sun,.88-.15*sun,wave);
        blue=mix(blue,vec3(.25,.55,.8),.43*smoothstep(65.,125.,dist));
        gl_FragColor=vec4(blue,1.);
        #include <fog_fragment>
      }`,
  }));
  water.position.y=level;
  water.name='Inner harbour';
  water.onBeforeRender=()=>{time.value=performance.now()*.001;};
  root.add(water);
}
