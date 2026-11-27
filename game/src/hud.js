// hud.js — the 2D instrument overlay: tapes, compass, attitude ball, fuel,
// mission status, title and results screens. Drawn on a 2D canvas over the 3D view.
import { headingDeg } from './flight.js';
import { MISSIONS } from './config.js';
import { scoreBreakdown, nextRing } from './missions.js';

const PANEL = 'rgba(6, 12, 22, 0.62)';
const LINE = 'rgba(140, 200, 255, 0.85)';
const AMBER = '#ffb347';
const CYAN = '#7fd4ff';
const GREEN = '#5be584';
const RED = '#ff5a4e';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

// Artificial horizon: sky/ground split, rotated by bank, shifted by pitch.
function attitude(ctx, cx, cy, r, pitch, bank) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-bank);
  const pOff = pitch * r * 1.4;
  ctx.fillStyle = '#2f6fb2';
  ctx.fillRect(-r, -r + pOff, r * 2, r - pOff);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r, pOff, r * 2, r - pOff + r);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pOff); ctx.lineTo(r, pOff); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 26, cy);
  ctx.moveTo(cx, cy - 2); ctx.lineTo(cx, cy + 6);
  ctx.stroke();
  label(ctx, 'ATT', cx, cy + r + 16, 12, CYAN, 'center');
}

function compass(ctx, cx, y, w, heading) {
  panel(ctx, cx - w / 2, y, w, 44);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, 44, 10);
  ctx.clip();
  const pxPerDeg = w / 120;
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((heading + d) / 5) * 5;
    const norm = ((deg % 360) + 360) % 360;
    const x = cx + d * pxPerDeg;
    const major = norm % 30 === 0;
    ctx.strokeStyle = major ? '#fff' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + (major ? 14 : 22)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      label(ctx, names[norm] || String(norm).padStart(3, '0'), x, y + 10, 11, major ? '#fff' : CYAN, 'center');
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 2); ctx.lineTo(cx + 7, y + 2); ctx.lineTo(cx, y + 12); ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(Math.round(heading)).padStart(3, '0')}°`, cx, y + 56, 13, '#fff', 'center');
}

export function drawHUD(ctx, W, H, f, ms, opts) {
  const kt = Math.round(f.speed * 1.944);
  const ft = Math.round(f.y * 3.281);
  const vs = Math.round(f.verticalSpeed * 3.281);
  const hdg = headingDeg(f);
  const time = opts.time;

  // --- Top-left: speed / altitude / vertical speed ---
  panel(ctx, 16, 14, 208, 108);
  label(ctx, 'AIRSPEED', 30, 34, 12, CYAN);
  label(ctx, `${kt}`, 30, 62, 30, '#fff');
  label(ctx, 'KT', 108, 66, 13, CYAN);
  label(ctx, `ALT  ${ft.toLocaleString()} FT`, 30, 92, 14, '#fff');
  label(ctx, `V/S  ${vs >= 0 ? '+' : ''}${vs} FPM`, 30, 110, 12, vs < -500 ? RED : '#cfe6ff');

  // --- Top-centre: compass ---
  compass(ctx, W / 2, 14, 340, hdg);

  // --- Top-right: mission + score ---
  panel(ctx, W - 244, 14, 228, 108);
  label(ctx, ms.mission.name, W - 230, 34, 15, AMBER);
  label(ctx, ms.mission.short, W - 230, 54, 12, '#fff');
  label(ctx, `SCORE  ${ms.score.toLocaleString()}`, W - 230, 78, 15, '#fff');
  const nr = nextRing(ms);
  const ringTxt = ms.mission.id === 'rings'
    ? `RINGS  ${ms.ringsDone}/${ms.mission.rings.length}`
    : nr >= 0 ? `NEXT RING  ${(opts.nextRingDist / 1000).toFixed(1)} KM` : 'RINGS DONE';
  label(ctx, ringTxt, W - 230, 100, 13, GREEN);
  label(ctx, `TIME ${Math.floor(ms.time / 60)}:${String(Math.floor(ms.time % 60)).padStart(2, '0')}`, W - 230, 118, 11, CYAN);

  // --- Bottom-left: attitude indicator ---
  panel(ctx, 16, H - 158, 168, 142);
  attitude(ctx, 100, H - 88, 52, f.pitch, f.bank);

  // --- Bottom-right: throttle / fuel / gear / wind ---
  panel(ctx, W - 244, H - 158, 228, 142);
  label(ctx, 'THROTTLE', W - 230, H - 138, 12, CYAN);
  bar(ctx, W - 230, H - 126, 200, 12, f.throttle, AMBER);
  label(ctx, `${Math.round(f.throttle * 100)}%`, W - 24, H - 120, 12, '#fff', 'right');
  label(ctx, 'FUEL', W - 230, H - 104, 12, CYAN);
  bar(ctx, W - 230, H - 92, 200, 12, f.fuel / 100, f.fuel < 25 ? RED : GREEN);
  label(ctx, `${Math.round(f.fuel)}%`, W - 24, H - 86, 12, '#fff', 'right');
  label(ctx, `GEAR  ${f.gear ? 'DOWN' : 'UP'}`, W - 230, H - 62, 13, f.gear ? GREEN : AMBER);
  label(ctx, `WIND  ${Math.round(Math.hypot(opts.wind.x, opts.wind.z) * 1.944)} KT`, W - 24, H - 62, 13, '#fff', 'right');
  label(ctx, `CAM ${opts.camera === 'chase' ? 'CHASE' : 'COCKPIT'}  •  C toggles`, W - 230, H - 38, 11, CYAN);

  // --- Warnings ---
  const blink = Math.floor(time * 3) % 2 === 0;
  if (f.stalled && blink) {
    label(ctx, '⚠ STALL — NOSE DOWN, ADD POWER', W / 2, H * 0.42, 26, RED, 'center');
  } else if (f.overspeed && blink) {
    label(ctx, '⚠ OVERSPEED — THROTTLE BACK', W / 2, H * 0.42, 26, RED, 'center');
  } else if (ms.message && time < ms.messageUntil) {
    label(ctx, ms.message, W / 2, H * 0.42, 24, GREEN, 'center');
  }

  // --- Controls hint ---
  label(ctx, 'ARROWS steer  •  W/S throttle  •  G gear  •  C camera  •  M mute  •  R restart', W / 2, H - 12, 12, 'rgba(255,255,255,0.75)', 'center');

  // --- Storm rain ---
  if (opts.rain) {
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of opts.rainDrops) {
      const x = (d.x + time * 40 * d.s) % W;
      const y = (d.y + time * 620 * d.s) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 22);
    }
    ctx.stroke();
  }
}

export function drawTitle(ctx, W, H, selected, time) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.45)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'MUSI SKY COURIER 3D', W / 2, 110, 54, '#fff', 'center');
  label(ctx, 'A 3D flight game over the Musi river valley, Palembang  •  chase + cockpit views  •  3 missions  •  fuel & damage', W / 2, 152, 16, CYAN, 'center');
  const cw = 300, ch = 150, gap = 26;
  const x0 = W / 2 - (cw * 3 + gap * 2) / 2;
  MISSIONS.forEach((m, i) => {
    const x = x0 + i * (cw + gap);
    const y = 210;
    const sel = i === selected;
    ctx.fillStyle = sel ? 'rgba(255, 179, 71, 0.22)' : PANEL;
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.strokeStyle = sel ? AMBER : 'rgba(140,200,255,0.35)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    label(ctx, `${i + 1} — ${m.name}`, x + 18, y + 30, 19, sel ? AMBER : '#fff');
    label(ctx, m.short, x + 18, y + 60, 13, '#dfeeff');
    ctx.fillStyle = '#cfe6ff';
    ctx.font = '13px Arial, sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, m.blurb, x + 18, y + 84, cw - 36, 18);
  });
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1 / 2 / 3 or click a mission to fly', W / 2, 430);
  label(ctx, 'ARROWS pitch & bank  •  W/S throttle  •  mouse steers, wheel = throttle  •  G gear  •  C camera', W / 2, 470, 15, '#dfeeff', 'center');
  label(ctx, 'Land on runway 07 for the cargo run — gear down, gentle descent, on the centreline.', W / 2, 496, 14, CYAN, 'center');
  label(ctx, 'Built fresh for make.fun — every line written for this entry.', W / 2, H - 24, 12, 'rgba(255,255,255,0.55)', 'center');
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = t;
  }
  if (line) ctx.fillText(line, x, y);
}

export function drawResults(ctx, W, H, ms) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const title = ms.outcome === 'landed' ? 'DELIVERED — WELCOME HOME'
    : ms.outcome === 'rings-complete' ? 'RING RUN COMPLETE'
    : 'FLIGHT OVER';
  const color = ms.outcome === 'crashed' ? RED : GREEN;
  label(ctx, title, W / 2, 190, 40, color, 'center');
  label(ctx, ms.mission.name, W / 2, 232, 18, '#fff', 'center');
  const lines = scoreBreakdown(ms);
  let y = 300;
  for (const [name, detail, pts] of lines) {
    label(ctx, name, W / 2 - 220, y, 17, '#dfeeff');
    label(ctx, detail, W / 2 - 60, y, 15, CYAN);
    label(ctx, String(pts), W / 2 + 220, y, 17, '#fff', 'right');
    y += 34;
  }
  ctx.strokeStyle = 'rgba(140,200,255,0.4)';
  ctx.beginPath(); ctx.moveTo(W / 2 - 230, y); ctx.lineTo(W / 2 + 230, y); ctx.stroke();
  label(ctx, 'TOTAL', W / 2 - 220, y + 30, 20, AMBER);
  label(ctx, ms.score.toLocaleString(), W / 2 + 220, y + 30, 24, '#fff', 'right');
  if (ms.outcome === 'landed') label(ctx, `Landing quality ${ms.landingQuality}/100`, W / 2, y + 70, 15, GREEN, 'center');
  label(ctx, 'Press R to fly again  •  1/2/3 to switch mission', W / 2, y + 120, 17, '#fff', 'center');
}
