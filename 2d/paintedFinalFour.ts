import type { Painter, PaintTile } from './paintedTypes';

import { runningCurls } from './rubyHair';

type Context = CanvasRenderingContext2D;
const clamp = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const smooth = (x: number) => x*x*(3-2*x);

// Hair sockets follow the painted turn. The free ends trail in screen space.
function drawLock(c: Context, tile: PaintTile, y: number, height: number, count: number,
  offset: (t: number) => number) {
  const { image, rigWidth: w, pivotY: py, pivotX: px } = tile;
  const h = height/count, d = image.height/count;
  let x = offset(0);
  for (let i = 0; i < count; i++) {
    const next = offset(clamp(((i+1)/count-py)/(1-py)));
    const overlap = i ? .09 : 0;
    c.save();
    c.transform(1, 0, (next-x)/h, 1, x, y+(i-count*py)*h);
    c.drawImage(image, 0, (i-overlap)*d, image.width, (1+overlap)*d,
      -px*w, -overlap*h, w, h*(1+overlap));
    c.restore();
    x = next;
  }
}

export const paintedFinalFour: Painter = (a, prev, kit, ready) => {
  const { illustrated, tick, dir, lean, twist, whip, action, square } = a;
  const side = dir > 0 ? 'right' : 'left', back = a.view === 'back';
  const charged = ready || a.mood === 'roar' || action === 'dunk' || action === 'release' || action === 'block';
  const blink = a.mood === 'blink', running = action === 'run';
  const saran = illustrated === 'saran_batbayar', roxy = illustrated === 'roxy';
  const focus = saran && (action === 'stun' || action === 'guard' || running || action === 'gather');
  const mood = saran && charged ? 'charged' : blink ? (roxy && charged ? 'chargeblink' : 'blink')
    : charged ? 'charged' : focus ? 'focus' : 'grin';
  const rear = a.quarter?.startsWith('torso_back') ? 'back_'+side
    : prev && !prev.back ? 'back_'+prev.side : 'back';
  const key = back ? rear : (square ? 'front' : side)+'_'+mood;
  const tile = kit[key];
  if (!tile) return;
  const angle = lean*.35+a.tilt;
  const pose = { key, tick, side, back };
  const head = (c: Context) => {
    c.rotate(angle);
    c.scale(dir, 1);
    c.drawImage(tile.image, -tile.pivotX*tile.rigWidth, -tile.pivotY*tile.rigHeight,
      tile.rigWidth, tile.rigHeight);
  };
  if (saran || (illustrated === 'nour_el_sayed' && back)) return { state: pose, head };

  const ease = (target: number, old: number | undefined, gain: number, cap: number) =>
    old == null ? target : prev.tick === tick ? old : old+clamp((target-old)*gain,-cap,cap);
  const cos = Math.cos(angle*dir), sin = Math.sin(angle*dir);
  const root = ([x, y]: [number, number]) => ({ x: x*cos-y*sin, y: x*sin+y*cos });

  const m = a.curls;
  if (roxy) {
    const { x, y } = root(tile.socket!);
    const sign = back ? (a.quarter ? -dir : 0) : square ? -1 : -dir;
    const wave = m && runningCurls(m, sign);
    const wind = -dir*clamp(whip,-.32,.65)*(back ? 1 : 4);
    const upper = ease(sign*(back ? 2 : 5)+wind*.25,prev?.upper,.55,2.7);
    const fan = ease(sign*(back ? 4 : 13)+wind*.58+.64*Math.sin(tick*.31),prev?.fan,.42,3.6);
    const crossing = !back && prev && Math.sign(prev.tip)!==sign && Math.abs(fan-prev.tip)<13;
    const tip = ease(sign*(back ? 5 : 12.5)+wind+1.7*Math.sin(tick*.31-1.1),prev?.tip,.27,crossing ? 1.08 : 3.24);
    const lift = clamp((m?.rise.x ?? 0) + (wave?.lift ?? 0) + .75*(m?.tip.x ?? 0), -3, 12);
    const arch = fan + ((m?.fan.x ?? 0)+(wave?.fan ?? 0))*(back ? .43 : .95);
    const sweep = tip + ((m?.curl.x ?? 0)+(wave?.curl ?? 0))*(back ? .55 : .85);
    return {
      state: { ...pose, upper, fan, tip, lift }, head,
      hair(c) {
        c.scale(dir,1);
        drawLock(c,kit.tail,y,kit.tail.rigHeight-lift,42,t => {
          const lead = smooth(clamp(t/.31)), peak = x*(1-lead)+upper*lead;
          const lag = back ? 0 : clamp(fan-tip,-18,18)*.28*Math.sin(2*Math.PI*t);
          const end = arch+(sweep-arch)*t*t+lag;
          return peak+(end-peak)*smooth(clamp(t/.69))
            +kit.tail.rigWidth*.21*Math.sin(clamp(t/.49)*Math.PI*.5);
        });
      },
    };
  }

  const jade = illustrated === 'nour_el_sayed';
  const locks = tile.sockets!.map((socket,j) => {
    const { x,y } = root(socket), sign = j ? 1 : -1;
    const wind = -dir*((running ? (jade ? 3 : 4) : 0)+clamp(whip,-.25,.6)*(jade ? 5 : 4));
    const trail = jade ? sign*(j ? 5.5 : 9.25) : back ? sign*5.2 : square ? sign*7 : -dir*10.7+sign*1.45;
    const target = trail+wind+Math.sin(jade ? tick*.3+j*2 : tick*.42+j*1.8);
    const tip = ease(target,prev?.locks?.[j]?.tip,jade ? .44 : .42,jade ? 2.35 : 3.1);
    return { x,y,sign,tip,front: jade && (square || sign === -dir) };
  });
  function hair(c: Context, over: boolean) {
    c.scale(dir,1);
    locks.forEach(({ x,y,sign,tip,front },j) => {
      if (front !== over) return;
      const strand = kit[(jade ? 'lock_' : 'tail_')+(j ? 'r' : 'l')];
      const { rigHeight: h,pivotY: py } = strand;
      // Jade's front locks stay outside the jaw. The two ribbon ends
      // on Kira's puff lift on each footfall at slightly different times.
      const beat = (m?.stride ?? 0) - j*.39, energy = m?.energy ?? 0;
      const reach = back ? Math.min(h,(10-y)/(1-py)) : h;
      const lift = (m?.rise.x ?? 0)*.43 + energy*(1.2 + 2.6*Math.cos(2*beat-2));
      const length = reach - clamp(lift*(jade ? .7 : 1),-1.3,reach*.31);
      const lag = (m?.lock.x ?? 0)*.43 + energy*(3*Math.sin(beat-1.8) + sign*2.2*Math.cos(2*beat-2.5));
      const end = tip + (jade ? sign*clamp(sign*lag,-1.2,4) : lag);
      drawLock(c,strand,y,length,jade ? 23 : 32,t => {
        if (!jade) return x+(end-x)*(back ? t : smooth(t))+sign*Math.sin(t*Math.PI)*.85;
        const u = clamp((t-.12)/.88);
        const pull = sign*(front ? 2.2 : .75)*Math.sin(Math.PI*u);
        const join = (j ? -.95 : 1.4)*Math.sin(Math.PI*clamp(t/.35));
        const base = x+(tip-x)*u+(end-tip)*u*u+pull+join;
        if (!front || j) return base;
        const dy = y+length*t*(1-py), shoulder = lean*dir;
        const curl = 2.85*Math.sin(Math.PI*clamp((t-.23)/.38));
        // A horizontal shoulder has no usable side boundary at this height.
        // Release the lock before that intersection stretches it off the head.
        const upright = Math.cos(shoulder);
        if (upright <= .5) return base;
        const edge = -(4.35*twist+1.25+curl+dy*Math.sin(shoulder))/upright;
        return base+smooth(clamp((dy-3)/6))*smooth(clamp((upright-.5)/.3))*Math.min(0,edge-base);
      });
    });
  }
  return { state: { ...pose,locks }, head, hair: c => hair(c,false),
    frontHair: jade ? c => hair(c,true) : undefined };
};

