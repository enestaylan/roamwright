/**
 * The paddocks round a walled town, as plain numbers: a grid of fields square to its walls, each walled in drystone where its ground
 * is clear (off the roads, the water, the gates' tracks and the grounds outside them), with one field gate, and those not under the
 * plough grazed by a herd. Nothing here touches a page: a world lays the walls (wall-cells.js) and the herds.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, gates: [] };
 * const spec = { from: 20, to: 120, field: [50, 40], herds: 0.6, beasts: [{ build: 'cow', share: 1, herd: [3, 7], size: [0.9, 1.1], coats: [0x6b4a30, 0x2e2620] }] };
 * const { walls, herds } = planPaddocks(spec, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }), {
 *   ...{ clear: () => true, dry: () => true, ploughed: x => x > 150, ground: groundAt, hash: createHash(3), random: mulberry32(3) },
 * });
 * ```
 *
 * @level place
 * @need walled fields with cattle and sheep round a town
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { nearestOnRoads } from './road-index.js';
import { outsideOutline } from './town-plan.js';

const WANDER = 5, // metres a corner of the grid may stand off its true place, so that no wall runs ruler-straight from field to field
  SPAN = 4.5, // metres to a length of wall: a wall is laid in lengths, and a length whose middle is not clear ground is left out
  GATE = 2, // lengths left open in a field's gate, in the middle of one of its sides
  HEIGHT = [0.95, 1.25], // metres to a wall's top, its least and most
  RAGGED = 0.42, // how far short of the paddocks' outer reach a field may stop, as a share of the reach beyond `from`
  KEEP = 6, // metres a beast keeps from its field's walls
  GRAZING = 0.6; // the share of a herd with its head down at the grass

/**
 * How far a place in a town's frame lies outside its walls: its paddocks lie between their `from` and `to` of it.
 *
 * @param {object} plan - The town's plan: its `half` width and `depth`, or its `outline`.
 * @param {number} u - Metres along the town's front.
 * @param {number} v - Metres inland of it.
 * @returns {number} Metres beyond the walls; 0 within them.
 */
export function beyondWalls(plan, u, v) {
  return plan.outline ? outsideOutline(plan, u, v) : Math.max(Math.abs(u) - plan.half, -v, v - plan.depth, 0);
}

/**
 * What a town's paddocks leave to others: the piece of ground its plan keeps for itself, and the farmyards among them with their tracks.
 *
 * @param {object} options
 * @param {object} options.frame - The town's frame: `u(x, z)` and `v(x, z)` of a place.
 * @param {number[][]} [options.keep] - A polygon of the frame in which there are none, `[u, v]` points.
 * @param {Array<{ x: number, z: number }>} [options.yards] - The middles of the farmyards, metres.
 * @param {Array<{ pts: number[][] }>} [options.tracks] - The ways to them.
 * @param {number} [options.yardKeep=24] - Metres a wall keeps from the middle of a yard.
 * @param {number} [options.trackKeep=5] - And from the middle of a track.
 * @returns {(x: number, z: number) => boolean} Whether a place is kept: what `planPaddocks` is told is not `clear`.
 */
export function paddocksKeepOff({ frame, keep, yards = [], tracks = [], yardKeep = 24, trackKeep = 5 }) {
  return (x, z) =>
    (keep && insidePolygon(keep, frame.u(x, z), frame.v(x, z))) ||
    yards.some(yard => Math.hypot(yard.x - x, yard.z - z) < yardKeep) ||
    nearestOnRoads(tracks, x, z)?.distance < trackKeep;
}

/**
 * Plans the paddocks of one town.
 *
 * @param {object} spec - The paddocks as the land's data gives them.
 * @param {number} spec.from - Metres beyond the town's walls where the first fields begin.
 * @param {number} spec.to - Metres beyond them where the last end.
 * @param {number[]} spec.field - Metres to a field's sides, `[along u, along v]` of the town's frame.
 * @param {number} spec.herds - The share of the grazed fields with a herd in them.
 * @param {object[]} spec.beasts - What grazes them: `{ build, share, herd: [least, most], size: [least, most], room, coats }`.
 * @param {object} frame - The town's frame (`cityFrames`'s): its plan, and `world(u, v)` to the land's `[x, z]`.
 * @param {object} readers
 * @param {(x: number, z: number) => boolean} readers.clear - Whether a wall may stand at (x, z).
 * @param {(x: number, z: number) => boolean} readers.dry - Whether (x, z) is out of the water, for a field's corners.
 * @param {(x: number, z: number) => boolean} readers.ploughed - Whether a field centred at (x, z) is under the plough.
 * @param {(x: number, z: number) => number} readers.ground - The land's height, metres.
 * @param {(i: number, j: number, salt: number) => number} readers.hash - A repeatable 0..1 for a field's or corner's place.
 * @param {() => number} readers.random - A repeatable stream, for the beasts.
 * @returns {{ walls: Array<{ a: number[], b: number[], height: number }>, fields: number, herds: Map<string, object[]> }}
 *   `walls` its lengths of wall; `fields` how many fields there are; `herds` by build, each a pen for `penFlocks` (motion/herds/pen-flocks.js)
 *   (`{ x, y, z, animals }`, an animal `[x, y, z, yaw, size, coat, grazing]`), with `room` to each animal for its collider.
 */
export function planPaddocks(spec, frame, { clear, dry, ploughed, ground, hash, random }) {
  const p = frame.plan,
    [fieldWidth, fieldDepth] = spec.field,
    firstColumn = Math.floor((-p.half - spec.to) / fieldWidth),
    lastColumn = Math.ceil((p.half + spec.to) / fieldWidth),
    firstRow = Math.floor(-spec.to / fieldDepth),
    lastRow = Math.ceil((p.depth + spec.to) / fieldDepth),
    beyond = (u, v) => beyondWalls(p, u, v),
    corner = (i, j) => frame.world(i * fieldWidth + WANDER * (2 * hash(i, j, 71) - 1), j * fieldDepth + WANDER * (2 * hash(i, j, 73) - 1)),
    // a field: its middle clear ground, between `from` and its ragged reach beyond the walls, its corners dry and outside them
    // (a track or a road may cross it, or the grounds outside the gates come into it: its walls are left open there)
    isField = (i, j) => {
      const reach = spec.to - RAGGED * (spec.to - spec.from) * hash(i, j, 79),
        d = beyond((i + 0.5) * fieldWidth, (j + 0.5) * fieldDepth);
      if (d < spec.from || d > reach || !clear(...frame.world((i + 0.5) * fieldWidth, (j + 0.5) * fieldDepth))) return false;
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        if (beyond((i + a) * fieldWidth, (j + b) * fieldDepth) <= 0 || !dry(...corner(i + a, j + b))) return false;
      return true;
    },
    fields = new Set(),
    gates = new Set(),
    key = (i, j) => i + ':' + j;
  for (let j = firstRow; j < lastRow; j++)
    for (let i = firstColumn; i < lastColumn; i++)
      if (isField(i, j)) {
        fields.add(key(i, j));
        // its gate: in one of its four sides, [i, j, along u]
        const side = Math.floor(hash(i, j, 83) * 4);
        gates.add(side === 0 ? key(i, j) + ':u' : side === 1 ? key(i, j + 1) + ':u' : side === 2 ? key(i, j) + ':v' : key(i + 1, j) + ':v');
      }
  const walls = [],
    lay = (a, b, gated, height) => {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / SPAN)),
        open = gated ? Math.floor((n - GATE) / 2) : -1;
      for (let k = 0; k < n; k++) {
        if (k >= open && k < open + GATE) continue;
        const from = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)],
          to = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)];
        if (clear((from[0] + to[0]) / 2, (from[1] + to[1]) / 2)) walls.push({ a: from, b: to, height });
      }
    };
  for (let j = firstRow; j <= lastRow; j++)
    for (let i = firstColumn; i <= lastColumn; i++) {
      const height = lerp(HEIGHT[0], HEIGHT[1], hash(i, j, 89));
      // the side along u from corner (i, j), between the field below it and the field above; the side along v, left and right
      if (fields.has(key(i, j)) || fields.has(key(i, j - 1))) lay(corner(i, j), corner(i + 1, j), gates.has(key(i, j) + ':u'), height);
      if (fields.has(key(i, j)) || fields.has(key(i - 1, j))) lay(corner(i, j), corner(i, j + 1), gates.has(key(i, j) + ':v'), height);
    }
  const herds = new Map();
  for (const at of fields) {
    const [i, j] = at.split(':').map(Number),
      [cx, cz] = frame.world((i + 0.5) * fieldWidth, (j + 0.5) * fieldDepth);
    if (ploughed(cx, cz) || hash(i, j, 97) > spec.herds) continue;
    let pick = hash(i, j, 101);
    const kind = spec.beasts.find(b => (pick -= b.share) < 0) ?? spec.beasts.at(-1);
    // the herd keeps together about a spot of the field, facing much the same way, the field's walls kept off
    const count = kind.herd[0] + Math.floor(random() * (kind.herd[1] - kind.herd[0] + 1)),
      spread = Math.sqrt(count) * 3.2,
      hutU = lerp(KEEP + spread, fieldWidth - KEEP - spread, random()) + i * fieldWidth,
      hutV = lerp(KEEP + spread, fieldDepth - KEEP - spread, random()) + j * fieldDepth,
      heading = random() * Math.PI * 2,
      animals = [];
    for (let k = 0; k < count; k++) {
      const a = heading + k * 2.4 + random() * 0.4,
        r = Math.sqrt((k + 0.5) / count) * spread,
        [x, z] = frame.world(hutU + Math.cos(a) * r, hutV + Math.sin(a) * r);
      if (!clear(x, z)) continue; // not in a stream that crosses the field, nor on a road through it
      animals.push([
        x,
        ground(x, z) - 0.02,
        z,
        heading + (random() - 0.5) * 2.6,
        lerp(kind.size[0], kind.size[1], random()),
        kind.coats[Math.floor(random() * kind.coats.length)],
        random() < GRAZING,
      ]);
    }
    const [x, z] = frame.world(hutU, hutV);
    if (!animals.length) continue;
    if (!herds.has(kind.build)) herds.set(kind.build, []);
    herds.get(kind.build).push({ x, y: ground(x, z), z, animals, room: kind.room });
  }
  return { walls, fields: fields.size, herds };
}
