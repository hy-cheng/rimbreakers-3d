import {BufferGeometry,DoubleSide,DynamicDrawUsage,Float32BufferAttribute,Mesh,MeshBasicMaterial,
  type Scene,type Vector3} from 'three';
import type {CourtCamera} from '../court';
import {mobileBudget} from '../mobileBudget';
import {armJoint,Joint as J,legJoint,smooth,v} from '../toon/mesh';
import type {Moment} from './moment';
import type {Frame} from './performance';

type Actor={b:{unit:number};frame?:Frame};
type Context=CanvasRenderingContext2D;
const ticks=12,cream='#fff4cd',gold='#FDD102',outline='#301938';

// A tapered brush ribbon through the sampled ball path. All three strokes
// share a single history. The cast and the iron have written depth first.
function brush(scene:Scene,inner:number,outer:number,order:number){
  const geometry=new BufferGeometry();
  const points=new Float32BufferAttribute(new Float32Array(ticks*6),3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',points);
  const index:number[]=[];
  for(let i=0;i<(ticks-1)*2;i+=2)index.push(i,i+1,i+2,i+2,i+1,i+3);
  geometry.setIndex(index);
  const material=new MeshBasicMaterial({side:DoubleSide,transparent:true,depthWrite:false,
    depthTest:true,toneMapped:false,forceSinglePass:true});
  // A previous hand position can be in front of today's jersey. Keep the
  // perspective projection of every point but put the ink on the far plane
  // of the cast buffer. Only pixels clear of the athletes, ball and iron
  // survive the depth test, including when the camera reverses.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z=gl_Position.w*.99999;');
  };
  const mesh=new Mesh(geometry,material);
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=order;
  scene.add(mesh);
  function point(i:number,at:Vector3,normal:Vector3,width:number){
    const l=width*inner,r=width*outer;
    points.setXYZ(2*i,at.x+normal.x*l,at.y+normal.y*l,at.z+normal.z*l);
    points.setXYZ(2*i+1,at.x+normal.x*r,at.y+normal.y*r,at.z+normal.z*r);
  }
  function paint(count:number,color:string,alpha:number){
    mesh.visible=count>2&&alpha>.01;
    if(!mesh.visible)return;
    material.opacity=alpha;
    material.color.set(color);
    points.needsUpdate=true;
    geometry.setDrawRange(0,6*(count-1));
  }
  function dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}
  return {point,paint,dispose};
}

// A single ink impression at the scoop fake or at the start of the retreat.
// Keep it on the old line in court space. Drawing under the solid cast avoids
// a second face or ball inside a player during the return.
function impression(c:Context,cam:CourtCamera,pose:Vector3[],color:string,alpha:number){
  const points=pose.map(q=>cam.project(q.x,q.z,q.y));
  if(!points.length||points.some(q=>q.scale<=0))return;
  const scale=42*points[J.Hip].scale;
  c.save();
  c.globalAlpha*=alpha;
  c.fillStyle=color;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';
  function line(a:number,b:number,d:number,w:number){
    const from=points[a],via=points[b],to=points[d];
    c.beginPath();c.moveTo(from.x,from.y);c.lineTo(via.x,via.y);c.lineTo(to.x,to.y);
    c.lineWidth=w*scale;c.stroke();
  }
  line(J.Hip,J.Spine,J.Chest,.34);
  line(J.Chest,J.Neck,J.Head,.22);
  for(const side of [-1,1] as const){
    const a=armJoint(side),k=legJoint(side);
    line(J.Chest,a,a+1,.115);line(a+1,a+2,a+3,.096);
    line(J.Hip,k,k+1,.17);line(k+1,k+2,k+2,.12);
  }
  const head=points[J.Head],ball=points[19];
  c.beginPath();c.arc(head.x,head.y,.17*scale,0,Math.PI*2);c.fill();
  c.lineWidth=.035*scale;c.strokeStyle=cream;
  c.beginPath();c.arc(ball.x,ball.y,.136*scale,0,Math.PI*2);c.stroke();
  c.restore();
}

// Broken pairs of hand-cut glints. Keep the inner half metre open for
// the net and the gripping hand. Never paint over a face or the HUD.
function glints(c:Context,cam:CourtCamera,m:Moment){
  if(m.hitAge<0||m.hitAge>=11||m.strength<.25)return;
  const at=cam.project(m.focus.x,m.focus.z,m.focus.y);
  if(at.scale<=0)return;
  const t=m.hitAge,hit=t<2,w=m.strength*(m.dunk?1:.55);
  const scale=42*at.scale;
  const travel=m.reduced?0:1-(1-t/11)**2;
  const opacity=(.52+.48*w)*(1-smooth((t-1)/9))*(m.reduced?.48:1);
  const count=m.reduced?4:w>.7?(mobileBudget()?8:12):w>.4?8:4;
  c.save();
  c.translate(at.x,at.y);
  c.scale(scale,scale);
  for(let i=0;i<count;i++){
    const side=i%2?-1:1,j=i>>1;
    const angle=[-.32,.16,-.92,.64,-.11,-.72][j]+.074*side;
    const reach=[1.43,.79,1.14,.56,.66,.62][j]*(side<0?.88:1);
    const from=.54+travel*(.72+.76*w)+.075*j;
    const len=reach*(.22+.78*w)*(1-.87*travel);
    const width=(hit?.132:.082)*(.32+.68*w)*(1-.7*travel);
    c.save();
    c.scale(side,1);c.rotate(angle);
    c.globalAlpha*=opacity;
    c.fillStyle=m.color;
    c.beginPath();c.moveTo(from,0);c.lineTo(from+.31*len,-width);
    c.lineTo(from+len,-1.22*width);c.lineTo(from+.45*len,.27*width);
    c.lineTo(from+.55*len,.72*width);c.closePath();
    c.strokeStyle=outline;c.lineWidth=.014*(1-travel);
    c.stroke();c.fill();
    c.fillStyle=hit?cream:m.kind==='death'?gold:cream;
    c.beginPath();c.moveTo(from+.05*len,0);c.lineTo(from+.32*len,-width*.58);
    c.lineTo(from+.85*len,-width);c.closePath();c.fill();
    c.restore();
  }
  c.restore();
}

export function createMomentInk(scene:Scene){
  const under=brush(scene,-1,1,2),core=brush(scene,-.40,.02,3),skip=brush(scene,1.20,1.37,4);
  const path=Array.from({length:ticks},()=>v()),echo=Array.from({length:20},()=>v());
  const tangent=v(),normal=v(),behind=v(),last=v();
  let id=-1,count=0,age=-1,fake=-1;
  function hide(){for(const b of [under,core,skip])b.paint(0,cream,0);}
  function reset(){id=age=fake=-1;count=0;hide();}
  function sample(m:Moment|undefined,actors:readonly Actor[]){
    if(!m){if(id>=0)reset();return;}
    if(id!==m.id){reset();id=m.id;}
    if(age===m.age||m.reduced)return;
    age=m.age;
    const a=actors[m.owner],f=a?.frame;
    const beat=m.kind==='shake'?53:m.kind==='stepback'?59:-1;
    if(beat>=0&&fake<0&&age>=beat&&age<beat+3&&f){
      for(let i=0;i<19;i++)echo[i].copy(f.pose[i].at).add(f.origin).multiplyScalar(a.b.unit);
      echo[19].copy(m.ball);
      fake=age;
    }
    if(m.strength<.45||m.hitAge>=0||m.landAge>=0||m.power<m.strength||
      (m.dunk&&(m.launchAge<0||m.progress>.925))){count=0;return;}
    if(count&&m.ball.distanceToSquared(path[0])>.75**2)count=0;
    count=Math.min(mobileBudget()?8:ticks,count+1);
    for(let i=count-1;i>0;i--)path[i].copy(path[i-1]);
    path[0].copy(m.ball);
  }
  function draw(c:Context,cam:CourtCamera,m:Moment|undefined){
    if(!m)return;
    glints(c,cam,m);
    if(fake>=0&&age-fake<23){
      const t=age-fake,fade=smooth(t/5)*(1-smooth((t-7)/16));
      impression(c,cam,echo,m.color,.35*fade);
    }
    if(count<3){hide();return;}
    const distance=path[0].distanceTo(path[count-1]);
    const alpha=.84*smooth((distance-.17)/.47)*m.strength*(m.dunk?1-smooth((m.progress-.76)/.165):1);
    if(alpha<.01){hide();return;}
    last.set(0,0,0);
    for(let i=0;i<count;i++){
      behind.subVectors(path[i],cam.lens.position).normalize();
      tangent.subVectors(path[Math.max(0,i-1)],path[Math.min(count-1,i+1)]);
      normal.crossVectors(behind,tangent).normalize();
      if(normal.dot(last)<0)normal.negate();
      last.copy(normal);
      const t=i/(count-1),w=(.057+.055*m.strength)*(1-t*t);
      under.point(i,path[i],normal,w);core.point(i,path[i],normal,w);skip.point(i,path[i],normal,w);
    }
    under.paint(count,m.color,alpha);core.paint(count,cream,alpha);
    skip.paint(count,m.color,mobileBudget()?0:.81*alpha);
  }
  function dispose(){under.dispose();core.dispose();skip.dispose();}
  return {sample,draw,reset,dispose};
}
