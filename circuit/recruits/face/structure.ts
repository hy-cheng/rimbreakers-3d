import { mix, tau, type Point } from '../../../toon/heads/mesh';
import { faceForm, type Form } from '../../../toon/heads/portrait';
import { dye, rgb, section, skinTone, smooth, type Brush, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Portrait } from './portraits';
import { growth } from './whiskers';

const bell=(x:number)=>Math.exp(-x*x);
const vault=faceForm(false).cuts.filter(([y])=>y>=-1.2);

function contour(c:number,y:number,bare:Portrait['bare']){
  if(c<=0)return c;
  const lens=bell((y+2.08)/1.28)*smooth(.119,.447,c);
  return c**(.646-.352*lens+(bare?.354*smooth(.4,4.29,y):0));
}

// Uncovered domes have a continuous tangent all the way to the crown.
// Keep the straight temple of Brick's deeper skull and the slightly
// lower crown of Atlas independent of their jaw shapes.
function crown(bare:Portrait['bare']){
  if(!bare)return vault;
  const round=bare==='round';
  const shoulder=round?1.294:1.03,top=round?6.197:5.831;
  const dome=Array.from({length:18},(_,i)=>{
    const t=Math.PI*.5*i/17,r=Math.cos(t),h=Math.sin(t);
    const w=(round?4.808:4.862)*r**(round?1.014:.929);
    const centre=-.43-(round?.287:.196)*h;
    return [mix(shoulder,top,h),Math.max(.013,w),centre+5.773*r,centre-5.773*r];
  });
  return [vault[0],vault[1],...dome];
}

// Each horizontal ring runs from the chin's front shelf to the throat.
// Above the cheek the cap, nape and ear seats use the shared hair fit.
function structure(fit:Portrait):Form {
  const {jaw:[cheek,jaw,chin,floor,depth,relief],nose:[tip,reach,bridge,wing],age=0}=fit;
  const corners=smooth(.75,2.35,chin);
  const cuts=[
    [floor,.009,depth-.267,depth-.289],
    [floor+.082,chin*mix(.56,.81,corners),depth-.085,depth-.96-.55*corners],
    [floor+.25,chin,depth,depth-1.63-1.01*corners],
    [mix(floor,-5.38,.362),mix(chin,jaw,.316+.115*corners),depth+.036,1.95-.94*corners],
    [mix(floor,-5.38,.605),mix(chin,jaw,.636+.127*corners),mix(depth,5.083,.42),.54-.88*corners],
    [-5.74,mix(chin,jaw,.881),mix(depth,5.18,.82),-.67],
    [-5.38,jaw,5.19,-1.54],[-4.94,mix(jaw,cheek,.263),5.211,-2.89],
    [-4.15,mix(jaw,cheek,.678),5.143,-4.48],[-3.3,cheek,5.17,-5.31],
    [-2.18,mix(cheek,4.5,.494),5.17,-5.96],...crown(fit.bare)
  ];
  if(fit.beard==='chops'){
    // The Chief's horseshoe curves around the outside of a protruding,
    // rounded chin. Recede beneath his mouth before turning outward.
    cuts.splice(0,6,[floor,.009,4.506,4.473],[-8.024,1.321,5.343,2.512],
      [-7.769,2.174,6.038,1.548],[-7.38,2.976,6.318,.728],
      [-6.941,3.69,6.337,.213],[-6.481,4.008,5.992,-.232],
      [-6.179,4.187,5.621,-.529],[-5.856,4.326,5.338,-.743]);
  }
  const jowls=fit.beard==='walrus';
  if(jowls){
    cuts.splice(0,6,[floor,.009,2.023,1.99],[-8.443,1.227,3.063,1.281],
      [-8.112,2.439,4.082,.39],[-7.685,3.257,4.596,-.148],[-7.37,3.679,4.606,-.421],
      [-7.014,3.975,4.997,-.682],[-6.641,4.276,5.169,-.894],[-6.03,4.542,5.197,-1.191]);
  }
  const planes=(x:number,y:number)=>{
    const a=Math.abs(x),h=y-tip;
    const broad=smooth(.342,.93,wing);
    const point=Math.max(0,1-Math.abs(h)/(h<0?.725:1.53))*Math.exp(-a/(bridge+.12*Math.max(0,h)));
    const bulb=.819*bell(a/(wing*.911))*bell((h-.06)/.536);
    const ridge=(.181+.387*broad)*bell(a/(bridge+.173))*bell((h-.64)/1.096);
    const ala=(.059+.416*broad)*bell((a-wing*.857)/(.22+.212*broad))*bell((h+.162)/.278);
    const dome=(a/(wing*.858))**2+(h/.802)**2;
    const button=(1-.417*dome)*smooth(1.438,.483,dome);
    const nose=jowls?reach*button+ridge*.514+ala*1.365:reach*mix(point,bulb,broad)+ridge+ala;
    const sockets=(.346*smooth(.07,1.232,a)+.571*smooth(2.71,4.12,a))*bell((y+2.057)/1.31);
    const brow=(.041+.363*relief)*bell((a-1.94)/1.416)*bell((y+1.054)/.473);
    const bone=jowls?.667*bell((a-2.67)/1.507)*bell((y+3.694)/.993)
      :(.128+.431*relief)*bell((a-2.54)/1.221)*bell((y+3.427)/.701);
    const hollow=(.041+.284*relief)*bell((a-2.727)/.844)*bell((y+4.74)/.891);
    const fold=.23*age*bell((a-1.46+.574*(y+4.39))/.281)*bell((y+4.84)/.802);
    const lip=.073*bell(a/1.113)*(bell((y+5.17)/.227)-bell((y+5.991)/.16));
    const turn=.268*smooth(.38,1.88,a)*bell((y+5.31)/.958);
    const shelf=jowls?.347*bell(a/2.183)*bell((y+6.714)/.561)
      :(.056+.223*corners)*bell(a/(1.26+.908*corners))*bell((y-floor-.783)/.611);
    return nose+brow+bone+lip+shelf-sockets-hollow-fold-turn;
  };
  const z=(x:number,y:number)=>{
    const [,w,f,b]=section(cuts,y),c=Math.sqrt(Math.max(0,1-(x/w)**2));
    return (f+b)*.5+(f-b)*.5*contour(c,y,fit.bare)+planes(x,y)*smooth(.06,.4,c);
  };
  const at=(push:number)=>(x:number,y:number):Point=>[x,y,z(x,y)+push];
  return {cuts,planes,z,at};
}

function ear(head:Sculpt,skin:string,side:number,fit:Portrait){
  const fold=(x:number,y:number)=>bell((x+.52-.152*Math.sin(6*y))/.173)*bell((y+.17)/.323);
  const cup=(x:number,y:number)=>bell((x+.188+.127*y)/.379)*bell((y+.12)/.406);
  const height=(x:number,y:number)=>{
    const r=Math.hypot(x,y);
    return .328*Math.sqrt(Math.max(0,1-r*r))+.157*bell((r-.821)/.128)
      +.117*fold(x,y)+.078*bell((r-.507)/.108)*smooth(-.25,.24,x)
      +.079*bell((y+.796)/.211)-.148*cup(x,y);
  };
  const broad=fit.jaw[5],sweep=fit.brow[3]*.38,size=fit.ears??1;
  function seat(x:number,y:number,d:number):Point {
    const turn=x*(1.025-.296*smooth(-.016,-.95,y))+(.211+sweep)*y;
    const spread=size-1;
    return [side*(4.4+.638*turn*size+.817*d+.103*broad+spread*.91),
      -2.851+y*(1.36+.179*broad+.311*spread),.221-1.091*turn+.664*d+spread*.43];
  }
  const deep=dye(skin,'#391321',.803),shadow=dye(skin,'#651F24',.563);
  const light=dye(skin,'#FFF2DD',.316);
  head.grid(46,32,(u,v)=>{
    const a=tau*u,b=(v-.5)*Math.PI,r=Math.cos(b);
    const x=r*Math.sin(a),y=r*Math.cos(a),d=v>.5?-.416*Math.sin(b):height(x,y);
    const hollow=dye(skin,deep,(.13+.652*cup(x,y))*(1-smooth(.603,.79,r)));
    const c=dye(hollow,light,.43*bell((r-.831)/.089)+.536*fold(x,y));
    return {p:seat(x,y,d),c,art:skinTone};
  },true,side<0);
  const draw=(path:Brush[],c:Tint)=>{
    head.stroke(path.map(([x,y,r])=>[x*side,y,r]),(x,y)=>seat(side*x,y,height(side*x,y)+.044),c);
  };
  draw([[-.628,.084,.002],[-.576,.447,.038],[-.229,.692,.047],[.213,.711,.04],[.571,.54,.029],[.735,.24,.003]],deep);
  draw([[.703,.422,.002],[.738,-.07,.027],[.477,-.492,.029],[.092,-.683,.002]],shadow);
  draw([[-.569,.107,.007],[-.293,.228,.054],[.083,.126,.065],[.132,-.147,.042],[-.053,-.364,.003]],deep);
  draw([[-.523,.489,.003],[-.302,.395,.029],[.023,.353,.003]],shadow);
  draw([[.446,.431,.001],[.263,.323,.052],[.197,.044,.053],[.244,-.181,.003]],light);
  draw([[-.51,.034,.002],[-.384,-.102,.049],[-.402,-.196,.002]],light);
  draw([[.012,.861,.002],[.416,.774,.038],[.729,.534,.001]],light);
}

export function complexion(head:Sculpt,skin:string,fit:Portrait){
  const form=structure(fit),{jaw:[,,,floor,,relief],finish:[flush],nose:[tip,,,wing]}=fit;
  const deep=rgb(skin)[0]<.49;
  const blush=dye(skin,deep?'#842728':'#DF5C52',.569);
  const shadow=dye(skin,'#491627',.712),bright=dye(skin,'#FFF1E2',deep?.137:.356);
  const root=dye(skin,'#5B1F28',.27);
  const top=form.cuts[form.cuts.length-1][0];
  const rows=Array.from({length:117},(_,j)=>{
    const y=j<=88?mix(floor,.452,j/88):mix(.452,top,Math.sin(Math.PI*(j-88)/56));
    return section(form.cuts,y);
  });
  // Concentrate samples over the nose and socket. Project ink and
  // expression targets using exactly the same radial section.
  head.grid(144,116,(u,_v,i,j)=>{
    const [y,w,f,b]=rows[j];
    const q=(u-.5)*tau,a=q-.539*Math.sin(q),c=Math.cos(a);
    const x=w*Math.sin(a),ax=Math.abs(x);
    const z=(b+f)*.5+(f-b)*.5*contour(c,y,fit.bare)+form.planes(x,y)*smooth(.06,.4,c);
    const front=smooth(.036,.585,c);
    const cheek=bell((ax-2.71)/1.158)*bell((y+3.33)/.648);
    const socket=bell((ax-2.187)/1.637)*bell((y+1.707)/.772);
    const hollow=bell((ax-2.991)/.851)*bell((y+4.61-.336*(ax-2.956))/.827);
    const nostril=bell(ax/(wing+.223))*bell((y-tip+.328)/.23);
    const turn=dye(skin,root,.844*smooth(.454,-.406,c)*smooth(.54,-1.171,y));
    const warm=dye(turn,blush,flush*cheek*front);
    const depth=.281*socket+.413*relief*hollow+.466*nostril;
    const hit=.302*bell((y+3.137)/.273)*bell((ax-2.846)/.68)+.238*bell((y-floor-.8)/.392)*bell(ax/1.361);
    let colour=dye(dye(warm,shadow,depth*front),bright,hit*front);
    if(fit.expressionBias!==undefined){
      // Temple and cheek planes turn toward the ear. The moving fringe
      // mask handles hairline shadows separately.
      const plane=smooth(3.08,3.54,ax-.31*(y+3.29))*smooth(-6.4,-4.85,y);
      const orbit=socket*smooth(-2.06,-1.24,y);
      const planeLight=bell((ax-2.71)/.49)*bell((y+3.31-.22*(ax-2.71))/.114);
      colour=dye(colour,deep?'#431C2B':'#9D4948',front*(.32*plane+.28*orbit+.17*hollow));
      colour=dye(colour,bright,front*(.43*planeLight+.19*bell((ax-3.36)/.34)*bell((y+4.7)/.42)));
    }
    const lower=smooth(-4.74,-6.89,y)*front;
    const p:Point=j===116||!j?[0,y,(b+f)*.5]:[x,y,z];
    if(fit.beard&&y< -1.25)return growth(fit,p,colour,i,j);
    return {p,c:colour,art:lower>0?[.19+.205*lower,1,0]:skinTone};
  },true);
  for(const side of [-1,1])ear(head,skin,side,fit);
  return form;
}
