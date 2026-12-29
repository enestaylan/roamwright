/**
 * What a laboratory has beside its benches and cases: the shelf for reagents that stands along a bench, its taps for gas and water, the cabinet whose air is drawn
 * off behind a sliding pane, a rack of glass tubes, and the shower one steps under when something was spilt. A frame of square legs with sockets in its apron
 * bears the top of a bench for experiments. All but the frame, the shower and the cabinet stand on a top.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { drawnCabinet, serviceShelf } from 'roamwright/geometry/props/lab-parts.js';
 *
 * serviceShelf(new GeometryBuilder(), { wide: 3, tiers: 2 }); // over the middle of a bench 3 m long
 * drawnCabinet(new GeometryBuilder(), { wide: 1.2, open: 0.6, duct: 0 }); // its pane pushed up more than half way
 * ```
 *
 * @level part
 * @need a fume cupboard, a reagent shelf, the legs of a bench with sockets, gas taps, a rack of test tubes, an emergency shower
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, OVER, standAt, UNDER, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { turned, turnedAt } from './turned.js';

const WHITE = 0xdfe2e0,
  STONEWARE = 0x3a3d40, // the dark, glazed top acids do not eat
  DARK = 0x26282a,
  GLASS = 0xcfdcdc,
  GREEN = 0x2f8a57,
  BROWN = 0x4a2f22,
  WARM_WHITE = 0xfff4e0,
  JETS = [0xd9b52c, 0x3f8f4e, 0x3f6fae], // gas, water and air by the colours their levers have
  INKS = [0x7a3f8f, 0x2f7fb0, 0xc2572e, 0x4f9a4a, 0xd0b13a];

/**
 * A shelf in tiers that stands along a bench on posts, open from both sides, a rail along each edge so that nothing slides off, over a duct with sockets.
 * Its joint is on the bench's top. Joints: `tiers`, each shelf's upper face from the lowest up, and `duct`, the top of what the sockets are in.
 */
export const serviceShelf = definePart(
  'serviceShelf',
  {
    wide: [null, 0.3, 20, 'm'], // as wide as what it stands on, if not said
    deep: [0.3, 0.05, 2, 'm'],
    off: [0, -2, 2, 'm'], // how far before its joint its middle stands: at the back edge of a bench, half its depth
    high: [0.72, 0.1, 3, 'm'], // to the uppermost shelf
    tiers: [2, 1, 8],
    every: [1.5, 0.3, 6, 'm'], // from post to post, at most
    lip: [0.05, 0, 0.4, 'm'], // how high the rail stands over a shelf, 0 for none
    duct: [0.12, 0, 0.5, 'm'], // how high the case with the sockets is, 0 for none
    sockets: [2, 0, 12], // on each side of it between two posts
    shelf: [WHITE],
    color: [STEEL], // of posts, rails and duct
  },
  (into, given) => {
    const own = given.off ? { ...given, at: standAt(given, [0, 0, given.off]).at } : given,
      { fits, deep, high, tiers, every, lip, duct, sockets, shelf, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.5,
      bays = Math.max(1, Math.ceil(wide / every)),
      [x, z] = [wide / 2, deep / 2],
      from = duct + (high - duct) / tiers,
      heights = Array.from({ length: tiers }, (_, i) => from + (i * (high - duct)) / tiers),
      posts = Array.from({ length: bays + 1 }, (_, i) => -x + 0.025 + (i / bays) * (wide - 0.05));
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      for (const at of posts) casing([at - 0.015, 0, -0.03], [at + 0.015, high - 0.02, 0.03], { against: [...UNDER, ...OVER] });
      if (duct) casing([-x, 0, -z * 0.5], [x, duct, z * 0.5], { against: UNDER, tone: 1.05 });
      if (lip && detail < 2)
        for (const y of heights)
          for (const s of [-1, 1]) {
            tube([[-x, y + lip, s * (z - 0.008)], [x, y + lip, s * (z - 0.008)]], { thick: 0.01 }); // prettier-ignore
            if (!detail) for (const at of posts) tube([[at, y, s * (z - 0.008)], [at, y + lip, s * (z - 0.008)]], { thick: 0.008, sunk: true }); // prettier-ignore
          }
    });
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, shelf);
      for (const y of heights) casing([-x, y - 0.02, -z], [x, y, z]);
      if (duct && !detail)
        for (let bay = 0; bay < bays; bay++)
          for (let i = 0; i < sockets; i++) {
            const at = -x + ((bay + (i + 0.5) / sockets) / bays) * wide;
            for (const s of [-1, 1]) {
              const face = s * z * 0.5;
              casing([at - 0.04, duct * 0.2, Math.min(face, face + s * 0.006)], [at + 0.04, duct * 0.85, Math.max(face, face + s * 0.006)]);
            }
          }
    });
    return {
      tiers: heights.map((y, i) => standAt(own, [0, y, 0], wide - 0.06, deep - 0.04, { high: (heights[i + 1] ?? y + 0.5) - y - 0.03 })),
      duct: standAt(own, [0, duct, 0], wide, z),
    };
  },
);

/**
 * Taps for gas, water or air on the top of a bench: a row of short pillars, each with a ribbed nozzle and a lever whose colour says what comes out. Joints: `jets`,
 * the mouth of each.
 */
export const serviceTaps = definePart(
  'serviceTaps',
  {
    jets: [JETS], // the colour of each one's lever, from the left
    apart: [0.09, 0.03, 2, 'm'],
    high: [0.13, 0.03, 1, 'm'],
    both: [false], // a nozzle to the back too, for whoever stands there
    color: [STEEL],
  },
  (into, own) => {
    const { jets, apart, high, both, color, detail } = own,
      places = jets.map((_, i) => (i - (jets.length - 1) / 2) * apart),
      ways = both ? [1, -1] : [1],
      reach = high * 0.6;
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color);
      for (const at of places) {
        turnedAt(builder, [at, 0, 0], [[0, 0], [high * 0.17, 0], [high * 0.17, high * 0.05], [high * 0.08, high * 0.1], [high * 0.08, high * 0.85], [high * 0.05, high], [0, high]], { sides: detail ? 5 : 10 }, C(color)); // prettier-ignore
        for (const s of ways) tube([[at, high * 0.8, 0], [at, high * 0.8, s * reach * 0.6], [at, high * 0.72, s * reach]], { thick: high * 0.08, bend: high * 0.1 }); // prettier-ignore
      }
    });
    if (detail < 2)
      within(into, 'polished', own, builder => {
        for (const [i, at] of places.entries())
          for (const s of ways) metalBench(builder, own, jets[i]).casing([at - high * 0.05, high * 0.86, Math.min(0, s * reach * 0.62)], [at + high * 0.05, high * 0.95, Math.max(0, s * reach * 0.62)]); // prettier-ignore
      });
    return {
      jets: places.flatMap(at =>
        ways.map(s => standAt(own, [at, high * 0.72, s * reach], undefined, undefined, { turn: s < 0 ? Math.PI : 0 })),
      ),
    };
  },
);

/**
 * A cabinet over a bench whose air is drawn off: closed at its sides, a pane before it that slides up, a lamp in its head and a duct to the ceiling. A fume cupboard;
 * without a duct a clean bench or a spray booth. Its joint is where its own floor lies. Joints: `floor` (within, `high` as far as the lamp), `pane` (the middle of its
 * lower edge, for a hand), `duct` and `flame`, its lamp.
 */
export const drawnCabinet = definePart(
  'drawnCabinet',
  {
    wide: [null, 0.4, 8, 'm'],
    deep: [null, 0.3, 3, 'm'],
    high: [1.45, 0.4, 4, 'm'],
    wall: [0.07, 0.01, 0.4, 'm'], // how thick its sides are
    head: [0.24, 0.02, 0.6], // the share of its height that is closed over the pane
    open: [0.3, 0, 1], // how far the pane is pushed up
    duct: [0.5, 0, 6, 'm'], // how far that goes up from the middle of its top; 0 for none
    round: [0.25, 0.05, 1, 'm'], // the duct, through it
    lit: [true],
    glow: [WARM_WHITE],
    color: [WHITE],
    lining: [0xeef0ee],
    floor: [STONEWARE],
    glass: [GLASS],
    metal: [STEEL], // of the pane's frame and the duct
  },
  (into, own) => {
    const { fits, high, wall, head, open, duct, round, lit, glow, color, lining, floor, glass, metal, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.5,
      deep = own.deep ?? fits?.deep ?? 0.8,
      [x, z, slab] = [wide / 2, deep / 2, 0.025],
      brow = high * (1 - head),
      sash = brow - slab, // how high the pane is
      low = slab + open * (sash - 0.12),
      inner = x - wall;
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, color),
        { casing: lined } = metalBench(builder, { ...own, seed: own.seed + 3 }, lining);
      metalBench(builder, own, floor).casing([-x, 0, -z], [x, slab, z], { against: UNDER });
      for (const s of [-1, 1]) casing([Math.min(s * x, s * inner), slab, -z], [Math.max(s * x, s * inner), high, z], { against: UNDER });
      casing([-inner, brow, -z + 0.02], [inner, high, z], { tone: 1.02 });
      lined([-inner, slab, -z], [inner, brow, -z + 0.02], { against: BEHIND });
      // a board stands off the back, and the air goes out under and over it
      if (!detail) lined([-inner + 0.02, slab + 0.07, -z + 0.06], [inner - 0.02, brow - 0.1, -z + 0.07], { tone: 0.95 });
      if (detail < 2)
        for (const [at, shade] of [[0.12, DARK], [0.2, GREEN]]) metalBench(builder, own, shade).casing([x - at - 0.03, high * (1 - head * 0.6), z], [x - at + 0.03, high * (1 - head * 0.6) + 0.03, z + 0.006]); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal),
        [front, back] = [z - 0.012, z - 0.034];
      casing([-inner, low, back], [inner, low + 0.03, front]);
      if (!detail) {
        for (const s of [-1, 1])
          casing([Math.min(s * inner, s * (inner - 0.025)), low + 0.03, back], [Math.max(s * inner, s * (inner - 0.025)), brow, front]);
        tube([[-inner * 0.6, low + 0.016, front + 0.02], [inner * 0.6, low + 0.016, front + 0.02]], { thick: 0.012 }); // prettier-ignore
      }
      if (duct) turnedAt(builder, [0, high, -z * 0.2], [[round * 0.62, 0], [round * 0.62, 0.02], [round / 2, 0.03], [round / 2, duct]], { sides: [16, 10, 6][detail] }, C(metal)); // prettier-ignore
    });
    within(into, 'clear', own, builder =>
      metalBench(builder, { ...own, detail: 2 }, glass).casing([-inner, low + 0.03, z - 0.026], [inner, brow, z - 0.02], { against: OVER }),
    );
    const lampY = brow - 0.035;
    if (lit) within(into, 'glow', own, builder => metalBench(builder, { ...own, detail: 2 }, glow).casing([-inner * 0.7, lampY, -0.04], [inner * 0.7, lampY + 0.03, 0.04])); // prettier-ignore
    return {
      floor: standAt(own, [0, slab, -0.03], inner * 2 - 0.06, deep - 0.2, { high: sash - 0.1 }),
      pane: standAt(own, [0, low + 0.016, z]),
      duct: standAt(own, [0, high + duct, -z * 0.2], round, round),
      flame: lit ? standAt(own, [0, lampY - 0.02, 0]) : undefined,
    };
  },
);

/** A rack with rows of glass tubes in it, some of them filled. Joints: `tubes`, the mouth of each, row by row. */
export const tubeRack = definePart(
  'tubeRack',
  {
    across: [6, 1, 40],
    rows: [2, 1, 20],
    tube: [0.016, 0.004, 0.2, 'm'], // through each one
    long: [0.13, 0.02, 1, 'm'],
    empty: [0.25, 0, 1], // how many hold nothing
    inks: [INKS],
    of: ['polished'], // the rack: 'wood' for one of long ago
    color: [0x4a7fb0],
    glass: [GLASS],
  },
  (into, own) => {
    const { across, rows, tube, long, empty, inks, of, color, glass, detail } = own,
      apart = tube * 1.6,
      [x, z] = [(across * apart) / 2 + tube * 0.4, (rows * apart) / 2 + tube * 0.2],
      high = long * 0.72,
      thick = tube * 0.3,
      places = Array.from({ length: across * rows }, (_, i) => [((i % across) - (across - 1) / 2) * apart, (Math.floor(i / across) - (rows - 1) / 2) * apart]); // prettier-ignore
    let chance;
    within(into, of, own, builder => {
      const bench = metalBench(builder, own, color);
      ({ chance } = bench);
      for (const y of [0, high * 0.55, high - thick]) bench.casing([-x, y, -z], [x, y + thick, z]);
      for (const s of [-1, 1]) bench.casing([Math.min(s * x, s * (x + thick)), 0, -z], [Math.max(s * x, s * (x + thick)), high, z]);
    });
    const round = { sides: detail ? 4 : 8 },
      filled = places.map(() => (chance() < empty ? 0 : 0.25 + 0.5 * chance())),
      half = tube / 2;
    if (detail < 2) {
      within(into, 'clear', own, builder => {
        for (const [px, pz] of places) turnedAt(builder, [px, thick, pz], [[0, 0], [half * 0.7, half * 0.3], [half, half], [half, long - 0.003], [half * 1.15, long]], round, C(glass)); // prettier-ignore
      });
      within(into, 'cloth', own, builder => {
        for (const [i, [px, pz]] of places.entries())
          if (filled[i])
            turnedAt(builder, [px, thick + half * 0.2, pz], [[0, 0], [half * 0.75, half * 0.5], [half * 0.85, long * filled[i]], [0, long * filled[i]]], round, C(inks[Math.floor(chance() * inks.length)])); // prettier-ignore
      });
    }
    return { tubes: places.map(([px, pz]) => standAt(own, [px, thick + long, pz], tube, tube)) };
  },
);

/**
 * The frame of a bench for experiments: four square legs, an apron between them under the top, and sockets in it along both long sides. What lies on it may
 * be of any stuff. Joints: `top` and `feet`.
 */
export const socketFrame = definePart(
  'socketFrame',
  {
    wide: [1.8, 0.4, 6, 'm'],
    deep: [0.75, 0.3, 3, 'm'],
    high: [0.9, 0.3, 1.6, 'm'], // to the top of what lies on it
    thick: [0.03, 0, 0.2, 'm'], // of what lies on it
    leg: [0.06, 0.02, 0.2, 'm'], // across one
    apron: [0.14, 0.05, 0.4, 'm'], // how high it is
    inset: [0.02, 0, 0.4, 'm'], // how far in from the edge of the top the frame stands
    sockets: [2, 0, 12], // along each long side
    of: ['iron'],
    color: [BROWN],
    panel: [null], // the apron's own colour, where it is of another than the legs
    plate: [WHITE], // of the sockets
  },
  (into, own) => {
    const { wide, deep, high, thick, leg, apron, inset, sockets, of, color, panel, plate, detail } = own,
      [x, z, under] = [wide / 2 - inset, deep / 2 - inset, high - thick],
      face = z - 0.006, // the apron lies a little behind the legs
      size = Math.min(0.08, apron * 0.62),
      feet = [-1, 1].flatMap(s => [-1, 1].map(t => [s * (x - leg / 2), 0, t * (z - leg / 2)]));
    if (leg >= Math.min(x, z)) throw new Error(`socketFrame: legs ${leg} m across leave nothing between them.`);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const [px, , pz] of feet) casing([px - leg / 2, 0, pz - leg / 2], [px + leg / 2, under, pz + leg / 2], { against: UNDER });
      const { casing: board } = panel === null ? { casing } : metalBench(builder, own, panel);
      for (const s of [-1, 1]) {
        board([leg - x, under - apron, Math.min(s * face, s * (face - 0.022))], [x - leg, under, Math.max(s * face, s * (face - 0.022))]);
        board([Math.min(s * x, s * (x - 0.022)), under - apron, leg - z], [Math.max(s * x, s * (x - 0.022)), under, z - leg]);
      }
    });
    if (sockets && detail < 2)
      within(into, 'polished', own, builder => {
        const { casing } = metalBench(builder, own, plate),
          dark = metalBench(builder, { ...own, detail: 2 }, DARK).casing,
          y = under - apron / 2;
        for (let i = 0; i < sockets; i++)
          for (const s of [-1, 1]) {
            const at = ((i + 0.5) / sockets - 0.5) * 2 * (x - leg),
              [near, far] = [face, face + 0.005].map(v => s * v);
            casing([at - size / 2, y - size / 2, Math.min(near, far)], [at + size / 2, y + size / 2, Math.max(near, far)]);
            if (detail) continue;
            const hole = s * (face + 0.0056);
            dark([at - size * 0.24, y - size * 0.24, Math.min(far, hole)], [at + size * 0.24, y + size * 0.24, Math.max(far, hole)]);
          }
      });
    return { top: standAt(own, [0, under, 0], wide, deep), feet: feet.map(place => standAt(own, place)) };
  },
);

/**
 * A shower to be stepped under at once: a pipe that comes up out of the floor, a wide head on its arm and a bar to pull; halfway up a bowl with two jets for the
 * eyes. Either may be left out, and what is left is a shower on a beach or a font to wash at. Joints: `head`, `bowl` and `pull`.
 */
export const drenchShower = definePart(
  'drenchShower',
  {
    high: [2.25, 0.6, 4, 'm'], // to its arm
    reach: [0.55, 0.1, 2, 'm'],
    head: [0.24, 0, 1, 'm'], // through it; 0 for none
    bowl: [0.3, 0, 1, 'm'], // likewise
    bowlAt: [0.95, 0.2, 2, 'm'],
    pull: [true],
    pipe: [0.034, 0.01, 0.2, 'm'],
    color: [GREEN],
    metal: [STEEL],
  },
  (into, own) => {
    const { high, reach, head, bowl, bowlAt, pull, pipe, color, metal, detail } = own,
      round = { sides: [18, 10, 6][detail] },
      tall = head ? high : bowlAt - 0.02,
      out = bowl / 2 + 0.07;
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color),
        bright = metalBench(builder, own, metal);
      turned(builder, [[0, 0], [pipe * 2.6, 0], [pipe * 2.6, 0.012], [pipe * 0.8, 0.02]], round, C(color)); // prettier-ignore
      tube(head ? [[0, 0, 0], [0, tall, 0], [0, tall, reach], [0, tall - 0.08, reach]] : [[0, 0, 0], [0, tall, 0], [0, tall, out]], { thick: pipe, bend: 0.07 }); // prettier-ignore
      if (head) turnedAt(builder, [0, tall - 0.15, reach], [[0, 0.004], [head / 2, 0], [head / 2, 0.012], [head * 0.2, 0.06], [pipe * 0.7, 0.09]], round, C(metal)); // prettier-ignore
      if (bowl) {
        if (head)
          tube(
            [
              [0, bowlAt - 0.02, 0],
              [0, bowlAt - 0.02, out],
            ],
            { thick: pipe },
          );
        const half = bowl / 2;
        turnedAt(builder, [0, bowlAt - bowl * 0.3, out], [[0, 0], [half * 0.3, 0], [half * 0.8, bowl * 0.12], [half, bowl * 0.3], [half * 0.94, bowl * 0.3], [half * 0.72, bowl * 0.14], [0, bowl * 0.05]], round, C(metal)); // prettier-ignore
        if (!detail) for (const s of [-1, 1]) turnedAt(builder, [s * half * 0.4, bowlAt - bowl * 0.24, out], [[half * 0.07, 0], [half * 0.07, bowl * 0.3], [half * 0.16, bowl * 0.34], [half * 0.16, bowl * 0.42], [0, bowl * 0.42]], { sides: 8 }, C(DARK)); // prettier-ignore
      }
      if (head && pull) {
        const [px, foot] = [0.16, tall - 0.62];
        bright.tube([[0, tall, reach * 0.55], [px, tall, reach * 0.55], [px, foot + 0.1, reach * 0.55]], { thick: 0.01 }); // prettier-ignore
        bright.tube([[px, foot + 0.1, reach * 0.55], [px - 0.08, foot, reach * 0.55], [px + 0.08, foot, reach * 0.55]], { thick: 0.01, closed: true }); // prettier-ignore
      }
    });
    return {
      head: head ? standAt(own, [0, tall - 0.15, reach], head, head) : undefined,
      bowl: bowl ? standAt(own, [0, bowlAt, out], bowl, bowl) : undefined,
      pull: head && pull ? standAt(own, [0.16, tall - 0.62, reach * 0.55]) : undefined,
    };
  },
);
