import { gold } from '../2d/ink';
import { rimDrop, missFlex, rimHinge, rimTilt, type GoalHit } from './goalImpact';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { type Context, type Vertex, face, ink, path, stroke, tau, teams } from './ink';

const height = 3.05;
const radius = .235;
const glassOffset = .45;

function support(c: Context, cam: CourtCamera, s: number, board: number, tint: string, u: number) {
  const x = s * (cam.courtLen / 2 + .7);
  // Extrude each brace in the sideline direction. Draw the top and inward
  // facets first, then the nearer, inked face.
  function brace(profile: [number,number][], depth: number, paint: string) {
    const at = (i: number, y: number): Vertex => [profile[i][0],y,profile[i][1]];
    face(c,cam,[at(0,-depth),at(1,-depth),at(1,depth),at(0,depth)],'#172342',ink,2*u);
    face(c,cam,[at(1,-depth),at(2,-depth),at(2,depth),at(1,depth)],'#8396c0',ink,2*u);
    face(c,cam,[at(0,depth),at(1,depth),at(2,depth),at(3,depth)],paint,ink,2.7*u);
  }
  face(c,cam,[[x-s*.77,-.7],[x+s*.76,-.7],[x+s*.95,1.2],[x-s*1.62,.88]],'#080c24a6');
  brace([[x-.62*s,0],[x-.45*s,.43],[x+.51*s,.43],[x+.67*s,0]],.62,'#26335a');
  brace([[x-.26*s,.4],[x-.23*s,2.92],[x+.21*s,2.92],[x+.29*s,.4]],.29,'#344576');
  brace([[board,3.42],[board,3.68],[x+.22*s,2.97],[x+.22*s,2.63]],.165,'#465886');
  brace([[board+.27*s,3.23],[board+.28*s,3.49],[x,2.23],[x,1.81]],.115,'#324875');
  brace([[x-.35*s,.29],[x-.35*s,1.97],[x+.32*s,1.97],[x+.32*s,.29]],.38,tint);
  face(c,cam,[[x+.08*s,.39,.35],[x+.08*s,.39,1.93],[x+.29*s,.39,1.93],[x+.29*s,.39,.35]],'#17133e55');
  for (let i=0; i<3; i++) {
    const z = .48 + i*.22;
    face(c,cam,[[x-.32*s,.39,z],[x+.29*s,.39,z+.28],[x+.29*s,.39,z+.4],[x-.32*s,.39,z+.12]],ink);
  }
  path(c,cam,[[board, .18,3.6],[x+.16*s,.18,2.93]],false);
  stroke(c,tint,3*u);
}

function backboard(c: Context, cam: CourtCamera, x: number, s: number, tint: string, u: number) {
  const w = .96, top = height+1.11, bottom = height-.16;
  const pane: Vertex[] = [[x,-w,bottom],[x,-w,top],[x,w,top],[x,w,bottom]];
  face(c,cam,[[x,-w,top],[x+.1*s,-w,top],[x+.1*s,w,top],[x,w,top]],'#a3bfed',ink,3*u);
  face(c,cam,[[x,w,top],[x+.1*s,w,top],[x+.1*s,w,bottom],[x,w,bottom]],tint,ink,2*u);
  face(c,cam,pane,'#b5eaff91',ink,5*u);
  stroke(c,'#f0fcff',2*u);
  c.save();
  c.clip();
  for (const [y, width] of [[-.67,.32],[-.22,.11],[.58,.16]]) {
    face(c,cam,[[x,y-.55,top],[x,y-.55+width,top],[x,y+width,bottom],[x,y,bottom]],'#ffffffab');
  }
  c.restore();
  path(c,cam,[[x,-.34,height],[x,-.34,height+.53],[x,.34,height+.53],[x,.34,height]]);
  stroke(c,ink,3.7*u);
  stroke(c,'#fffcef',1.75*u);
  path(c,cam,[[x,-w,bottom],[x,w,bottom]],false);
  stroke(c,ink,7*u);
  stroke(c,tint,3.5*u);
}

const digits = [0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
const bars = [[1,0,8,2],[8,1,2,7],[8,9,2,7],[1,15,8,2],[0,9,2,7],[0,1,2,7],[1,7.5,8,2]];

function shotClock(c: Context, cam: CourtCamera, x: number, clock: number) {
  const p = cam.project(x,0,height+1.62);
  const color = clock <= 4 ? '#ff415d' : gold;
  const seconds = Math.ceil(Math.max(0, clock));
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.scale,p.scale);
  c.fillStyle = ink;
  c.fillRect(-3,12,6,11);
  c.fillRect(-19,-15,38,30);
  c.strokeStyle = color;
  c.lineWidth = 1.5;
  c.strokeRect(-16,-12,32,24);
  c.fillStyle = color;
  c.shadowColor = color;
  c.shadowBlur = 5*p.scale;
  c.beginPath();
  for (let i=0; i<2; i++) {
    const mask = digits[i ? seconds%10 : Math.floor(seconds/10)%10];
    for (let j=0; j<7; j++) {
      const [bx,by,w,h] = bars[j];
      if (mask & (1<<j)) c.rect(-11+12*i+bx,-8.5+by,w,h);
    }
  }
  c.fill();
  c.restore();
}

function breakaway(c: Context, cam: CourtCamera, x: number, s: number, swish: number, u: number, hit?: GoalHit) {
  const life = Math.max(0,Math.min(1,swish));
  const age = 1-life;
  const flex = hit ? 0 : missFlex.get(cam)?.[s < 0 ? 1 : 0] ?? 0;
  const tilt = flex || rimTilt(hit);
  const pin = flex ? rimHinge : glassOffset;
  const hinge = x + s*pin;
  // Rotate the entire rim around the bracket. The far lip travels more than
  // the hinge and the first row of net knots stays welded to the ring.
  function ringPoint(a: number, depth: number): Vertex {
    const wave = Math.sin(age*15-depth*2) * life;
    const r = radius * (1-.45*depth + .26*depth*wave);
    const lever = pin - Math.cos(a)*r;
    if (flex) {
      const hang = Math.max(0, (depth * .63 - .03) / .60);
      const arm = pin - Math.cos(a)*r*(1-hang);
      const lift = -depth*.63*(1-hang);
      return [
        x + s*(Math.cos(a)*r + arm*(1-Math.cos(tilt)) - lift*Math.sin(tilt)),
        r*Math.sin(a),
        height - depth*.63 - arm*Math.sin(tilt) + lift*(Math.cos(tilt)-1),
      ];
    }
    return [
      hinge - s*lever*Math.cos(tilt) + s*depth*wave*.25,
      r*Math.sin(a) + .13*depth*life*Math.sin(age*19-depth),
      height - lever*Math.sin(tilt) - depth*(.63 + .22*life*Math.sin(age*12-depth)),
    ];
  }
  path(c,cam,[[x+s*glassOffset,0,height],[hinge,0,height],ringPoint(0,0)],false);
  stroke(c,ink,8*u);
  stroke(c,'#ff6531',4*u);
  const ring: Vertex[] = [];
  for (let i=0; i<40; i++) ring.push(ringPoint(i*tau/40,0));
  path(c,cam,ring);
  stroke(c,ink,3.6*u);
  stroke(c,'#ff5728',2.15*u);

  const knots = 10, rows = 5;
  c.beginPath();
  for (let row=0; row<rows; row++) {
    for (let i=0; i<knots; i++) {
      const angle = (i + .5*(row%2))*tau/knots;
      const a = cam.project(...ringPoint(angle-tau/(knots*2),(row+1)/rows));
      const b = cam.project(...ringPoint(angle,row/rows));
      const d = cam.project(...ringPoint(angle+tau/(knots*2),(row+1)/rows));
      c.moveTo(a.x,a.y); c.lineTo(b.x,b.y); c.lineTo(d.x,d.y);
      if (row===rows-1) c.lineTo(a.x,a.y);
    }
  }
  stroke(c,'#091530aa',2.5*u);
  stroke(c,'#fffbea',1.15*u);
  path(c,cam,ring.slice(0,21),false);
  stroke(c,ink,3.6*u);
  stroke(c,'#ff4b23',2.15*u);
  path(c,cam,ring.slice(4,14),false);
  stroke(c,'#ffcb65',.75*u);
}

export function paintHoop(c: Context, cam: CourtCamera, side: 0 | 1, state: MatchState, swish: number) {
  const s = side === 0 ? 1 : -1;
  const rim = s*(cam.courtLen/2 - (state.rimInset || 1.5));
  const board = rim + s*glassOffset;
  const u = cam.project(rim,0,height).scale;
  support(c,cam,s,board,teams[side],u);
  const hit = cam.goalHits[side];
  if (!hit?.poster || hit.age >= .88) backboard(c,cam,board,s,teams[side],u);
  shotClock(c,cam,board,state.clock);
  const drop = rimDrop.get(cam);
  if (drop?.side === side) swish = drop.age > 0 ? Math.max(0,1-drop.age*1.9) : 0;
  breakaway(c,cam,rim,s,swish,u,hit);
}
