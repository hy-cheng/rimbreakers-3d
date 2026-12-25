import { clamp, ink, type Ctx } from './ink';
import type { Leg } from './body';

type Footfall = { progress: number; contactEnd: number; blend: number };
const steps = new WeakMap<Leg, Footfall>();

// The running pass knows the physical support interval. A single shoe's
// clock runs from its own strike to the next strike of that same foot.
export function setRunShoe(leg: Leg, progress: number, contactEnd: number, blend: number) {
  if (!(blend > 0 && progress >= 0 && progress <= 1 && contactEnd > 0 && contactEnd < 1)) {
    steps.delete(leg);
    return;
  }
  steps.set(leg, { progress, contactEnd, blend: Math.min(1, blend) });
}

export function runShoe(leg: Leg) {
  return steps.get(leg);
}

// RBDS001 at 4.5 m/s. Eight intervals over support (samples 571–603),
// sixteen over recovery (603–669.5). Keep the signed forward projection
// when the heel rises past the toe, instead of reversing the shoe yaw.
// The numerical trace and the matching take are in WornShoes/Nadege/RunCapture.
// Round to degrees and join adjacent cycles at their mean strike angle.
const roll = [-3,1,2,2,3,6,16,33,54,70,81,92,105,115,119,116,105,88,71,53,36,19,4,-4,-3];

function runningPitch(progress: number, end: number) {
  const t = progress < end ? 8 * progress / end : 8 + 16 * (progress-end) / (1-end);
  const i = Math.min(23, Math.floor(t));
  const u = t-i;
  const a = roll[i], b = roll[i+1];
  const m = (b - roll[i ? i-1 : 23]) * .5, n = (roll[i===23 ? 1 : i+2]-a) * .5;
  return (a + u * (m + u * (3*(b-a)-2*m-n + u * (2*(a-b)+m+n)))) * Math.PI/180;
}

function smooth(t: number) {
  const u = clamp(t);
  return u*u*(3-2*u);
}

export type RunPlate = {
  amount: number; pitch: number; height: number; bottom: number;
  heelX: number; toeX: number; fold: number; rock: number;
};

// A raised heel can still hide the rubber in a high camera. Show the
// sole only once the heel-to-pad angle has overtaken the viewing angle.
// Keep the toe on the existing painted floor until the actor unloads.
export function runPlate(step: Footfall | undefined, elevation: number | undefined, span: number,
    clearance: number, lean: number, receive: number): RunPlate | undefined {
  if (!step || elevation == null || span >= .68 || receive >= 1) return;
  const amount = step.blend * (1-receive) * smooth((.68-span)/.34);
  const pitch = runningPitch(step.progress,step.contactEnd);
  const rock = amount * smooth((pitch-.14)/.94);
  // The rounded edge of the rubber appears slightly before the flat sole.
  const raised = Math.max(0, Math.sin(pitch-elevation+.074));
  const height = 13.65 * raised * amount;
  // The last toe rolls once during release. As the leg swings through,
  // keep daylight below the toe until the next true contact.
  const free = smooth((step.progress-step.contactEnd-.018)/.032);
  const room = Math.max(0,clearance-1.2*free);
  const bottom = Math.min(room, raised * 3.75 * amount);
  const fold = smooth((height-1.2)/8);
  const heelX = -2.93*span;
  // Compress the long axis in flight. Both pressure and the court
  // point stay at the old pad center until the toe actually lifts.
  const turn = Math.max(-.96*span,lean*1.2*smooth(span/.15));
  const toeX = 4.32*span + fold*smooth(clearance/3)*(turn-6.09*span);
  return { amount, pitch, height, bottom, heelX, toeX, fold, rock };
}

// The pale welt wraps one heel pad and one larger, rounded forefoot.
// Join them through a narrow waist over the instep.
export function drawRunnerTread(c: Ctx, plate: RunPlate, rubber: string, rim: string) {
  const { height, bottom, heelX, toeX, fold } = plate;
  if (height < .06) return;
  const alpha = c.globalAlpha;
  const appear = smooth(height/1.55);
  c.globalAlpha = alpha*appear;
  const x = (u:number,t:number) => heelX+(toeX-heelX)*t+u;
  const y = (t:number) => bottom-height*(1-t);
  const start = (u:number,t:number) => { c.beginPath(); c.moveTo(x(u,t),y(t)); };
  const q = (a:number,b:number,u:number,t:number) => c.quadraticCurveTo(x(a,b),y(b),x(u,t),y(t));
  const fill = (color:string) => { c.closePath(); c.fillStyle=color; c.fill(); };
  start(0,0);
  q(-3.18,0,-2.77,.28);
  q(-3.35+1.51*fold,.44,-2.97,.60);
  q(-4.42,1,0,1);
  q(4.42,1,2.97,.60);
  q(3.35-1.51*fold,.44,2.77,.28);
  q(3.18,0,0,0);
  fill(rim);
  c.lineWidth=.32; c.strokeStyle=ink; c.stroke();
  start(0,.048);
  q(-2.75,.05,-2.29,.275);
  q(-1.72,.49,-1.29,.40);
  q(0,1.04-.8*fold,1.29,.40);
  q(1.72,.49,2.29,.275);
  q(2.75,.05,0,.048);
  fill(rubber);
  start(0,.155+.231*fold);
  q(-2.32,.517,-2.71,.724);
  q(-3.06,.972,0,.972);
  q(3.06,.972,2.71,.724);
  q(2.32,.517,0,.155+.231*fold);
  fill(rubber);
  if (fold>.01) {
    c.globalAlpha=alpha*fold*.22;
    c.strokeStyle=rim; c.lineWidth=.34;
    for (const t of [.19,.63,.78]) {
      start(-1.82,t+.063);
      c.lineTo(x(0,t),y(t));
      c.lineTo(x(1.82,t+.063),y(t+.063));
      c.stroke();
    }
  }
  c.globalAlpha=alpha;
}
