/**
 * Things strewn over open country, many of one kind and no two of a size: boulders the ice left, broken trees behind a shore, scrub on a pass. Each
 * stands on the ground where it is, off the roads and out of what must stay clear. For thousands of small stones there is the `scree` of
 * `rock-kinds.js`, which shares its shapes; for a set's own rows, in a ring, of several kinds by turns or each looking a way, `strewnRows` of `strewn-rows.js`. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { strewThings } from 'roamwright/geometry/props/strewn-things.js';
 *
 * const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
 * strewThings(kit, [{ kind: 'boulder', x: 0, z: 0, wide: 60, deep: 40, count: 12, least: 0.6, most: 4, told: { moss: 0x69704a }, bars: 1.4 }], {
 *   groundAt: (x, z) => 0.1 * x,
 *   keeps: (x, z) => Math.abs(z) > 3, // the track
 *   block: ({ x, z, r }) => {}, // for the world's colliders
 * });
 * ```
 *
 * @level place
 * @need boulders, dead trees, driftwood or scrub scattered over open country, each on the ground and off the road
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { standOnGround } from './on-ground.js';

const LEANS_MOST = 1; // radians: on a face steeper than that none leans further, as one caught on a ledge

/**
 * Many of one kind.
 *
 * @typedef {object} StrewnRow
 * @property {string} kind Which thing: one of the engine's kinds, or a world's own.
 * @property {number} count How many are tried for; those that may not stand where chance puts them are left out.
 * @property {number} [x=0] The middle of the ground they are strewn on, metres; `z` likewise.
 * @property {number} [z=0]
 * @property {number} [wide=20] How wide that ground is along x and, `deep`, along z; round about a `line`, how far to its sides in all.
 * @property {number} [deep] As wide, if not said.
 * @property {number[][]} [line] `[x, z]` points: they are strewn along it, a shore or the foot of a slope, in place of round the middle.
 * @property {number} [least=0.4] How large the smallest is and, `most`, the largest; the most are small.
 * @property {number} [most=2]
 * @property {number} [few=3] How much rarer the large ones are: 1, as many of every size.
 * @property {string} [word='wide'] The word of the kind that says its size.
 * @property {Object<string, number | number[]>} [by] Other words that go with the size, each a share of it, or two shares between which chance picks.
 * @property {number} [facing] Which way they look, radians from +z towards +x, and `turned` how far each may stray from it; any way, if not said.
 * @property {number} [turned=0.6]
 * @property {number} [sunk=0] Metres each stands lower than the ground.
 * @property {number} [lies=0] How far it lies with a slope, 0 to 1, for a kind that is told how it leans (`stone`): 1, its foot along the ground and its front
 *   down the hill, so that none shows its underside on a steep bank. `facing` counts for nothing then.
 * @property {number} [bars] From what size on one stops a visitor; none does, if not said.
 * @property {number} [stout=0.42] How far round its middle that is, a share of its size.
 * @property {object} [told] What else each of them is told.
 * @property {number} [seed]
 */

/**
 * Strews them.
 *
 * @param {Object<string, import('../builder/builder.js').GB>} kit A house kit's builders, by stuff.
 * @param {StrewnRow[]} rows
 * @param {object} land
 * @param {(x: number, z: number) => number} land.groundAt The height of the ground, metres. Where it is no number there is no ground, and nothing is stood.
 * @param {(x: number, z: number, size: number) => boolean} [land.keeps] Whether one so large may stand there.
 * @param {(solid: { x: number, z: number, r: number }) => void} [land.block] Told those that stop a visitor.
 * @returns {{ x: number, y: number, z: number, size: number, yaw: number, kind: string }[]} Where each of them stands.
 */
export function strewThings(kit, rows, { groundAt, keeps = () => true, block = () => {} }) {
  const stand = [];
  rows.forEach((row, nth) => {
    const {
        kind,
        count,
        line,
        least = 0.4,
        most = 2,
        few = 3,
        word = 'wide',
        by = {},
        facing,
        turned = 0.6,
        sunk = 0,
        lies = 0,
        bars = Infinity,
      } = row,
      wide = row.wide ?? 20,
      deep = row.deep ?? wide,
      seed = row.seed ?? 1 + nth * 101,
      chance = mulberry32(seed),
      along = line && alongLine(line);
    for (let i = 0; i < count; i++) {
      const [cx, cz] = along ? along(chance()) : [row.x ?? 0, row.z ?? 0],
        x = cx + (chance() - 0.5) * wide,
        z = cz + (chance() - 0.5) * deep,
        size = lerp(least, most, chance() ** few),
        slope = lies ? slopeAt(groundAt, x, z, size) : null,
        drawn = chance(),
        looks = slope ? slope.down : facing,
        yaw = looks === undefined ? drawn * TAU : looks + (drawn - 0.5) * 2 * turned,
        sizes = Object.fromEntries(
          Object.entries(by).map(([name, share]) => [name, size * (share[1] ? lerp(share[0], share[1], chance()) : share)]),
        );
      const y = groundAt(x, z) - sunk;
      if (!Number.isFinite(slope ? y + slope.steep : y) || !keeps(x, z, size)) continue;
      standOnGround(kit, kind, {
        shade: false,
        ...row.told,
        x,
        y,
        z,
        yaw,
        seed: (seed + i * 7919) >>> 0,
        [word]: size,
        ...sizes,
        ...(slope && { lean: Math.min(slope.steep * lies, LEANS_MOST) }),
      });
      stand.push({ x, y, z, size, yaw, kind });
      if (size >= bars) block({ x, z, r: size * (row.stout ?? 0.42) });
    }
  });
  return stand;
}

// How steep the ground is under something so large, and which way it falls: radians.
function slopeAt(groundAt, x, z, size) {
  const reach = Math.max(0.3, size / 2),
    alongX = (groundAt(x + reach, z) - groundAt(x - reach, z)) / (2 * reach),
    alongZ = (groundAt(x, z + reach) - groundAt(x, z - reach)) / (2 * reach);
  return { steep: Math.atan(Math.hypot(alongX, alongZ)), down: Math.atan2(-alongX, -alongZ) };
}

// The place a share of the way along a line.
function alongLine(line) {
  const run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return share => {
    const far = share * run.at(-1),
      i = Math.max(
        1,
        run.findIndex(each => each >= far),
      ),
      t = (far - run[i - 1]) / (run[i] - run[i - 1] || 1);
    return line[i].map((value, k) => lerp(line[i - 1][k], value, t));
  };
}
