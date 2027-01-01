import {
  BufferGeometry,Color,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,Group,Mesh,
  PlaneGeometry,ShaderMaterial,Vector3,type Scene
} from 'three';
import type { GearCue, GearView } from '../circuit/gearTypes';
import type { Moment } from '../play/moment';
import { PlayPhase, type MatchState } from '../../sim/types';
import type { createPaint } from '../toon/paint';

// Original court choreography. Separate the moving source, contact and
// world-space afterimage, as in Greenhouse's Rivet skill drivers.
const colors={
  sweep:['#12c9fc','#b3fff0'],strike:['#ff4931','#ffd84b'],burst:['#f73816','#ffba29'],
  claw:['#e5085a','#ffbeb0'],bell:['#704aff','#65eeff'],bloom:['#00ba83','#daff58'],
  sunwheel:['#ff8506','#fff67e'],storm:['#3633d3','#3beaff']
};
export type Style=keyof typeof colors;
const groups:Record<Style,string[]>={
  sweep:['sideStepper','happyFeet','personalSpace','headStart','oneWay','ghostPass'],
  strike:['glassArtist','cloudWalker','fadeOnly','airMail','heatCheck','captainHook'],
  burst:['diesel','runway','frequentFlyer','tooSmall'],
  claw:['noFly','butterfingers','pickpocket'],
  bell:['mobileWall','rollGod','bigPost'],bloom:['pitStop','secondServing','highRise','dimer','frontcourt'],
  sunwheel:['spinCycle','afterburner'],storm:['overdrive']
};
const itemStyle=new Map(Object.entries(groups).flatMap(([k,ids])=>ids.map(id=>[id,k as Style] as const)));
export function gearStyle(c:GearCue):Style {
  return itemStyle.get(c.id)??(c.phase==='shot'?'strike':c.phase==='pass'?'sweep':
    c.phase==='launch'?'burst':c.phase==='post'?'bell':'bloom');
}
export function ultimateStyle(m:Moment):Style{
  if(m.defense)return /wall|stop|slam/i.test(m.name)?'bell':'claw';
  if(m.kind==='shake'||m.kind==='stepback')return 'sweep';
  if(m.kind==='between'||/spin|orbit|hook/i.test(m.name))return 'sunwheel';
  if(m.kind==='death'||/seismic|overdrive|thunder/i.test(m.name))return 'storm';
  if(m.dunk)return m.partner>=0?'storm':'burst';
  if(/wind|reviv|second|boost/i.test(m.name))return 'bloom';
  if(/nightmare|shock/i.test(m.name))return 'bell';
  return 'strike';
}
type Lamp=ReturnType<typeof createPaint>['flare'];
type Cue={style:Style;slot:number;at:Vector3;scale:number;follow?:boolean;waveOnly?:boolean};
export type ShowControls={light:Lamp;gear?:GearView;preview?:{style:Style;fire:boolean;slot:number;waveOnly?:boolean}};
const tau=2*Math.PI, {sin,cos,PI}=Math;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(u:number)=>1-(1-clamp(u))**3;
const common={transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,toneMapped:false};
const count=768;
const fragment=`
  uniform vec3 dark,bright;
  varying vec3 brush;
  void main(){
    float d=abs(brush.x);
    float aa=clamp(fwidth(d)*.55,.018,.29);
    float edge=1.-smoothstep(.53-aa,.53+aa,d);
    float hot=1.-smoothstep(.08,.31+aa,abs(brush.x-.09));
    vec3 color=mix(dark,bright,clamp(.13+brush.y*.73+.39*hot,0.,1.));
    color=mix(color,vec3(1.),hot*(.07+.75*brush.y));
    float glow=(1.-d)*(1.-d);
    gl_FragColor=vec4(color,brush.z*min(1.,edge*.92+.66*glow));
    #include <colorspace_fragment>
  }`;
const ground=`
  varying vec2 p;
  uniform float age,power,mode;
  uniform vec3 waveOrigin;
  uniform vec2 halfCourt;
  uniform vec3 dark,bright;
  void main(){
    if(mode==3.){
      // Metres on the hardwood. A broken trailing crest and broad violet
      // wake follow the hot leading edge without obscuring the players.
      vec2 q=p*halfCourt-waveOrigin.xy;
      float d=length(q), a=atan(q.y,q.x);
      float curl=sin(19.*a+2.*d)+.5*sin(41.*a-d);
      float gap=waveOrigin.z-d+.072*curl;
      float aa=max(.018,fwidth(d));
      float core=1.-smoothstep(.07,.16+aa,abs(gap));
      float rim=exp(-abs(gap)*2.7);
      float wake=exp(-abs(gap)*.44)*smoothstep(-.4,.65,gap);
      float rays=pow(.5+.5*cos(67.*a+2.*sin(9.*a)+gap),6.);
      float echo=exp(-abs(gap-1.24-.11*curl)*7.)*(.56+.44*sin(a*13.+age*9.));
      float pulse=exp(-d*.52-age*8.);
      vec3 c=dark*wake+bright*(rim+echo+.46*rays*wake)+vec3(.86,1.,1.)*(core+pulse);
      gl_FragColor=vec4(c,power*min(1.,core+rim+.85*echo+wake*(.61+.39*rays)+pulse));
      #include <colorspace_fragment>
      return;
    }
    float d=length(p),a=atan(p.y,p.x);
    float dist=1.-pow(1.-age,3.);
    float angular=sin(a*8.+age*3.);
    float cut=cos(a*3.-age*6.+.51*angular);
    float r=.12+dist*.79;
    if(mode==1.)r*=.87+.12*cos(a*7.);
    if(mode==2.)r+=.036*angular+.023*sin(17.*a);
    float aa=max(.004,fwidth(d));
    float front=1.-smoothstep(.009,.032+aa,abs(d-r));
    float echo=1.-smoothstep(.004,.014+aa,abs(d-r*.79));
    float spill=pow(max(0.,1.-d),2.)*(1.-smoothstep(.38,1.,age));
    float wave=front*(.63+.37*cut)+echo*.47*smoothstep(-.2,.6,-cut);
    float cracks=0.;
    if(mode==2.){
      float fissure=abs(fract(a*1.909859+.084*sin(34.*d+angular)+.037*sin(d*93.))-.5);
      cracks=(1.-smoothstep(.006,.047+aa,fissure))*smoothstep(.04,.2,d)*(1.-smoothstep(.3*r,r,d));
    }
    float alpha=(.54*spill+.75*wave+.75*cracks)*power;
    gl_FragColor=vec4(mix(dark,bright,clamp(front+.68*cracks+.31*spill,0.,1.)),alpha);
    #include <colorspace_fragment>
  }`;

// One stream of camera-facing, tapered strokes and one court decal per
// active cue. The buffers are recycled between casts, even across replays.
function layer(scene:Scene){
  const root=new Group();
  const uniforms={dark:{value:new Color()},bright:{value:new Color()},age:{value:0},power:{value:0},mode:{value:0},
    waveOrigin:{value:new Vector3()},halfCourt:{value:new Float32Array(2)}};
  const pool=new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({...common,uniforms,
    vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:ground}));
  pool.rotation.x=-PI/2;pool.renderOrder=1;
  const g=new BufferGeometry(),attribute=(name:string,n:number)=>{
    const a=new Float32BufferAttribute(count*2*n,n).setUsage(DynamicDrawUsage);
    g.setAttribute(name,a);return a;
  };
  const pos=attribute('position',3),axis=attribute('slope',3),ink=attribute('ink',4);
  const indices=new Uint16Array(count*6);
  for(let j=0;j<count;j++){
    const k=j*2;indices.set([k,k+1,k+2,k+2,k+1,k+3],j*6);
  }
  // Both pairs at a stroke boundary collapse, so joins have zero area.
  g.setIndex(Array.from(indices.subarray(0,(count-1)*6)));
  const ribbons=new Mesh(g,new ShaderMaterial({...common,uniforms,fragmentShader:fragment,vertexShader:`
    attribute vec3 slope;
    attribute vec4 ink;
    varying vec3 brush;
    void main(){
      vec4 point=modelViewMatrix*vec4(position,1.);
      vec2 v=(mat3(modelViewMatrix)*slope).xy;
      point.xy+=ink.x*vec2(-v.y,v.x)/max(.0001,length(v));
      brush=ink.yzw;
      gl_Position=projectionMatrix*point;
    }`}));
  ribbons.frustumCulled=false;ribbons.renderOrder=4;
  root.add(pool,ribbons);root.visible=false;scene.add(root);
  const origin=new Vector3(),q=new Vector3(),prev=new Vector3(),tangent=new Vector3();
  const trail=Array.from({length:20},()=>new Vector3());
  let age=0,n=0,life=0,scale=1,style:Style='sweep',heading=0,slot=-1,follow=false;
  let opacity=1,head=0;
  type Path=(u:number,out:Vector3)=>void;
  function line(segments:number,width:number,tone:number,alpha:number,path:Path){
    if(alpha<=.005||n+segments+1>count)return;
    for(let j=0;j<=segments;j++){
      const u=j/segments;
      path(u,q);
      if(j===0){path(1/segments,prev);tangent.subVectors(prev,q);}
      else tangent.subVectors(q,prev);
      const w=j===0||j===segments?0:width*scale*Math.pow(sin(PI*u),.63)*(.62+.65*u);
      for(let side=0;side<2;side++){
        const i=2*n+side,sign=2*side-1;
        pos.setXYZ(i,q.x,q.y,q.z);axis.setXYZ(i,tangent.x,tangent.y,tangent.z);
        ink.setXYZW(i,sign*w,sign,tone,alpha*opacity);
      }
      prev.copy(q);n++;
    }
  }
  function start(c:Cue,ball:Vector3){
    style=c.style;origin.copy(c.at);scale=c.scale;slot=c.slot;follow=!!c.follow;
    const [dark,bright]=colors[style];uniforms.dark.value.set(dark);uniforms.bright.value.set(bright);
    uniforms.mode.value=style==='bloom'?1:style==='storm'?3:style==='burst'?2:0;
    heading=Math.atan2(ball.z-origin.z,ball.x-origin.x);
    age=head=0;life=style==='storm'?68:style==='sweep'||style==='claw'?37:51;
    for(const v of trail)v.copy(ball);
    ribbons.visible=!c.waveOnly;
    root.name='Greenhouse / '+style;root.visible=true;
  }
  function draw(s:MatchState,ball:Vector3){
    if(!root.visible)return 0;
    if(age>=life){root.visible=false;return 0;}
    const t=age++/life,e=ease(t),person=s.players[slot];
    if(follow&&person&&t<.4)origin.set(person.x,.9+person.z,person.y);
    head=(head+1)%trail.length;trail[head].copy(ball);
    const anchor=style==='strike'?ball:origin;
    const {x,y,z}=anchor;
    const R=scale;
    opacity=clamp((1-t)*3.3)*Math.min(1,scale*1.4);
    const floor=style==='storm'?clamp((t-.25)*1.36):t;
    pool.position.set(x,.032,z);pool.scale.setScalar(R*(style==='strike'?2.1:4.9));
    uniforms.age.value=floor;uniforms.power.value=opacity*(style==='strike'?.45:1)*(.4+.6*(1-floor));
    if(style==='storm'){
      const w=(s.courtLen||24)/2,h=(s.courtWid||14)/2;
      const reach=Math.hypot(w+Math.abs(x),h+Math.abs(z));
      const u=clamp((t-.07)/.89);
      pool.position.set(0,.032,0);pool.scale.set(2*w,2*h,1);
      uniforms.halfCourt.value.set([w,h]);
      uniforms.waveOrigin.value.set(x,-z,(reach+2)*u*(1.36-.36*u));
      uniforms.power.value=clamp((1-t)*10);
      uniforms.age.value=t;
      if(!ribbons.visible)return opacity*(1-.7*t)*scale;
    }
    n=0;
    const arc=(a:number,r:number,h:number,p:Vector3)=>p.set(x+R*cos(a)*r,h,z+R*sin(a)*r);
    switch(style){
      case 'sweep':
        // A passing brush with a sharp reverse stroke at the planted foot.
        for(let j=0;j<3;j++)line(33,j===0?.215:.067,.25+j*.31,1,(u,p)=>{
          const a=heading+e*3.5+u*4.1-j*.24;
          arc(a,(1.53-.19*j)*(.5+.5*e),.18+j*.17+u*.94+sin(a)*.23,p);
        });
        break;
      case 'strike':
        // Double helix behind the actual leather, opening at release.
        for(let k=0;k<2;k++)line(38,.118,.35+.48*k,.96,(u,p)=>{
          const a=13*u-t*15+k*PI,h=(1-u)*(trail.length-1),i=Math.floor(h);
          const r=R*(.18+.35*(1-u));
          p.copy(trail[(head+20-i)%20]).lerp(trail[(head+39-i)%20],h-i);
          p.x+=cos(a)*r;p.z+=sin(a)*r;p.y+=cos(a+.85)*r;
        });
        for(let j=0;j<9;j++)line(5,.054,.88,1,(u,p)=>{
          const a=j*tau/9;arc(a,.27+.8*e+u*.48,origin.y+sin(a*3)*u*.85,p);
          p.x+=origin.x-x;p.z+=origin.z-z;
        });
        break;
      case 'burst':
        // A crown breaks outward at the rim, then drops in ballistic arcs.
        for(let j=0;j<15;j++)line(14,j%2?.084:.15,.25+.7*(j%3)/2,1,(u,p)=>{
          const v=clamp(t*1.32-(1-u)*.31),a=j*tau/15+.21*v;
          arc(a,.38+v*(1.45+.86*sin(j*13.3)**2),Math.max(.055,y+v*(3+j%4*.45)-v*v*7.5),p);
        });
        break;
      case 'claw':
        for(let j=0;j<3;j++)for(let k=0;k<2;k++)line(26,k?.048:.162,k?.94:.07,1,(u,p)=>{
          const a=(u-.5)*2.1+.72*(e-.68),slash=.83*a+.25*a*a+.45*(j-1)+.075*k;
          p.set(x+R*slash,y-R*(a+.15*j),z+R*slash);
        });
        break;
      case 'bell':
        // Resonance travels down the bell in staggered circular bands.
        for(let j=0;j<4;j++)line(42,.092,j%2?.93:.35,.88,(u,p)=>{
          const h=(j*.25+t*.94)%1,a=tau*u+.4*j;
          arc(a,.57+e*.71+.83*h*h,Math.max(.07,y+.72-h*2.2+.06*sin(5*a+9*t)),p);
        });
        break;
      case 'bloom':
        for(let j=0;j<9;j++)line(30,.135,j%2?.72:.17,1,(u,p)=>{
          const a=j*tau/9+.4*t,r=sin(PI*u);
          arc(a+.38*sin(2*PI*u),.34+r*(.36+e*1.08),.075+R*r*(2.8-1.75*e+.42*cos(3*a))*ease(3*t),p);
        });
        for(let j=0;j<19;j++)line(6,.087,.94,1,(u,p)=>arc(j*2.4+t+u*.12,.44+t*(1.3+j%4*.24),.12+t*(2+j%5*.37)+u*.19,p));
        break;
      case 'sunwheel':
        for(let j=0;j<8;j++)line(23,.154,.32+.63*(j%2),1,(u,p)=>{
          const a=j*PI/4+t*6+1.32*u;
          arc(a,.44+(.4+e)*u,y+R*(.67*sin(a)*u+.24*cos(3*a)),p);
        });
        break;
      case 'storm':{
        const slam=ease((t-.25)*1.42);
        for(let j=0;j<5;j++)line(46,.19,.14+j*.1,1-slam,(u,p)=>{
          const a=j*tau/5+u*4.9+9*t;
          arc(a,.57+(1-u)*1.44,.09+(y+1.53)*(1-u)*(1-.68*e),p);
        });
        for(let j=0;j<7;j++)line(18,j%2?.096:.066,j%2?.95:.22,clamp(t*6),(u,p)=>{
          const a=j*tau/7+.14*sin(Math.floor(u*18)*41+j);
          const bend=sin(PI*u);
          arc(a,.38+(.97+.35*sin(5*j))*bend+u*(1.14+slam*1.49),
            Math.max(.06,(1-u)*(y+.18)*(1-slam)+.32*bend),p);
        });
        break;
      }
    }
    // Flecks rise from the contact patch, separate from the ball sparks.
    for(let i=0;i<18;i++)line(3,.053,.75,1-floor,(u,p)=>{
      const a=i*2.4,r=(.16+floor*(1.1+i%5*.43));
      arc(a,r+.15*u,.052+R*(sin(floor*PI)*(.17+i%6*.076)+u*.07),p);
    });
    for(const a of [pos,axis,ink]){
      a.clearUpdateRanges();a.addUpdateRange(0,2*n*a.itemSize);a.needsUpdate=true;
    }
    g.setDrawRange(0,Math.max(0,(n-1)*6));
    return opacity*(1-.7*t)*scale;
  }
  function light(l:Lamp,value:number,ball:Vector3){
    l.waveRadius.value=style==='storm'?uniforms.waveOrigin.value.z:-1;
    (style==='strike'?ball:origin).toArray(l.flarePosition.value);
    uniforms.bright.value.toArray(l.flareTint.value);
    const rgb=l.flareTint.value;
    for(let i=0;i<3;i++)rgb[i]*=value;
  }
  return {start,draw,light,reset(){root.visible=false;},dispose(){
    root.removeFromParent();g.dispose();ribbons.material.dispose();pool.geometry.dispose();pool.material.dispose();
  }};
}

export function specials(scene:Scene,controls:ShowControls){
  const item=layer(scene),signature=layer(scene),point=new Vector3();
  const {light,gear}=controls;
  let lastSerial=-1,lastMoment=-1,hit=-1,launch=-1,shot=-1;
  function reset(){
    lastSerial=lastMoment=hit=launch=shot=-1;
    item.reset();signature.reset();light.flareTint.value.fill(0);
  }
  function sample(m:Moment|undefined,s:MatchState,ball:Vector3){
    if(gear?.reduced||m?.reduced){reset();return;}
    const demo=controls.preview;
    if(demo){
      if(demo.fire){
        const {style,slot}=demo,p=s.players[slot];
        const ground=style==='sweep'||style==='bloom'||style==='sunwheel';
        const at=ground&&p?point.set(p.x,.94+p.z,p.y):ball;
        signature.start({style,slot,at,scale:1.12,follow:ground,waveOnly:demo.waveOnly},ball);
        demo.fire=false;
      }
    }else{
      // Share the real equipment clock, including passive grants. Several
      // cards can proc together. Spend one overlay on the strongest one.
      let winner:GearCue|undefined;
      for(const cue of gear?.cues??[]){
        if(cue.age<0||cue.age>=cue.duration||!s.players[cue.slot])continue;
        if(cue.phase==='shot'&&gearStyle(cue)==='strike'){
          // The gear clock starts at gather. Wait for ball flight so a
          // pump fake cannot launch a projectile or exhaust its trail.
          if(s.phase===PlayPhase.Shot&&s.owner===cue.slot&&cue.serial>shot&&!s.blocked){
            shot=cue.serial;winner=cue;
          }
          continue;
        }
        if(cue.serial<=lastSerial)continue;
        if(cue.age<3&&(!winner||cue.tier>winner.tier))winner=cue;
      }
      if(gear)for(const c of gear.cues)lastSerial=Math.max(lastSerial,c.serial);
      if(winner){
        const {slot,phase,tier}=winner,p=s.players[slot],style=gearStyle(winner);
        const projectile=phase==='shot'||phase==='pass'||(style==='claw'&&Math.hypot(ball.x-p.x,ball.z-p.y)<1.8);
        const at=projectile?ball:point.set(p.x,.89+p.z,p.y);
        item.start({style,at,slot,scale:.53+.088*Math.min(4,tier),follow:!projectile},ball);
      }
      // The gameplay moment clock owns release, defense contact and rim
      // contact. No pending dunk can fire a slam before the make.
      if(m&&m.kind!=='layup'&&m.kind!=='dunk'){
        const style=ultimateStyle(m),slot=m.owner,p=s.players[slot];
        if(m.hitAge===0&&hit!==m.id){
          hit=m.id;
          signature.start({style,slot,at:m.dunk?m.rim:m.focus,scale:m.poster?1.26:1.08},ball);
        }else if(m.launchAge===0&&launch!==m.id&&m.hitAge<0){
          launch=m.id;
          signature.start({style:m.dunk?'sunwheel':'sweep',slot,at:m.launch,scale:.86,follow:true},ball);
        }else if(lastMoment!==m.id&&m.hitAge<0&&p){
          signature.start({style:m.defense?'bell':m.dunk?'bloom':style==='strike'?'sunwheel':style,
            slot,at:point.set(p.x,.82+p.z,p.y),scale:.75,follow:true},ball);
        }
        lastMoment=m.id;
      }
    }
    const a=item.draw(s,ball),b=signature.draw(s,ball);
    if(a+b>0)(a>b?item:signature).light(light,Math.max(a,b),ball);
    else light.flareTint.value.fill(0);
  }
  return {sample,reset,dispose(){reset();item.dispose();signature.dispose();}};
}
