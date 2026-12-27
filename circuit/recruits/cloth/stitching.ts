import type {Body,Side} from '../../../toon/roster';
import {is,forest,ink,white,cream,raspberry} from './design';
import {band,bar,both,dot,fill,gold,line,snap,type Ctx} from './ink';

function hexes(c:Ctx,x:number,y:number,w:number,h:number,stroke:string) {
  c.save();c.translate(x,y);c.scale(w,h);
  c.beginPath();c.ellipse(0,0,1,1,0,0,2*Math.PI);c.clip();
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    c.save();c.translate(.322*i,.228*(j+.5*Math.abs(i%2)));
    line(c,stroke,.024,'M-.217 0L-.108 .114H.108L.217 0L.108-.114H-.108Z');
    c.restore();
  }
  c.restore();
}

export function sleeveArt(c:Ctx,id:string,s:Side,back:boolean,base:number){
  if(id==='koa'&&s<0){
    hexes(c,1.3,62.46,2.14,3.68,'#A88CA6');
    line(c,'#D8CADA',.11,'M.12 59.22Q-2 61.74-.43 64.45Q.86 66.73 2.1 65');
  }
  if(id==='idris'&&s<0)band(c,white,base+.38,.55);
  if(id==='caspian'&&s>0){band(c,gold,base+.34,.74);band(c,white,base+1.53,.75);}
  if(id==='hana'){
    const navy='#252442';
    band(c,navy,base,2.68);
    for(const y of [.64,1.45])band(c,y===.64?raspberry:white,base+y,.48);
    line(c,gold,.88,'M4.41 78V53.62');
    fill(c,navy,'M-6 84H6V72.64Q2.66 75.36-6 73.48Z');
    line(c,'#4B3651',.17,'M-4.76 73.81Q2.06 75.46 5.89 72.71');
  }

  if(id==='pip'){
    band(c,forest,base,2.21);
    line(c,cream,.68,'M3.27 59.94L3.29 79.2');
  }
  if(is.pit(id)&&id!=='zola'){
    band(c,'#ACA1AA',base,3.13);
    band(c,'#615563',base+2.87,.18);
    fill(c,'#E0D7D6','M-4 64L.68 63.93L3.38 65.1L1.27 65.17Z');
    if(!back)line(c,gold,.61,`M2.26 ${base+3.04}Q1.81 69.11 1.74 71.86L1.21 79.47`);
    c.save();
    if(back){c.translate(2.9*Math.PI,0);c.scale(-1,1);}
    bar(c,ink,2.06,71.31,4.99,3.91);
    for(let j=0;j<3;j++)for(let i=0;i<6;i++)
      if((i+j)%2===0)bar(c,white,2.21+.78*i,71.66+1.06*j,.78,1.06);
    c.restore();
  }
}

export function grease(c:Ctx,id:string,s:Side){
  if(s>0||id!=='riggs'&&id!=='dash')return;
  const dye='#362831CB';
  fill(c,dye,'M-.4 56.04L.32 57.88L.31 56.78L.99 58.89L.84 58.09L1.19 58.54L1.06 57.6L1.66 57.88L.67 56.35L.78 57.22Z');
  for(let i=0;i<15;i++)dot(c,'#473237AA',.7+.69*Math.sin(i*9),56.9+1.32*Math.cos(i*3.95),.06+i*.003);
}

// Both halves of a snap tape use the same registered coordinates above
// and below the thigh seam. The away side hugs the outside of the leg.
function tearaway(c:Ctx,b:Body,high:boolean,opening:boolean,back:boolean){
  const tape=high?white:'#FFF2E6',shadow='#272435',edge='#1D1826';
  const start=high?46.19:16.3;
  const split=opening&&high;
  const main=split?'M6.04 62Q6.44 57.12 8.25 54.2Q10.72 50.86 10.55 46.19':'M6.04 62Q6.8 56.4 7.77 51.6';
  const thigh='Q8.11 46.4 7.57 30Q7.18 25.5 8.09 16.3';
  const cuff='Q8.42 13.21 8.23 9';
  const base=main+(split?'':thigh)+(opening?'':cuff);
  // Paz's closed snaps sit on a dark facing between the two white
  // tapes. Open the facing just below the last snap, clear of the hip.
  if(split)fill(c,shadow,main+'L10.93 44.45H14V62Z');
  line(c,edge,1.7,base);line(c,tape,1.28,base);
  for(let h=58.67;h>(opening?start-.12:9);h-=3.63){
    const x=split?(h>57?6.56:h>54?7.77:h>50?9.73:10.53):
      h>51.6?7.77-.169*(h-51.6):h>31?7.71:7.49+.036*(31-h);
    snap(c,x,h,.3,'#9F8C85');
  }
  if(!opening)return;
  const apex=high?10.55:8.09;
  const control=back?10.4:7.82;
  const c1=back?9.55:.82,c2=back?11.77:3.26;
  const end=high?8.44:(back?11.5:5.31);
  const low=high?9.31:9.81;
  const a='M'+apex+' '+start+(high?'C'+c1+' 33.8967 '+c2+' 21.6033 ':'Q'+control+' '+.5*(start+low)+' ')+end+' '+low;
  fill(c,b.skin,a+(high?'H14V44.8L11.68 45.6Z':'H14V10.6Q13 13.9 8.09 16.3Z'));
  line(c,shadow,1.76,a);line(c,tape,1.22,a);
  if(high&&!back)fill(c,'#A644384C','M6.51 31.66Q8 28.09 9 29.34L8.1 28.71L9.56 27.2L6.69 28.86Z');
  const count=high?11:2;
  for(let j=1;j<=count;j++){
    const t=j/count,u=1-t;
    const x=high?apex*u**3+3*t*u*u*c1+3*t*t*u*c2+end*t**3:apex*u*u+2*t*u*control+end*t*t;
    snap(c,x,start+(low-start)*t,.273,'#AC9B8D');
  }
}
export function snaps(c:Ctx,id:string,b:Body,back:boolean){
  if(id!=='paz'&&id!=='della')return;
  both(c,s=>tearaway(c,b,id==='paz',id==='della'||s===-1,back));
}
export function trouserDetails(c:Ctx,id:string,b:Body,back:boolean){
  snaps(c,id,b,back);
  both(c,()=>{
    if(id==='pip')line(c,cream,.58,'M6.32 49L6.72 11M8.12 49L8.39 11');

    if(id==='shin')line(c,white,.37,'M7.24 49Q8.34 39.04 7.19 33Q6.84 19.14 7.27 10');
    if(id==='luz')line(c,white,.35,'M2.71 36Q6.49 29.43 3.57 24');
    if(id==='bram'&&!back)hexes(c,5,31.46,2.39,3.12,'#090B1896');
    if(is.suit(id)||is.office(id)){
      line(c,'#1913269F',.116,'M5.21 49L5.51 35.1M5.51 30.3L5.02 11.46');
      line(c,'#A090B544',.163,'M5.38 49L5.71 35.41M5.71 30L5.21 16.47');
    }
    if(is.pit(id)){
      const stripe='M7.46 49L6.86 38.9L8.27 34.52L7.42 29.13L7.93 26.06L7.01 12.14';
      if(id==='zola'){
        line(c,white,.364,stripe);
        line(c,gold,.87,back?'M2.26 36.14L3.2 31.48L2.62 25.02L3.74 19.03L3.08 12.16':
          'M3.31 27.14L2.62 25.02L3.74 19.03L3.08 12.16');
        if(!back){
          for(let i=-2;i<=2;i++){
            c.save();c.translate(5,31.33);c.rotate(Math.PI*.25);c.translate(i,0);
            line(c,'#7467728E',.071,'M0-2.35V2.35M-2.35 0H2.35');c.restore();
          }
        }
      }else{
        line(c,'#162535',1.37,stripe);line(c,gold,.87,stripe);
      }
    }
  });
  if(id==='jun'){
    band(c,b.skin,7.5,5.82);band(c,'#A995AC',13.16,.24);
    band(c,'#FFFAF6',13.41,.91);band(c,'#B4A4B6',14.27,.19);
  }
}
