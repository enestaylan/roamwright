/**
 * Plain parts to put a vehicle of today, or one of days to come, together with: a panel or a pane, a tray to load, a canopy on its posts, a
 * lamp, a seat and handlebars. Each stands on any joint of a chassis, a body or another part, `aside`, `up` and `ahead` of it by so many
 * metres, and thins out by itself farther off. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const { floor, front } = tray(into, { long: 2, wide: 1.2, up: 0.5 }); // half a metre over the ground
 * seat(into, { at: floor.at, ahead: 0.4, people: 2 });
 * lamp(into, { at: front.at, pair: 0.9 });
 * ```
 *
 * @level part
 * @need a panel, a window, a tray, a canopy, a lamp, a seat or handlebars for a vehicle of my own
 * @module
 */

import { definePart } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { DRIVES } from './vehicle-inside.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addBar, addPad, addTube } from './vehicle-parts.js';

const SHIFT = { aside: [0, -20, 20, 'm'], up: [0, -20, 20, 'm'], ahead: [0, -40, 40, 'm'] },
  HEAD = [0, 0.63, -0.13]; // the middle of a sitting driver's head from the hips

// What a surface is, by the word for it.
function faceOf(stuff) {
  const face = VEHICLE_FACE[stuff];
  if (face === undefined) throw new Error(`"${stuff}" is no stuff of a vehicle: ${Object.keys(VEHICLE_FACE).join(', ')}`);
  return face;
}

const roundOf = level => [8, 6, 4, 3, 3][level];

/**
 * A panel with round edges: a mudguard, a floor, a fin, a door. `stuff` is what it is of, a name of `VEHICLE_FACE` (vehicle-mesh.js): `paint`,
 * `second`, `trim`, `bright`, `cloth`; `window` makes a pane of it, which one sees through near by. `lean` tips its top back, radians.
 *
 * Its joint: `top`, the middle of its upper side.
 */
export const panel = definePart(
  'panel',
  {
    ...SHIFT,
    wide: [1, 0.005, 10, 'm'],
    high: [0.5, 0.005, 10, 'm'],
    long: [0.04, 0.005, 30, 'm'],
    round: [0.02, 0, 1, 'm'],
    lean: [0, -1.5, 1.5, 'rad'],
    stuff: ['paint'],
  },
  ({ mesh, glass, level }, told) => {
    const { aside, up, ahead, wide, high, long, round, lean, stuff } = told,
      through = stuff === 'window',
      into = through && !level ? glass : mesh,
      face = through && level ? VEHICLE_FACE.pane : faceOf(stuff);
    into.at(told.at, ([x, y, z]) =>
      addPad(into, { at: [x + aside, y + up + high / 2, z + ahead], size: [wide, high, long], round, tilt: lean, face, few: level > 0 }),
    );
    return { top: jointOn(told, [aside, up + high, ahead], wide, long) };
  },
);

/**
 * An open tray to load, its floor on the joint. `high` is the height of its sides, `slats` the boards of its floor one sees between its sides.
 *
 * Its joints: `floor` for what is loaded, and `front` and `back`, the middle of the upper edge of those sides.
 */
export const tray = definePart(
  'tray',
  {
    ...SHIFT,
    long: [1.4, 0.2, 14, 'm'],
    wide: [1.2, 0.2, 4, 'm'],
    high: [0.32, 0.02, 3, 'm'],
    thick: [0.035, 0.005, 0.3, 'm'],
    slats: [7, 1, 40],
    stuff: ['paint'],
  },
  ({ mesh, level }, told) => {
    const { aside, up, ahead, long, wide, high, thick, stuff } = told,
      side = faceOf(stuff),
      slats = level > 1 ? 1 : told.slats;
    mesh.at(told.at, place => {
      const [x, y, z] = [place[0] + aside, place[1] + up, place[2] + ahead],
        few = level > 0,
        box = (at, size, face) => addPad(mesh, { at, size, round: thick * 0.3, face, few }),
        each = wide / slats;
      for (let i = 0; i < slats; i++)
        box([x - wide / 2 + (i + 0.5) * each, y + thick / 2, z], [each - (slats > 1 ? 0.012 : 0), thick, long], VEHICLE_FACE.trim);
      for (const half of [1, -1]) {
        box([x + half * (wide / 2 - thick / 2), y + high / 2, z], [thick, high, long], side);
        box([x, y + high / 2, z + half * (long / 2 - thick / 2)], [wide - thick * 2, high, thick], side);
        if (level < 2)
          for (const end of [1, -1])
            box([x + half * (wide / 2), y + high / 2, z + end * (long / 2 - 0.12)], [0.03, high * 0.96, 0.05], VEHICLE_FACE.bright);
      }
    });
    return {
      floor: jointOn(told, [aside, up + thick, ahead], wide - thick * 2, long - thick * 2),
      front: jointOn(told, [aside, up + high, ahead + long / 2], wide),
      back: jointOn(told, [aside, up + high, ahead - long / 2], wide),
    };
  },
);

/**
 * A roof on four posts. `high` is how far it is over the joint, `bow` how much higher its middle line is than its edges, `posts` how thick they
 * are, 0 for none; `stuff` is what its skin is of.
 *
 * Its joint: `roof`, the middle of its upper side.
 */
export const canopy = definePart(
  'canopy',
  {
    ...SHIFT,
    long: [1.4, 0.2, 14, 'm'],
    wide: [1.2, 0.2, 4, 'm'],
    high: [1.3, 0.1, 5, 'm'],
    bow: [0.1, 0, 2, 'm'],
    posts: [0.035, 0, 0.3, 'm'],
    stuff: ['cloth'],
  },
  ({ mesh, level }, told) => {
    const { aside, up, ahead, long, wide, high, bow, posts, stuff } = told,
      face = faceOf(stuff),
      n = [10, 6, 4, 2, 2][level];
    mesh.at(told.at, place => {
      const [x, y, z] = [place[0] + aside, place[1] + up, place[2] + ahead],
        across = sink =>
          Array.from({ length: n + 1 }, (_, i) => {
            const a = (i / n) * 2 - 1;
            return [x + (a * wide) / 2, y + high + bow * (1 - a * a) - sink];
          }),
        skin = (sink, flip) =>
          mesh.grid(
            [z + long / 2, z - long / 2].map(end => across(sink).map(([px, py]) => [px, py, end])),
            () => face,
            flip,
          );
      skin(0, false);
      skin(0.02, true);
      if (level > 2) return;
      const round = roundOf(level);
      for (const end of [1, -1]) {
        const at = z + end * (long / 2 - 0.02);
        addTube(
          mesh,
          across(0.012).map(([px, py]) => [px, py, at]),
          { thick: 0.016, face: VEHICLE_FACE.trim, round },
        );
        if (posts)
          for (const half of [1, -1]) {
            const px = x + half * (wide / 2 - posts);
            addBar(mesh, [px, y, at], [px, y + high, at], { thick: posts / 2, face: VEHICLE_FACE.trim, round });
          }
      }
    });
    return { roof: jointOn(told, [aside, up + high + bow, ahead], wide, long) };
  },
);

/**
 * A round lamp in its housing. `kind` is `front`, `rear` or `turn`: it is lit when the vehicle's own lamps are. `size` is how broad it is;
 * `pair` is how far apart two of them are, 0 for one.
 *
 * It has no joints.
 */
export const lamp = definePart(
  'lamp',
  { ...SHIFT, size: [0.15, 0.02, 1, 'm'], pair: [0, 0, 5, 'm'], kind: ['front'] },
  ({ mesh, level }, told) => {
    const { aside, up, ahead, size, pair, kind } = told,
      face = { front: VEHICLE_FACE.headlamp, rear: VEHICLE_FACE.taillamp, turn: VEHICLE_FACE.turn }[kind];
    if (face === undefined) throw new Error(`lamp: kind is "${kind}", and may be front, rear or turn`);
    if (level > 3) return {};
    const way = kind === 'rear' ? -1 : 1,
      n = [16, 10, 6, 4][level],
      ring = (x, y, z, r) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const angle = (i / n) * Math.PI * 2 * way;
          return [x + (Math.cos(angle) * r * size) / 2, y + (Math.sin(angle) * r * size) / 2, z];
        });
    mesh.at(told.at, place => {
      for (const half of pair ? [1, -1] : [0]) {
        const [x, y, z] = [place[0] + aside + (half * pair) / 2, place[1] + up, place[2] + ahead],
          rings = [
            [-0.5, 0.35],
            [-0.32, 0.86],
            [0, 1.12],
            [0.06, 1.06],
            [0.05, 0.94],
          ].map(([out, r]) => ring(x, y, z + out * size * way, r)),
          glow = [ring(x, y, z + 0.05 * size * way, 0.94), ring(x, y, z + 0.13 * size * way, 0.5), ring(x, y, z + 0.15 * size * way, 0)];
        mesh.grid(level > 2 ? [rings[0], rings[2]] : rings, () => VEHICLE_FACE.bright, true, true);
        mesh.grid(level > 1 ? [glow[0], glow[2]] : glow, () => face, true, true);
      }
    });
    return {};
  },
);

/**
 * A seat with its back, for one or, as a bench, for as many as `people` says; the first of them drives. The joint is what its frame stands
 * on, and `high` the height of the seat over that. `back` is how high the back is, 0 for a saddle.
 *
 * Its joints: `seats`, one for each who sits there, and `head`, where the first one looks from.
 */
export const seat = definePart(
  'seat',
  {
    ...SHIFT,
    wide: [0.48, 0.15, 3, 'm'],
    long: [0.46, 0.15, 1.5, 'm'],
    high: [0.36, 0.02, 2, 'm'],
    back: [0.55, 0, 2, 'm'],
    lean: [0.22, 0, 1.2, 'rad'],
    people: [1, 1, 12],
    stuff: ['cloth'],
  },
  ({ mesh, level }, told) => {
    const { aside, up, ahead, wide, long, high, back, lean, people, stuff } = told,
      face = faceOf(stuff),
      few = level > 0,
      hips = up + high + DRIVES.hip;
    if (level < 4)
      mesh.at(told.at, place => {
        const [x, y, z] = [place[0] + aside, place[1] + up, place[2] + ahead];
        addPad(mesh, { at: [x, y + high - 0.05, z + long * 0.3], size: [wide, 0.12, long], round: 0.045, tilt: -0.08, face, few });
        if (back)
          addPad(mesh, {
            at: [x, y + high + back / 2, z - long * 0.24 - (Math.sin(lean) * back) / 2],
            size: [wide, back, 0.1],
            round: 0.045,
            tilt: lean,
            face,
            few,
          });
        if (level < 3 && high > 0.15)
          addPad(mesh, {
            at: [x, y + (high - 0.1) / 2, z + long * 0.25],
            size: [wide * 0.8, high - 0.1, long * 0.75],
            round: 0.02,
            face: VEHICLE_FACE.trim,
            few: true,
          });
      });
    const places = Array.from({ length: people }, (_, i) => aside + ((people - 1) / 2 - i) * (wide / people));
    return {
      seats: places.map(x => jointOn(told, [x, hips, ahead])),
      head: jointOn(told, [places[0] + HEAD[0], hips + HEAD[1], ahead + HEAD[2]]),
    };
  },
);

/**
 * Handlebars on their stem, before a seat or a saddle. The joint is the foot of the stem, `high` how far over it the grips are, `back` how far
 * behind it, and `wide` how far apart.
 *
 * Its joint: `grips`, the middle between them.
 */
export const handlebars = definePart(
  'handlebars',
  { ...SHIFT, wide: [0.66, 0.2, 1.4, 'm'], high: [0.5, 0.1, 2, 'm'], back: [0.16, -1, 1, 'm'], thick: [0.028, 0.01, 0.1, 'm'] },
  ({ mesh, level }, told) => {
    const { aside, up, ahead, wide, high, back, thick } = told;
    if (level < 3)
      mesh.at(told.at, place => {
        const [x, y, z] = [place[0] + aside, place[1] + up, place[2] + ahead],
          round = roundOf(level),
          top = [x, y + high * 0.94, z - back * 0.6];
        addBar(mesh, [x, y, z], top, { thick: thick * 0.7, face: VEHICLE_FACE.trim, round });
        for (const half of [1, -1]) {
          const bend = [x + half * wide * 0.3, y + high, z - back * 0.7],
            grip = [x + half * wide * 0.5, y + high, z - back];
          addTube(mesh, [top, bend, grip], { thick: thick / 2, face: VEHICLE_FACE.bright, round });
          addBar(mesh, [x + half * wide * 0.36, y + high, z - back * 0.79], grip, {
            thick: thick * 0.66,
            face: VEHICLE_FACE.rubber,
            round,
          });
        }
      });
    return { grips: jointOn(told, [aside, up + high, ahead - back], wide) };
  },
);
