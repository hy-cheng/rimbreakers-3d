import type {Style} from '../style';
import { lock, type Hair } from '../../heads/styles';
import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import type { Form } from '../../../toon/heads/portrait';
import { clip, scalp } from './scalp';
import { aviators } from './aviators';

const russet:Hair={
  base:'#7F422B',light:'#A85B36',return:'#4C261F',edge:'#341920',
  glint:'#CE8451',tip:'#8B492F',gloss:.146,
};
const cocoa:Hair={...russet,base:'#673322',light:'#8C492E',glint:'#C57A46'};
const edge=(c:number)=>2.973+(c>0?.987:1.263)*c;
const depth=(c:number)=>5.799-1.004*smooth(-.143,.849,c);

function crop(head:Sculpt,form:Form,tips:Sculpt){
  // A narrow temple step and straight sideburn lead into a clipped fade.
  clip(head,form,(a,c)=>{
    const temple=Math.abs(a),step=smooth(.643,.947,temple),burn=smooth(.94,1.12,temple)*smooth(1.44,1.24,temple);
    return c>0?mix(3.86,.683-1.674*temple+.811*c,step)-1.531*burn:-1.951+2.847*c;
  },'#B36D49','#7A3B27','#692E21',.141,4.811);

  const top=form.cuts[form.cuts.length-1][0];
  head.grid(80,18,(u,v)=>{
    const y=mix(4.407,top,Math.sin(v*Math.PI*.5));
    return {p:scalp(form,tau*u,y,.093),c:cocoa.return,art:[.201,0,.089]};
  },true);

  const at=(a:number,t:number):Point=>{
    const c=Math.cos(a),s=Math.sin(a),line=edge(c),base=scalp(form,a,line-.117,.109);
    const round=smooth(.656,1,t),height=mix(6.36-.464*s*s+.227*c,6.92,round);
    const k=1-round,raise=smooth(0,.864,t);
    const x=mix(base[0],4.824*s,raise)*k;
    const z=mix(base[2],-.459+depth(c)*c,raise);
    return [x,mix(base[1],height,t),mix(-.43,z,k)];
  };
  head.grid(144,26,(u,t)=>{
    const a=tau*(u-.5);
    const grain=.19*Math.sin(38*a+.63*t)+.114*Math.cos(79*a+.637);
    const tone=dye('#582A22','#8E482E',.417+.271*t+grain);
    return {p:at(a,t),c:dye(tone,'#341822',.393*smooth(.196,0,t)),art:[.184,0,.113]};
  },true);
  // The dark return on each short spike is visible edge-on. The tips
  // tilt forwards across the front and gently out at the back and sides.
  for(let i=0;i<71;i++){
    const k=Math.sin(i*2.634),j=Math.cos(i*4.786),q=Math.sin(i*7.17+.327);
    const a=(i+.109*k+.084*q)*tau/71,c=Math.cos(a),s=Math.sin(a);
    const x=(4.799+.061*j)*s,z=-.431+depth(c)*c;
    const end=6.517+.308*c-.428*s*s+.224*k+.091*j+.114*q;
    const root=at(a,.037+.012*q),step=at(a,.247+.057*k);
    const axis:Point=[s,.217,c],w=.279+.042*j+.029*q;
    const tilt=.174+.162*j+.084*q;
    const tx=x+tilt+.129*s,tz=z+.104+.163*c+.077*k;
    const path:Knot[]=[
      [root[0]-.096*s,root[1],root[2]-.096*c,.07,.046],
      [...step,w*.882,.119+.029*j],
      [mix(step[0],tx,.418)+.089*s,mix(step[1],end,.36),mix(step[2],tz,.42)+.087*c,w,.159+.023*k],
      [mix(step[0],tx,.69)+.097*s,mix(step[1],end,.64),mix(step[2],tz,.672)+.121*c,w*.884,.166],
      [tx-.264*tilt+.039*s,end-.402+.073*k,tz-.018+.036*c,w*.504,.084],
      [tx,end,tz,.006],
    ];
    lock(tips,path,i%4?russet:cocoa,{axis,thin:true,twist:.274+.338*k,edge:.597,
      light:i%4===1?[.633+.086*j,.077,-.069]:undefined});
  }
  // Stagger the short interior rows so that a high court camera sees a
  // directional brush across the crown.
  for(let row=0;row<13;row++){
    const v=(row-6)/6.91,limit=4.18*Math.sqrt(1-v*v);
    const count=Math.max(3,Math.round(limit*2/.803));
    for(let i=0;i<count;i++){
      const seed=i*2.541+row*1.022,k=Math.cos(seed);
      const x=mix(-limit,limit,(i+.46+.174*Math.cos(2.744*seed))/count);
      const u=x/4.927,r=Math.hypot(u,v);
      const z=-.431+depth(v)*v+.127*Math.sin(1.746*seed);
      const y=7.043-.536*r*r-.237*u*u+.164*v+.229*k+.093*Math.sin(3.643*seed);
      const path:Knot[]=[
        [x*.939-.199,5.347,z*.933-.178,.311,.27],
        [x-.183,5.613,z-.086,.458,.436],
        [x-.021,y-.443,z+.047,.357,.292],
        [x+.123+.106*k,y-.147,z+.127+.114*v,.188,.172],
        [x+.268+.164*k,y+.141,z+.224+.146*v,.006],
      ];
      lock(tips,path,(i+row)%4?russet:cocoa,
        {axis:[u*.339,.228,.936],thin:true,twist:.304*k});
    }
  }
}

export const chuck:Style=({head,form,loose})=>{
  crop(head,form,loose('crop'));
  aviators(head,'chuck');
};
