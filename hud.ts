import { shortName } from './shortName';
import { drawActionAlert, drawRuling, liveCardOpacity } from './2d/actionAlerts';
import { staminaRating } from '../stamina.mjs';
import { monogram, wordmark } from './brand';
﻿import { MatchState, PlayerState, PlayPhase } from '../sim/types';
import { head, look, type Mood } from './2d/cast';
import { faceFolder } from '../ultPortrait';
import { drawRosterBreakdown } from './rosterBreakdown';
import { drawWinProbChart, type LivePick } from './2d/winProb';
import { paintFaceBackdrop } from './portraitBackdrop';
import { beginCardBurn } from './cardFire';
import { cardCharges, tabHeight, ultimateTabPath, type Charge } from './ultimateBurn';
import { Ctx, clamp, clockPanel, dots, gold, ink, lime, liveCard, meterTrack, paper, shape, standaloneCard, teamColor } from './2d/ink';

function plate(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  slant = 10,
  edge = '',
  texture = false,
) {
  c.beginPath();
  c.moveTo(x + slant, y);
  c.lineTo(x + w, y);
  c.lineTo(x + w - slant, y + h);
  c.lineTo(x, y + h);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (texture) {
    c.fillStyle = dots(c);
    c.fill();
  }
  if (edge) {
    c.lineWidth = 3;
    c.strokeStyle = edge;
    c.stroke();
  }
}
type HudFace = 'broadcast' | 'comic' | 'text';

function label(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  w: number,
  size: number,
  color = paper,
  align: CanvasTextAlign = 'center',
  face: HudFace = 'comic',
) {
  c.font = face === 'broadcast'
    ? '900 ' + size + 'px "Big Shoulders", sans-serif'
    : face === 'text' ? '700 ' + size + 'px Tomorrow, sans-serif'
    : size + 'px Bangers, Impact, sans-serif';
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(str, x, y, w);
}

function scoreboard(c: Ctx, w: number, s: MatchState) {
  // The centered group includes the 36px pause control and a 5px gap.
  const y = 7, k = Math.min(1, (w - 57) / 316);
  const x = w / 2 - 20.5;
  c.save();
  c.translate(Math.round(x), y);
  c.scale(k, Math.max(0.85, k));
  plate(c, -158, 0, 316, 36, ink+'EE', 8);
  plate(c, -53, 0, 106, 36, clockPanel, 8);
  for (const team of [0, 1] as const) {
    const dir = team ? 1 : -1;
    const color = teamColor(team);
    const center = dir * 120;
    label(c, team ? 'AWAY' : 'HOME', center, 19, 40, 14, color, 'center', 'text');
    label(c, String(s.score[team]), dir * 74, 19, 38, 30, color);
    if (s.team === team) {
      plate(c, center - 24, 34, 46, 3, color, 1);
      c.beginPath();
      c.arc(dir * 145, 18, 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  const time = Math.ceil(Math.max(0, s.time));
  const clock = Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
  if (s.ot) label(c, s.ot===1 ? 'OT' : s.ot+'OT', -16, 8, 48, 12, gold);
  label(c, clock, -16, s.ot ? 24 : 19, 52, s.ot ? 20 : 24);
  const danger = s.clock <= 4;
  plate(c, 12, 6, 30, 24, danger ? '#CE2041' : gold, 4);
  label(c, String(Math.ceil(Math.max(0, s.clock))), 27, 19, 21, 20, danger ? paper : ink);
  c.restore();
}

function meter(c: Ctx, y: number, w: number, value: number, color: string, pulse: number, segments = 5) {
  c.fillStyle = meterTrack;
  c.fillRect(0, y, w, 5);
  const length = w * clamp(value);
  c.fillStyle = color;
  c.fillRect(0, y, length, 5);
  if (pulse) {
    c.save();
    c.globalAlpha *= pulse;
    c.fillStyle = paper;
    c.fillRect(0, y, length, 2);
    c.restore();
  }
  c.fillStyle = ink;
  for (let i = 1; i < segments; i++) c.fillRect(Math.round((i * w) / segments), y, 1, 5);
}

function turboMeter(c: Ctx, p: PlayerState, y: number, width: number, pulse: number) {
  // Capacity sets the divisions. Only the fill changes as Turbo is spent.
  const segments = Math.round(staminaRating(p.name) / 10);
  const turbo = p.fuel / Math.max(1, p.maxFuel);
  meter(c, y, width, turbo, turbo < .2 ? '#FF5537' : lime, p.sprinting || p.hot ? pulse : 0, segments);
}

const portraits = new Map<string, HTMLCanvasElement>();

type FaceState = 'normal' | 'ready';
type FacePair = Partial<Record<FaceState, HTMLImageElement>>;
const faces = new Map<string, FacePair>();

function heroFace(id: string, state: FaceState) {
  const cached = faces.get(id);
  if (cached) return cached[state];
  const folder = faceFolder(id);
  if (!folder || typeof Image === 'undefined') return;
  // Request both expressions once, only for heroes with visible portraits.
  const pair: FacePair = {};
  faces.set(id, pair);
  for (const expression of ['normal', 'ready'] as const) {
    const image = new Image();
    image.src = new URL(`hero-faces/${folder}-${expression}.png`, document.baseURI).href;
    image.decode().then(() => { pair[expression] = image; }).catch(() => {
      // Missing artwork keeps the existing portrait for this expression.
    });
  }
}

const plates = new Map<string, HTMLCanvasElement>();
let layout = '';

// At fractional display scales a card may start between device pixels.
// Bake that offset into the bitmap and blit it at an integer pixel boundary.
function cachedTile(
  c: Ctx, cache: Map<string, HTMLCanvasElement>, key: string,
  width: number, height: number, padding: number, draw: (target: Ctx) => void,
) {
  const { a: scale, e, f } = c.getTransform();
  const dx = e - Math.floor(e - padding * scale);
  const dy = f - Math.floor(f - padding * scale);
  const variant = key + '/' + dx + '/' + dy;
  let image = cache.get(variant);
  if (!image) {
    image = document.createElement('canvas');
    image.width = Math.ceil(width * scale + dx);
    image.height = Math.ceil(height * scale + dy);
    const target = image.getContext('2d')!;
    target.setTransform(scale, 0, 0, scale, dx, dy);
    target.lineJoin = target.lineCap = 'round';
    draw(target);
    cache.set(variant, image);
  }
  c.drawImage(image, -dx / scale, -dy / scale, image.width / scale, image.height / scale);
}

function portraitImage(ctx: Ctx, p: PlayerState, mood: Mood, state: FaceState) {
  const face = heroFace(p.id, state);
  const key = p.id + '/' + p.team + '/' + (face ? state : mood);
  cachedTile(ctx, portraits, key, 69, 64, 0, (c) => {
    plate(c, 1, 1, 67, 62, teamColor(p.team), 10, '', true);
    c.clip();
    if (face) {
      c.imageSmoothingQuality = 'high';
      paintFaceBackdrop(c, state === 'ready');
      c.drawImage(face, 1, -1.5, 67, 67);
      return;
    }
    const d = look(p.id, p.team);
    const tall = d.style === 'sunburst' || d.style === 'bolt';
    const zoom = tall ? 0.91 : 1.04;
    c.translate(d.style === 'bolt' ? 26 : 34, tall ? 42 : 40);
    c.scale(p.team ? -zoom : zoom, zoom);
    shape(c, 'M-26 30Q-25 16 -4 12L11 13Q24 17 26 30Z', ink, 2);
    shape(c, 'M-18 25L-12 16L1 24L13 16L20 26Z', d.trim);
    head(c, d, mood, 0, true);
  });
}

// Name the action performed by the card owner, including the two lob passers.
const ultimateType: Record<string, string> = {
  kai: 'Lob', malik: 'Block', dante: 'Shot', rio: 'Dunk', bo: 'Steal',
  kenzo: 'Steal', ari: 'Shot', teo: 'Block', zane: 'Dunk',
  val_kovacs: 'Dunk', dani_reyes: 'Dunk', ji_yeon_park: 'Dunk', sina_taufa: 'Dunk',
  tala_dizon: 'Dunk', kira: 'Dunk', roxy: 'Dunk',
  camille_laurent: 'Shot', luana_ferraz: 'Shot',
  amara_okafor: 'Block', freya_lindqvist: 'Block', defne_aksoy: 'Block', nadege_pierre_louis: 'Block',
  mina_takahashi: 'Steal', soraia_vance: 'Steal', saran_batbayar: 'Steal',
  ishani_menon: 'Lob', nour_el_sayed: 'Lob',
};
export const cardSlant = 6;
const statRowHeight = 18;
const moveHeight = 15;

function moveName(c: Ctx, p: PlayerState, x: number, y: number, width: number, color: string, twoLines = false) {
  const name = p.ultName?.trim().toUpperCase();
  if (!name) return;
  if (twoLines && name.length > 8) {
    const mid = name.length / 2;
    let split = -1;
    for (let i = 1; i < name.length; i++)
      if (name[i] === ' ' && Math.abs(i-mid) < Math.abs(split-mid)) split = i;
    if (split > 0) {
      label(c, name.slice(0, split), x, y-5, width, 11, color, 'center', 'broadcast');
      label(c, name.slice(split+1), x, y+5, width, 11, color, 'center', 'broadcast');
      return;
    }
  }
  label(c, name, x, y, width, twoLines ? 11 : 13, color, 'center', 'broadcast');
}
const portraitWidth = 138;

function tabBacking(c: Ctx, width: number, extra: number, reveal: number, inverted: boolean) {
  c.save();
  c.translate(-cardSlant*extra/50, 50+extra);
  // Cover the card's partially painted bottom pixel at fractional HUD scales.
  const { d, f } = c.getTransform();
  const overlap = (f - Math.floor(f)) / d;
  c.beginPath();
  c.rect(-cardSlant, -overlap, width, (tabHeight + overlap) * reveal);
  c.clip();
  const center = ultimateTabPath(c, width, cardSlant, overlap);
  c.fillStyle = inverted ? '#000' : gold;
  c.fill();
  c.restore();
  return center;
}

function tabText(p: PlayerState, width: number, activated: boolean, face: HudFace) {
  // A club can deal a different move to this athlete.
  const type = face === 'broadcast' ? undefined : ultimateType[p.id];
  if (activated) return face === 'broadcast' ? 'ULTIMATE ACTIVATED' : p.ultName?.trim().toUpperCase() || 'ULTIMATE ACTIVATED';
  return (width < 116 ? 'Ult' : 'Ultimate') + (type ? ' ' + type : '') + ' Ready!';
}

function athlete(c: Ctx, p: PlayerState, s: MatchState, width: number, stackScale: number, charge: Charge, face: HudFace) {
  const color = teamColor(p.team);
  const selected = s.human >= 0 && p.index === s.selected;
  const portrait = width >= portraitWidth && width * stackScale >= portraitWidth;
  const start = portrait ? 51 : 11;
  const room = width - start - 9;
  const pulse = 0.45 + 0.35 * Math.sin(s.live * 10 + p.index);
  const { activated } = charge;
  const row = s.cardStats?.[p.index];
  const stats = row?.text ? statRowHeight : 0;
  const extra = stats + (face === 'broadcast' ? moveHeight : 0);
  const offset = cardSlant*extra/50;
  const age = s.live - (activated ? charge.started : charge.readySince);
  const inverted = activated && Math.floor(age * 4) % 2 === 0;
  const tab = (activated || charge.ready) && s.phase !== PlayPhase.Final;
  const reveal = !tab ? 0 : activated ? 1 : 1 - (1 - clamp(age / .2)) ** 3;
  charge.paintedHeight = 50 + extra + tabHeight * reveal;
  const finishBurn = beginCardBurn(c, charge, p, s.live, width, cardSlant);
  cachedTile(c, plates, color + selected + '/' + activated + '/' + extra + '/' + !!row, width + 2, 52+extra, Math.ceil(offset)+2, (target) => {
    // One continuous silhouette avoids a seam at fractional canvas scales.
    plate(target, -offset, 0, width+offset, 50+extra, activated ? gold : row ? liveCard : standaloneCard,
      cardSlant+offset, selected ? paper : '');
    if (!portrait) plate(target, 0, 0, 9, 50, color, 6);
  });
  const center = reveal ? tabBacking(c, width, extra, reveal, inverted) : 0;
  if (portrait) {
    const mood = p.stun || p.down ? 'dizzy' : p.hot ? 'roar' : s.owner === p.index ? 'focus' : 'grin';
    c.save();
    c.translate(1, 2);
    c.scale(0.7, 0.7);
    portraitImage(c, p, mood, activated || charge.ready ? 'ready' : 'normal');
    c.restore();
  }
  finishBurn?.();
  if (reveal) {
    // The tab burns with the paper, but the lettering stays above the flame.
    c.save();
    c.translate(-offset, 50 + extra);
    if (reveal < 1) {
      c.beginPath();
      c.rect(-cardSlant, 0, width, tabHeight * reveal);
      c.clip();
    }
    label(c, tabText(p, width, activated, face), center, tabHeight / 2 + .5,
      width - (finishBurn ? 30 : 14), 16, inverted ? gold : '#000', 'center', face);
    c.restore();
  }
  if (face === 'broadcast') {
    moveName(c, p, (width-cardSlant-offset)/2, 50+stats+moveHeight/2, width-cardSlant-7, activated ? ink : gold);
  }
  if (row && stats) {
    label(c,row.flash || row.text,(width-cardSlant-offset)/2,59,width-cardSlant-6,
      row.flash ? 16 : 14,activated ? '#000' : row.flash ? lime : paper,'center', face);
  }
  if (selected) {
    c.save();
    c.translate(3, 25);
    shape(c, 'M0 -6L8 0L-1 6Z', paper, 1.5);
    c.restore();
  }
  c.translate(start, 0);
  const pts = room >= 87 ? p.points + ' PTS' : String(p.points);
  const nameSize = Math.max(17, 12.5 / stackScale);
  label(c, shortName(p), 1, 11, row ? room : room - (room >= 87 ? 33 : 17), nameSize, activated ? '#000' : color, 'left', 'broadcast');
  if (!row) label(c, pts, room, 11, room >= 87 ? 31 : 16, Math.max(13, 9.5 / stackScale), activated ? '#000' : paper, 'right', face);
  const dx = 33;
  const meterSize = Math.max(12, 9 / stackScale);
  label(c, p.hot ? 'HOT' : 'TURBO', 0, 27, dx - 3, meterSize, activated ? '#000' : lime, 'left', face);
  label(c, charge.ready ? 'ULT!' : 'ULT', 0, 40, dx - 3, meterSize, activated ? '#000' : gold, 'left', face);
  c.translate(dx, 0);
  turboMeter(c, p, 24, room - dx, pulse);
  const remaining = charge.progress >= 0 ? 1 - charge.progress : p.meter / Math.max(1, p.maxMeter);
  meter(c, 37, room - dx, remaining, activated ? '#000' : gold, charge.ready ? pulse : 0);
}

export function cardLayout(w: number, h: number, teamSize: number, stats=false, club=false) {
  // Flank the clock on wide courts and move below it on smaller displays.
  const below = w < 396 + teamSize * 164;
  const stacked = w < teamSize * 208 && h > 450;
  const gap = 5;
  // Leave room for the extended slope and the selected player's outline.
  const margin = (w < 960 ? 6 : 10) + (stats ? 3 : 0);
  const count = stacked ? 1 : teamSize;
  // The portrait stacks extend down beside the far basket. Leave a clear
  // center lane for the clock and backboard even on a 320px screen.
  // The scoreboard reaches 178px left of centre and pause reaches 181px right.
  const centerGap = stacked ? Math.min(128, w * .34) : below ? 10 : 2 * (181 + 12);
  const available = Math.floor(((w - centerGap) / 2 - margin - (count - 1) * gap) / count);
  // Grow portraits and type with the card. Once height is capped, give the
  // remaining horizontal room to the name and meters on ultrawide displays.
  const compact = below || h <= 450;
  const top = below ? 50 : 7;
  // The last phone card can otherwise cover a wing player's head. Keep
  // the name close to 13 CSS pixels and reserve the same space for tabs.
  const phone = stacked && !stats && available < portraitWidth;
  const stackRoom = h * .25 - top - (teamSize - 1) * gap;
  const stackScale = stackRoom / (50 * teamSize + (teamSize - 1) * tabHeight);
  const scaleLimit = phone ? Math.min(.76, Math.max(.66, stackScale))
    : compact ? 1 : Math.min(1.64, Math.max(1, h * .085 / 50));
  const k = Math.min(scaleLimit, Math.max(1, available / portraitWidth), available / 88,
    h <= 450 ? (h * 0.13 - 6) / 50 : Infinity);
  const width = k <= 0 ? 0 : compact ? Math.min(156, Math.floor(available / k)) : Math.round(available / k * 100) / 100;
  const step = (compact ? Math.floor(width * k) : available) + gap;
  const height = Math.ceil((50 + (stats ? statRowHeight : 0) + (club ? moveHeight : 0)) * k);
  // Reserve tab space between stacked cards so a charge never moves another player.
  const tab = Math.ceil(tabHeight * k);
  const rowStep = height + gap + (stacked ? tab : 0);
  return { below, stacked, gap, margin, count, k, width, step, height, top, tab, rowStep,
    homeX: margin, awayX: w - margin - count * step + gap };
}

export function compactLiveLayout(w: number, h: number, count: number) {
  const center = h <= 500 && w >= 520 ? 264 : 376;
  const below = w < center + count * 84;
  const gap = 3;
  const step = Math.floor((w - (below ? 10 : center) - 10) / (2 * count));
  const margin = below ? Math.floor((w - count * step * 2 - 10) / 2) : 5;
  return { below, stacked:false, gap, k:1, width:step-gap, step, height:step-gap < 96 ? 55 : 48,
    top:below ? 48 : 8, tab:0, rowStep:0, homeX:margin, awayX:w-margin-count*step+gap };
}

export function hudCards(w:number,h:number,s:MatchState,live:boolean) {
  const compact=live && (w<=960 || h<=500);
  const layout=compact ? compactLiveLayout(w,h,s.teamSize) : cardLayout(w,h,s.teamSize,!!s.cardStats,live);
  return {compact, ...layout};
}

export function drawHud(c: Ctx, w: number, h: number, s: MatchState, rosterOpen = false, aiVsAi = false, clubs?: string[], livePick?: LivePick) {
  const face: HudFace = clubs ? 'broadcast' : 'comic';
  const { compact, below, stacked, gap, k, width, step, height, top, tab, rowStep, homeX, awayX } =
    hudCards(w,h,s,!!clubs);
  if (k <= 0) return;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.textBaseline = 'middle';
  const charges = cardCharges(c, s);
  const hudBottom = top + (stacked ? s.teamSize - 1 : 0) * rowStep + height + gap +
    (charges.some(slot => slot.ready || slot.activated) ? tab : 0);
  if (!clubs) scoreboard(c, w, s);
  drawActionAlert(c, w, h, s, below ? hudBottom : 50, charges, !clubs);
  drawRuling(c,w,below && !stacked ? hudBottom+5 : 55,s,clubs,stacked);
  // Retain expression/selection variants only for the current layout.
  const size = [w, h, width, k, c.getTransform().a].join('/');
  if (size !== layout) {
    layout = size;
    plates.clear();
    portraits.clear();
  }
  for (const p of s.players) {
    const slot = p.index % s.teamSize;
    const row = stacked ? slot : 0;
    const x = p.team ? awayX : homeX;
    c.save();
    const left = x + (stacked ? 0 : slot * step);
    const y = top + row * rowStep;
    if (clubs && !compact && !stacked) c.globalAlpha *= liveCardOpacity(left, y, width * k, height + tab);
    c.translate(left, y);
    c.scale(k, k);
    const charge = charges[p.index];
    if (compact) {
      charge.paintedHeight = height;
      const finishBurn = beginCardBurn(c, charge, p, s.live, width, 4, true);
      plate(c, 0, 0, width, height, liveCard, 4);
      finishBurn?.();
      label(c, shortName(p), width/2, 10, width-7, 16, teamColor(p.team), 'center', 'broadcast');
      moveName(c, p, width/2-1, (32+height)/2, width-7, gold, height===55);
      c.translate(4, 0);
      const remaining = charge.progress >= 0 ? 1 - charge.progress : p.meter / Math.max(1, p.maxMeter);
      turboMeter(c, p, 19, width-10, .45 + .35*Math.sin(s.live*10 + p.index));
      meter(c, 26, width-10, remaining, gold, charge.ready ? .45 + .35*Math.sin(s.live*10) : 0);
    } else athlete(c, p, s, width, stacked ? k : 1, charge, face);
    c.restore();
  }
  if (aiVsAi && !rosterOpen) drawWinProbChart(c, w, h, s, clubs, livePick);
  if (!clubs && !rosterOpen && w >= 460 && h >= 340) {
    const mark = w < 650 ? monogram : wordmark;
    if (mark.naturalWidth) {
      const width = mark === monogram ? 56 : 134;
      const height = width * mark.naturalHeight / mark.naturalWidth;
      c.save();
      c.globalAlpha = .83;
      c.shadowColor = '#030919';
      c.shadowBlur = 5;
      c.drawImage(mark,14,h-height-12,width,height);
      c.restore();
    }
  }
  if (s.phase === PlayPhase.Final) {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-0.055);
    const k = Math.min(1.25, w / 400, h / 270);
    c.scale(k, k);
    if (clubs && s.score[0] !== s.score[1]) {
      const side=s.score[0]>s.score[1]?0:1;
      const name=clubs[side].toUpperCase();
      const color=teamColor(side);
      plate(c,-183,-18,366,84,color,19,ink);
      plate(c,-180,-20,360,78,ink,18);
      plate(c,-134,-65,268,54,gold,14,ink,true);
      label(c,'FINAL WHISTLE!',0,-37,230,37,ink,'center',face);
      label(c,name+(name.endsWith('S')?' WIN!':' WINS!'),0,22,314,54,color,'center',face);
    } else {
      plate(c, -155, -35, 310, 74, gold, 18, ink, true);
      label(c, 'FINAL WHISTLE!', 0, 4, 265, 52, ink, 'center', face);
    }
    c.restore();
  } else if (s.paused && rosterOpen) {
    drawRosterBreakdown(c, w, h, s, hudBottom);
  }
  c.restore();
}
