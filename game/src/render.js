// Canvas rendering for Ember Banner: terrain, units with distinct
// silhouettes per class, range overlays and combat effects.
// All art is procedural vector drawing — no image assets.

import { COLS, ROWS, TILE } from './config.js';
import { tileKey } from './rules.js';

export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

// Deterministic per-tile hash for texture variation.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const HERO_PALETTE = {
  warden: { cloak: '#2e6f8e', trim: '#f2c14e', skin: '#e8b48c' },
  cinderbow: { cloak: '#3f7d4e', trim: '#ffb347', skin: '#d99a6c' },
  stormcaller: { cloak: '#5b4a9e', trim: '#9be7ff', skin: '#e8c39e' },
  mender: { cloak: '#b8a24a', trim: '#fff3c4', skin: '#c98a5e' },
};
const FOE_PALETTE = {
  husk: { body: '#4a4450', trim: '#8a8296' },
  spitter: { body: '#5e4a3a', trim: '#ff8c42' },
  brute: { body: '#3d3644', trim: '#c65b3a' },
  shade: { body: '#2c2a3e', trim: '#b8c4ff' },
  tyrant: { body: '#33222e', trim: '#ff5a3c' },
};

function tileBase(ctx, code, x, y, time) {
  const px = x * TILE; const py = y * TILE;
  const v = hash(x, y);
  let top; let bottom;
  switch (code) {
    case 'f': top = '#33513a'; bottom = '#243c2b'; break;
    case 'h': top = '#8a7a63'; bottom = '#6d5f4c'; break;
    case 'r': top = '#5d564e'; bottom = '#463f38'; break;
    case 'v': top = '#4a2c26'; bottom = '#331c18'; break;
    case 'w': top = '#1f4457'; bottom = '#16303f'; break;
    case 'b': top = '#7a5c3e'; bottom = '#5f4630'; break;
    case 's': top = '#6b5a43'; bottom = '#4f4130'; break;
    default: top = v > 0.5 ? '#7d6a4f' : '#77644a'; bottom = '#5f4f3a';
  }
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  // Speckle texture.
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let i = 0; i < 5; i++) {
    const sx = px + hash(x, y, i + 1) * (TILE - 6);
    const sy = py + hash(x, y, i + 11) * (TILE - 6);
    ctx.fillRect(sx, sy, 3, 2);
  }
  ctx.fillStyle = 'rgba(255,220,170,0.06)';
  ctx.fillRect(px, py, TILE, 3);
  if (code === 'w') drawWater(ctx, px, py, x, y, time);
  if (code === 'b') drawBridge(ctx, px, py);
  if (code === 'v') drawVent(ctx, px, py, x, y, time);
  if (code === 'h') drawCrag(ctx, px, py, x, y);
  if (code === 'r') drawRuins(ctx, px, py, x, y);
  if (code === 'f') drawCinderwood(ctx, px, py, x, y);
  if (code === 's') drawShrine(ctx, px, py, time);
}

function drawWater(ctx, px, py, x, y, time) {
  ctx.strokeStyle = 'rgba(150,220,235,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 20 + Math.sin(time / 700 + x + i) * 2;
    ctx.beginPath();
    ctx.moveTo(px + 6 + hash(x, y, i) * 14, wy);
    ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 8, wy);
    ctx.stroke();
  }
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#8a6a45';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 16, TILE - 6, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 15 + i * 16, TILE - 6, 2);
  ctx.fillStyle = '#5f4630';
  ctx.fillRect(px + 2, py, 6, TILE);
  ctx.fillRect(px + TILE - 8, py, 6, TILE);
}

function drawVent(ctx, px, py, x, y, time) {
  const cx = px + TILE / 2; const cy = py + TILE / 2;
  const pulse = 0.75 + Math.sin(time / 260 + x * 2 + y) * 0.25;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  glow.addColorStop(0, `rgba(255,150,50,${0.85 * pulse})`);
  glow.addColorStop(0.5, `rgba(230,70,25,${0.45 * pulse})`);
  glow.addColorStop(1, 'rgba(120,30,10,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy + 12);
  ctx.lineTo(cx - 6, cy - 2);
  ctx.lineTo(cx + 4, cy + 8);
  ctx.lineTo(cx + 18, cy - 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  for (let i = 0; i < 3; i++) {
    const rise = ((time / 14 + hash(x, y, i) * 60) % 42);
    ctx.globalAlpha = 1 - rise / 42;
    ctx.beginPath();
    ctx.arc(cx - 12 + i * 12, cy + 14 - rise, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCrag(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 6);
  ctx.lineTo(px + TILE - 4, py + TILE - 6);
  ctx.lineTo(px + TILE - 10, py + TILE - 14);
  ctx.lineTo(px + 12, py + TILE - 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a8871';
  ctx.beginPath();
  ctx.moveTo(px + 8, py + TILE - 12);
  ctx.lineTo(px + 20, py + 16);
  ctx.lineTo(px + TILE / 2, py + 8);
  ctx.lineTo(px + TILE - 14, py + 20);
  ctx.lineTo(px + TILE - 8, py + TILE - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b3a186';
  ctx.beginPath();
  ctx.moveTo(px + TILE / 2, py + 8);
  ctx.lineTo(px + TILE - 14, py + 20);
  ctx.lineTo(px + TILE - 8, py + TILE - 12);
  ctx.lineTo(px + TILE / 2, py + TILE - 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('\u25B2', px + TILE - 5, py + 16);
  void x; void y;
}

function drawRuins(ctx, px, py, x, y) {
  ctx.fillStyle = '#6e665c';
  ctx.fillRect(px + 5, py + 18, TILE - 10, TILE - 24);
  ctx.fillStyle = '#7f766b';
  const heights = [0.55, 0.9, 0.7, 1];
  for (let i = 0; i < 4; i++) {
    const hgt = (TILE - 26) * heights[(i + Math.floor(hash(x, y) * 4)) % 4];
    ctx.fillRect(px + 7 + i * 15, py + TILE - 6 - hgt, 13, hgt);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + 10, py + 34); ctx.lineTo(px + 30, py + 48); ctx.lineTo(px + 48, py + 38);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,140,60,0.5)';
  ctx.fillRect(px + TILE - 18, py + 12, 4, 4);
}

function pine(ctx, cx, baseY, s, tone) {
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(cx - 2 * s, baseY - 8 * s, 4 * s, 8 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4) * s;
    const ty = baseY - (10 + i * 11) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, ty);
    ctx.lineTo(cx, ty - 15 * s);
    ctx.lineTo(cx + w, ty);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,140,60,0.75)';
  ctx.beginPath(); ctx.arc(cx, baseY - 40 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
}

function drawCinderwood(ctx, px, py, x, y) {
  pine(ctx, px + 18, py + TILE - 8, 1.05, '#1f3d2a');
  pine(ctx, px + TILE - 16, py + TILE - 6, 0.9, '#28503a');
  pine(ctx, px + TILE / 2 + (hash(x, y) - 0.5) * 10, py + TILE - 14, 0.75, '#22452f');
}

function drawShrine(ctx, px, py, time) {
  const cx = px + TILE / 2; const cy = py + TILE / 2 + 8;
  ctx.strokeStyle = 'rgba(242,193,78,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy - 4, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#4a3b2c';
  ctx.fillRect(cx - 4, cy + 4, 8, 16);
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy - 2);
  ctx.quadraticCurveTo(cx, cy + 12, cx + 17, cy - 2);
  ctx.lineTo(cx + 13, cy - 8);
  ctx.lineTo(cx - 13, cy - 8);
  ctx.closePath(); ctx.fill();
  const flick = Math.sin(time / 90) * 2.5;
  const flame = ctx.createRadialGradient(cx, cy - 16, 1, cx, cy - 16, 18);
  flame.addColorStop(0, 'rgba(255,230,160,0.95)');
  flame.addColorStop(0.45, 'rgba(255,140,50,0.8)');
  flame.addColorStop(1, 'rgba(220,60,20,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 6);
  ctx.quadraticCurveTo(cx - 10, cy - 22, cx + flick, cy - 34);
  ctx.quadraticCurveTo(cx + 10, cy - 22, cx + 9, cy - 6);
  ctx.closePath(); ctx.fill();
}

// --- Units ---------------------------------------------------------------

function drawHero(ctx, unit, cx, cy, time) {
  const p = HERO_PALETTE[unit.cls];
  const bob = Math.sin(time / 420 + unit.serial * 1.7) * 1.6;
  const f = unit.facing;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(f * 1.14, 1.14);
  // Cloak / body
  ctx.fillStyle = p.cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 20);
  ctx.quadraticCurveTo(-15, -6, -7, -14);
  ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(15, -4, 13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(2, -14); ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(15, -4, 13, 20); ctx.lineTo(2, 20);
  ctx.closePath(); ctx.fill();
  // Trim sash
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(11, 8); ctx.stroke();
  // Head + hood/hair
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(1, -21, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.cls === 'stormcaller' ? '#3a2c5e' : unit.cls === 'mender' ? '#6b4a2a' : '#2c2118';
  ctx.beginPath(); ctx.arc(0, -24, 8.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-8.4, -24, 4, 10);
  // Eyes
  ctx.fillStyle = '#241a12';
  ctx.fillRect(4.5, -22, 2.2, 2.6);
  // Weapon per class
  if (unit.cls === 'warden') {
    ctx.fillStyle = '#8a97a8';
    ctx.beginPath();
    ctx.moveTo(-16, -12); ctx.lineTo(-5, -12); ctx.lineTo(-5, 6);
    ctx.quadraticCurveTo(-10, 16, -16, 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = p.trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = p.trim;
    ctx.beginPath(); ctx.arc(-10.5, -2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(24, -16); ctx.stroke();
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, 6); ctx.lineTo(12, 2); ctx.stroke();
  } else if (unit.cls === 'cinderbow') {
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(14, -8, 17, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.lineWidth = 1.2;
    const bx = 14 + Math.cos(Math.PI * 0.62) * 17;
    ctx.beginPath();
    ctx.moveTo(bx, -8 - Math.sin(Math.PI * 0.62) * 17);
    ctx.lineTo(bx, -8 + Math.sin(Math.PI * 0.62) * 17);
    ctx.stroke();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(24, -8); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(25, -8, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'stormcaller') {
    ctx.strokeStyle = '#4a3a6e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(18, -26); ctx.stroke();
    const glow = ctx.createRadialGradient(18, -30, 1, 18, -30, 12);
    glow.addColorStop(0, 'rgba(200,245,255,0.95)');
    glow.addColorStop(1, 'rgba(90,180,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(18, -30, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bdefff';
    ctx.beginPath(); ctx.arc(18, -30, 4.4, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'mender') {
    ctx.strokeStyle = '#7a5c34'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(16, -24); ctx.stroke();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, -32); ctx.lineTo(16, -18);
    ctx.moveTo(10, -27); ctx.lineTo(22, -27);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(16, -25, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFoe(ctx, unit, cx, cy, time) {
  const p = FOE_PALETTE[unit.cls];
  const big = unit.cls === 'brute' || unit.cls === 'tyrant';
  const s = big ? 1.42 : unit.cls === 'shade' ? 1.04 : 1.18;
  const bob = Math.sin(time / 520 + unit.serial * 2.3) * 1.3;
  const f = unit.facing;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(f * s, s);
  if (unit.cls === 'shade') ctx.globalAlpha = 0.88;
  // Ragged body
  ctx.fillStyle = p.body;
  ctx.beginPath();
  ctx.moveTo(-13, 20);
  ctx.lineTo(-9, 12); ctx.lineTo(-13, 6);
  ctx.quadraticCurveTo(-14, -8, -6, -14);
  ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(15, -4, 12, 8);
  ctx.lineTo(15, 14); ctx.lineTo(10, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.moveTo(2, -14); ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(15, -4, 12, 8); ctx.lineTo(10, 20); ctx.lineTo(2, 20);
  ctx.closePath(); ctx.fill();
  // Head
  ctx.fillStyle = unit.cls === 'shade' ? '#cfd6f2' : '#9a8f96';
  ctx.beginPath(); ctx.arc(1, -21, 7.6, 0, Math.PI * 2); ctx.fill();
  if (unit.cls === 'tyrant') {
    ctx.fillStyle = '#2c1c22';
    ctx.beginPath(); ctx.arc(0, -23, 8.6, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = p.trim;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 - 2.6, -29);
      ctx.lineTo(i * 6, -38 - (i === 0 ? 3 : 0));
      ctx.lineTo(i * 6 + 2.6, -29);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(-8, -30, 16, 3.4);
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#57434a';
    ctx.beginPath();
    ctx.moveTo(-8, -26); ctx.lineTo(-14, -34); ctx.lineTo(-4, -30);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -26); ctx.lineTo(15, -34); ctx.lineTo(5, -30);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'shade') {
    ctx.fillStyle = '#232136';
    ctx.beginPath(); ctx.arc(-1, -24, 8.6, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ctx.fillRect(-9.6, -24, 4.4, 14);
  }
  // Glowing eyes
  ctx.fillStyle = unit.cls === 'shade' ? '#9be7ff' : '#ff6a3c';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 6;
  ctx.fillRect(3.4, -22.4, 2.6, 2.4);
  ctx.fillRect(7.4, -22.4, 2.6, 2.4);
  ctx.shadowBlur = 0;
  // Weapon per class
  if (unit.cls === 'husk') {
    ctx.fillStyle = '#7d8794';
    ctx.beginPath();
    ctx.moveTo(12, 4); ctx.lineTo(26, -12); ctx.lineTo(28, -4); ctx.lineTo(16, 8);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'spitter') {
    ctx.fillStyle = p.trim;
    ctx.beginPath(); ctx.arc(6, -12, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(6, -12, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.body;
    ctx.beginPath(); ctx.arc(-8, -2, 8, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'brute') {
    ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(22, -14); ctx.stroke();
    ctx.fillStyle = '#241f2e';
    ctx.fillRect(15, -26, 15, 15);
    ctx.fillStyle = p.trim;
    ctx.fillRect(15, -26, 15, 3.4);
  } else if (unit.cls === 'shade') {
    ctx.strokeStyle = '#dfe9ff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(23, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(-20, -4); ctx.stroke();
  } else if (unit.cls === 'tyrant') {
    ctx.strokeStyle = '#3a2530'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(19, -24); ctx.stroke();
    const glow = ctx.createRadialGradient(19, -28, 1, 19, -28, 13);
    glow.addColorStop(0, 'rgba(255,210,140,0.95)');
    glow.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(19, -28, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(19, -28, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnitChrome(ctx, unit, cx, cy, view) {
  const w = 46;
  const x0 = cx - w / 2;
  const y0 = cy - 52;
  // HP bar
  ctx.fillStyle = 'rgba(12,10,14,0.78)';
  ctx.fillRect(x0 - 1, y0 - 1, w + 2, 9);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'hero'
    ? (frac > 0.5 ? '#57c96b' : frac > 0.25 ? '#f2c14e' : '#e5484d')
    : (frac > 0.5 ? '#e5484d' : frac > 0.25 ? '#ff8c42' : '#ffd94d');
  ctx.fillRect(x0, y0, w * frac, 7);
  if (unit.shield > 0) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(x0, y0 - 5, Math.min(w, unit.shield * 3.4), 3.6);
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, y0 + 6.4);
  // Status pips
  let pipX = cx + w / 2 + 3;
  if (unit.burn > 0) {
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath(); ctx.arc(pipX + 4, y0 + 3, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px Verdana, sans-serif';
    ctx.fillText('B', pipX + 4, y0 + 6);
    pipX += 12;
  }
  if (unit.stunned) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(pipX + 4, y0 + 3, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a4a00';
    ctx.font = 'bold 8px Verdana, sans-serif';
    ctx.fillText('Z', pipX + 4, y0 + 6);
  }
  // Name under the unit for heroes and the boss.
  if (unit.side === 'hero' || unit.cls === 'tyrant') {
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillStyle = 'rgba(10,8,12,0.72)';
    const label = unit.side === 'hero' ? unit.name : 'ASHEN TYRANT';
    const tw = ctx.measureText(label).width + 10;
    ctx.fillRect(cx - tw / 2, cy + 22, tw, 15);
    ctx.fillStyle = unit.side === 'hero' ? '#ffe9b8' : '#ffb59d';
    ctx.fillText(label, cx, cy + 33.5);
  }
  void view;
}

// --- Effects --------------------------------------------------------------

export function drawEffects(ctx, effects, time) {
  for (const e of effects) {
    const t = Math.min(1, (time - e.born) / e.dur);
    if (e.kind === 'floatText') {
      const y = e.y - t * 44;
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `bold ${e.size || 19}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,8,12,0.85)';
      ctx.strokeText(e.text, e.x, y);
      ctx.fillStyle = e.color;
      ctx.fillText(e.text, e.x, y);
      ctx.globalAlpha = 1;
    } else if (e.kind === 'projectile') {
      const x = e.x0 + (e.x1 - e.x0) * t;
      const y = e.y0 + (e.y1 - e.y0) * t - Math.sin(t * Math.PI) * (e.arc || 26);
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - (e.x1 - e.x0) * 0.06, y - (e.y1 - e.y0) * 0.06 + 4);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'burst') {
      for (const p of e.particles) {
        const px = e.x + p.vx * t * 60;
        const py = e.y + p.vy * t * 60 + t * t * 30;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(px, py, p.r * (1 - t * 0.5), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (e.kind === 'ring') {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8 + t * (e.radius || 40), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.kind === 'bolt') {
      ctx.globalAlpha = 1 - t * 0.7;
      ctx.strokeStyle = '#bdefff';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#7fd4ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const segs = 6;
      for (let i = 0; i <= segs; i++) {
        const px = e.x0 + (e.x1 - e.x0) * (i / segs) + (i > 0 && i < segs ? (hash(i, e.seed) - 0.5) * 22 : 0);
        const py = e.y0 + (e.y1 - e.y0) * (i / segs) + (i > 0 && i < segs ? (hash(e.seed, i) - 0.5) * 22 : 0);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    } else if (e.kind === 'slash') {
      ctx.globalAlpha = Math.sin(t * Math.PI);
      ctx.strokeStyle = e.color || '#ffffff';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 26, -0.9 + t * 1.9, -0.1 + t * 1.9);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

// --- Board ----------------------------------------------------------------

export function drawBoard(ctx, view) {
  const { state, time } = view;
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) tileBase(ctx, state.grid[y][x], x, y, time);
  }
  // Dusk vignette
  const vig = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.42, BOARD_W / 2, BOARD_H / 2, BOARD_W * 0.72);
  vig.addColorStop(0, 'rgba(30,16,40,0)');
  vig.addColorStop(1, 'rgba(30,16,40,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  // Threat overlay (under move overlay).
  if (view.threat) {
    ctx.fillStyle = 'rgba(229,72,77,0.16)';
    for (const key of view.threat) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
    ctx.strokeStyle = 'rgba(229,72,77,0.4)';
    ctx.lineWidth = 1.4;
    for (const key of view.threat) {
      const [x, y] = key.split(',').map(Number);
      ctx.beginPath();
      ctx.moveTo(x * TILE + 8, y * TILE + TILE - 8);
      ctx.lineTo(x * TILE + TILE - 8, y * TILE + 8);
      ctx.stroke();
    }
  }

  // Movement overlay.
  if (view.moveTiles) {
    for (const node of view.moveTiles.values()) {
      const px = node.x * TILE; const py = node.y * TILE;
      ctx.fillStyle = 'rgba(90,170,255,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.75)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  // Attack / skill target overlay.
  if (view.targetTiles) {
    for (const [x, y] of view.targetTiles) {
      const px = x * TILE; const py = y * TILE;
      const pulse = 0.5 + Math.sin(time / 200) * 0.18;
      ctx.fillStyle = `rgba(255,80,60,${0.20 + pulse * 0.12})`;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,120,90,0.95)';
      ctx.lineWidth = 2.4;
      const c = 13;
      for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * c, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * c);
        ctx.stroke();
      }
    }
  }
  // Path preview.
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.pathPreview.forEach(([x, y], i) => {
      const cx = x * TILE + TILE / 2; const cy = y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Grid lines.
  ctx.strokeStyle = 'rgba(20,14,10,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < COLS; x++) { ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, BOARD_H); }
  for (let y = 1; y < ROWS; y++) { ctx.moveTo(0, y * TILE); ctx.lineTo(BOARD_W, y * TILE); }
  ctx.stroke();

  // Cursor / hover.
  const cursor = view.cursor;
  if (cursor) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(cursor[0] * TILE + 1.5, cursor[1] * TILE + 1.5, TILE - 3, TILE - 3);
  }

  // Units sorted by row for overlap.
  const units = state.units.filter((u) => u.alive || u.deathT !== undefined)
    .sort((a, b) => a.py - b.py);
  for (const unit of units) {
    const cx = unit.px * TILE + TILE / 2;
    const cy = unit.py * TILE + TILE / 2 + 6;
    // Ground shadow + side ring.
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 22, 20, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    const done = unit.side === 'hero' && state.phase === 'hero' && unit.acted && unit.moved;
    const ringColor = unit.side === 'hero' ? '#57c9e8' : '#e5484d';
    ctx.strokeStyle = done ? 'rgba(160,160,160,0.7)' : ringColor;
    ctx.lineWidth = view.selected === unit ? 3.6 : 2.2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 22, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
    if (view.selected === unit) {
      const pulse = 24 + Math.sin(time / 180) * 3;
      ctx.strokeStyle = 'rgba(255,233,168,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 22, pulse, pulse * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      const ay = cy - 62 + Math.sin(time / 200) * 3;
      ctx.beginPath();
      ctx.moveTo(cx - 7, ay); ctx.lineTo(cx + 7, ay); ctx.lineTo(cx, ay + 9);
      ctx.closePath(); ctx.fill();
    }
    ctx.save();
    if (unit.deathT !== undefined) {
      ctx.globalAlpha = Math.max(0, 1 - unit.deathT);
      ctx.translate(cx, cy + unit.deathT * 14);
      ctx.rotate(unit.deathT * 0.7 * (unit.side === 'hero' ? -1 : 1));
      ctx.translate(-cx, -cy);
    } else if (done) {
      ctx.globalAlpha = 0.62;
    }
    if (unit.flash > 0) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 18 * unit.flash;
    }
    const lungeX = unit.lunge ? Math.sin(Math.min(1, unit.lunge) * Math.PI) * 13 * unit.facing : 0;
    if (unit.side === 'hero') drawHero(ctx, unit, cx + lungeX, cy, time);
    else drawFoe(ctx, unit, cx + lungeX, cy, time);
    ctx.restore();
    if (unit.alive) drawUnitChrome(ctx, unit, cx, cy, view);
  }

  drawEffects(ctx, view.effects || [], time);

  // Turn banner flash.
  if (view.banner && time - view.banner.born < view.banner.dur) {
    const t = (time - view.banner.born) / view.banner.dur;
    const alpha = t < 0.18 ? t / 0.18 : t > 0.78 ? (1 - t) / 0.22 : 1;
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = 'rgba(16,12,24,0.78)';
    ctx.fillRect(0, BOARD_H / 2 - 52, BOARD_W, 104);
    ctx.strokeStyle = view.banner.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, BOARD_H / 2 - 52); ctx.lineTo(BOARD_W, BOARD_H / 2 - 52);
    ctx.moveTo(0, BOARD_H / 2 + 52); ctx.lineTo(BOARD_W, BOARD_H / 2 + 52);
    ctx.stroke();
    ctx.fillStyle = view.banner.color;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(view.banner.text, BOARD_W / 2, BOARD_H / 2 + 4);
    if (view.banner.sub) {
      ctx.font = '17px Georgia, serif';
      ctx.fillStyle = '#e8dcc4';
      ctx.fillText(view.banner.sub, BOARD_W / 2, BOARD_H / 2 + 34);
    }
    ctx.globalAlpha = 1;
  }
}

export { tileKey };
