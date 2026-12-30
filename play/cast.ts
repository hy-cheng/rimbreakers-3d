import * as T from 'three';
import {createGoalDepth} from '../../../src/render/3d/goalDepth';
import {mobileBudget} from '../../../src/render/mobileBudget';
import type {CourtCast} from '../../../src/renderMatch';
import {drawArchetypeDisc} from '../../../src/render/2d/archetypeDisc';
import {clamp,ink} from '../../../src/render/2d/ink';
import {drawHomeSpecialBehind,drawHomeSpecialFront} from '../../../src/render/2d/moves/homeSpecials';
import {classifyBasketballMove,drawBasketballMoveFloor} from '../../../src/render/2d/moves/basketballMoves';
import {trackAlertBall,trackAlertHead} from '../../../src/render/2d/actionAlerts';
import {drawHoop,type CourtCamera} from '../../../src/render/court';
import {PlayPhase,type MatchState,type PlayerState} from '../../../src/sim/types';
import {createPaint} from '../../../src/render/toon/paint';
import {courtDetail} from '../../../src/render/toon/courtDetail';
import {makeModel} from '../../../src/render/toon/rig';
import {uniform,sides,type Body} from '../../../src/render/toon/roster';
import {armJoint,Joint,legJoint,v,tau as TAU} from '../../../src/render/toon/mesh';
import fit from '../../../src/render/toon/cuts.json';
import {paintedBall} from './leather';
import {createBallSpin} from './ballSpin';
import {gameBallRadius as radius} from './size';
import {createPerformance,type Frame} from './performance';
import {createRimRattle} from './rimRattle';
import {liveRim} from './rim';
import {momentFor} from './moment';
import {createMomentClock} from './momentClock';
import {createMomentActing} from './momentActing';
import {createMomentFloor} from './momentFloor';
import {createCastLight} from '../3d/momentLight';
import {createMomentInk} from './momentInk';

type Context=CanvasRenderingContext2D;

function shadow(c:Context,camera:CourtCamera,s:Frame,unit:number) {
  // Project the actual limbs using the Foundry key light.
  const j=s.pose;
  const m=momentFor(camera);
  let dx=.52,dz=-.4;
  if(m&&m.hitAge>=0&&m.hitAge<27&&!m.reduced){
    const x=s.origin.x*unit-m.focus.x,z=s.origin.z*unit-m.focus.z;
    const r=Math.hypot(x,z);
    const kick=.24*m.power*clamp(1-r/6)*Math.pow(1-m.hitAge/27,2)/Math.max(.9,r);
    dx+=x*kick;dz+=z*kick;
  }
  const floor=(p:T.Vector3)=>camera.project(p.x+dx*p.y,p.z+dz*p.y,0);
  const point=(n:number)=>floor(j[n].at.clone().add(s.origin).multiplyScalar(unit));
  // A turn can put the near end of a projected limb behind the eye while
  // its other end is still in front. Joining across w=0 shades the arena.
  const inFront=(s:number)=>s>0&&Number.isFinite(s);
  const scale=point(0).scale*42*unit;
  if(!inFront(scale))return;
  const pad=(n:number,w:number,h=w)=>{
    const p=point(n);
    if(!inFront(p.scale))return;
    c.moveTo(p.x+w*scale,p.y);c.ellipse(p.x,p.y,w*scale,h*scale,0,0,TAU);
  };
  function bar(a:number,b:number,r:number) {
    const u=point(a),w=point(b);
    if(!inFront(u.scale)||!inFront(w.scale))return;
    const angle=Math.atan2(w.y-u.y,w.x-u.x);
    c.moveTo(u.x+Math.sin(angle)*r*scale,u.y-Math.cos(angle)*r*scale);
    c.arc(w.x,w.y,r*scale,angle-Math.PI/2,angle+Math.PI/2);
    c.arc(u.x,u.y,r*scale,angle+Math.PI/2,angle+1.5*Math.PI);
    c.closePath();
  }
  c.save();c.beginPath();
  c.fillStyle='rgba(30,12,28,.30)';
  bar(0,2,7.42);bar(2,4,3.15);pad(4,9.1,6.34);
  for(const h of sides){
    const a=armJoint(h),k=legJoint(h);
    bar(2,a,2.75);bar(a,a+1,2.06);bar(a+1,a+2,1.67);bar(a+2,a+3,1.41);
    bar(0,k,4);bar(k,k+1,3.96);bar(k+1,k+2,2.41);pad(k+2,4.3,3.04);
  }
  c.fill();c.restore();
}

function ballShadow(c:Context,cam:CourtCamera,b:T.Vector3){
  const floor=cam.project(b.x+.52*b.y,b.z-.4*b.y);
  const r=radius*42*floor.scale;
  if(r<=0)return;
  c.beginPath();c.ellipse(floor.x,floor.y,r,r*.58,0,0,TAU);
  c.fillStyle='rgba(30,12,28,.24)';c.fill();
}

function passTarget(c:Context,cam:CourtCamera,s:MatchState,p:PlayerState|undefined){
  if(!p || s.human<0 || s.team!==s.human || s.owner!==s.selected || s.stop ||
    s.players[s.owner]?.team!==s.human || p.team!==s.human || p.index===s.owner ||
    (s.phase!==PlayPhase.Carry && s.phase!==PlayPhase.Dunk))return;

  // Match drawArchetypeDisc's ground tangent and the receiver's painted feet.
  const floor=cam.project(p.x,p.y);
  if(floor.scale<=0)return;
  const right=cam.lens.matrixWorld.elements;
  const near=cam.project(p.x-right[2]*.5,p.y+right[0]*.5);
  const unit=21*floor.scale,scale=Math.max(.5,floor.scale*.86);
  const tilt=clamp((near.y-floor.y)/unit,.38,.85),skew=clamp((near.x-floor.x)/unit,-.45,.45);
  c.save();
  c.transform(scale,0,scale*skew,scale*tilt,floor.x,floor.y);
  c.beginPath();c.arc(0,0,41,0,TAU);
  c.restore();
  // Stroke in screen space so the far edge stays legible in Action Cam.
  const width=clamp(2.6*scale,1.7,3.5);
  c.strokeStyle=ink+'C0';c.lineWidth=width+1.8;c.stroke();
  c.strokeStyle='#fff';c.lineWidth=width;c.stroke();
}

// Optional lineup artwork uses the same fitted body for motion and paint.
// The ordinary game has no dependency on alternate costumes.
export interface CastAppearance {
  fit: (player:PlayerState) => Body | undefined;
  dress: (body:Body, player:PlayerState, paint:ReturnType<typeof createPaint>) => ReturnType<typeof makeModel> | undefined;
  clearance?: (state:MatchState,actors:readonly {b:Body;frame?:Frame}[],ball:T.Vector3) => void;
}

export function createCast(state:MatchState,appearance?:CastAppearance) {
  if(state.teamSize!==3 || state.players.length!==6)throw Error('Expected the Live starting six');
  const paint=createPaint(), scene=new T.Scene();
  const rim=liveRim(),rattle=createRimRattle();
  const goalDepth=createGoalDepth(scene);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:!mobileBudget(),powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const ball=paintedBall(),axis=v(-.81,0,.584).normalize(),spin=createBallSpin();
  ball.scale.setScalar(radius/6.65);
  const key=new T.DirectionalLight(0xfff3ed,1.83);
  key.position.set(-3.5,5.62,3.32);
  scene.add(new T.HemisphereLight(0xfff6ef,0x9587a6,1.35),key,ball);
  const motion=createPerformance(state,(b,p)=>{
    const model=appearance?.dress(b,p,paint)??makeModel(b,uniform(p.team),paint,b.id==='val'?fit.val:fit.dani);
    model.group.scale.setScalar(b.unit);
    scene.add(model.group);
    return {model,detail:courtDetail(model.group)};
  },appearance?.fit);
  const {actors}=motion;
  const moments=createMomentClock(),acting=createMomentActing(),marks=createMomentFloor();
  const inkFX=createMomentInk(scene),light=createCastLight(scene);
  let last:MatchState|undefined;
  let view:CourtCamera|undefined;
  // Advance support and secondary motion at 60 Hz, even when the display
  // presents fewer frames. A paused redraw never advances a second time.
  function sample(cam:CourtCamera,s:MatchState,time:number) {
    if(s===last&&cam===view)return;
    if(view!==cam||last&&(s.live<last.live-.0001||s.live-last.live>.12))resetEffects();
    view=cam;
    last=s;
    rim.sample(cam,s);
    motion.sample(cam,s,time,ball.position);
    rattle.sample(cam,s,ball.position);
    ball.quaternion.setFromAxisAngle(axis,spin.sample(time,actors,ball.position));
    appearance?.clearance?.(s,actors,ball.position);
    const m=moments.sample(cam,s,actors,ball.position);
    acting.apply(s,actors,m);
    marks.sample(s,m);
    inkFX.sample(m,actors);
  }
  const floor:CourtCast['floor']=(c,cam,s,time,names)=>{
    sample(cam,s,time);
    c.save();
    marks.draw(c,cam);
    for(const a of actors)drawArchetypeDisc(c,cam,a.floor,s,names);
    for(const a of actors)shadow(c,cam,a.frame!,a.b.unit);
    ballShadow(c,cam,ball.position);
    if(names && s.passTarget!=null)passTarget(c,cam,s,actors[s.passTarget]?.floor);
    c.restore();
  };
  const draw:CourtCast['draw']=(c,cam,s,time,vfx)=>{
    for(const side of [0,1] as const)
      if(cam.getCameraMode()!=='2k' || cam.isGoalVisible(side?-1:1))
        drawHoop(c,cam,side,s,vfx.netSwish[side]);
    // The catch burst is anchored to the rim. On a high catch its
    // gloves would hide both palms and the ball as possession changes.
    // Keep the original beat and paint the effect behind the whole cast.
    const catchActor=s.stop?.kind==='catch'?s.stop.actor:-1;
    for(const p of s.players){
      drawBasketballMoveFloor(c,cam,p,s,classifyBasketballMove(p,s));
      drawHomeSpecialBehind(c,cam,p,s,time);
      if(p.index===catchActor)drawHomeSpecialFront(c,cam,p,s,time);
    }
    const {width:w,height:h}=c.canvas;
    if(w!==renderer.domElement.width||h!==renderer.domElement.height){
      renderer.setSize(w,h,false);
      paint.resize(w,h);
    }
    for(const {b,model,frame,floor,detail} of actors){
      if(!frame)continue;
      model.group.position.copy(frame.origin).multiplyScalar(b.unit);
      model.apply(frame.pose,s.live,frame.speed,frame.turn,frame.lift,frame.expression,frame.inertia);
      // Use the same pose and camera as the painted figure, including bends
      // and jumps. The court position alone cannot locate a face in 3D.
      const h=frame.pose[Joint.Head].at,o=frame.origin;
      const head=cam.project((o.x+h.x)*b.unit,(o.z+h.z)*b.unit,(o.y+h.y)*b.unit);
      detail(42*head.scale*b.height*c.canvas.height/cam.height);
      trackAlertHead(floor.index,head.x,head.y,head.scale);
    }
    trackAlertBall(cam.project(ball.position.x,ball.position.z,ball.position.y));
    const m=momentFor(cam);
    inkFX.draw(c,cam,m);
    light.update(m);
    goalDepth.update(cam);
    renderer.render(scene,cam.lens);
    c.drawImage(renderer.domElement,0,0,cam.width,cam.height);
    for(const p of s.players)if(p.index!==catchActor)
      drawHomeSpecialFront(c,cam,p,s,time);
  };
  function resetEffects(){
    moments.reset();acting.reset();marks.reset();inkFX.reset();light.update(undefined);
    view=undefined;
  }
  function reset(){
    last=undefined;
    resetEffects();
    spin.reset();
    rim.reset();rattle.reset();
    motion.reset();
  }
  function dispose(){
    resetEffects();inkFX.dispose();light.dispose();
    goalDepth.dispose();
    rim.reset();rattle.reset();
    for(const a of actors)a.model.dispose();
    paint.dispose();
    ball.traverse(obj=>{if(obj instanceof T.Mesh){obj.geometry.dispose();obj.material.dispose();}});
    renderer.dispose();
  }
  return {floor,draw,sample,reset,dispose,actors,ball,renderer,scene};
}
