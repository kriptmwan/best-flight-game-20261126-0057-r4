// flight.js — arcade flight model. Pure functions, no DOM: Node can import it.
// State: x/y/z metres (y up), heading rad (0 = north, -z), pitch rad (up +),
// bank rad (right wing down +), speed m/s, throttle 0..1, fuel 0..100.
import { PLANE, RUNWAY } from './config.js';
import { clamp } from './random.js';

export function freshFlight(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: 0, bank: 0,
    speed: start.speed, throttle: start.throttle,
    fuel: 100, gear: false, damage: 0,
    verticalSpeed: 0, distance: 0,
    stalled: false, overspeed: false,
    landed: false, crashed: false, landingQuality: 0,
  };
}

// One fixed step. `ctrl` = {pitch, bank, throttleDelta, wheel} in -1..1.
// `wind` = {x, z} m/s. `groundAt` = (x, z) => terrain height. Returns events.
export function stepFlight(f, dt, ctrl, wind, groundAt) {
  const ev = [];
  if (f.landed || f.crashed) return ev;

  f.throttle = clamp(f.throttle + ctrl.throttleDelta * 0.45 * dt + (ctrl.wheel || 0) * 0.06, 0, 1);
  const targetSpeed = f.throttle * PLANE.maxSpeed;
  f.speed += (targetSpeed - f.speed) * Math.min(1, 0.55 * dt);
  f.speed -= 0.35 * dt * Math.abs(f.bank); // turning costs speed

  // Pitch / bank chase the stick, with authority that grows with speed.
  const authority = clamp(f.speed / PLANE.cruiseSpeed, 0.25, 1);
  const pitchTarget = ctrl.pitch * PLANE.maxPitch * authority;
  const bankTarget = ctrl.bank * PLANE.maxBank * authority;
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, 2.2 * dt);
  f.bank += (bankTarget - f.bank) * Math.min(1, 2.6 * dt);

  f.stalled = f.speed < PLANE.minSpeed;
  f.overspeed = f.speed > PLANE.maxSpeedWarn;
  if (f.stalled) {
    f.pitch -= 0.35 * dt;               // nose drops in a stall
    f.speed -= 4 * dt;
    ev.push('stall');
  }
  if (f.overspeed) f.damage += 0.6 * dt;

  // Turn: bank rolls the nose around. Pitch sets climb/descent.
  f.heading -= Math.sin(f.bank) * PLANE.turnRate * (f.speed / PLANE.cruiseSpeed) * dt;
  f.speed = clamp(f.speed, 0, PLANE.maxSpeed * 1.05);
  const climb = Math.sin(f.pitch) * f.speed;
  const sink = f.stalled ? 7 * (1 - f.speed / PLANE.minSpeed) : 0; // no lift in a stall
  f.verticalSpeed = climb - sink;
  const fx = -Math.sin(f.heading), fz = -Math.cos(f.heading);
  f.x += (fx * f.speed + wind.x) * dt;
  f.z += (fz * f.speed + wind.z) * dt;
  f.y += climb * dt;
  f.distance += f.speed * dt;

  f.fuel -= (PLANE.fuelBurnBase + f.throttle * PLANE.fuelBurnThrottle) * dt;
  if (f.fuel <= 0) {
    f.fuel = 0;
    f.throttle = 0;
    ev.push('fuel-out');
  }

  // Ground contact.
  const ground = groundAt(f.x, f.z);
  if (f.y <= ground + 1.5) {
    f.y = ground + 1.5;
    const onRunway = Math.abs(f.x - RUNWAY.x) < RUNWAY.width / 2
      && f.z > RUNWAY.thresholdNorth - 20 && f.z < RUNWAY.thresholdSouth + 20;
    const descent = -f.verticalSpeed;
    const aligned = Math.abs(Math.sin(f.heading)) < 0.25; // roughly along the strip
    if (onRunway && f.gear && descent < 4 && f.speed < 75 && aligned) {
      f.landed = true;
      const q = 100 - descent * 9 - Math.abs(f.x - RUNWAY.x) * 0.9
        - Math.abs(Math.sin(f.heading)) * 60 - f.damage * 0.4;
      f.landingQuality = Math.max(0, Math.min(100, Math.round(q)));
      ev.push('landed');
    } else {
      f.crashed = true;
      ev.push(f.gear ? 'crash' : 'crash-gear-up');
    }
  }
  if (f.y > 1500) { f.y = 1500; f.pitch = Math.min(f.pitch, 0); }
  return ev;
}

export function addFuel(f, amount) {
  f.fuel = clamp(f.fuel + amount, 0, 100);
}

// Heading in degrees, 0..360, for the HUD compass.
export function headingDeg(f) {
  return ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
}
