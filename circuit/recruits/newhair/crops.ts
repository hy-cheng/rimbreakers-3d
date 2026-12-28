import { ribbon } from './ribbon';
import { type Knot, type Point, tau } from '../../../toon/heads/mesh';
import {dye,smooth} from '../../../toon/heads/sculpt';
import {type Hair,hoops,roots,coal,raven} from '../../heads/styles';
import {polish} from '../south/scalp';
import type {Style} from '../style';
import {type Kit,terry,cos,sin,PI,color,tuft,leather} from './brush';

const mocha=color('#392328','#62413B','#25151C');
const black=color('#1E1922','#342A35','#130F1B');
const biscuit=color('#F0C391','#FFE0B6','#A16D4B');
const alabaster=color('#F6D6C3','#FFEBDD','#B38A79');

// Short cropped curls follow the skull in overlapping courses. Turn the
// outside curl back into each mass, letting the high points catch light.
function curls(k:Kit,h:Hair,size:number,top:number,shave:number) {
  const head=k.loose(top>.4?'halo':'crop');
  const height=6.94+top;
  const bleached=k.id==='indy';
  roots(k.head,bleached?color('#C58B65','#EAAF7A','#854C37'):black,c=>-.86+(c>0?3.24:4.06)*c,.44);
  const hairline=(c:number)=>shave+1.04*c-(k.id==='indy'?3.34:k.id==='taz'?2.56:.38)*Math.max(0,-c);
  head.grid(86,32,(u,v)=>{
    const b=u*tau,c=cos(b),y=hairline(c)-.26,t=PI*.4999*v;
    const wave=(.48+.14*cos(16*b+7*t)+.11*sin(51*t+3*b))*(1-v*v);
    return {p:[sin(b)*cos(t)*(5.35+top*.58+wave),y+(height-y)*sin(t),c*cos(t)*(6.51+top*.42+wave)-.52],
      c:dye(h.base,h.return,.52+.45*sin(b*9+t*17)),art:[.23,0,.05]};
  },true);
  const rows=Math.ceil(5.4/size);
  for(let j=0;j<rows;j++){
    const row=j/rows*PI*.51;
    const count=Math.round(23*cos(row)/size);
    for(let i=0;i<count;i++){
      const phase=i*2.399+j*4.91,a=row+.059*cos(phase*3.6);
      const b=(i+.41*(j%2)+.097*sin(phase))*tau/count;
      const s=sin(b),c=cos(b),r=size*(1.03+.174*cos(phase*3));
      const y=hairline(c)+.45*sin(phase);
      const p:Point=[s*cos(a)*(5.61+.61*top),y+(height-y)*sin(a),c*cos(a)*(6.78+top*.53)-.47];
      const axis:Point=[s*cos(a),sin(a),c*cos(a)];
      const path:Knot[]=Array.from({length:8},(_,t)=>{
        const q=-.56+t*.744+2.31*cos(phase),swing=r*(.51+.051*sin(phase));
        const side=swing*cos(q),lift=swing*sin(q),d=.58*r*sin(PI*t/7);
        const w=r*[.11,.44,.58,.55,.49,.4,.24,.01][t];
        return [p[0]+c*side-s*lift*sin(a)+d*axis[0],p[1]+lift*cos(a)+d*axis[1],
          p[2]-s*side-c*lift*sin(a)+d*axis[2],w,w*.89];
      });
      head.oval(p,[r*.79,r*.81,r*.76],dye(h.base,h.return,.45),[.28,0,.073],9,6);
      head.tube(path,i%3?h.base:h.light,[.27,0,.15],axis,2,8);
      head.tube(path.slice(2,6).map(([x,y,z],j)=>[x+.475*r*axis[0],y+.475*r*axis[1],z+.475*r*axis[2],r*[.01,.103,.063,.005][j]]),
        dye(h.light,h.glint,.175),[.28,0,.14],axis,2,6);
    }
  }
}
function slashes(k:Kit,n:number,skin:string){
  for(let j=0;j<n;j++){
    const path:Knot[]=Array.from({length:13},(_,i)=>{
      const a=1.06+.091*i;
      const y=1.47-.88*j+.076*i;
      const c=cos(a),trip=k.id==='trip',bulk=trip?.53:.44;
      // Ride the cap's rolled temple, including its changing radius.
      const edge=trip?-.71+(c>0?3.01:4.16)*c:-.86+(c>0?3.24:4.06)*c;
      const start=Math.asin(edge/(6.65+bulk)),angle=Math.asin(y/(6.71+bulk));
      const v=(angle-start)/(PI*.4998-start),t=cos(angle);
      const lift=bulk*(.59+.4*sin(PI*v))-.91*smooth(.047,0,v)+.009;
      return [-sin(a)*t*(4.96+lift),y,c*t*((c>0?6.09:6.12)+lift)-.44,.027+.081*sin(PI*i/12)];
    });
    k.head.tube(path,skin,[.17,1,0],[-1,0,0],2,8);
  }
}
export const andre:Style=({head,form})=>{
  polish(head,form,'#E69A68');
  head.stroke([[-3.72,1.48,.004],[-3.51,2.09,.05],[-3.25,2.62,.008]],form.at(.051),'#F2A978',[.41,1,.13]);
};
export const indy:Style=k=>{
  curls(k,alabaster,.91,.51,2.27);
  for(let j=-5;j<=5;j++){
    const a=j*.212,x=sin(a),z=-cos(a),w=sin(2.73*j),y=-.61+1.73*x*x+.29*w;
    ribbon(k.loose('halo'),alabaster,[[x*4.78+.32,y+2.81,z*5.96-.52,.39],[x*5.4+.63,y+2.09,z*6.49-.62,.84,.58],
      [x*5.91+.41,y+1.26,z*6.83-.68,.93,.69],[x*6.02-.34,y+.52,z*6.81-.71,.68,.54],
      [x*6.14-.59,y-.26,z*6.84-.47,.49,.38],[x*6.21-.34,y-.74,z*7.12-.37,.32],
      [x*6.15+.4,y-.83,z*7.19-.57,.19],[x*6.03+.64,y-.37,z*7.09-.98,.01]],[x,.16,z],w*.69,.53,.15);
  }
  hoops(k.head,.91,1.36);
};
export const taz:Style=k=>curls(k,black,.864,1.64,2.41);
export const skip:Style=k=>curls(k,biscuit,.89,.16,3.24);
export const buzzer:Style=k=>{
  curls(k,leather,.76,.04,3.24);
  slashes(k,1,'#CE8F68');
};
export const trip:Style=k=>{
  roots(k.head,black,c=>-.71+(c>0?3.01:4.16)*c,.53);
  const tips=k.loose('crop');
  for(let i=0;i<189;i++){
    const a=2.39996*i,c=cos(a),s=sin(a),b=.45+.18*c+i*.00556;
    tips.oval([5.23*s*cos(b),7.02*sin(b),6.32*c*cos(b)-.46],[.417,.365,.442],
      dye(black.base,black.light,.27+.26*sin(i*9.18)),[.13,0,.02],9,5);
  }
  slashes(k,2,'#BC7C56');
};
export const superStyle:Style=({head,loose})=>{

  for(let j=-4;j<=4;j++){
    const a=j*.352,s=sin(a),c=cos(a),f=sin(2.74*j);
    tuft(loose('tufts'),mocha,[[s*4.69,1.32,-c*5.52-.49,.56],[s*4.6,-1.15,-c*5.64-.54,1,.62],
      [s*4.72,-3.4+.4*c,-c*5.85-.67,1.31,.71],[s*4.5+.29*f,-3.74-.71*c+.28*f,-c*5.46-.75,.58],[s*4.77-.4,-4.1-.71*c+.52*f,-c*5.49-.86,.004]],[s,0,-c]);
  }
  const stitch=(a:number)=>Math.pow(.5+.5*cos(46*a),3);
  const hem=(a:number)=>-.55+2.1*cos(a)+.18*sin(a*2);
  for(const roll of [false,true])head.grid(192,27,(u,v)=>{
    const a=tau*u, t=v*PI*.4999;
    const r=roll?1.04+.036*sin(v*PI)-.04*Math.pow(2*v-1,8):cos(t)**.65;
    const d=r*(1-.018*stitch(a)),y=roll?hem(a)+v*1.95:hem(a)+(7.15-hem(a))*sin(t);
    const cloth=dye('#17312A','#41543B',.69+.21*sin(a*3)-.43*stitch(a));
    const trim=roll&& (v<.049||v>.96);
    return {p:[5.61*d*sin(a),y,6.77*d*cos(a)-.57],c:trim?'#14221D':cloth,art:[.21,0,.03]};
  },true);
};
export const reef:Style=({head,loose})=>{
  roots(head,coal,c=>-1+(c>0?3.19:4.42)*c,.61);
  for(let i=0;i<28;i++){
    const a=i*2.39996,s=sin(a),c=cos(a),t=.27+.043*i+.18*c;
    const x=s*cos(t)*5.24,y=sin(t)*7,z=c*cos(t)*6.11-.46;
    const dy=.48+1.18*cos(i*.8);
    tuft(loose('crop'),i%3?coal:raven,[[x*.77,y*.81,z*.8,.43],[x,y,z,1.09,.96],
      [x*.9+1.07*s,y+.64,z-1.47,1.13,.91],[x*.84+1.78*s,y+dy,z-3.32,.85,.73],
      [x*.83+1.94*s,y+dy-.96,z-4.01,.53],[x*.8+2*s,y+dy-1.41,z-4.1,.08]],[s,.73,c]);
  }
  for(let i=-5;i<=5;i++){
    const a=.328*i,x=sin(a),z=-cos(a),t=sin(3.71*i);
    ribbon(loose('tufts'),i%3?coal:raven,[[4.12*x,3.25,z*4.62,.36],[5.86*x,3.37+t,z*6.36-.62,1.17,.91],
      [6.17*x-.17,1.19+t,z*7.13-.71,1.06,.82],[6.43*x-.43,-.11+t,z*7.46-.39,.79,.58],
      [6.81*x-.36,-1.48+.74*t,z*7.72-.49,.59],[7.17*x-.27,-1.66+.71*t,z*7.71-.61,.23]],[x,.16,z],x*.26,.41,.24);
  }
  terry(head,'#EFE1CD','#AB9283',1.94,1.95,.62);
};
