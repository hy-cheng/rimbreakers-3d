import { Facades } from './facades';

type Rect = [number,number,number,number];
export interface Tenement {
  x:number; z:number; width:number; floors:number; masonry:number; trim:number;
  glazing:Rect; shop:Rect; awning:number; stripes:boolean; balcony:boolean; reverse?:boolean;
}

// +Z is out towards the street. All storeys are separate solids. The
// lit interiors use small samples from the illustration, inset behind
// the projecting pilasters, cornices and fire escape.
export function tenement(p:Facades,glass:Facades,h:Tenement,evening=false) {
  const {x,z,width:w,floors:n,masonry,trim}=h;
  const iron=evening?0x1c1a35:0x223040, lining=evening?0x56495f:0xe2c69d;
  const half=w/2- .025,H=3.65+n*2.84,first=x-half,last=x+half;
  const front=(cx:number,y:number,u:number,v:number,d:number,c:number,light=1)=>
    p.quad([cx-u/2,y,z+d],[cx+u/2,y,z+d],[cx+u/2,y+v,z+d],[cx-u/2,y+v,z+d],c,light);
  const pane=(cx:number,y:number,u:number,v:number,d:number,r:Rect,light:number)=>
    glass.quad([cx-u/2,y,z+d],[cx+u/2,y,z+d],[cx+u/2,y+v,z+d],[cx-u/2,y+v,z+d],
      evening?0xfff2ea:0xffffff,light,r);
  const stone=(cx:number,y:number,u:number,v:number,d:number,c:number)=>
    p.block(cx,y,z+d*.5-.016,u,v,d,c);
  p.block(x,H/2-.19,z-4.6,w,H+.38,9.2,masonry);
  for(const u of [first+.13,last-.13]){
    stone(u,H/2,.246,H,.23,masonry);
    stone(u,1.62,.35,3.48,.53,lining);
    for(const v of [.21,3.12])stone(u,v,.5,.28,.67,trim);
  }
  stone(x,H-.13,w,.35,.45,trim);
  p.block(x,H+.11,z-4.45,w+.1,.23,10.06,iron);
  p.block(x,H+.24,z-4.45,w+.12,.067,10.1,lining);
  p.block(x+w*.12,H+.81,z-2.43,2.24,1.09,2.57,evening?0x484957:0x807670);
  for(let j=0;j<8;j++)stone(x-w*.425+j*w*.121,H-.48,.166,.48,.4,trim);
  const pitch=w*.303;
  for(let level=0;level<n;level++){
    const y=3.91+level*2.84;
    front(x,y-.16,w-.5,.063,.025,trim,.57);
    for(let j=-1;j<=1;j++){
      const u=x+j*pitch;
      const ww=Math.min(1.19,pitch*.58);
      front(u,y,ww+.27,1.96,.034,iron);
      pane(u,y+.104,ww,1.72,.069,h.glazing,.76+((j+level+1)%3)*.106);
      stone(u,y+.014,ww+.55,.142,.32,lining);
      stone(u,y+1.962,ww+.47,.167,.281,lining);
      front(u,y+1.764,ww+.08,.128,.081,iron,.6);
      front(u,y+1.002,ww+.07,.072,.09,iron);
      if(level===n-1)stone(u,y+2.03,.34,.28,.35,lining);
    }
  }
  if(h.balcony){
    const w=pitch+1.56,mid=x+.18*pitch;
    for(let k=0;k<n;k++){
      const y=3.9+k*2.84;
      p.block(mid,y,z+.63,w,.15,1.43,iron);
      p.block(mid,y+.89,z+1.28,w+.03,.084,.093,iron);
      for(let j=0;j<=10;j++)front(mid+w*(j/10-.5),y,.046,.88,1.28,iron);
      for(const sign of [-1,1])p.block(mid+sign*w*.495,y+.91,z+.65,.07,.074,1.24,iron);
      if(k+1===n)continue;
      for(const d of [.33,1.17]){
        const a=mid-(h.reverse?-1.56:1.56),b=2*mid-a;
        p.quad([a,y,z+d],[b,y+2.84,z+d],[b,y+3.03,z+d],[a,y+.205,z+d],iron);
      }
      for(let j=1;j<11;j++){
        const u=mid+(h.reverse?-1:1)*(j*3.12/11-1.56),t=y+j*2.84/11;
        p.quad([u-.15,t,z+.33],[u+.15,t,z+.33],[u+.15,t,z+1.17],[u-.15,t,z+1.17],iron);
      }
    }
  }
  const u=w-2.39,mid=x-.76;
  stone(x,3.39,w,.29,.59,trim);
  front(x,0,w-.58,3.28,.013,iron);
  pane(mid,.13,u,2.94,.09,h.shop,.91);
  stone(mid,.265,u,.41,.22,trim);
  for(const dx of [-.5,-.19,.19,.5])stone(mid+dx*u,1.58,.088,3.15,.23,trim);
  const door=last-1.11;
  front(door,0,1.38,2.94,.065,trim);
  pane(door,.91,.97,1.52,.107,h.glazing,.59);
  p.block(door-.53,1.2,z+.195,.067,.42,.127,0xfdd102);
  p.block(door,.051,z+.29,1.63,.146,.62,lining);
  // A sloping awning, valance and closed ends survive the street-axis view.
  const lo=mid-u*.5-.096,hi=mid+u*.5+.096;
  for(let i=0;i<13;i++){
    const a=lo+i*(hi-lo)/13,b=lo+(i+1)*(hi-lo)/13;
    const c=h.stripes&&i%2?0xffebc1:h.awning;
    p.quad([a,2.52,z+1.19],[b,2.52,z+1.19],[b,3.184,z+.12],[a,3.184,z+.12],c,1.21);
    p.quad([a,2.286,z+1.19],[b,2.286,z+1.19],[b,2.52,z+1.19],[a,2.52,z+1.19],c,.85);
  }
  for(const a of [lo,hi])
    p.quad([a,2.32,z+.13],[a,2.32,z+1.19],[a,2.52,z+1.19],[a,3.184,z+.12],h.awning,.64);
}
