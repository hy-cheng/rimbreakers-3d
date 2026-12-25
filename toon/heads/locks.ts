import { add, type Clay, type Knot, type Palette, type Point, front, mix, tau, unit } from './mesh';

export const gold='#FDD102', chalk='#FFF4DC', dark='#201928', silver='#E8ECFA';
export const sides=[-1,1] as const;
export const back:Point=[0,0,-1];
export const reflect=(path:Knot[], side:number):Knot[]=>path.map(([x,y,z,r,d])=>[x*side,y,z,r,d]);

export function lock(part:Clay, color:Palette, path:Knot[], side=1, shine=true, axis=front) {
  part.stroke(reflect(path,side),color,[axis[0]*side,axis[1],axis[2]],2,8,shine);
}

// Ring radius is a function of height, so a band remains parallel to the scalp.
export function band(part:Clay, color:string, height:number, width:number,
  edge=dark, tilt=1.1, thickness=.28) {
  const points=(t:number,col:string,lift:number)=>Array.from({length:32},(_,i)=>{
    const a=tau*i/32;
    const y=height+(t-.5)*width+tilt*(Math.cos(a)-1);
    const r=Math.sqrt(1-(y/8.7)**2);
    const p:Point=[(6.53*r+thickness+lift)*Math.sin(a),y,-.44+(7.24*r+thickness+lift)*Math.cos(a)];
    return {p,color:col};
  });
  part.grid([points(.004,edge,-.6),points(0,edge,-.03),points(.045,color,.05),points(.95,color,.05),
    points(1,edge,-.03),points(.996,edge,-.6)]);
}

export function hoop(part:Clay, side:number, h=1.08,w=.55) {
  const x=side*6.28;
  part.ellipsoid([x,-3.24,1],[.3,.39,.26],gold,7,5);
  part.stroke(Array.from({length:16},(_,k):Knot=>{
    const a=tau*k/15;
    return [x+side*w*Math.sin(a),-3.44+h*(Math.cos(a)-1),.98+.37*Math.sin(a),.115];
  }),gold,front,1,5);
}

export function bun(part:Clay, hair:Palette, center:Point, radius:number, side=1, turns=5) {
  const at=(x:number,y:number,z:number,r:number):Knot=>
    [center[0]+x*radius,center[1]+y*radius,center[2]+z*radius,r*radius];
  part.ellipsoid(center,[radius*.86,radius*.87,radius*.87],hair.low,10,7);
  for(let i=0;i<turns;i++) {
    const a=i*tau/turns;
    const path=[-.4,.04,.49,.96,1.31].map((t,k)=>{
      const arc=a+side*t;
      const r=[.72,.79,.74,.53,.14][k];
      return at(r*Math.sin(arc),[-.55,-.17,.33,.69,.82][k],r*Math.cos(arc),[.12,.36,.37,.31,.09][k]);
    });
    part.stroke(path,hair,[Math.sin(a+.4),.53,Math.cos(a+.4)],2,7,i%2===0);
  }
}

export function braid(part:Clay,hair:Palette,path:Knot[],weaves:number, accent?:Palette) {
  const count=weaves*2;
  const knot=(tick:number,x:number,z:number,w:number):Knot=>{
    const s=Math.max(0,Math.min(1,tick/count))*(path.length-1);
    const j=Math.min(Math.floor(s),path.length-2), a=path[j], b=path[j+1];
    const r=mix(a[3],b[3],s-j);
    return [mix(a[0],b[0],s-j)+x*r,mix(a[1],b[1],s-j),
      mix(a[2],b[2],s-j)+z*r,r*w,r*w*.92];
  };
  part.stroke(path.map(([x,y,z,w]):Knot=>[x,y,z,w*.79]),hair.low,front,2,8);
  for(let j=0;j<count;j++) {
    const s=j%2===0?-1:1;
    const lobes:Knot[]=[knot(j-.78,.47*s,-.24,.22),knot(j-.22,.62*s,.1,.56),
      knot(j+.31,.41*s,.48,.62),knot(j+.86,-.21*s,.53,.43),knot(j+1.21,-.54*s,.08,.13)];
    part.stroke(lobes,accent && s<0 ? accent : hair,[s,.28,.57],2,6,j%3!==0);
  }
}

// Lobes share the same root and tip envelope but have different speeds of
// taper and alternating facets. A single geometry follows the tie.
export function plume(part:Clay,hair:Palette,spine:Knot[],lobes:number, sweep=1) {
  part.stroke(spine.map(([x,y,z,w,d]):Knot=>[x,y,z,w*.82,(d??w)*.82]),hair.low,back,2,10);
  for(let j=0;j<lobes;j++) {
    const phase=(j+.5)*tau/lobes, side=Math.sin(phase), outside=Math.cos(phase);
    const path=spine.map(([x,y,z,w,d],k):Knot=>{
      const t=k/(spine.length-1), tip=t**3;
      const arc=phase+.46*Math.sin(t*4.2+phase*.47);
      const r=Math.min(1.05,5.15/lobes);
      const width=w*r*(.66+.13*Math.sin(j*1.8+t*3));
      const depth=(d??w)*.42;
      return [x+Math.sin(arc)*w*.66+sweep*tip*(side*3+.64*Math.sin(j*4)),
        y+tip*(Math.sin(j*7.8)*3.4),z-Math.cos(arc)*(d??w)*.72+tip*outside*2,
        width, depth];
    });
    part.stroke(path,hair,[side,0,-outside],2,7,j%3!==0);
  }
}

// A bob is a fan of broad tapered panels curving around the jaw and neck.
export function bob(part:Clay,hair:Palette,drop:number,flare:number,sideBias=0,feather=0) {
  for(let k=0;k<=12;k++) {
    const a=1.04+(tau-2.08)*k/12, s=Math.sin(a), c=Math.cos(a);
    const offset=(.5+.5*Math.sin(k*5.6))*feather;
    const h=drop+sideBias*s-offset, r=7.1+flare;
    const split=feather*.66*Math.sin(k*2.67);
    const anchor=(y:number,xz:number,w:number,d:number,shift=0):Knot=>
      [xz*s+c*shift,y,xz*c-.71-s*shift,w,d];
    part.stroke([anchor(7,2.12,.45,.3),anchor(4.72,5.23,1.59,1.08),
      anchor(.1,6.29,1.9,1.36),anchor(-h*.51,r-.56,1.74,1.11,.4),
      anchor(-h*.8,r-.92+split*.29,.87,.46,.8),anchor(-h*1.13,r-1.53+split*.48,.026,.024,1.52+split)],
      hair,[s,.36,c],2,7,k%2===0);
  }
}

export function bangs(part:Clay,hair:Palette,count:number, fringe:number, split=0) {
  for(let i=0;i<count;i++){
    const a=i/(count-1)*2-1;
    const tip=fringe+.36*Math.sin(i*3.7)+Math.abs(a)*.28;
    const r=5.04/count;
    const path:Knot[]=[
      [split*.35+a*1.75,7.44,1.76,.58,.66],
      [split*.48+a*3.27,5.96,4.31-a*a*1.35,r*1.33,.87],
      [a*4.19,3.5,5.79-a*a*1.33,r*1.27,.9],
      [a*4.64,tip+.44,6.04-a*a*1.89,r*1.11,.55],
      [a*4.28+.42,tip,6.24-a*a*1.76,.05,.035],
    ];
    part.stroke(path,hair,unit(add(front,[a*.67,.5,0])),2,7,i%3!==0);
  }
}

