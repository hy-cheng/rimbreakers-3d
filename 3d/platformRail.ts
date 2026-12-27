import { type Object3D, type Texture } from 'three';
import { Paint, type Point } from './platformMesh';

const green=0x18534a, iron=0x192d38, brass=0xfdd102, cream=0xfbe1ab;
const deck=1.33;

// The glazing, recessed door leaves and brushed metal skin occupy different
// planes. Only the passenger and metal finishes come from the express atlas.
export function train(parent:Object3D,p:Paint,map:Texture) {
  const sides=new Paint(),x=21.48,y=deck+.05;
  for(const [i,z] of [-27.27,-9.09,9.09,27.27].entries()){
    const v=i%2===0?0:.5;
    const u=(j:number)=>z+17.98*(j/750-.5),h=(j:number)=>y+2.82*(1-j/125);
    function panel(l:number,t:number,r:number,b:number,depth:number,light=1){
      const point=(a:number,k:number):Point=>[x+depth,h(k),u(a)];
      sides.skin(point(l,b),point(r,b),point(r,t),point(l,t),l/750,v+Math.max(.004,t/250),
        r/750,v+Math.min(.496,b/250),light);
    }
    function strip(l:number,t:number,r:number,b:number,w:number,d:number,c:number){
      p.box(x+d,(h(b)+h(t))*.5,(u(l)+u(r))*.5,w,h(t)-h(b),u(r)-u(l),c);
    }
    p.box(23.127,y+1.405,z,2.75,2.814,17.98,0x708297);
    panel(0,0,750,15,0);
    strip(0,14.3,750,16,.054,0,0x677482);
    strip(0,1,750,3.5,.12,.025,0xe5edfa);
    const doors=[145,350,555];
    for(const a of doors){
      strip(a,14,a+61,122,.15,.218,iron);
      for(const k of [a,a+59.6])strip(k,15,k+1.4,121,.205,.091,0x394150);
      panel(a+1,16,a+60,118,.112,.97);
      strip(a+29.8,18,a+31.34,117,.071,.094,0x452934);
      for(const k of [a+3.2,a+34.2]){
        strip(k,77,k+23,79,.058,.09,0xeba35a);
        strip(k+18,86,k+20,93,.053,.049,0x934219);
      }
      strip(a,119,a+61,124,.224,.013,0x435570);
      strip(a+1,118,a+60,119.6,.187,-.025,0xd6dfef);
      strip(a,124,a+61,125,.17,.009,iron);
    }
    for(const [a,b,l] of [[0,145,6],[206,350,232],[411,555,437],[616,750,634]]){
      const r=l+106;
      panel(a,15,b,24,0);panel(a,84,b,125,0);
      panel(a,24,l,84,0);panel(r,24,b,84,0);
      strip(l-.48,23.6,r+.48,84.8,.164,.192,iron);
      for(const k of [l,r-2])strip(k,24,k+2,84,.148,.067,iron);
      panel(l+1,25,r-1,83,.083);
      for(const k of [l,l+34.8,l+70.5,r-2])strip(k,25,k+2,83,.061,.016,0x374353);
      strip(l,83,r,85,.072,-.008,0xaabbd4);
      strip(a,90,b,92,.062,-.012,0xf3a247);
      strip(a,117,b,119.62,.055,0,0x333555);
    }
    p.box(23,deck-.19,z,2.61,.47,17.7,iron);
    p.box(23,deck+2.91,z,2.91,.15,17.92,0xe3e9f9);
    p.box(23,deck+3.02,z,2.57,.12,17.7,0x96a3b6);
    for(let j=-2;j<=2;j++){
      p.box(23,deck+3.15,z+j*3.3,1.95,.21,2.66,0x677187);
      for(let k=-3;k<=3;k++)p.box(22,deck+3.16,z+j*3.3+k*.27,.06,.18,.14,iron);
    }
    if(i){
      p.box(23,deck+1.44,z-9.09,2.75,2.81,.19,iron);
      for(let j=-2;j<=2;j++)p.box(21.58,y+1.41,z-9.09+j*.053,.166,2.73,.028,0x475467);
    }
  }
  sides.mount(parent,'Platform · recessed express doors and glazing',map);
}

// Real barrel vaults, with the blue glass cropped to each fan shape.
export function terminal(parent:Object3D,p:Paint,map:Texture) {
  const glass=new Paint(),x=33.4;
  const limestone=0xf3ce9e,soffit=0x123e3d;
  p.box(x+6.41,deck-.75,0,14.2,1.5,68,0x796c5d);
  p.box(x+6.37,deck-.09,0,14.32,.18,68,0xd4b897);
  p.box(x+13.22,deck+3.56,0,1.2,7.12,67,0x574339);
  for(const [mid,r,rise,ul,uc,ur,top] of [[0,11.56,8.53,197,375,551,16],
      [-20.43,7.48,5.36,22,91,160,78],[20.43,7.48,5.36,590,657,728,78]]){
    const sill=7.57;
    const rib=(i:number,t:number,s:number):Point=>{
      const a=Math.PI*i/32;
      return [x+t,sill+Math.sin(a)*(rise+s),mid-Math.cos(a)*(r+s)];
    };
    for(let i=0;i<32;i++){
      const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
      const u=(t:number)=>(uc-Math.cos(t)*(Math.cos(t)>0?uc-ul:ur-uc))/750;
      const v=(t:number)=>(145-(145-top)*Math.sin(t))/250;
      const left=rib(i,.43,0),right=rib(i+1,.43,0);
      glass.skin([left[0],sill,left[2]],[right[0],sill,right[2]],right,left,
        u(a),v(a),u(b),145/250,.92,v(b));
      p.quad(rib(i,.08,.22),rib(i+1,.08,.22),rib(i+1,12.7,.22),rib(i,12.7,.22),
        0x538293,.74+.54*Math.sin(a));
      p.quad(rib(i,-.26,.36),rib(i+1,-.26,.36),rib(i+1,-.26,-.12),rib(i,-.26,-.12),green);
      p.quad(rib(i,-.26,-.12),rib(i+1,-.26,-.12),rib(i+1,.63,-.12),rib(i,.63,-.12),soffit);
      for(const d of [-.28,3.3,6.6,9.9,12.7])p.rod(rib(i,d,.29),rib(i+1,d,.29),d<0?.131:.093,0x254d4b);
      if(i%2===0){
        p.rod(rib(i,-.28,.24),rib(i,12.7,.24),.053,green);
        if(!mid)p.rod([x+.206,sill+1.36*Math.sin(a),mid-1.76*Math.cos(a)],rib(i,.206,-.13),.068,soffit);
        else p.box(x+.225,(sill+left[1])/2,mid-(r-.04)*Math.cos(a),.23,left[1]-sill+.06,.108,soffit);
      }
    }
    p.box(x,sill-.26,mid,1.57,.52,2*r,green);
    p.box(x-.19,sill+.05,mid,1.32,.15,2*r,cream);
    for(let k=0;k<3;k++){
      const u=x+2.17+k*4.19;
      p.box(u,7.11,mid,.28,.47,2*r,soffit);
      for(let j=0;j<3;j++){
        const z=mid+(j-1)*2*r/3;
        p.post(u,z,5.7,7.45,.045,iron);
        p.post(u,z,5.59,5.77,.39,green,.18);p.post(u,z,5.27,5.6,.165,0xffedbe,.325);
        p.post(u,z,5.54,5.57,.33,brass);
        if(k===2)p.box(x+12.52,4.02,z,.18,4.28,2*r/3-1.18,0x204c55);
      }
    }
    p.post(x,mid,sill+rise-.37,sill+rise+.52,.49,limestone,.34);
    p.post(x,mid,sill+rise+.52,sill+rise+.91,.24,brass,.04);
  }
  for(const z of [-28.67,-12.24,12.24,28.67]){
    const h=Math.abs(z)>20?9.63:11.45;
    p.box(x+5.94,h/2,z,13.05,h,1.47,0xb75129);
    for(const d of [-.601,.601])p.box(x-.53,h*.5,z+d,.41,h,.218,limestone);
    for(const y of [1.74,6.85,7.35,h-1.41,h-.56,h-.18]){
      p.box(x,y,z,1.91,.255,2.04,limestone);
      p.box(x,y-.196,z,1.91,.123,2.04,0x885238);
    }
    p.post(x,z,h,h+.9,.87,cream,.02);
    p.post(x,z,h+.77,h+1.41,.126,brass,.031);
  }
  glass.mount(parent,'Platform · vaulted concourse glazing',map);
}

// Face the court down -X. The hall is laid out in its original 3:1 shop drawing,
// cut into masonry piers, inset windows, doors and a projecting sign casing.
export function ticketHall(parent:Object3D,p:Paint,map:Texture) {
  const m=new Paint(),unit=19.5/750;
  const z=(u:number)=>.37+(u-375)*unit,h=(v:number)=>.1+(250-v)*unit;
  const brick=0xb9653d,stone=0xe5ba8a;
  const panel=(l:number,t:number,r:number,b:number,x:number,light=1)=>{
    m.skin([x,h(b),z(l)],[x,h(b),z(r)],[x,h(t),z(r)],[x,h(t),z(l)],l/750,t/250,r/750,b/250,light);
  };
  function moulding(l:number,t:number,r:number,b:number,x:number,color:number) {
    p.box((x+18.53)*.5,(h(t)+h(b))*.5,z((l+r)/2),18.53-x,h(t)-h(b),(r-l)*unit,color);
  }
  p.box(21.62,3.26,.37,6.013,6.54,19.5,brick);
  moulding(0,0,750,36,17.962,green);panel(0,0,750,36,17.956);
  for(const [l,r] of [[0,32],[266,341],[573,640],[719,750]]){
    moulding(l,35,r,250,18.097,brick);panel(l,35,r,250,18.093);
    for(const y of [37,235])moulding(l,y,r,y+5,17.97,stone);
  }
  // Centre the lantern backplates over their baked light pools. The brick
  // pier between the entrance and the timetable carries two separate lamps.
  for(const [u,v] of [[19,158],[278,153],[315,118],[602,118],[731,158]]){
    const a=h(v),b=z(u);
    p.box(18.049,a,b,.108,1.137,.496,iron);
    p.box(17.973,a,b,.075,1.008,.398,0x754a2b);
    p.rod([18.07,a+.3,b],[17.696,a+.3,b],.055,iron);
    p.post(17.742,b,a-.32,a+.32,.139,0xffe1a4,.162);
    p.post(17.742,b,a+.32,a+.497,.209,iron,.03);
    p.post(17.742,b,a-.489,a-.32,.039,iron,.176);
    for(const s of [-1,1])p.post(17.657,b+s*.127,a-.32,a+.32,.015,iron);
  }
  for(const [l,r,n] of [[30,267,3],[340,574,3],[637,720,1]]){
    const step=(r-l)/n;
    const booths=l===340;
    panel(l,35,r,120,18.375);
    for(let j=0;j<n;j++){
      const mid=l+step*(j+.5);
      const pt=(i:number,dx:number,dr:number):Point=>[dx,h(80)+(step*.46*unit+dr)*Math.sin(i*Math.PI/16),
        z(mid)+(step*.46*unit+dr)*Math.cos(i*Math.PI/16)];
      for(let k=0;k<16;k++){
        p.quad(pt(k,18.007,0),pt(k+1,18.007,0),pt(k+1,18.007,.133),pt(k,18.007,.133),k%2?stone:cream);
        p.quad(pt(k,17.997,0),pt(k+1,17.997,0),pt(k+1,18.442,0),pt(k,18.442,0),stone,.57);
      }
      moulding(mid-4,36,mid+4,49,17.965,cream);
      if(booths){
        panel(mid-step/2,134,mid+step/2,250,18.34);
        moulding(mid-step/2,216,mid+step/2,222,17.812,stone);
        for(let k=-2;k<=2;k++){
          const u=z(mid+7.7*k);
          p.post(18.176,u,1.019,1.84,.018,0x996036);
        }
      }else{
        panel(mid-step/2,148,mid+step/2,250,18.345);
        for(const k of [-1,1])p.post(18.237,z(mid+k*3.8),.87,1.34,.031,brass);
      }
    }
    for(let j=0;j<=n;j++){
      const center=l+j*step;
      moulding(center-3.6,79,center+3.6,120,18.007,green);
      moulding(center-3.85,booths?131:148,center+3.85,250,17.991,green);
    }
    const x=l===30?17.814:17.968,bottom=booths?134:148;
    moulding(l,118,r,bottom,x,green);panel(l,118,r,bottom,x-.017);
  }
  m.mount(parent,'Platform · central ticket windows and doors',map);
}
