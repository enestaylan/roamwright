/**
 * What a ship's people rig up for themselves: a wide basket about a mast for a lookout, higher or broader than any crow's nest she was built
 * with, and a long sweep over her stern to steer her by. Neither asks for a hull of the engine's: each stands wherever it is put, so that a
 * tree, a tower or a raft can have one.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { lookoutBasket, sternSweep } from 'roamwright/geometry/ships/ship-lookout.js';
 *
 * const into = new GeometryBuilder();
 * lookoutBasket(into, { at: standing(0, 17, 0), wide: 2.6 }); // its floor seventeen metres up
 * sternSweep(into, { from: [0, 3.4, 8], to: [0, -0.8, 13] }); // from the helmsman's hands to under the water
 * ```
 *
 * @level part
 * @need a lookout's basket on a mast, a tower or a tree; a steering sweep over the stern of a ship, a boat or a raft
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { joinersBench, standAt, within } from '../props/craft.js';
import { dim } from '../../math/numbers/color.js';
import { C } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';

const OAK = 0x7f6244,
  IRON = 0x453d34;

/**
 * A basket round a mast: a floor of planks cut to a ring, stanchions with hoops round them, and struts from its rim down to the mast. Its floor
 * is on the joint. Joint: `floor`, where one stands.
 */
export const lookoutBasket = definePart(
  'lookoutBasket',
  {
    wide: [2.2, 0.4, 20, 'm'], // across its hoops
    high: [1.05, 0.1, 5, 'm'], // from the floor to the upper hoop
    mast: [0.3, 0, 10, 'm'], // across what it goes round there; 0 for a floor without a hole
    posts: [14, 3, 200],
    hoops: [[0.42, 1]], // where its hoops are, as shares of its height
    struts: [4, 0, 60],
    drop: [1.7, 0, 20, 'm'], // how far under the floor the struts meet the mast
    thick: [0.055, 0.01, 1, 'm'], // of a stanchion
    wear: [0.6, 0, 1],
    wood: [OAK],
  },
  (into, own) => {
    const { wide, high, posts, hoops, struts, drop, thick, wood, detail } = own,
      round = wide / 2,
      hole = own.mast / 2;
    within(into, 'wood', own, builder => {
      const { board, chance } = joinersBench(builder, own, wood),
        plank = detail ? wide / 4 : 0.2,
        count = Math.ceil((wide + 0.12) / plank),
        rim = round + 0.06,
        on = (a, y, out = round) => [out * Math.sin(a), y, out * Math.cos(a)];
      // the floor: planks side by side, each as long as the ring is there, parted where the mast goes through
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * plank,
          half = Math.sqrt(Math.max(0, rim * rim - x * x));
        if (half < 0.12) continue;
        const laid = { wide: plank - 0.008, thick: 0.05 },
          gap = Math.abs(x) < hole + plank / 2 ? hole + 0.02 : 0;
        for (const [from, to] of gap
          ? [
              [-half, -gap],
              [gap, half],
            ]
          : [[-half, half]])
          board([x, -0.025, from + 0.02 * chance()], [x, -0.025, to - 0.02 * chance()], laid.wide, laid.thick);
      }
      for (const side of [-1, 1])
        board([-round * 0.94, -0.1, side * (hole + 0.1)], [round * 0.94, -0.1, side * (hole + 0.1)], 0.1, 0.1, { tone: 0.8 }); // the bearers under it
      for (let i = 0; i < posts; i++) {
        const a = (i * TAU) / posts,
          next = a + TAU / posts;
        board(on(a, -0.05), on(a, high + 0.03), thick, thick, { across: on(a, 0, 1), tone: 0.94 });
        for (const share of hoops) board(on(a, high * share), on(next, high * share), thick * 0.8, thick * 0.7, { across: [0, 1, 0] });
      }
      for (let i = 0; i < struts; i++) {
        const a = ((i + 0.5) * TAU) / struts;
        board(on(a, -0.1, round * 0.96), on(a, -drop, hole * 0.9), thick * 1.5, thick * 1.5, { across: on(a + TAU / 4, 0, 1), tone: 0.82 });
      }
    });
    return { floor: standAt(own, [0, 0, 0], wide - 2 * thick, wide - 2 * thick, { high }) };
  },
);

/**
 * A long oar over the stern that she is steered by, from the hands at `from` to the tip of its blade at `to`, in an iron crutch. Joints: `grip`
 * and `crutch`.
 */
export const sternSweep = definePart(
  'sternSweep',
  {
    from: [[0, 3, 0]], // `[x, y, z]` metres, the end one holds
    to: [[0, -0.8, 6]],
    thick: [0.12, 0.02, 1, 'm'], // of its loom
    blade: [1.9, 0, 12, 'm'], // how long its blade is
    broad: [0.46, 0.02, 4, 'm'],
    rests: [0.3, 0, 1], // how far along it lies in its crutch, a share
    under: [0.7, 0, 10, 'm'], // how far down the crutch reaches to what it is made fast on; 0 for none
    wear: [0.6, 0, 1],
    wood: [OAK],
    iron: [IRON],
  },
  (into, own) => {
    const { from, to, thick, blade, broad, rests, under, detail } = own,
      long = Math.hypot(...to.map((v, k) => v - from[k])),
      way = to.map((v, k) => (v - from[k]) / long),
      at = metres => from.map((v, k) => v + way[k] * metres),
      level = Math.hypot(way[0], way[2]) || 1,
      beside = [way[2] / level, 0, -way[0] / level], // level, across it
      up = [way[1] * beside[2], way[2] * beside[0] - way[0] * beside[2], -way[1] * beside[0]], // square to it: the breadth of the blade stands
      seat = at(long * rests),
      neck = long - blade;
    within(into, 'wood', own, builder => {
      sweepTube(builder, [at(0), at(0.5), at(long * rests), at(neck), at(long - 0.05)], {
        sides: detail ? 5 : 10,
        radius: u => (thick / 2) * (u < 0.02 ? 0.62 : u < 0.2 ? 0.74 : 1.08 - 0.3 * u),
        color: C(own.wood),
      });
    });
    if (blade) {
      // one leaf, narrow at the neck: its breadth stands upright, so that it bites when it is swung aside
      const leaf = new Matrix4()
          .makeBasis(new Vector3(...up), new Vector3(...beside).negate(), new Vector3(...way))
          .setPosition(...at(neck)),
        half = broad / 2;
      within(into, 'wood', { ...own, at: own.at ? own.at.clone().multiply(leaf) : leaf }, builder => {
        const { flat } = joinersBench(builder, own, own.wood);
        flat([[thick * 0.5, 0], [half * 0.86, blade * 0.24], [half, blade * 0.6], [half * 0.88, blade], [-half * 0.88, blade], [-half, blade * 0.6], [-half * 0.86, blade * 0.24], [-thick * 0.5, 0]].reverse(), -thick * 0.2, thick * 0.2); // prettier-ignore
      });
    }
    if (under)
      within(into, 'iron', own, builder => {
        const iron = C(own.iron),
          out = thick * 0.72;
        // two cheeks of iron and the bar that joins them under the loom
        for (const side of [-1, 1]) {
          const cheek = y => [seat[0] + beside[0] * out * side, seat[1] + y, seat[2] + beside[2] * out * side];
          sweepTube(builder, [cheek(thick * 0.95), cheek(0), cheek(-thick), [seat[0], seat[1] - thick * 1.5, seat[2]]], {
            sides: 6,
            radius: 0.028,
            color: iron,
          });
        }
        sweepTube(builder, [[seat[0], seat[1] - thick * 1.4, seat[2]], [seat[0], seat[1] - under, seat[2]]], { sides: 8, radius: 0.045, color: dim(iron, 0.9) }); // prettier-ignore
      });
    return { grip: standAt(own, from), crutch: standAt(own, seat) };
  },
);
