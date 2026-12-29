/**
 * What work leaves in the fields by the season: stooks, sheaves, heaps, tools.
 *
 * ```js
 * const survey = createFieldSurvey({ noise: createNoise(3).vnoise, road: () => 40, river: () => 50, height: () => 15, clear: () => true, stamp() {}, random: mulberry32 }),
 *   fields = { ...{ x: -160, z: -160, w: 320, d: 320, scale: 2 }, parcels: [], yards: [], tracks: [], ditches: [] };
 * survey.plan(fields, { seed: 55, areas: [{ x: -120, z: -120, dx: [60, 60, 60, 60], dz: [60, 60, 60, 60], slant: 0.02 }], yards: [], roads: [] }, [], 64);
 * survey.layOut(fields);
 * survey.draw(fields);
 * const { lots, herds } = planFarmLife({ fields, survey, random: mulberry32(11) }); // for a farm's fields, once they are mapped
 * ```
 *
 * @level place
 * @need fields at harvest, with stooks, haycocks, herds and a plough
 * @module
 */

import { TAU, lerp } from '../../math/numbers/scalar.js';

/**
 * What the season leaves on a farm's fields, in metres: how far the full shapes are drawn and beyond them the light ones; the
 * side of the squares the shapes are gathered into, each one mesh; the room kept clear of a parcel's edge; a row of stooks down
 * every strip of the stubble; a haycock's places on a mown meadow; a herd's candidate places a pace apart; how many animals a herd has, their sizes and the room each keeps (its coats are the caller's);
 * of the pastures, those grazed by cattle (sheep have the rest); and how far from the plough the oxen's shoulders stand.
 */
export const FARM_LIFE = Object.freeze({
  near: 95,
  gather: 240,
  edgeRoom: 3,
  stooks: { along: 9.5, across: 7.4, shake: 1.6, near: 60, turn: 0.5, size: [0.92, 0.16] },
  haycocks: { along: 8, across: 6.9, shake: 1.5, size: [0.75, 0.35] },
  grazing: { step: 7, shake: 3, turn: 2.4 },
  herd: { count: [5, 9], size: [0.92, 1.1], room: 0.75 },
  cattleShare: 0.55,
  teamReach: 4,
});

/**
 * The places of a parcel where the season's work has (`worked` 1) or has not (0) passed, on a grid laid along its rows.
 *
 * @param {ReturnType<import('./field-survey.js').createFieldSurvey>} survey - The survey.
 * @param {object} options
 * @param {object} options.fields - The survey's record, with its field map drawn.
 * @param {object} options.parcel - The parcel.
 * @param {{ along: number, across: number, shake: number }} options.grid - The grid's spacings and shake in metres (`step` for both).
 * @param {0 | 1} options.worked - Whether the places are those the work has reached.
 * @param {Function} options.rng - A repeatable stream.
 * @returns {number[][]} `[x, z]` places, in metres.
 */
export function parcelPlaces(survey, { fields, parcel, grid, worked, rng }) {
  const places = [];
  survey.points(fields, parcel, grid.along ?? grid.step, grid.across ?? grid.step, grid.shake, rng, (x, z, lot) => {
    if (lot[1] > 0.9 && lot[2] === worked && lot[3] > FARM_LIFE.edgeRoom) places.push([x, z]);
  });
  return places;
}

/**
 * A herd on a parcel: its numbers, sizes and coats, heading much the same way.
 *
 * @param {ReturnType<import('./field-survey.js').createFieldSurvey>} survey - The survey.
 * @param {object} fields - The survey's record, with its field map drawn.
 * @param {object} parcel - The pasture.
 * @param {{ herd: number[], size: number[], room: number, coats: number[] }} kind - The herd's least and most animals, their
 *   least and greatest size, the room each keeps in metres, and their coats (sRGB).
 * @param {Function} rng - A repeatable stream.
 * @returns {{ animals: number[][], room: number }} Each animal `[x, y, z, yaw, size, coat]` (its height 0: the ground's is found where it is
 *   raised), and the room to keep round each, for the caller's walker.
 */
export function herdPlaces(survey, fields, parcel, kind, rng) {
  const places = parcelPlaces(survey, { fields, parcel, grid: FARM_LIFE.grazing, worked: 0, rng }),
    heading = rng() * TAU,
    count = Math.min(places.length, Math.round(lerp(kind.herd[0], kind.herd[1], rng()))),
    animals = [];
  for (let i = 0; i < count; i++) {
    const [x, z] = places.splice(Math.floor(rng() * places.length), 1)[0];
    animals.push([
      x,
      0,
      z,
      heading + (rng() - 0.5) * FARM_LIFE.grazing.turn,
      lerp(kind.size[0], kind.size[1], rng()),
      kind.coats[Math.floor(rng() * kind.coats.length)],
    ]);
  }
  return { animals, room: kind.room };
}

/** Default livestock herd definitions when the caller does not pass its own coats or sizes. */
export const DEFAULT_FARM_HERDS = Object.freeze({
  cattle: Object.freeze({
    herd: [5, 9],
    size: [0.92, 1.1],
    room: 0.75,
    coats: [0x9a6a4c, 0x80553c, 0xbfa07c, 0x54463e, 0xddd3c0, 0x7a5a44],
  }),
  sheep: Object.freeze({ herd: [7, 13], size: [0.9, 1.08], room: 0.45, coats: [0xd8d0c0, 0xc8bfa8, 0xb6ac96, 0x6c6256] }),
});

/**
 * The partly ploughed parcel nearest a place whose next furrow lies well inside it, with where the team stands on it and the way
 * it faces.
 *
 * @param {ReturnType<import('./field-survey.js').createFieldSurvey>} survey - The survey.
 * @param {object} fields - The survey's record, with its field map drawn.
 * @param {(x: number, z: number) => number} ground - The terrain's height at a place, metres.
 * @param {number[]} near - The place (a town, say) the team is chosen nearest, `[x, z]`.
 * @param {number} [reach=FARM_LIFE.teamReach] - Metres ahead of the plough used to sample the team's heading and slope.
 * @returns {{ far: number, x: number, z: number, yaw: number, climb: number } | null} The site: its distance from `near`, where the
 *   plough stands, the way it faces, and the climb its oxen stand on (radians); null where no parcel is under the plough.
 */
export function ploughSite(survey, fields, ground, near, reach = FARM_LIFE.teamReach) {
  const USE = survey.USE,
    lot = [0, 0, 0, 0],
    here = [0, 0],
    ahead = [0, 0];
  let best = null;
  for (const parcel of fields.parcels) {
    if (parcel.use !== USE.plough || parcel.progress <= 0 || parcel.progress >= 1) continue;
    const [c, s] = parcel.axis,
      u = lerp(parcel.along[0], parcel.along[1], 0.5),
      v = lerp(parcel.across[0], parcel.across[1], parcel.progress);
    survey.unbend(u * c - v * s, u * s + v * c, here);
    survey.unbend((u + reach) * c - v * s, (u + reach) * s + v * c, ahead);
    if (!survey.lot(fields, here[0], here[1], lot) || lot[0] !== USE.plough || lot[1] < 0.9 || lot[3] < 2 * FARM_LIFE.edgeRoom) continue;
    const far = Math.hypot(here[0] - near[0], here[1] - near[1]);
    const climb = Math.atan2(ground(ahead[0], ahead[1]) - ground(here[0], here[1]), reach); // the team stands on the slope
    if (!best || far < best.far) best = { far, x: here[0], z: here[1], yaw: Math.atan2(ahead[0] - here[0], ahead[1] - here[1]), climb };
  }
  return best;
}

/**
 * Plan the season's life on a farm's fields from the field map: a row of stooks down every strip of the stubble, cocks of hay on
 * the mown meadows, and cattle or sheep at pasture (of the pastures, `cattleShare` by cattle, the rest by sheep), all placed
 * along the parcels' bent rows and stopping where their work has. The few haycocks are gathered by
 * square of the land, so a view over many parcels draws a handful of meshes; the many stooks stay a mesh a parcel, so only the
 * parcels close by are drawn in full.
 *
 * @param {object} options
 * @param {object} options.fields - The survey's record, with its field map drawn.
 * @param {ReturnType<import('./field-survey.js').createFieldSurvey>} options.survey - The survey.
 * @param {Function} options.random - A repeatable stream.
 * @param {{ cattle: object, sheep: object }} [options.kinds] - The two herds' kinds, as {@link herdPlaces} takes them.
 * @param {Partial<typeof FARM_LIFE>} [options.shape] - Changes to {@link FARM_LIFE}.
 * @returns {{ lots: Map<string, { id: string, near: number, sites: number[][] }>, herds: { build: string, x: number, z: number, room: number, animals: number[][] }[] }}
 *   `lots`: in the order the shapes come, each the copies of one shape (by `id`: `stook` or `haycock`) drawn within `near` metres in full, and their sites `[x, z, yaw, size, tint]`; `herds`: each herd's
 *   build, middle and animals, as `penFlocks` (motion/herds/pen-flocks.js) takes a pen, and the room to keep round each, for the caller's walker.
 */
export function planFarmLife({ fields, survey, random, kinds = DEFAULT_FARM_HERDS, shape = {} }) {
  const { near: NEAR, gather: GATHER, stooks: STOOKS, haycocks: HAYCOCKS, cattleShare: CATTLE_SHARE } = { ...FARM_LIFE, ...shape };
  const rng = random,
    USE = survey.USE,
    lots = new Map(),
    herds = [];
  const place = (id, near, sites, group) => {
    for (const site of sites) {
      const key = id + ':' + (group ?? Math.floor(site[0] / GATHER) + ':' + Math.floor(site[1] / GATHER));
      if (!lots.has(key)) lots.set(key, { id, near, sites: [] });
      lots.get(key).sites.push(site);
    }
  };
  fields.parcels.forEach((parcel, index) => {
    if (parcel.use === USE.grain) {
      const along = Math.PI / 2 - parcel.angle;
      place(
        'stook',
        STOOKS.near,
        parcelPlaces(survey, { fields, parcel, grid: STOOKS, worked: 1, rng }).map(([x, z]) => [
          x,
          z,
          along + (rng() - 0.5) * STOOKS.turn,
          STOOKS.size[0] + rng() * STOOKS.size[1],
          0xffffff,
        ]),
        index,
      );
    }
    if (parcel.use !== USE.grass) return;
    place(
      'haycock',
      NEAR,
      parcelPlaces(survey, { fields, parcel, grid: HAYCOCKS, worked: 1, rng }).map(([x, z]) => [
        x,
        z,
        rng() * TAU,
        HAYCOCKS.size[0] + rng() * HAYCOCKS.size[1],
        0xffffff,
      ]),
    );
    const cows = (index * 0.618) % 1 < CATTLE_SHARE,
      herd = herdPlaces(survey, fields, parcel, cows ? kinds.cattle : kinds.sheep, rng);
    if (!herd.animals.length) return;
    const middle = axis => herd.animals.reduce((sum, animal) => sum + animal[axis], 0) / herd.animals.length;
    herds.push({ build: cows ? 'cow' : 'sheep', x: middle(0), z: middle(2), ...herd });
  });
  return { lots, herds };
}
