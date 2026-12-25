import type { Point } from './body';
import { clamp, gold, type Ctx } from './ink';
import { daniKnee, daniSkin } from './materialLight';

type Tile = { image: HTMLImageElement | HTMLCanvasElement; x: number; y: number };
type Bone = (c: Ctx, tile: Tile, hip: Point, knee: Point, width: number, flip: number, u: number, v: number) => void;
type Pose = { view: string; keySide?: number };
export interface LegInk {
  shin(c: Ctx, ankle: Point, sock: boolean): void;
  thigh: Bone;
}

// The two paintings share these swatches. They are independent of jersey
// dye. No readback of a player surface or of a cross-origin image is needed.
type Tones = [base: string, shade: string, deep: string, light: string, piping?: string];
const black: Tones = ['#29262c','#201e26','#181720','#7c7a7e','#ebddda'];
const pale: Tones = ['#fae1da','#e7aca2','#cc8f8b','#fff4e9'];
const colors: Record<string,Tones> = {
  val_kovacs: ['#fed3bd','#eca794','#ca7e72','#ffe7d5'],
  dani_reyes: ['#ffe4d6','#e7aca2','#cc8f8b','#fff4e9'],
  camille_laurent: pale, soraia_vance: pale,
  mina_takahashi: ['#ffe8da','#edae98','#cc8f8b','#fff4e9'],
  amara_okafor: ['#123d30','#0b2923','#071f1c','#235440',gold],
  ari: ['#d27b4c','#b35d40','#9a4436','#e4ae91'],
  dante: ['#ffc399','#d18d73','#ab6054','#ffdac0'],
  defne_aksoy: ['#e4e2f1','#9c9cad','#656678','#efedf6','#4b236d'],
  freya_lindqvist: ['#202a50','#1b2242','#161c38','#797f95'],
  ishani_menon: ['#ffddcb','#d69e98','#b66f71','#ffeadf'],
  nour_el_sayed: ['#ffdfd2','#d6a09d','#b66f74','#ffebe3'],
  ji_yeon_park: ['#ffded1','#d69f9c','#b66f73','#ffebe3'],
  kai: ['#ffbe94','#d18970','#ab5e52','#ffd7bd'],
  kira: ['#c97e5f','#b26051','#a14946','#dfb19e'],
  luana_ferraz: ['#ee9966','#cb7255','#b05349','#f5c1a2'],
  malik: black, zane: black,
  nadege_pierre_louis: ['#d8815b','#bc624e','#a74a44','#e8b39c'],
  rio: ['#d98a5c','#b8674b','#9c4a3c','#e8b79b'],
  roxy: ['#ffcfb1','#d69587','#b66967','#ffe2cf'],
  sina_taufa: ['#ffdfd0','#d6a09b','#b66f73','#ffebe2'],
  tala_dizon: ['#ffe2da','#d6a2a2','#b67177','#ffede8'],
  kenzo: ['#28262c','#181720','#11111b','#4a494d'],
  bo: ['#352f3b','#1d1b26','#121729','#55505a'],
};
const tights: Tones = ['#0b3336','#061e29','#041923','#285356'];
const pads: Record<string,Tones> = {
  mina_takahashi: ['#fcfbff','#c8c5dd','#928eab','#fff','#0c3830'],
  dante: ['#252432','#14141e','#10101a','#464456','#197667'],
  ji_yeon_park: ['#242639','#0e1425','#0b0f1f','#414560','#1d2445'],
  roxy: ['#242639','#0e1425','#0b0f1f','#414560','#171928'],
  saran_batbayar: ['#242639','#0e1425','#0b0f1f','#414560','#181d29'],
  teo: ['#252432','#14141e','#10101a','#464456','#1c4e42'],
};

type Project = (x: number, y: number) => Point;
// Project a point on either painting into the common knee frame. The
// longitudinal scale follows the bone, the transverse scale the costume.
// All illustrated kits use the 277 x 675 thigh and 219 x 1063 calf atlas.
function plane(ax: number, ay: number, dx: number, dy: number, width: number,
  vx: number, vy: number, len: number, flip: number, sy = 1): Project {
  const scale = 1 / (dx*dx + dy*dy);
  const cross = width * flip * Math.sqrt(scale) / len;
  const xx = vx*dx*scale + vy*dy*cross, xy = vx*dy*scale - vy*dx*cross;
  const yx = vy*dx*scale - vx*dy*cross, yy = vy*dy*scale + vx*dx*cross;
  return (u,v) => {
    const x = u-ax, y = v*sy-ay;
    return [x*xx+y*xy,x*yx+y*yy];
  };
}

// Trace just inside each painted contour. The nonzero union exposes an
// internal line only where the *other* painting continues beneath it.
// On a deep fold this leaves the outside contour and the far leg alone.
function seamWindow(c: Ctx, t: Project, s: Project, end: number, striped: boolean) {
  c.beginPath();
  c.moveTo(...t(52,590));
  c.lineTo(...t(68,570));
  c.quadraticCurveTo(...t(105,520),...t(149,592));
  c.lineTo(...t(154,603)); c.lineTo(...t(176,578));
  c.bezierCurveTo(...t(170,604),...t(180,648),...t(132,664));
  c.bezierCurveTo(...t(99,675),...t(62,655),...t(53,627));
  c.quadraticCurveTo(...t(48,606),...t(52,590));
  c.closePath();
  c.moveTo(...s(79,113));
  // The pale pinstripe starts at the very top of the black calf tile.
  // Cover the unused tail where it can peek out of a tightly folded leg.
  if (striped) c.bezierCurveTo(...s(77,42),...s(96,19),...s(145,18));
  else c.bezierCurveTo(...s(80,53),...s(114,76),...s(145,41));
  c.bezierCurveTo(...s(178,74),...s(221,48),...s(200,125));
  c.lineTo(...s(end<175 ? 192 : 178,end-16));
  c.lineTo(...s(160,end-2)); c.lineTo(...s(141,end-17));
  c.lineTo(...s(115,end-4));
  c.quadraticCurveTo(...s(98,end-23),...s(end<175 ? 78 : 69,end-7));
  c.quadraticCurveTo(...s(78,151),...s(79,113));
  c.closePath();
  c.clip();
}

function fill(c: Ctx, color: string) {
  c.fillStyle = color;
  c.fill();
}

// One fold continues the long dark plane of the quadriceps into the
// tibia. The inner crease compresses with the projected bend. The light
// catches the patella on the front and the two tendons on a rear view.
function kneePlanes(c: Ctx, t: Project, s: Project, tones: Tones, bend: number, back: boolean, pad: boolean) {
  const [base,shade,deep,light] = tones;
  const alpha=c.globalAlpha;
  const flex = Math.abs(bend), dark = tones===tights;
  const top = dark ? 174 : pad ? 167 : 155;
  c.fillStyle=base;
  c.fillRect(-8,-8,16,16);
  if (tones === daniSkin) {
    // One underside reaches around the leg instead of separate creases on
    // the thigh and shin. The turn follows the existing knee projection.
    c.beginPath();
    c.moveTo(...t(151,520));
    c.quadraticCurveTo(...t(155,560),...t(149-18*bend,581));
    c.bezierCurveTo(...t(143-15*bend,601),...s(148-12*bend,115),...s(151,170));
    c.quadraticCurveTo(...s(156,201),...s(198,259));
    c.lineTo(...s(268,276));
    c.lineTo(...s(270,87));
    c.lineTo(...t(256,588));
    c.lineTo(...t(252,500));
    fill(c,shade);
    if (!back) {
      c.beginPath();
      c.moveTo(...t(70,584));
      c.quadraticCurveTo(...t(83,557),...t(107,557));
      c.quadraticCurveTo(...t(91,567),...t(73,603));
      fill(c,light);
    }
    return;
  }
  c.beginPath();
  c.moveTo(...t(top,532));
  c.quadraticCurveTo(...t(top-8,570),...t(top+1,595));
  c.lineTo(...t(top-3,587));
  c.bezierCurveTo(...t(top-8,624),...s(145-16*bend,110),...s(150,159));
  c.lineTo(...s(158,145)); c.lineTo(...s(140,224));
  c.lineTo(...s(154,255));
  c.lineTo(...s(260,251));
  c.lineTo(...s(256,102));
  c.lineTo(...t(251,621));
  c.lineTo(...t(242,514));
  fill(c,shade);
  if (!pad && !dark) {
    c.beginPath();
    c.moveTo(...t(38,536)); c.lineTo(...t(76,536));
    c.quadraticCurveTo(...t(54,598),...t(74,613));
    c.lineTo(...s(86,142)); c.lineTo(...s(103,189));
    c.lineTo(...s(110,162)); c.lineTo(...s(58,102));
    c.lineTo(...t(10,616));
    fill(c,shade);
  }
  c.beginPath();
  c.moveTo(...t(79,583)); c.lineTo(...t(114,567));
  c.lineTo(...t(106,581)); c.lineTo(...t(122,577));
  c.quadraticCurveTo(...t(95,590),...t(83,606));
  c.globalAlpha=alpha*(back ? .53 : 1);
  fill(c,light);
  // The pressure line is a tapered plane. Keep the front of the knee
  // open, without a horizontal ring at extension.
  c.beginPath();
  const sign = bend<0 ? -1 : 1;
  c.moveTo(...t(113+sign*67,592));
  c.quadraticCurveTo(...t(113+sign*54,617),...t(113+sign*10,625));
  c.lineTo(...t(113+sign*35,627));
  c.lineTo(...s(146+sign*32,171));
  c.lineTo(...s(146+sign*72,125));
  c.lineTo(...t(113+sign*85,594));
  c.globalAlpha = alpha*flex;
  fill(c,deep);
  c.beginPath();
  if (back) {
    c.moveTo(...t(64,580)); c.lineTo(...t(120,628));
    c.lineTo(...t(157,598)); c.lineTo(...t(119,647));
    c.lineTo(...s(112,167)); c.lineTo(...t(100,627));
  } else {
    c.moveTo(...t(137-9*bend,609));
    c.quadraticCurveTo(...t(115-8*bend,630),...t(81,612));
    c.lineTo(...t(106,637)); c.lineTo(...s(132,141));
    c.lineTo(...t(128,625));
  }
  c.globalAlpha = alpha*(back ? .67 : .83);
  fill(c,shade);
}

// A long angular shadow under the same elevated key used by kitShade.
// Follow the lit turn on both segments. A calf can turn almost horizontal
// while its thigh is still vertical. The V narrows under that compression.
function muscleShade(c: Ctx, t: Project, s: Project, key: number, bend: number, dark: boolean, lower: number) {
  const j = Math.sign(key);
  if (!j) return;
  const inside = Math.max(0,j*bend);
  c.beginPath();
  c.moveTo(...t(130+j*82,365));
  c.quadraticCurveTo(...t(125+j*72,399),...t(119+j*27,488));
  c.lineTo(...t(119+j*40,471));
  c.lineTo(...t(116+j*22,555));
  c.lineTo(...t(116+j*31,542));
  c.bezierCurveTo(...t(113+j*(37-24*inside),600),...t(113+j*(39-25*inside),617),...s(139+j*16,148));
  c.lineTo(...s(133+j*25,137));
  // As the shin foreshortens, keep the tip above the painted high-top.
  // The collar can cover most of the lower leg on a trailing step.
  const span=clamp((lower-5)/8);
  c.quadraticCurveTo(...s(128+j*9,203),...s(123-16*span+j*25,213+67*span));
  c.lineTo(...s(123-18*span+j*13,207+58*span));
  c.quadraticCurveTo(...s(119-15*span+j*39,221+105*span),...s(116-22*span+j*8,231+236*span));
  c.lineTo(...s(119-20*span+j*25,222+197*span)); c.lineTo(...s(118-24*span+j*27,239+314*span));
  c.lineTo(...s(119-25*span+j*42,230+298*span));
  c.bezierCurveTo(...s(119-24*span+j*(46+9*span),223+218*span),
    ...s(118-10*span+j*(52+31*span),222+147*span),...s(117+j*58,221+27*span));
  c.lineTo(...s(132+j*51,171));
  c.quadraticCurveTo(...s(144+j*53,108),...t(112+j*54,603));
  c.lineTo(...t(118+j*61,535)); c.lineTo(...t(122+j*76,460));
  c.closePath();
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*.32*Math.abs(key);
  fill(c,dark ? '#07071e' : '#471735');
  c.globalAlpha=alpha;
}

// The ends of a stripe can almost coincide in projection on a folded
// leg. Shorten both tangents there so the line cannot curl back on itself.
function trim(c: Ctx, t: Project, s: Project, tones: Tones, pad: boolean) {
  const color=tones[4];
  if (!color) return;
  const [a,p,q,b] = pad ? [t(82,553),t(109,613),s(108,105),s(82,199)] :
    tones===black ? [t(74,544),t(71,613),s(98,144),s(76,262)] :
    color===gold ? [t(82,549),t(93,621),s(100,119),s(75,262)] :
    [t(155,536),t(200,597),s(136,117),s(89,262)];
  const mix = clamp((Math.hypot(a[0]-b[0],a[1]-b[1])-.48)/3.8);
  c.beginPath();
  c.moveTo(...a);
  c.bezierCurveTo(a[0]+mix*(p[0]-a[0]),a[1]+mix*(p[1]-a[1]),
    b[0]+mix*(q[0]-b[0]),b[1]+mix*(q[1]-b[1]),...b);
  c.lineWidth = pad ? .42 : tones===black ? .18 : .31;
  c.strokeStyle = color;
  c.lineCap='round';
  c.stroke();
  if (color===gold) {
    c.lineWidth=.105; c.strokeStyle='#fff1d8a8'; c.stroke();
  }
}

// The loose trousers use a zigzag panel instead of a skin-tight knee.
function folds(c: Ctx, t: Project, s: Project, tones: Tones, stripe: boolean) {
  c.save();
  c.beginPath();
  c.moveTo(...s(76,105)); c.quadraticCurveTo(...s(73,13),...s(147,13));
  c.bezierCurveTo(...s(203,15),...s(222,48),...s(196,196));
  c.lineTo(...s(109,260)); c.lineTo(...s(76,164)); c.closePath();
  c.clip();
  c.beginPath();
  c.moveTo(...t(23,607)); c.lineTo(...t(193,594));
  c.lineTo(...s(198,184)); c.lineTo(...s(107,253));
  c.lineTo(...s(65,189)); c.lineTo(...s(65,58));
  fill(c,tones[0]);
  c.beginPath();
  c.moveTo(...t(37,622)); c.lineTo(...t(198,535));
  c.lineTo(...t(137,638)); c.lineTo(...s(159,155));
  c.lineTo(...s(75,279)); c.lineTo(...s(112,134));
  fill(c,tones[1]);
  c.beginPath();
  c.moveTo(...s(91,201)); c.lineTo(...t(173,612)); c.lineTo(...s(129,185));
  fill(c,tones[3]);
  c.restore();
  if (!stripe) return;
  c.beginPath();
  c.moveTo(...t(30,576)); c.lineTo(...t(71,634));
  c.lineTo(...s(96,155)); c.lineTo(...s(88,232)); c.lineTo(...s(48,232));
  c.lineTo(...s(79,157)); c.lineTo(...t(48,642));
  fill(c,'#9bc2af');
  c.beginPath();
  c.moveTo(...t(31,580)); c.lineTo(...t(48,631));
  c.lineTo(...s(79,160)); c.lineTo(...s(55,238)); c.lineTo(...s(67,238));
  c.lineTo(...s(89,161)); c.lineTo(...t(57,629));
  fill(c,'#b9de46');
}

function kneeInk(c: Ctx, a: Pose, id: string, tones: Tones, pad: boolean, hip: Point, knee: Point,
  ankle: Point, width: number, calfWidth: number, flip: number, sock: boolean) {
  const dx=knee[0]-hip[0], dy=knee[1]-hip[1], upper=Math.hypot(dx,dy);
  const vx=ankle[0]-knee[0], vy=ankle[1]-knee[1], lower=Math.hypot(vx,vy);
  if (upper<2 || lower<3.5) return;
  const bend=flip*(vx*dy-vy*dx)/(upper*lower);
  const t=plane(.41*277,.92*675,(.41-.490975)*277,(.92-.131852)*675,width/277,dx,dy,upper,flip);
  const s=plane(.666667*219,.084666*1063,(.36-.666667)*219,(.702-.084666)*1063,calfWidth/219,
    vx,vy,lower,flip,sock ? .505/.58 : 1);
  c.save();
  c.translate(...knee);
  c.globalCompositeOperation='source-atop';
  c.globalAlpha *= clamp((lower-3.5)/2)*clamp((upper-2)/2);
  if (id==='kenzo' || id==='bo') folds(c,t,s,tones,id==='kenzo');
  else {
    const key=a.keySide===undefined ? 0 : clamp(-flip*(.56*(a.keySide*dy+.8*dx)/upper+
      .44*(a.keySide*vy+.8*vx)/lower),-1,1);
    const high=id==='sina_taufa'||id==='tala_dizon';
    c.save();
    seamWindow(c,t,s,high ? 144 : pad ? 197 : 251,tones===black);
    kneePlanes(c,t,s,tones,bend,a.view==='back',pad);
    c.restore();
    muscleShade(c,t,s,key,bend,tones===tights || tones===black || tones[4]===gold,lower);
    trim(c,t,s,tones,pad);
  }
  c.restore();
}

// These tights end above the high-top. Give the exposed ankle a cast
// shadow before the sneaker is painted, so the collar always cuts it off.
function ankleInk(c: Ctx, id: string, right: boolean, width: number) {
  const val = id==='val_kovacs';
  if (!val && id!=='malik' && !(id==='ari' && right)) return;
  c.save();
  c.scale(width/219,width/219);
  c.translate(-.666667*219,-.084666*1063);
  c.globalCompositeOperation='source-atop';
  if (val) {
    // The red cuff in the source art peeks out beside the live dark one.
    c.beginPath();
    c.moveTo(42,602); c.quadraticCurveTo(91,612,157,601);
    c.lineTo(145,748); c.lineTo(54,748);
    fill(c,right ? '#b20f23' : '#31091e');
  } else {
    c.beginPath();
    c.moveTo(45,613); c.lineTo(143,610); c.lineTo(141,748);
    c.lineTo(114,748); c.lineTo(104,675); c.lineTo(111,687);
    c.lineTo(100,636); c.quadraticCurveTo(73,632,45,621);
    fill(c,'#3c12294d');
    c.beginPath();
    c.moveTo(52,637); c.lineTo(63,647); c.lineTo(67,710);
    fill(c,'#fff3e34d');
  }
  c.restore();
}

// Per draw only. drawFootwear can refine the knee several times and the
// shoe collar can be far from the sole. Use its final shin transform, then
// finish inside drawHem's existing leg clip, before the shorts and shadow.
export function legInk(a: Pose, id: string, right: boolean, calfWidth: number, bone: Bone): LegInk | undefined {
  const pad = right || id==='teo' || id==='saran_batbayar' ? pads[id] : undefined;
  const tones = pad ?? (right && id==='dani_reyes' ? tights : right && id==='ari' ? black : colors[id]);
  if (!tones) return;
  let ankle: Point | undefined, sock = false;
  return {
    shin(c, tip, short) {
      ankle = tip;
      sock = short;
      ankleInk(c,id,right,calfWidth);
    },
    thigh(c, tile, hip, knee, width, flip, u, v) {
      bone(c,tile,hip,knee,width,flip,u,v);
      const paint = id === 'dani_reyes' && !right ? daniKnee(tile.image) ?? tones : tones;
      if (ankle) kneeInk(c,a,id,paint,!!pad,hip,knee,ankle,width,calfWidth,flip,sock);
    },
  };
}
