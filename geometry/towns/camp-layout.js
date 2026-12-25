/**
 * Encampment layout builders: tribal ring camps, fortified and open army camps (with hubs, standards, pickets,
 * horse lines and fire pits), scattered horde/clan grounds, picket lines, and wagon forts/supply parks.
 * Re-exports all camp primitives (`buildTentLines`, `buildWagonLine`, `buildCampRampart`, etc.) so consumers
 * import every camp builder from this module. Worker-safe (no Three.js imports).
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { grazeHerd } from '../../motion/herds/herd-graze.js';
import { stander as makeStander } from '../../motion/crowds/crowd-stander.js';
import { gatherKnots, seedAt } from '../../motion/crowds/crowd-gather.js';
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
  herdYoung: 0.25, // of its mares, how many have a foal at their side
  herders: 4,
  wellOffset: Object.freeze([80, 22]),
  wellTroughs: 4.2,
  troughCount: 4,
});

/**
 * Lays out a circular tribal/nomad camp round `origin`: two concentric rings of tents facing the hub, cookfires,
 * drying racks/woodpiles, goods, central hub tent and fire, horse picket line, grazing herd with herders, and a well
 * ringed with watering troughs. Callbacks run inline so RNG draw order stays deterministic.
 * @param {object} options
 * @param {{ x: number, z: number }} options.origin - Camp centre in world metres.
 * @param {number} options.tents - Number of ring tents.
 * @param {number} [options.herd=0] - Number of grazing animals in the pasture.
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {(x: number, z: number, yaw: number, rng: () => number, index: number) => void} options.placeTent
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onCookfire]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onRack]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onGoods]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onHubTent]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onWell]
 * @param {(x: number, z: number, yaw: number, rng: () => number) => void} [options.onTrough]
 * @param {Partial<typeof RING_CAMP_DEFAULTS>} [options.shape] - Overrides to {@link RING_CAMP_DEFAULTS}.
 * @returns {{ folk: object[], herd: object[], horseSpots: Array<{ x: number, z: number, yaw: number, index: number }>, well: [number, number], pasture: [number, number] }}
 */
export function buildRingCamp(options) {
  const shape = { ...RING_CAMP_DEFAULTS, ...options.shape },
    origin = options.origin,
    random = options.random,
    folk = [],
    herd = [],
    horseSpots = [],
    pushStander = (x, z) =>
      folk.push(
        makeStander(x, z, random() * TAU, random, {
          phase: 100,
          size: { min: 0.9, spread: 0.14 },
          steady: false,
          role: random() < 0.6 ? 'talk' : 'wait',
        }),
      );
  for (let i = 0; i < options.tents; i++) {
    const ring = i % 3 === 2 ? 1 : 0,
      a = (i / options.tents) * TAU + random() * 0.2,
      r = shape.innerRadius + ring * shape.ringStep + random() * shape.radiusJitter,
      x = origin.x + Math.cos(a) * r,
      z = origin.z + Math.sin(a) * r;
    options.placeTent(x, z, Math.atan2(origin.x - x, origin.z - z), random, i);
    if (options.onCookfire && random() < shape.cookfireChance)
      options.onCookfire(x - Math.cos(a) * 6, z - Math.sin(a) * 6, random() * TAU, random);
    if (options.onRack && random() < shape.rackChance)
      options.onRack(x + Math.cos(a + 1.3) * 5, z + Math.sin(a + 1.3) * 5, random() * TAU, random);
    if (options.onGoods && random() < shape.goodsChance)
      options.onGoods(x + Math.cos(a - 1.2) * 4.5, z + Math.sin(a - 1.2) * 4.5, random() * TAU, random);
    if (random() < shape.folkChance) pushStander(x - Math.cos(a) * (4 + random() * 3), z - Math.sin(a) * (4 + random() * 3));
  }
  options.onHubTent?.(origin.x + shape.hubOffset[0], origin.z + shape.hubOffset[1], 0, random);
  options.onCookfire?.(origin.x + shape.hubFire[0], origin.z + shape.hubFire[1], 0.6, random);
  for (let i = 0; i < shape.hubFolk; i++)
    pushStander(origin.x + shape.hubFire[0] + Math.cos(i) * 2.6, origin.z + shape.hubFire[1] + Math.sin(i) * 2.6);
  for (let i = 0; i < shape.horses; i++)
    horseSpots.push({
      x: origin.x + shape.horseOffset[0] + (random() - 0.5) * 3,
      z: origin.z + shape.horseOffset[1] + i * shape.horseStep,
      yaw: Math.PI / 2 + (random() - 0.5) * 0.5,
      index: i,
    });
  const hx = origin.x + shape.herdOffset[0],
    hz = origin.z + shape.herdOffset[1];
  if (options.herd)
    herd.push(
      ...grazeHerd(random, {
        count: options.herd,
        x: hx,
        z: hz,
        radius: shape.herdRadius,
        aspect: shape.herdAspect,
        size: 0.9,
        spread: 0.2,
        young: shape.herdYoung,
      }),
    );
  for (let i = 0; i < shape.herders; i++) pushStander(hx + Math.cos(i * 1.6) * 95, hz + Math.sin(i * 1.6) * 70);
  const wx = origin.x + shape.wellOffset[0],
    wz = origin.z + shape.wellOffset[1];
  options.onWell?.(wx, wz, random() * TAU, random);
  for (let i = 0; i < shape.troughCount; i++) {
    const a = (i / shape.troughCount) * TAU + 0.4;
    options.onTrough?.(
      wx + Math.cos(a) * shape.wellTroughs,
      wz + Math.sin(a) * shape.wellTroughs,
      Math.atan2(Math.cos(a), Math.sin(a)),
      random,
    );
  }
  // those standing about the tents and the hub's fire meet in knots and talk; one left alone looks to the fire, if near it
  const fx = origin.x + shape.hubFire[0],
    fz = origin.z + shape.hubFire[1];
  gatherKnots(folk, seedAt(origin.x, origin.z, 1), { businessAt: (x, z) => (Math.hypot(x - fx, z - fz) < 9 ? { x: fx, z: fz } : null) });
  return { folk, herd, horseSpots, well: [wx, wz], pasture: [hx, hz] };
}

/**
 * Lays out an ordered army camp of any size: either four tent blocks around a central cross-way (`quadrants: true`,
 * optionally enclosed by a rampart, gate standards, central command pavilion/well hub, watch fire, sentries, lane
 * walkers and optional looted aftermath) or an open block/hub camp (`quadrants: false`, with head pavilion,
 * standards, sentries, woodpile, optional horse picket lines and lane walkers).
 * @param {object} options
 * @param {{ x: number, z: number, turn?: number, width?: number, depth?: number, rows?: number, files?: number }} options.camp
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot
 * @param {() => number} options.random
 * @param {object} options.kit - Passed to `buildTentLines`.
 * @param {Function} options.placeKit - Passed to `buildTentLines`.
 * @param {Function} options.buildTent - Tent builder passed to `buildTentLines`.
 * @param {Function} [options.buildCookfire=null]
 * @param {Function} [options.onFire=null] - World-space fire callback for `buildTentLines`.
 * @param {readonly number[]} [options.canvasPalette]
 * @param {Function} [options.color]
 * @param {boolean} [options.quadrants=false] - True for a 4-block fortified/hub camp; false for a single open block.
 * @param {{ inset?: number, via?: number, middle?: number }} [options.margins] - Quadrant margins in metres (`6, 10, 15`).
 * @param {() => void} [options.onRampart] - Called before earth/tents to schedule or build the surrounding rampart.
 * @param {(x: number, z: number, rx: number, rz: number) => Promise<void> | void} [options.onEarth]
 * @param {(x: number, z: number, yaw: number) => void} [options.onPavilion] - Places central or head command pavilion.
 * @param {(x: number, z: number, yaw: number, role: 'gate' | 'corner' | 'head') => void} [options.onStandard]
 * @param {boolean} [options.cornerStandards=false] - Places 4 standards around the central pavilion (`±8, ±8`).
 * @param {(x: number, z: number, yaw: number) => void} [options.onHub] - Optional central well/hub prop at `(camp.x, camp.z)`.
 * @param {(x: number, z: number) => void} [options.onGateFire] - Watch fire at front gate.
 * @param {(x: number, z: number) => void} [options.onWoodpile] - Woodpile beside gate or command pavilion.
 * @param {Array<{ across: number, along: number, count: number, step?: number, turn?: number }>} [options.horseLines]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onHorse]
 * @param {number} [options.walkers] - Lane walker count (defaults to 26 for quadrants, 30 for open).
 * @param {(x: number, z: number, left: number, i: number, rng: () => number) => void} [options.onAftermath]
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<{ folk: object[], rows: number, files: number }>}
 */
export async function buildArmyCamp(options) {
  const { camp, spot, random: rng, breathe = null, quadrants = false } = options,
    turn = camp.turn ?? 0,
    folk = [];
  if (quadrants) {
    const { inset = 6, via = 10, middle = 15 } = options.margins ?? {},
      halfW = camp.width / 2 - inset,
      halfD = camp.depth / 2 - inset,
      blockW = halfW - via / 2,
      blockD = halfD - middle / 2,
      rows = Math.max(1, Math.floor(blockW / CAMP_DEFAULTS.rowSpacing)),
      files = Math.max(1, Math.floor(blockD / CAMP_DEFAULTS.fileSpacing));
    options.onRampart?.();
    if (options.onEarth) await options.onEarth(camp.x, camp.z, camp.width * 0.42, camp.depth * 0.42);
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const [x, z] = inCamp(camp, side * (via / 2 + blockW / 2), end * (middle / 2 + blockD / 2));
        buildTentLines({
          kit: options.kit,
          spot,
          random: rng,
          x,
          z,
          turn: turn + (side < 0 ? Math.PI / 2 : -Math.PI / 2),
          rows,
          files,
          placeKit: options.placeKit,
          buildTent: options.buildTent,
          buildCookfire: options.buildCookfire ?? null,
          onFire: options.onFire ?? null,
          canvasPalette: options.canvasPalette,
          color: options.color,
        });
        if (breathe) await breathe();
      }
    for (const side of [-1, 1]) {
      const [x, z] = inCamp(camp, side * 7.5, halfD - 2);
      options.onStandard?.(x, z, turn, 'gate');
    }
    options.onHub?.(camp.x, camp.z, turn);
    options.onPavilion?.(camp.x, camp.z, turn);
    if (options.cornerStandards)
      for (const [across, along] of [
        [-8, 8],
        [8, 8],
        [-8, -8],
        [8, -8],
      ]) {
        const [x, z] = inCamp(camp, across, along);
        options.onStandard?.(x, z, turn, 'corner');
      }
    if (options.onGateFire || options.onWoodpile) {
      const [x, z] = inCamp(camp, 0, halfD + 1);
      options.onGateFire?.(x, z);
      options.onWoodpile?.(x + 3, z);
    }
    for (const end of [-1, 1])
      for (const side of [-1, 1]) {
        const [x, z] = inCamp(camp, side * 5.5, end * (camp.depth / 2 + 1.5));
        folk.push(campWalker(rng, x, z, { dx: 0, dz: 0, pace: 0, steady: true }));
      }
    const count = options.walkers ?? 26;
    for (let i = 0; i < count; i++) {
      const across = i % 3 ? (rng() - 0.5) * camp.width * 0.8 : (rng() - 0.5) * 6,
        along = (rng() - 0.5) * camp.depth * 0.8,
        [x, z] = inCamp(camp, across, along),
        [x2, z2] = inCamp(camp, across, along + (rng() - 0.5) * 30);
      folk.push(campWalker(rng, x, z, { dx: x2 - x, dz: z2 - z, pace: i % 2 ? 0.9 + rng() * 0.3 : 0 }));
    }
    if (options.onAftermath)
      for (let i = 0; i < 4 * files * rows * 0.5; i++) {
        const [x, z] = inCamp(camp, (rng() - 0.5) * 2 * halfW, (rng() - 0.5) * 2 * halfD);
        options.onAftermath(x, z, rng(), i, rng);
      }
    placeCampHorseLines(camp, options.horseLines, options.onHorse, rng);
    return { folk, rows, files };
  }
  const { rows, files } = camp;
  buildTentLines({
    kit: options.kit,
    spot,
    random: rng,
    x: camp.x,
    z: camp.z,
    turn,
    rows,
    files,
    placeKit: options.placeKit,
    buildTent: options.buildTent,
    buildCookfire: options.buildCookfire ?? null,
    onFire: options.onFire ?? null,
    canvasPalette: options.canvasPalette,
    color: options.color,
  });
  if (breathe) await breathe();
  const head = (rows / 2) * CAMP_DEFAULTS.rowSpacing + 14,
    [tx, tz] = inCamp(camp, 0, head);
  options.onPavilion?.(tx, tz, turn);
  for (const side of [-1, 1]) {
    const [sx, sz] = inCamp(camp, side * 6, head + 7);
    options.onStandard?.(sx, sz, turn, 'head');
    folk.push(campWalker(rng, sx, sz + 1.5, { dx: 0, dz: 0, pace: 0, steady: true }));
  }
  if (options.onWoodpile) {
    const [wx, wz] = inCamp(camp, 9, head + 4);
    options.onWoodpile(wx, wz);
  }
  const count = options.walkers ?? 30;
  for (let i = 0; i < count; i++) {
    // Draw along before across so RNG order matches rows-then-files callers.
    const along = (rng() - 0.5) * rows * CAMP_DEFAULTS.rowSpacing,
      across = (rng() - 0.5) * files * CAMP_DEFAULTS.fileSpacing,
      [x, z] = inCamp(camp, across, along);
    folk.push(campWalker(rng, x, z, { dx: (rng() - 0.5) * 6, dz: (rng() - 0.5) * 24, pace: i % 2 ? 0.9 + rng() * 0.3 : 0 }));
  }
  placeCampHorseLines(camp, options.horseLines, options.onHorse, rng);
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
 * @param {object} options
 * @param {Array<{ x: number, z: number, rx: number, rz: number, n: number }>} options.grounds
 * @param {() => number} options.random
 * @param {(x: number, z: number) => boolean} [options.isOpen] - Ground clearance test in local coordinates.
 * @param {{ step: number, gap: number } | null} [options.aisle=null] - Periodic open aisle strip along X.
 * @param {number} options.looks - Number of instanced dwelling/shelter looks.
 * @param {(x: number, z: number, yaw: number, look: number, ground: object, placed: number) => void} options.onShelter
 * @param {(ground: object) => Promise<void> | void} [options.onEarth]
 * @param {number} [options.cookfireEvery=6]
 * @param {[number, number]} [options.cookfireOffset=[2.6, 1.2]]
 * @param {(x: number, z: number, yaw: number, placed: number) => void} [options.onCookfire]
 * @param {number} [options.walkerEvery=3]
 * @param {number} [options.folkMax=Infinity]
 * @param {(x: number, z: number, placed: number, rng: () => number) => object} [options.makeWalker]
 * @param {(folk: object[], ground: object) => void} [options.onGroundFolk]
 * @param {number} [options.ruinEvery=0] - Modulo for placing ruins (`placed % ruinEvery === 1`).
 * @param {(x: number, z: number, yaw: number, look: number, placed: number) => void} [options.onRuin]
 * @param {number} [options.breatheEvery=40]
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<object[]>} All generated walkers across grounds.
 */
export async function buildScatterCamp(options) {
  const { random: rng, isOpen = () => true, aisle = null, looks, cookfireEvery = 6, cookfireOffset = [2.6, 1.2] } = options,
    { walkerEvery = 3, folkMax = Infinity, ruinEvery = 0, breatheEvery = 40, breathe = null } = options,
    allFolk = [];
  for (const ground of options.grounds) {
    const folk = [];
    if (options.onEarth) await options.onEarth(ground);
    for (let i = 0, placed = 0; i < ground.n * 3 && placed < ground.n; i++) {
      const a = rng() * TAU,
        d = Math.sqrt(rng()),
        x = ground.x + Math.cos(a) * d * ground.rx,
        z = ground.z + Math.sin(a) * d * ground.rz;
      if ((aisle && (((x - ground.x) % aisle.step) + aisle.step) % aisle.step < aisle.gap) || !isOpen(x, z)) continue;
      placed++;
      const look = Math.floor(rng() * looks);
      options.onShelter(x, z, rng() * TAU, look, ground, placed);
      if (cookfireEvery > 0 && placed % cookfireEvery === 0 && options.onCookfire)
        options.onCookfire(x + cookfireOffset[0], z + cookfireOffset[1], rng() * TAU, placed);
      if (walkerEvery > 0 && placed % walkerEvery === 0 && folk.length < folkMax && options.makeWalker)
        folk.push(options.makeWalker(x, z, placed, rng));
      if (ruinEvery > 0 && placed % ruinEvery === 1 && options.onRuin) options.onRuin(x + 1, z + 1, rng() * TAU, look, placed);
      if (breathe && breatheEvery > 0 && placed % breatheEvery === 0) await breathe();
    }
    options.onGroundFolk?.(folk, ground);
    allFolk.push(...folk);
  }
  return allFolk;
}

/**
 * Lays out a forward picket line: trenches along both edges, dug pits, a central cart track with a row of hearths
 * and sentries, scattered makeshift shelters clear of the track, and paired standards.
 * @param {object} options
 * @param {{ x: number, z: number, width: number, depth: number }} options.zone
 * @param {() => number} options.random
 * @param {(x: number, z: number, r: number) => boolean} [options.isOpen]
 * @param {(x: number, z: number, rx: number, rz: number, tone?: number) => Promise<void> | void} [options.onEarth]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onHearth]
 * @param {number} [options.looks=6]
 * @param {(x: number, z: number, yaw: number, look: number) => void} [options.onShelter]
 * @param {(x: number, z: number, yaw: number) => void} [options.onStandard]
 * @param {number} [options.hearths=11]
 * @param {number} [options.shelters=70]
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<object[]>} Sentries and walkers along the picket line.
 */
export async function buildPicketLine(options) {
  const { zone, random: rng, isOpen = () => true, looks = 6, hearths = 11, shelters = 70, breathe = null } = options,
    folk = [];
  if (options.onEarth) {
    for (const dz of [-zone.depth / 2, zone.depth / 2])
      for (let x = zone.x - zone.width / 2 + 10; x < zone.x + zone.width / 2; x += 26 + rng() * 6)
        await options.onEarth(x, zone.z + dz, 10 + rng() * 3, 1.4, 0x5e5040);
    for (let i = 0; i < 8; i++)
      await options.onEarth(zone.x + (rng() - 0.5) * zone.width, zone.z + (rng() - 0.5) * zone.depth * 0.7, 2.2, 2.2, 0x5a4c3c);
    await options.onEarth(zone.x, zone.z - 6, zone.width / 2 + 10, 2.6);
  }
  for (let i = 0; i < hearths; i++) {
    const x = zone.x - zone.width / 2 + 8 + i * ((zone.width - 16) / (hearths - 1)),
      z = zone.z - 6 + (rng() - 0.5) * 2;
    if (!isOpen(x, z, 2)) continue;
    options.onHearth?.(x, z, rng() * TAU, i);
    folk.push(campWalker(rng, x + 2, z + 1.5, { dx: 0, dz: 0, pace: 0, steady: true }));
  }
  for (let i = 0; i < shelters; i++) {
    const x = zone.x + (rng() - 0.5) * zone.width,
      z = zone.z + (rng() - 0.5) * zone.depth * 0.8;
    if (Math.abs(z - zone.z + 6) < 4 || !isOpen(x, z, 2.5)) continue;
    const look = Math.floor(rng() * looks);
    options.onShelter?.(x, z, rng() * TAU, look);
    if (i % 4 === 0) folk.push(campWalker(rng, x + 2, z, { dx: (rng() - 0.5) * 16, dz: (rng() - 0.5) * 6, pace: 0.8 }));
  }
  for (const dx of [-4, 4]) options.onStandard?.(zone.x + dx, zone.z - 12, Math.PI);
  if (breathe) await breathe();
  return folk;
}

/**
 * Lays out a wagon fort (`sides: 4`, nose-to-tail wagons around a rectangle with inner tents/walkers) or a
 * two-line supply camp (`sides: 2`, parallel wagon lines with stores, crates, and guards).
 * @param {object} options
 * @param {{ x: number, z: number, width: number, depth: number, wagons?: number }} options.zone
 * @param {2 | 4} [options.sides=4] - `4` for a wheeled fort, `2` for a two-line supply park.
 * @param {number} [options.gap=8.6] - Wagon spacing for `sides: 4` in metres.
 * @param {object} options.kit
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot
 * @param {() => number} options.random
 * @param {Function} options.placeKit
 * @param {Function} options.buildWagon
 * @param {(x: number, z: number) => void} [options.onCenter]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onInnerTent]
 * @param {number} [options.innerTents=8]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onCrate]
 * @param {number} [options.crates=8]
 * @param {number} [options.guards=14] - Guard count for `sides: 2`.
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<object[]>} Camp walkers or supply guards.
 */
export async function buildWagonCamp(options) {
  const { zone, sides = 4, gap = 8.6, kit, spot, random: rng, placeKit, buildWagon, breathe = null } = options,
    folk = [];
  if (sides === 4) {
    const hw = zone.width / 2,
      hd = zone.depth / 2;
    for (const [x, z, turn, length] of [
      [-hw, -hd, Math.PI / 2, zone.width],
      [hw, -hd, 0, zone.depth],
      [hw, hd, -Math.PI / 2, zone.width],
      [-hw, hd, Math.PI, zone.depth],
    ])
      await buildWagonLine({
        kit,
        spot,
        random: rng,
        x: zone.x + x + Math.sin(turn) * 4,
        z: zone.z + z + Math.cos(turn) * 4,
        turn,
        count: Math.floor((length - 6) / gap),
        gap,
        placeKit,
        buildWagon,
        breathe,
      });
    options.onCenter?.(zone.x, zone.z);
    for (let i = 0; i < (options.innerTents ?? 8); i++) {
      const x = zone.x + (rng() - 0.5) * (zone.width - 16),
        z = zone.z + (rng() - 0.5) * (zone.depth - 14);
      options.onInnerTent?.(x, z, rng() * TAU, i);
      folk.push(campWalker(rng, x + 3, z, { dx: (rng() - 0.5) * 10, dz: (rng() - 0.5) * 10, pace: i % 2 ? 0.7 : 0 }));
    }
    return folk;
  }
  for (const dx of [-zone.width / 2 + 6, zone.width / 2 - 6])
    await buildWagonLine({
      kit,
      spot,
      random: rng,
      x: zone.x + dx,
      z: zone.z - zone.depth / 2 + 4,
      turn: 0,
      count: zone.wagons / 2,
      gap: (zone.depth - 8) / (zone.wagons / 2 - 1),
      placeKit,
      buildWagon,
      breathe,
    });
  options.onCenter?.(zone.x, zone.z);
  for (let i = 0; i < (options.crates ?? 8); i++)
    options.onCrate?.(zone.x + (rng() - 0.5) * 24, zone.z + (rng() - 0.5) * 24, rng() * TAU, i);
  for (let i = 0; i < (options.guards ?? 14); i++)
    folk.push(
      campWalker(rng, zone.x + (rng() - 0.5) * zone.width, zone.z + (rng() - 0.5) * zone.depth, {
        dx: (rng() - 0.5) * 20,
        dz: (rng() - 0.5) * 20,
        pace: i % 2 ? 0.9 : 0,
      }),
    );
  return folk;
}
