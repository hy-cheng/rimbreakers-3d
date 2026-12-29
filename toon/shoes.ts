import { CatmullRomCurve3, type Vector3 } from 'three';
import type { Bone, BufferGeometry } from 'three';
import type { Pose } from './rig';
import { pattern } from './fabric';
import { equipment } from './wardrobe';
import { starter, tint, type Body, type Colors, type Side } from './roster';
import { ankleY, Tailor, legJoint, clamp, bell, mix, sculpt, section, smooth, tau, v } from './mesh';
import { linen, merlot } from './trim';
import { gold } from '../2d/ink';

// The two shoes are built on the same ground curve. Measure the same
// support points used to draw the outsole, including both rolled edges.
const soleSteps=48;
const soleZ=(j:number)=>2.85-7.53*Math.cos(j*Math.PI/soleSteps);
const ground=(z:number)=>
  .80*Math.pow(Math.max(0,(-2.91-z)/1.77),2.43)
  +1.29*Math.pow(Math.max(0,(z-7.36)/3.02),2.61)
  +.847*Math.pow(Math.sin(Math.PI*clamp((z+.39)/5.38)),2);
const support=Array.from({length:soleSteps+1},(_,j)=>{
  const z=soleZ(j);
  return [z,ankleY-ground(z)];
});
export function soleHeight(pitch:number):number {
  const c=Math.cos(pitch),s=Math.sin(pitch);
  let height=-Infinity;
  for(const [z,h] of support)height=Math.max(height,h*c+z*s);
  return height;
}

// Skin the cuff and fitted sock with one blend.
export function shoeShinWeight(y:number) { return smooth((y-4.6)/6.7); }

// The fitted skeleton has a hallux joint already parented to each foot.
// Use it across the whole toe box, including the tread and its trim.
export function fitForefoot(g:BufferGeometry,side:Side,b:Body,bones:Bone[],bind:Vector3[]){
  const slot=legJoint(side)+2;
  const index=bones.findIndex(j=>j.name===(side===1?'toe1-1.L':'toe1-1.R'));
  const toe=bones[index],rest=toe.position.clone();
  const lever=bind[index].clone().sub(v(side*b.hip,ankleY,0));
  const {position:p,skinIndex:ids,skinWeight:w}=g.attributes;
  for(let i=0;i<p.count;i++){
    const share=smooth((p.getZ(i)-5.3)/2.06);
    if(!share)continue;
    ids.setZ(i,index);
    w.setXYZ(i,w.getX(i)*(1-share),w.getY(i)*(1-share),share);
  }
  const forward=v(),offset=v();
  return (pose:Pose,originY:number)=>{
    const foot=pose[slot];
    const pitch=Math.asin(clamp(-forward.set(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
    // base.apply restores the toe before each sample. Unload as the sole
    // clears the floor, leaving the airborne toe point intact.
    if(pitch<=0)return;
    const floor=soleHeight(pitch);
    const load=1-smooth((originY+(foot.at.y-floor)*b.unit-.005)/.055);
    if(!load)return;
    const bend=Math.min(.38,.58*pitch)*load;
    const angle=pitch-bend;
    const c=Math.cos(pitch),s=Math.sin(pitch);
    // Keep the ball of the foot fixed along the court. Re-evaluate the
    // rounded outsole at its flatter angle to keep the same clearance.
    const y=soleHeight(angle)-floor;
    const z=7.36*(c-Math.cos(angle))-ankleY*(s-Math.sin(angle));
    toe.quaternion.setFromAxisAngle(forward.set(1,0,0),-bend);
    toe.position.copy(rest).sub(lever).add(offset.copy(lever).applyQuaternion(toe.quaternion));
    toe.position.y+=c*y+s*z;
    toe.position.z+=c*z-s*y;
  };
}

const sample=<T>(n:number,at:(u:number)=>T)=>Array.from({length:n+1},(_,i)=>at(i/n));
const last=sculpt([
  // Construction level, breadth multiplier, front, rear, forefoot fullness.
  [2,1,10.38,-4.68,1],[2.42,.982,10.261,-4.60,1],[2.94,.965,9.922,-4.55,.99],
  [3.40,.955,9.408,-4.5,.98],[3.83,.94,8.49,-4.47,.95],[4.15,.93,7.12,-4.41,.89],
  [4.49,.928,6.24,-4.35,.78],[5.13,.922,5.15,-4.21,.59],[5.79,.93,4.34,-4.05,.36],
  [6.62,.944,3.73,-3.89,.18],[7.57,.957,3.18,-3.68,.05],[8.53,.922,2.94,-3.51,0],
],.12);
const heel=-4.68;
const spread=(z:number)=>2.81+.443*bell(z+1.68,3.1)-.31*bell(z-2.04,1.7)+.95*bell(z-7.06,2.78);
const width=(z:number)=>spread(z)*Math.pow(Math.max(0,1-((z-2.85)/7.53)**2),.335);
const bias=(z:number)=>-.405*smooth((z-2.4)/7.61)+.066*bell(z-.14,2.28);
const plus=[-1,1] as const;
type Ink=string | ((a:number,j:number)=>string);

export function shoe(m:Tailor,b:Body,s:Side,c:Colors) {
  const origin=s*b.hip,val=!!b.jacket;
  const kit=(b.outfit??equipment(b.id)),shoe=kit?.shoe;
  const custom=starter(b.id)||!!shoe,mina=b.id==='mina',amara=b.id==='amara',camille=b.id==='camille';
  const dark=shoe?.[0]??(custom?b.gear!:val?merlot:'#174044');
  const black=custom?tint(dark,'#090D16',.57):val?'#350C22':'#102A31';
  const sole=kit?.outsole??(custom?dark:val?'#B7AFAE':'#1C383C'),tread=shoe?.[2]??(custom?b.accent:val?'#DED7CD':'#285357');
  const groove=custom?black:val?'#60545C':'#10252A',soft=kit?.midsole??(custom?'#F8F6FF':val?'#FFFDF6':'#FFF2DE');
  const leather=shoe?.[1]??(custom?mina?linen:amara?'#12513E':camille?'#393951':'#3354A4':val?'#FFF9F4':'#FFF0D7');
  const shadow=b.mens?tint(soft,black,.46):custom?'#B8B3CE':val?'#C2AFAE':'#D4AB89';
  const flash=shoe?.[2]??(custom?(amara||mina?gold:camille?'#936ACA':'#B52842'):val?'#EC1B20':b.id==='dani'?'#F97913':c.primary);
  const seam=custom?black:val?'#8D1024':'#A33D12',warm=custom?soft:val?'#FF4A36':'#FF9B34';
  const lace=shoe?.[3]??(val||custom?linen:'#FF851B');
  const foot=legJoint(s)+2;
  m.bind=foot;m.panel('shoe');
  function cord(path:Vector3[],r:number,col:string,round=6) {
    m.cord(path,r,col,round);
  }
  const n=soleSteps*2;
  const loop=(fn:(a:number)=>Vector3)=>Array.from({length:n},(_,i)=>fn(tau*i/n));
  const grid=(wide:number,high:number,fn:(u:number,k:number)=>Vector3,ink:Ink)=>{
    m.grid(sample(high,k=>sample(wide,u=>fn(u,k))),ink,false);
  };
  // The sole is a continuous, slightly asymmetric footprint. Heel and
  // forefoot have flat load patches. A narrow waist rises between them.
  const floor=(z:number,u:number,relief=0)=>v(origin+s*bias(z)+u*width(z),ground(z)+relief,z);
  const platform=(z:number)=>{
    const arch=bell(z-2.21,1.99),heelCup=1-smooth((z+.8)/4.8);
    const upturn=Math.pow(clamp((z-7.69)/2.69),1.74);
    return (val?1.61:1.68)+.43*heelCup+(val?.49:.76)*arch+(val?.68:1.1)*upturn;
  };
  m.finishMask=[0,.058,.027,.91];
  const padZ=(k:number)=>soleZ(Math.round(k*soleSteps));
  grid(12,soleSteps,(u,k)=>floor(padZ(k),2*u-1,.062*Math.sin(u*Math.PI)),sole);
  // The traction islands are concentric, like the exposed pads in the lifted
  // catch drawing. Recess the rings to the rubber, with a short centre siping.
  const stamp=(zc:number,l:number,w:number,front:boolean)=>{
    const radial=(a:number,r:number,d:number)=>{
      const z=zc+l*r*Math.cos(a),ux=w*r*Math.sin(a);
      return floor(z,ux,d);
    };
    const edge=(r:number,d:number)=>sample(44,t=>radial(t*tau,r,d)).slice(0,-1);
    const bands=[[.006,.017],[.32,.022],[.355,.042],[.40,.04],[.44,.012],[.72,.014],
      [.765,.042],[.812,.035],[.846,.008],[.96,.006],[1,.036]];
    m.grid(bands.map(([r,d])=>edge(r,d)),(_,j)=>[tread,sole,groove,sole,tread,sole,groove,sole,tread,sole][j]);
    for(const side of plus){
      for(let j=0;j<(front?8:6);j++){
        const a=.35+j*(Math.PI-.7)/(front?7:5);
        const block=(r:number,t:number)=>radial(side*(a+t*.052+.13*(1-r)),r,.0038);
        grid(2,1,(u,k)=>block(mix(.845,.965,u),k-.5),groove);
      }
    }
  };
  stamp(-1.87,2.43,.875,false);stamp(6.84,3.1,.899,true);
  // A shorter inset on the arch leaves the two grips visually separate.
  grid(15,6,(u,k)=>{
    const z=mix(.44,3.94,u)+.14*Math.cos(Math.PI*k);
    return floor(z,(2*k-1)*(.414+.17*Math.cos(u*tau)),.025);
  },val?dark:shadow);
  for(let j=0;j<3;j++)grid(6,1,(u,t)=>floor(1.14+j*.74+.23*Math.abs(2*u-1)+t*.116,(2*u-1)*.34,.004),val?linen:seam);

  const outsole=(a:number,t:number,w:number)=>{
    const z=2.85+7.53*Math.cos(a),h=ground(z),top=platform(z);
    const v0=floor(z,Math.sign(Math.sin(a))*w);
    const nose=Math.pow(clamp((z-7.62)/2.76),2.2);
    const cap=h+(top-h)*(val?.291:.287+.55*nose);
    v0.y=t<.4?mix(h,cap,t/.4):mix(cap,top,(t-.4)/.6);
    return v0;
  };
  const edgeRows=[[0,1],[.065,1.019],[.255,1.035],[.373,1.031],[.394,1.021],[.4,1.017],
    [.433,1.041],[.492,1.046],[.65,1.054],[.85,1.04],[.935,1.036],[.986,1.03],[1,1]];
  const layers=[groove,sole,sole,tread,black,shadow,soft,soft,custom?soft:leather,soft,custom?soft:leather,black];
  // Leave a narrow wine return below Val's pale sidewall. The shell and
  // underside still roll on the same support stations.
  m.grid(edgeRows.map(([d,k])=>loop(a=>outsole(a,d,k))),(a,j)=>
    val&&j<3&&Math.cos(a)>.615+j*.073?'#592330':layers[j]);
  m.finishMask=[0,.031,.05,.25];
  for(const k of plus){
    // The wavy heel insert is knitted into the midsole. Keep its ends
    // tapered at the arch so the dark line breaks under the upturned toe.
    const curve=(t:number,h:number)=>{
      const a=k*mix(.38,Math.PI,t),z=2.85+7.53*Math.cos(a);
      const y=.667+.04*Math.cos(a*4)+.066*bell(z-2,1.6)+h;
      return outsole(a,y,1.064);
    };
    grid(37,2,(t,r)=>curve(t,r*(.043+.133*bell(t-.47,.12))*smooth(t*8)),custom?shadow:val?'#E2D9D5':'#D8B59D');
    if(val)grid(18,1,(t,r)=>{
      const a=k*mix(2.12,Math.PI,t);
      return outsole(a,.728+.089*t+r*.068,1.059);
    },flash);
  }
  m.bind=p=>{
    // Lateral padding follows the shin. The tighter bend at the throat lets
    // the tongue compress the laces without folding over in a low stance.
    const throat=smooth((p.z-.36)/1.55);
    const w=mix(shoeShinWeight(p.y),smooth((p.y-4.38)/5.09),throat);
    return w>0?[foot,foot-1,w]:foot;
  };

  // Each station spans the entire last. Form the vamp from a broad dome
  // tapering into the throat, and scoop the top below the ankle bones.
  const cuff=(a:number)=>{
    const back=.5-.5*Math.cos(a);
    return (val?8.86:8.71)-.47*back-(val?.84:1.31)*bell(Math.abs(a)-1.73,.57)
      -.14*bell(Math.abs(a)-2.35,.46)+.11*s*Math.sin(a);
  };
  const upper=(a:number,h:number,d=0)=>{
    const [,k,front,rear=heel,fullness=1]=section(last,h);
    const sn=Math.sin(a),cs=Math.cos(a),z0=2.85+7.53*cs;
    const z=mix(rear,front,.5+.5*cs);
    const t=clamp((h-2)/6.53),q=Math.sign(sn)*Math.pow(Math.abs(sn),.67+.217*(1-fullness));
    const flare=1+.043*bell(h-7.91,.62)-.032*bell(h-6.24,.84);
    const w=mix(2.846,spread(z0),fullness)*k*flare;
    const x=origin+s*bias(z0)*fullness+q*w;
    const y=h+(platform(z0)-2)*Math.pow(1-smooth(t*2.41),1.38)
      +(cuff(a)-8.53)*smooth((h-5.17)/3.36)
      +.11*Math.pow(Math.max(0,cs),3)*bell(h-3.86,.71);
    if(!d)return v(x,y,z);
    // The vamp turns up towards its laces. Separate the layers along
    // that surface instead of lifting a horizontal ink strip into space.
    const tilt=(.905*bell(h-4.08,.89)+.56*bell(h-5.16,1.59))*Math.max(0,cs)**1.96;
    return v(x+sn*d,y+d*Math.sin(tilt),z+cs*d*Math.cos(tilt));
  };
  const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
  const urow=(h:number,d=0)=>loop(a=>upper(wrap(a),h,d));
  m.finishMask=[0,.029,.063,.68];
  m.print=pattern('shoe');
  m.grid(last.map(r=>urow(r[0])),(a,j)=>{
    const h=last[j][0],turn=Math.abs(wrap(a));
    if(val)return h<2.16?seam:flash;
    return turn<.55&&h<3.82?leather:dark;
  });
  m.print=undefined;
  // A tapered curved line can be laid as a separate bevel or as part of
  // a contiguous panel. Pair shared points along the stitching edges.
  function strip(rows:Vector3[][],ink:Ink) { m.grid(rows,ink,false); }
  type Shell=(t:number,h:number,d:number)=>Vector3;
  function band(fn:Shell,segments:number,records:[number,number,string][]) {
    strip(records.map(([u,d])=>sample(segments,t=>fn(t,u,d))),(_,i)=>records[i][2]);
  }
  function rim(a:number,d:number,h:number) {
    const p=upper(a,8.53,d);
    p.y+=h;
    return p;
  }
  // The padding rolls into an opening fitted to the sock rather than
  // ending in a free horizontal ring at the outer edge of the high top.
  const lip=(a:number,t:number,drop:number)=>{
    const p=rim(a,.125,0),sn=Math.sin(a),cs=Math.cos(a);
    p.x=mix(p.x,origin+sn*1.45,t);
    p.z=mix(p.z,-.22+cs*1.84,t);
    p.y+=drop;
    return p;
  };
  m.finishMask=[0,.037,.104,.68];
  const cuffRows=[[0,-.13],[.035,.015],[.2,.12],[.4,.146],[.61,.073],[.78,-.073],[.912,-.29],[1,-.58],[1,-1.66]];
  m.grid(cuffRows.map(([t,h])=>loop(a=>lip(wrap(a),t,h))),(_,j)=>
    [seam,val?flash:dark,val?flash:dark,val?merlot:dark,black,black,black,black][j]);

  // Toe overlay on the white leather. The frontal guard on Val rolls up
  // towards her open lacing, while Dani has a short orange outside tip.
  const frontAngle=(h:number)=>.92-.27*smooth((h-2)/2.04);
  const toePanel=(u:number,h:number,d:number)=>upper((2*u-1)*frontAngle(h),h,d);
  const cap=(u:number)=>val?2.721+.146*bell(u-.5,.152)+.374*(2*u-1)**2:2;
  const lowerVamp=(u:number)=>4.014+.141*(2*u-1)**2;
  const endVamp=(u:number)=>4.346+.092*(2*u-1)**2;
  m.finishMask=[0,.026,.101,.31];
  const capField:Shell=(u,t,d)=>toePanel(u,mix(cap(u),lowerVamp(u),t),d);
  if(val)band((u,t,d)=>toePanel(u,mix(2.01,cap(u),t),d),44,
    [[0,.016,merlot],[.074,.049,seam],[.11,.084,flash],[.41,.088,flash],[.88,.081,warm],
      [.928,.089,seam],[1,.051,seam]]);
  strip(sample(14,t=>sample(44,u=>capField(u,t,.072+.039*Math.sin(t*Math.PI)))),leather);
  band((u,t,d)=>toePanel(u,mix(lowerVamp(u),endVamp(u),t),d),44,
    [[0,.089,shadow],[.088,.122,soft],[.38,.132,soft],[.87,.118,shadow],[1,.089,shadow]]);
  if(!val){
    const border=sample(32,t=>{
      const y=.589+.119*Math.abs(2*t-1)**1.8;
      return capField(.119+.762*t,y,.121);
    });
    cord(border,.023,custom?dark:'#BC8C6A');
  }else{
    m.finishMask=[0,.17,.019,.09];
    for(let j=0;j<3;j++)for(let i=-3;i<=3;i++){
      if(j===0&&Math.abs(i)>2)continue;
      const u=.499+(i+.38*(j%2))*.105,t=.25+.231*j;
      const spot=(a:number,r:number,k:number)=>capField(u+r*.013*Math.cos(a),t+r*.036*Math.sin(a),k+.039*Math.sin(t*Math.PI));
      m.grid([[.016,.093],[.78,.091],[1,.101],[1.31,.085]].map(([r,d])=>
        sample(10,a=>spot(a*tau,r,d)).slice(0,-1)),(_,q)=>q===0?'#957879':q===1?'#C6AE9D':soft);
    }
  }

  // Side panels are cut from the same surface as the toe and counter.
  // Each wing runs through the rear meridian to remove the split seam.
  m.finishMask=[0,.023,.058,.22];
  for(const k of plus) {
    const body:Shell=(t,h,d)=>upper(k*t,h,d);
    if(!val) {
      // Scalloped wave joining the cream quarter to the raised eyestay.
      const rearLine=(t:number)=>.84+.19*bell(t-.11,.25)+.39*bell(t-.55,.19)+.1*t;
      const frontLine=(t:number)=>.525-.115*t;
      band((t,h,d)=>body(mix(frontLine(t),rearLine(t),h),2.013+t*5.82,d),62,
        [[0,.041,leather],[.15,.061,leather],[.4,.071,leather],[.73,.079,leather],
          [.84,.088,flash],[.944,.081,flash],[.98,.083,seam],[1,.049,seam]]);
      // A narrow crescent floats above the midfoot cutout on both sides.
      const bridge:Shell=(t,h,d)=>body(mix(.911,1.885,t),
        2.013+1.312*Math.pow(Math.sin(Math.PI*t),.614)+h*Math.sin(Math.PI*t)**.42*.693,d);
      band(bridge,35,[[0,.069,seam],[.13,.082,flash],[.69,.085,flash],[.87,.093,warm],[1,.081,flash]]);
      band((t,h,d)=>body(mix(1.876,2.587,t),2.145+3.225*t+h*.376,d),19,
        [[0,.052,seam],[.16,.07,flash],[.86,.069,warm],[1,.051,warm]]);
      band((t,h,d)=>body(mix(.352+.062*t*t+.122*t**6,.699-.018*t-.036*t**6,h),
        1.981+t*1.286*(1-.262*(1-h)**4),d),26,
        [[0,.14,seam],[.061,.156,flash],[.38,.163,flash],[.68,.157,flash],[.91,.149,warm],[1,.144,seam]]);
      band((t,h,d)=>body(.686+.138*t,2.032+1.6*t+h*.038,d),14,
        [[0,.121,shadow],[1,.118,seam]]);
    }else{
      // White swept inset between two red leather returns.
      const arrow=(t:number)=>2.87+.794*Math.sin(t*Math.PI)+3.43*t;
      band((t,h,d)=>body(mix(.685,3.09,t),arrow(t)+h*Math.pow(Math.sin(t*Math.PI),.82)*(1.208+.126*t),d-.086*(1-smooth(t*19))),36,
        [[0,.019,seam],[.065,.051,shadow],[.148,.071,soft],[.69,.072,soft],[.938,.077,shadow],[1,.059,seam]]);
      band((t,h,d)=>body(.993+1.571*t,2.03+2.473*bell(t-.59,.293)*(1-.68*t)+h*.107,d),32,
        [[0,.046,seam],[.45,.056,seam],[1,.052,flash]]);
    }
    const wing:Shell=(t,h,d)=>{
      const a=mix(.438,Math.PI,t),scallop=bell(a-.98,.388);
      const ankle=val?6.26+.182*scallop-.27*bell(a-1.82,.49):
        5.62+.762*scallop-.39*bell(a-1.735,.513)+.239*t;
      return body(a,mix(ankle,8.53,h),d);
    };
    m.finishMask=[0,.014,.076,.46];
    band(wing,58,val?
      [[0,.067,seam],[.047,.104,shadow],[.104,.113,leather],[.3,.114,soft],[.6,.127,soft],
        [.87,.133,leather],[.96,.137,flash],[1,.13,flash]]:
      [[0,.071,black],[.036,.106,seam],[.083,.136,flash],[.143,.139,warm],[.179,.131,leather],
        [.31,.118,leather],[.54,.131,leather],[.631,.137,flash],[.793,.141,flash],
        [.852,.155,black],[.903,.159,dark],[1,.128,dark]]);
  }
  if(val) {
    // Rear pull webbing with the same paired marks as the tongue.
    const tab:Shell=(t,u,d)=>upper(wrap(Math.PI+.317*(2*t-1)),4.772+3.758*u+.233*(2*t-1)**4*(1-u),d);
    band(tab,18,[[0,.166,black],[.025,.19,dark],[.22,.204,dark],[.64,.219,dark],[1,.2,dark]]);
    for(const side of plus){
      const edge=side<0?0:1;
      grid(18,2,(t,u)=>tab(edge,t,mix(-.02,.222,u)),black);
      cord(sample(16,u=>tab(side<0?.025:.975,u,.222)),.031,black);
    }
    grid(18,2,(t,u)=>tab(t,0,mix(-.017,.172,u)),black);
    grid(18,2,(t,u)=>tab(t,1,mix(.031,.206,u)),dark);
    for(const q of [0,.137])grid(16,2,(u,t)=>tab(.14+.72*u,.697+q-.081*Math.abs(2*u-1)+t*.071,.243),gold);
  }
  // The free part of the tongue bends back towards the shin. Its raised
  // crest remains clear of the bow and the wrap of the padded wings.
  const crest=val?10.27:10.59;
  const tongue=(u:number,h:number,d:number)=>{
    const e=Math.max(0,h-8.53),t=smooth((h-8.18)/2.05);
    const p=upper(0,Math.min(h,8.53));
    p.x+=u*(1.54+.139*bell(h-5.7,1.7)+.19*t-.115*bell(h-crest,.263));
    p.y+=e-.249*t*u**4+.116*u*u*bell(h-4.27,.43);
    p.z+=.297+.213*bell(h-6.39,1.54)-.382*u*u-.441*e-.152*t+d;
    return p;
  };
  const tongueBase=4.125;
  const tq=(u:number,t:number,d:number)=>tongue(2*u-1,mix(tongueBase,crest,t),d);
  m.finishMask=[0,.064,.059,.41];
  grid(26,52,(u,t)=>tq(u,t,0),dark);
  grid(22,11,(u,t)=>tq(u,.624+.376*t,-.559),black);
  for(const k of plus) {
    band((u,t,d)=>tq(k===1?1:0,u,-.558+.558*t+d),49,[[0,0,black],[.584,.001,dark],[1,.001,dark]]);
    cord(sample(42,t=>tq(k===1?1:0,t,.019)),.052,black);
  }
  band((u,t,d)=>tq(u,1,-.56+.56*t+d),26,
    [[0,-.006,black],[.42,0,dark],[.77,.02,dark],[1,.018,black]]);
  cord(sample(26,u=>tq(u,1,.018)),.056,black,7);
  // A padded gusset cups the shin behind the tongue. With a deep lean,
  // the sock rotates further than the vamp and exposes this inner seam.
  const gusset=(a:number,h:number,r:number)=>{
    const p=tongue(0,h,-.216),sn=Math.sin(a),cs=Math.cos(a);
    p.x+=r*sn*(1.384+.162*cs);
    p.y-=.181*r*sn*sn;
    p.z=mix(.246,p.z,.5+.5*cs*r);
    return p;
  };
  m.finishMask=[0,.117,.026,.39];
  const liner=sample(16,t=>sample(28,a=>gusset(a*tau,mix(6.91,crest-.79,t),1)).slice(0,-1));
  for(const r of [.971,.862,.713,.482,.021]){
    liner.push(sample(28,a=>gusset(a*tau,crest-.79+.398*Math.sqrt(1-r*r),r)).slice(0,-1));
  }
  m.grid(liner,(_,j)=>j>=16?dark:black);
  if(val){
    for(const h of [9.24,9.79])grid(16,2,(u,t)=>tongue((2*u-1)*.406,h-.339*Math.abs(2*u-1)+.221*t,.082),gold);
  }else{
    grid(14,10,(u,t)=>tongue((2*u-1)*(.426+.164*t),8.373+2.181*t,.046),flash);
    grid(16,2,(u,t)=>tongue((2*u-1)*(.293+.116*t),8.834+.43*t+.719*Math.abs(2*u-1),.09),kit?.crest??linen);
  }
  const lacing=val?[4.658,5.374,6.171,6.939,7.73]:[4.49,5.121,5.866,6.79,7.844];
  const eye=(k:number,h:number,d:number)=>tongue(k*.948,h,d);
  function rivet(k:number,h:number,high=false) {
    const center=high?upper(k*.696,8.131,.184):tongue(k*1.038,h,.267);
    const vertical=eye(k,h+.054,.143).sub(eye(k,h-.054,.143)).normalize();
    const across=v(1,0,-k*.31).normalize(),out=across.clone().cross(vertical).normalize();
    const rows=[[.002,0],[.098,0],[.134,.044],[.173,.049],[.203,.027],[.224,-.101]];
    const ring=(r:number,z:number)=>sample(16,a=>center.clone().addScaledVector(across,r*Math.cos(a*tau))
      .addScaledVector(vertical,r*Math.sin(a*tau)).addScaledVector(out,z)).slice(0,-1);
    m.finishMask=[0,.06,.34,.23];
    m.grid(rows.map(([r,z])=>ring(r,z)),(_,j)=>[black,shadow,val?gold:warm,
      val?(high?gold:'#A46D4F'):flash,seam][j]);
  }
  for(const k of plus) {
    const stay:Shell=(t,u,d)=>{
      const h=mix(4.261,8.078,t);
      const scallop=val?0:Math.max(...lacing.map(y=>bell(h-y,.184)));
      const start=tongue(k*(val?.855:.945-.142*scallop),h,.131);
      const end=upper(k*(.733+.142*smooth(t)-.098*bell(h-4.245,.529)),h,.088);
      end.y+=.051;
      const p=start.lerp(end,u);
      p.x+=k*.061*Math.sin(u*Math.PI);
      p.z+=.118*Math.sin(u*Math.PI)+d;
      return p;
    };
    m.finishMask=[0,.025,.088,.44];
    band(stay,53,val?[[0,.019,merlot],[.091,.026,leather],[.35,.029,leather],[.78,.029,soft],
      [.879,.02,flash],[.965,.01,seam],[1,0,seam]]:[[0,.019,seam],[.055,.044,flash],[.242,.043,flash],
      [.412,.042,leather],[.608,.041,leather],[.918,.022,shadow],[1,0,shadow]]);
    for(const y of lacing)rivet(k,y);
    if(val)rivet(k,8.356,true);
  }
  // Flat shoelaces have a face, a lit edge and a wine or copper underside.
  // The return crossing sits one lace thickness above the inward diagonal.
  function ribbon(path:Vector3[],half:number,thick:number){
    const rows=path.map((p,i)=>{
      const tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      const face=v(0,.5*bell(p.y-4.73,.863),1);
      if(Math.abs(face.clone().normalize().dot(tangent))>.961)face.x=.67;
      const side=face.clone().cross(tangent).normalize(),up=tangent.clone().cross(side);
      return [[1,0],[.89,.63],[.56,.94],[-.63,.921],[-.94,.48],[-1,0],[-.69,-.72],[.71,-.7]].map(([x,y])=>
        p.clone().addScaledVector(side,x*half).addScaledVector(up,y*thick));
    });
    m.finishMask=[0,.015,.103,.46];
    m.grid(rows,a=>a<.93?(val?shadow:seam):a<1.57?(val?'#FFFFFF':warm):a<3.25?lace:val?'#C2ADAD':shoe?seam:'#B64012');
  }
  const cross=(k:number,y1:number,y2:number,h:number)=>sample(17,t=>{
    const y=mix(y1,y2,t),u=k*1.037*(2*t-1);
    return tongue(u,y,.291+h*Math.sin(Math.PI*t));
  });
  ribbon(cross(1,lacing[0],lacing[0],.09),val?.101:.128,.082);
  for(let j=0;j<lacing.length-1;j++)for(const k of plus){
    ribbon(cross(k,lacing[j],lacing[j+1],k===1?.228:.059),val?.109:.131,.083);
  }
  const knot=lacing.at(-1)!+.21;
  // The two loops are tied at the last pair of eyelets. Both move with
  // the knot, preserving their opening instead of flattening per vertex.
  m.bind=()=>[foot,foot-1,.756];
  for(const k of plus){
    const world=(pts:number[][],width=.122)=>{
      const path=new CatmullRomCurve3(pts.map(([x,y,z])=>v(origin+k*x,knot+y+(k>0?.043:-.03)*x,z)));
      ribbon(path.getPoints((pts.length-1)*5),val?.846*width:width,.073);
    };
    const start=tongue(k*1.038,lacing.at(-1)!,.284);
    world([[k*(start.x-origin),start.y-knot,start.z],[.948,-.116,4.03],[.091,.048,4.245]]);
    const reach=(val?1.586:2.14)+(k>0?.188:-.086);
    world([[.015,.071,4.248],[.994,.244,4.09],[reach,.081,3.71],[reach+.257,-.186,3.74],
      [reach-.093,-.409,3.984],[1.12,-.273,4.23],[.148,-.101,4.351]],.117);
    const dx=(val?1.951:2.129)+(k===s?.245:0);
    const dy=(k===s?-1.611:-1.221)*(val?.721:1);
    world([[.114,-.064,4.313],[.976,-.358,4.401],[val?1.46:1.856,val?-.624:-.791,4.373],[dx,dy,4.254]],.117);
    cord([v(origin+k*dx,knot+dy+(k>0?.043:-.03)*dx,4.254),
      v(origin+k*(dx+.155),knot+dy-.331+(k>0?.043:-.03)*dx,4.196)],.094,val?shadow:seam,8);
  }
  m.finishMask=[0,.045,.105,.48];
  const knotRows=[[-.368,.15],[-.305,.239],[-.182,.267],[.18,.273],[.305,.22],[.344,.146]];
  m.grid(knotRows.map(([x,r])=>sample(16,t=>v(origin+x,knot+r*Math.cos(t*tau),4.27+r*Math.sin(t*tau))).slice(0,-1)),
    (_,j)=>j===0||j===4?val?shadow:seam:lace);
}

