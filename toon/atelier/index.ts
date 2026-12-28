import {Mesh,ShaderMaterial} from 'three';
import fit from '../cuts.json';
import {athleteKit} from '../kit';
import {signatureKit,type Body} from '../roster';
import {assembleModel,type Paint} from '../rig';
import {createHead} from '../heads';
import {valHair} from '../heads/val';
import {atelierFace} from './face';
import {tailor} from './tailor';

// Warm wrapped key, sky fill, cool kicker and GGX highlights in linear light.
const studio=`{
  vec3 V=normalize(eye*mat3(viewMatrix));
  vec3 L=normalize(vec3(-.61,.78,.85));
  vec3 H=normalize(V+L);
  float NL=dot(world,L), NV=max(.001,dot(world,V)), NH=max(.001,dot(world,H));
  float wrap=.075+.21*skin;
  vec3 sky=mix(vec3(.28,.214,.229),vec3(.46,.53,.65),world.y*.5+.5);
  float kicker=max(0.,dot(world,normalize(vec3(.65,.41,-.86))));
  float rough=mix(.72,.37,clamp(gloss,0.,1.));
  float a2=pow(rough,4.);
  float den=NH*NH*(a2-1.)+1.;
  float D=a2/(PI*den*den);
  float k=(rough+1.)*(rough+1.)*.125;
  float spec=.009*D*max(0.,NL)/((NV*(1.-k)+k)*(max(0.,NL)*(1.-k)+k));
  vec3 bulb=vec3(1.02,.88,.79);
  vec3 soft=paper*(sky+bulb*max(0.,(NL+wrap)/(1.+wrap))+vec3(.62,.74,.93)*kicker);
  soft+=skin*paper*vec3(.22,.045,.015)*(1.-abs(NL));
  soft+=spec*bulb+vec3(.36,.48,.72)*kicker*pow(1.-min(1.,NV),3.);
  soft*=.88-.39*clamp(occ,0.,1.);
  #ifdef TORSO
    soft*=1.-.36*halfTone;
  #endif
  #ifndef PRINT
    soft*=1.-clamp(fringe,0.,1.)*vec3(.19,.25,.28);
  #endif
  base=mix(soft,base,illustration);
  #ifndef PRINT
    // Let the hand-shaped face mask lead while cloth keeps its soft key.
    float portraitWeight=face*illustration*(1.-illustration);
    base=mix(base,paper*mix(vec3(.81,.61,.61),vec3(1.02,.97,.95),lit),
      1.94*portraitWeight);
    // The face mask follows head yaw. Keep normal-driven highlights off
    // the cheeks and confine the light accent to a small nasal plane.
    float cheek=vLocal.x*sign(vSunLocal.x)+.22*sin(vLocal.y*1.2);
    float cutoff=mix(-5.4,.4,smoothstep(.21,.65,azimuth));
    float mask=min(directFace,smoothstep(cutoff-.065,cutoff+.065,cheek));
    vec3 plane=paper*mix(vec3(.82,.57,.61),vec3(1.01,.975,.99),mask);
    plane*=1.-.22*fringe;
    vec2 tip=(vLocal.xy-vec2(.105*sign(vSunLocal.x),-3.79))/vec2(.21,.32);
    float glint=1.-smoothstep(.75,1.06,abs(tip.x)+abs(tip.y));
    plane=mix(plane,vec3(1.,.92,.82),glint*(.28+.42*directFace));
    base=mix(base,plane,face*portraitMask);
  #endif
}`;

export function valStudy(body:Body,paint:Paint){
  if(body.id!=='val')throw new Error('Val fitting only');
  const kit=athleteKit(body,paint,signatureKit('val'),fit.val);
  tailor(kit);
  const portrait=paint.portrait();
  const head=createHead('val',body.skin,portrait,(face,hair,anchor)=>{
    atelierFace(face,body.skin);
    valHair(hair,anchor,true);
    hair.tube([[-1.3,6.6,2.65,.022],[-2.65,7.43,2.51,.067],[-4.47,7.03,2.12,.049],
      [-5.53,5.72,1.81,.006]],'#BF2B39',[.18,0,.65]);
    hair.tube([[-.82,6.76,2.43,.048],[1.3,7.55,1.45,.066],[3.75,6.44,.5,.032],
      [4.94,4.25,.26,.004]],'#DE4444',[.21,0,.68]);
  });
  const model=assembleModel(kit,head,portrait,paint);
  const illustration={value:0};
  const portraitMask={value:0};
  const lines:Mesh[]=[];
  const seen=new Set<ShaderMaterial>();
  model.group.traverse(o=>{
    if(!(o instanceof Mesh)||!(o.material instanceof ShaderMaterial))return;
    const mat=o.material;
    if(mat.defines.CONTOUR){lines.push(o);return;}
    if(seen.has(mat))return;
    seen.add(mat);
    const output='gl_FragColor = vec4(mix(base,paper,protectedInk),1.);';
    if(!mat.fragmentShader.includes(output))throw new Error('Unknown Val surface');
    if(mat.name==='jacket'){
      mat.fragmentShader=mat.fragmentShader.replace('float shadow = getShadowMask();',`
        float band=abs(vLocal.y-72.1+.15*vLocal.z);
        float width=max(.03,fwidth(band));
        float badge=1.-smoothstep(1.1-width,1.1+width,band);
        float trim=1.-smoothstep(.088-width,.088+width,abs(band-.86));
        paper=mix(paper,mix(vec3(.078,.009,.023),vec3(.98,.54,.105),trim),badge);
        float shadow = getShadowMask();`);
    }
    mat.uniforms.illustration=illustration;
    mat.uniforms.portraitMask=portraitMask;
    mat.fragmentShader='uniform float illustration, portraitMask;\n'+mat.fragmentShader.replace(output,studio+output);
  });
  function light(mode:'natural'|'hybrid'|'anime'|'portrait'){
    illustration.value=mode==='natural'?0:mode==='anime'?1:.52;
    portraitMask.value=mode==='portrait'?.93:0;
    for(const edge of lines)edge.visible=mode!=='natural';
  }
  light('natural');
  return {...model,light};
}
