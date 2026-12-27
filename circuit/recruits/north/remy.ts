import type {Style} from '../style';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import { reflect } from '../../../toon/heads/mane';
import { add, cross, dot, mix, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, line, loft, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { eyepiece } from './optics';

const orange='#FF7208',copper='#AA3B12',silver='#F4EEF8';
const bean:Hair={
  base:'#42281F',light:'#653B2B',edge:'#180F15',return:'#291818',
  glint:'#B76A47',tip:'#A85C34',gloss:.113,
};
const roast:Hair={...bean,base:'#34201D',light:'#513129',glint:'#915239',tip:'#7F462C'};
const maple:Hair={...bean,base:'#513128',light:'#764231',glint:'#C17D53',tip:'#AF6038'};

function frames(head:Sculpt){
  for(const s of [-1,1]){
    const arc=eyepiece(head,s,{
      map:(u,v)=>{
        const x=2.327+1.894*u+.059*v;
        return [s*x,-2.078+1.285*v+.14*u,5.849-.047*x*x-.069*v];
      },
      corner:.504,rim:orange,gauge:.164,polish:'#FFCCA9',
    });
    const corner=arc(1.113);
    const arm:Knot[]=[[...corner,.218,.149],...reflect([[4.531,-1.133,5.11,.242,.147],
      [4.894,-1.211,3.892,.204,.141],[5.171,-1.577,2.549,.154,.12],
      [5.103,-2.034,1.861,.091]],s)];
    head.tube(arm,copper,metal);
    head.tube(arm.map(([x,y,z,w])=>[x+s*.044,y+.052,z+.061,w*.903,w*.631]),orange,metal);
    head.oval(corner,[.217,.221,.231],orange,metal,14,8);
    head.oval([corner[0]+.079*s,corner[1]+.057,corner[2]+.205],[.083,.052,.041],silver,line,9,6);
    const nose=arc(-1.676);
    head.oval([nose[0],nose[1],nose[2]-.244],[.122,.242,.279],copper,metal,12,8);
  }
  const arch:Knot[]=[[-.517,-1.989,5.839,.184],[-.287,-1.738,5.976,.157],
    [0,-1.701,5.987,.147],[.287,-1.738,5.976,.157],[.517,-1.989,5.839,.184]];
  head.tube(arch,copper,metal);
  head.tube(arch.map(([x,y,z,w])=>[x,y+.049,z+.046,w*.891]),orange,metal);
}

function record(head:Sculpt,s:number){
  // Turn the cushion, orange housing, silver lip and vinyl over a common
  // spindle. Score concentric grooves into the playable face of the record.
  const at=(a:number,x:number,r:number):Point=>[s*x,-2.684+r*Math.cos(a),.313+r*Math.sin(a)];
  const cushion='#17141C',seat='#332B36',grey='#A090AB',glint='#FFFEFD';
  const profile:[number,number,Tint][]=[
    [3.811,.01,cushion],[3.804,2.468,cushion],[3.987,2.929,seat],[4.249,3.237,seat],
    [4.702,3.324,cushion],[4.941,3.197,cushion],[5.002,3.196,copper],[5.128,3.279,orange],
    [5.51,3.259,orange],[5.614,3.182,copper],[5.629,3.17,grey],[5.76,3.351,silver],
    [6.584,3.398,silver],[6.857,3.336,glint],[6.934,3.221,grey],[6.928,3.151,grey],
    [6.953,3.146,cushion],[7.021,3.061,cushion],
  ];
  const body=profile.length;
  for(let i=0;i<25;i++){
    const r=mix(3.034,1.21,i/24);
    const x=7.025+.029*(i%2)-.037*Math.cos(r*1.827);
    profile.push([x,r,i%2?'#251F23':'#110F14']);
  }
  profile.push([7.047,1.188,'#100C15'],[7.121,1.071,copper],[7.162,.994,orange],
    [7.179,.301,orange],[7.214,.227,'#FFB471'],[7.228,.218,grey],[7.273,.142,silver],
    [7.278,.104,seat],[7.277,.003,cushion]);
  head.grid(72,profile.length-1,(u,_v,_i,j)=>{
    const a=tau*u,[x,r,c]=profile[j];
    const band=Math.abs(Math.cos(a+.809*s))**23+.347*Math.abs(Math.cos(a+.163))**139;
    const cut=(j>=body&&j<body+25);
    const shade=cut?dye(c,'#BAB3C0',.181*band):dye(c,glint,.188*band);
    return {p:at(a,x,r),c:shade,art:metal};
  },true,s<0);
  head.oval(at(-.681,7.302,.134),[.059,.071,.079],glint,line,12,7);
  head.tube([[...at(-.124,6.04,3.312),.244],[...at(.383,6.081,3.404),.223],
    [...at(.86,6.014,3.419),.194],[...at(1.271,6.051,3.406),.103]],grey,metal,[s,0,0]);
  head.tube([[...at(-.124,6.132,3.421),.193],[...at(.383,6.173,3.504),.179],
    [...at(.86,6.113,3.527),.148],[...at(1.271,6.107,3.46),.051]],silver,metal,[s,0,0]);
}

function phones(head:Sculpt){
  // White spring steel, orange ear sliders and an orange inner lining.
  // The arch sits between the fringe and the deeper coils of the crown.
  const steel='#89768B',pad='#2A1B25';
  const arch=(start:number,end:number,width:number,thick:number,lift:number,top:Tint,under:Tint)=>{
    const power=(v:number)=>Math.sign(v)*Math.abs(v)**.329;
    head.grid(24,48,(u,v)=>{
      const a=mix(start,end,v),x=Math.sin(a),y=Math.cos(a);
      const b=u*tau,h=power(Math.sin(b)),d=power(Math.cos(b));
      const push=lift+thick*d-.096*h*h;
      const p:Point=[(6.207+push)*x,.217+(8.527+push)*y,.586+1.923*y+h*width];
      const enamel=dye(under,top,smooth(-.57,.29,d));
      const c=dye(enamel,pad,.36*smooth(.944,1,Math.abs(h)));
      return {p,c,art:metal};
    },true);
  };
  arch(-1.554,1.554,.911,.274,-.194,orange,pad);
  arch(-1.483,1.483,1.054,.278,.179,silver,steel);
  for(const s of [-1,1]){
    record(head,s);
    for(const [a,b,w,h,lift,c] of [
      [1.116,1.274,1.097,.362,.174,orange],[1.271,1.466,1.139,.48,.157,silver],
      [1.461,1.577,.664,.244,.07,steel],
    ] as const){
      arch(s>0?a:-b,s>0?b:-a,w,h,lift,c,steel);
    }
    head.tube([[6.696*s,1.983,.672,.053],[6.764*s,1.964,1.04,.119],
      [6.751*s,1.952,1.398,.046]],steel,metal,[s,0,0]);
  }
}

function afro(head:Sculpt,fringe:Sculpt,crown:Sculpt){
  roots(head,roast,(c,a)=>-1.33+(c>0?4.163:3.616)*c+.13*Math.cos(a*7.417),.649);
  // Compress the front of the mass under the arch. The tuft edges are
  // separate sweeps so their tips can spring back independently of the cups.
  head.grid(108,42,(u,v)=>{
    const a=tau*u,b=(v-.5)*Math.PI*.9998;
    const dx=Math.sin(a)*Math.cos(b),dz=Math.cos(a)*Math.cos(b),dy=Math.sin(b);
    const bias=.334*Math.sin(13*a+1.031*Math.cos(b*8))+.287*Math.sin(12*b+.316*Math.sin(13*a));
    const tuft=Math.cos(b)**.5*bias;
    const p:Point=[(7.151+tuft)*dx,2.046+(7.293+tuft)*dy,-3.129+(6.743+tuft)*dz];
    const c=dye('#1B1216','#563122',.32+.272*dy+.297*tuft);
    return {p,c,art:[.227,0,.076]};
  },true);
  head.grid(72,22,(u,v)=>{
    const a=tau*u,b=(v-.5)*Math.PI*.9998,r=Math.cos(b);
    const h=Math.sin(b),x=5.681*Math.sin(a)*r,y=4.149+3.944*h;
    const z=1.126+3.649*Math.cos(a)*r;
    return {p:[x,y,z],c:dye(roast.return,bean.base,.5+.44*h),art:[.27,0,.08]};
  },true);
  // Wind each curl about its own tangent. In profile the end turns clear of
  // the crest and shows a short copper return over the darker root.
  const hook=(shape:Sculpt,p:Point,n:Point,r:number,lean:number,turn:number,hair:Hair,heat:number)=>{
    const right=unit(cross([0,1,0],n),[1,0,0]),up=unit(cross(n,right));
    const e=add(scale(up,Math.cos(lean)),scale(right,Math.sin(lean)));
    const w=scale(unit(cross(e,n)),turn);
    const path:Knot[]=[
      [-.38,-.914,-1.431,.426],[-.512,-.418,-.672,.971],[-.663,.238,.076,1.033],
      [-.416,.831,.569,.896],[.207,1.272,.933,.72],[.817,1.119,1.234,.509],
      [1.057,.614,1.387,.304],[.83,.118,1.413,.143],[.518,.044,1.327,.009],
    ].map(([x,y,z,b])=>{
      const delta=add(add(scale(w,x),scale(e,y)),scale(n,z));
      return [...add(p,scale(delta,r)),b*r,b*r*.918];
    });
    const rows=28,tuft=loft(path,add(n,scale(e,-.53)),rows);
    shape.grid(13,rows,(u,t,_i,j)=>{
      const f=tuft[j],a=tau*u,co=Math.cos(a),si=Math.sin(a);
      const normal=add(scale(f.n,co),scale(f.w,si));
      const pos=add(f.p,scale(normal,f.width*(.955+.061*Math.sin(3*a+t*7))));
      const gap=Math.hypot(pos[1]+2.684,pos[2]-.313);
      // Compress the coils where the rear rim of the earcup meets the hair.
      const seat=smooth(3.597,2.916,gap)*smooth(4.514,6.437,Math.abs(pos[0]));
      if(seat>0)pos[0]=mix(pos[0],4.333*Math.sign(pos[0]),seat);
      const direction=dot(normal,n),top=dot(normal,e);
      const flow=.47*top+.37*direction+.244*normal[1]+.099*Math.sin(3*a+4.811*t);
      const dark=dye(hair.edge,hair.return,smooth(-.5,.339,flow));
      const body=dye(hair.base,hair.light,smooth(-.018,.869,flow));
      const fire=smooth(heat-.27,heat+.047,t)*smooth(-.31,.641,flow);
      const wave=dye(body,hair.tip,.617*fire);
      const c=dye(dark,wave,smooth(-.304,.472,flow)*smooth(.061,.441,t));
      const streak=.396*smooth(.887,1,flow)*smooth(.217,.637,t);
      return {p:pos,c:dye(c,hair.glint,streak),art:[.226,0,.123]};
    },true);
  };
  const bands=[
    [-.943,8,1.027,1.56],[-.59,12,1.147,1.287],[-.241,14,1.216,1.092],
    [.151,15,1.34,.891],[.527,13,1.319,.886],[.886,10,1.219,.614],
    [1.238,7,1.196,.143],
  ];
  for(const [row,[b,count,r,begin]] of bands.entries()){
    for(let i=0;i<count;i++){
      const seed=(i+11*row)*2.7134,k=Math.sin(7.096*seed),j=Math.cos(2.173*seed);
      const a=mix(begin,tau-begin,(i+.474+.211*k)/count);
      const angle=b+.128*k+.083*Math.cos(2.73*a+row);
      const x=Math.sin(a)*Math.cos(angle),y=Math.sin(angle),z=Math.cos(a)*Math.cos(angle);
      const n:Point=[x,y,z],p:Point=[7.121*x,2.018+7.236*y+.346*k,-3.183+6.736*z];
      const turn=Math.cos(seed+.124)>0?1:-1;
      const hair=(row<2||j<-.434)?roast:k>.238?maple:bean;
      hook(row>=4?crown:head,p,n,r+.187*j,1.156*k+.761*j,turn,hair,.752+.107*j-.073*y);
    }
  }
  // Five large curls over the brow leave the raised glasses clear. A second
  // row rolls back toward the padded band, with one loose coil on each side.
  for(const [i,[x,y,z,r,lean,turn]] of [
    [-5.073,1.132,2.471,1.041,-.764,-1],[-4.183,2.69,3.157,1.218,-.396,1],
    [-2.818,3.397,4.134,1.208,-.432,1],[-1.164,3.849,4.746,1.268,.127,-1],
    [.947,3.722,4.812,1.304,.379,1],[2.953,3.014,4.113,1.183,.629,-1],
    [4.337,2.431,3.38,1.156,.433,1],[5.194,1.244,2.637,.941,.571,1],
    [-4.176,4.513,2.73,.943,-.19,-1],[-2.101,5.76,3.413,1.014,.526,1],
    [.314,5.864,3.756,1.019,-.281,1],[2.719,5.364,3.338,1.09,.581,-1],
    [4.349,4.26,2.811,.96,.446,1],
  ].entries()){
    const n=unit([.129*x,.056*y,1]);
    hook(fringe,[x,y,z],n,r,lean,turn,i%4===0?roast:i%4===1?maple:bean,.876);
  }
  // Larger breaking curls on the crest and outside edge interrupt the
  // little coils. Their exposed hooks carry the strongest copper light.
  const hooks:Knot[][]=[
    [[-.41,8.481,-.771,.157],[-1.321,9.427,-1.252,1.091,.914],
      [-1.836,10.894,-1.623,.937,.87],[-1.33,11.929,-1.941,.673,.486],
      [-.437,12.111,-2.123,.383,.314],[.184,11.646,-2.276,.008]],
    [[2.034,8.149,-1.312,.114],[2.871,9.174,-1.217,1.093,.889],
      [3.087,10.638,-1.542,.843,.734],[2.47,11.688,-2.314,.462,.397],
      [1.486,11.931,-2.834,.113],[1.042,11.714,-2.942,.009]],
    [[3.224,7.29,-2.136,.214],[4.768,8.14,-1.612,1.139,.919],
      [5.179,9.487,-1.887,.892,.708],[4.767,10.416,-2.351,.412,.34],
      [4.081,10.849,-2.839,.012]],
    [[-4.131,7.193,-2.918,.264],[-5.817,7.951,-2.368,1.063,.848],
      [-6.326,9.189,-2.397,.769,.656],[-6.003,10.135,-2.686,.383,.317],
      [-5.354,10.533,-2.715,.007]],
  ];
  for(const [i,path] of hooks.entries()){
    lock(crown,path,i%2?bean:maple,{axis:[.14,.323,1],light:[.433,.094],fire:.478,twist:-.423});
  }
  for(const s of [-1,1]){
    const dy=s===1?.384:-.279;
    lock(crown,reflect([[4.716,5.326,-2.411,.304],[6.367,5.439,-2.217,1.141,.981],
      [7.661,6.089+dy,-2.444,.983,.799],[8.117,7.128+dy,-2.724,.712,.561],
      [7.756,8.127+dy,-3.253,.369,.281],[7.156,8.479+dy,-3.537,.009]],s),
      bean,{axis:[.132*s,.407,1],light:[.497,.083],fire:.541,twist:-.36*s});
    lock(head,reflect([[6.318,.618,-1.581,.169],[7.637,.995,-1.812,1.021,.877],
      [8.66,1.273-dy,-2.172,.917,.736],[9.34,2.127-dy,-2.46,.654,.493],
      [9.417,2.987-dy,-2.707,.348,.284],[8.95,3.639-dy,-2.784,.009]],s),
      bean,{axis:[.223*s,.14,1],light:[.452,.09],fire:.593,twist:-.527*s});
  }
  hook(crown,[-.118,9.097,-4.311],[.147,.96,-.21],1.261,.39,1,maple,.688);
  hook(crown,[1.813,8.953,-2.129],[.119,.974,.197],1.173,.23,-1,bean,.713);
}

export const remy:Style=({head,loose})=>{
  frames(head);
  phones(head);
  afro(head,loose('fringe'),loose('crest'));
};
