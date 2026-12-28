import {type Knot,type Point,tau} from '../../../toon/heads/mesh';
import {dye,type Sculpt} from '../../../toon/heads/sculpt';
import {type Hair,lock,metal} from '../../heads/styles';
import {earring,type Style} from '../style';
export type Kit=Parameters<Style>[0];
export const {sin,cos,PI}=Math;
export const sides=[-1,1] as const;
export const color=(base:string,light:string,shadow:string,tip=light,glint='#ECD2C0'):Hair=>
  ({base,light,return:shadow,edge:shadow,tip,glint,gloss:.115});
export const espresso=color('#302027','#573938','#17121C');
export const cream=color('#F7E6D7','#FFFCED','#A98273');
export const honey=color('#C9854C','#F7B967','#67362D','#FBD38B');
export const leather=color('#281D26','#48303B','#15111A');
export const copper=color('#B74720','#EB762E','#6A2621','#FF9E51');
export const scarlet=color('#C21D31','#EF3938','#6D1029','#FC5447');
export const shade=color('#1D1B24','#373039','#110F19');
export function tuft(h:Sculpt,c:Hair,path:Knot[],axis:Point=[0,0,1],twist=.2){
  lock(h,path,c,{axis,twist,gleam:[.38,-.5,.3],thin:path[1][3]<.675});
}
export function stud(h:Sculpt,s:number,c='#DBD8DF',y=-4.05){
  earring(h,[s*4.77,-4.05,.34],()=>{
    h.oval([s*4.77,y,.34],[.243,.245,.215],c,metal,14,10);
    h.oval([s*4.72,y+.089,.512],[.083,.073,.062],'#FFF8E8',metal,10,7);
  });
}
export function terry(h:Sculpt,c:string,trim:string,high:number,w:number,d=.48) {
  h.grid(100,18,(u,v)=>{
    const a=tau*u,b=1.3*Math.sin(a+.38)*.18,y=high+w*(v-.5)-2.02*(1-cos(a))+b;
    const lift=Math.sqrt(1-(y/7.75)**2)+.025*sin(PI*v);
    const width=lift*(5.28+d),z=lift*(6.47+d);
    const seam=v<.073||v>.92;
    return {p:[sin(a)*width,y,cos(a)*z-.47],c:dye(c,trim,seam?.78:.10+.09*sin(27*v+6*a)),art:[.31,0,.047]};
  },true);
}
