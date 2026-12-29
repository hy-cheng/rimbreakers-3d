import type { Fasten } from '../../heads/mane';
import { mix, tau, type Knot, type Point } from '../../heads/mesh';
import type { Form } from '../../heads/portrait';
import { dye, loft, pointOn, section, smooth, type Sculpt } from '../../heads/sculpt';
import type { ProMan } from '../men';

const ink='#18111B', chestnut='#472A27', highlight='#835147';
const grain:Point=[.31,0,.22];

// Sample the same horizontal sections as the skin, including the temples.
// Feather the fade against the skin around the ears and behind the jaw.
function shell(form:Form,a:number,y:number,push:number):Point{
  const [,w,f,b]=section(form.cuts,y),c=Math.cos(a),s=Math.sin(a);
  const z=c>0?form.z(s*w,y):(b+f+(f-b)*c)/2;
  return [(w+push)*s,y,z+c*push];
}

function crop(m:Sculpt,form:Form,id:ProMan,skin:string){
  const blond=id==='keon', buzz=id==='ellis', braid=['marcel','darius','lennox'].includes(id);
  const base=blond?'#F1BB74':ink, lit=blond?'#FFF1BB':chestnut;
  const edge=[[0,2.39],[.66,2.52],[.96,1.95],[1.23,-2.31],[1.51,-1.24],[1.79,-1.62],[2.32,-4.05],[Math.PI,-4.91]];
  m.grid(108,45,(u,v)=>{
    const a=tau*(u-.5), start=section(edge,Math.abs(a))[1], h=mix(start,6.615,v);
    const fade=smooth(-2.15,2.42,h), top=smooth(4,6.62,h);
    const waves=.5+.5*Math.sin(48*h*.39+Math.sin(10*a)*1.2+Math.sin(4*a)*3);
    const fleck=.5+.5*Math.sin(92*a+43*h)*Math.cos(41*a-13*h);
    const wave=buzz?.75*waves+.25*fleck:fleck;
    const lift=(buzz?.158:blond?.325:braid?.161:.22)*(.83+.38*wave);
    const p=shell(form,a,h,lift*(1-top));
    p[1]+=lift*(top+.53*smooth(1.9,4,h)*(1-top));
    const tint=dye(base,lit,wave*(buzz?.49:blond?.62:.22));
    return {p,c:dye(tint,skin,(1-fade)*(braid?.36:.58)),art:grain};
  },true);
}

// A grooved cord follows a parallel transported frame, avoiding rings
// that flip where a row passes over the crown and descends to a tie.
function cord(m:Sculpt,path:Knot[],phase:number,tip=false,braid=false){
  const rows=braid?56:26,frames=loft(path,[0,1,0],rows);
  m.grid(9,rows,(u,t,_i,j)=>{
    const a=u*tau,twist=a*2+phase+t*(braid?67:24);
    const grain0=.5+.5*Math.sin(twist);
    const ridge=1+(braid?.105:.068)*Math.sin(twist);
    const f=frames[j];
    const p=pointOn({...f,width:f.width*ridge,depth:f.depth*ridge},a);
    const light=.24+.52*grain0+.15*Math.cos(a);
    const color=dye(ink,phase%3<1?'#513130':'#352629',light);
    return {p,c:dye(color, dye('#A35720','#FFCA6A',light),tip?smooth(.54,.74,t):0),art:grain};
  },true);
}

function rows(m:Sculpt,fasten:Fasten,form:Form,id:'lennox'|'marcel'|'darius'){
  const long=id==='lennox', low=id==='marcel';
  const width=long?.368:low?.417:.248;
  const n=long?7:low?6:10;
  for(let i=-n;i<=n;i++){
    const a=i/n*1.43,c=Math.cos(a),s=Math.sin(a);
    const path:Knot[]=[];
    // Project each plait onto the exact surface all the way around.
    // The central row climbs to the crown; the lower rows hug the ears.
    for(let j=0;j<=18;j++){
      const t=j/18;
      const phi=.42+t*3.012;
      const y=(6.613*c+.05*Math.abs(s))*Math.sin(phi);
      const angle=Math.atan2(s,Math.cos(phi)*c);
      const point=shell(form,angle,y,.204+.06*Math.cos(t*7));
      point[1]+=.226*smooth(4,6.6,y);
      const meet=smooth(.87,1,t);
      path.push([mix(point[0],s*1.29,meet),mix(point[1],-1.31+c*.79,meet),mix(point[2],-6.13,meet),
        j===0?.074:width*(1-.13*meet)]);
    }
    cord(m,path,i+12,false,true);
  }
  if(id==='darius')return;
  const tie=long?'#98602D':'#2C1520';
  m.oval([0,-1.27,-6.21],[1.44,1.17,.86],tie);
  const tail=fasten([0,-1.27,-6.21],long?.28:.22,0,'bob');
  for(let j=0;j<(long?11:7);j++){
    const a=j*2.4,x=Math.sin(a),z=Math.cos(a);
    const y=long?-11.25+j*.39:-5.1+j*.35;
    const end=long?-9+1.6*z:-12.3+z*1.29;
    cord(tail,[[.75*x,-1.17,-6.49,.24],[1.47*x,-2.31,-7.58+z,.42],
      [2.19*x+.32,-3.61,-8.53+z*1.35,.36],[x*2.68-.53,y+.6,end+.26,.31],
      [x*2.92-.4,y,end,.055]],j,false,true);
  }
  if(long)for(const s of [-1,1]){
    m.tube([[s*3.6,1.26,3.86,.089],[s*4.11,-.29,3.24,.137],[s*3.94,-1.47,3.47,.089],
      [s*4.46,-2.83,3.49,.05],[s*4.26,-3.92,3.84,.008]],chestnut);
  }
}

function band(m:Sculpt,form:Form,color:string,height:number,width:number,offset=.49){
  m.grid(96,10,(u,v)=>{
    const a=(u-.5)*tau, y=height+width*(v-.5)-1.43*(1-Math.cos(a))+.14*Math.sin(a*2);
    const roll=.066*Math.sin(Math.PI*v)+.029*Math.sin(v*16+Math.cos(a*3));
    const p=shell(form,a,y,offset+roll);
    const light=v<.09||v>.91?.13:.82+roll;
    return {p,c:dye('#20182C',color,light),art:[.31,0,.18]};
  },true);
}

function twists(m:Sculpt,fasten:Fasten,id:'isaiah'|'trey'){
  if(id==='trey'){
    for(let i=0;i<26;i++){
      const a=i*2.4,s=Math.sin(a),c=Math.cos(a),t=Math.sqrt((i+.8)/26);
      const r=1+t*5.66,y=9.18-6.1*t*t+.5*Math.sin(i);
      cord(m,[[2.83*s*t,5.09-1.58*t,3.21*c*t-.4,.41],[.63*r*s,6.38-1.75*t,r*.71*c-.2,.625],
        [.94*r*s,y+1.45,r*.92*c-.31,.54],[r*s+.26,y+.51,r*c-.4,.43],
        [r*s+.23,y,r*c-.4,.095]],i,true);
    }
    return;
  }
  m.oval([0,4,-4.89],[3.83,3.18,3.19],ink);
  const tail=fasten([0,2.2,-1.3],.23,0,'bob');
  for(let j=0;j<19;j++){
    const a=j*2.4,x=Math.sin(a),c=Math.cos(a);
    const y=3.42+c*3.89-(j%3===1?7.1:0),z=-11.1+c*1.51;
    cord(tail,[[x*2,4.8,-3.76,.41],[x*3.68,6.4+c*1.86,-6.38,.798],
      [x*5.65,5.79+c*3.23,-8.73,.756],[x*5.92,y+1.18,z+.46,.65],
      [x*5.84+.17,y+.38,z,.55],[x*5.77+.17,y,z,.09]],j);
  }
}

function curls(m:Sculpt,id:'keon'|'royce'|'quinn'|'mateo'|'elias'){
  const blond=id==='keon',short=blond||id==='royce', waves=id==='elias'||id==='mateo';
  const color=blond?'#FFDA92':id==='quinn'?'#402626':'#251923';
  const rim=blond?'#FFF3BA':id==='elias'?'#65565B':highlight;
  const count=short?119:waves?48:65;
  for(let i=0;i<count;i++){
    const a=i*2.39996,c=Math.cos(a),s=Math.sin(a);
    const t=Math.sqrt((i+.5)/count), r=t*(waves?4.94:4.75);
    const h=6.43-1.15*t*t-2.19*t**5+(waves?.26:.03)*Math.sin(i*2);
    const w=(short?(blond?.45:.535):waves?1.05:.927)*(.95+.11*Math.sin(i));
    const x=s*r,z=c*r*1.12-.44;
    const high=id==='royce'?.59:blond?0:.55;
    const y=h+high;
    const tint=dye(color,blond?'#C28A4D':ink,.22+.29*Math.sin(i*.74));
    m.oval([x,y,z],[w*1.13,w*1.16,w*1.28],tint,grain,10,7);
    const arc:Knot[]=[];
    for(let j=0;j<7;j++){
      const turn=-1.29+j*.69;
      const u=Math.sin(turn)*w*.93,k=Math.cos(turn)*w*1.04;
      arc.push([x+c*u+s*w*.51,y+k,z-s*u+c*w*.51,j===6?.025:w*.236]);
    }
    m.tube(arc,dye(tint,rim,.42),grain,[0,0,1],2,6);
  }
  if(!waves)return;
  // Sweep the crown around the temples and throw out the ends of Elias's
  // waves. Mateo keeps a sharper fade with a broken curl over the brow.
  const loose=id==='elias';
  for(let j=0;j<(loose?22:12);j++){
    const a=loose?j*tau/22:(j-5.5)*.22,c=Math.cos(a),s=Math.sin(a);
    const rimY=(loose?2.05:3.28)+.68*Math.sin(j*1.6);
    const side=loose?6.36:5.77;
    const knot=(r:number,h:number,l:number,w:number):Knot=>[s*r+c*l,h,c*r-s*l-.41,w];
    const sweep=[knot(2.25,5.93,.39,.44),knot(3.71,5.65,.97,.91),
      knot(5,4.48,.48,.73),knot(side-.55,rimY+.52,-.36,.59),
      knot(side,rimY,-.25,.295),knot(side+.46,rimY+.62,.14,.009)];
    m.tube(sweep,color,grain,[s,0,c]);
    m.tube(sweep.map(([x,y,z,w]):Knot=>[x+s*w*.9,y+.31*w,z+c*w*.9,w*.113]),rim,grain);
  }
  for(let i=0;i<3;i++){
    const x=-.51-i*.81;
    m.tube([[x+1.23,5.86,3.74,.67],[x,4.08,5.16,.638],
      [x-.42,2.78,5.55,.39],[x+.35,.83+i*.39,5.72,.184],[x,.17+i*.43,5.58,.011]],color,grain);
  }
}

function protector(m:Sculpt,form:Form,id:'damon'|'des'|'darius'){
  const mask=id==='darius';
  const frame=id==='damon'?'#D6DDE1':'#201C26',glint=id==='damon'?'#FFFFFF':'#797481';
  const edge=mask?.168:.106;
  for(const s of [-1,1]){
    const lens=(x:number,y:number):Point=>[s*x,y,5.884-.082*x*x];
    const loop:Knot[]=[];
    for(let j=0;j<=28;j++){
      const a=tau*j/28,c=Math.cos(a),t=Math.sin(a);
      const x=2.256+1.966*Math.sign(c)*Math.abs(c)**.68;
      loop.push([...lens(x,-2.018+Math.sign(t)*Math.abs(t)**.72*1.014+.081*x),edge]);
    }
    if(mask){
      m.tube([[s*2.98,-3.42,4.797,.37],[s*4.14,-2.79,4.24,.37],
        [s*4.38,-2.1,3.76,.32],[s*4.51,-1.43,3.12,.284]],frame);
    }else m.tube(loop,frame,[.42,0,.58],[0,0,1],2,8);
    m.tube([[s*3.96,-1.19,4.62,.087],[s*4.52,-1.38,3.09,.212],
      [s*4.96,-1.5,.58,.21],[s*4.72,-1.55,-1.03,.096]],frame);
    if(!mask)m.tube([[s*.66,-1.28,5.9,.013],[s*1.41,-.948,5.84,.05],
      [s*2.37,-.824,5.52,.012]],glint);
    if(mask){
      m.grid(28,6,(u,v)=>{
        const x=.13+u*4.47, y=-2.65-.43*Math.sin(Math.PI*u)-v*(.73+.65*Math.sin(u*Math.PI))+.7*u;
        const z=Math.max(form.z(s*x,y)+.126,5.86-.082*x*x-.76*v);
        return {p:[s*x,y,z],c:dye('#16121C','#564852',.238+.12*Math.sin(u*129+v*23)),art:grain};
      },false,s>0);
    }
  }
  m.tube([[-.48,-1.81,5.84,edge],[0,-1.63,5.96,edge],[.48,-1.81,5.84,edge]],frame);
  if(mask){
    m.tube([[0,-1.72,5.93,.24],[0,-2.91,6.066,.42],[0,-3.76,6.44,.372],
      [0,-4.107,6.19,.094]],frame,grain);
    m.grid(48,4,(u,v)=>{
      const a=1.025+u*(tau-2.05),y=-1.63+.87*v-.46*(1-Math.cos(a));
      return {p:shell(form,a,y,.214),c:frame,art:grain};
    },false);
  }
}

export function dress(id:ProMan,m:Sculpt,fasten:Fasten,form:Form,skin:string){
  if(id!=='damon'&&id!=='des')crop(m,form,id,skin);
  switch(id){
    case 'lennox':case 'marcel':case 'darius':rows(m,fasten,form,id);break;
    case 'trey':case 'isaiah':twists(m,fasten,id);break;
    case 'keon':case 'royce':case 'mateo':case 'quinn':case 'elias':curls(m,id);break;
  }
  if(id==='damon'||id==='des'||id==='darius')protector(m,form,id);
  if(id==='trey')band(m,form,'#FFF5EF',1.34,2.13);
  if(id==='royce')band(m,form,'#FF2881',1.49,1.14);
  if(id==='isaiah')band(m,form,'#FFE7C9',1.54,2.39);
  if(id==='lennox')band(m,form,'#046045',1.38,1.24,.674);
  if(id==='elias'){
    band(m,form,'#282331',1.52,1.62);
    for(const h of [.84,2.16])band(m,form,'#FFF4E5',h,.16,.624);
  }
  if(id==='marcel'||id==='ellis'||id==='mateo'||id==='damon'){
    for(const s of [-1,1]){
      const w=id==='mateo'?1.56:1.38;
      m.stroke([[s*.03,-4.31,.021],[s*.61,-4.36,.126],[s*w,-4.59,.091],
        [s*(w+.27),-4.85,.016]],form.at(.06),ink);
    }
  }
  if(id==='isaiah'){
    for(let i=-3;i<=3;i++){
      const x=i*1.03;
      cord(m,[[x,2.8,4.6-.15*x*x,.42],[x*1.14,4.94,3.88-.13*x*x,.642],
        [x*1.12,6.96-.139*x*x,1.3,.712],[x,7.12-.14*x*x,-1.83,.684],[x*.72,6.12,-4.93,.41]],i+3);
    }
  }
  if(id==='damon'){
    for(let j=-18;j<=18;j++){
      const x=j*.142, y=-5.96+.175*Math.abs(x)+.057*Math.sin(27*j);
      m.stroke([[x,y,.012],[x*.91,y-.428,.105],[x*.73,y-.871,.092],[x*.48,y-1.282,.014]],
        form.at(.052),dye('#4A464B','#DFE0D8',(.47+.235*Math.sin(7*j))*(1-Math.abs(x)/3)));
    }
  }
}
