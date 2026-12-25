import { cast, type Hero } from './cast';
import { type Clay, type Point, type UV, mix, tau, tint, clamp } from './mesh';

const ink='#231522', eyeWhite='#FFF9EF', pupil='#211328';

// Each section gives width, the forward plane and the back of the cranium.
// A short rounded chin transitions into a broad cheek and a flat brow plane.
function headShape(id:Hero) {
  const {face}=cast[id], broad=face==='square', male=broad || face==='lean';
  const round=face==='rounded', angular=face==='angular';
  const width = broad?6.11:male?5.95:round?5.87:angular?5.81:5.69;
  const jaw = broad?1.23:male?1.06:round?1.04:angular?1:.96;
  const rows = [
    [-7.4, .15, 4.28, 4.02],
    [-7.22,broad?1.85:male?1.26:.8,4.62,3.13],
    [-6.62,2.51*jaw,4.98,1.5],
    [-5.58,3.86*jaw,5.24,-1.85],
    [-4.16,width*(broad?.9:.835),5.22,-4.24],
    [-2.7,width*.96,5.39,-5.67],
    [-1.6,width*.985,5.5,-6.26],
    [-.45,width,5.44,-6.62],
    [.72,width,5.53,-6.72],
    [2.5,width*.97,5.33,-6.34],
    [4,width*.89,4.78,-5.79],
    [5.38,width*.725,3.84,-4.92],
    [6.55,width*.49,2.69,-3.48],
    [7.18,width*.245,1.36,-1.94],
    [7.4,.05,-.2,-.33],
  ];
  function sample(x:number, y:number) {
    let i=0;
    while(i<rows.length-2 && y>rows[i+1][0]) i++;
    const lo=rows[i], hi=rows[i+1], t=clamp((y-lo[0])/(hi[0]-lo[0]));
    const w=mix(lo[1],hi[1],t), z=mix(lo[2],hi[2],t), back=mix(lo[3],hi[3],t);
    const edge=(back+z)*.5;
    return edge+(z-edge)*Math.pow(Math.max(0,1-(x/w)**2),.315);
  }
  return {rows,sample,male,broad,width};
}

export function face(clay:Clay,id:Hero,skin:string) {
  const hero=cast[id], {rows,sample,male,broad,width}=headShape(id);
  const blush=tint(skin,'#751836',.33), low=tint(skin,'#591831',.54);
  const hue=hero.brow;
  const beard=id==='teo'||id==='ari'||id==='malik';
  const goatee=beard||id==='rio'||id==='kenzo'||id==='bo';
  const front=(x:number,y:number,d=0):Point=>[x,y,sample(x,y)+d];

  clay.grid(rows.map(([y,w,z,back])=>Array.from({length:28},(_,i)=>{
    const a=tau*i/28, x=w*Math.sin(a), c=Math.cos(a);
    const point:Point=c>=0?front(x,y):[x,y,(z+back)*.5+(z-back)*.5*c];
    const color = beard && (y < -6.6 || (c<.61 && y<-4)) ? hue
      : c<.2 && y<-2.45 ? blush : skin;
    return {p:point,color};
  })));
  // The solid nose keeps a clean profile when the face turns through 90°.
  const nose=male?1.09:.81;
  clay.grid([[ -3.7,.24,.03],[-3.42,male?.64:.45,nose*.68],[-3.2,.43,nose],
    [-2.65,.39,nose*.58],[-1.65,.35,.125],[-.54,.17,0]].map(([y,w,d])=>
    [-1,-.38,0,.38,1].map(t=>({
      p:front(w*t,y,d*(1-Math.abs(t)**1.25)-.02),
      color:y<-3.42?low:t<=0 || y>-2?skin:blush,
      n: [t*.37, y<-3.4?-.48:.01,1] as Point,
    }))), false);

  // Inlaid panels follow the skull rather than projecting from the camera.
  // Tesselate long lid and mouth shapes horizontally to keep them flush.
  function panel(curve:[x:number,bottom:number,top:number][], color:string, offset:number,
    side=1, rise=0, scale=1, y0=0) {
    const samples:number[][]=[];
    for(let i=1;i<curve.length;i++){
      const a=curve[i-1], b=curve[i];
      const n=Math.max(1,Math.ceil((b[0]-a[0])/.48));
      for(let k=0;k<n;k++) samples.push(a.map((v,j)=>mix(v,b[j],k/n)));
    }
    samples.push(curve[curve.length-1]);
    clay.grid([1,2].map(j=>samples.map(q=>({
      p:front(side*q[0], y0+scale*q[j]+rise*(q[0]-2.5),offset),color
    }))),false,side<0);
  }
  const circle=(x:number,y:number,w:number,h:number,d:number,c:string)=>{
    const path=Array.from({length:12},(_,i):UV=>[x+w*Math.cos(tau*i/12),y+h*Math.sin(tau*i/12)]);
    clay.patch(path,(u,v)=>front(u,v,d),c);
  };

  for (const s of [-1,1]) {
    const earWidth=width-.09;
    clay.ellipsoid([earWidth*s,-2.04,.03],[.97,1.62,.81],skin,10,7);
    clay.ellipsoid([(earWidth+.39)*s,-1.98,.43],[.48,.99,.4],low,8,5);
    clay.stroke([[(earWidth+.44)*s,-2.73,.68,.01],[(earWidth+.18)*s,-2.23,.84,.15],
      [(earWidth+.43)*s,-1.93,.9,.07],[(earWidth+.71)*s,-1.72,.75,.01]],skin,undefined,2,5);

    const size=male?.68:hero.face==='rounded'?1:.88;
    const rise=id==='amara'||id==='nadege'||id==='val'||id==='saran'||id==='zane'?.185:
      hero.smile==='quiet'?.065:.113;
    const y0=male?-1.33:-1.49;
    const lid=(curve:[number,number,number][], col:string, d:number)=>panel(curve,col,d,s,rise,size,y0);
    const irisX=male?2.41:2.48;
    const eyeY=y0+rise*(irisX-2.5);
    const iris=(r:number)=>r*size+eyeY;
    const light=id==='ish'&&s===-1?'#FF5AA0':hero.sparkle;
    const irisHue=id==='ish'&&s===-1?'#A72E6B':hero.iris;
    const eye=(x:number,y:number,w:number,h:number,d:number,col:string)=>
      circle((irisX+x)*s,iris(y),w*size**.56,h*size,d,col);
    lid([[.92,-.29,-.25],[1.25,-.48,.03],[1.84,-.74,.39],[2.6,-.76,.59],
      [3.34,-.66,.62],[3.96,-.3,.55],[4.42,.48,.52]],ink,.061);
    lid([[.98,-.25,-.24],[1.38,-.45,.14],[2.07,-.63,.47],[2.75,-.68,.55],
      [3.35,-.58,.56],[3.83,-.31,.54],[4.29,.44,.47]],eyeWhite,.099);
    eye(0,-.02,.745,.769,.153,pupil);
    eye(0,-.08,.616,.655,.188,irisHue);
    eye(-.015,-.33,.49,.317,.22,light);
    eye(-.06,.01,.311,.461,.25,pupil);
    eye(-.28,.24,.177,.191,.304,'#FFFDF9');
    eye(.24,-.39,.079,.113,.29,'#FFFEF6');
    // Deliberately heavy at the outer corner, fine over the bridge.
    lid([[.76,-.52,-.42],[1.16,-.18,.04],[1.8,.19,.62],[2.51,.43,.87],
      [3.33,.46,.88],[4.04,.35,.76],[4.55,.41,.77],[male?4.76:4.96,.84,.85]],ink,.278);
    if(!male) lid([[3.83,-.2,.25],[4.32,.22,.36],[4.78,.3,.34]],ink,.209);
    lid([[1.22,.6,.63],[2.15,1.06,1.18],[3.16,1.2,1.31],[3.99,1.13,1.16]],low,.061);
    const arch=(id==='tala'||id==='camille'||id==='freya')?-.13:0;
    const thickness=male?.65:id==='val'?.44:.34;
    panel([[.77,.95+arch,1.03+arch],[1.17,.94+arch,1.02+arch+thickness],
      [2.12,1.21,1.21+thickness],[3.3,1.46,1.43+thickness*.82],[4.59,1.18,1.22]],
      hue,.168,s,rise,1,y0+(id==='dani'?.26:id==='val'?-.09:0));
  }

  const grin=hero.smile==='grin', q=hero.smile==='level'?-.05:hero.smile==='quiet'?.1:.29;
  const lip = tint(skin,ink,.82);
  if (grin) {
    const w=broad?1.24:id==='dani'?1.19:id==='val'?.93:1;
    panel([[-1.77*w,-4.61,-4.56],[-1.21*w,-5.18,-4.77],[-.51*w,-5.49,-4.85],
      [.39*w,-5.52,-4.79],[1.22*w,-5.17,-4.58],[1.94*w,-4.19,-4.11]],ink,.068);
    panel([[-1.41*w,-4.76,-4.72],[-.92*w,-5.12,-4.9],[-.44*w,-5.3,-4.99],
      [.38*w,-5.34,-4.92],[1.03*w,-5.07,-4.76],[1.72*w,-4.37,-4.34]],eyeWhite,.126);
    panel([[1.23*w,-4.87,-4.84],[1.56*w,-4.59,-4.51],[1.91*w,-4.66,-4.6]],low,.14);
  } else {
    panel([[-1.5,-5+q*.28,-4.96+q*.28],[-.55,-5.09,-4.96],[.36,-5.13,-4.99],
      [1.23,-5.02+q*.6,-4.88+q*.6],[1.71,-4.94+q,-4.9+q]],lip,.095);
    panel([[-.44,-5.48,-5.46],[.15,-5.64,-5.48],[.63,-5.5,-5.48]],blush,.066);
  }
  if(goatee) {
    panel([[-1.82,-6.39,-6.34],[-.76,-7.22,-6.51],[-.23,-7.35,-6.18],[.16,-7.35,-6.26],
      [.76,-7.22,-6.54],[1.87,-6.27,-6.24]],hue,.105);
    if(beard) panel([[-1.45,-4.33,-4.3],[-.41,-4.42,-4.14],
      [0,-4.28,-4.15],[.45,-4.35,-4.07],[1.52,-4.13,-4.1]],hue,.074);
  }
  if(id==='zane') {
    panel([[-1.65,-3.21,-2.53],[-.62,-3.06,-2.39],[0,-3.02,-2.33],[.55,-2.98,-2.29],[1.56,-2.85,-2.17]],
      '#FFF0DA',1.12);
  }
}
