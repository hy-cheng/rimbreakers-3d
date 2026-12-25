import type { Arm, Point } from './body';
import { ease } from './easing';
import { blendArm, type JointPose } from './poseBlend';
import { profileInset } from './profileSockets';

// Target is the outside of the ballhandler's jersey at the ribs, expressed
// in this defender's drawing. Keep the brace through the dribble clock reset.
export function postHands<T extends JointPose>(a:T, last:T|undefined,
  c:{age:number; weight:number; time:number}, push:number, target:Point,
  joint:(a:T,x:number,y:number)=>Point) {
  const pulse = (start:number, peak:number, end:number) =>
    ease((c.age-start)/(peak-start))*ease((end-c.age)/(end-peak));
  const give = pulse(.35,.437,.548), catchUp = pulse(.45,.532,.595);
  const profile = ease((Math.abs(push)-.18)/.74);
  const drawing = a as T & { illustrated?:string; profile:boolean };
  const inset = drawing.illustrated ? profileInset(drawing) : 0;

  for (const side of [-1,1]) {
    const key = side < 0 ? 'front' : 'rear';
    const [x,y] = joint(a,side*8.6,-22);
    const [sx,sy] = inset ? joint(a,side*(8.6-6*inset),-22) : [x,y];
    // Keep the upper palm planted. As the feet give ground the near hand
    // sweeps down beside the hip, then catches slightly higher on the ribs.
    const slip = side < 0 ? give : 0;
    const spread = (1-profile)*(6.5+4*slip);
    const wx = target[0] + side*spread + push*(1.1+15*slip);
    const wy = target[1] + (side < 0 ? 3.5+(3+7*profile)*slip-1.6*catchUp : -3.6+give);

    // The painter fits a free guard arm to 28.8 units. Solve inside that
    // span from the inset sleeve so it won't shorten the reach a second time.
    const span = Math.max(.01, Math.hypot(wx-sx,wy-sy));
    const reach = Math.min(1,27.6/span);
    const dx = (wx-sx)*reach, dy = (wy-sy)*reach;
    // In profile fold down under the wrist. Looking up the lane, let the
    // elbow peek around the ribs as the forearm foreshortens toward camera.
    const nx = (wx-sx)/span, ny = (wy-sy)/span;
    const outward = (1-profile)*ease((Math.abs(dy)-4)/9);
    // With the defender behind the post, fold the planted arm in toward
    // the chest. Flaring it outward here would put the elbow on the palm.
    const forward = side > 0 && a.view === 'front';
    const px = forward ? -ny : side*outward + profile*Math.sign(push)*ny;
    const py = forward ? 1 : 1-.65*outward;
    const norm = Math.hypot(px,py);
    // At full reach the bend must be perpendicular to the arm. Otherwise
    // the elbow can run into the wrist as the camera turns across the lane.
    const along = (nx*px+ny*py)*ease((span-7)/9);
    const bx = (px-along*nx)/norm, by = (py-along*ny)/norm;
    const room = 14.3**2 - .25*(dx*dx+dy*dy);
    const dot = .5*Math.abs(bx*dx+by*dy);
    const bend = Math.sqrt(room+dot*dot)-dot;
    const ex = sx + dx*.5 + bx*bend, ey = sy + dy*.5 + by*bend;
    // profileArm moves the elbow with the socket at paint time.
    const ox = .57*(sx-x), oy = .57*(sy-y);
    const arm:Arm = [ex-ox,ey-oy,sx+dx,sy+dy,'open',
      Math.atan2(sx+dx-ex,ey-sy-dy)];
    const from = a[key];
    blendArm(from,arm,c.weight);
    if (c.weight < 1) {
      // Arc the palm around the elbow when coming in from a wide guard.
      // A straight blend can collapse the forearm to a point mid-turn.
      const ux = from[2]-from[0]-ox, uy = from[3]-from[1]-oy;
      const vx = sx+dx-ex, vy = sy+dy-ey;
      const start = Math.atan2(uy,side*ux);
      let turn = Math.atan2(side*(ux*vy-uy*vx),ux*vx+uy*vy);
      // Either arc can bring the palm across the jersey. Stay on the arc
      // already in progress when a changing shoulder crosses the angle seam.
      if (Math.abs(turn)>1.8 && last && last.dir===a.dir) {
        const prev = last[key];
        const bearing = Math.atan2(prev[3]-prev[1]-oy,side*(prev[2]-prev[0]-ox));
        const other = turn-Math.sign(turn)*2*Math.PI;
        if (Math.cos(start+other*c.weight-bearing)>Math.cos(start+turn*c.weight-bearing)) turn = other;
      } else if (turn < -2.45) turn += 2*Math.PI;
      const angle = start+turn*c.weight;
      const len = Math.hypot(ux,uy)*(1-c.weight)+Math.hypot(vx,vy)*c.weight;
      // Unwind a cross-body reach below the shoulder in the rear drawing.
      if (a.view === 'back') arm[1] += 28*c.weight*(1-c.weight)*ease((side*(sx-ex)-1)/6);
      arm[2] = arm[0]+ox+side*len*Math.cos(angle);
      arm[3] = arm[1]+oy+len*Math.sin(angle);
    }
    a[key] = arm;
  }
}
