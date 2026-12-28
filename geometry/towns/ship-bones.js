/**
 * What time leaves of a ship on a shore or on the bed of a sea that has gone: her keel and posts, her ribs, bare or broken off, and the strakes
 * that still hold to them. The ribs follow the same lines a whole hull is planked on, so a wreck and a ship of one size are one ship.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { shipBones } from 'roamwright/geometry/towns/ship-bones.js';
 *
 * shipBones(into, { long: 22 }); // heeled a little on her bilge
 * shipBones(into, { at: standing(12, 0, 4, 1.1), long: 7, planked: 0.2, broken: 0.5, weed: 0x3a3a24, bleached: 0xe0ddd0 }); // a boat above the tide
 * ```
 *
 * @level part
 * @need the wreck of a ship or a boat: a keel, bare ribs and what is left of her planks
 * @module
 */
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within } from '../props/craft.js';
import { shipLines } from '../ships/ship-lines.js';
import { sweepTimber } from '../ships/ship-timber.js';

const DEEP = 0.6, // metres under the ground from where a timber is not made: nobody sees it
  HOLDS = 0.45; // how much likelier a strake at the keel is to have stayed than one at the rail

/**
 * The bones of a ship, lying along z with her bow to the front, her keel in the ground. Joints: `hold`, the ground within her; `solids`, what a
 * walker goes round.
 */
export const shipBones = definePart(
  'shipBones',
  {
    long: [16, 1, 200, 'm'],
    wide: [null, 0.3, 60, 'm'], // at her broadest; a quarter of her length, if not said
    deep: [null, 0.2, 40, 'm'], // from her keel to her rail; a little over half her breadth, if not said
    stern: ['pointed'], // or 'flat'
    heel: [0.2, -1.4, 1.4, 'radians'], // how far she has rolled over on her side
    sunk: [0.35, 0, 20, 'm'], // how deep her keel lies in the ground
    apart: [null, 0.1, 6, 'm'], // from one rib to the next
    thick: [null, 0.02, 2, 'm'], // a rib, across
    broken: [0.25, 0, 1], // how far her ribs have broken off
    missing: [0.08, 0, 1], // the share of them that is gone altogether
    strakes: [9, 1, 40], // how many ran round each side
    planked: [0.45, 0, 1], // the share of those that still hold: the lower, the likelier
    wood: [[0xb4aea2, 0xa8a296, 0xc0b9ab]], // a colour, or a list of them
    mottled: [0.05, 0, 0.5],
    weed: [null], // the colour of what hangs on every third rib, if anything does
    bleached: [null], // the colour of the ribs' heads, where birds sit on them
    fallen: [4, 0, 200], // planks on the ground beside her
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
    stuff: ['wood'], // 'rock', where she has turned to stone
  },
  (into, own) => {
    const { long, stern, heel, sunk, broken, missing, planked, mottled, weed, bleached, fallen, detail, seed } = own,
      wide = own.wide ?? long * 0.26,
      deep = own.deep ?? wide * 0.58,
      thick = own.thick ?? 0.05 + long * 0.0042,
      chance = mulberry32(seed),
      ground = underOf(own, into),
      tones = [own.wood].flat(),
      tone = (color = pickR(chance, tones)) => C(color, mottled, chance),
      lines = shipLines({ L: long / 2, beam: wide / 2, draught: deep * 0.55, waist: deep * 0.15, rail: deep * 0.3, sheer: [deep * 0.22, deep * 0.16], rake: [0.12, 0.08], open: true, stern: stern === 'pointed' ? stern : undefined }), // prettier-ignore
      [sin, cos] = [Math.sin(heel), Math.cos(heel)],
      foot = ground(0, 0) + deep * 0.55 - sunk,
      // from her own lines, bow to -z, to where she lies: rolled about her keel, her bow to the front
      lies = ([x, y, z], side = 1) => {
        const [across, up] = [x * side, y + deep * 0.55];
        return [across * cos + up * sin, foot - deep * 0.55 + up * cos - across * sin, -z];
      },
      buried = ([x, y, z]) => y < ground(x, z) - DEEP,
      count = Math.max(3, Math.round((long * 0.92) / ((own.apart ?? 0.35 + long * 0.034) * [1, 1, 2][detail]))),
      steps = [8, 5, 3][detail],
      ribs = [];
    within(into, own.stuff, own, builder => {
      const sweep = (path, shape) => path.every(buried) || sweepTimber(builder, path, shape);
      // her keel, and her two posts in one run with it
      const post = z => Array.from({ length: steps }, (_, i) => lies(lines.frame(z, (i + 1) / steps))),
        spine = [
          ...post(-long / 2)
            .reverse()
            .slice(chance() < broken ? Math.ceil(steps * 0.4) : 0),
        ];
      for (let i = 0; i <= steps * 2; i++) spine.push(lies(lines.frame(lerp(-0.5, 0.5, i / (steps * 2)) * long, 0)));
      spine.push(...post(long / 2).slice(0, chance() < broken ? Math.ceil(steps * 0.6) : steps));
      sweepTimber(builder, spine, { breadth: thick * 1.7, depth: thick * 2, colour: tone() });
      for (let k = 0; k < count; k++) {
        const z = lerp(-0.46, 0.46, k / (count - 1)) * long;
        ribs.push(
          [-1, 1].map(side => {
            const gone = chance() < missing,
              off = chance() < broken * 1.6 ? lerp(0.25, 0.9, chance()) * (0.4 + broken) : 0.12 * broken * chance(),
              stands = gone ? 0 : clamp(1 - off, 0.12, 1),
              color = tone(weed !== null && k % 3 === 0 ? weed : undefined),
              strays = (chance() - 0.5) * thick * 2;
            if (gone) return { z, stands };
            const path = Array.from({ length: steps + 1 }, (_, i) =>
              lies(lines.frame(z + (strays * i) / steps, (i / steps) * stands), side),
            );
            // broken wood ends in a splinter, whole wood is cut square
            sweep(path, {
              breadth: off > 0.2 ? share => thick * (1 - 0.8 * clamp((share - 0.8) * 5, 0, 1)) : thick,
              depth: share => thick * (1.35 - 0.45 * share),
              side: [0, 0, 1],
              colour: color,
            });
            if (bleached !== null && detail < 2 && chance() < 0.6 && !buried(path.at(-1))) {
              const [x, y, at] = path.at(-1);
              sweepTimber(builder, [[x, y - thick * 0.2, at], [x, y + thick * 0.12, at]], { breadth: thick * 1.25, depth: thick * 1.2, colour: C(bleached, mottled, chance) }); // prettier-ignore
            }
            return { z, stands };
          }),
        );
      }
      // her strakes, in the lengths that still hold to a run of ribs
      const rows = Math.max(1, Math.round(own.strakes / [1, 1, 2][detail])),
        span = Math.max(1, Math.round(3 / [1, 1, 2][detail]));
      for (const side of [0, 1])
        for (let row = 1; row <= rows; row++) {
          const share = (row - 0.5) / rows,
            holds = clamp(planked + (0.5 - share) * HOLDS * 2 * Math.min(planked, 1 - planked) * 2, 0, 1);
          for (let from = 0; from < count - 1; ) {
            const to = Math.min(count - 1, from + span + Math.floor(chance() * span * 2)),
              kept = chance() < holds,
              color = tone(),
              path = [];
            for (let k = from; kept && k <= to; k++) {
              const { z, stands } = ribs[k][side],
                u = lines.uAt(z, lines.strakes(z)(share));
              if (u > stands) break;
              path.push(lies(lines.frame(z, u), side * 2 - 1));
            }
            const [a, b] = [0.08, -0.08].map(by => lies(lines.frame(ribs[from][side].z, clamp(share + by, 0, 1)), side * 2 - 1));
            if (path.length > 1)
              sweep(path, {
                breadth: ((deep + wide * 0.4) / rows) * 0.86,
                depth: thick * 0.36,
                side: [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
                colour: color,
              });
            from = to;
          }
        }
      for (let k = 0; k < fallen && detail < 2; k++) {
        const side = chance() < 0.5 ? -1 : 1,
          x = side * wide * lerp(0.35, 0.95, chance()),
          z = (chance() - 0.5) * long,
          half = long * lerp(0.05, 0.12, chance()),
          turn = (chance() - 0.5) * 1.6,
          ends = [-1, 1].map(end => [x + end * Math.sin(turn) * half, z + end * Math.cos(turn) * half]),
          path = ends.map(([px, pz]) => [px, ground(px, pz) + thick * 0.1 * chance(), pz]);
        sweepTimber(builder, path, { breadth: thick * 1.7, depth: thick * 0.4, colour: tone() });
      }
    });
    const lean = standAt(own, [Math.sin(heel) * deep * 0.5, ground(0, 0), 0], wide * 0.8, long * 0.94);
    return {
      hold: standAt(own, [Math.sin(heel) * deep * 0.3, ground(0, 0), 0], wide * 0.5, long * 0.7),
      solids: [{ ...lean, high: deep * cos }],
    };
  },
);

/** A wreck as a thing by name, for `defineKind` and `standThings`: `{ ...SHIP_BONES, usual: { long: 7 } }` is a boat's. */
export const SHIP_BONES = { title: 'Wreck of a ship', recipe: { bones: { part: shipBones } } };
