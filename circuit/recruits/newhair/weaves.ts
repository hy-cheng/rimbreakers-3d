import {type Knot,tau} from '../../../toon/heads/mesh';
import {gold} from '../../../toon/heads/sculpt';
import {roots,hoops,raven,metal,type Hair} from '../../heads/styles';
import {plait} from '../central/plait';
import {shear} from '../central/blunt';
import {earring,type Style} from '../style';
import {type Kit,cos,sin,PI,shade,leather,sides,color,stud,tuft} from './brush';

const rose=color('#773C74','#C478B8','#472246','#C584B2','#D793D7');

const umber=color('#211A20','#35272B','#140D14','#54332A','#795848');
const plumBlack={...leather,glint:'#865974'};
const charcoal={...shade,glint:'#75677A'};

function cornrows(k:Kit,y:number,side:number,number:number,h:Hair,w:number) {
  const {head}=k;
  roots(head,h,c=>-.61+(c>0?3.21:3.89)*c,.49);
  for(let i=0;i<number;i++){
    const angle=(i-(number-1)/2)*2.97/(number-1),s=sin(angle),c=cos(angle);
    const path:Knot[]=[];
    for(let j=0;j<10;j++){
      const t=j/9,approach=t*t*t;
      const a=.38+t*(PI-.38-Math.asin(y/7.6));
      const b=angle*(.91-.53*t-.28*approach)+side*.168*approach+.035*sin(4*t+i);
      const x=5.56*sin(b),lift=7.33*sin(a)*cos(b);
      const z=cos(a)*cos(b)*(6.77+.13*c)-.49;
      path.push([x,lift,z,
        w*(.63+.37*sin(PI*t)),w*.81]);
    }
    plait(head,path,[s,.88,c*.5],k.id==='bly'&&i%4===1?rose:h,5.9,i*.22,true);
  }
  for(const sign of sides)for(let j=0;j<3;j++){
    plait(head,[[sign*4.24,1.11-j*.51,2.69-j*.85,.23],[sign*5.14,1.29-j*.61,.61-j*.93,.47],
      [sign*4.92,1.78-j*.94,-2.71-j*.71,.51],[sign*3.41+side*.35,y*.53+.84-j*.81,-5.37,.46],
      [side+sign*.66,y-j*.43,-6.47,.24]],[sign,0,0],j===0&&k.id==='bly'?rose:h,4,j,true);
  }
}

function bun(k:Kit,x:number,y:number,z:number,size:number) {
  // Keep the rows on the scalp. Only the outer coils of the knot give
  // under acceleration, with a matching response on its encircling plait.
  const head=k.loose('crop');
  head.oval([x,y,z],[size*.95,size*.94,size*.92],umber.return,[.23,0,.05]);
  for(let j=-4;j<=4;j++){
    const l=size*j*.236,r=Math.sqrt(size*size-l*l);
    const path:Knot[]=Array.from({length:18},(_,i)=>{
      const a=i*tau/17,dx=sin(a)*r,b=cos(a)*r;
      return [x+.45*dx+.89*l,y+b+.16*dx,z+.89*dx-.45*l,size*.192];
    });
    plait(head,path,[.89,0,-.45],j%3?umber:plumBlack,6,0,true);
  }
}
function tip(k:Kit,s:1|-1,x:number,y:number,z:number) {
  const h=k.loose('temple',s);
  plait(h,[[s*2.41,3.51,4.52,.19],[s*3.89,1.28,4.11,.26],[s*4.02,-2.06,3.78,.235],
    [s*x,-5.4,z-.34,.218],[s*x,y+.18,z,.2]], [0,0,1],umber,6,0,true);
  h.tube([[s*x,y+1.24,z,.245],[s*x,y+.12,z,.25]],gold,metal);
  h.oval([s*x,y+.12,z],[.248,.24,.246],umber.return,metal);
  h.tube([[s*x,y+1.04,z+.237,.056],[s*x,y+.37,z+.239,.048]],'#FFE9C7',metal);
}
export const imani:Style=k=>{
  cornrows(k,4.94,-1.26,11,umber,.61);
  bun(k,-1.83,5.88,-7.23,4.69);
  const loop:Knot[]=Array.from({length:17},(_,i)=>{
    const a=i*tau/16;
    return [-3.71+3.39*sin(a),5.81+4.04*cos(a),-7.66+2.23*sin(a),.33];
  });
  plait(k.loose('crop'),loop,[-1,.39,.18],umber,8,.16,true);
  for(const s of sides){
    tip(k,s,4.71+.48*s,-8.83+.72*s,4.37);
    const h=k.loose('fall',s);
    for(let j=0;j<2;j++){
      const x=s*(5.22+j*1.34),z=-6.23-j*1.31,y=-12.3+1.84*j+s;
      plait(h,[[-1.43,5.36,-6.44,.28],[x*.68,1.62,z,.34],[x*.83,-4.61,z-.41,.29],
        [x,y,z-.78,.26]],[s*.6,0,.7],umber,7.5,j,true);
      h.tube([[x,y+.62,z-.78,.32],[x,y-.8,z-.78,.31]],gold,metal);
    }
  }
  hoops(k.head,.98,1.56);
};
export const relay:Style=k=>{
  cornrows(k,-4.25,0,9,charcoal,.71);
  bun(k,0,-4.88,-7.36,3.09);
  for(const s of sides){
    earring(k.head,[s*4.77,-4.05,.34],()=>{
      const finish=k.head.pendant([s*4.77,-4.05,.34]);
      k.head.tube(Array.from({length:20},(_,j)=>{
        const a=j*tau/19;
        return [s*(4.74+.24*sin(a)),-4.68+.71*cos(a),.21+.49*sin(a),.092] as Knot;
      }),'#F2ECDE',metal);
      finish();
    });
    stud(k.head,s);
  }
};
export const jace:Style=k=>{
  cornrows(k,-3.11,0,7,umber,.78);
  for(const s of sides)for(let j=0;j<3;j++){
    const x=s*(3.51+1.31*j),y=-8.61+1.39*j+s*.53,z=-8.94+j*1.61;
    const h=k.loose('nape',s);
    plait(h,[[s*1.51,-2.39,-5.58,.44],[x*.68,-3.78,z+.62,.54],[x*.93,y+1.62,z-.87,.48],
      [x,y,z-.72,.44]], [s,0,-.42],umber,2.71,j,true);
    h.oval([x,y,z-.72],[.4,.55,.41],umber.base,[.27,0,.07],12,9);
  }
  hoops(k.head,.48,.72);
};
export const bly:Style=k=>{
  cornrows(k,-3.45,2.93,13,plumBlack,.55);
  const h=k.loose('plait',1);
  for(let i=0;i<11;i++){
    const a=i*tau/11,s=sin(a),c=cos(a),y=-37+4.83*sin(i*2.29);
    const strand=i%3===1?rose:plumBlack;
    plait(h,[[2.29+s,-2.21,-5.97+c,.68],[5.76+s*1.81,-5.84,-4.83+c*1.74,.85],
      [7.52+s*2.13,-8.51,-1.83+c*1.96,.87],[7.28+s*2.05,-10.41,3.31+c*1.66,.75],
      [6.53+s*1.27,-12.46,5.94+c*1.25,.49],[5.68+s*1.73,-17.27,7.72+c*1.72,.64],
      [5.96+s*2.12,-24.5,8.1+c*2,.67],[6.47+s*2.04,-31,7.66+c*1.23,.45],
      [5.66+3*s,y,7.19+2*c,.28],[6.47+s*3.34,y-2.6,6.36+2*c,.02]],
      [0,.08,1],strand,13.37,i,true);
  }
  h.oval([6.47,-12.39,5.98],[2.09,.71,2.05],rose.base,[.45,0,.19]);
  for(const side of sides) {
    const part=k.loose('temple',side);
    const left=side>0;
    tuft(part,plumBlack,[[.34,5.96,3.69,.19],[side*2.43,4.51,4.91,.29],[side*3.76,2.21,4.52,.23],
      [side*4.04,-.61,3.97,.21],[side*4.37,left?-2.37:-4.68,3.56,.15],[side*4.81,left?-3.37:-6.03,3.18,.01]]);
  }
  hoops(k.head,.85,1.22);
};
export const nae:Style=k=>{
  const {head}=k;
  roots(head,shade,c=>-.82+(c>0?2.56:4.29)*c,.71);
  for(const s of sides){
    for(let j=0;j<5;j++) {
      const t=j*.19;
      tuft(head,shade,[[0,6.26,1.7-t*4,.17],[s*3.8,5.29,3.23-t*5.71,1.22,.72],
        [s*5.19,1.7,2.24-t*6,1.34,.71],[s*4.88,-1.57,-1.46-t*4.5,1,.9],
        [s*4.09,-4.98,-4.59,.34]],[s,.29,.35]);
    }
    tuft(k.loose('temple',s),shade,[[1.14*s,6.78,2.14,.27],[3.36*s,4.66,4.39,.48],[4.27*s,1.41,4.26,.34],
      [4.46*s,-.61,3.96,.23],[3.96*s,-1.94,4.21,.06],[3.38*s,-2.42,4.34,.005]]);
    const h=k.loose(s<0?'plait':'fall',s);
    if(s>0) {
      plait(h,[[3.4,-1.38,-4.14,1.06],[4.08,-4.85,-5.24,1.54],[4.89,-8.55,-6.16,1.45],
        [5.14,-14.14,-7.41,1.32],[5.72,-21,-8.22,1.03],[5.21,-27.8,-8.64,.82],[5.26,-32.1,-8.77,.57]],[0,.05,-1],charcoal,5.9,.94);
      h.oval([5.26,-32.13,-8.77],[.71,.43,.68],raven.base);
      tuft(h,shade,[[5.26,-32.1,-8.77,.41],[5.58,-33.79,-8.63,.71],[5.84,-36.21,-8.77,.46],[5.21,-37.63,-9.21,.01]]);
      stud(head,s,gold,-3.4);
      continue;
    }
    plait(h,[[3.27*s,-1.24,-5.06,1.07],[s*5.26,-5.25,-4.53,1.49],
      [s*6.23,-7.97,-.76,1.57],[s*5.78,-11.01,2.1,1.31],[s*5.35,-14.49,4.84,1.33],
      [s*5.18,-20.6,5.53,1.21],[s*5.14,-27.53,5.86,1.02],[s*5.75,-32.4+s,4.94,.72]],
      [0,.05,1],charcoal,6.04,s);
    h.oval([5.75*s,-32.4+s,4.94],[.83,.43,.81],raven.base);
    tuft(h,shade,[[s*5.75,-32+s,4.94,.49],[s*5.35,-33.96+s,4.83,.82],[s*5.67,-36.29+s,4.61,.54],[s*6.28,-37.6+s,4.12,.009]]);
    stud(head,s,gold,-3.4);
  }
  hoops(head,.39,.61);
  for(let j=-4;j<=4;j++){
    const x=j*.89,z=5.76-x*x*.106;
    shear(k.loose('fringe'),[[x*.29,6.85,1.89,.32],[x*.72,5.28,z-.92,.93,.57],
      [x*.96,2.7,z+.11,.83,.54],[x,1.19+.13*cos(4*j),z+.31,.54,.29]],
      [x*.081,0,1],shade,.13,.43+.04*sin(j),.07);
  }
};
