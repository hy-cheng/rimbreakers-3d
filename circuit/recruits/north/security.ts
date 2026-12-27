import { metal } from '../../heads/styles';
import { reflect } from '../../../toon/heads/mane';
import { mix, tau, type Knot } from '../../../toon/heads/mesh';
import { dye, line, loft, pointOn, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { eyepiece } from './optics';

// The guards have different cuts of black glass. Brick's is blunt and
// nearly level. Slim's narrow outer corners lift parallel to his eyebrows.
export function shades(head:Sculpt,brick:boolean){
  const rim='#1B151E',shine='#9B939E';
  for(const s of [-1,1]){
    const arc=eyepiece(head,s,{
      map:(u,v)=>{
        const x=(brick?2.414:2.256)+(brick?2.076:1.948)*u+.093*v;
        const y=(brick?-2.109:-2.141)+(brick?.881:.847)*v+(brick?.118:.412)*u;
        const z=(brick?5.914:5.887)-.049*x*x-(brick?.764:.973)*(x/4.4)**5-.077*v;
        return [s*x,y,z];
      },
      gauge:brick?.139:.116,corner:brick?.531:.696,rim,polish:shine,
      pane:(x,y)=>dye('#090810','#312731',.777*smooth(.283,1.05,y+.219*x)),
      glints:[[.516,.58,.183,.057,-.063],[.284,.596,.049,.041,0]],
    });
    const outer=arc(1.207);
    const arm:Knot[]=[[...outer,.221,.169],...reflect([
      [brick?4.614:4.376,brick?-1.504:-1.25,4.066,.217,.149],
      [4.853,brick?-1.279:-1.162,2.874,.181,.126],
      [4.957,-1.211,1.167,.154,.119],[4.907,-1.321,.05,.137,.106],
      [4.927,-1.904,-.63,.103],
    ],s)];
    head.tube(arm,rim,metal,[s,0,.316]);
    head.tube(arm.slice(0,5).map(([x,y,z],i)=>[x+.094*s,y+.097,z+.061,i===0||i===4?.006:.039]),
      '#544650',metal,undefined,3,7);
    head.oval(outer,[.191,.171,.198],rim,metal,14,8);
    head.oval([outer[0]+.164*s,outer[1]+.041,outer[2]+.101],[.05,.049,.052],shine,line,10,6);
    const pad=arc(-1.686);
    head.oval([pad[0],pad[1],pad[2]-.128],[.134,.219,.199],rim,metal,12,7);
  }
  const y=brick?-1.691:-1.891;
  head.tube([[-.621,y-.217,5.839,.161],[-.377,y,5.965,.161],[0,y+.077,6.002,.144],
    [.377,y,5.965,.161],[.621,y-.217,5.839,.161]],rim,metal);
}

// A real spiral trails from the right earpiece. Each turn has a dark
// underside and a narrow clear edge to keep the gaps readable on court.
export function receiver(head:Sculpt,brick:boolean){
  const frost='#EFE9EB',edge='#574B5C',shadow='#8B7883';
  head.oval([-4.778,-2.97,.017],[.332,.409,.291],shadow,metal,19,12);
  head.oval([-4.963,-2.911,.046],[.23,.259,.242],frost,metal,16,10);
  head.tube([[-4.992,-2.936,.047,.227],[-5.301,-3.137,-.596,.257],
    [-5.31,-3.464,-1.128,.199],[-5.129,-3.654,-1.385,.129]],shadow,metal);
  head.tube([[-5.037,-2.93,.061,.162],[-5.393,-3.127,-.634,.181],
    [-5.366,-3.449,-1.147,.139],[-5.129,-3.67,-1.397,.071]],frost,metal);
  const loops=brick?3.43:4.108,base=brick?-4.133:-3.881;
  const turns:Knot[]=Array.from({length:51},(_,i)=>{
    const t=i/50,a=tau*t*loops-.279;
    const r=(brick?.566:.533)*(.689+.311*Math.sin(t*Math.PI));
    const x=mix(-5.07,base,t)-r*Math.sin(a);
    const z=mix(-2.572,-3.993,t)+r*Math.cos(a);
    return [x,-4.211-(brick?2.937:3.441)*t,z,.144];
  });
  const wire:Knot[]=[[-5.181,-3.511,-1.214,.121],[-5.123,-3.823,-1.638,.144],
    ...turns,[base+.283,brick?-7.654:-8.18,-4.074,.129],
    [base+.793,brick?-8.142:-8.746,-3.942,.119],
    [brick?-2.694:-2.211,brick?-8.931:-9.489,-3.012,.079]];
  const rows=(wire.length-1)*3,turn=loft(wire,[0,0,1],rows);
  head.grid(12,rows,(u,t,_i,j)=>{
    const a=tau*u,f=turn[j];
    const cross=.5+.5*Math.cos(a*3+t*14.795);
    const c=dye(edge,frost,.138+.845*smooth(.121,.809,cross));
    return {p:pointOn(f,a),c,art:[.497,0,.336]};
  },true);
}
