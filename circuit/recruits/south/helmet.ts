import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, smooth, type Brush, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { metal } from '../../heads/styles';

const lacquer:Point=[.32,0,.38];
const enamel='#FFF6E6',charcoal='#281E25',red='#DE2824',ruby='#861623';
const flash='#FFFAEE';

// The captain's brim shields the nape. Cruz turns the long red bill backwards,
// exposing a high opening with a riveted leather adjuster above the brow.
export function rescueHelmet(head:Sculpt,chief:boolean) {
  const rx=chief?5.91:5.76,rz=chief?7.17:6.99;
  const rim=chief?enamel:red,low=chief?'#AC998E':'#821A20';
  const seat=(c:number)=>(chief?1.05:1.13)+(chief?1.39:1.86)*c;
  const shell=(a:number,t:number,d=0):Point=>{
    const s=Math.sin(a),c=Math.cos(a),v=1.5705*t,r=Math.cos(v);
    const roll=Math.sin(v),bend=.23*Math.sin(2*v);
    return [s*r*(rx+bend+d),seat(c*r)+(6.91+d)*roll,
      -.57+c*r*(rz+bend+d)-.78*roll];
  };
  const open=(t:number)=>chief?0:.487*Math.sqrt(Math.max(0,1-(t/.56)**2));
  const angle=(u:number,t:number)=>mix(open(t),tau-open(t),u);
  head.grid(88,34,(u,t)=>{
    const a=angle(u,t);
    const shade=.51+.34*Math.cos(a+.81)+.083*Math.cos(8*a);
    return {p:shell(a,t),c:dye(low,rim,shade+.24*t),art:lacquer};
  });
  // Each full-height rib has a dark rolled edge and one narrow lit face.
  const rib=(center:number)=>{
    head.grid(8,24,(u,t)=>{
      const a=center+(u-.5)*.109;
      const crest=Math.sin(u*Math.PI);
      const c=dye(charcoal,low,smooth(0,.48,crest));
      return {p:shell(a,t,.012+.148*crest),c:dye(c,rim,smooth(.15,.66,crest)),art:lacquer};
    });
  };
  for(let k=0;k<8;k++)rib((k+.5)*tau/8+(chief?0:k===0?.175:k===7?-.175:0));
  for(let k=1;k<8;k++){
    const panel=(a:number,b:number,w:number,d:number,color:Tint)=>{
      head.grid(14,7,(u,v)=>{
        const t=mix(a,b,v),theta=k*tau/8+(u-.5)*w*(.924+.096*v);
        return {p:shell(theta,t,d),c:color,art:metal};
      });
    };
    panel(.082,.373,.549,.018,charcoal);
    panel(.091,.363,.519,.038,chief?'#B18541':'#A33F16');
    panel(.104,.351,.484,.053,gold);
    head.grid(8,2,(u,v)=>({
      p:shell(k*tau/8-.202+.329*u,.265+.031*u+.039*v*(1-u),.071),
      c:flash,art:line
    }));
  }
  // The crown closes into a low disc where the eight ribs meet.
  head.oval([0,8.012,-1.35],[.76,.186,.89],low,metal,20,8);
  head.oval([0,8.106,-1.35],[.662,.129,.784],rim,lacquer,20,8);
  const bill=(a:number,t:number,height=0):Point=>{
    const s=Math.sin(a),c=Math.cos(a);
    const neck=smooth(.29,-.94,c),around=chief?1:smooth(.57,-.34,c);
    const w=(chief?1.11:.24)+(.45+1.03*neck)*around;
    const depth=chief?1.17+2.19*neck:.11+4.09*neck;
    return [s*(rx-.33+t*(w+.33)),seat(c)-.13-.22*t-(chief?.61:1.02)*neck*t
      +.13*Math.sin(t*Math.PI)+height,-.57+c*(rz-.36+t*(depth+.36))];
  };
  const az=(u:number)=>angle(u,0);
  for(const side of [-1,1]){
    head.grid(90,8,(u,t)=>{
      const a=az(u),c=side<0?dye(charcoal,chief?'#8E7868':ruby,t):dye(low,rim,.36+.64*t);
      return {p:bill(a,t,.164*side),c,art:lacquer};
    },false,side===1);
  }
  head.grid(90,8,(u,v)=>{
    const a=az(u),d=.034*Math.sin(Math.PI*v);
    const gleam=smooth(.53,.85,Math.cos(4*a+.46));
    const c=dye(rim,flash,gleam*.81);
    return {p:bill(a,1+d,.387*(v-.5)),c:dye(charcoal,c,smooth(.03,.45,v)),art:metal};
  });
  head.grid(90,4,(u,v)=>({
    p:shell(az(u),.026*v,.065),c:dye(low,charcoal,.81*v),art:lacquer
  }));
  if(chief)crest(head);
  else adjuster(head,shell,open);
}

function adjuster(head:Sculpt,shell:(a:number,t:number,d:number)=>Point,open:(t:number)=>number) {
  for(const s of [-1,1]){
    const rail:Knot[]=Array.from({length:17},(_,i)=>{
      const t=.56*Math.sin(i*Math.PI/32);
      return [...shell(s*open(t),t,.034),.137];
    });
    head.tube(rail,'#601420',lacquer,undefined,2,9);
    head.tube(rail.map(([x,y,z])=>[x+.057*s,y+.04,z+.076,.097]),red,lacquer,undefined,2,9);
    const [x,y,z]=shell(.716*s,.073,.142);
    head.oval([x,y,z],[.152,.158,.141],'#FFE1B3',metal,12,7);
  }
  const band=(x:number,y:number,d:number):Point=>[x,2.941+.211*(1-(x/3)**2)+y,6.484-.107*x*x+d];
  head.grid(38,8,(u,v)=>{
    const x=(2*u-1)*2.996;
    const c=v<.12||v>.88?charcoal:dye('#704237','#B68673',v);
    return {p:band(x,v-.42,.066*Math.sin(Math.PI*v)),c,art:lacquer};
  });
  for(let k=-3;k<=3;k++){
    const p=band(.757*k,.076,.072);
    const pin=Math.abs(k)===3;
    head.oval(p,pin?[.181,.19,.112]:[.105,.093,.059],charcoal,metal,12,7);
    if(pin)head.oval([p[0],p[1]+.023,p[2]+.086],[.125,.119,.069],flash,metal,10,6);
  }
}

function crest(head:Sculpt){
  // Embossed five-point shield. Its back follows the dome and the enamel
  // face leans in above the front lip. The crossed tools sit on that face.
  const stamp=(d:number)=>(x:number,y:number):Point=>
    [x,2.486+y,6.941-.181*y-.057*x*x+d];
  const edge=(x:number)=>5.866-1.244*Math.sqrt(x*x+.012)-.249*x**8;
  const plaque=(u:number,v:number,d:number)=>{
    const x=2*u-1;
    return stamp(d)(x*(2.817-.193*v-.108*(1-v)**9),v*edge(x)+.089*x*x);
  };
  head.grid(44,18,(u,v)=>{
    const s=2*u-1;
    const margin=Math.min(u*5,(1-u)*5,v*4.4,(1-v)*4.4);
    const c=margin<.101?charcoal:margin<.22?'#8C392B':dye(ruby,red,.81+.19*v-.21*s);
    return {p:plaque(u,v,0),c,art:lacquer};
  });
  for(const side of [0,1]){
    head.grid(32,3,(u,v)=>({p:plaque(u,side,-1.71*v),c:ruby,art:lacquer}),false,side===0);
    head.grid(3,14,(u,v)=>({p:plaque(side,v,-1.71*u),c:ruby,art:lacquer}),false,side===0);
  }
  head.grid(32,8,(u,v)=>({p:plaque(u,v,-1.71),c:charcoal,art:lacquer}),false,true);
  const border:Knot[]=Array.from({length:33},(_,i)=>[...plaque(i/32,.973,.04),.061]);
  head.tube(border,'#FFB894',metal,undefined,1,6);
  for(const [x,y] of [[0,5.102],[-2.27,.532],[2.27,.532],[-2.116,3.683],[2.116,3.683]]){
    const p=stamp(.055)(x,y);
    head.oval(p,[.193,.193,.106],charcoal,metal,12,7);
    head.oval(stamp(.116)(x-.027,y+.034),[.137,.143,.09],'#DED5C7',metal,12,7);
    head.disc(x-.066,y+.089,.051,.035,stamp(.212),flash);
  }
  const tool=(marks:Brush[])=>{
    head.stroke(marks.map(([x,y,r])=>[x+.042,y-.067,r+.077]),stamp(.057),'#72231D');
    head.stroke(marks,stamp(.114),gold,metal);
  };
  for(const s of [-1,1]){
    tool([[-1.48*s,1.05,.163],[0,2.465,.147],[1.426*s,3.846,.18]]);
    tool([[1.047*s,4.03,.031],[1.566*s,3.807,.257],[1.84*s,3.18,.017]]);
    tool([[-1.71*s,1.259,.04],[-1.443*s,1.069,.213],[-1.25*s,.784,.032]]);
  }
  tool([[0,.83,.133],[0,2.44,.171],[0,4.315,.146]]);
  for(const y of [.917,4.219]){
    tool([[-.627,y+.17,.042],[0,y,.187],[.627,y+.17,.042]]);
  }
  head.disc(0,2.465,.291,.29,stamp(.166),gold,metal);
  head.disc(-.069,2.563,.093,.067,stamp(.196),flash);
}
