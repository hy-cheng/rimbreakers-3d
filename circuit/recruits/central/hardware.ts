import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { metal } from '../../heads/styles';
import { earring } from '../style';
import { sides } from './trims';

// The post goes through the lobe, with the free hoop turned partly into
// profile. Its inside edge is darker than the outer face of the wire.
export function silverHoops(head:Sculpt){
  for(const s of sides)earring(head,[4.67*s,-4.07,.31],()=>{
    const centre:Point=[4.79*s,-5.33,.13];
    head.oval([4.66*s,-4.07,.36],[.17,.24,.13],'#45323A',metal,12,7);
    head.oval([4.67*s,-4.03,.44],[.11,.17,.11],'#F4F2FD',metal,12,7);
    const end=head.pendant([4.67*s,-4.07,.31]);
    head.grid(12,44,(u,v)=>{
      const a=v*tau,b=u*tau,r=.79+.196*Math.sin(b),x=r*Math.sin(a);
      const p:Point=[centre[0]+x-.113*s*Math.cos(a),centre[1]+(r+.46)*Math.cos(a),
        centre[2]-.61*s*x+.18*Math.cos(b)];
      const flash=smoothArc(a-.37)+smoothArc(a+2.27);
      const c=dye('#574758','#FEF5ED',.52+.39*Math.cos(b)+.63*flash);
      return {p,c,art:metal};
    },false,true);
    end();
  });
}

function smoothArc(a:number){
  const h=Math.max(0,Math.cos(a));
  return h**21;
}

// Domed gold with a heavier lower arc. Turning the plane of the ring
// keeps its opening visible beside the cheek in a three-quarter view.
export function goldHoops(head:Sculpt,width:number,length:number,gauge:number){
  for(const s of sides)earring(head,[4.67*s,-4.11,.28],()=>{
    head.oval([4.67*s,-4.07,.34],[.19,.23,.17],'#57311D',metal,12,7);
    head.oval([4.67*s,-4.04,.43],[.16,.19,.14],gold,metal,12,7);
    const arc=(a:number,b:number):Point=>{
      const t=.5-.5*Math.cos(a),r=gauge*(.61+.56*t);
      const x=(width+r*Math.sin(b))*Math.sin(a);
      return [s*(4.67+.37*t)+x,-4.11-length*2*t+r*Math.cos(a)*Math.sin(b),
        .28-.63*s*x+r*Math.cos(b)];
    };
    const end=head.pendant([4.67*s,-4.11,.28]);
    head.grid(12,40,(u,v)=>{
      const b=u*tau,a=v*tau;
      const light=.71+.24*Math.cos(b-.57)+.27*Math.cos(2*a+.91);
      const c=dye(dye('#733219',gold,light),'#FFF6BC',.73*smoothArc(2*a+.73)*smoothArc(b));
      return {p:arc(a,b),c,art:metal};
    },false,true);
    for(const a of [.49,2.79,4.29]){
      const p=(t:number):Point=>{const q=arc(t,.14);q[2]+=.047;return q;};
      head.tube([[...p(a),.004],[...p(a+.23),.073],[...p(a+.51),.006]],'#FFFBE2',line,undefined,3,7);
    }
    end();
  });
}

// Chamfered enamel. The projection can wrap the entire star around
// a raised seam or the crown of a hat, with no screen-facing cutouts.
export function star(head:Sculpt,at:(x:number,y:number,d:number)=>Point,n:number,r:number,tilt=0){
  const radial=(u:number,i:number,s:number,d:number):Point=>{
    const a=u*tau+tilt,q=s*r*(i%2?(n===5?.47:.24):n>5&&i%4?.71:1);
    return at(q*Math.sin(a),q*Math.cos(a),d);
  };
  head.grid(2*n,1,(u,v,i)=>({p:radial(u,i,v,0),c:'#B76815',art:metal}),true,true);
  head.grid(2*n,1,(u,v,i)=>({p:radial(u,i,1,.12*v),c:'#873714',art:metal}),true,true);
  head.grid(2*n,1,(u,v,i)=>({p:radial(u,i,mix(1,.89,v),.12+.06*v),
    c:dye('#B75C15',gold,.94*v),art:metal}),true,true);
  head.grid(2*n,2,(u,v,i)=>({p:radial(u,i,.89*v,.18+.16*(1-v)),
    c:dye(gold,'#FFF8D8',(1-v)*.48+(i%3===1?.33:0)),art:[.63,0,.37]}),true);
}

// Open frames fitted to the actual temples. Liv's acetate has a much
// finer, pale lower edge. Pip's has a straight black brow and flat base.
export function glasses(head:Sculpt,mint:boolean){
  const frame=mint?'#22554E':'#16141B',bright=mint?'#8EE9D5':'#827682';
  const base=mint?'#70CBB6':'#2F2B31',r=mint?.141:.168;
  const wire=(path:Knot[],c:Tint)=>head.tube(path,c,metal,undefined,2,8);
  const power=(v:number)=>Math.sign(v)*Math.abs(v)**(mint?.656:.4);
  const depth=(x:number)=>6.04-.044*x*x;
  for(const s of sides){
    const rim=(a:number,push=0):Point=>{
      const v=power(Math.cos(a)),u=power(Math.sin(a)),x=2.25+1.853*u*(1+.047*v);
      return [s*x,-2.125+v*(mint?1.416:1.19)+u*(mint?.146:.062),depth(x)+push];
    };
    const span=(a:number,b:number,h:number,d:number,c:Tint)=>{
      wire(Array.from({length:33},(_,i)=>[...rim(mix(a,b,i/32),d),h]),c);
    };
    span(0,tau,r,0,frame);
    span(1.41,4.85,r*.817,.062,base);
    span(-1.42,1.34,r*.55,.099,mint?'#439887':'#39343D');
    for(const a of [-1.17,.42,2.72]){
      wire([[...rim(a,r+.02),.005],[...rim(a+.17,r+.04),.054],[...rim(a+.6,r+.035),.007]],bright);
    }
    const hinge=rim(1.14);
    wire([[...hinge,.19],[s*4.46,hinge[1]-.03,5.17,.214],[s*4.77,-1.29,4.59,.215],
      [s*4.99,-1.19,2.81,.169],[s*5.04,-1.35,.38,.15],[s*4.89,-2.16,-.41,.072]],frame);
    wire([[s*4.24,hinge[1]+.073,5.39,.013],[s*4.69,-1.207,4.98,.087],
      [s*5.111,-1.148,3.27,.079],[s*5.18,-1.29,1.05,.007]],base);
    head.oval([s*4.366,hinge[1],5.396],[.107,.078,.061],mint?'#ECFFF8':'#C6BCC2',line,9,6);
    head.oval([s*.441,-2.16,5.844],[.109,.231,.194],base,metal,12,7);
  }
  wire([[-.53,-1.916,6.015,r],[-.31,-1.732,6.206,r],[0,-1.673,6.239,r],
    [.31,-1.732,6.206,r],[.53,-1.916,6.015,r]],frame);
  wire([[-.362,-1.766,6.311,.009],[-.081,-1.618,6.36,.053],[.244,-1.656,6.339,.006]],bright);
}
