import type { CourtCamera } from '../court';
import { wordmark } from '../brand';
import type { MatchState } from '../../sim/types';
import { type Context, face, halftone, ink, path, stroke, tau, teams } from './ink';

let fans: OffscreenCanvas | undefined;

// A small hand-drawn sprite strip for the stands. Angled arms, two hair
// silhouettes, caps and foam fingers all share a seat anchor at (24, 68).
function fanStrip() {
  if (fans) return fans;
  fans = new OffscreenCanvas(48 * 24, 72);
  const c = fans.getContext('2d')!;
  const shirts = ['#273361','#554889','#396da6','#273158','#ae5676','#5256a2','#28739b','#aa6146'];
  c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < 24; i++) {
    c.save();
    c.translate(i * 48 + 24, 68);
    const shirt = shirts[i % shirts.length];
    const hat = i % 3 === 0;
    const raised = i % 4 < 2;
    const accent = ['#7ee8fa','#ffa267','#ffc648','#c6bcff'][i % 4];
    c.strokeStyle = ink;
    if (raised) {
      c.beginPath();
      for (const s of [-1,1]) {
        c.moveTo(s*8,-17);
        c.lineTo(s*16,-25);
        c.lineTo(s*(i%3 ? 19 : 13),-37);
      }
      c.lineWidth = 9;
      c.stroke();
      c.strokeStyle = shirt;
      c.lineWidth = 4;
      c.stroke();
      if (i % 5 === 0) {
        c.beginPath();
        c.moveTo(10,-35); c.lineTo(7,-46); c.lineTo(12,-44); c.lineTo(11,-58);
        c.lineTo(16,-60); c.lineTo(18,-46); c.lineTo(23,-44); c.lineTo(21,-35);
        c.closePath();
        c.strokeStyle = ink; c.stroke();
        c.fillStyle = accent; c.fill();
        c.fillStyle = ink; c.fillRect(15,-44,2,6);
      }
    }
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.fillStyle = shirt;
    c.beginPath();
    c.roundRect(-15, -24, 30, 27, [12,12,0,0]);
    c.fill(); c.stroke();
    c.fillStyle = '#191936';
    c.beginPath();
    c.ellipse(0,-32,i%2 ? 9 : 11,11,0,0,tau);
    c.fill(); c.stroke();
    c.fillStyle = accent;
    if (hat) {
      c.beginPath(); c.arc(0,-36,10,Math.PI,tau); c.fill();
      c.fillRect(-10,-38,24,3);
    } else if (i % 2) {
      c.fillStyle = ink;
      for (let j = -1; j <= 1; j++) {
        c.beginPath(); c.arc(j*6,-40+Math.abs(j)*3,6,0,tau); c.fill();
      }
    }
    if (i % 3 !== 1) {
      c.fillStyle = '#b2ccf8';
      c.fillRect(-4,-32,2,3); c.fillRect(3,-32,2,3);
    }
    c.fillStyle = '#171b4877';
    c.fillRect(-9,-14,18,4);
    c.restore();
  }
  return fans;
}

function stands(c: Context, cam: CourtCamera, t: number, hype: number, span: number) {
  const strip = fanStrip();
  const wall = -cam.courtWid / 2 - 1;
  for (let row = 3; row >= 0; row--) {
    const y = wall - .25 - row * .72;
    const z = .58 * row;
    const seat = cam.project(0, y, z);
    const u = seat.scale;
    c.fillStyle = '#121431';
    c.fillRect(0, seat.y - 8*u, cam.width, 14*u);
    c.fillStyle = '#5f58ae';
    c.fillRect(0, seat.y - 8*u, cam.width, 2*u);
    c.save();
    c.globalAlpha = .97 - row * .13;
    const count = Math.ceil(span / .63);
    for (let i = -count; i <= count; i++) {
      const seed = (i + count) * 47 + row * 113;
      const x = seat.x + (i + .47*(row%2)) * 26.46 * u;
      if (x < -25*u || x > cam.width+25*u) continue;
      const style = (seed * 13 + Math.floor(seed / 7)) % 24;
      const size = (.87 + .05*(seed%6)) * u;
      const bounce = (2 + hype*13) * (.5 + .5*Math.sin(5*t + seed * .71)) * u;
      const base = seat.y + 6*u - bounce;
      c.drawImage(strip, style*48,0,48,72, x-16*size, base-48*size,32*size,48*size);
      if (hype > .12 && Math.sin(t*16+seed*3.71) > .993) {
        const fy = base - 22*size, r = 14*u*hype;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = k*tau/8;
          const length = k%2 ? r*.22 : r;
          c.lineTo(x+Math.cos(a)*length,fy+Math.sin(a)*length);
        }
        c.fillStyle = '#fffdf4';
        c.fill();
      }
    }
    c.restore();
  }
}

function rafters(c: Context, cam: CourtCamera, t: number, span: number, wall: number) {
  const rigY = wall - 2;
  const truss = cam.project(0, rigY, 4.42);
  const u = truss.scale;
  const y = truss.y;
  c.fillStyle = '#1e2450';
  c.fillRect(0,y-29*u,cam.width,42*u);
  c.beginPath();
  for (let i = -Math.ceil(span); i <= span; i+=2) {
    const p = cam.project(i,rigY,4.42);
    c.moveTo(p.x,y-22*u);
    c.lineTo(p.x+42*u,y+10*u);
    c.lineTo(p.x+84*u,y-22*u);
  }
  stroke(c, ink, 8*u);
  stroke(c, '#434a82', 3*u);
  c.fillStyle = '#797dd1';
  c.fillRect(0, y+8*u, cam.width, 2*u);
  for (const s of [-1,1]) {
    const tint = teams[s>0 ? 0 : 1];
    // Twin suspended boards flank the broadcast score overlay.
    const x = s*10.9;
    for (const dx of [-1.8,1.8]) {
      path(c, cam, [[x+dx,rigY,4.5],[x+dx,wall-1.1,3.86]], false);
      stroke(c, '#494f7a', 4*u);
    }
    const by = wall-1.1;
    face(c,cam,[[x-2.55,by,3.87],[x+2.55,by,3.87],[x+2.3,by,2.42],[x-2.3,by,2.42]],
      '#13152f',ink,7*u);
    face(c,cam,[[x-2.43,by,3.79],[x+2.43,by,3.79],[x+2.23,by,2.55],[x-2.23,by,2.55]],
      s>0 ? '#502441' : '#1a366b',tint,2*u);
    const board = cam.project(x,by,3.16);
    c.save();
    c.translate(board.x,board.y);
    c.transform(u,0,-.2*u,u,0,0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 30px Bangers, Impact, sans-serif';
    c.fillStyle = tint;
    c.shadowColor = tint;
    c.shadowBlur = 8*u;
    if (wordmark.naturalWidth) c.drawImage(wordmark,-70,-21,140,42);
    c.restore();
    for (const at of [6.2, 14.1]) {
      const lamp = cam.project(s*at,rigY,4.2);
      const target = cam.project(s*(at-3.8+Math.sin(t*.64+at)*.7),wall,0);
      const beam = c.createLinearGradient(0,lamp.y,0,target.y);
      beam.addColorStop(0, s>0 ? '#ffba806b' : '#8bdfff73');
      beam.addColorStop(1,'#d1efff00');
      c.save();
      c.beginPath();
      c.moveTo(lamp.x-23*u,lamp.y); c.lineTo(lamp.x+23*u,lamp.y);
      c.lineTo(target.x+115*u,target.y); c.lineTo(target.x-115*u,target.y);
      c.closePath();
      c.fillStyle = beam;
      c.fill();
      c.globalAlpha = .19;
      c.fillStyle = halftone(c);
      c.fill();
      c.restore();
      c.save();
      c.translate(lamp.x,lamp.y);
      c.rotate(s*.24);
      c.fillStyle = ink;
      c.fillRect(-28*u,-11*u,56*u,21*u);
      c.shadowColor = tint;
      c.shadowBlur = 14*u;
      c.fillStyle = '#fffce5';
      for (let i=-2;i<=2;i++) c.fillRect((10*i-4)*u,-5*u,8*u,10*u);
      c.restore();
    }
  }
}

function ribbon(c: Context, cam: CourtCamera, t: number, team: number, rail: boolean, span: number) {
  const y = -cam.courtWid / 2 - 1;
  const u = cam.project(0,y).scale;
  const pulse = Math.max(cam.scorePulse, rail ? .75 : 0);
  const tint = teams[team];
  const top = cam.project(0,y,.74).y;
  const base = cam.project(0,y,0).y;
  const h = base - top;
  c.fillStyle = '#090c21';
  c.fillRect(0,top-4*u,cam.width,h+4*u);
  c.fillStyle = tint;
  c.fillRect(0,top-2*u,cam.width,2*u);
  c.save();
  c.globalAlpha = .13 + pulse * (.25 + .15 * Math.cos(t*13));
  c.fillRect(0,top,cam.width,h);
  c.restore();
  const step = 5.8;
  const count = Math.ceil(span / step);
  for (let i=-count; i<=count; i++) {
    const x = i * step;
    const p = cam.project(x,y,.36);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + (15*u) + 'px Tomorrow, sans-serif';
    c.fillStyle = rail ? '#efff56' : '#d5ebff';
    if (rail || cam.scorePulse > .1) c.fillText(rail ? 'THIRD RAIL' : 'BUCKETS!',p.x,p.y,113*u);
    else if (wordmark.naturalWidth) c.drawImage(wordmark,p.x-36*u,p.y-11*u,72*u,22*u);
    for (let j=0; j<6; j++) {
      const a = (j + t*(2+6*pulse)) % 6;
      const xx = x + 1.55 + a*.42;
      c.globalAlpha = .32 + a*.1;
      face(c,cam,[[xx,y,.08],[xx+.24,y,.08],[xx+.51,y,.68],[xx+.27,y,.68]],
        rail && j%2 === 0 ? '#efff56' : tint);
    }
    c.globalAlpha = 1;
  }
  c.fillStyle = '#0908314d';
  for (let py = top; py < base; py+=Math.max(2,3*u)) c.fillRect(0,py,cam.width,.8*u);
}

export function paintArena(c: Context, cam: CourtCamera, state: MatchState, t: number, crowdHype: number) {
  const wall = -cam.courtWid / 2 - 1;
  const span = cam.width / (cam.project(0,wall-3).scale * 84) + Math.abs(cam.camX) + 1;
  const rail = state.players.find(p => p.hot);
  const team = cam.scorePulse > 0 ? cam.scoringTeam : rail?.team ?? state.team;
  const hype = Math.max(crowdHype, cam.scorePulse, rail ? .55 : 0, state.ultimate ? .6 : 0);
  const bg = c.createLinearGradient(0,0,0,cam.height);
  bg.addColorStop(0,'#080b21');
  bg.addColorStop(.24,'#36346d');
  bg.addColorStop(.34,'#161937');
  bg.addColorStop(.87,'#0c1026');
  bg.addColorStop(1,'#06081a');
  c.fillStyle = bg;
  c.fillRect(0,0,cam.width,cam.height);
  // Floor-level light strips lead the eye back to the hardwood at wide aspects.
  for (const s of [-1,1]) {
    for (let i=0; i<4; i++) {
      const x = s*(cam.courtLen/2+2+i*.35);
      face(c,cam,[[x,wall],[x+.1*s,wall],[x+.1*s,13],[x,13]],s>0?'#ff68562b':'#56bfff2b');
    }
  }
  stands(c,cam,t,hype,span);
  rafters(c,cam,t,span,wall);
  ribbon(c,cam,t,team,!!rail,span);
}
