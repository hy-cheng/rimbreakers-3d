import type { Paint, Point } from './platformMesh';

export const fadedCloth=[0xb8aa95,0x727e82,0xa88b78,0xc5bfae,0x55575b,0x886d67,0x939781];

// Lines project out from window brackets. Clothes follow the sag of the
// line at the pegs and twist away from the masonry at the hem.
export function washing(p:Paint,x:number,y:number,z:number,side:number,variant:number,count=5){
  const half=count*.44;
  const height=(u:number)=>y+.33*(u/half)**2;
  const depth=z+side*.89;
  for(const d of [-half,half]){
    p.rod([x+d,height(d),z],[x+d,height(d),depth],.029,0x373b44);
    p.rod([x+d,height(d)-.53,z],[x+d,height(d),depth],.017,0x56443d);
  }
  for(let j=0;j<count;j++){
    const a=-half+j*.88,b=a+.88,u=a+.44;
    p.rod([x+a,height(a),depth],[x+b,height(b),depth],.016,0x403a3b);
    const kind=(variant+j*3)%5, tint=fadedCloth[(variant*3+j*5)%fadedCloth.length];
    const len=[1.12,.85,1.32,.78,1.06][kind];
    const cloth=(f:number,t:number,raised=0):Point=>[
      x+u+f+.1*t, height(u+f)-len*t,
      depth+side*(raised+.05+.23*t+.07*Math.sin(f*22+j)*(.4+t))];
    for(let k=0;k<10;k++){
      const l=(k-5)*.067,r=l+.067;
      const bottom=kind===2&&(k===4||k===5)?.36:1;
      const light=.85+.15*Math.cos(k*1.45+j);
      p.quad(cloth(l,0),cloth(r,0),cloth(r,bottom),cloth(l,bottom),tint,light);
      if(kind===0)for(const t of [.83,.9])
        p.quad(cloth(l,t,.021),cloth(r,t,.021),cloth(r,t+.034,.021),cloth(l,t+.034,.021),0x655954);
    }
    for(const d of [-1,1]){
      if(kind===1||kind===3)p.quad(cloth(d*.33,0),cloth(d*.46,.14),cloth(d*.42,.44),cloth(d*.33,.34),tint,.87);
      p.box(...cloth(d*.27,0),.04,.14,.07,0xc89a6b);
    }
  }
}

// Broad patches of exposed render read in the broadcast camera. Keep the
// dark salt and rain tracks concentrated along seams and drip edges.
export function spall(c:CanvasRenderingContext2D,w:number,h:number,seed:number){
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  c.save();
  c.scale(w,h);
  for(let i=0;i<55;i++){
    let x=rand(),y=rand();
    if(i%3===0)y=.99-rand()*.14;
    if(i%4===0)x=i%8?.03:.97;
    const radius=.012+rand()**3*.071;
    for(let j=0;j<38;j++){
      const a=rand()*6.28,d=rand()*radius;
      const u=x+Math.cos(a)*d,v=y+Math.sin(a)*d;
      c.fillStyle=['#56351f50','#77574859','#fff3d24d','#5248404d'][j%4];
      c.fillRect(u,v,.002+rand()*radius*.56,.004+rand()*radius*.35);
    }
    if(i%4===0){
      const g=c.createLinearGradient(0,y,0,y+.23);
      g.addColorStop(0,'#492c1f80');g.addColorStop(1,'#381f1000');
      c.fillStyle=g;
      for(let k=0;k<6;k++)c.fillRect(x+rand()*.046,y,.003+rand()*.011,rand()*.23);
    }
  }
  c.restore();
}
