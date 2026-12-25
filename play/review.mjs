// Test the installed layer and original renderer on serialized inputs.
import {createCast} from './cast';
import {renderMatch} from '../../../src/renderMatch';
import {CourtCamera,drawArenaAndCourt} from '../../../src/render/court';
import {VfxManager} from '../../../src/render/vfx';
import {rosterReady} from '../../../src/render/2d/illustratedVal';
import {loadPainting} from '../../../src/render/2d/paintedRoster';
import {planMotion,horizon} from '../../../src/render/2d/anticipation';
import {broadcastUniforms} from '../../../src/render/2d/teamUniform';
import {arenaLoading} from '../../../src/render/3d/arenaScene';
import clubs from '../../../src/leagueTeams.json';
const tick=1/60;
const wait=()=>new Promise(r=>requestAnimationFrame(r));
const makeCanvas=(w,h)=>{
  const c=document.createElement('canvas');
  c.width=w;c.height=h;return c;
};
window.openTake=async({rows,mode,width=360,height=840,dpr=2,live=false})=>{
  const camera=new CourtCamera();
  if(live)camera.setLiveBroadcast(true);
  camera.setCameraMode(mode);camera.resize(width,height);camera.resize(width,height,true);
  camera.floorNameScale=.7;
  const players=rows[0].state.players;
  await rosterReady;
  await Promise.all(players.map(p=>loadPainting(p.id)));
  broadcastUniforms(clubs[0].color,clubs[3].color);
  const canvas=document.getElementById('court');
  canvas.width=width*dpr;canvas.height=height*dpr;
  canvas.parentElement.style.cssText='position:relative;width:'+width+'px;height:'+height+'px';
  Object.assign(canvas.style,{width:width+'px',height:height+'px'});
  const ctx=canvas.getContext('2d');
  ctx.scale(dpr,dpr);

  const vfx=new VfxManager(false);
  camera.update(rows[0].state,tick);
  drawArenaAndCourt(ctx,camera,rows[0].state,0,0);
  while(arenaLoading(canvas))await wait();
  drawArenaAndCourt(ctx,camera,rows[0].state,0,0);
  if(!camera.arenaVisible)throw Error('Foundry failed to load');
  const arena=document.getElementById('arena-3d');
  const studio=createCast(rows[0].state);
  const slot=players.findIndex(p=>p.id==='dani_reyes');
  const combined=makeCanvas(canvas.width,canvas.height);
  const witness=makeCanvas(550,750);
  function follow(o,probe=false,w=witness.width,h=witness.height) {
    // Preserve the court viewing direction and projection while recentering
    // the inspection lens around the person who left the native frame.
    const cam=camera.lens.clone(),s=o.frame;
    const centre=s.pose[0].at.clone().add(s.origin);
    centre.y=Math.max(53,centre.y+5);
    centre.multiplyScalar(o.b.unit);
    const z=centre.clone().applyMatrix4(cam.matrixWorldInverse);
    const projected=centre.clone().project(cam);
    const pixels=height*.5*cam.projectionMatrix.elements[5]/(-z.z);
    const span=Math.max(2.95,1.35*o.b.height)*pixels;
    const box=span*w/h,full=box*height/width,view=cam.view;
    if(!view?.enabled)throw Error('Expected native camera crop');
    const left=view.offsetX+(.5+.5*projected.x)*view.width;
    const top=view.offsetY+(.5-.5*projected.y)*view.height;
    const scale=view.height/height;
    cam.setViewOffset(view.fullWidth,view.fullHeight,left-box/2*scale,top-full/2*scale,box*scale,full*scale);
    for(const actor of studio.actors)actor.model.group.visible=actor===o;
    studio.renderer.render(studio.scene,cam);
    for(const actor of studio.actors)actor.model.group.visible=true;
    const g=witness.getContext('2d');
    g.fillStyle='#293850';g.fillRect(0,0,w,h);
    const crop=canvas.width*h/w;
    g.drawImage(studio.renderer.domElement,0,(canvas.height-crop)/2,canvas.width,crop,0,0,w,h);
    if(probe){
      // Only actual wrists, elbows, shoulders, hips, knees and ankles.
      // Turning the hands cannot fake a visible swing in this view.
      g.fillStyle='#151d30';g.fillRect(0,0,w,h);
      const points=s.pose.slice(0,19).map(j=>{
        const p=j.at.clone().add(s.origin).multiplyScalar(o.b.unit).project(cam);
        return [w*(1+p.x)/2,h/2-p.y*w*canvas.height/canvas.width/2];
      });
      const line=(indices,color,t=7)=>{
        g.lineWidth=t;g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle=color;
        g.beginPath();
        for(const [index,j] of indices.entries())index?g.lineTo(...points[j]):g.moveTo(...points[j]);
        g.stroke();
        for(const i of indices){g.beginPath();g.arc(...points[i],t*.99,0,2*Math.PI);g.fill();}
      };
      line([0,1,2,3,4],'#75859f');
      line([5,6,7],'#61cdeb');line([12,13,14],'#f49078');
      line([5,12],'#bb95dd',8);line([8,15],'#fff',8);
      line([8,9,10],'#61cdeb',9);line([15,16,17],'#f49078',9);
    }
    return witness;
  }
  const draw=(i,render=true)=>{
    if(i+horizon>=rows.length)throw Error('No lookahead');
    const {state:s,i:time}=rows[i];
    planMotion(s,rows,i+1);
    camera.update(s,tick);vfx.update(s,camera,tick);
    const body=s.players[slot];
    const pos=camera.project(body.x,body.y,body.z);
    studio.sample(camera,s,s.live);
    if(!render)return {i:time,root:pos};
    ctx.clearRect(0,0,width,height);
    renderMatch(ctx,camera,s,s.live,vfx,false,true,undefined,true,undefined,studio);
    const g=combined.getContext('2d');
    g.drawImage(arena,0,0,canvas.width,canvas.height);
    g.drawImage(canvas,0,0);
    if(!camera.arenaVisible)throw Error('Lost venue');
    const ball=studio.ball.position;
    // Preserve the camera basis for orbiting the actual 3D subjects next
    // to the recorded game. The model inspector remains independently lit.
    const lens=camera.lens;
    const eye=lens.position.toArray(),rotation=lens.quaternion.toArray();
    return {i:time,root:pos,eye,rotation,ball:camera.project(ball.x,ball.z,ball.y),world:ball.toArray(),
      grip:studio.actors.filter(a=>a.frame.contact).map(a=>a.b.id),
      lineup:studio.actors.map(a=>a.b.id),triangles:studio.renderer.info.render.triangles};
  };
  window.sample=(i,show=true,zooms=[])=>{
    const meta=draw(i,show);
    const screens={};
    if(show)screens.phone=combined.toDataURL('image/png').split(',')[1];
    for(const name of zooms){
      const [id,probe]=name.split('_');
      const actor=studio.actors.find(m=>m.b.id===id);
      screens[name]=follow(actor,!!probe).toDataURL('image/png').split(',')[1];
    }
    return {meta,screens};
  };
  return {arena:[arena.width,arena.height],horizon,name:document.querySelector('#arena-slot select')?.value};
};
