import { cap, lock, reflect, type Fasten } from './mane';
import { mix, tau, type Knot, type Point } from './mesh';
import { Sculpt, dye, gold, line, section, smooth } from './sculpt';
import { faceForm, sculptFace, type Form } from './portrait';
import { actFace } from './expression';

const sides=[-1,1] as const;
const espresso={base:'#34202B',light:'#57323A',return:'#221A27',edge:'#160F1B',tip:'#79443D',glint:'#FA9474',gloss:.19};
const wine={...espresso,light:'#6B3B3F',base:'#492632',glint:'#FF916E'};
const ink='#55291E';
const back:Point=[0,0,-1];

// The angular cut is widest at the outer lashes, with a flatter orbital plane.
export function amaraFace(m:Sculpt,skin:string) {
  const reference=faceForm(false);
  const cuts=reference.cuts.map(([y,w,f,b])=>[y,w*(1+.054*smooth(.2,-3.94,y)),f+.145*smooth(-3.1,-6.25,y),b]);
  const bell=(t:number)=>Math.exp(-t*t);
  const planes=(x:number,y:number)=>reference.planes(x,y)+
    .129*bell((Math.abs(x)-2.254)/1.549)*bell((y+2.171)/.881);
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y);
    const c=Math.sqrt(Math.max(0,1-(x/w)**2));
    const eye=bell((y+2.09)/1.24)*smooth(.12,.44,c);
    return (b+f)*.5+(f-b)*.5*c**(.646-.372*eye)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  const form:Form={cuts,planes,z,at};
  sculptFace(m,false,skin,form,true);
  m.grid(11,26,(u,t)=>{
    const x=.026+Math.max(.001,u)*.465*(1-Math.abs(t*2-1)),y=-4.227+1.057*t;
    return {p:at(.05)(x,y),c:dye('#73312A',skin,.319+.23*u),art:[.6,1,0]};
  });
  m.stroke([[-.028,-3.717,0],[-.053,-3.628,.033],[-.091,-3.39,.01]],at(.061),'#FFE1B6');
  actFace(m,'amara',form,skin);
}

function diadem(m:Sculpt){
  m.grid(176,32,(u,v)=>{
    const a=u*tau,c=Math.cos(a),x=Math.sin(a),border=Math.min(v,1-v);
    const y=-.092+2.005*c+.072*x+(v-.5)*2.156;
    const r=Math.sqrt(1-(y/8.14)**2);
    const fold=.127*smooth(.025,.082,border)-1.136*smooth(.051,0,border);
    const bevel=smooth(.049,.008,Math.abs(border-.094));
    const beam=.93*smooth(.121,.087,Math.abs(x-.038-(v-.5)*.206));
    const bounce=.71*smooth(.057,.015,Math.abs(Math.abs(x)-.742-.055*v));
    const source=dye(gold,'#A3542D',.145+.62*Math.abs(x)+.19*(1-v));
    const band=dye(source,'#FFF3C3',.31*smooth(.32,.049,Math.abs(x-.11))+.28*v);
    const light=dye(band,'#FFFFFC',beam+bounce+.65*bevel);
    const tint=dye(ink,light,smooth(.051,.095,border));
    return {p:[(5.723*r+fold+.069*(1-c))*x,y,-.52+(6.718*r+fold+.079*(1-c))*c],c:tint,art:[.629,0,.43]};
  },true);
}

function roots(m:Sculpt){
  cap(m,false,espresso.return);
  m.grid(96,32,(u,t)=>{
    const a=u*tau,c=Math.cos(a),x=Math.sin(a);
    const start=-.11+1.94*c+.073*x;
    const k=mix(Math.asin(start/7.65),1.57,t);
    const r=Math.cos(k);
    return {p:[5.47*x*r,7.65*Math.sin(k),-.563+6.636*r*c],c:espresso.return,art:[.23,0,.1]};
  },true);
  for(const s of sides)for(let j=0;j<5;j++){
    // Paired twists tighten into a high offset knot. Their staggered
    // pitch leaves tapered scallops along the overlap of successive rows.
    m.grid(24,110,(u,t)=>{
      const a=.206+3.303*t+.126*Math.sin(3*t+.77*j);
      const phase=(5.55*t+.185*j+.013*s)*tau;
      const front=Math.cos(a);
      const k=Math.asin((1.129+2.005*front+.072*s*Math.sin(a))/7.63);
      const center=mix(k,Math.PI*.511,(j+.486)/5.285);
      const r=tau*u;
      const twist=Math.cos(2*r+phase);
      const v=center+.176*Math.cos(r)+.036*Math.sin(2.1*a+j)+.051*s*Math.sin(a*2.5)-.037*t*t*s;
      const outer=.126+.518*Math.sin(r)+.121*twist;
      const rise=outer-.63*smooth(.092,-.023,v-k);
      const x=Math.sin(a)*s,c=Math.cos(v);
      const y=(7.54+rise)*Math.sin(v);
      const under=smooth(-.196,-.452,twist);
      const copper=smooth(-.12,.849,Math.cos(r-1.22))*(.258+.296*smooth(-.51,.26,Math.sin(phase+2*r+.469)));
      const color=dye(dye(espresso.base,wine.light,copper),espresso.return,.85*under);
      const flash=.398*smooth(.858,.924,Math.sin(phase+2*r+.97))*smooth(.517,.984,Math.sin(r))*smooth(.154,.712,.58+.4*Math.sin(6*a+j));
      return {p:[(5.327+rise)*x*c,y,-.538+(6.498+rise)*front*c],
        c:dye(color,'#DA735B',flash),art:[.248,0,.133]};
    },true,s<0);
  }

}

function jewel(m:Sculpt,point:Point,tip:Point,width:number){
  // Each flat facet catches a different part of the painted highlight.
  const colors=[gold,'#FFF4C3','#A25325','#632F21','#B4652C','#FFF3BF'];
  const [x,y,z]=point,[dx,dy,dz]=tip.map((v,i)=>v-point[i]);
  const r=Math.hypot(dx,dy);
  for(let i=0;i<6;i++){
    m.grid(1,2,(u,t)=>{
      const a=tau*(i+u)/6;
      const w=.009+width*Math.sin(t*Math.PI);
      const h=t===.5?.417:t;
      const ca=Math.cos(a)*w;
      return {p:[x+h*dx-dy/r*ca,y+h*dy+dx/r*ca,z+h*dz+w*Math.sin(a)],
        c:dye(colors[i],t<.5?'#FFFFFF':'#813E1D',t<.5?.43:t===.5?.024:.28),art:[.68,0,.45]};
    },false,true);
  }
}
function chignon(m:Sculpt){
  const bun:Point=[-3.013,7.961,-3.311];
  m.oval(bun,[2.36,2.436,2.254],espresso.return);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const path:Knot[]=Array.from({length:9},(_,j)=>{
      const t=j/8,h=a+1.69*t,r=2.05*Math.sin(t*2.71+.277);
      return [bun[0]+r*Math.sin(h)-.252*t,6.01+4.447*t,bun[2]+r*Math.cos(h),.253+.684*Math.sin(t*3),.578];
    });
    lock(m,path,espresso,{axis:[Math.sin(a),.56,Math.cos(a)],thin:true,satin:true,light:i%2?[.72,.054,.06]:undefined});
  }
  jewel(m,[-4.528,8.13,-3.159],[-7.477,7.561,-3.41],.528);
  jewel(m,[-1.084,8.141,-2.571],[-1.944,11.334,-2.758],.492);
  m.tube([[-4.111,5.049,-2.49,.1],[-2.026,6.559,-1.47,.243],[-1.261,7.37,-1.747,.232],[-1.184,8.479,-3.2,.1]],gold,[.33,0,.39]);
}

function fringe(m:Sculpt,q:Sculpt) {
  for(const s of sides) {
    const left=s>0;
    const sweep:Knot[]=[
      [.027,3.186,5.816,.038,.1],[.691,5.529,4.458,.642,.577],
      [1.455,6.044,4.028,.804,.645],[2.604,4.496,5.085,1.191,.52],
      [3.673,2.381,5.477,1.29,.525],[4.821,.391,4.856,1.058,.612],
      [5.786,-.653,4.079,.678,.424],[6.528,-1.369,3.122,.024,.021]];
    if(left)sweep.forEach((p,j)=>{p[1]-=.18*Math.sin(j*.72);p[0]-=.132*j/7;});
    lock(q,reflect(sweep,s),wine,{axis:[.37*s,0,1],light:[left?.54:.499,.083,-.073],gleam:[.91,-.88,.78,left?2:1],satin:true,edge:.728});
    lock(q,reflect([[2.325,4.877,4.428,.07],[3.55,2.566,5.127,.85,.374],[4.95,-.145,4.336,.81,.462],[5.646,-1.012,3.633,.487,.317],[6.236,-1.781,2.416,.006]],s),espresso,{axis:[.45*s,.052,1],thin:true});
    lock(m,reflect([[4.14,.85,3.141,.18],[4.348,-.995,2.44,.732,.534],[4.111,-1.836,2.103,.447,.306],[3.709,-2.705,2.264,.015]],s),espresso,{axis:[s,0,1],thin:true});
    lock(m,reflect([[4.851,-.134,-1.551,.419],[5.033,-1.673,-1.147,.643,.55],
      [4.782,-3.132,-1.082,.529,.43],[4.256,-4.46,-.683,.013]],s),espresso,{axis:[s,0,.34],thin:true});
    m.offset(m.lobe?.(s)??[s*4.632,-3.923,.501],()=>{
      m.oval([0,0,0],[.253,.235,.244],gold,[.51,0,.43]);
      m.oval([s*.006,.083,.2],[.117,.096,.075],'#FFF1D5',line);
      const hook:Point=[s*.01,-.115,.042];
      const end=m.pendant(hook);
      jewel(m,hook,[s*.206,-2.902,.2],.491);
      end();
    });
  }
}

function lengths(m:Sculpt){
  // Interleaved broad and fine strokes are weighted to the same three
  // bends, so the gaps persist through a turn and collapse under load.
  const path:Knot[]=[[0,.883,-2.464,2.921,1.22],[0,-3.75,-3.19,3.773,1.525],
    [-.443,-8.014,-6.857,5.757,2.301],[-2.113,-14.353,-9.781,6.574,2.187],
    [-1.676,-20.868,-12.88,6.5,2.354],[.331,-26.293,-14.41,4.639,1.762],[-1.31,-30.571,-16.804,.013,.014]];
  m.tube(path.map(([x,y,z,w,d])=>[x,y,z,w*.877,(d??w)*.926]),espresso.return,[.21,0,.077],back,6,24);
  for(let j=0;j<11;j++){
    const a=(j+.069)*tau/11,s=Math.sin(a),c=Math.cos(a);
    const strand=path.map(([x,y,z,w,d],i):Knot=>{
      const t=i/6,flare=t**2;
      const u=a+.539*Math.sin(5.93*t+.755*j);
      return [x+w*.836*Math.sin(u)+flare*(4.699*s+2.29*Math.cos(2.89*j)),
        y+flare*(1.59+4.29*Math.cos(2.418*j)),z-(d??w)*.791*Math.cos(u)-flare*c*2.2,
        w*(j%3===1?.336:.469),(d??w)*.589];
    });
    lock(m,strand,j%4===1?wine:espresso,{axis:[s,0,-c],satin:true,edge:.678,
      light:j%3===1?[.314+j*.032,.057,-.103]:undefined,gleam:[.62,-.49,.67,j%3]});
  }
  for(const s of sides) {
    lock(m,reflect([[2.773,-.539,-2.68,.069],[3.55,-4.02,-3.401,.742,.462],
      [5.326,-8.476,-6.868,.761,.485],[7.45,-13.66,-9.865,.605,.349],
      [9.434,-18.241,-13.703,.403,.262],[9.417,-22.318,-15.754,.156,.114],
      [7.412,-26.427,-17.007,.011]],s),wine,{axis:[s*.64,.15,-1],satin:true,light:[.43,.119,.056],gleam:[.75]});
  }
}
export function amaraHair(m:Sculpt,fasten:Fasten){
  roots(m);
  diadem(m);
  chignon(m);
  fringe(m,fasten([0,4.51,4.13],.097,0,'fringe'));
  lengths(fasten([0,1,-5.03],.55,0,'drape'));
}
