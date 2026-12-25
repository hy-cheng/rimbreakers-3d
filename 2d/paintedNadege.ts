import { retreatSweep } from "./backpedalLook";
import type { Painter, PaintTile } from "./paintedTypes";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Kit = Record<string, PaintTile>;
type Ctx = CanvasRenderingContext2D;
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Front and three-quarter portraits have two visible eyes. In the break
// between the quarter and nape, the brow and ear turn past the cheek in
// succession. Work in the original 22-unit tile, facing left in this space.
function profile(c: Ctx, cheek: PaintTile, rear: PaintTile, right: boolean, turn: number) {
  const image = (tile: PaintTile, x = 0, y = 0) => {
    c.save(); c.translate(x, y);
    if (right) { c.translate(22, 0); c.scale(-1, 1); }
    c.drawImage(tile.image, 0, 0, 22, 22);
    c.restore();
  };
  const u = clamp((turn - 1.04) / 1.1, 0, 1);
  const crest = Math.sin(u * Math.PI);
  const ear = 13.55 - 7.25 * u;
  const nose = 4.82 - .97 * crest + .54 * clamp((u - .63) / .2, 0, 1);
  const chin = 6.73 - .68 * crest + .48 * u;
  const low = 17.48 + 1.05 * u;
  const curl = ear - 1.55;
  c.save();
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(22, 0); c.lineTo(22, 22); c.lineTo(8.64, 22);
  c.lineTo(8.55, 17.31); c.lineTo(8.77, 15.87); c.lineTo(8.77, 13); c.lineTo(4.9, 9.9); c.lineTo(0, 9.9);
  c.closePath(); c.clip();
  image(rear);
  c.restore();


  // The two painted threads travel together around the temple. The
  // forehead shows underneath them until the second thread clears the ear.
  if (u < .76) {
    c.save();
    c.beginPath();
    c.moveTo(4.61,9.34); c.bezierCurveTo(4.76,6.47,6.99,3.74,10.02,3.48);
    c.quadraticCurveTo(15.81,2.88,17.19,9.45); c.lineTo(17.34,11.31);
    c.lineTo(ear+.7,11.04); c.lineTo(curl,9.25); c.lineTo(4.61,9.34);
    c.closePath(); c.clip();
    image(cheek,-1.34 - 7.65*u);
    c.restore();
  }
  // Hold a real profile silhouette as the far eye disappears. The
  // temple, lobe and leading curl share one tangent on the near side.
  c.beginPath();
  c.moveTo(5.33, 7.92 + 1.72*u);
  c.bezierCurveTo(4.71, 8.41+u, 4.32, 9.33, 4.59, 10.12);
  c.quadraticCurveTo(4.72, 10.5, 4.98, 11.02);
  c.quadraticCurveTo(5.17, 11.68, nose, 12.66);
  c.quadraticCurveTo(nose - .06, 13.05, 4.99, 13.55);
  c.lineTo(5.14, 14.26);
  c.quadraticCurveTo(5.38, 14.46, 5.25, 14.82);
  c.quadraticCurveTo(5.2, 15.12, 5.49, 15.46);
  c.bezierCurveTo(5.83, 15.84, 5.61, 16.83, chin - .42, low - .38);
  c.quadraticCurveTo(chin - .22, low + .08, chin + .42, low - .03);
  c.bezierCurveTo(chin + 1.29, low - .13, ear, 15.95, ear + .6, 15.39);
  c.lineTo(ear + .94, 11.93);
  c.lineTo(curl + .51, 9.02);
  c.fillStyle = "#DD8A6A"; c.fill();
  c.lineWidth = .11; c.strokeStyle = "#281920"; c.stroke();
  c.save();
  c.clip();
  c.fillStyle = "#B15C45";
  c.beginPath();
  c.moveTo(ear-2.14, 11.2); c.quadraticCurveTo(ear-1.1, 15.48, chin + .48, low);
  c.lineTo(ear+1, low); c.lineTo(ear+1, 11.2); c.fill();
  // A short sight of the far lashes remains as the bridge comes past.
  if (u < .28) {
    c.save();
    const open = (.28 - u)/.28;
    c.beginPath(); c.rect(4.63, 9.44, 1.55*open, 2.32); c.clip();
    c.translate(4.61, .14); c.scale(open, 1); image(cheek, -6.44);
    c.restore();
  }
  const eye = lerp(8.8, 4.15, u);
  if (u < .73) {
    c.beginPath();
    const rim = Math.max(4.84, eye - 1.78);
    c.rect(rim, 9.32, Math.max(0, Math.min(curl, eye+2.21*(1-.7*u)) - rim), 3.05);
    c.clip();
    c.translate(eye, .19); c.scale(1 - .7*u, 1);
    image(cheek, -10.31);
  }
  c.restore();
  if (u > .66) {
    c.beginPath(); c.moveTo(4.73, 11.18); c.lineTo(4.26, 10.82);
    c.lineTo(5.27, 11.14); c.closePath(); c.fillStyle = "#2D1B21"; c.fill();
  }
  if (u < .71 && cheek.file.includes("charg")) {
    // Keep the effort mouth until it turns beyond the corner of the jaw.
    c.save();
    c.beginPath(); c.rect(5.42, 13.57, (1-u)*3.32, 3.25); c.clip();
    c.translate(5.41, .1); c.scale(.94-u, 1); image(cheek, right ? -7.41 : -7.36);
    c.restore();
  } else if (u < .74) {
    c.strokeStyle = "#672E2A"; c.lineWidth = .14;
    c.beginPath(); c.moveTo(5.15, 14.32); c.quadraticCurveTo(5.68, 14.25, 6.54 - 1.54*u, 14.62); c.stroke();
  }
  c.save();
  c.beginPath();
  c.ellipse(ear - .05, 13.38 + .44*u, 1.21, 2.49, -.07, 0, 2*Math.PI); c.clip();
  image(rear, ear - 7.14, -.44 * (1-u));
  c.restore();
  c.beginPath(); c.moveTo(curl - .24, 9.27);
  c.bezierCurveTo(curl + .89, 13.41, curl - 2.7, 14.58, curl - .88, 18.12);
  c.bezierCurveTo(curl - 3.04, 15.47, curl + .02, 12.7, curl - .91, 9.33);
  c.closePath(); c.fillStyle = "#42293D"; c.fill(); c.lineWidth = .08; c.strokeStyle = "#241620"; c.stroke();
  c.beginPath(); c.moveTo(curl-.63, 11.04);
  c.quadraticCurveTo(curl-.63, 12.66, curl-1.32, 14.49);
  c.strokeStyle = "#A26F79"; c.lineWidth = .09; c.stroke();
}

// Hold the near ear on the skull while the eyes find the new lane.
// The jaw describes an arc under the brow before the quarter portrait.
function glance(c: Ctx, face: PaintTile, cheek: PaintTile, right: boolean, turn: number) {
  const t = turn/.8, far = 6.83-2.04*t, near = 15.06-.68*t;
  const chin = 11-4.39*t, low=18.14-.59*t;
  const image = (tile: PaintTile=face) => {
    c.save();
    if (right) { c.translate(22,0); c.scale(-1,1); }
    c.drawImage(tile.image,0,0,22,22); c.restore();
  };
  c.save();
  c.beginPath(); c.moveTo(0,0); c.lineTo(22,0); c.lineTo(22,22);
  c.lineTo(near-.77,22); c.lineTo(near-.77,9.1);
  c.lineTo(far+.4,9.1); c.lineTo(far+.4,22); c.lineTo(0,22); c.closePath(); c.clip();
  image(); c.restore();

  c.beginPath(); c.moveTo(far+.37,8.91);
  c.bezierCurveTo(far-.12,10.62,far+.1,12.81,far+.56,13.93);
  c.lineTo(far+1.05,15.5); c.lineTo(chin-.28,low-.21);
  c.quadraticCurveTo(chin,low+.04,chin+.31,low-.13);
  c.lineTo(near-.67,15.55);
  c.quadraticCurveTo(near+.15,14.42,near-.04,12.21);
  c.lineTo(near-.56,8.91);
  c.fillStyle="#DF8C6D"; c.fill();
  c.strokeStyle="#321A22"; c.lineWidth=.1; c.stroke();
  c.save(); c.clip();
  c.fillStyle="#C66D55"; c.beginPath(); c.moveTo(near-.19,10.34);
  c.quadraticCurveTo(near-.72,15.1,chin+.4,low);
  c.lineTo(near+.12,low);c.closePath();c.fill();
  c.save();
  c.translate(12.96-3.64*t,11.78-.85*t); c.scale(1-.22*t,1);
  c.translate(-12.96,-11.81);
  c.beginPath(); c.rect(7.14,9.64,7.75,2.91); c.rect(9.92,12.47,2.08,1.69); c.clip(); image(); c.restore();
  c.translate(chin-11,-.38*t); c.beginPath(); c.rect(9.37,14.19,3.23,3.02); c.clip(); image();
  c.restore();
  c.save();
  c.beginPath();
  const seam = 16.04-5.28*t;
  c.moveTo(seam+1.24,5.87);
  c.bezierCurveTo(16.92,5.79,17.83,10.07,16.92,13.39);
  c.lineTo(near-.37,15.61); c.lineTo(near-.46,10.27);
  c.lineTo(seam+.06,9.17); c.lineTo(seam+.59,9.11); c.lineTo(seam-.12,8.71);
  c.lineTo(seam+1.01,8.88); c.lineTo(seam+.5,8.44);
  c.lineTo(seam+.97,8.14); c.lineTo(seam-.29,7.96); c.closePath(); c.clip();
  c.translate(.6-1.82*t, .37*(1-t)); image(cheek); c.restore();
  c.fillStyle="#372436";
  c.beginPath(); c.moveTo(near-.47,9.35);
  c.bezierCurveTo(near+.7,13.5,near-3.13,14.3,near-2.01,16.77);
  c.bezierCurveTo(near-3.46,15.3,near-.47,12.54,near-.93,9.35); c.fill();
}

// Track the real camera-space heading through the moving catch. Lead
// with the eyes on the load, then settle on the first dribble painting.
function reception(a: Parameters<Painter>[0], prev: any, key: string, mood: string, kit: Kit) {
  const look = a.receiveLook;
  if (!look || a.centerLook || a.ballX == null || a.runCatch == null || look.weight <= .13) return;
  const prior = prev?.look && look.frame >= prev.look.frame && look.frame - prev.look.frame <= 3
    ? prev.look : undefined;
  const frame = look.frame, dt = prior ? clamp(frame - prior.frame, 0, 3) : 1;
  const angle = Math.atan2(look.across, look.depth);
  const side = key.includes("left") ? -1 : 1;
  const plate = key === "back" ? Math.PI : key.startsWith("back_") ? 2.35*side
    : key.startsWith("front_") ? 0 : .8*side;
  const rate = prior && dt ? clamp(wrap(angle-prior.angle)/dt, -.2, .2) : 0;
  const start = prior?.start ?? frame;
  const weight = clamp((look.weight-.13)/.8,0,1)*clamp((frame-start)/3,0,1);
  // An incoming gaze can briefly reappear in profile after the release
  // of the pass. Use the real side angle instead of restarting a quarter.
  const tracking = !a.gaze || !!prior?.tracking;
  const aim = a.gaze && plate ? tracking && a.profile ? a.dir * Math.PI/2 : plate
    : angle + .37*rate*(1-a.runCatch);
  const target = plate + wrap(aim-plate)*weight;
  const last = prior?.yaw ?? plate;
  const yaw = last + clamp(wrap(target-last), -.24*dt, .24*dt);
  const radians = wrap(yaw), turn = Math.abs(radians);
  const right = radians > 0, dir = right ? 1 : -1, name = right ? "right" : "left";
  const face = kit["front_"+mood], quarter = kit[name+"_"+mood] ?? kit[name+"_focus"];
  const rear = kit["back_"+name];
  const edge = turn >= 1.04 && turn < 1.99;
  const brow = turn > .14 && turn < .61;
  const heading = brow ? "glance_"+name : turn <= .14 ? "front_"+mood : turn < 1.04 ? name+"_"+mood
    : edge ? "profile_"+name : turn < 2.72 ? "back_"+name : "back";
  const tile = edge ? rear : brow ? face : kit[heading] ?? quarter;
  // A quarter has more hair behind the ear. Keep its crown seated on the
  // collar rather than sending the head backwards as the nose advances.
  const shift = tile === quarter ? dir*1.34*weight : 0;
  const tilt = a.dir*(a.lean*.35+a.tilt) + weight*.092*Math.sin(radians)*Math.sin(a.runCatch*Math.PI);
  const r = prior ? prior.r + clamp(tilt-prior.r, -.045*dt, .045*dt) : tilt;
  const sockets = tile.sockets!.map(([x,y],j) => {
    const passing = clamp((turn-.81)/1.07,0,1);
    const [u,v] = quarter.sockets![j];
    const [bx,by] = rear.sockets![j];
    const root = turn < .61 || turn > 2.72 ? x : lerp(u+dir*1.34*weight,bx,passing);
    const high = turn < .61 || turn > 2.72 ? y : lerp(v,by,passing);
    const tuck = prior ? prev?.moving?.[j] ?? prev?.locks[j] : undefined;
    const along = root*Math.cos(r)-high*Math.sin(r);
    const rise = root*Math.sin(r)+high*Math.cos(r);
    return [tuck ? tuck.x + clamp(along-tuck.x,-1.2*dt,1.2*dt) : along,rise];
  });
  return {frame, start, angle, yaw, r, rate, sockets, heading, weight, dt, tracking,
    draw(c: Ctx) {
      c.translate(shift,0);
      if (edge || brow) {
        if (right) c.scale(-1,1);
        c.translate(-11,-18.48);
        if (edge) profile(c,quarter,rear,right,turn);
        else glance(c,face,quarter,right,turn);
      } else {
        c.drawImage(tile.image,-tile.pivotX*tile.rigWidth,-tile.pivotY*tile.rigHeight,tile.rigWidth,tile.rigHeight);
      }
    }
  };
}

// Preserve the screen-side arcs while the two painted plaits trade depth.
export const paintedNadege: Painter = (a, prev, spec, ready) => {
  const side = a.dir > 0 ? "right" : "left", back = a.view === "back";
  const shout = ready || a.mood === "roar" || a.action === "block" || a.action === "dunk";
  const mood = a.mood === "blink" ? (shout ? "chargeblink" : "blink") : shout ? "charged" : a.mood === "shock" && a.square ? "shock" : "focus";
  // A live, centered look is an authored drawing between the cheeks.
  // Do not let the plaits' history replace it with another quarter.
  const turn = !a.centerLook && prev && back !== prev.back;
  const overShoulder = !a.centerLook && back && prev?.back && (prev.side !== side || prev.overShoulder);
  const key = back && a.quarter ? "back_" + side : back ? turn ? "back_" + prev.side : overShoulder ? "back_" + side : "back" : (a.square ? "front" : side) + "_" + mood;
  const look = reception(a, prev, key, mood, spec);
  const ease = (t: number, v: number | undefined, cap: number, k: number) => v == null ? t : prev?.tick === a.tick ? v : v + clamp((t - v) * k, -cap, cap);
  const r = a.dir * (a.lean * 0.35 + a.tilt), root = spec[key].sockets!.map(([x, y]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]);
  const run = a.action === "run", wind = -a.dir * (clamp(a.whip, -0.18, 0.56) * 12 + (run ? 5 : 0));
  const locks = root.map(([x, y], j) => {
    const sign = j ? 1 : -1, identity = back ? 1 - j : j, old = prev?.locks[j], phase = a.tick * 0.35 + identity * 1.8;
    const jump = a.action === "dunk" ? 1 : 0;
    const swing = back ? wind * 0.25 : wind + (a.square ? 0 : -a.dir * 4) + (sign * 6 - a.dir * 6) * jump;
    const receiving = back && sign === a.dir && (a.action === "catch" || a.ballX !== undefined);
    const tucked = receiving || (back && sign === a.dir && (a.action === "dribble" || a.action === "gather"));
    const front = !back && !!j && (a.square || a.dir < 0);
    // When seen side-on, wind carries the far braid under the ear and
    // behind the runner. Letting it hang ahead reads as hair on the chin.
    const trail = !back && !a.square && !front ? (a.curls?.energy ?? 0) : 0;
    const bow = ease(-a.dir * 15 * trail + (1 - trail) * sign * (tucked ? 8 : back ? 8 : front ? 10 : 15) + swing * 0.46 + 0.9 * Math.sin(phase), old?.bow, Math.sign(old?.bow) !== sign ? 5.2 : 2.85, 0.44);
    const tip = ease(-a.dir * 15 * trail + (1 - trail) * sign * (tucked ? 2.5 : front ? 9.6 : back ? 9 : 16.75) + swing + 1.6 * Math.sin(phase - 1.5), old?.tip, 3.65, 0.27);
    const seam = ease(receiving ? 1 : 0, old?.seam, .35, .55);
    const extent = ease(identity ? 31.1 : 43, old?.extent, 3.2, 0.48);
    // The running sweep belongs to the bow and tip. The root stays on the scalp.
    return { x, y, bow, tip, front, identity, extent, seam };
  });
  // Keep the normal spring state underneath the temporary follow-through.
  // On release the next dribble can resume it without inheriting a bias.
  const moving = look && look.weight > 0 ? locks.map((lock,j) => {
    const {weight, yaw, rate, dt} = look, sign = j ? 1 : -1;
    const old = prev?.moving?.[j] ?? prev?.locks[j] ?? lock;
    const [x,y] = look.sockets[j];
    const swing = Math.sin(yaw), depth = Math.cos(yaw);
    // At the nape the side securing the ball stays put as the eyes cross centre.
    const near = sign*(back ? a.dir : swing) > 0, fold = clamp((.42-depth)/.95,0,1);
    const pull = -swing*3 - rate*6;
    const bow = lerp(sign*(11-1.8*swing*swing)+pull, sign*8,fold);
    const tip = lerp(sign*13-4*swing-9*rate,sign*(near ? 5 : 9),fold);
    const follow = (last: number, goal: number, k: number) =>
      last + clamp((goal-last)*k,-2.1,2.1)*dt;
    const bent = follow(old.bent ?? old.bow, bow, lock.identity ? .43 : .33);
    const end = follow(old.end ?? old.tip, tip, lock.identity ? .29 : .21);
    const lay = near ? fold*fold : 0;
    const front = lock.front || (near && depth < .56 && !back);
    return {...lock, x, y, front, bent, end, bow:lerp(lock.bow,bent,weight),
      tip:lerp(lock.tip,end,weight),seam:lerp(lock.seam,lay,weight)};
  }) : undefined;
  const sweepBack = retreatSweep(a);
  const stride = back && a.spine?.stride;
  const tile = spec[key];
  const { dir, lean, twist } = a;
  const angle = look ? look.r * dir : lean * 0.35 + a.tilt;
  function braids(c: CanvasRenderingContext2D, over: boolean) {
    c.scale(dir, 1);
    (moving ?? locks).forEach(({ x, y, bow, tip, front, identity, extent, seam }, j) => {
      if (over !== front)
        return;
      const k = identity ? "plait_r" : "plait_l", im = spec[k].image, { rigWidth: W, pivotX: px, pivotY: py } = spec[k];
      // The heavier long plait arrives after its shorter partner. Retain
      // the shoulder and catch constraints on top of the moving curve.
      const m = a.curls;
      const beat = m ? 2 * m.stride - (identity ? 2 : 2.7) : 0;
      const gain = (identity ? .72 : .92) * (1 - .8 * seam);
      const lift = m ? gain * clamp(m.rise.x + m.tip.x + m.energy * (2 + 4.3 * Math.cos(beat)), -3, 9) : 0;
      const sweep = m ? gain * (.68 * m.curl.x + m.energy * (4.7 * Math.sin(m.stride - 1.3) +
        (j ? 1 : -1) * 3.4 * Math.cos(beat - .8))) : 0;
      let H = (identity ? Math.min(41.8, extent / 0.84) : extent / 0.959) - lift;
      // The two ends shed the turn at different times. Keep the sockets
      // on the skull while the mass trails the shoulder clear of the ball.
      const drive = stride ? stride.weight : 0;
      if (stride) {
        const trail = a.ballX == null ? 0 : -clamp(a.ballX * a.dir / 13, -1, 1);
        const wave = Math.sin(stride.phase - (identity ? 1.05 : 1.59));
        const lag = Math.sin(stride.phase - (identity ? 1.55 : 2.18));
        const sign = j ? 1 : -1;
        bow += (9*sign + 3*trail + 3.4*wave - bow)*drive;
        tip += (11*sign + 11*trail + 6*lag - tip - sweep)*drive;
        H += ((identity ? 29 : 35.5) + 1.5*Math.cos(2*stride.phase-1.6) - H)*drive;
      }
      if (sweepBack) {
        const { weight, pull } = sweepBack;
        const sign = j ? 1 : -1;
        const bend = 5 * sweepBack.bow + 5.9 * sign;
        bow += (bend - bow) * weight;
        const travel = (identity ? 16 : 21) * pull + 5.8 * sign;
        tip += (travel - tip - sweep) * weight;
      }
      const count = 32, step = im.height / count, h = H / count;
      const dx = (i: number) => {
        const t = Math.max(0, (i / count - py) / (1 - py)), dy = y + t * H * (1 - py);
        const base = (1 - t) * (1 - t) * x + 2 * t * (1 - t) * bow + t * t * (tip + sweep);
        if (!front && !back)
          return base;
        // Follow the shoulder line across the chest. Relax the plait below the digits.
        const sign = j ? 1 : -1, angle = lean * dir;
        const w = 5.15 * twist + 2.35;
        const bound = (w - sign * dy * Math.sin(angle)) / Math.cos(angle);
        const smooth = (v: number) => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };
        const loose = base + sign * Math.max(0, Math.min(19, bound) - sign * base) * smooth((dy + 1) / 10) * smooth((33 - dy) / 10);
        // Guide the receiving plait along the jersey, clear of the grip.
        const tucked = base + (sign * bound - base) * smooth((dy + 2) / 8);
        const hang = loose + (tucked - loose) * seam;
        return hang + (base - hang) * drive * smooth((dy + 2)/15);
      };
      let top = y - py * H, last = x;
      for (let i = 0; i < count; i++) {
        const over = i ? 0.075 : 0, d = clamp(dx(i + 1) - last, -h * 0.73, h * 0.73), v = Math.sqrt(h * h - d * d);
        c.save();
        c.transform(1, 0, d / v, 1, last, top);
        c.drawImage(im, 0, (i - over) * step, im.width, step * (1 + over), -px * W * (1 + 0.48 * (d / h) ** 2), -v * over, W * (1 + 0.48 * (d / h) ** 2), v * (1 + over));
        c.restore();
        top += v;
        last += d;
      }
    });
  }
  return {
    state: { key: look?.heading ?? key, locks, tick: a.tick, side, back, overShoulder, moving,
      look: look && {start:look.start,frame:look.frame,angle:look.angle,yaw:look.yaw,r:look.r,tracking:look.tracking} },
    head(c) {
      c.rotate(angle);
      c.scale(dir, 1);
      if (look && look.weight > 0) return look.draw(c);
      c.drawImage(tile.image, -tile.pivotX * tile.rigWidth, -tile.pivotY * tile.rigHeight,
        tile.rigWidth, tile.rigHeight);
    },
    hair: c => braids(c, false),
    frontHair: c => braids(c, true),
  };
};
