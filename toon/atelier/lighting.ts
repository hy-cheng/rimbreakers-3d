// Every athlete is drawn at illustration 1: flat cel tones only. The soft
// wrapped key, sky fill and GGX pass remains for the natural study in index.ts.
export const studio=`{
  if(illustration<1.){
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
  }
  #ifndef PRINT
    // Let the hand-shaped face mask lead while cloth keeps its soft key.
    float portraitWeight=face*illustration*(1.-illustration);
    base=mix(base,paper*mix(vec3(.81,.61,.61),vec3(1.02,.97,.95),lit),
      1.94*portraitWeight);
    // The face mask follows head yaw. Keep normal-driven highlights off
    // the cheeks and confine the light accent to a small nasal plane.
    float cheek=vLocal.x*clamp(vSunLocal.x*24.,-1.,1.)+.22*sin(vLocal.y*1.2);
    float cutoff=mix(-5.4,.4,smoothstep(.21,.65,azimuth));
    float mask=min(directFace,smoothstep(cutoff-.03,cutoff+.03,cheek));
    vec3 plane=paper*mix(vec3(.82,.57,.61),vec3(1.01,.975,.99),mask);
    plane*=1.-.22*cut(fringe,.45,.02);
    vec2 tip=(vLocal.xy-vec2(.105*sign(vSunLocal.x),noseY))/vec2(.21,.32);
    #if defined(AMBER_EYES) && !defined(MENS_EYE_HEIGHT)
      // A small tapered accent rolls off the actual nasal ridge.
      float glint=.72*(1.-smoothstep(.23,.91,length(vec2(1.28*tip.x+.36*tip.y,tip.y))));
    #else
      float glint=1.-smoothstep(.75,1.06,abs(tip.x)+abs(tip.y));
    #endif
    plane=mix(plane,mix(paper,vec3(1.,.92,.82),smoothstep(.02,.92,paper.r)),glint*(.28+.42*directFace));
    base=mix(base,plane,face*portraitMask);
  #endif
}`;
