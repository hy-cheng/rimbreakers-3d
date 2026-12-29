import type {Style} from '../style';
import { metal, type Hair } from '../../heads/styles';
import { add, cross, lerp, mix, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { dye, gold, line, loft, smooth, type Frame, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { ring } from './earrings';
import { scalp } from './scalp';
import { weave } from './weave';
import { aviators } from './aviators';

const cocoa:Hair={
  base:'#302129',light:'#4E383D',return:'#1B131C',edge:'#100D16',
  glint:'#96767A',tip:'#533B41',gloss:.213,
};
const mahogany:Hair={...cocoa,base:'#392830',light:'#5C4448',return:'#26181F',glint:'#AA8782'};
const umber:Hair={...cocoa,base:'#251920',light:'#412D35',glint:'#745459'};
const brass=dye(gold,'#512218',.927),shine=dye(gold,'#FFF7EB',.677);

function cornrows(head:Sculpt,form:Form){
  // Each part follows a separate meridian of the fitted head as it turns
  // up to the high tie. The starts are slim enough to expose the partings.
  const meridian=(a:number,t:number,raise:number):Point=>{
    const s=Math.sin(a),c=Math.cos(a),edge=c>0?-.963+4.213*c**.84:-.963+3.656*c;
    const top=form.cuts[form.cuts.length-1][0],b=Math.asin(edge/top);
    const root:Point=[s*Math.cos(b),Math.sin(b),c*Math.cos(b)];
    const gather=unit([.289*s,.847+.141*c,-.471+.237*c]);
    const n=unit(lerp(root,gather,t));
    return scalp(form,Math.atan2(n[0],n[2]),n[1]*top,raise);
  };
  head.grid(144,20,(u,v)=>{
    const a=tau*u,t=.128+.872*v;
    const p=meridian(a,t,.126-.417*smooth(.141,0,v));
    const c=dye('#21151C','#392630',.43+.341*Math.cos(18*a));
    return {p,c,art:[.317,0,.054]};
  },true);
  for(let i=0;i<18;i++){
    const a=tau*(i+.5)/18,s=Math.sin(a),c=Math.cos(a);
    const axis:Point=[s,.157+.274*c,c];
    const path:Knot[]=[];
    for(let j=0;j<=10;j++){
      const t=j/10,spread=Math.sin(t*Math.PI);
      const angle=a-.224*s*spread+.028*Math.sin(2*a+3.166*t)*spread;
      const w=(.681+.211*spread-.127*t)*smooth(-.079,.131,t);
      const d=(.527+.166*spread+.037*t)*smooth(-.064,.139,t);
      const p=meridian(angle,t,.309+.172*spread-.379*smooth(.117,0,t)+.218*smooth(.71,1,t));
      path.push([...p,w,d]);
    }
    path.push([s*1.086,6.841+.51*c,-3.281+1.134*c,.43,.36]);
    const hair=i%3===2?mahogany:i%3===1?cocoa:umber;
    weave(head,path,2.247+.319*(1-c),axis,hair,.623+.166*i,true);
  }
}

function band(shape:Sculpt,f:Frame,radius:number,half:number,wide=false){
  // Roll the brass edge over each side of the band. A fine highlight
  // follows the rim around the braid, including through the back view.
  const profile:[number,number,Tint][]=[
    [-.821,.654,brass],[-1,.946,brass],[-.913,1.01,gold],[-.716,1.034,shine],
    [-.333,1.017,gold],[.426,1.016,gold],[.791,1.041,shine],[.873,1.036,gold],
    [1,.971,brass],[.791,.618,brass],
  ];
  const tangent=unit(cross(f.n,f.w));
  shape.grid(wide?48:18,profile.length-1,(u,_v,_i,j)=>{
    const a=tau*u,[pos,r,c]=profile[j];
    const dir=add(scale(f.w,Math.sin(a)),scale(f.n,Math.cos(a)));
    const p=add(f.p,add(scale(dir,r*radius),scale(tangent,half*pos)));
    const base=dye(c,brass,.417*smooth(-.157,-.894,dir[2]));
    const reflection=Math.abs(Math.cos(a+.514))**39;
    return {p,c:dye(base,shine,.614*reflection),art:metal};
  },true);
}

function fastening(head:Sculpt){
  const path:Knot[]=[[0,5.114,-2.207,2.039],[0,6.571,-3.11,2.304],[0,7.904,-4.022,2.524]];
  const frames=loft(path,[0,.592,1],12);
  head.tube(path,umber.base,[.214,0,.209],[0,.592,1],7,28);
  band(head,frames[5],2.496,.619,true);
  band(head,frames[8],2.556,.283,true);
  const {p,n,w}=frames[6];
  const glint=(a:number)=>add(p,add(scale(w,2.614*Math.sin(a)),scale(n,2.614*Math.cos(a))));
  head.tube([[...glint(-1.139),.009],[...glint(-.833),.107],[...glint(-.431),.012]],'#FFF6DB',line);
}

function braids(shape:Sculpt){
  // Lay out the pony in the tilted plane of the tie. Inner strands fall
  // close to the back, outer ones travel over them and separate at the hip.
  const bundle=[
    // Rim angle, distance from centre, free end, swing and cuff positions.
    [0,1.764,-1.921,-26.083,-13.774,-.914,.443,.823],
    [.713,1.722,3.327,-25.484,-13.392,1.527,.691,.735],
    [1.414,1.799,6.291,-23.538,-11.376,-.817,.821],
    [2.094,1.764,5.531,-21.86,-8.697,1.263,.516,.553],
    [2.788,1.781,1.528,-24.713,-8.381,-1.617,.862],
    [3.463,1.729,-3.009,-23.527,-8.794,.934],
    [4.116,1.807,-6.121,-22.117,-9.631,-1.331,.543,.581],
    [4.924,1.829,-8.627,-25.016,-11.147,1.314,.393,.698,.873],
    [5.557,1.714,-6.661,-27.182,-13.644,-1.604,.276,.437,.511],
    [.876,.823,1.394,-26.186,-12.241,-.887,.917],
    [2.473,.774,3.406,-22.19,-10.392,.913,.734],
    [4.017,.837,-4.924,-24.299,-10.56,-.776,.947],
    [5.51,.778,-3.513,-25.876,-12.193,.821,.691,.749],
  ];
  for(const [i,[a,r,x,y,z,swing,...cuffs]] of bundle.entries()){
    const u=r*Math.sin(a),v=r*Math.cos(a),turn=Math.sin(i*2.141);
    const w=.676+.037*Math.cos(i*1.878),outer=i<9;
    const path:Knot[]=[
      [.831*u,6.047+.546*v,-2.849+.834*v,.371,.364],
      [u,7.426+.546*v,-3.867+.835*v,w,w],
      [u*1.387+.063*x,9.186+.789*v,-5.981+.474*v,w*1.096,w],
      [u*1.619+.144*x,9.517+.862*v,-8.663-.414*v,w*1.108,w],
      [x*.513+.844*u,7.299+.571*v,-10.382-.969*v,w*1.051,w*.979],
      [x*.784+.374*u+.721*turn,3.622+.816*turn,-11.079-1.113*v,w,w],
      [x*.884+.574*u+.334*swing,-.93+turn,-11.106-1.14*v,w,w*.923],
      [x-.27*swing,-5.706,mix(-11.001-1.106*v,z,.394),w*.989,w*.938],
      [x-.437*swing,-10.491+.691*turn,z-.407,w*.938,w*.888],
      [x-.224*swing,y*.613,z-.721+.517*turn,w*.869,w*.817],
      [x+.231*swing,y*.813,z-.598+.568*turn,w*.737,w*.711],
      [x+.29*swing,y-.236*turn,z+.28*turn,w*.484,w*.427],
      [x+.117*swing,y-1.279,z+.411,.153,.126],
    ];
    const hair=i%3===1?mahogany:i%3===2?umber:cocoa;
    const axis:Point=[u*.263,.574,.826];
    weave(shape,path,outer?6.781:6.269,axis,hair,.931*i,true);
    const frames=loft(path,axis,120);
    for(const t of cuffs){
      const f=frames[Math.round(120*t)];
      band(shape,f,f.width*1.171,t>.913?.197:.263);
    }
    const end=frames[120].p;
    shape.tube([[...frames[117].p,.197],[...end,.177],
      [end[0]-.097*swing,end[1]-.563,end[2]+.214,.123],
      [end[0]-.164*swing,end[1]-.846,end[2]+.559,.011]],hair.base,[.271,0,.113],axis,4,8);
  }
}

export const vera:Style=({head,form,loose})=>{
  cornrows(head,form);
  fastening(head);
  braids(loose('pony'));
  for(const s of [-1,1])ring(head,s,.432,.697,.155);
  // Vera looks over her shades. Lower both rims below the lashes and
  // bring the pads back to the sides of the new bridge.
  head.offset([0,-.18,form.z(.69,-4.29)-5.76],()=>aviators(head,'vera'));
};
