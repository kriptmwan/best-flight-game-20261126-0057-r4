// missions.js — objectives, ring passes, scoring, landing verdicts.
import { PLANE } from './config.js';
import { addFuel } from './flight.js';

export function createMissionState(mission) {
  return {
    mission,
    ringsPassed: new Array(mission.rings.length).fill(false),
    ringsDone: 0,
    score: 0,
    time: 0,
    done: false,
    outcome: null, // 'rings-complete' | 'landed' | 'crashed' | 'fuel-out'
    message: '',
    messageUntil: 0,
    landingQuality: 0,
  };
}

function flash(ms, text, seconds) {
  ms.message = text;
  ms.messageUntil = ms.time + seconds;
}

// Distance from the aircraft to the centre of ring i.
export function ringDistance(f, mission, i) {
  const r = mission.rings[i];
  const dx = f.x - r.x, dy = f.y - r.y, dz = f.z - r.z;
  return Math.hypot(dx, dy, dz);
}

export function nextRing(ms) {
  for (let i = 0; i < ms.mission.rings.length; i++) {
    if (!ms.ringsPassed[i]) return i;
  }
  return -1;
}

export function updateMissions(ms, f, dt, events) {
  if (ms.done) return;
  ms.time += dt;
  const m = ms.mission;
  // Ring passes: crossing the ring plane within its radius.
  for (let i = 0; i < m.rings.length; i++) {
    if (ms.ringsPassed[i]) continue;
    if (ringDistance(f, m, i) < m.ringRadius) {
      ms.ringsPassed[i] = true;
      ms.ringsDone++;
      ms.score += 250;
      addFuel(f, PLANE.ringBonusFuel);
      flash(ms, `RING ${ms.ringsDone}/${m.rings.length}  +250  •  FUEL +${PLANE.ringBonusFuel}`, 2.5);
      if (ms.ringsDone === m.rings.length && m.id === 'rings') {
        ms.done = true;
        ms.outcome = 'rings-complete';
        ms.score += Math.max(0, 500 - Math.round(ms.time * 2));
      }
    }
  }
  for (const ev of events) {
    if (ev === 'landed') {
      ms.done = true;
      ms.outcome = 'landed';
      ms.landingQuality = f.landingQuality;
      ms.score += f.landingQuality * 5;
      flash(ms, `LANDED — QUALITY ${f.landingQuality}/100`, 4);
    } else if (ev === 'crash' || ev === 'crash-gear-up') {
      ms.done = true;
      ms.outcome = 'crashed';
      ms.message = ev === 'crash-gear-up'
        ? 'CRASHED — GEAR WAS UP' : 'CRASHED — TOO HARD ON THE GROUND';
      ms.messageUntil = ms.time + 4;
    } else if (ev === 'fuel-out') {
      flash(ms, 'FUEL EMPTY — GLIDING', 3);
    }
  }
}

export function scoreBreakdown(ms) {
  const lines = [];
  lines.push(['Rings', `${ms.ringsDone} × 250`, ms.ringsDone * 250]);
  if (ms.outcome === 'landed') lines.push(['Landing', `quality ${ms.landingQuality}/100 × 5`, ms.landingQuality * 5]);
  if (ms.outcome === 'rings-complete') lines.push(['Time bonus', `under ${Math.round(ms.time)}s`, Math.max(0, 500 - Math.round(ms.time * 2))]);
  return lines;
}
