import { add, clamp, lerp, mix, tau, unit, type Point } from './mesh';
import { Sculpt, dye, gold, line, rgb, section, skinTone, smooth, type Tint } from './sculpt';

// Height, half-width at the jaw or temple, projection of the front and nape.
// The chin sits ahead of the throat. Fitting one scaled ellipsoid would expose
// too broad a jaw below the eyes, especially on the near side of a turn.
const valSections=[
  [-7.11,.009,4.532,4.491],[-7.02,.286,4.668,4.092],[-6.84,.664,4.754,3.431],
  [-6.43,1.392,4.852,2.091],[-6.035,2.053,4.946,.672],[-5.66,2.63,5.052,-.569],
  [-5.38,2.94,5.182,-1.54],[-5.22,3.063,5.233,-2.06],[-4.94,3.24,5.244,-2.89],
  [-4.15,3.61,5.149,-4.48],[-3.3,3.94,5.17,-5.31],
  [-2.18,4.21,5.17,-5.96],[-1.2,4.5,5.22,-6.16],[.23,4.74,5.36,-6.23],
  [1.62,4.79,5.26,-6.13],[3.04,4.44,4.75,-5.77],[4.58,3.93,3.76,-4.93],
  [5.57,3.06,2.54,-3.74],[6.27,1.99,1.28,-2.45],[6.62,.02,-.38,-.42]
];
const daniSections=[
  [-7.4,.012,4.01,3.97],[-7.32,.35,4.17,3.55],[-7.06,.83,4.29,2.81],
  [-6.63,1.56,4.42,1.71],[-6,2.41,4.65,.14],[-5.41,3.07,4.9,-1.56],
  [-4.91,3.33,5,-3.19],[-4.14,3.67,5.09,-4.58],[-3.12,4.06,5.16,-5.47],
  [-2.08,4.42,5.14,-5.93],[-1.1,4.7,5.21,-6.15],[.29,4.91,5.33,-6.22],
  [1.9,4.98,5.16,-6.1],[3.24,4.67,4.64,-5.63],[4.65,4.08,3.6,-4.84],
  [5.64,3.22,2.51,-3.66],[6.36,1.98,1.15,-2.31],[6.69,.02,-.31,-.36]
];
const bell=(x:number)=>Math.exp(-x*x);
// The drawn eyelid crosses a fairly shallow orbital plane. A round cranium
// alone foreshortens the far eye into a thin line as early as 40 degrees.
function contour(c:number,y:number) {
  if(c<=0)return c;
  const eye=bell((y+2.09)/1.24)*smooth(.12,.44,c);
  return c**(.646-.372*eye);
}
export function faceForm(dani:boolean,person?:'camille'|'mina'|'soraia') {
  const base=dani?daniSections:valSections;
  // Register the jaw in the same space as the lid and lip surfaces. Keep
  // the temple, nape, ear seat and hairline fixed above the cheek.
  const cuts=!person?base:base.map(([y,w,f,b])=>{
    const jaw=smooth(-2.06,-6.35,y),cheek=bell((y+3.5)/1.54);
    const width=person==='mina'?1+.041*cheek-.049*jaw:
      person==='camille'?1-.065*jaw-.008*cheek:1-.081*jaw-.047*cheek;
    const chin=person==='mina'?.11:person==='camille'?-.27:.055;
    const forward=(person==='soraia'?.38:person==='mina'?-.115:-.092)*jaw;
    return [y+chin*jaw,w*width,f+forward,b+forward*jaw];
  });
  const planes=(x:number,y:number)=>{
    const u=Math.abs(x),nose=y+(dani?3.66:3.88);
    const ridge=(dani?.77:.795)*Math.max(0,1-Math.abs(nose)/(nose<0?.78:1.31));
    const bridge=ridge*Math.exp(-u/(.274+Math.max(0,nose)*.12))+.166*bell(u/.54)*bell((nose-.23)/1.29);
    const socket=smooth(.56,3.29,u)*bell((y+2.17)/1.04);
    const cheek=bell((u-2.53)/1.41)*bell((y+3.57)/.81);
    const brow=bell((u-2.07)/1.69)*bell((y+1.03)/.61);
    const lip=(dani?1:.209)*(.044*bell((y+5.11)/.17)+.053*bell((y+5.88)/.21)-.062*bell((y+6.13)/.21))*bell(u/1.08);
    const mouthTurn=smooth(.34,1.91,u)*bell((y+5.52)/1.01);
    // Round the oral commissure into the cheek. The mouth strokes and
    // their expression targets all project to this same curved surface.
    const crease=dani?0:.17*bell((u-1.52)/.58)*bell((y+5.24)/.49);
    const orbit=dani?0:(.359*smooth(.04,1.25,u)+.075*smooth(1.54,2.95,u)+.715*smooth(2.79,4.11,u))*bell((y+2.05)/1.63);
    return bridge+lip-orbit-.142*socket+.122*cheek+.062*brow-(dani?.191:.374)*mouthTurn-crease;
  };
  const z=(x:number,y:number)=>{
    const [,width,f,b]=section(cuts,y);
    const c=Math.sqrt(Math.max(0,1-(x/width)**2));
    return (b+f)*.5+(f-b)*.5*contour(c,y)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}
export type Form = ReturnType<typeof faceForm>;

export function sculptFace(head:Sculpt,dani:boolean,skin:string,form:Form,guest=false) {
  const root=rgb(skin),deep=guest&&root[0]<.54,burn=deep?'#662F29':dani?'#DB7158':'#EE876F';
  const high=dye(root,'#FFF4EA',deep?.024:.09);
  // Concentrate rows at the lip, nose and orbital landmarks. A denser strip
  // along the centre of the face preserves the small angled nasal ridge.
  const rows=108;
  head.grid(140,rows,(u,_v,_i,j)=>{
    const y=j<=84?mix(form.cuts[0][0],.5,j/84):mix(.5,form.cuts[form.cuts.length-1][0],(j-84)/(rows-84));
    const [,w,f,b]=section(form.cuts,y);
    const radians=(u-.5)*tau,a=radians-.54*Math.sin(radians);
    const x=w*Math.sin(a),ax=Math.abs(x),c=Math.cos(a);
    const h=contour(c,y);
    const z=(b+f)*.5+(f-b)*.5*h+form.planes(x,y)*smooth(.06,.4,c);
    const blush=(dani?.171:.351)*bell((ax-2.62)/1.05)*bell((y+3.36)/.55);
    const aroundEye=.35*bell((ax-2.2)/1.62)*bell((y+1.67)/.96);
    const underside=.44*smooth(.3,-.52,c);
    const shadow=clamp((blush+aroundEye)*smooth(0,.42,c)+underside+.22*smooth(.2,2,y));
    const lower=smooth(-4.74,-6.89,y)*smooth(.06,.72,c);
    const tone=dye(lerp(root,high,Math.max(0,c)),burn,shadow*(1-.37*lower));
    const throat=dani?smooth(-.29,-.93,c)*smooth(-4.35,-5.61,y)*(
      .906*bell((z+.841)/1.154)+.438*bell((z+.713)/2.352)-.045*bell((z-2.74)/.79)):0;
    return {p:[x,y-throat,z],c:tone,art:lower>0?[.19+.205*lower,1,0]:skinTone};
  },true);
  const ny=dani?-3.66:-3.88;
  // The nose highlight wraps across the tip. The return plane is warmer.
  head.grid(8,14,(u,v)=>{
    const k=Math.sin(Math.PI*v),x=.015+k*(.035+.29*u), y=ny-.55+v*1.24;
    return {p:form.at(.02)(x,y),c:dye(dani?'#BD614B':'#CE826B',skin,(dani?.14:.43)+(dani?.78:.55)*u),art:[.65,1,0]};
  });
  if(dani){
    head.stroke([[.025,ny+.68,0],[.014,ny+.23,.019],[.026,ny-.07,.033],[.036,ny-.4,.022],[.025,ny-.63,0]],
      form.at(.037),'#904C43');
    head.stroke([[-.09,ny+.48,.001],[-.111,ny+.259,.029],[-.133,ny+.134,.037],[-.117,ny+.024,.001]],
      form.at(.028),'#FFE7CF');
  }else{
    // Break the line where the tip catches light in a three-quarter turn.
    head.stroke([[.024,ny+.566,.001],[.018,ny+.264,.021],[.025,ny+.091,.002]],form.at(.039),'#974C41');
    head.stroke([[.019,ny-.052,.001],[.041,ny-.181,.023],[.092,ny-.336,.001]],form.at(.042),'#7A393B');
    head.stroke([[-.068,ny+.392,.001],[-.084,ny+.266,.028],[-.108,ny+.159,.037],[-.098,ny+.052,.001]],
      form.at(.027),'#FFF2DE');
  }
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) {
      const x=(2.03+i*.235)*s, y=-3.34-.045*Math.sin(i*.84);
      head.stroke([[x-.108,y-.132,.001],[x,y,dani?.012:.015],[x+.108,y+.13,.001]],form.at(.024),deep?'#AD5740':dani?'#F3BAA3':'#EE9F89',[.75,1,0]);
    }
    head.disc(2.99*s,-3.13,.115,.036,form.at(.019),'#FFE1C8');
    ear(head,s,dani,skin,guest);
  }
}

function ear(head:Sculpt,side:number,dani:boolean,skin:Tint,guest:boolean) {
  const base=dani?4.42:4.395;
  const surface=(out:number)=>(a:number,b:number):Point=>{
    const x=a+.21*b;
    return [side*(base+.68*x+.81*out),1.09*b-2.84,(dani?.94:.074)-.99*x+.63*out];
  };
  if(dani){
    const point=(a:number,b:number)=>{
      const r=Math.sqrt((a/1.05)**2+(b/1.34)**2);
      return .345*Math.sqrt(Math.max(.001,1-r*r))+.14*bell((r-.8)/.146)-.16*bell((r-.28)/.38);
    };
    head.grid(40,24,(u,v)=>{
      const r=Math.cos((v-.5)*Math.PI),x=Math.sin(u*tau)*r*1.05,y=Math.cos(u*tau)*r*1.34;
      const d=v>.5?-Math.sin((v-.5)*Math.PI)*.43:point(x,y);
      const tint=dye('#A44036',skin,smooth(.15,.71,r));
      return {p:surface(d)(x,y),c:dye(tint,'#FFE4CC',.27*bell((r-.8)/.15)),art:skinTone};
    },true,side<0);
    const inside=(x:number,y:number)=>surface(point(x,y)+.025)(x,y);
    head.stroke([[-.71,.18,.005],[-.43,.75,.032],[.14,.89,.038],[.58,.53,.028],[.67,.1,.006]],inside,'#7B342D');
    head.stroke([[-.63,.19,.012],[-.18,.29,.031],[.21,-.06,.036],[.11,-.49,.025],[-.26,-.71,.001]],inside,'#6B302B');
    head.stroke([[.13,.68,.006],[.43,.51,.047],[.68,.13,.057],[.51,-.42,.007]],inside,'#FFE1C9');
    head.stroke([[-.29,.4,.01],[.15,.31,.065],[.38,.17,.005]],inside,dye(skin,'#FFF1E0',.23));
    return;
  }
  valEar(head,side,skin);
  if(guest)return;
  const stud=surface(.492)(.361,-1.05);
  head.oval(stud,[.14,.19,.13],'#613027',[.53,0,0],12,8);
  head.oval(add(stud,[0,.014,.07]),[.09,.163,.115],gold,[.67,0,.45],12,8);
  const center=add(stud,[.218*side,-1.033,-.091]);
  const hoop=(t:number):Point=>add(center,[.247*Math.sin(t)-.218*side*Math.cos(t),.947*Math.cos(t),-.34*side*Math.sin(t)+.07*(1-Math.cos(t))]);
  head.grid(10,44,(u,v)=>{
    const a=v*tau,d=u*tau,n=unit([Math.cos(d)*Math.sin(a),Math.cos(d)*Math.cos(a),Math.sin(d)]);
    const gain=.25+.75*(1-smooth(.27,.9,-Math.cos(d)));
    return {p:add(hoop(a),[.082*n[0],.082*n[1],.082*n[2]]),n,c:dye('#753020',gold,gain),art:[.65,0,.91]};
  },true);
  for(const a of [.4,3.29]) {
    head.tube([[...add(hoop(a),[0,0,.07]),.003],
      [...add(hoop(a+.21),[0,0,.07]),.021],[...add(hoop(a+.45),[0,0,.07]),.001]],'#FFF7EE',line,undefined,3,5);
  }
}


// Keep the stud fixed in the lobe. The upper ear sweeps back from it and
// the inner ridge divides the shaded bowl from the curled outer rim.
function valEar(head:Sculpt,side:number,skin:Tint) {
  const radius=(a:number,b:number)=>Math.hypot(a/1.05,b/1.34);
  const fold=(a:number,b:number)=>bell((a+.575+.117*Math.sin(6*b))/.162)*bell((b+.17)/.32);
  const bowl=(a:number,b:number)=>bell((a+.264+.17*b)/.362)*bell((b+.183)/.467);
  const point=(a:number,b:number)=>{
    const r=radius(a,b);
    return .32*Math.sqrt(Math.max(0,1-r*r))+.132*bell((r-.826)/.139)
      +.121*bell((r-.51)/.113)*smooth(-.38,.28,a)-.136*bowl(a,b)+.116*fold(a,b)
      +.099*bell((b+1.021)/.21)*bell((a-.25)/.46)-.078*bell((b-.604)/.235);
  };
  const map=(a:number,b:number,d:number):Point=>{
    const x=a*(.955-.32*smooth(.18,1.08,-b))+.111*b+.172*Math.max(0,b);
    return [side*(4.395+.68*x+.81*d),1.09*b-2.84+.141*Math.max(0,b),.074-.99*x+.63*d];
  };
  head.grid(68,40,(u,v)=>{
    const h=(v-.5)*Math.PI,r=Math.cos(h),a=Math.sin(u*tau)*r*1.05,b=Math.cos(u*tau)*r*1.34;
    const d=v>.5?-Math.sin(h)*.43:point(a,b);
    const outer=smooth(.6,.79,r);
    const pool=.58*bowl(a,b)+.45*bell((b-.572)/.467);
    const tint=dye(skin,'#A55347',(1-outer)*(.29+pool));
    const canal=dye(tint,'#863A32',.78*bell((a+.205)/.247)*bell((b+.084)/.286));
    const c=dye(canal,'#FFF4E4',.33*bell((r-.855)/.155)+.38*fold(a,b));
    return {p:map(a,b,d),c,art:skinTone};
  },true,side<0);
  const ink=(a:number,b:number)=>map(a,b,point(a,b)+.024);
  const deep='#59222A',rim='#8A4036';
  head.stroke([[-.598,.044,.007],[-.52,.452,.032],[-.19,.824,.045],[.179,.924,.039],
    [.486,.797,.025],[.666,.474,.017],[.706,.27,.003]],ink,deep);
  head.stroke([[.718,.558,.002],[.762,.24,.021],[.727,-.19,.028],[.516,-.515,.026],
    [.147,-.725,.031],[-.074,-.772,.021],[-.402,-.811,.003]],ink,rim);
  head.stroke([[-.458,.571,.023],[-.255,.50,.031],[.067,.482,.01],[.309,.346,.001]],ink,rim);
  head.stroke([[-.59,.076,.014],[-.435,.216,.042],[-.153,.281,.038],[.074,.199,.029],
    [.22,-.035,.037],[.166,-.284,.026],[.014,-.47,.016],[-.206,-.572,.001]],ink,deep);
  head.stroke([[-.571,.083,.036],[-.432,-.061,.023],[-.392,-.193,.031],
    [-.495,-.362,.035],[-.504,-.551,.029],[-.353,-.769,.002]],ink,deep);
  head.stroke([[.28,.38,.001],[.104,.353,.023],[-.114,.36,.032],[-.283,.334,.003]],ink,'#FFEBD6');
  head.stroke([[-.069,1.086,.004],[.218,1.125,.035],[.416,.97,.011]],ink,'#FFF7EE');
  head.stroke([[.849,.413,.003],[.868,.148,.041],[.807,-.224,.032],[.536,-.632,.001]],ink,'#FFE9D2');
  head.stroke([[-.617,.045,.006],[-.53,-.116,.043],[-.52,-.22,.03],[-.61,-.342,.006]],ink,'#FFF2DE');
}
