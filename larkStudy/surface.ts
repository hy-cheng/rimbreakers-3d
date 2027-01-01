import * as T from 'three';

export const unlit={value:false};
export const key={value:new T.Vector3(-.48,.78,.44).normalize()};

export function paint(baseHex:string,shadowHex?:string,outlineWidth=.85,highlightHex?:string){
  const base=new T.Color(baseHex);
  const shade=shadowHex?new T.Color(shadowHex):base.clone().multiply(new T.Color(.56,.46,.52));
  const shine=highlightHex?new T.Color(highlightHex):base.clone().lerp(new T.Color(1,.86,.78),.035);
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{base:{value:base},shade:{value:shade},shine:{value:shine},key,unlit},
    vertexShader:`varying vec3 n;
    void main(){n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
    uniform vec3 base,shade,shine,key;
    uniform bool unlit;
    void main(){
      vec3 N=normalize(n); if(N.z<0.) N=-N;
      float d=dot(N,key);
      vec3 c=mix(shade,base,.14*smoothstep(-.45,.45,d)+.86*smoothstep(-.115,-.055,d));
      c=mix(c,shine,.31*smoothstep(.22,.8,d)+.69*smoothstep(.819,.86,d));
      c=mix(c,shine,.65*smoothstep(.84,.93,dot(N,normalize(vec3(.93,.35,-.15)))));
      gl_FragColor=vec4(unlit?base:c,1.);
      #include <colorspace_fragment>
    }`
  });
  m.userData.ink=outlineWidth;
  m.userData.base=baseHex;
  return m;
}

// Hull expansion in view-space reference units, even on scaled components.
export function outline(root:T.Object3D){
  const solids:T.Mesh[]=[];
  root.traverse(o=>{if(o instanceof T.Mesh&&o.material.userData?.ink>0)solids.push(o)});
  for(const m of solids){
    if(Array.isArray(m.material))continue; const amount=m.material.userData.ink;
    const shell=new T.Mesh(m.geometry,new T.ShaderMaterial({
      side:T.BackSide,defines:m.name==='Anatomy'?{BODY_INK:1}:{},uniforms:{width:{value:amount},color:{value:new T.Color(m.material.userData.base).multiplyScalar(.055).add(new T.Color('#180d19'))}},
      vertexShader:`uniform float width;
      #ifdef BODY_INK
       attribute vec3 rest;
       varying vec3 original;
      #endif
      void main(){
        #ifdef BODY_INK
         original=rest;
        #endif
        vec4 q=modelViewMatrix*vec4(position,1.);
        q.xyz+=normalize(normalMatrix*normal)*width;
        q.z-=width*1.2;
        gl_Position=projectionMatrix*q;
      }`,
      fragmentShader:`uniform vec3 color;
      #ifdef BODY_INK
        varying vec3 original;
      #endif
      void main(){
        #ifdef BODY_INK
          if(original.y<65. || (original.y>821. && original.z>57. && abs(original.x)<32.))discard;
        #endif
        gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
      }`
    }));
    shell.name='Silhouette';shell.renderOrder=1;m.add(shell);
  }
}
