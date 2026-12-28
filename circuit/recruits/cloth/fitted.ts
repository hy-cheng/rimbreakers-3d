import {type Pattern,is,aqua,cream,mint,white,ice} from './design';
import {both,clip,dot,fill,gold,line,star,type Ctx} from './ink';

function hibiscus(c:Ctx,x:number,y:number,r:number,a:number){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
  for(let j=0;j<5;j++){
    c.rotate(Math.PI*.4);
    fill(c,'#E8C5FF','M0 0C-.06 .21-.74 .46-.45 .78Q-.53 .97-.2 .97Q-.1 1.1 .04 .98Q.32 1.03 .3 .82C.47 .51 .2 .28 0 0');
    fill(c,'#BB85DD','M-.01 .04L-.36 .74L-.12 .47L-.23 .83L-.05 .5L.07 .78L.03 .35L.23 .68L.1 .25Z');
    line(c,'#8555A4',.045,'M-.01 .01Q.02 .57-.35 .94');
  }
  dot(c,'#6E4091',0,0,.13);
  line(c,'#FFE7FE',.075,'M0 .02Q.07 .34 .4 .38');
  for(let j=0;j<4;j++)dot(c,white,.3+j*.084,.36+.048*Math.sin(j*2),.047);
  c.restore();
}
function reef(c:Ctx,p:Pattern,d:string,x:number,y:number,r:number){
  clip(c,d,()=>{
    fill(c,p.team?.secondary??'#8860B5',d);
    fill(c,'#5A348F80','M4 59Q8 68 11 68Q8 67 6 61M4 65L10 70L6 66L11 67L6 63M7 59L10 52L11 58L8 53Z');
    c.save();c.translate(x,y);c.scale(r,r);
    for(const [dx,dy,rad,a] of [[0,0,1.8,.4],[-.28,3.27,1.35,1.74],[.42,5.94,1.61,.7],[-.27,-3.36,1.45,2.1],[.27,-6.27,1.57,-.4]]){
      hibiscus(c,dx,dy,rad,a);
      fill(c,'#E5BCFD',`M${dx+.36} ${dy+1.3}q .39 .85 1.75 .83q-.36-.67-1.75-.83m-.82 0q-.59 .65-1.78 .16q.46-.35 1.78-.16`);
    }
    c.restore();
  });
}
function crescent(c:Ctx){
  c.save();c.translate(-4.08,74.05);c.rotate(.37);
  fill(c,gold,'M.94 1.35C-1.26 1.46-1.11-1.34 1.1-.94C-.06-2.36-2.14-.95-1.57 .56Q-.92 2.19 .94 1.35Z');
  star(c,.75,.41,.55,cream,4);star(c,1.36,-.15,.28,gold,4);
  star(c,-1.4,-1.35,.55,'#2F2B67',4);star(c,-.64,-2.12,.24,gold,4);
  c.restore();
}

// One continuous panel from the high zip collar to the cycling hem.
export function relay(c:Ctx,p:Pattern){
  both(c,()=>{
    const seam='M5.74 82C5.37 76 4.64 74.5 4.46 71C4.32 65 4 64.6 5.72 60C7.67 54.8 7.81 49.3 7.31 42';
    fill(c,p.team?.secondary??ice,seam+'H8.67C8.97 49.43 8.68 54.95 6.81 59.89C5.28 63.94 5.54 66.29 5.87 71C6.08 73.94 6.56 77.29 6.35 80.61Z');
    line(c,'#111F5655',.103,seam);
  });
}

export function fittedTop(c:Ctx,id:string,back:boolean,p:Pattern){
  if(is.ninja(id)){
    if(back){
      fill(c,p.team?.deep??'#281633','M-10 77Q0 82 10 77Q1 74 0 72Q-2 75-10 77');
      line(c,'#724979',.1,'M-9 77Q-4 76.3 0 72Q4 76.3 9 77M0 72V60');
    }
    both(c,()=>{
      const route='M5.85 83C4.15 77 9.3 74.3 7.04 70.2C5.58 67.1 5.24 64.37 6.42 60.2';
      fill(c,p.team?.secondary??'#21142F',route+'H14V83Z');
      line(c,'#160D22',.76,route);line(c,aqua,.296,route);
      line(c,'#EDFEFF',.074,'M6.44 68.83Q5.15 65.21 5.92 61.81');
    });
  }else if(id==='lani'||id==='maris'){
    both(c,()=>{
      const edge='M8.28 74.48L5.68 70Q4.26 65.31 5.86 60.26';
      reef(c,p,edge+'H14V76Z',6.68,66.58,id==='maris'?1.14:1);
      line(c,'#513378',.91,edge);line(c,white,.56,edge);
      line(c,'#D6ADEB',.12,'M7.23 71.95L6.07 69.9Q4.8 65.3 6.22 60.71');
    });
  }else if(id==='liv'){
    both(c,()=>{
      const side='M7.69 76.23Q3.6 69 4.58 65.11L5.8 60.8';
      fill(c,p.accent,side+'H14V79Z');line(c,'#261E4A',.7,side);line(c,mint,.42,side);
      line(c,gold,.12,'M7.71 74.78Q4.03 69 4.99 65.37L6.37 60.66');
    });
    if(!back)crescent(c);
  }else if(id==='paloma'){
    both(c,()=>{
      const edge='M8.46 75.31L5.57 71.31L6.09 71.85L4.32 69.59L6.48 65.64L5.04 60.14';
      fill(c,p.edge,edge+'H14V77Z');line(c,p.accent,.75,edge);line(c,p.shirt,.34,'M8.52 74.67L5.01 69.58L7.08 65.74L5.64 60.25');
    });
  }else if(id==='reina'){
    fill(c,p.edge,back?'M-12 71L10 64L12 60H-12Z':'M-9 60Q-3 62 10 71V60H-9Z');
    both(c,()=>{
      const edge='M7.07 77Q4.56 70.67 5.43 67.9L6.88 60.3';
      fill(c,p.edge,edge+'H12V77Z');
      line(c,white,1.02,edge);
      line(c,white,.62,'M8.55 76.2Q5.96 70.41 6.93 67.95L8.36 60.3');
    });
  }else if(id==='ren'){
    relay(c,p);
  }
}

export function fittedBottom(c:Ctx,id:string,back:boolean,p:Pattern){
  if(id==='ren'){relay(c,p);return;}
  both(c,()=>{
    if(id==='lani'||id==='maris'){
      const edge='M5.85 61Q7.02 56.88 6.92 44.3';
      reef(c,p,edge+'H14V62Z',8.72,52.55,id==='maris'?1.18:1.09);
      line(c,'#332455',.98,edge);line(c,white,.65,edge);
    }else if(id==='liv'){
      const edge='M5.89 61.5C6.6 55 6.16 50.5 5.75 44.9';
      fill(c,p.accent,edge+'H14V61.5Z');line(c,gold,.28,edge);
      line(c,mint,.51,'M6.78 62Q7.82 56.3 11.52 53.68');
      star(c,8.65,50.03,1.49,gold,8);star(c,7.38,52.34,.47,cream,4);
      star(c,7.23,48.67,.43,gold,4);star(c,10.3,51.76,.52,gold,4);
    }else if(id==='paloma'){
      const edge='M5.19 61.2L7.64 56.5L5.18 52.32L8.55 45.1';
      fill(c,p.edge,edge+'H14V62Z');
      line(c,p.accent,.71,edge);
      line(c,p.shirt,.46,'M5.72 61.17L8.23 56.51L5.83 52.31L9.12 45.42');
      line(c,p.accent,.52,'M0 48.22H6.97');
    }else if(id==='reina'){
      const border='M6.12 62Q6.11 53.11 7.19 44.6';
      fill(c,p.shirt,border+'H15V63Z');line(c,white,2.14,border);line(c,p.edge,.6,border);
    }else if(is.ninja(id)){
      const stripe='M6 62Q8.51 56.2 8.29 45';
      fill(c,p.team?.secondary??'#281631',stripe+'H15V62Z');line(c,aqua,.32,stripe);
      line(c,'#1D1024',.15,'M3 60L.32 51L.1 47');
    }
  });
  if(!back&&is.ninja(id))line(c,'#1C1027',.12,'M0 61V51');
}
