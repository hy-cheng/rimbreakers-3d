import type {MatchState} from '../../sim/types';
import type {CourtCamera} from '../court';
import {clamp,gold,ink,type Ctx} from '../2d/ink';
import {mobileBudget} from '../mobileBudget';
import type {Moment} from './moment';

// Floor work for the big moments, painted under the discs and shadows.
// Everything lives in court metres on the match clock, so a pause or a second
// paint shows the same picture. Draw never advances or adds anything.
const cream='#FFF1D9',dustLight='#EADBC8',dustShade='#6F5560';
const tau=Math.PI*2;
const down=.055,up=.09; // sole height hysteresis, metres
const strideLimit=.35;  // a sole moving further in one tick was re-posed

type Flat=number[]; // x,z pairs
interface Mark {
  owner:number;
  layer:number;
  born:number;
  end:number;
  fade:number;
  paint:(c:Ctx,view:View,age:number,alpha:number)=>void;
}
interface Puff {born:number;life:number;x:number;z:number;vx:number;vz:number;rise:number;r:number;pull:boolean}
interface Chip {born:number;x:number;z:number;vx:number;vz:number;vy:number;r:number;spin:number;light:boolean}
interface Foot {
  x:number;y:number;z:number;
  known:boolean;planted:boolean;landed:boolean;scuffed:boolean;
  skid?:{path:Flat;length:number;mark:Mark};
}
interface Track {
  id:number;
  rnd:()=>number;
  launched:boolean;landed:boolean;hit:number;pressed?:boolean;
  skids:number;pivots:number;
  feet:[Foot,Foot];
  pivot?:{foot:number;x:number;z:number;from:number;last:number;low:number;high:number;shown:boolean};
}

function seeded(seed:number){
  let a=Math.imul(seed+1,0x9E3779B1);
  return ()=>{
    a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
const ease=(t:number)=>{const u=1-clamp(t);return 1-u*u*u;};
const finite=(p:{x:number;y:number;z:number}|undefined)=>
  !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);

// Projects closed shapes. Vertices stop at the apron, which collapses any
// overhang to nothing before it can climb the stanchion or the front row.
// A shape touching the lens plane is dropped whole.
class View {
  private c!:Ctx;
  private cam!:CourtCamera;
  private limit=0;
  private xs:number[]=[];
  private ys:number[]=[];
  halfX=12;
  halfZ=7;
  begin(c:Ctx,cam:CourtCamera){
    this.c=c;this.cam=cam;
    // scale is inversely proportional to depth. This one sits at the near plane.
    this.limit=cam.height*.5*cam.lens.projectionMatrix.elements[5]/(cam.lens.near*42);
  }
  point(x:number,z:number,y=0){
    if(Math.abs(x)>this.halfX||Math.abs(z)>this.halfZ)return;
    const p=this.cam.project(x,z,y);
    return p.scale>0&&p.scale<this.limit?p:undefined;
  }
  shape(p:Flat){
    const {xs,ys,cam,c}=this,n=p.length>>1;
    if(n<3)return;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<n;i++){
      const q=cam.project(clamp(p[i*2],-this.halfX,this.halfX),clamp(p[i*2+1],-this.halfZ,this.halfZ),0);
      if(!(q.scale>0&&q.scale<this.limit))return;
      xs[i]=q.x;ys[i]=q.y;
      left=Math.min(left,q.x);right=Math.max(right,q.x);
      top=Math.min(top,q.y);bottom=Math.max(bottom,q.y);
    }
    if(right<0||left>cam.width||bottom<0||top>cam.height)return;
    c.moveTo(xs[0],ys[0]);
    for(let i=1;i<n;i++)c.lineTo(xs[i],ys[i]);
    c.closePath();
  }
  fill(color:string,alpha:number,shapes:()=>void){
    if(alpha<.01)return;
    const {c}=this;
    c.beginPath();shapes();
    c.fillStyle=color;c.globalAlpha=alpha;c.fill();
  }
}

// Every stroke is a tapered ink ribbon with one winding, so overlaps in the
// same fill merge instead of doubling up.
function ribbon(path:Flat,width:(t:number)=>number,dx=0,dz=0):Flat{
  const n=path.length>>1,left:Flat=[],right:Flat=[];
  for(let i=0;i<n;i++){
    const a=Math.max(0,i-1),b=Math.min(n-1,i+1);
    const x=path[b*2]-path[a*2],z=path[b*2+1]-path[a*2+1],l=Math.hypot(x,z)||1;
    const w=width(n>1?i/(n-1):0)/2;
    const px=path[i*2]+dx,pz=path[i*2+1]+dz;
    left.push(px-z/l*w,pz+x/l*w);
    right.unshift(px+z/l*w,pz-x/l*w);
  }
  return left.concat(right);
}
function arc(x:number,z:number,r:number,from:number,to:number,steps:number):Flat{
  const p:Flat=[];
  for(let i=0;i<=steps;i++){
    const a=from+(to-from)*i/steps;
    p.push(x+Math.cos(a)*r,z+Math.sin(a)*r);
  }
  return p;
}
// The first part of a path, with its tip between two stored points.
function cut(path:Flat,t:number):Flat{
  const n=(path.length>>1)-1,at=clamp(t)*n,i=Math.min(n-1,Math.floor(at)),f=at-i;
  const p=path.slice(0,i*2+2);
  p.push(path[i*2]+(path[i*2+2]-path[i*2])*f,path[i*2+1]+(path[i*2+3]-path[i*2+1])*f);
  return p;
}

// Herringbone bars for the forefoot and heel. The bare arch gives the print a
// direction even when it is a few pixels tall.
function sole(x:number,z:number,yaw:number,broken:number,rnd:()=>number):Flat[]{
  const cx=Math.cos(yaw),cz=Math.sin(yaw),shapes:Flat[]=[];
  const at=(u:number,w:number,ox=0,oz=0)=>[x+ox+cx*u-cz*w,z+oz+cz*u+cx*w];
  const half=[.052,.062,.058,0,.056,.074,.08,.076,.06,.036];
  half.forEach((w,i)=>{
    if(!w)return;
    const u=-.17+i*.0375;
    for(const side of [-1,1]){
      if(rnd()<broken*.24)continue;
      const slip=broken*.045*(rnd()-.35),ox=cx*slip,oz=cz*slip;
      const a=at(u+.016,.006*side,ox,oz),b=at(u-.004,w*side,ox,oz);
      shapes.push(ribbon([...a,...b],()=>.024));
    }
  });
  return shapes;
}

export function createMomentFloor(){
  const mobile=mobileBudget();
  const cap=mobile?{marks:16,puffs:16,chips:12}:{marks:28,puffs:40,chips:32};
  const lifeScale=mobile?.7:1;
  const view=new View();
  let marks:Mark[]=[],puffs:Puff[]=[],chips:Chip[]=[];
  let now=-1,track:Track|undefined;
  let venue:string|undefined;

  function reset(){
    marks=[];puffs=[];chips=[];
    now=-1;track=undefined;venue=undefined;
  }
  function add(m:Moment,layer:number,age:number,life:number,paint:Mark['paint'],fade=.55){
    const born=now-age,span=life*(life>90?lifeScale:1);
    const mark={owner:m.id,layer,born,end:born+span,fade:span*fade,paint};
    if(mark.end<=now)return mark;
    if(marks.length>=cap.marks)marks.shift();
    marks.push(mark);
    return mark;
  }
  function puff(p:Puff){
    if(puffs.length>=cap.puffs)puffs.shift();
    puffs.push(p);
  }
  function chip(p:Chip){
    if(chips.length>=cap.chips)chips.shift();
    chips.push(p);
  }

  function print(m:Moment,t:Track,x:number,z:number,yaw:number,age:number,broken:number,smear:number){
    const life=m.kind==='layup'?120:m.kind==='death'?360:270;
    const alpha=m.kind==='layup'?.24:.42+.24*clamp(m.strength);
    const tread=sole(x,z,yaw,broken,t.rnd);
    const cx=Math.cos(yaw),cz=Math.sin(yaw);
    // Rubber dragged off the back of the sole, longest under the ball.
    if(smear>0)for(let i=0;i<4;i++){
      const w=(i-1.5)*.034,u=-.08-.03*t.rnd(),l=smear*(.55+.45*t.rnd());
      tread.push(ribbon([x+cx*u-cz*w,z+cz*u+cx*w,x+cx*(u-l)-cz*w*1.35,z+cz*(u-l)+cx*w*1.35],
        q=>.021*(1-q)));
    }
    add(m,2,age,life,(_,v,_age,a)=>v.fill(ink,alpha*a,()=>{for(const p of tread)v.shape(p);}));
  }

  function scorch(m:Moment,t:Track,x:number,z:number,yaw:number,r:number,age:number){
    const outer:Flat=[],inner:Flat=[],n=26;
    const cx=Math.cos(yaw),cz=Math.sin(yaw);
    for(let i=0;i<n;i++){
      const a=i/n*tau,k=r*(i%2?.56+.12*t.rnd():.72+.38*t.rnd());
      const u=Math.cos(a)*k*1.22-r*.1,w=Math.sin(a)*k*.86;
      outer.push(x+cx*u-cz*w,z+cz*u+cx*w);
      inner.push(x+(cx*u-cz*w)*.52,z+(cz*u+cx*w)*.52);
    }
    add(m,0,age,m.kind==='death'?420:240,(_,v,at,a)=>{
      const show=a*clamp((at+2)/6);
      v.fill(ink,.17*show,()=>v.shape(outer));
      v.fill(ink,.2*show,()=>v.shape(inner));
    });
  }

  function fractures(m:Moment,t:Track,x:number,z:number,yaw:number,n:number,length:number,age:number){
    const {rnd}=t,cracks:{path:Flat;width:number;start:number}[]=[];
    const grow=(px:number,pz:number,angle:number,l:number,width:number,start:number,fork:boolean)=>{
      const path=[px,pz],steps=fork?5:3;
      let bend=rnd()<.5?-1:1;
      for(let i=0;i<steps;i++){
        const a=angle+bend*(.16+.3*rnd()),step=l/steps*(.7+.6*rnd());
        bend=-bend;
        px+=Math.cos(a)*step;pz+=Math.sin(a)*step;
        path.push(px,pz);
        if(fork&&(i===1||i===2&&!mobile&&rnd()<.6))
          grow(px,pz,angle+(rnd()<.5?-1:1)*(.55+.4*rnd()),l*(.25+.16*rnd()),width*.6,start+(i+1)/steps*.6,false);
      }
      cracks.push({path,width,start});
    };
    const spin=rnd()*.5;
    for(let i=0;i<n;i++){
      const a=yaw+(i+spin+.32*(rnd()-.5))/n*tau;
      // The floor opens furthest along the push.
      const l=length*(.58+.42*Math.abs(Math.cos(a-yaw)))*(.72+.4*rnd());
      grow(x+Math.cos(a)*.12,z+Math.sin(a)*.12,a,l,.062+.02*rnd(),0,true);
    }
    const color=m.color||gold,reduced=m.reduced;
    add(m,1,age,m.kind==='death'?420:270,(_,v,at,a)=>{
      const open=reduced?1:ease((at+1)/8),visible:{p:Flat;w:number}[]=[];
      for(const q of cracks){
        const f=(open-q.start)/(1-q.start);
        if(f>.02)visible.push({p:cut(q.path,f),w:q.width});
      }
      const draw=(k:number,dz:number)=>()=>{
        for(const q of visible)v.shape(ribbon(q.p,s=>q.w*k*(1-s*.94),0,dz));
      };
      v.fill(cream,.34*a,draw(1,.022));
      v.fill(ink,.8*a,draw(1,0));
      // Heat drains from the seam once. The iron answers with one soft pulse.
      const answer=t.hit>=0&&!reduced?clamp(1-(now-t.hit)/16)*.7:0;
      const heat=Math.max(clamp(1-at/34)*.95,answer);
      v.fill(color,heat*a,draw(.62,0));
      // A pale core keeps red heat visible over red paint.
      v.fill(cream,.85*heat*heat*a,draw(.28,0));
    });
  }

  function wave(m:Moment,t:Track,x:number,z:number,yaw:number,reach:number,age:number,color:string,delay=0){
    const n=mobile?7:10,parts=Array.from({length:n},(_,i)=>{
      const from=(i+.12+.2*t.rnd())/n*tau;
      return {from,to:from+tau/n*(.68+.24*t.rnd()),w:.68+.58*t.rnd(),r:.96+.08*t.rnd()};
    });
    const reduced=m.reduced,life=delay+(reduced?18:26);
    add(m,3,age,life,(_,v,at)=>{
      const q=(at-delay)/(life-delay);
      if(q<0)return;
      const r=reduced?.48:.24+(reach-.24)*ease(q),a=(1-q)*(1-q*.35);
      const draw=(k:number,shift:number)=>()=>{
        for(const p of parts){
          // Weight leads with the incoming momentum.
          const lean=.75+.35*Math.cos((p.from+p.to)/2-yaw);
          const w=.134*p.w*lean*(1-.55*q)*k;
          v.shape(ribbon(arc(x,z,r*p.r+shift,p.from,p.to,mobile?4:6),s=>w*Math.sin(Math.PI*clamp(s,.04,.96))));
        }
      };
      v.fill(ink,.34*a,draw(1.1,-.05));
      v.fill(color,.82*a,draw(1,0));
    },.01);
  }

  // One curved cut across the launch print. The bright pass drains first.
  function slash(m:Moment,x:number,z:number,yaw:number,age:number){
    const r=1.12,cx=x-Math.cos(yaw)*r*.94,cz=z-Math.sin(yaw)*r*.94;
    const path=arc(cx,cz,r,yaw-.98,yaw+1.02,18),color=m.color,reduced=m.reduced;
    add(m,2,age,240,(_,v,at,a)=>{
      const p=cut(path,reduced?1:ease((at+1)/8));
      const taper=(k:number)=>(s:number)=>k*Math.sin(Math.PI*Math.pow(clamp(s,.01,.99),.7));
      v.fill(ink,.5*a,()=>v.shape(ribbon(p,taper(.11))));
      const light=clamp(1-at/42);
      v.fill(color,.92*light,()=>v.shape(ribbon(p,taper(.135))));
      v.fill(cream,.9*light*light,()=>v.shape(ribbon(p,taper(.045))));
    });
  }

  // Tapered drive strokes behind the plant, or squeezed in toward the post.
  function strokes(m:Moment,t:Track,x:number,z:number,yaw:number,age:number,squeeze:boolean){
    const shapes:Flat[]=[],n=squeeze?9:5;
    for(let i=0;i<n;i++){
      if(squeeze){
        const a=yaw+(i+.5*t.rnd())/n*tau,far=.46+.14*t.rnd(),near=.25;
        shapes.push(ribbon([x+Math.cos(a)*far,z+Math.sin(a)*far,x+Math.cos(a+.13)*near,z+Math.sin(a+.13)*near],
          s=>.008+.042*s));
      }else{
        const w=(i-2)*.082,u=-.24-.1*t.rnd(),l=(.42+.4*t.rnd())*(1-.13*Math.abs(i-2));
        const at=(d:number,k:number)=>[x+Math.cos(yaw)*d-Math.sin(yaw)*w*k,z+Math.sin(yaw)*d+Math.cos(yaw)*w*k];
        shapes.push(ribbon([...at(u,1),...at(u-l*.5,1.2),...at(u-l,1.5)],s=>.034*(1-s*.95)));
      }
    }
    const color=m.color;
    add(m,2,age,210,(_,v,at,a)=>{
      const all=()=>{for(const p of shapes)v.shape(p);};
      v.fill(ink,.5*a,all);
      v.fill(color,.8*clamp(1-at/36),all);
    });
  }

  // Dust and grit leave the last contact in a fan. spread is a half angle.
  function kick(m:Moment,t:Track,x:number,z:number,yaw:number,spread:number,amount:number,age:number,grit:boolean){
    if(m.reduced)return;
    const {rnd}=t,n=Math.round((mobile?5:12)*amount);
    // Each clump shares a heading. Its smaller puffs trail the lead one.
    const clumps=Math.max(1,Math.ceil(n/3));
    let heading=0,pace=0;
    for(let i=0;i<n;i++){
      const lag=i%3;
      if(!lag){heading=yaw+spread*(2*(i/3+.2+.6*rnd())/clumps-1);pace=(.06+.05*rnd())*(.6+.5*amount);}
      const a=heading+(lag?(lag-1.5)*.34:0),speed=pace*(1-.13*lag);
      puff({born:now-age,life:24+26*rnd(),x:x+Math.cos(a)*.13,z:z+Math.sin(a)*.13,
        vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,rise:.07+.16*rnd(),r:(.075+.05*rnd())*(.6+.5*amount)*(1-.2*lag),pull:false});
    }
    if(!grit)return;
    for(let i=Math.round((mobile?4:11)*amount);i>0;i--){
      const a=yaw+spread*(2*rnd()-1),speed=.025+.06*rnd();
      chip({born:now-age,x,z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:.025+.04*rnd(),
        r:.015+.02*rnd(),spin:rnd()*tau,light:rnd()<.4});
    }
  }

  function scuff(m:Moment,t:Track,foot:Foot,yaw:number,age:number){
    foot.scuffed=true;
    const shapes:Flat[]=[],cx=Math.cos(yaw),cz=Math.sin(yaw),l=.5+.16*t.rnd();
    // Three rubber lanes, widest where the shoe bit and stopped.
    for(const w of [-.05,0,.05]){
      const start=-l*(.8+.3*t.rnd()),path:Flat=[];
      for(let i=0;i<=5;i++){
        const u=start+(.1-start)*i/5,k=w+Math.sin(i*1.3)*.007;
        path.push(foot.x+cx*u-cz*k,foot.z+cz*u+cx*k);
      }
      shapes.push(ribbon(path,s=>.008+.034*s*s));
    }
    // The stop line is a short bar across the direction of travel.
    shapes.push(ribbon([foot.x+cx*.13+cz*.075,foot.z+cz*.13-cx*.075,
      foot.x+cx*.13-cz*.075,foot.z+cz*.13+cx*.075],()=>.036));
    const color=m.color;
    add(m,2,age,270,(_,v,at,a)=>{
      const all=()=>{for(const p of shapes)v.shape(p);};
      v.fill(ink,.62*a,all);
      v.fill(color,.8*clamp(1-at/34),all);
    });
    kick(m,t,foot.x,foot.z,yaw,.6,.35,age,false);
  }

  function slide(m:Moment,t:Track,foot:Foot,x:number,z:number){
    const step=Math.hypot(x-foot.x,z-foot.z);
    if(step<.008){foot.skid=undefined;return;}
    if(!foot.skid){
      if(t.skids>=4)return;
      t.skids++;
      const path=[foot.x,foot.z],skid={path,length:0,mark:undefined as unknown as Mark};
      const strength=clamp(m.strength);
      skid.mark=add(m,1,0,240,(_,v,_age,a)=>{
        // A normal step can creep. Wait for a drag long enough to be a mark.
        if(skid.length<.12)return;
        v.fill(ink,(.24+.26*strength)*a,()=>{
          for(const w of [-.042,0,.042]){
            const lane:Flat=[];
            for(let i=0,n=path.length>>1;i<n;i++){
              const j=Math.min(n-2,i),dx=path[j*2+2]-path[j*2],dz=path[j*2+3]-path[j*2+1],l=Math.hypot(dx,dz)||1;
              lane.push(path[i*2]-dz/l*w,path[i*2+1]+dx/l*w);
            }
            v.shape(ribbon(lane,s=>.007+.024*s));
          }
        });
      });
      foot.skid=skid;
    }
    const {path}=foot.skid,n=path.length;
    if(Math.hypot(x-path[n-2],z-path[n-1])<.03)return;
    foot.skid.length+=Math.hypot(x-path[n-2],z-path[n-1]);
    path.push(x,z);
    // Merge the older half before the outline grows past a fixed size.
    if(path.length>48)for(let i=2;i<path.length-4;i+=2)path.splice(i,2);
  }

  function pivot(m:Moment,t:Track){
    const [a,b]=t.feet;
    if(!a.known||!b.known||(!a.planted&&!b.planted)){t.pivot=undefined;return;}
    let p=t.pivot;
    // Hold the planted shoe until it lifts or leaves its spot.
    if(p){
      const f=t.feet[p.foot];
      if(!f.planted||Math.hypot(f.x-p.x,f.z-p.z)>.16)p=t.pivot=undefined;
    }
    if(!p){
      if(a.planted&&b.planted)return;
      const foot=a.planted?0:1,f=t.feet[foot],free=t.feet[1-foot];
      const angle=Math.atan2(free.z-f.z,free.x-f.x);
      t.pivot={foot,x:f.x,z:f.z,from:angle,last:angle,low:0,high:0,shown:false};
      return;
    }
    const free=t.feet[1-p.foot];
    if(Math.hypot(free.x-p.x,free.z-p.z)<.12)return;
    const angle=Math.atan2(free.z-p.z,free.x-p.x);
    const turn=Math.atan2(Math.sin(angle-p.last),Math.cos(angle-p.last));
    p.last+=turn;
    const total=clamp(p.last-p.from,-2.8,2.8);
    p.low=Math.min(p.low,total);p.high=Math.max(p.high,total);
    if(p.shown||p.high-p.low<.3||t.pivots>=3)return;
    p.shown=true;t.pivots++;
    const arcs=p,color=m.color;
    add(m,2,0,270,(_,v,at,alpha)=>{
      const from=arcs.from+arcs.low,to=arcs.from+arcs.high;
      const draw=()=>{
        for(const r of [.17,.26,.35])
          v.shape(ribbon(arc(arcs.x,arcs.z,r,from+r*.35,to-(.35-r)*.6,10),s=>.014+.036*Math.sin(Math.PI*s)));
      };
      v.fill(ink,.58*alpha,draw);
      v.fill(color,.7*clamp(1-at/45),draw);
    });
  }

  function launch(m:Moment,t:Track,yaw:number){
    const strength=clamp(m.strength),age=m.launchAge,{x,z}=m.launch;
    const death=m.kind==='death';
    if(death||m.poster&&m.dunk){
      scorch(m,t,x,z,yaw,death?.62:.42,age);
      fractures(m,t,x,z,yaw,death?7:5,death?.98:.62,age);
    }
    print(m,t,x,z,yaw,age,death?1:0,m.kind==='layup'?.12:.2+.3*strength);
    if(m.kind==='between')slash(m,x,z,yaw,age);
    if(m.kind==='under')strokes(m,t,x,z,yaw,age,true);
    if(m.kind==='ultimate')strokes(m,t,x,z,yaw,age,false);
    if(m.kind==='stepback')for(const f of t.feet)
      if(f.known&&f.planted&&!f.scuffed)scuff(m,t,f,yaw,age);
    if(strength>.25&&m.kind!=='shake'&&m.kind!=='stepback')
      kick(m,t,x,z,yaw+Math.PI,m.kind==='under'?1.15:.62,.4+.6*strength,age,strength>=.45);
  }

  function land(m:Moment,t:Track,yaw:number){
    const strength=clamp(m.strength),age=m.landAge,{x,z}=m.landing,death=m.kind==='death';
    if(!t.feet.some(f=>f.landed)){
      print(m,t,x,z,yaw,age,0,.08);
      t.feet[0].landed=true;
    }
    if(!m.dunk||strength<.25)return;
    // Missed and blocked attempts still have weight, without the celebration.
    const scored=t.hit>=0,k=scored?1:.5;
    wave(m,t,x,z,yaw,(death?2.35:.65+1.15*strength)*(scored?1:.65),age,cream);
    if(scored&&death&&!m.reduced)wave(m,t,x,z,yaw,1.55,age,cream,5);
    if(scored&&(death||m.poster)){
      scorch(m,t,x,z,yaw,death?.74:.46,age);
      fractures(m,t,x,z,yaw,death?5:4,death?.66:.45,age);
    }
    kick(m,t,x,z,yaw,Math.PI,(.35+.65*strength)*k,age,strength>=.45);
  }

  function feet(m:Moment,t:Track,yaw:number){
    const dx=Math.cos(yaw),dz=Math.sin(yaw),loud=m.strength>=.45;
    for(let i=0;i<2;i++){
      const p=m.feet[i],f=t.feet[i];
      if(!finite(p)){f.known=false;f.planted=false;f.skid=undefined;continue;}
      const planted=p.y<(f.planted?up:down),mx=p.x-f.x,mz=p.z-f.z,step=Math.hypot(mx,mz);
      if(f.known&&step>strideLimit){f.skid=undefined;f.planted=planted;}
      else if(f.known){
        const touched=planted&&!f.planted;
        if(planted&&f.planted&&loud&&m.launchAge<0)slide(m,t,f,p.x,p.z);
        else f.skid=undefined;
        f.x=p.x;f.z=p.z;f.planted=planted;
        if(touched&&m.launchAge>4&&!f.landed&&m.kind!=='layup'){
          f.landed=true;
          print(m,t,p.x,p.z,yaw+(i?.16:-.16),0,0,.1);
        }
        if(touched&&m.kind==='stepback'&&m.launchAge<0&&!f.scuffed&&mx*dx+mz*dz>.015)
          scuff(m,t,f,Math.atan2(mz,mx),0);
      }
      f.x=p.x;f.y=p.y;f.z=p.z;f.known=true;f.planted=planted;
    }
  }

  function sample(s:MatchState,m:Moment|undefined){
    const at=s.live*60;
    if(!Number.isFinite(at))return;
    // Small corrections to the finish clock are normal. A seek is not.
    if(now>=0&&(at<now-4||at>now+60))reset();
    const advanced=at>now+.01;
    now=Math.max(now,at);
    view.halfX=s.courtLen/2+.25;view.halfZ=s.courtWid/2+.25;
    if(marks.length)marks=marks.filter(p=>p.end>now);
    if(puffs.length)puffs=puffs.filter(p=>now-p.born<p.life);
    if(chips.length)chips=chips.filter(p=>now-p.born<84);
    if(!m){track=undefined;return;}
    if(track?.id!==m.id){
      const foot=():Foot=>({x:0,y:0,z:0,known:false,planted:false,landed:false,scuffed:false});
      track={id:m.id,rnd:seeded(m.id),launched:false,landed:false,hit:-1,skids:0,pivots:0,feet:[foot(),foot()]};
      // Give the next big play a clean stage.
      if(m.strength>=.45)for(const p of marks)if(p.end>now+50){p.end=now+50;p.fade=50;}
    }
    const t=track;
    let {x,z}=m.direction;
    if(!(Math.hypot(x,z)>.001)){x=m.rim.x-m.launch.x;z=m.rim.z-m.launch.z;}
    const yaw=Math.hypot(x,z)>.001?Math.atan2(z,x):0;
    if(m.hitAge>=0&&t.hit<0)t.hit=now-m.hitAge;
    feet(m,t,yaw);
    // Grounded stops, boosts and the shoulder check can finish without
    // leaving the floor. Wait for a real support instead of making a jump.
    if(!t.pressed&&m.kind==='ultimate'&&!m.dunk&&m.hitAge>=0&&m.hitAge<=9&&m.launchAge<0){
      const foot=t.feet[0].y<=t.feet[1].y?t.feet[0]:t.feet[1];
      if(foot.known&&foot.planted){
        t.pressed=true;
        print(m,t,foot.x,foot.z,yaw,0,0,.28);
        strokes(m,t,foot.x,foot.z,yaw,0,false);
        kick(m,t,foot.x,foot.z,yaw+Math.PI,.65,.45,0,false);
      }
    }
    if(m.kind==='shake'&&m.launchAge<0)pivot(m,t);
    if(m.kind==='under'&&m.charge>0&&m.launchAge<0&&advanced&&!m.reduced){
      const f=t.feet.filter(f=>f.known&&f.planted).sort((a,b)=>a.y-b.y)[0];
      if(f)for(let i=mobile?1:3;i>0;i--){
        const a=t.rnd()*tau,r=.55+.4*t.rnd();
        puff({born:now,life:9+4*t.rnd(),x:f.x,z:f.z,vx:Math.cos(a)*r,vz:Math.sin(a)*r,
          rise:.05+.08*t.rnd(),r:.04+.035*t.rnd(),pull:true});
      }
    }
    if(m.launchAge>=0&&!t.launched&&finite(m.launch)){t.launched=true;launch(m,t,yaw);}
    if(m.landAge>=0&&!t.landed&&finite(m.landing)){t.landed=true;land(m,t,yaw);}
  }

  function draw(c:Ctx,cam:CourtCamera){
    if(venue!==undefined&&venue!==cam.venueId){
      // A court change clears the paint. Keep the event latches so that
      // a completed jump cannot put its old prints on the new floor.
      marks=[];puffs=[];chips=[];
    }
    venue=cam.venueId;
    if(!marks.length&&!puffs.length&&!chips.length)return;
    view.begin(c,cam);
    c.save();
    for(let layer=0;layer<4;layer++)
      for(const p of marks)if(p.layer===layer)
        p.paint(c,view,Math.max(0,now-p.born),clamp((p.end-now)/p.fade));

    if(puffs.length){
      const spots:{x:number;y:number;r:number}[]=[];
      for(const p of puffs){
        const age=Math.max(0,now-p.born),q=age/p.life;
        // Puffs shrink away as flat shapes instead of dissolving into haze.
        const travel=p.pull?1-q*q:(1-Math.exp(-age*.11))/.11;
        const at=view.point(p.x+p.vx*travel,p.z+p.vz*travel,p.rise*Math.sin(Math.PI*Math.min(1,q*.8)));
        const size=p.r*(p.pull?Math.sin(Math.PI*(.12+.8*q)):Math.min(1,.55+q*3)*(1-q*q));
        if(at)spots.push({x:at.x,y:at.y,r:Math.min(cam.height*.035,size*42*at.scale)});
      }
      for(const light of [false,true])view.fill(light?dustLight:dustShade,light?.72:.5,()=>{
        for(const p of spots){
          const r=light?p.r*.82:p.r,x=p.x-(light?p.r*.16:0),y=p.y-(light?p.r*.17:0);
          if(r<.3)continue;
          c.moveTo(x+r,y);c.ellipse(x,y,r,r*.66,0,0,tau);
        }
      });
    }
    for(const light of [false,true])if(chips.some(p=>p.light===light))view.fill(light?cream:ink,.82,()=>{
      for(const p of chips){
        if(p.light!==light)continue;
        const age=Math.max(0,now-p.born),flight=Math.min(age,p.vy/.00136); // half gravity per tick squared
        const at=view.point(p.x+p.vx*flight,p.z+p.vz*flight,Math.max(0,p.vy*flight-.00136*flight*flight));
        if(!at)continue;
        const r=p.r*42*at.scale*clamp((84-age)/30),a=p.spin+flight*.24;
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        c.moveTo(at.x+x,at.y+y*.7);
        c.lineTo(at.x-y*.6,at.y+x*.45);
        c.lineTo(at.x-x*.8,at.y-y*.5);
        c.closePath();
      }
    });
    c.restore();
  }

  return {sample,draw,reset};
}
