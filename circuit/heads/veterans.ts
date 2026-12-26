import { lock, reflect } from '../../toon/heads/mane';
import { tau, type Knot, type Point } from '../../toon/heads/mesh';
import { dye, smooth, type Sculpt } from '../../toon/heads/sculpt';
import { coal, frost, roots, spectacles, steel, type Cut } from './styles';

function whiskers(head:Sculpt,handlebar:boolean){
  for(const s of [-1,1]){
    const sweep:Knot[]=handlebar?[
      [-.139,-4.501,5.781,.391,.449],[.684,-4.606,6.19,.816,.631],
      [1.827,-5.127,5.784,.894,.752],[3.13,-5.994,5.161,.709,.613],
      [4.558,-6.312,4.102,.456,.378],[5.643,-5.998,3.659,.207,.173],
      [5.892,-5.276,3.648,.008]
    ]:[
      [-.086,-4.532,5.631,.207,.365],[.852,-4.681,6.239,.478,.421],
      [1.738,-5.061,5.728,.489,.42],[2.414,-5.832,4.887,.396,.318],
      [2.556,-6.927,4.028,.224,.184],[2.968,-7.582,3.786,.008]
    ];
    lock(head,reflect(sweep,s),frost,{axis:[.145*s,.167,1],light:[.274,.142]});
    const tip=sweep[sweep.length-1];
    lock(head,reflect(sweep.slice(0,-1).map(([x,y,z,w]):Knot=>[x,y+w*.45,z+w*.691,w*.44,w*.32])
      .concat([[tip[0]-.251,tip[1]-.309,tip[2]-.123,.009]]),s),frost,{thin:true});
  }
}

export const brace:Cut=({head})=>{
  // The horseshoe hairline wraps the nape only. Keep the top bare, even
  // from the high rear angle and through a downward nod.
  for(let i=-5;i<=5;i++){
    const a=.307*i,x=Math.sin(a),z=-Math.cos(a);
    const axis:Point=[x,.146,z];
    const wave=.635*Math.cos(a*7.133),swirl=.624*Math.sin(a*8.14);
    lock(head,[[3.39*x,3.247+wave,4.286*z,.428,.518],
      [4.727*x+.23*swirl,2.192+wave,5.719*z-.467,1.758,.818],
      [5.179*x+swirl,.61,6.184*z-.716,1.781,.824],
      [5.014*x+.44*swirl,-1.173,6.121*z-1.076,1.846,.931],
      [4.788*x-swirl,-3.239+z,4.971*z-.801,1.347,.718],
      [4.919*x-.51*swirl,-4.257+z+wave,5.512*z-.716,.693,.468],
      [5.302*x+.171*swirl,-3.628+z+wave,6.186*z-.682,.014]],i%2?frost:steel,
      {axis,light:[.326+.14*wave,.063],thin:!!(i%2),gleam:[.72],twist:swirl*.73});
  }
  for(const s of [-1,1]){
    const side=(path:Knot[],low=false)=>lock(head,reflect(path,s),low?steel:frost,
      {axis:[.675*s,.173,.842],light:low?undefined:[.323,.094],twist:.131*s});
    side([[3.84,1.32,2.661,.21],[4.661,1.242,2.622,.879,.539],
      [5.251,2.694,1.029,1.034,.604],[5.091,2.173,-1.463,.888,.483],
      [5.643,1.672,-3.169,.599,.349],[6.531,2.484,-3.884,.008]]);
    side([[4.236,.234,2.573,.363],[4.809,1.258,1.867,1.016,.664],
      [5.833,1.023,.06,1.068,.759],[6.466,.899,-1.238,.568,.421],
      [6.594,1.964,-1.834,.012]]);
    side([[4.125,-.463,2.014,.181],[4.871,.011,1.854,.809,.619],
      [5.777,-.464,.115,1.196,.787],[6.188,-1.479,-1.571,.986,.654],
      [5.676,-1.718,-2.855,.763,.544],[5.361,-.713,-3.479,.011]],true);
    side([[5.034,-.919,-.339,.416],[5.819,-1.393,-1.728,1.138,.681],
      [6.09,-2.623,-2.731,.838,.631],[5.59,-3.381,-3.411,.473,.323],
      [5.779,-4.229,-3.842,.011]]);
    lock(head,reflect([[4.16,.676,2.02,.37],[4.439,-.714,1.74,.556,.468],
      [4.181,-2.13,1.466,.341,.357],[4.048,-3.239,1.316,.006]],s),steel,{thin:true});
  }
  whiskers(head,true);
  spectacles(head,false);
};

// Break the outline into broad, irregular curls. The upper strokes are
// white against the silver underlayer and the lowest curls roll inward.
function halo(head:Sculpt){
  const fluff=(a:number,t:number):Point=>{
    const c=Math.cos(a),s=Math.sin(a),d=Math.cos(t),y=Math.sin(t);
    const texture=.35*Math.sin(15*a+2.36*t)*Math.cos(18*t+.58*Math.sin(4*a))
      +.23*Math.sin(32*a+3.094*t)*Math.sin(28*t+2.194*Math.sin(5*a));
    const k=1+.047*Math.sin(9*a+3*t)+texture*.102;
    return [9.909*s*d*k,2.272+8.794*y*(1+texture*.071*d),
      -4.472+9.537*c*d*k-2.621*smooth(.53,-.42,y)*smooth(.251,.837,c)];
  };
  const tone=(a:number,t:number)=>dye('#877A82','#FFFAF6',
    .043+.91*smooth(-.331,.897,t+.067*Math.cos(6*a))+.074*Math.sin(21*a+11*t));
  head.grid(151,84,(u,v)=>{
    const a=u*tau,t=(v-.5)*3.1415;
    return {p:fluff(a,t),c:tone(a,t),art:[.31,0,.074]};
  },true);
  for(let i=0;i<287;i++){
    const a=i*2.39996,t=Math.asin(2*(i+.5)/287-1),p=fluff(a,t);
    if(p[2]>-.72&&Math.abs(p[0])<6.31&&p[1]<6.16)continue;
    const r=.507+.273*Math.sin(i*8.7)**2;
    head.oval(p,[r,r*.963,r*1.038],tone(a,t),[.327,0,.069],7,5);
  }
}

export const afro:Cut=({head})=>{
  halo(head);
  roots(head,steel,c=>-1.349+(c>0?4.312:3.41)*c,.8);
  // Cream elastic with a single rust-red centre stripe. Bias the front up
  // and tuck both edges beneath the halo behind the ears.
  head.grid(104,28,(u,v)=>{
    const a=u*tau,c=Math.cos(a),edge=Math.min(v,1-v);
    const y=-2.152+4.124*c+(v-.5)*2.067;
    const r=1-.066*(y/3.591)**2+.016*Math.sin(Math.PI*v)-.114*smooth(.19,0,edge);
    const base=dye('#FFF5DE','#A0371F',smooth(.139,.181,edge-.174));
    const p:Point=[5.688*Math.sin(a)*r,y,-.471+6.869*c*r];
    return {p,c:dye('#593336',base,smooth(.027,.15,edge)),art:[.37,0,.061]};
  },true);
  for(const s of [-1,1]){
    lock(head,reflect([[4.152,1.92,1.945,.481],[4.976,.077,1.334,.881,.602],
      [4.457,-1.487,1.613,.734,.513],[4.121,-2.647,1.641,.438,.381],
      [4.265,-3.516,1.538,.009]],s),frost,{axis:[s*.536,.089,.938],thin:true});
  }
  whiskers(head,false);
  for(let i=-2;i<=2;i++){
    const x=i/2,z=Math.abs(i)*.43;
    lock(head,[[x*.871,-6.027,5.264-z,.229,.343],[x*1.124,-6.949,5.584-z,1.065,.929],
      [x*1.393,-8.856,5.861-z,1.166,.872],[x*1.076+.714,-10.859,5.028-z,.715,.563],
      [x*.589+.451,-12.111+z,4.434-z,.364,.216],
      [x*.375+.18,-13.389+z*2.104,3.097-z,.012]],i%2?steel:frost,
      {axis:[x*.438,.112,1],light:[.38+x*.052,.068],twist:-.24,gleam:[.381]});
  }
};

export const towel:Cut=({head,loose})=>{
  roots(head,steel,c=>-1.411+(c>0?4.467:3.886)*c,.687);
  const crest=loose('crest');
  // An asymmetric front wave rolls back over the crown and folds into the
  // silver nape. Each side is combed straight back above the ear.
  for(let i=-3;i<=3;i++){
    const x=i/3,k=Math.abs(x),lift=.417*Math.sin(i*7.21)-k**2*2.873;
    const phase=.824*Math.cos(i*1.482);
    lock(crest,[[x*3.517+.511,2.367-1.297*k,4.471-k*1.964,.124,.181],
      [x*3.861+.739,3.291-k+.361*phase,5.084-k*1.733,1.172,.773],
      [x*4.773+.98,6.827+lift,4.782-k*1.846,1.736,.901],
      [x*4.889+.579,8.167+lift,2.461-k*1.456,1.729,1.138],
      [x*4.143-.844,7.443+lift,-1.294,1.683,.964],
      [x*4.223-1.176,5.771+lift,-4.903+k,1.373,.823],
      [x*4.238-.962,4.237+lift+phase,-6.537+k,.867,.559],
      [x*4.18-.46,4.081+lift+phase,-7.268+k,.009]],i===3?steel:frost,
      {axis:[x*.248,.114,1],light:[.361+phase*.056,.091],twist:-.438+.217*phase,gleam:[.669]});
  }
  lock(crest,[[.91,1.98,4.686,.14],[.411,3.468,5.605,1.021,.873],
    [-1.56,4.891,5.389,1.279,.976],[-3.681,5.183,3.681,1.137,.754],
    [-5.268,4.914,2.061,.479,.462],[-5.771,4.142,1.576,.009]],frost,
    {axis:[.113,.214,1],twist:-.351,light:[.38,.112]});
  for(const s of [-1,1]){
    const side=(path:Knot[],low=false)=>lock(head,reflect(path,s),low?steel:frost,
      {axis:[.827*s,.287,.445],light:low?undefined:[.328,.058,-.023],twist:-.527*s});
    side([[2.842,3.437,3.114,.32],[3.761,4.061,2.891,1.436,1.121],
      [4.456,4.398,.264,1.742,.971],[5.501,3.076,-2.416,1.376,.878],
      [5.961,2.743,-5.328,.971,.749],[5.528,4.011,-7.367,.009]]);
    side([[3.673,1.137,2.923,.252],[4.661,2.017,2.447,1.441,1.122],
      [5.134,2.36,.296,1.734,1.024],[5.877,1.463,-2.08,1.516,1.016],
      [6.596,1.555,-5.156,1.253,.868],[6.913,2.321,-6.047,.583,.431],
      [6.626,3.507,-6.186,.008]]);
    side([[3.714,.029,2.056,.229],[4.411,.574,2.491,1.275,.982],
      [5.041,.716,-.114,1.146,1.033],[5.529,-.832,-3.318,1.582,.994],
      [5.511,-1.737,-5.417,1.277,.876],[6.112,-1.509,-6.914,.008]]);
    side([[4.226,-1.836,1.778,.141],[4.628,-.313,1.506,.838,.591],
      [5.333,.024,-.461,1.188,.887],[6.107,-.224,-3.321,1.179,.739],
      [6.594,.177,-5.216,.668,.592],[6.651,1.837,-6.774,.012]]);
    side([[4.012,-.419,-1.472,.627],[5.037,-2.594,-2.645,1.246,.847],
      [5.332,-3.617,-3.744,1.14,.934],[6.178,-3.879,-5.211,.618,.431],
      [6.587,-3.474,-5.881,.01]],true);
    lock(head,reflect([[4.304,1.417,2.161,.317],[4.471,-.318,1.749,.622,.468],
      [4.241,-1.731,1.668,.478,.342],[4.132,-2.957,1.465,.008]],s),steel,
      {axis:[.79*s,.155,.649],thin:true});
  }
  for(let i=-3;i<=3;i++){
    const x=i/3,h=Math.cos(x*1.16),wave=.591*Math.sin(i*2.616);
    lock(head,[[x*3.918,4.941,-4.237*h,.843],[x*4.786,2.975,-6.292*h-.754,1.486,.94],
      [x*4.427+.53,.262,-6.633*h-.762,1.788,.922],[x*4.092+wave,-2.516,-5.944*h-.936,1.598,.743],
      [x*4.557-.61,-3.927+wave,-6.019*h-1.478,.916,.554],[x*5.138-.966,-3.281+wave,-6.634*h-1.766,.008]],
      i%2?steel:frost,{axis:[x,.17,-h],thin:true});
  }
};

export const landlord:Cut=({head,form})=>{
  const line=(c:number)=>c>.312?.436+1.586*smooth(.315,.684,c)-.197*smooth(.721,.991,c):-1.676+3.608*c;
  roots(head,coal,line,.333);
  // A compact slicked-back crown stops well above the two silver wedges.
  for(let i=-3;i<=3;i++){
    const x=i/3,k=x*x;
    lock(head,[[3.812*x,1.824,4.763-2.473*k,.103,.186],
      [3.947*x+.198,2.429,5.131-2.679*k,.804,.253],
      [4.16*x+.229,4.429-1.247*k,4.026-1.812*k,.97,.366],
      [4.07*x-.313,5.947-1.982*k,1.116-.743*k,1.076,.419],
      [4.102*x-.421,5.939-2.069*k,-2.266,.921,.381],
      [4.207*x-.307,4.217-1.489*k,-4.916+1.793*k,.915,.374],
      [3.742*x-.39,1.342,-6.012+1.973*k,.008]],coal,
      {axis:[x*.417,.21,1],light:[.394,.062],gleam:[.501]});
  }
  for(const s of [-1,1]){
    // Draw the grey into the cut. The trailing edge breaks up into
    // short strokes over the ear and follows the skull around the side.
    head.grid(44,24,(u,v)=>{
      const wave=.337*Math.sin(v*33.3)+.207*Math.sin(v*13.3);
      const a=1.011+.205*(1-v)+.453*(v-.5)**2+(1.341+wave)*u;
      const hi=1.891-1.274*u+.143*Math.sin(6.17*u);
      const lo=-1.589+1.593*smooth(.012,.312,u)+.621*u;
      const y=lo+v*(hi-lo),w=Math.sqrt(1-(y/6.97)**2);
      const r=.16+.168*Math.sin(v*Math.PI)*Math.sin(u*Math.PI);
      const p:Point=[s*(5.038+r)*w*Math.sin(a),y,-.484+(6.046+r)*w*Math.cos(a)];
      const k=.534+.253*Math.cos(v*67.1+u*1.6)-.34*u;
      return {p,c:dye(steel.return,frost.light,k),art:[.391,0,.067]};
    },false,s<0);
    lock(head,reflect([[4.314,1.412,2.573,.061],[4.534,.273,2.143,.368,.212],
      [4.371,-1.452,1.777,.252,.171],[4.229,-2.739,1.541,.012]],s),
      steel,{axis:[s,.037,.329],thin:true});
    // The jaw follows the hinge under each lobe and meets the thick
    // lower chin. Overlap the lip's moving moustache at the corners.
    lock(head,reflect([[4.287,-1.571,1.094,.127],[4.152,-3.137,1.297,.568,.496],
      [3.984,-4.883,1.818,1.219,.886],[3.619,-5.713,2.954,1.267,1.158],
      [2.594,-6.489,4.291,1.511,1.376],[1.096,-7.051,4.773,1.297,1.166],
      [-.085,-7.417,4.594,.973,.918]],s),coal,{axis:[s,.041,.031],twist:.229});
  }

  for(let j=-9;j<=9;j++){
    const t=j/9,x=t*3.678,k=Math.abs(t),grain=Math.sin(4.297*j);
    const source=-6.291+.648*Math.exp(-x*x*2)+2.038*k**1.49+.087*grain;
    const z=form.z(x,source),tip=-8.48+1.983*k**2+.113*grain;
    const lockZ=5.913-k*k*2.496;
    lock(head,[[x,source,z-.01,.009],[x+.077,source-.364,z+.146,.448,.328],
      [x*.998,source*.49+tip*.51,lockZ,.627,.531],
      [x*.981,tip+.392,lockZ-.404,.397,.387],[x*.975,tip,lockZ-.953,.013]],
      coal,{axis:[t*.736,.053,1-k*.312],thin:true});
  }
};
