// config.js — constants and mission data for Musi Sky Courier 3D.
export const WORLD = {
  size: 12000,          // terrain spans -6000..6000 m on x and z
  grid: 120,            // terrain mesh cells per side
  seed: 20261127,
  runwayElev: 30,       // metres above sea level
  gravity: 9.81,
};

export const PLANE = {
  maxSpeed: 122,        // m/s at full throttle
  cruiseSpeed: 88,
  minSpeed: 40,         // below this the wing stalls
  maxSpeedWarn: 118,    // overspeed warning above this
  climbRate: 1.0,       // pitch authority scale
  turnRate: 0.55,       // rad/s at full bank
  maxBank: 1.05,        // rad (~60 deg)
  maxPitch: 0.55,
  fuelCapacity: 100,
  fuelBurnBase: 0.08,   // per second
  fuelBurnThrottle: 0.22,
  ringBonusFuel: 6,
};

// Runway 07/25: a 900 m strip along z, centred at x = 0, z = 0.
export const RUNWAY = {
  x: 0, z: 0, length: 900, width: 46, heading: 0,
  thresholdNorth: -450, thresholdSouth: 450,
};

// The Musi river meanders north-south west of the runway.
export function riverX(z) {
  return -1250 + 320 * Math.sin(z * 0.00045) + 140 * Math.sin(z * 0.0011 + 1.7);
}

export const TOWN = { x: 950, z: 250, radius: 650 };
export const BRIDGE = { z: -850, deckY: 42 };

export const MISSIONS = [
  {
    id: 'rings', name: 'RING RUN', short: 'Fly all 8 gold rings',
    blurb: 'Thread 8 glowing rings down the valley. Each ring pays 250 pts and refuels you.',
    start: { x: 0, y: 420, z: 3400, heading: 0, speed: 88, throttle: 0.72 },
    wind: { x: 2, z: 0 }, rain: false, storm: false,
    rings: [
      { x: -80, y: 430, z: 2600 }, { x: 260, y: 380, z: 1800 },
      { x: -320, y: 340, z: 1000 }, { x: 120, y: 300, z: 200 },
      { x: -420, y: 260, z: -600 }, { x: 240, y: 320, z: -1400 },
      { x: -180, y: 380, z: -2200 }, { x: 60, y: 430, z: -3000 },
    ],
    ringRadius: 46,
  },
  {
    id: 'cargo', name: 'CARGO DROP', short: 'Deliver the cargo, land on runway 07',
    blurb: 'Carry medical cargo down the valley and put her on runway 07. Gear down, gentle descent, centreline.',
    start: { x: -500, y: 520, z: 4200, heading: 0, speed: 92, throttle: 0.75 },
    wind: { x: -3, z: 1 }, rain: false, storm: false,
    rings: [
      { x: -300, y: 480, z: 3300 }, { x: 150, y: 400, z: 2400 },
      { x: -120, y: 320, z: 1500 },
    ],
    ringRadius: 52,
  },
  {
    id: 'storm', name: 'STORM LANDING', short: 'Land in a crosswind storm',
    blurb: 'A storm sits on the field. 13 m/s crosswind, rain, low cloud. Crab into the wind and land it.',
    start: { x: 700, y: 560, z: 4600, heading: 0, speed: 95, throttle: 0.78 },
    wind: { x: 13, z: -2 }, rain: true, storm: true,
    rings: [
      { x: 420, y: 500, z: 3600 }, { x: -60, y: 420, z: 2600 },
      { x: 180, y: 340, z: 1600 },
    ],
    ringRadius: 52,
  },
];

export const SHOTS = {
  cover:   { mission: 'rings', ring: 2, t: 0, cam: 'chase',  dist: 1.0 },
  rings:   { mission: 'rings', ring: 3, t: 0, cam: 'cockpit', dist: 0.55 },
  storm:   { mission: 'storm', ring: 1, t: 0, cam: 'chase',  dist: 1.0 },
  landing: { mission: 'cargo', ring: 2, t: 0, cam: 'chase',  dist: 1.15 },
};
