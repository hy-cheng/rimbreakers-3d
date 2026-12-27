import { Paint, type Point, type Paper, type Rand } from './platformMesh';

const iron=0x12393d, enamel=0x206756, mint=0x67aa83, stone=0xe5c79f;
const gold=0xfdd102, tau=2*Math.PI;
const paths=[
  'M-15 0 L-19 0 Q-23 0 -24 3 T-29 12 Q-33 17 -33 26 L-34 42',
  'M-20 0 C-24 0 -23 -5 -26 -6 Q-31 -8 -39 -4',
  'M-24 2 Q-30 -2 -39 2',
  'M-28.5 -8.82 Q-23 -10 -24.28 -6.28 L-24.38 -4.8',
  'M-18 10 C-17 16 -25 12 -27 18 Q-29 25 -23 30',
  'M0 10 Q-1 17 2 20 C8 26 3 27 -2 32 L-4 42',
  'M-32 25 C-22 33 -7 19 2 22 S17 21 22 15 L23 9',
  'M-17 30 Q-14 24 -13 15 L-12 10',
  'M-21 34 Q-8 27 2 32 T39 30',
];

// The lawn, footpaths and furniture share world coordinates. Crossings are
// filled last so that the kerb stones never run across another footpath.
export function lawns(c:Paper,rand:Rand) {
  c.fillStyle='#6d943b';
  c.fillRect(-42,-42,84,84);
  for(let i=0;i<5000;i++){
    const x=rand()*84-42,z=rand()*84-42;
    c.fillStyle=i%3?'#b7d95d48':'#335f3f57';
    c.beginPath();
    c.ellipse(x,z,.34+rand()*1.3,.12+rand()*.96,rand()*3,0,tau);
    c.fill();
  }
  c.save();
  c.lineJoin=c.lineCap='round';
  for(const [t,w] of [['#555d45',2.88],['#efd9ad',2.76],['#b39174',2.45],['#e4c595',2.34]] as const){
    c.strokeStyle=t;c.lineWidth=w;
    for(const path of paths)c.stroke(new Path2D(path));
    for(const [x,z,r] of [[-29,5.55,4.15],[-28.65,-3.6,3.61],[2,22,4.52]]){
      c.beginPath();c.arc(x,z,r,0,tau);c.stroke();
    }
  }
  c.fillStyle='#e4c595';
  for(const [x,z,r] of [[-29,5.55,4.27],[-28.65,-3.6,3.71],[2,22,4.59]]){
    c.beginPath();c.arc(x,z,r,0,tau);c.fill();
  }
  c.strokeStyle='#b7927366';c.lineWidth=.063;c.lineCap='butt';
  c.setLineDash([.038,.74]);c.lineWidth=2.29;
  for(const path of paths)c.stroke(new Path2D(path));
  c.restore();
  // The outer walk meets the apartment stoops and runs below the viaduct.
  c.fillStyle='#bcac96';
  c.fillRect(-42,-42,4.05,84);c.fillRect(-42,37.9,84,4.1);
  c.fillStyle='#827c73';
  for(let i=-42;i<42;i++){
    c.fillRect(-42,i,4,.043);c.fillRect(i,37.9,.043,4.1);
  }
  for(let i=0;i<48000;i++){
    const x=rand()*84-42,z=rand()*84-42;
    if(x>-17&&x<17&&z<12)continue;
    c.fillStyle=i%3?'#24362839':'#ffefc869';
    c.fillRect(x,z,.026+rand()*.12,.075);
  }
}

// Slatted ironwork benches. Sideways seats run along the cross-garden walk.
export function bench(p:Paint,x:number,z:number,alongZ:boolean,front:number) {
  const pt=(s:number,y:number,t:number):Point=>alongZ?[x+t*front,y,z+s]:[x+s,y,z+t*front];
  const slat=(d:number,h:number,t:number,thickness:number,color:number)=>
    p.box(...pt(0,h,d),alongZ?t:2.34,thickness,alongZ?2.34:t,color);
  for(let i=0;i<4;i++)slat(.251-.143*i,.475,.13,.056,i===0?mint:enamel);
  for(let i=0;i<4;i++)slat(-.237-i*.033,.613+i*.146,.077,.123,i===3?mint:enamel);
  for(const s of [-.91,.91]){
    const pipe=(t:number,h:number,d:number,y:number,r=.041)=>
      p.rod(pt(s,h,t),pt(s,y,d),r,iron,r,5);
    pipe(-.316,-.037,-.14,.45,.06);pipe(.315,-.037,.163,.45,.06);
    pipe(-.29,.404,.298,.404,.064);pipe(-.18,.4,-.352,1.138,.059);
    pipe(-.27,.74,.21,.74);pipe(.21,.74,.28,.665);pipe(.28,.665,.21,.49);
    for(const t of [-.303,.307])p.post(pt(s,0,t)[0],pt(s,0,t)[2],-.037,.039,.105,iron);
  }
}

// Weathered copper bandstand, open between the eight cast-iron columns.
// Only the forward facet is open at its base, directly onto the steps.
export function bandstand(p:Paint,x:number,z:number) {
  const radial=(i:number,r:number,y:number):Point=>[x+r*Math.cos((i-.5)*tau/8),y,z+r*Math.sin((i-.5)*tau/8)];
  const sandstone=0xcda879,edge=0xf3dcb4;
  const ring=(y:number,r:number,top:number,t:number,col:number)=>{
    for(let i=0;i<8;i++){
      p.quad(radial(i,r,y),radial(i+1,r,y),radial(i+1,t,top),radial(i,t,top),
        col,[.8,.94,1.07,1.23,1.07,.8,.57,.56][i]);
    }
  };
  ring(-.04,3.14,.17,3.14,sandstone);ring(.17,3.14,.24,3,stone);
  ring(.24,3,.94,3,sandstone);ring(.94,3,1,3.13,edge);
  ring(1,3.13,1.09,3.13,stone);ring(1.09,3.13,1.09,0,0xe3bc88);
  for(let i=0;i<6;i++){
    const y=1.09-i*.184,u=x+3.03+i*.324;
    p.box(u,y/2-.024,z,.337,y+.032,2.44,sandstone);
    p.box(u,y-.034,z,.368,.066,2.49,edge);
  }
  for(const s of [-1,1]){
    for(let j=0;j<=5;j++){
      const y=1.09-j*.184;
      p.post(x+3.07+.324*j,z+s*1.18,y-.084,y+.92,.044,iron);
    }
    p.rod([x+2.7,2.22,z+s*1.18],[x+4.98,.92,z+s*1.18],.055,enamel);
  }
  for(let i=0;i<8;i++){
    const [u,,v]=radial(i,2.94,0);
    p.post(u,v,1.06,4.09,.085,enamel);
    for(const [y,h,r,col] of [[1.08,.51,.132,iron],[1.59,.084,.147,enamel],[2.05,.07,.107,mint],
      [3.83,.09,.141,mint],[3.91,.24,.16,enamel]])p.post(u,v,y,y+h,r,col);
    const a=radial(i,2.94,0),b=radial(i+1,2.94,0);
    const along=(t:number,y:number):Point=>[a[0]+t*(b[0]-a[0]),y,a[2]+t*(b[2]-a[2])];
    if(i){
      for(const y of [1.22,1.99])p.rod(along(0,y),along(1,y),.053,enamel);
      for(let j=1;j<11;j++)p.rod(along(j/11,1.23),along(j/11,2),.027,iron,.027,4);
    }
    for(let j=0;j<12;j++){
      const arch=(k:number)=>along(k/12,3.22+.79*Math.sin(k*Math.PI/12)**.62);
      p.rod(arch(j),arch(j+1),.053,enamel,.053,5);
      if(j&&j%2===0)p.rod(arch(j),along(j/12,4.13),.03,iron,.03,4);
    }
    p.rod(along(.5,4.09),along(.5,3.65),.023,iron);
    const [lx,,lz]=along(.5,0);
    p.post(lx,lz,3.38,3.66,.096,0xffeac1,.141);
    p.post(lx,lz,3.66,3.74,.165,iron,.048);
    p.post(lx,lz,3.34,3.4,.031,iron,.112);
    p.rod(radial(i,3.55,4.25),radial(i,2.32,4.54),.048,mint);
    p.rod(radial(i,2.32,4.54),radial(i,.46,5.48),.048,mint);
  }
  ring(4.07,3.56,4.17,3.56,0x133635);ring(4.17,3.59,4.26,3.59,enamel);
  ring(4.26,3.59,4.54,2.32,0x35746b);ring(4.54,2.32,5.48,.46,0x2b5e58);
  ring(5.48,.46,5.58,0,iron);
  p.post(x,z,5.52,5.81,.34,iron,.18);
  p.post(x,z,5.8,6.12,.105,gold,.033);
}

// Cast-stone fountain beside the shady branch of the walk.
export function basin(p:Paint,x:number,z:number) {
  const pt=(i:number,y:number,r:number):Point=>[x+r*Math.sin(i*tau/24),y,z+r*Math.cos(i*tau/24)];
  function course(y:number,r:number,h:number,t:number,color:number) {
    for(let i=0;i<24;i++)p.quad(pt(i,y,r),pt(i+1,y,r),pt(i+1,h,t),pt(i,h,t),color,
      h===y?1.04:.86+.32*Math.cos((i+3)*tau/24)+(i%2)*.036);
  }
  course(-.035,2.46,.14,2.41,0xad8e6b);
  course(.14,2.41,.52,2.32,stone);course(.52,2.32,.56,2.4,iron);
  course(.56,2.4,.68,2.4,0xd7b481);course(.68,2.4,.68,2.05,0xffe2b7);
  course(.68,2.05,.53,2.05,0x726550);course(.55,2.07,.55,0,0x46a4ac);
  for(const [h,r,y,t,c] of [[.53,.63,.77,.55,stone],[.77,.55,.95,.4,0x4b8076],
    [.95,.4,1.44,.19,enamel],[1.44,.19,1.72,1.19,enamel],
    [1.72,1.19,1.82,1.22,0xb5ceb4],[1.82,1.22,1.85,.08,0x76d7dd],
    [1.85,.11,2.5,.036,0xd8ffff]])course(h,r,y,t,c);
  for(let i=0;i<24;i+=3){
    const fall=(u:number)=>pt(i,1.85-1.3*u*u,1.2+.37*u);
    for(let j=0;j<4;j++)p.rod(fall(.25*j),fall(.25*(j+1)),.023,0xd1fdff,.034,4);
    for(const r of [1.55,1.72])p.quad(pt(i-.59,.567,r),pt(i+.36,.567,r+.023),
      pt(i+.53,.567,r+.076),pt(i-.27,.567,r+.064),0xaaf0df);
  }
}

export function terrace(p:Paint,x:number,z:number) {
  for(const [dx,dz] of [[-3.22,.23],[.09,-1.39],[2.95,.98]]){
    const u=x+dx,v=z+dz;
    p.post(u,v,-.03,3,.035,iron);
    p.post(u,v,-.038,.13,.39,iron);
    p.post(u,v,.73,.82,.72,0x995938);
    p.post(u,v,.82,.82,.72,0xe1a760,0);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      const rim=(add:number,y:number):Point=>[u+1.69*Math.sin(a+add),y,v+1.69*Math.cos(a+add)];
      const tint=j%3===0?0xffdaac:0xd74a31;
      p.quad(rim(0,2.41),rim(tau/12,2.41),[u,3,v],[u,3,v],tint,1+.3*Math.cos(a));
      p.quad(rim(0,2.26),rim(tau/12,2.26),rim(tau/12,2.42),rim(0,2.42),tint,.72);
    }
    for(let j=0;j<3;j++){
      const a=tau*j/3+dx,tx=u+1.04*Math.cos(a),tz=v+1.04*Math.sin(a);
      p.post(tx,tz,.4,.47,.285,enamel);p.post(tx,tz,.47,.47,.285,mint,0);
      for(const s of [-1,1]){
        const lx=tx+.115*Math.cos(a)+s*.21*Math.sin(a),lz=tz+.115*Math.sin(a)-s*.21*Math.cos(a);
        p.post(lx,lz,-.03,.92,.032,iron);
        p.rod([tx,.433,tz],[tx-.25*Math.cos(a)+s*.21*Math.sin(a),-.023,tz-.25*Math.sin(a)-s*.21*Math.cos(a)],.036,iron);
        p.rod([lx,.847,lz],[tx+.246*Math.cos(a),.89,tz+.246*Math.sin(a)],.06,enamel);
      }
    }
  }
}

const blossoms=[0xe84474,0xfda6bb,0xfff5e4,0x9391ed,0x8cc8ff,0xf192b7];
export function flowerBed(p:Paint,x:number,z:number,rx:number,rz:number,n:number,rand:Rand,hue:number) {
  const top=(i:number,y:number,r=1):Point=>[x+rx*r*Math.cos(i*tau/24),y,z+rz*r*Math.sin(i*tau/24)];
  for(let i=0;i<24;i++){
    p.quad(top(i,-.04),top(i+1,-.04),top(i+1,.198),top(i,.198),i%3?0x947863:0xa5816e,.79+.23*Math.sin(i*tau/24));
    p.quad(top(i,.198),top(i+1,.198),top(i+1,.198,.91),top(i,.198,.91),stone);
    p.quad(top(i,.198,.91),top(i+1,.198,.91),[x,.15,z],[x,.15,z],0x4b4f28);
  }
  // Pointed leaves and bursts of petals, visible both from above and
  // in the very low, foreshortened downcourt view.
  for(let i=0;i<n;i++){
    const a=i*2.4,r=Math.sqrt((i+.3)/n)*.87;
    const u=x+Math.cos(a)*r*rx,v=z+Math.sin(a)*r*rz;
    const y=.27+rand()*.19+.39*(1-r);
    for(let j=0;j<6;j++){
      const b=a+2.39*j,dx=Math.cos(b),dz=Math.sin(b);
      p.quad([u,.15,v],[u+.17*dx-.154*dz,y*.78,v+.17*dz+.154*dx],
        [u+.36*dx,y*.99,v+.36*dz],[u+.17*dx+.13*dz,y*.67,v+.17*dz-.13*dx],
        j%2?0x579e37:0x2f742a,.7+rand()*.59);
    }
    const color=blossoms[(hue+(rand()>.68?1:0))%blossoms.length];
    for(let j=0;j<3;j++){
      const t=a+j*2.4,du=u+.12*Math.sin(t),dv=v+.12*Math.cos(t);
      const cy=y+.045+rand()*.139;
      const tip=(k:number,h:number):Point=>[du+.115*Math.cos(k*tau/5),cy+h+.069*Math.sin(k*tau/5),dv+.102*Math.sin(k*tau/5)];
      for(let k=0;k<5;k++)p.quad([du,cy-.05,dv],tip(k,0),tip(k+.5,.066),tip(k+1,0),color,.56+rand()*.68);
      p.quad([du-.031,cy+.036,dv],[du,cy+.082,dv-.04],[du+.039,cy+.032,dv],[du,cy+.01,dv+.025],0xffefe6);
    }
  }
}
