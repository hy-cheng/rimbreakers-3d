import { reflect } from '../../toon/heads/mane';
import { mix, tau, type Knot, type Point } from '../../toon/heads/mesh';
import { dye, section, smooth, type Sculpt } from '../../toon/heads/sculpt';
import { coal, lock, frost, roots, spectacles, steel, type Cut } from './styles';

function whiskers(head:Sculpt,handlebar:boolean){
  for(const s of [-1,1]){
    const sweep:Knot[]=handlebar?[
      [-.139,-4.501,5.781,.391,.449],[.684,-4.606,6.19,.816,.631],
      [1.827,-5.127,5.784,.894,.752],[3.13,-5.994,5.161,.709,.613],
      [4.558,-6.312,4.102,.456,.378],[5.643,-5.998,3.659,.207,.173],
      [5.892,-5.276,3.648,.008]
    ]:[
      [-.086,-4.532,5.631,.207,.365],[.884,-4.661,6.337,.544,.483],
      [1.738,-5.061,5.728,.489,.42],[2.471,-5.832,5.351,.426,.358],
      [2.556,-6.927,4.028,.224,.184],[2.968,-7.582,3.786,.008]
    ];
    lock(head,reflect(sweep,s),frost,{axis:[.145*s,.167,1],light:[.274,.142]});
    // Smaller swept tips form a ragged lower edge under the full body.
    // The main points curl outward on Gus and hang lower on Walt.
    for(let i=-2;i<=2;i++){
      const f=i*.391;
      const length=sweep.length-1;
      const path:Knot[]=sweep.map(([x,y,z,w],j)=>{
        const t=j/length,q=Math.sin(Math.PI*t);
        const h=.151+.806*t;
        const dx=f*t*.374,dy=w*(f*.73-.216)*q+.097*Math.sin(t*4.347+i);
        return [x+dx,y+dy-h*.153,z+.827*w+.116*q,.031+.151*q,.016+.091*q];
      });
      const [x,y,z]=path[length];
      path[length]=[x+.273*f,y+.276*f,z-.136,.006];
      lock(head,reflect(path,s),i===-2?steel:frost,{axis:[s*.333,.062,1],thin:true});
    }
    if(!handlebar){
      lock(head,reflect([[4.31,-2.316,1.423,.086],[4.249,-3.137,1.812,.314,.191],
        [4.171,-3.648,2.108,.386,.231],[3.986,-4.029,2.153,.221,.174],
        [3.687,-4.368,2.379,.014]],s),steel,{axis:[s*.717,.169,.776],thin:true});
    }
    const tip=sweep[sweep.length-1];
    lock(head,reflect(sweep.slice(0,-1).map(([x,y,z,w]):Knot=>[x,y+w*.45,z+w*.691,w*.44,w*.32])
      .concat([[tip[0]-.251,tip[1]-.309,tip[2]-.123,.009]]),s),frost,{thin:true});
  }
}

export const brace:Cut=({head:fixed,loose})=>{
  const head=loose('tufts');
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
    side([[3.857,1.961,3.011,.068],[4.313,2.299,2.312,.646,.426],
      [5.391,2.097,.827,.891,.66],[6.164,1.867,-.916,.637,.437],
      [6.747,2.111,-2.479,.367,.194],[6.912,2.913,-2.966,.008]]);
    side([[4.131,.716,2.611,.117],[5.166,1.062,1.433,.737,.421],
      [5.957,.587,.176,.801,.582],[6.732,-.168,-1.356,.563,.358],
      [7.379,-.247,-2.823,.384,.261],[7.702,.447,-3.544,.009]],true);
    side([[4.371,-.017,2.197,.051],[4.993,.16,1.739,.516,.324],
      [5.718,-.131,.894,.552,.376],[6.471,-.752,-.347,.439,.275],
      [6.757,-1.773,-1.639,.413,.233],[6.418,-2.647,-2.484,.013]]);
    for(let i=0;i<5;i++){
      const y=2.416-.788*i,d=.251*Math.sin(i*4.79+s);
      lock(head,reflect([[4.562,y,1.474,.076],[5.317,y+.318,1.227,.277,.176],
        [6.249+d,y-.24,-.279,.234,.187],[6.89+d,y-.511,-1.548,.17],
        [7.264+d,y-.308,-2.669,.109],[7.447+d,y+.436,-3.471,.008]],s),
        frost,{axis:[s*.774,.038,.611],thin:true});
    }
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
  for(let i=-4;i<=4;i++){
    const a=i*.364,x=Math.sin(a),z=-Math.cos(a),j=Math.cos(3.217*i+.573);
    const h=1.033+j*.911,s=i%2?-1:1;
    lock(head,[[x*4.328,h,4.819*z-.473,.372],
      [5.368*x+s*.463,h+.274,5.837*z-.737,1.377,.716],
      [5.692*x+s*.661,h-.587,6.137*z-1.064,1.114,.638],
      [5.591*x+s*.487,h-1.264,6.387*z-.852,1.047,.719],
      [5.393*x-s*.263,h-2.386,6.636*z-1.07,.749,.476],
      [5.611*x-s*.372,h-3.128,6.624*z-1.136,.417,.301],
      [5.804*x+s*.129,h-3.613,6.729*z-1.232,.223,.147],
      [6.038*x+s*.474,h-3.354,7.226*z-1.092,.007]],i%3===0?steel:frost,
      {axis:[x,.053,z],twist:j*.477,thin:true});
  }
  whiskers(fixed,true);
  spectacles(fixed,false);
};

// A connected cloud of curls. Build the scalloped outline at three
// scales and paint the return planes inside the same surface.
function halo(head:Sculpt){
  const puff=(a:number,t:number)=>{
    const c=Math.cos(a),s=Math.sin(a),y=Math.sin(t),ring=Math.cos(t);
    const x=s*ring,z=c*ring;
    const mound=Math.sin(12*x+4*y)*Math.cos(11*y-3*z)*Math.sin(16*z+3*x);
    const coil=Math.sin(27*x-14*y+1.94*Math.cos(14*z))*Math.sin(31*y+17*z-13*x+1.133*Math.sin(28*x-2.391*z));
    const ripple=Math.cos(48*z+1.71*Math.sin(28*x+31*y))*Math.sin(64*y+27*x);
    const depth=.417*mound+.341*coil+.161*ripple;
    const k=1+.027*Math.sin(8*a+3*t)*ring+.093*depth;
    const nape=smooth(.459,-.762,y)*smooth(.241,.938,c)*ring;
    const px=10.183*x*k,py=2.242+9.057*y*k,pz=-4.379+9.756*z*k-3.564*nape;
    // Bring the same curls forward behind the top of the band. On a
    // turn this stays a single continuous surface through the roots.
    const temple=Math.sqrt(Math.max(0,1-(px/5.617)**2));
    const above=py+2.152-4.124*temple;
    const lip=smooth(.072,.841,above)*smooth(4.867,1.739,above)
      *smooth(.112,.611,temple)*smooth(.414,.871,c);
    const ridge=-.291+temple*(5.929+.383*depth-.183*smooth(2.346,3.771,above));
    const p:Point=[px,py,mix(pz,Math.max(ridge,pz),lip)];
    const pool=.126+.841*smooth(-.417,.787,y+.255*depth+.123*x)-.47*nape;
    const tint=dye('#564852','#F4EBEB',pool);
    const light=dye(tint,'#FFF9F7',.954*smooth(.117,.831,y+depth));
    const shade=dye(light,'#433A45',.23*smooth(-.274,-.666,depth));
    const dark=dye('#514955','#AD9DA4',smooth(.13,.648,y+.311*depth));
    const root=smooth(3.808,1.061,above+.701*depth)*smooth(-.379,.461,above)*smooth(.291,.639,c);
    return {p,c:dye(shade,dark,.724*root)};
  };
  head.grid(202,128,(u,v)=>{
    const {p,c}=puff(u*tau,Math.PI*(v-.5));
    return {p,c,art:[.38,0,.083]};
  },true);
}

export const afro:Cut=({head,loose})=>{
  halo(loose('halo'));
  const under={...steel,base:'#766673',light:'#938795',return:'#4F424D'};
  roots(head,under,c=>-1.749+(c>0?4.224:3.41)*c,.371);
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
    lock(head,reflect([[4.391,.291,1.372,.123],[4.823,-.671,1.266,.732,.516],
      [4.457,-1.487,1.613,.734,.513],[4.121,-2.647,1.641,.438,.381],
      [4.265,-3.516,1.538,.009]],s),frost,{axis:[s*.536,.089,.938],thin:true});
  }
  whiskers(head,false);
  for(let i=-4;i<=4;i++){
    const x=i/4,z=x*x*.471,k=Math.sin(i*4.174);
    lock(head,[[x*1.118,-6.462,5.237-z,.061],
      [x*1.446,-7.472+.227*k,6.156-z,.614,.433],
      [x*1.818+.331,-8.784,6.432-z,.546,.317],
      [x*1.714+.873,-10.269+.378*k,6.037-z,.449,.286],
      [x*1.531+1.024,-11.494+.836*k,5.166-z,.197,.117],
      [x*1.316+.517,-12.765+1.048*k,4.148-z,.006]],i%3?frost:steel,
      {axis:[x*.273,.194,.956],twist:x*.26,thin:true});
  }
  lock(head,[[.719,-6.766,5.019,.081],[1.933,-7.987,5.939,.612,.471],
    [2.648,-9.171,5.839,.562,.332],[2.981,-10.712,5.117,.324,.248],
    [2.713,-12.084,4.397,.106],[2.401,-12.456,4.077,.011]],frost,{thin:true});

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
  // Gather the high front locks into one asymmetric roll. Shorter
  // sweeps cross the crown and curl into the back of the quiff.
  for(let j=0;j<4;j++){
    const t=j/4,y=.711*Math.sin(t*Math.PI),x=1.246-3.621*t;
    const w=1-.38*t;
    lock(crest,[[x,1.739+.633*t,4.639-1.436*t,.117],
      [x+.517,2.714+y,5.443-.951*t,.873*w,.481*w],
      [x+.277,4.487+y,5.984-.793*t,1.239*w,.737*w],
      [x-.642,6.147+y,5.274-.861*t,1.548*w,.832*w],
      [x-1.997,7.331+y,3.611-1.326*t,1.167*w,.628*w],
      [x-2.127,7.543+y-1.148*t,1.612-1.754*t,.851*w,.519*w],
      [x-2.314,6.849+y-1.186*t,-.681-1.856*t,.54*w,.312*w],
      [x-2.391,6.211-1.469*t,-2.836-1.324*t,.012]],
      j===0?steel:frost,{axis:[-.243,.186,1],twist:-.423,light:[.317+.066*t,.142,-.06]});
  }
  lock(crest,[[1.242,2.273,4.529,.066],[2.963,3.741,4.917,.534,.315],
    [4.044,5.641,4.254,.777,.473],[3.827,7.143,3.128,.861,.49],
    [2.443,8.552,1.718,.726,.463],[.662,9.088,-.074,.43,.244],
    [-1.349,8.698,-1.118,.026]],frost,{light:[.544,.111,-.047]});
  lock(crest,[[.91,1.98,4.686,.14],[.411,3.468,5.605,1.021,.873],
    [-1.56,4.891,5.389,1.279,.976],[-3.681,5.183,3.681,1.137,.754],
    [-5.268,4.914,2.061,.479,.462],[-5.771,4.142,1.576,.009]],frost,
    {axis:[.113,.214,1],twist:-.351,light:[.38,.112]});
  for(const s of [-1,1]){
    const side=(path:Knot[],low=false)=>lock(head,reflect(path,s),low?steel:frost,
      {axis:[.827*s,.287,.445],light:low?undefined:[.328,.058,-.023],twist:-.527*s});
    side([[3.171,1.437,3.428,.111],[4.244,2.547,3.591,.744,.566],
      [5.131,3.644,2.401,.919,.619],[5.619,3.618,.566,1.107,.735],
      [5.711,3.104,-1.758,.922,.611],[5.785,3.288,-3.354,.604,.417],
      [5.367,3.721,-4.501,.281,.177],[4.516,4.079,-5.003,.011]]);
    side([[3.851,.114,2.623,.044],[4.464,1.527,3.289,.571,.447],
      [5.356,2.313,2.043,.771,.554],[6.419,2.552,-.244,.86,.643],
      [6.711,2.449,-2.326,.641,.426],[6.868,2.817,-3.811,.383,.196],
      [6.411,3.189,-4.611,.012]]);
    for(let i=0;i<2;i++){
      const h=1.81-1.58*i,j=Math.sin(i*2.316+s)*.416,x=6.429+j;
      lock(head,reflect([[4.038,h,2.193,.041],[4.579,h+.983,2.467,.367,.231],
        [x-.826,h+1.377,1.19,.473,.297],[x+.37,h+.518,-.947,.416,.264],
        [x+.612,h-.211,-3.916,.237,.161],[x+.314,h+.437,-4.913-i*.883,.159],
        [x+.213,h+.977,-5.217-i*.978,.009]],s),frost,{axis:[.867*s,.171,.349],thin:true});
    }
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
      [6.297,-.831,-4.332,.547,.413],[6.135,-.461,-5.213,.014]]);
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

export const landlord:Cut=({head,form,loose})=>{
  // Fit the dark crop directly to the compressed crown. The silver area
  // is colour inside this short cut and curves behind the ear.
  const edge=(c:number)=>-4.137+2.674*smooth(-1,.039,c)+4.261*smooth(.382,.681,c)
    -.576*smooth(.731,.926,c)-.864*smooth(.927,.999,c);
  const cap=(a:number,v:number,offset=0):Point=>{
    const c=Math.cos(a),low=edge(c)+.047*Math.sin(21*a);
    const y=mix(low,form.cuts[form.cuts.length-1][0],v);
    const [,w,f,b]=section(form.cuts,y);
    const k=c>0?c**.646:c;
    const grain=.027*Math.cos(33*a+.413*v+7*Math.sin(4*a+v));
    const r=(.193+offset+grain)*smooth(1,.951,v);
    return [(w+r)*Math.sin(a),y+.324*v,(f+b)*.5+((f-b)*.5+r)*k];
  };
  head.grid(168,72,(u,v)=>{
    const a=(u-.5)*tau,c=Math.cos(a),p=cap(a,v);
    const noise=.527*Math.sin(229*a+v*64.37)+.473*Math.sin(92.4*v+3.116*Math.cos(123*a));
    const base=dye(coal.return,coal.light,.287+.261*noise+.161*Math.cos(19*a-4*v));
    const level=p[1]+noise*.229-.061*Math.sin(43*a);
    const fade=smooth(-.713,-.054,c)*smooth(.679,.467,c);
    const top=smooth(2.143,1.317,level-.651*c);
    const shadow=dye('#685962','#EFE1DE',.477+.427*noise);
    const c1=dye(base,shadow,fade*top);
    return {p,c:c1,art:[.349,0,.173]};
  },true);
  // A widow's peak sweeps up and back in a shallow wave. Finish the
  // long ridges at the crown, clear of the close-cropped silver sides.
  const ridges=loose('crop');
  for(let i=-5;i<=5;i++){
    const t=i/5,x=3.438*t,j=.18*Math.sin(4.216*i),k=t*t;
    const a=t*.84,base=cap(a,.014);
    const layer:Knot[]=[
      [base[0],base[1]+.061,base[2]-.083,.067,.086],
      [x-.099,base[1]+.486,base[2]+.052,.571,.233],
      [x-.501,3.336+.216*k+.267*j,4.819-1.751*k,.697,.297],
      [x*1.052-.716,4.881-.84*k+j,3.617-1.811*k,.814,.351],
      [x*1.065-.59,5.806-1.423*k+j,1.517-1.461*k,.826,.351],
      [x*1.022-.284,5.887-1.839*k,-.637,.764,.312],
      [x-.116,5.011-1.351*k,-3.411+1.086*k,.629,.286],
      [x*.951,3.427-.931*k,-5.138+1.526*k,.131,.093],
    ];
    lock(ridges,layer,coal,{axis:[t*.621,.114,.929],light:[.323+.26*j,.103,-.041],
      gleam:[.42],twist:j*.346,thin:i%2!==0});
  }
  for(const s of [-1,1]){
    // Rows of cropped silver whiskers settle into the dark undercut.
    for(let i=0;i<57;i++){
      const j=Math.sin(4.893*i+.993),y=-1.092+i*.042;
      const start=1.327+.227*j+.23*smooth(.596,-1.143,y);
      const span=.253+.117*Math.sin(4.331*i);
      const strip:Knot[]=Array.from({length:6},(_,k)=>{
        const t=k/5,a=start+span*t,low=edge(Math.cos(a));
        const h=y+.244*t-.116*t*t+.171*j;
        const v=(h-low)/(form.cuts[form.cuts.length-1][0]-low);
        return [...cap(a*s,Math.max(.015,v),.027),.004+.047*Math.sin(Math.PI*t),.025];
      });
      head.tube(strip,i%3===0?'#70646E':i%2?'#B8AAAB':'#CFC1BA',[.374,0,.128],[s,.116,.131],1,6);
    }
    lock(head,reflect([[4.314,1.412,2.573,.061],[4.534,.273,2.143,.368,.212],
      [4.371,-1.452,1.777,.252,.171],[4.229,-2.739,1.541,.012]],s),
      steel,{axis:[s,.037,.329],thin:true});
    for(let i=0;i<11;i++){
      const t=i/10,x=2.109+1.956*t,grain=.133*Math.sin(i*4.732+s);
      const base=-5.761+2.101*t+grain;
      const z=form.z(x,base);
      const tone=i%3===0?{...coal,light:'#514549'}:coal;
      lock(head,reflect([[x,base,z-.037,.038],
        [x+.079,base-.341,z+.231,.416,.267],
        [x+.14,base-.791,z+.243,.461,.267],
        [x+.122,base-1.442,z+.164,.242,.163],
        [x-.031,base-1.671,z-.031,.008]],s),tone,
        {axis:[s*.412,.141,.867],thin:true});
    }
    // The jaw follows the hinge under each lobe and meets the thick
    // lower chin. Overlap the lip's moving moustache at the corners.
    lock(head,reflect([[4.287,-1.571,1.094,.127],[4.152,-3.137,1.297,.568,.496],
      [3.984,-4.883,1.818,1.219,.886],[3.619,-5.713,2.954,1.267,1.158],
      [2.594,-6.489,4.291,1.511,1.376],[1.096,-7.051,4.773,1.297,1.166],
      [-.085,-7.417,4.594,.973,.918]],s),coal,{axis:[s,.041,.031],twist:.229});
  }

  for(let j=-9;j<=9;j++){
    const t=j/9,x=t*3.678,k=Math.abs(t),grain=Math.sin(4.297*j);
    const source=-6.141+.46*Math.exp(-x*x*2)+2.038*k**1.49+.087*grain;
    const z=form.z(x,source),tip=-8.48+1.983*k**2+.113*grain;
    const lockZ=6.164-k*k*1.962;
    lock(head,[[x,source,z-.01,.009],[x+.077,source-.364,z+.146,.448,.328],
      [x*.998,source*.49+tip*.51,lockZ,.627,.531],
      [x*.981,tip+.392,lockZ-.404,.397,.387],[x*.975,tip,lockZ-.953,.013]],
      coal,{axis:[t*.736,.053,1-k*.312],thin:true});
  }
};
