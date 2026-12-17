/**
 * Encampment layout builders: tribal ring camps, fortified and open army camps (with hubs, standards, pickets,
 * horse lines and fire pits), scattered horde/clan grounds, picket lines, and wagon forts/supply parks.
 * Re-exports all camp primitives (`buildTentLines`, `buildWagonLine`, `buildCampRampart`, etc.) so consumers
 * import every camp builder from this module. Worker-safe (no Three.js imports).
 * @module
 */

import { TAU } from '../math/scalar.js';
import { grazeRound } from '../motion/crowd-herd.js';
import { stander as makeStander } from '../motion/crowd-stander.js';
import { gatherKnots, seedAt } from '../motion/crowd-gather.js';
import {
  CAMP_DEFAULTS,
  RAMPART_DEFAULTS,
  buildCampRampart,
  buildTentLines,
  buildWagonLine,
  campFootprintStrip,
  campWalker,
  createCampGround,
  inCamp,
  routeCampLooks,
} from './camp-primitives.js';

export {
  CAMP_DEFAULTS,
  RAMPART_DEFAULTS,
  buildCampRampart,
  buildTentLines,
  buildWagonLine,
  campFootprintStrip,
  campWalker,
  createCampGround,
  inCamp,
  routeCampLooks,
};

/** Default geometry and counts for a circular nomad or tribal camp (`buildRingCamp`), in metres. */
export const RING_CAMP_DEFAULTS = Object.freeze({
  innerRadius: 26,
  ringStep: 15,
  radiusJitter: 4,
  cookfireChance: 0.5,
  rackChance: 0.35,
  goodsChance: 0.3,
  folkChance: 0.8,
  hubOffset: Object.freeze([0, -4]),
  hubFire: Object.freeze([7, 5]),
  hubFolk: 6,
  horses: 14,
  horseOffset: Object.freeze([-58, -24]),
  horseStep: 3.4,
  herdOffset: Object.freeze([150, 40]),
  herdRadius: 85,
  herdAspect: 0.7,
  herders: 4,
  wellOffset: Object.freeze([80, 22]),
  wellTroughs: 4.2,
  troughCount: 4,
});

/**
 * Lays out a circular tribal/nomad camp round `origin`: two concentric rings of tents facing the hub, cookfires,
 * drying racks/woodpiles, goods, central hub tent and fire, horse picket line, grazing herd with herders, and a well
 * ringed with watering troughs. Callbacks run inline so RNG draw order stays deterministic.
 * @param {object} o
 * @param {{ x: number, z: number }} o.origin - Camp centre in world metres.
 * @param {number} o.tents - Number of ring tents.
 * @param {number} [o.herd=0] - Number of grazing animals in the pasture.
 * @param {() => number} o.random - Deterministic PRNG in `[0, 1)`.
 * @param {(x: number, z: number, yaw: number, rng: () => number, index: number) => void} o.placeTent
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onCookfire]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onRack]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onGoods]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onHubTent]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onWell]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [o.onTrough]
 * @param {Partial<typeof RING_CAMP_DEFAULTS>} [o.shape] - Overrides to {@link RING_CAMP_DEFAULTS}.
 * @returns {{ folk: object[], herd: object[], horseSpots: Array<{ x: number, z: number, yaw: number, index: number }>, well: [number, number], pasture: [number, number] }}
 */
export function buildRingCamp(o) {
  const K = { ...RING_CAMP_DEFAULTS, ...o.shape },
    O = o.origin,
    R = o.random,
    folk = [],
    herd = [],
    horseSpots = [],
    pushStander = (x, z) =>
      folk.push(
        makeStander(x, z, R() * TAU, R, { phase: 100, size: { min: 0.9, spread: 0.14 }, steady: false, role: R() < 0.6 ? 'talk' : 'wait' }),
      );
  for (let i = 0; i < o.tents; i++) {
    const ring = i % 3 === 2 ? 1 : 0,
      a = (i / o.tents) * TAU + R() * 0.2,
      r = K.innerRadius + ring * K.ringStep + R() * K.radiusJitter,
      x = O.x + Math.cos(a) * r,
      z = O.z + Math.sin(a) * r;
    o.placeTent(x, z, Math.atan2(O.x - x, O.z - z), R, i);
    if (o.onCookfire && R() < K.cookfireChance) o.onCookfire(x - Math.cos(a) * 6, z - Math.sin(a) * 6, R() * TAU, R);
    if (o.onRack && R() < K.rackChance) o.onRack(x + Math.cos(a + 1.3) * 5, z + Math.sin(a + 1.3) * 5, R() * TAU, R);
    if (o.onGoods && R() < K.goodsChance) o.onGoods(x + Math.cos(a - 1.2) * 4.5, z + Math.sin(a - 1.2) * 4.5, R() * TAU, R);
    if (R() < K.folkChance) pushStander(x - Math.cos(a) * (4 + R() * 3), z - Math.sin(a) * (4 + R() * 3));
  }
  o.onHubTent?.(O.x + K.hubOffset[0], O.z + K.hubOffset[1], 0, R);
  o.onCookfire?.(O.x + K.hubFire[0], O.z + K.hubFire[1], 0.6, R);
  for (let i = 0; i < K.hubFolk; i++) pushStander(O.x + K.hubFire[0] + Math.cos(i) * 2.6, O.z + K.hubFire[1] + Math.sin(i) * 2.6);
  for (let i = 0; i < K.horses; i++)
    horseSpots.push({
      x: O.x + K.horseOffset[0] + (R() - 0.5) * 3,
      z: O.z + K.horseOffset[1] + i * K.horseStep,
      yaw: Math.PI / 2 + (R() - 0.5) * 0.5,
      index: i,
    });
  const hx = O.x + K.herdOffset[0],
    hz = O.z + K.herdOffset[1];
  for (let i = 0; i < (o.herd ?? 0); i++) {
    const a = R() * TAU,
      r = Math.sqrt(R()) * K.herdRadius;
    herd.push(grazeRound(R, hx + Math.cos(a) * r, hz + Math.sin(a) * r * K.herdAspect, 0.9, 0.2));
  }
  for (let i = 0; i < K.herders; i++) pushStander(hx + Math.cos(i * 1.6) * 95, hz + Math.sin(i * 1.6) * 70);
  const wx = O.x + K.wellOffset[0],
    wz = O.z + K.wellOffset[1];
  o.onWell?.(wx, wz, R() * TAU, R);
  for (let i = 0; i < K.troughCount; i++) {
    const a = (i / K.troughCount) * TAU + 0.4;
    o.onTrough?.(wx + Math.cos(a) * K.wellTroughs, wz + Math.sin(a) * K.wellTroughs, Math.atan2(Math.cos(a), Math.sin(a)), R);
  }
  // those standing about the tents and the hub's fire meet in knots and talk; one left alone looks to the fire, if near it
  const fx = O.x + K.hubFire[0],
    fz = O.z + K.hubFire[1];
  gatherKnots(folk, seedAt(O.x, O.z, 1), { businessAt: (x, z) => (Math.hypot(x - fx, z - fz) < 9 ? { x: fx, z: fz } : null) });
  return { folk, herd, horseSpots, well: [wx, wz], pasture: [hx, hz] };
}

/**
 * Lays out an ordered army camp of any size: either four tent blocks around a central cross-way (`quadrants: true`,
 * optionally enclosed by a rampart, gate standards, central command pavilion/well hub, watch fire, sentries, lane
 * walkers and optional looted aftermath) or an open block/hub camp (`quadrants: false`, with head pavilion,
 * standards, sentries, woodpile, optional horse picket lines and lane walkers).
 * @param {object} o
 * @param {{ x: number, z: number, turn?: number, width?: number, depth?: number, rows?: number, files?: number }} o.camp
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} o.spot
 * @param {() => number} o.random
 * @param {object} o.kit - Passed to `buildTentLines`.
 * @param {Function} o.placeKit - Passed to `buildTentLines`.
 * @param {Function} o.buildTent - Tent builder passed to `buildTentLines`.
 * @param {Function} [o.buildCookfire=null]
 * @param {Function} [o.onFire=null] - World-space fire callback for `buildTentLines`.
 * @param {readonly number[]} [o.canvasPalette]
 * @param {Function} [o.color]
 * @param {boolean} [o.quadrants=false] - True for a 4-block fortified/hub camp; false for a single open block.
 * @param {{ inset?: number, via?: number, middle?: number }} [o.margins] - Quadrant margins in metres (`6, 10, 15`).
 * @param {() => void} [o.onRampart] - Called before earth/tents to schedule or build the surrounding rampart.
 * @param {(x: number, z: number, rx: number, rz: number) => Promise<void> | void} [o.onEarth]
 * @param {(x: number, z: number, yaw: number) => void} [o.onPavilion] - Places central or head command pavilion.
 * @param {(x: number, z: number, yaw: number, role: 'gate' | 'corner' | 'head') => void} [o.onStandard]
 * @param {boolean} [o.cornerStandards=false] - Places 4 standards around the central pavilion (`±8, ±8`).
 * @param {(x: number, z: number, yaw: number) => void} [o.onHub] - Optional central well/hub prop at `(camp.x, camp.z)`.
 * @param {(x: number, z: number) => void} [o.onGateFire] - Watch fire at front gate.
 * @param {(x: number, z: number) => void} [o.onWoodpile] - Woodpile beside gate or command pavilion.
 * @param {Array<{ across: number, along: number, count: number, step?: number, turn?: number }>} [o.horseLines]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [o.onHorse]
 * @param {number} [o.walkers] - Lane walker count (defaults to 26 for quadrants, 30 for open).
 * @param {(x: number, z: number, left: number, i: number, rng: () => number) => void} [o.onAftermath]
 * @param {(() => Promise<void>) | null} [o.breathe=null]
 * @returns {Promise<{ folk: object[], rows: number, files: number }>}
 */
export async function buildArmyCamp(o) {
  const { camp, spot, random: rng, breathe = null, quadrants = false } = o,
    turn = camp.turn ?? 0,
    folk = [];
  if (quadrants) {
    const { inset = 6, via = 10, middle = 15 } = o.margins ?? {},
      halfW = camp.width / 2 - inset,
      halfD = camp.depth / 2 - inset,
      blockW = halfW - via / 2,
      blockD = halfD - middle / 2,
      rows = Math.max(1, Math.floor(blockW / CAMP_DEFAULTS.rowSpacing)),
      files = Math.max(1, Math.floor(blockD / CAMP_DEFAULTS.fileSpacing));
    o.onRampart?.();
    if (o.onEarth) await o.onEarth(camp.x, camp.z, camp.width * 0.42, camp.depth * 0.42);
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const [x, z] = inCamp(camp, side * (via / 2 + blockW / 2), end * (middle / 2 + blockD / 2));
        buildTentLines({
          kit: o.kit,
          spot,
          random: rng,
          x,
          z,
          turn: turn + (side < 0 ? Math.PI / 2 : -Math.PI / 2),
          rows,
          files,
          placeKit: o.placeKit,
          buildTent: o.buildTent,
          buildCookfire: o.buildCookfire ?? null,
          onFire: o.onFire ?? null,
          canvasPalette: o.canvasPalette,
          color: o.color,
        });
        if (breathe) await breathe();
      }
    for (const side of [-1, 1]) {
      const [x, z] = inCamp(camp, side * 7.5, halfD - 2);
      o.onStandard?.(x, z, turn, 'gate');
    }
    o.onHub?.(camp.x, camp.z, turn);
    o.onPavilion?.(camp.x, camp.z, turn);
    if (o.cornerStandards)
      for (const [across, along] of [
        [-8, 8],
        [8, 8],
        [-8, -8],
        [8, -8],
      ]) {
        const [x, z] = inCamp(camp, across, along);
        o.onStandard?.(x, z, turn, 'corner');
      }
    if (o.onGateFire || o.onWoodpile) {
      const [x, z] = inCamp(camp, 0, halfD + 1);
      o.onGateFire?.(x, z);
      o.onWoodpile?.(x + 3, z);
    }
    for (const end of [-1, 1])
      for (const side of [-1, 1]) {
        const [x, z] = inCamp(camp, side * 5.5, end * (camp.depth / 2 + 1.5));
        folk.push(campWalker(rng, x, z, 0, 0, 0, true));
      }
    const count = o.walkers ?? 26;
    for (let i = 0; i < count; i++) {
      const across = i % 3 ? (rng() - 0.5) * camp.width * 0.8 : (rng() - 0.5) * 6,
        along = (rng() - 0.5) * camp.depth * 0.8,
        [x, z] = inCamp(camp, across, along),
        [x2, z2] = inCamp(camp, across, along + (rng() - 0.5) * 30);
      folk.push(campWalker(rng, x, z, x2 - x, z2 - z, i % 2 ? 0.9 + rng() * 0.3 : 0));
    }
    if (o.onAftermath)
      for (let i = 0; i < 4 * files * rows * 0.5; i++) {
        const [x, z] = inCamp(camp, (rng() - 0.5) * 2 * halfW, (rng() - 0.5) * 2 * halfD);
        o.onAftermath(x, z, rng(), i, rng);
      }
    placeCampHorseLines(camp, o.horseLines, o.onHorse, rng);
    return { folk, rows, files };
  }
  const { rows, files } = camp;
  buildTentLines({
    kit: o.kit,
    spot,
    random: rng,
    x: camp.x,
    z: camp.z,
    turn,
    rows,
    files,
    placeKit: o.placeKit,
    buildTent: o.buildTent,
    buildCookfire: o.buildCookfire ?? null,
    onFire: o.onFire ?? null,
    canvasPalette: o.canvasPalette,
    color: o.color,
  });
  if (breathe) await breathe();
  const head = (rows / 2) * CAMP_DEFAULTS.rowSpacing + 14,
    [tx, tz] = inCamp(camp, 0, head);
  o.onPavilion?.(tx, tz, turn);
  for (const side of [-1, 1]) {
    const [sx, sz] = inCamp(camp, side * 6, head + 7);
    o.onStandard?.(sx, sz, turn, 'head');
    folk.push(campWalker(rng, sx, sz + 1.5, 0, 0, 0, true));
  }
  if (o.onWoodpile) {
    const [wx, wz] = inCamp(camp, 9, head + 4);
    o.onWoodpile(wx, wz);
  }
  const count = o.walkers ?? 30;
  for (let i = 0; i < count; i++) {
    // Draw along before across so RNG order matches rows-then-files callers.
    const along = (rng() - 0.5) * rows * CAMP_DEFAULTS.rowSpacing,
      across = (rng() - 0.5) * files * CAMP_DEFAULTS.fileSpacing,
      [x, z] = inCamp(camp, across, along);
    folk.push(campWalker(rng, x, z, (rng() - 0.5) * 6, (rng() - 0.5) * 24, i % 2 ? 0.9 + rng() * 0.3 : 0));
  }
  placeCampHorseLines(camp, o.horseLines, o.onHorse, rng);
  return { folk, rows, files };
}

function placeCampHorseLines(camp, horseLines, onHorse, rng) {
  if (!horseLines?.length || !onHorse) return;
  let index = 0;
  for (const line of horseLines) {
    const step = line.step ?? 3.4,
      yaw = (camp.turn ?? 0) + (line.turn ?? Math.PI / 2);
    for (let i = 0; i < line.count; i++) {
      const [x, z] = inCamp(camp, line.across + (rng() - 0.5) * 1.4, line.along + i * step);
      onHorse(x, z, yaw + (rng() - 0.5) * 0.4, index++);
    }
  }
}

/**
 * Scatters dwellings or makeshift shelters over one or more elliptical grounds, with optional aisle gaps, periodic
 * cookfires, camp walkers, and aftermath ruins.
 * @param {object} o
 * @param {Array<{ x: number, z: number, rx: number, rz: number, n: number }>} o.grounds
 * @param {() => number} o.random
 * @param {(x: number, z: number) => boolean} [o.isOpen] - Ground clearance test in local coordinates.
 * @param {{ step: number, gap: number } | null} [o.aisle=null] - Periodic open aisle strip along X.
 * @param {number} o.looks - Number of instanced dwelling/shelter looks.
 * @param {(x: number, z: number, yaw: number, look: number, ground: object, placed: number) => void} o.onShelter
 * @param {(ground: object) => Promise<void> | void} [o.onEarth]
 * @param {number} [o.cookfireEvery=6]
 * @param {[number, number]} [o.cookfireOffset=[2.6, 1.2]]
 * @param {(x: number, z: number, yaw: number, placed: number) => void} [o.onCookfire]
 * @param {number} [o.walkerEvery=3]
 * @param {number} [o.folkMax=Infinity]
 * @param {(x: number, z: number, placed: number, rng: () => number) => object} [o.makeWalker]
 * @param {(folk: object[], ground: object) => void} [o.onGroundFolk]
 * @param {number} [o.ruinEvery=0] - Modulo for placing ruins (`placed % ruinEvery === 1`).
 * @param {(x: number, z: number, yaw: number, look: number, placed: number) => void} [o.onRuin]
 * @param {number} [o.breatheEvery=40]
 * @param {(() => Promise<void>) | null} [o.breathe=null]
 * @returns {Promise<object[]>} All generated walkers across grounds.
 */
export async function buildScatterCamp(o) {
  const { random: rng, isOpen = () => true, aisle = null, looks, cookfireEvery = 6, cookfireOffset = [2.6, 1.2] } = o,
    { walkerEvery = 3, folkMax = Infinity, ruinEvery = 0, breatheEvery = 40, breathe = null } = o,
    allFolk = [];
  for (const ground of o.grounds) {
    const folk = [];
    if (o.onEarth) await o.onEarth(ground);
    for (let i = 0, placed = 0; i < ground.n * 3 && placed < ground.n; i++) {
      const a = rng() * TAU,
        d = Math.sqrt(rng()),
        x = ground.x + Math.cos(a) * d * ground.rx,
        z = ground.z + Math.sin(a) * d * ground.rz;
      if ((aisle && (((x - ground.x) % aisle.step) + aisle.step) % aisle.step < aisle.gap) || !isOpen(x, z)) continue;
      placed++;
      const look = Math.floor(rng() * looks);
      o.onShelter(x, z, rng() * TAU, look, ground, placed);
      if (cookfireEvery > 0 && placed % cookfireEvery === 0 && o.onCookfire)
        o.onCookfire(x + cookfireOffset[0], z + cookfireOffset[1], rng() * TAU, placed);
      if (walkerEvery > 0 && placed % walkerEvery === 0 && folk.length < folkMax && o.makeWalker)
        folk.push(o.makeWalker(x, z, placed, rng));
      if (ruinEvery > 0 && placed % ruinEvery === 1 && o.onRuin) o.onRuin(x + 1, z + 1, rng() * TAU, look, placed);
      if (breathe && breatheEvery > 0 && placed % breatheEvery === 0) await breathe();
    }
    o.onGroundFolk?.(folk, ground);
    allFolk.push(...folk);
  }
  return allFolk;
}

/**
 * Lays out a forward picket line: trenches along both edges, dug pits, a central cart track with a row of hearths
 * and sentries, scattered makeshift shelters clear of the track, and paired standards.
 * @param {object} o
 * @param {{ x: number, z: number, width: number, depth: number }} o.zone
 * @param {() => number} o.random
 * @param {(x: number, z: number, r: number) => boolean} [o.isOpen]
 * @param {(x: number, z: number, rx: number, rz: number, tone?: number) => Promise<void> | void} [o.onEarth]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [o.onHearth]
 * @param {number} [o.looks=6]
 * @param {(x: number, z: number, yaw: number, look: number) => void} [o.onShelter]
 * @param {(x: number, z: number, yaw: number) => void} [o.onStandard]
 * @param {number} [o.hearths=11]
 * @param {number} [o.shelters=70]
 * @param {(() => Promise<void>) | null} [o.breathe=null]
 * @returns {Promise<object[]>} Sentries and walkers along the picket line.
 */
export async function buildPicketLine(o) {
  const { zone: P, random: rng, isOpen = () => true, looks = 6, hearths = 11, shelters = 70, breathe = null } = o,
    folk = [];
  if (o.onEarth) {
    for (const dz of [-P.depth / 2, P.depth / 2])
      for (let x = P.x - P.width / 2 + 10; x < P.x + P.width / 2; x += 26 + rng() * 6)
        await o.onEarth(x, P.z + dz, 10 + rng() * 3, 1.4, 0x5e5040);
    for (let i = 0; i < 8; i++) await o.onEarth(P.x + (rng() - 0.5) * P.width, P.z + (rng() - 0.5) * P.depth * 0.7, 2.2, 2.2, 0x5a4c3c);
    await o.onEarth(P.x, P.z - 6, P.width / 2 + 10, 2.6);
  }
  for (let i = 0; i < hearths; i++) {
    const x = P.x - P.width / 2 + 8 + i * ((P.width - 16) / (hearths - 1)),
      z = P.z - 6 + (rng() - 0.5) * 2;
    if (!isOpen(x, z, 2)) continue;
    o.onHearth?.(x, z, rng() * TAU, i);
    folk.push(campWalker(rng, x + 2, z + 1.5, 0, 0, 0, true));
  }
  for (let i = 0; i < shelters; i++) {
    const x = P.x + (rng() - 0.5) * P.width,
      z = P.z + (rng() - 0.5) * P.depth * 0.8;
    if (Math.abs(z - P.z + 6) < 4 || !isOpen(x, z, 2.5)) continue;
    const look = Math.floor(rng() * looks);
    o.onShelter?.(x, z, rng() * TAU, look);
    if (i % 4 === 0) folk.push(campWalker(rng, x + 2, z, (rng() - 0.5) * 16, (rng() - 0.5) * 6, 0.8));
  }
  for (const dx of [-4, 4]) o.onStandard?.(P.x + dx, P.z - 12, Math.PI);
  if (breathe) await breathe();
  return folk;
}

/**
 * Lays out a wagon fort (`sides: 4`, nose-to-tail wagons around a rectangle with inner tents/walkers) or a
 * two-line supply camp (`sides: 2`, parallel wagon lines with stores, crates, and guards).
 * @param {object} o
 * @param {{ x: number, z: number, width: number, depth: number, wagons?: number }} o.zone
 * @param {2 | 4} [o.sides=4] - `4` for a wheeled fort, `2` for a two-line supply park.
 * @param {number} [o.gap=8.6] - Wagon spacing for `sides: 4` in metres.
 * @param {object} o.kit
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} o.spot
 * @param {() => number} o.random
 * @param {Function} o.placeKit
 * @param {Function} o.buildWagon
 * @param {(x: number, z: number) => void} [o.onCenter]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [o.onInnerTent]
 * @param {number} [o.innerTents=8]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [o.onCrate]
 * @param {number} [o.crates=8]
 * @param {number} [o.guards=14] - Guard count for `sides: 2`.
 * @param {(() => Promise<void>) | null} [o.breathe=null]
 * @returns {Promise<object[]>} Camp walkers or supply guards.
 */
export async function buildWagonCamp(o) {
  const { zone: F, sides = 4, gap = 8.6, kit, spot, random: rng, placeKit, buildWagon, breathe = null } = o,
    folk = [];
  if (sides === 4) {
    const hw = F.width / 2,
      hd = F.depth / 2;
    for (const [x, z, turn, length] of [
      [-hw, -hd, Math.PI / 2, F.width],
      [hw, -hd, 0, F.depth],
      [hw, hd, -Math.PI / 2, F.width],
      [-hw, hd, Math.PI, F.depth],
    ])
      await buildWagonLine({
        kit,
        spot,
        random: rng,
        x: F.x + x + Math.sin(turn) * 4,
        z: F.z + z + Math.cos(turn) * 4,
        turn,
        count: Math.floor((length - 6) / gap),
        gap,
        placeKit,
        buildWagon,
        breathe,
      });
    o.onCenter?.(F.x, F.z);
    for (let i = 0; i < (o.innerTents ?? 8); i++) {
      const x = F.x + (rng() - 0.5) * (F.width - 16),
        z = F.z + (rng() - 0.5) * (F.depth - 14);
      o.onInnerTent?.(x, z, rng() * TAU, i);
      folk.push(campWalker(rng, x + 3, z, (rng() - 0.5) * 10, (rng() - 0.5) * 10, i % 2 ? 0.7 : 0));
    }
    return folk;
  }
  for (const dx of [-F.width / 2 + 6, F.width / 2 - 6])
    await buildWagonLine({
      kit,
      spot,
      random: rng,
      x: F.x + dx,
      z: F.z - F.depth / 2 + 4,
      turn: 0,
      count: F.wagons / 2,
      gap: (F.depth - 8) / (F.wagons / 2 - 1),
      placeKit,
      buildWagon,
      breathe,
    });
  o.onCenter?.(F.x, F.z);
  for (let i = 0; i < (o.crates ?? 8); i++) o.onCrate?.(F.x + (rng() - 0.5) * 24, F.z + (rng() - 0.5) * 24, rng() * TAU, i);
  for (let i = 0; i < (o.guards ?? 14); i++)
    folk.push(
      campWalker(
        rng,
        F.x + (rng() - 0.5) * F.width,
        F.z + (rng() - 0.5) * F.depth,
        (rng() - 0.5) * 20,
        (rng() - 0.5) * 20,
        i % 2 ? 0.9 : 0,
      ),
    );
  return folk;
}
