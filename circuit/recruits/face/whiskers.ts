import { lock, reflect } from '../../../toon/heads/mane';
import { mix, type Knot, type Point } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { curve, dye, section, skinTone, smooth, type Sample, type Sculpt } from '../../../toon/heads/sculpt';
import type { Mouth, Portrait } from './portraits';

const coal={base:'#29242A',light:'#3E373A',return:'#18141C',edge:'#0E0C14',tip:'#362932',glint:'#7F6F72',gloss:.076};
const pewter={base:'#BFC0C5',light:'#E2E1DC',return:'#71717B',edge:'#403A44',tip:'#E3E3DE',glint:'#FFF7E9',gloss:.134};
const ash={base:'#817C80',light:'#AAA4A6',return:'#48424D',edge:'#342D36',tip:'#837D81',glint:'#E2DFDF',gloss:.106};
const auburn={base:'#A24413',light:'#D66B21',return:'#6A260F',edge:'#471815',tip:'#F68528',glint:'#FFCB9B',gloss:.133};
const ginger={...auburn,base:'#C75711',light:'#F17717',tip:'#FE942D',return:'#8F2F0D'};
const walnut={base:'#68351E',light:'#974E28',return:'#381C19',edge:'#261315',tip:'#A4552A',glint:'#DA8F6A',gloss:.119};
const flax={base:'#EDAE58',light:'#FFD398',return:'#A96526',edge:'#714120',tip:'#FFD6A1',glint:'#FFF0DF',gloss:.193};
const bell=(x:number)=>Math.exp(-x*x);

// The cheek colour continues under the solid beard through the hinge
// and underside. Spare the bare front of Chief's projecting chin.
export function growth(fit:Portrait,p:Point,colour:Point,i:number,j:number):Sample{
  const [x,y,z]=p,ax=Math.abs(x),kind=fit.beard;
  if(kind==='sand'||kind==='chin'){
    const width=kind==='chin'?1.15:4.3;
    const limit=kind==='chin'?-6.52-.46*Math.min(1,ax):-6.32+.65*smooth(1.6,3.6,ax);
    const patch=smooth(limit+.08,limit-.21,y)*smooth(width,width-.37,ax)*smooth(.7,2.9,z);
    const fleck=.047*Math.cos(i*1.716+j*j*.971);
    return {p,c:dye(colour,kind==='chin'?ash.return:walnut.return,patch*((kind==='chin'?.92:.164)+fleck)),art:skinTone};
  }
  if(kind!=='box'&&kind!=='chops'&&kind!=='frame'&&kind!=='strap'&&kind!=='ginger'&&kind!=='stubble')
    return {p,c:colour,art:skinTone};
  const grain=.087*Math.sin(i*2.216+j*.527)+.046*Math.cos(i*.779-j*.317);
  if(kind==='stubble'){
    const cover=smooth(-6.884,-7.56,y+grain)*smooth(1.196,3.684,z);
    return {p,c:dye(colour,coal.return,(.593+grain)*cover),art:skinTone};
  }
  const grey=kind==='chops',hair=grey?pewter:kind==='ginger'?ginger:coal;
  const short=kind==='strap'||kind==='ginger';
  const cheek=(short?1.127:1.627)*smooth(1.667,3.361,ax)-.278*bell((z-2.92)/.657);
  const temple=2.439*smooth(2.449,1.142,z);
  const patch=kind==='frame'?.527*bell(ax/.64)+1.046*bell((ax-2.14)/.48)
    :short?.45*bell(ax/.627):0;
  const limit=(short?-6.639:-6.367)+cheek+temple+patch;
  const back=.823-1.867*smooth(-3.821,-5.821,y);
  const cover=smooth(limit+.023,limit-.043,y+grain)*smooth(back-.241,back+.134,z);
  const amount=cover*(grey?smooth(2.505,2.873,ax):1);
  const shade=dye(hair.return,hair.base,.285+.684*smooth(fit.jaw[3],limit,y)+grain*1.73);
  return {p,c:dye(colour,shade,amount),art:[.19+.236*amount,1-amount,.092*amount]};
}

function fullBeard(head:Sculpt,form:Form,fit:Portrait){
  const square=fit.beard==='frame',short=fit.beard==='strap'||fit.beard==='ginger';
  const hair=fit.beard==='ginger'?ginger:coal;
  // A broad flat mass with a turned-under lower rim, sweeping back to
  // the ear. The top row sits just inside the cheek for a seamless join.
  head.grid(111,28,(u,v)=>{
    const a=(u-.5)*3.092,s=Math.sin(a),c=Math.cos(a),k=Math.abs(s);
    const grain=(square?.36:short?.619:1)*(.104*Math.cos(135*a+6*v)+.071*Math.sin(39*a-3*v)+.042*Math.cos(222*a+v));
    const patch=square?.56*bell(s/.169)+.966*bell((k-.507)/.114):short?.433*bell(s/.18):0;
    const top=(short?-6.61:-6.237)+patch+(short?1.281:1.814)*smooth(.452,.77,k)
      -.242*bell((k-.854)/.074)+1.593*smooth(.879,.997,k)+.49*grain;
    const [,w]=section(form.cuts,top);
    const x=w*s*.989,z=form.z(x,top);
    const to=(short?4.126:square?4.463:4.593)*s,front=1.206+(short?4.69:square?5.126:4.924)*c**.526;
    const bottom=(short?-8.299:square?-8.664:-8.803)+(square?.379:short?.628:1.104)*k**2
      +(square?1.531:short?1.393:.842)*k**7+.482*grain;
    const [width,y,depth]=curve([
      [x,top,z-.096],[mix(x,to,.414),mix(top,bottom,.17),mix(z,front,.577)],
      [mix(x,to,.969),mix(top,bottom,.539),front+.162+grain*.216],
      [to*.977,mix(top,bottom,.836),front-(square?.008:.197)],
      [to*(square?.938:.869),bottom,front-(square?.598:1.136)],
      [to*.545,bottom+.132+.517*k**6,front*.471+.482*k**6],
      [x*.412,top+.338,z*.569],
    ],v);
    const shade=.733+.18*Math.sin(42*a+4*v)+grain;
    const tint=dye(hair.base,hair.light,(short?.51:.184)*shade);
    const dark=short?hair.return:hair.edge;
    const colour=dye(tint,dark,smooth(.353,.592,v+grain*.39));
    return {p:[width,y,depth],c:colour,art:[.29,0,.082]};
  },false,true);
  for(const side of [-1,1]){
    if(short){
      lock(head,reflect([[4.404,-1.65,1.232,.04],[4.365,-3.807,1.412,.354,.339],
        [4.047,-5.318,1.913,.742,.519],[3.704,-6.255,2.785,.873,.618],
        [3.072,-7.103,3.524,.483,.393],[2.802,-7.407,3.847,.056]],side),
        hair,{axis:[side,.052,.258]});
      continue;
    }
    lock(head,reflect([[4.38,-1.32,1.026,.06],[4.421,-3.476,1.53,.485,.45],
      [4.19,-4.812,1.749,.989,.692],[3.995,-5.716,2.318,1.23,.877],
      [3.693,-6.476,3.334,.978,.862],[3.236,-7.11,3.237,.035]],side),
      hair,{axis:[side,.1,.23]});
  }
}

function horseshoe(head:Sculpt){
  for(const s of [-1,1]){
    const clump=(path:Knot[],thin=false)=>lock(head,reflect(path,s),pewter,
      {axis:[s*.319,.04,1],thin,part:.42,twist:.159});
    clump([[4.318,-1.158,1.496,.018],[4.206,-2.641,1.621,.436,.347],
      [4.223,-4.237,1.793,.836,.759],[3.959,-5.476,2.418,1.129,.854],
      [3.457,-6.211,3.813,.991,.694],[2.491,-6.514,4.727,.699,.43],[2.063,-6.633,4.484,.018]]);
    clump([[-.102,-4.47,5.721,.334,.286],[.578,-4.606,5.798,.557,.569],
      [1.431,-4.891,5.698,.696,.695],[2.196,-5.467,5.262,.704,.653],
      [2.468,-6.069,5.043,.64,.523],[2.514,-6.672,4.847,.613,.53],
      [2.392,-7.12,4.476,.467,.39],[2.134,-7.355,4.262,.054]]);
    clump([[.177,-4.521,5.887,.057],[.94,-4.597,5.99,.33,.36],
      [1.936,-4.968,5.588,.49,.35],[2.773,-5.288,4.877,.377,.356],
      [3.426,-5.181,4.046,.218,.249],[3.948,-4.627,3.445,.012]]);
    clump([[1.061,-4.671,5.737,.023],[1.94,-5.187,5.5,.359,.313],
      [2.704,-5.719,5.029,.443,.298],[3.124,-5.84,4.626,.31,.234],
      [3.684,-5.671,4.342,.011]],true);
    clump([[1.527,-5.109,5.604,.056],[2.069,-5.73,5.57,.359,.263],
      [2.496,-6.201,5.36,.338,.26],[2.814,-6.583,5.014,.281,.198],
      [2.669,-7.139,4.549,.013]],true);
  }
}

// Each half is a solid sweep. The lower return, outer hook and parted
// root change together so the curl reads edge-on as well as from front.
const curls:Partial<Record<NonNullable<Portrait['beard']>,{colour:typeof coal,path:Knot[]}>>={
  fine:{colour:coal,path:[
    [-.04,-4.98,5.54,.049],[.45,-5.01,5.43,.121,.15],[1.12,-5.12,5.27,.108,.154],[1.72,-5.27,4.99,.012],
  ]},
  brush:{colour:walnut,path:[
    [-.04,-4.51,5.56,.24,.22],[.55,-4.61,5.65,.42,.47],[1.33,-4.77,5.46,.435,.459],
    [2.04,-4.96,5.18,.38,.32],[2.28,-5.12,5.03,.237,.18],[2.35,-5.28,4.96,.03],
  ]},
  pencil:{colour:coal,path:[
    [-.038,-4.917,5.585,.033],[.583,-4.969,5.487,.199,.161],[1.285,-5.142,5.151,.18,.135],
    [1.997,-5.291,4.743,.128,.107],[2.369,-5.238,4.453,.097,.086],
    [2.669,-4.934,4.361,.079,.063],[2.569,-4.627,4.269,.007],
  ]},
  handlebar:{colour:walnut,path:[
    [-.063,-4.409,5.568,.241,.284],[.738,-4.669,5.826,.716,.736],[1.72,-5.017,5.798,.878,.76],
    [2.752,-5.414,5.482,.688,.618],[3.656,-5.563,4.887,.509,.411],
    [4.563,-5.416,4.792,.367,.346],[5.022,-4.944,4.907,.224,.212],
    [4.979,-4.413,4.988,.123,.11],[4.695,-4.107,4.959,.013],
  ]},
  blonde:{colour:flax,path:[
    [-.064,-4.213,5.64,.071],[.635,-4.346,5.742,.422,.412],[1.392,-4.593,5.518,.486,.448],
    [2.257,-4.802,5.264,.427,.363],[2.993,-4.686,4.878,.314,.309],
    [3.407,-4.234,4.636,.227,.19],[3.272,-3.657,4.722,.137,.121],
    [2.952,-3.513,4.876,.009],
  ]},
  walrus:{colour:ash,path:[
    [-.07,-4.078,5.926,.217,.343],[.839,-4.262,6.057,.577,.638],[1.759,-4.468,5.859,.674,.656],
    [2.697,-4.691,5.327,.539,.545],[3.581,-4.587,4.792,.354,.346],
    [3.937,-4.139,4.631,.241,.198],[3.779,-3.737,4.754,.087,.075],
    [3.438,-3.697,4.841,.015],
  ]},
  sweep:{colour:auburn,path:[
    [-.033,-4.437,5.764,.102,.138],[.771,-4.663,5.7,.424,.447],[1.599,-4.851,5.466,.453,.429],
    [2.639,-5.018,5.176,.331,.337],[3.292,-4.966,4.785,.226,.257],
    [3.802,-4.636,4.674,.206,.159],[3.79,-4.174,4.641,.103,.094],
    [3.442,-3.96,4.569,.011],
  ]},
  ginger:{colour:ginger,path:[
    [-.046,-4.302,5.739,.089,.183],[.732,-4.46,5.898,.434,.466],[1.539,-4.664,5.792,.492,.484],
    [2.518,-4.871,5.478,.421,.396],[3.469,-4.966,5.101,.303,.348],
    [4.121,-4.686,5.018,.195,.225],[4.344,-4.091,5.104,.127,.137],
    [4.099,-3.654,5.153,.082,.081],[3.736,-3.626,5.117,.015],
  ]},
};

export function beard(head:Sculpt,form:Form,fit:Portrait){
  if(!fit.beard)return;
  if(fit.beard==='box'||fit.beard==='frame'||fit.beard==='ginger'||fit.beard==='strap')fullBeard(head,form,fit);
  if(fit.beard==='chops')horseshoe(head);
  const curl=curls[fit.beard];
  if(curl)for(const s of [-1,1]){
    const {colour,path}=curl;
    lock(head,reflect(path,s),colour,{axis:[.18*s,.07,1],part:.458,twist:.115*s,light:[.31,.086]});
    if(fit.beard==='pencil'||fit.beard==='fine')continue;
    for(let i=0;i<3;i++){
      const offset=(i-1)*.433;
      const whisker=path.map(([x,y,z,w,d=w],j):Knot=>{
        const hi=Math.sin(Math.PI*j/(path.length-1));
        return [x,y+offset*w,z+d*(.759-.233*offset*offset),w*.297*hi,d*.213*hi];
      });
      lock(head,reflect(whisker,s),colour,{axis:[.117*s,.041,1],thin:true,part:.302+.171*i,edge:.34});
    }
  }
}

type Place=(key:Mouth,t:number,edge:number,rise?:number,push?:number)=>Point;
export function moustache(head:Sculpt,form:Form,fit:Portrait,keys:Mouth[],place:Place){
  if(fit.beard!=='box'&&fit.beard!=='frame')return;
  const square=fit.beard==='frame',width=square?1.949:1.119;
  for(const s of [-1,1]){
    // Fit the upper lip on all three keys. The descending points merge
    // into the static growth below the raised corners of Mack's grin.
    const paths=keys.map(key=>{
      const hair=(t:number,h:number)=>{
        const [x,y]=place(key,t*s,0);
        return [s*x,y+.061,y+.061+h*width,0];
      };
      const [x,y]=hair(.979,0);
      if(square)return [hair(-.026,.207),hair(.321,.286),hair(.653,.312),hair(.886,.307),
        [x+.156,y+.032,y+.295,.368],[x+.19,y-.243,y-.122,.731],
        [x+.153,y-.452,y-.347,.889],[x+.136,-6.148,-6.301,.97],[x+.033,-6.704,-6.634,.93]];
      return [hair(-.026,.161),hair(.321,.286),hair(.653,.312),hair(.886,.307),
        [x+.115,y-.032,y+.248,.296],[x+.087,y-.29,y-.184,.473],
        [x-.054,y-.611,y-.672,.55],[x-.161,-5.916,-6.089,.577],[x-.164,-6.646,-6.643,.431]];
    });
    head.grid(42,9,(u,v)=>{
      const grain=.109*Math.sin(29*v-8*u+s)+.086*Math.cos(117*u+.566*v);
      const c=dye(coal.return,coal.light,.166+.447*v+grain);
      const at=(key:number)=>{
        const [x,y,high,out]=curve(paths[key],u);
        return form.at(.122+.19*Math.sin(v*Math.PI))(s*(x+out*v),mix(y,high,v)+grain*.046);
      };
      return {p:at(0),c,art:[.481,0,.077],morph:{focus:{p:at(1)},effort:{p:at(2)}}};
    },false,s<0);
  }
}
