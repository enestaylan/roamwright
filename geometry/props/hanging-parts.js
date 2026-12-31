/**
 * What hangs and what flies: a cloth from its upper edge (a curtain, a banner, a tapestry, washing), a flag from its pole, and what they are
 * carried by: a rod, a pole with its yard, a frame of four posts. All of it is told how the wind takes it, so a cloth material moves it
 * (rendering/materials/cloth-material.js) and any other lets it hang still.
 *
 * ```js
 * import { flag, hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';
 *
 * const { hoist, yard } = pole(into, { high: 5, yard: 1.2 });
 * hanging(into, { at: yard.at, fits: yard, long: 2.4, hem: 'swallow', cloth: 0x5a2430, border: 0.08, figures: [{ shape: 'disc', wide: 0.6 }] });
 * flag(into, { at: hoist.at, long: 1.8, high: 1 });
 * ```
 *
 * @level part
 * @need a curtain, a banner, a flag or an awning's poles for a thing of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { CLOTH_HOLD, clothTag } from '../cloth/cloth-tags.js';
import { C } from '../builder/primitives.js';
import { clothSheet, sewnOn, threads } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { timber } from './timber.js';
import { turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const WOOD = 0x4e3c2a,
  CLOTH = 0x7a2f28,
  TRIM = 0xb08d4a,
  FOLD_WIDE = 0.21; // metres of cloth to a fold, where nothing says how many

// How much shorter a cloth is at a place across it, a share of its length from 0 to 1, by the cut of its hem.
const HEMS = {
  straight: () => 0,
  swallow: u => 1 - Math.abs(u - 0.5) * 2,
  pointed: u => Math.abs(u - 0.5) * 2,
  scalloped: (u, many) => 1 - Math.abs(Math.sin(u * many * Math.PI)),
  tongued: (u, many) => (Math.floor(u * many * 2) % 2 ? 1 : 0),
  ragged: (u, many, torn) => torn(u),
};

// A torn edge: long rents and short ones, never twice alike.
function tornEdge(chance) {
  const deep = Array.from({ length: 24 }, () => chance() ** 2.2);
  return u => {
    const at = clamp(u, 0, 1) * (deep.length - 1),
      i = Math.min(deep.length - 2, Math.floor(at));
    return lerp(deep[i], deep[i + 1], at - i);
  };
}

// What share of its breadth a cloth keeps that is pushed along its rod, `aside` from 0 to 1.
const pushedTo = aside => lerp(1, 0.16, aside);

/**
 * A cloth hung by its upper edge, along x, its front to +z. It falls in folds, gathered or drawn aside, its hem cut as it is told. Joints: `ends`,
 * its two upper corners, and `hem`, the middle of its lower edge.
 */
export const hanging = definePart(
  'hanging',
  {
    wide: [null, 0.02, 200, 'm'], // as wide as what it hangs on, if not said
    long: [1.6, 0.02, 100, 'm'], // how far down it reaches
    folds: [null, 0, 400], // how many; by its width, if not said
    deep: [0.05, 0, 1.5, 'm'], // how far they stand out and back
    drawn: [0, -1, 1], // how far it is drawn aside: under nought to the left as one looks at it, 0 not at all
    tied: [0.6, 0, 1], // how far down it is tied back, where it is drawn; 0 for one that is pushed along its rod and falls straight from there
    mirrored: [false], // drawn to the other side, as the fellow of a pair
    taper: [0, -2, 1], // how much narrower its hem is
    sag: [0, 0, 3, 'm'], // how far its upper edge hangs between the places it is held at
    held: [1, 1, 200], // between how many such places
    slips: [0, -1, 1], // how far one end has come off what held it, a share of its length: its left one under nought
    hem: ['straight'], // or 'swallow', 'pointed', 'scalloped', 'tongued', 'ragged'
    cut: [0.2, 0, 0.95], // how far that is cut into it, a share of its length
    tongues: [5, 1, 60], // how many scallops or tongues
    cloth: [CLOTH],
    dyes: [null], // colours of which each takes one by chance, in place of that: a line of washing
    lining: [null], // the colour of its back, if another
    stripes: [null], // colours it is woven in from side to side, in place of one
    bands: [null], // or from its top down
    border: [0, 0, 2, 'm'],
    trim: [TRIM], // the colour of the border and of the fringe
    fringe: [0, 0, 1, 'm'],
    figures: [null], // what is sewn on it: `[{ shape: 'star', wide: 0.5, at: [0.5, 0.4], color }]`, or an `outline` of your own in metres
    worn: [0.3, 0, 1], // how unevenly its dye has gone
    weight: [1, 0, 2], // how readily the wind takes it: 1 as linen, 0.3 as felt or a wet hide, 0 not at all
  },
  (into, own) => {
    const { fits, long, deep, drawn, tied, taper, sag, held, slips, hem, cut, tongues, border, fringe, worn, weight, detail, seed } = own,
      wide = own.wide ?? fits?.wide ?? 1.2,
      folds = own.folds ?? Math.max(1, Math.round(wide / FOLD_WIDE)),
      chance = mulberry32(seed),
      torn = tornEdge(chance),
      [turn, second, third] = [chance() * 6, chance() * 6, chance() * 6],
      shorter = HEMS[hem] ?? refused(hem),
      slack = fits?.slack ?? 0,
      aside = Math.abs(drawn),
      side = Math.sign(drawn) * (own.mirrored ? -1 : 1),
      // tied back it hangs from all its breadth, is caught in at the tie, and falls narrow from there
      narrow = v => (!aside ? 1 : tied ? lerp(1, 0.16, aside * sstep(0, tied, v)) + aside * 0.16 * sstep(tied, 1, v) : pushedTo(aside)),
      whole = hem === 'straight' ? 1 : 0.98 - cut, // the share of it above what its hem cuts away, where all that is woven or sewn on hangs true
      drop = (u, v) => long * (v - Math.max(0, v - whole) * ((cut * shorter(clamp(u, 0, 1), tongues, torn)) / (1 - whole || 1))),
      at = (u, v) => {
        const narrowed = narrow(v),
          full = 1 / Math.sqrt(narrowed),
          a = u * folds * Math.PI * 2 + turn,
          // folds of no one breadth, sharper where they are drawn together, slack at the hem
          wave = Math.sin(a + 0.9 * Math.sin(u * 7 + second)) + 0.35 * Math.sin(a * 0.5 + third + v * 0.8),
          out = deep * full * (0.45 + 0.55 * v) * wave * 0.75,
          x = ((u - 0.5) * (1 - taper * v) * narrowed + (side * (1 - narrowed)) / 2) * wide,
          bow = sag * Math.abs(Math.sin(u * held * Math.PI)) * (1 - 0.8 * v) + Math.abs(slips) * long * (slips > 0 ? u : 1 - u) ** 1.6;
        return [x, -drop(u, v) - bow - 0.012 * long * v * Math.sin(u * 5 + second), out];
      },
      dyed = C(own.dyes ? pickR(chance, own.dyes) : own.cloth),
      trim = C(own.trim),
      woven = own.stripes?.map(one => C(one)),
      banded = own.bands?.map(one => C(one)),
      fade = Array.from({ length: 5 }, () => chance() * 6),
      faded = (u, v) =>
        1 +
        worn * 0.16 * (Math.sin(u * 9 + fade[0] + v * 3) * Math.sin(v * 7 + fade[1]) + 0.6 * Math.sin(u * 23 + fade[2]) * v) -
        worn * 0.12 * v * v,
      hemmed = border / wide,
      foot = border / long,
      color = (u, v) => {
        if (border && (u < hemmed || u > 1 - hemmed || v > 1 - foot || v < foot)) return trim;
        return woven ? woven[Math.floor(u * woven.length)] : banded ? banded[Math.floor(v * banded.length)] : dyed;
      },
      finest = [aside && !tied ? 6 : 4, 2, 1][detail], // close folds are round ones
      columns = clamp(Math.round(folds * finest), detail ? 2 : 6, 240),
      tooth = hem === 'tongued' ? tongues * 2 : hem === 'scalloped' ? tongues * (detail ? 2 : 6) : hem === 'ragged' ? 23 : 0,
      across = threads(hem === 'straight' || detail > 1 ? columns : Math.max(columns, tooth, 8), [
        ...(border ? [hemmed, 1 - hemmed] : []),
        ...(woven ? woven.map((_, i) => i / woven.length) : []),
        ...(hem === 'swallow' || hem === 'pointed' ? [0.5] : []),
      ]),
      down = threads(clamp(Math.round((long / (aside && tied ? 0.2 : 0.45)) * [1, 0.6, 0.3][detail]), detail > 1 ? 1 : 3, 40), [
        ...(border ? [foot, 1 - foot] : []),
        ...(banded ? banded.map((_, i) => i / banded.length) : []),
        ...(aside && tied ? [tied] : []),
        whole,
      ]),
      tag = (u, v) => clothTag(CLOTH_HOLD.hung, drop(u, v) * weight, slack);
    within(into, 'cloth', own, builder => {
      clothSheet(builder, {
        across,
        down,
        at,
        color,
        tone: faded,
        lining: own.lining === null ? undefined : () => C(own.lining),
        tag,
        figures: sewnOn(own.figures, wide, long),
      });
      if (fringe && detail < 2)
        clothSheet(builder, {
          across: threads(Math.min(240, Math.round(wide / 0.035))),
          down: [0, 1],
          at: (u, v) => {
            const [x, y, z] = at(u, 1);
            return [x, y - v * fringe * (0.86 + 0.14 * Math.sin(u * 91)), z];
          },
          color: u => dim(trim, Math.floor(u * 400) % 2 ? 0.72 : 1.05),
          tag: (u, v) => clothTag(CLOTH_HOLD.hung, (drop(u, 1) + v * fringe) * weight, slack),
        });
    });
    return {
      ends: [-0.5, 0.5].map(end => standAt(own, [end * wide, 0, 0])),
      hem: standAt(own, at(0.5, 1), wide),
    };
  },
);
function refused(hem) {
  throw new Error(`No hem is called "${hem}". Take one of ${Object.keys(HEMS).join(', ')}.`);
}

/** A flag on its hoist, flown out along x from its joint, which is the hoist's upper end. The wind turns it round its pole. No joints. */
export const flag = definePart(
  'flag',
  {
    long: [1.6, 0.05, 40, 'm'], // from the pole to its fly
    high: [1, 0.03, 30, 'm'], // of its hoist
    taper: [0, 0, 1], // how much of its height it loses on the way: 1 a pennant's point
    tail: [0, 0, 0.9], // how far a swallow's tail is cut into its fly, a share of its length
    off: [0.05, 0, 1, 'm'], // how far its hoist stands off the middle of the pole
    cloth: [CLOTH],
    stripes: [null], // colours from its top down, in place of one
    border: [0, 0, 2, 'm'],
    trim: [TRIM],
    figures: [null], // as a hanging's, seen on both its sides
    worn: [0.3, 0, 1],
  },
  (into, own) => {
    const { long, high, taper, tail, off, border, worn, detail, seed } = own,
      chance = mulberry32(seed),
      fade = [chance() * 6, chance() * 6],
      dyed = C(own.cloth),
      trim = C(own.trim),
      woven = own.stripes?.map(one => C(one)),
      whole = tail ? Math.max(0, 0.94 - tail) : 1, // the share of it that the cut of its tail leaves as it was
      reach = (u, v) => (u - Math.max(0, u - whole) * (tail / (1 - whole || 1)) * (1 - Math.abs(v - 0.5) * 2)) * long,
      [side, foot] = [border / long, border / high],
      across = threads(clamp(Math.round((long / 0.22) * [1, 0.6, 0.3][detail]), detail > 1 ? 2 : 5, 40), [
        ...(border ? [1 - side] : []),
        whole,
      ]),
      down = threads(detail > 1 ? 1 : 4, [
        ...(border ? [foot, 1 - foot] : []),
        ...(woven ? woven.map((_, i) => i / woven.length) : []),
        ...(tail ? [0.5] : []),
      ]);
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across,
        down,
        at: (u, v) => [off + reach(u, v), -high * (v + (0.5 - v) * taper * u), 0],
        color: (u, v) => (border && (u > 1 - side || v < foot || v > 1 - foot) ? trim : woven ? woven[Math.floor(v * woven.length)] : dyed),
        tone: (u, v) => 1 + worn * 0.14 * Math.sin(u * 6 + fade[0]) * Math.sin(v * 5 + fade[1]) - worn * 0.1 * u * u,
        // each side's way back to the pole is read from its normal, a quarter turn from the fly
        tag: (u, v, face) => clothTag(face > 0 ? CLOTH_HOLD.flown : CLOTH_HOLD.flownBack, off + reach(u, v)),
        figures: sewnOn(own.figures, long, high).map(figure => ({ ...figure, both: true })),
      }),
    );
    return {};
  },
);

const pointed = { knob: [[0, 1], [0.5, 1.25], [1.15, 2], [1.25, 2.9], [0.8, 3.8], [0, 4.1]], spike: [[0, 1], [0.7, 1.3], [1.5, 2.2], [1.1, 4], [0, 9]], none: [[0, 1], [0, 1.001]] }; // prettier-ignore

/**
 * A pole planted in the ground, and a yard across it for a banner. Joints: `top`; `hoist`, where a flag is flown from; `yard`, the middle of the
 * yard's front, as wide as it is.
 */
export const pole = definePart(
  'pole',
  {
    high: [4, 0.2, 60, 'm'],
    thick: [0.07, 0.005, 2, 'm'],
    narrows: [0.75, 0.05, 1], // how thick it still is at its top, a share of that
    sunk: [0.4, 0, 10, 'm'],
    lean: [0, -1.5, 1.5, 'radians'], // to its side
    yard: [0, 0, 20, 'm'], // how long the yard is, 0 for none
    under: [0.12, 0, 5, 'm'], // how far under its top that hangs
    finial: ['knob'], // or 'spike', 'none'
    wood: [WOOD],
    metal: [null], // the colour of its finial; as the pole, if not said
  },
  (into, own) => {
    const { high, thick, narrows, sunk, lean, yard, under, finial, wood, metal, detail } = own,
      sides = sidesFor(thick, detail),
      top = [Math.sin(lean) * high, Math.cos(lean) * high, 0],
      along = up => top.map(value => (value * up) / high),
      color = C(wood),
      front = (thick * narrows) / 2 + Math.max(0.012, thick * 0.3);
    within(into, 'wood', own, builder => {
      const foot = along(-sunk);
      limb(builder, [foot, along(high * 0.5), top], { thick, tip: narrows, sides, chance: mulberry32(own.seed) }, color);
      if (yard) {
        const [x, y] = along(high - under);
        timber(
          builder,
          [x - yard / 2, y, front],
          [x + yard / 2, y, front],
          { wide: thick * 0.6, thick: thick * 0.6, ease: thick * 0.17 },
          dim(color, 0.92),
        );
      }
    });
    if (finial !== 'none')
      within(into, metal === null ? 'wood' : 'iron', own, builder => {
        const outline = (pointed[finial] ?? pointed.knob).map(([r, y]) => [
          (r * thick * narrows) / 2 + (y > 1 && r ? 0.004 : 0),
          (y - 1) * thick * 0.5,
        ]);
        const before = builder.M;
        builder.M = standAt({ at: before }, top).at;
        turned(builder, outline, { sides }, metal === null ? dim(color, 1.1) : C(metal));
        builder.M = before;
      });
    const [x, y] = along(high - under);
    return {
      top: standAt(own, top),
      hoist: standAt(own, along(high - under * 0.5)),
      yard: standAt(own, [x, y - thick * 0.3, front + 0.004], yard * 0.94),
    };
  },
);

/**
 * Two poles for a line, a net or a hide to hang between, along x. Joints: `tops`, the two of them, the left one first, turned towards each
 * other; `rail`, the middle under the rail that joins them, where there is one, as wide as it is; `across`, the same on top of it, for what is
 * laid over it.
 */
export const polePair = definePart(
  'polePair',
  {
    wide: [4, 0.2, 100, 'm'], // from one to the other
    high: [2.1, 0.2, 30, 'm'],
    thick: [0.075, 0.005, 1, 'm'],
    sunk: [0.4, 0, 6, 'm'],
    splay: [0.05, -1, 1, 'radians'], // how far each leans out, against the pull of the line
    rail: [false], // a rail laid across their tops
    over: [0.15, 0, 3, 'm'], // how far that reaches beyond them
    wood: [WOOD],
  },
  (into, own) => {
    const { wide, high, thick, sunk, splay, rail, over, wood, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(wood),
      sides = sidesFor(thick, detail),
      out = Math.sin(splay),
      stick = (builder, from, to, across, tip) => {
        const middle = from.map((value, k) => (value + to[k]) / 2 + (chance() - 0.5) * across * 0.5);
        limb(builder, [from, middle, to], { thick: across, tip, sides, chance }, dim(color, 0.9 + 0.2 * chance()));
      };
    within(into, 'wood', own, builder => {
      for (const side of [-1, 1])
        stick(
          builder,
          [side * (wide / 2 - sunk * out), -sunk, 0],
          [side * (wide / 2 + high * out), high * Math.cos(splay), 0],
          thick * (0.9 + 0.2 * chance()),
          0.8,
        );
      if (rail) {
        const [x, y] = [wide / 2 + high * out + over, high * Math.cos(splay) - thick * 0.4];
        stick(builder, [-x, y, thick * 0.75], [x, y, thick * 0.75], thick * 0.85, 0.75);
      }
    });
    const top = high * Math.cos(splay);
    return {
      tops: [-1, 1].map(side => standAt(own, [side * (wide / 2 + (high - 0.06) * out), top - 0.06, 0])),
      rail: standAt(own, [0, top - thick * 0.85, thick * 0.75], wide * 0.97),
      across: standAt(own, [0, top - thick * 0.05, thick * 0.75], wide * 0.97),
    };
  },
);

/** Pegs in a row along a wall, on a board or driven into the wall itself. Joints: `pegs`, the place on each that a cloak hangs from. */
export const pegs = definePart(
  'pegs',
  {
    count: [4, 1, 60],
    apart: [0.3, 0.05, 3, 'm'],
    out: [0.12, 0.02, 1, 'm'],
    thick: [0.035, 0.005, 0.3, 'm'],
    board: [true],
    wood: [WOOD],
  },
  (into, own) => {
    const { count, apart, out, thick, board, wood, detail } = own,
      color = C(wood),
      place = i => (i - (count - 1) / 2) * apart;
    within(into, 'wood', own, builder => {
      const [half, ease] = [((count - 1) * apart) / 2 + 0.12, detail ? 0 : 0.004];
      if (board) timber(builder, [-half, 0, 0.012], [half, 0, 0.012], { wide: 0.024, thick: thick * 2.6, ease }, dim(color, 0.9));
      for (let i = 0; i < count; i++)
        timber(builder, [place(i), 0, 0], [place(i), out * 0.22, out], { wide: thick, thick, ease: detail ? 0 : thick * 0.28 }, color);
    });
    return { pegs: Array.from({ length: count }, (_, i) => standAt(own, [place(i), out * 0.16, out * 0.72 + 0.01])) };
  },
);

/** A rod for a curtain or a tapestry, along x, held off the wall by brackets, with rings on it. Its joint is on the wall. Joints: `rod`, under its middle; `halves`, the same of each half, for a pair of curtains. */
export const curtainRod = definePart(
  'curtainRod',
  {
    wide: [1.6, 0.1, 60, 'm'],
    out: [0.08, 0, 2, 'm'], // how far it stands off the wall, 0 for no brackets
    thick: [0.03, 0.004, 0.4, 'm'],
    over: [0.1, 0, 2, 'm'], // how far it reaches beyond the cloth on each side
    rings: [null, 0, 200], // one to every hand's breadth or so, if not said
    drawn: [0, -1, 1], // how far a pair on it is pushed to its two ends, as they are told: its rings go with them
    metal: [0x3d3832],
  },
  (into, own) => {
    const { wide, out, thick, over, drawn, metal, detail } = own,
      rings = detail ? 0 : (own.rings ?? Math.round(wide / 0.16)),
      color = C(metal),
      end = wide / 2 + over;
    within(into, 'iron', own, builder => {
      const stave = (from, to, across, tone = 1) =>
        timber(
          builder,
          from,
          to,
          {
            wide: across,
            thick: across,
            ease: Math.min(across * 0.29, 0.0015 + Math.abs(to[0] - from[0]) * 0.1 + Math.abs(to[2] - from[2])),
          },
          dim(color, tone),
        );
      stave([-end, 0, out], [end, 0, out], thick);
      for (const side of [-1, 1]) {
        stave([side * (end - 0.004), 0, out], [side * (end + thick * 1.1), 0, out], thick * 1.7, 1.1);
        if (out) stave([side * (wide / 2 + over * 0.5), 0, 0], [side * (wide / 2 + over * 0.5), 0, out], thick * 0.7, 0.9);
      }
      for (let i = 0; i < rings; i++) {
        const even = ((i + 0.5) / rings - 0.5) * wide,
          x = Math.sign(even) * (wide / 2 - (wide / 2 - Math.abs(even)) * pushedTo(Math.abs(drawn)));
        stave([x - 0.004, -thick * 0.1, out], [x + 0.004, -thick * 0.1, out], thick * 1.5, 1.2);
      }
    });
    const under = (x, across) => standAt(own, [x, -thick * 0.75, out], across);
    return { rod: under(0, wide), halves: [-1, 1].map(side => under((side * wide) / 4, wide / 2)) };
  },
);

/**
 * Four posts and the rails between them, to stretch a canvas over: the lower side to +z. Joint: `top`, the middle of its rails, with how wide,
 * how deep and how much higher behind (`rise`) it is, as an awning takes them.
 */
export const postFrame = definePart(
  'postFrame',
  {
    wide: [2.6, 0.2, 60, 'm'],
    deep: [2.2, 0.2, 60, 'm'],
    high: [2.2, 0.2, 20, 'm'], // in front
    rise: [0, -5, 5, 'm'], // how much higher it is behind
    thick: [0.08, 0.01, 1, 'm'],
    sunk: [0.15, 0, 6, 'm'],
    posts: ['all'], // or 'front': its back is held by a wall
    wood: [WOOD],
  },
  (into, own) => {
    const { wide, deep, high, rise, thick, sunk, posts, wood, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(wood),
      [x, z] = [wide / 2, deep / 2],
      sags = 0.05; // how far the edge of what is stretched over it hangs between its corners
    within(into, 'wood', own, builder => {
      const beam = (from, to, across) =>
        timber(
          builder,
          from,
          to,
          { wide: across, thick: across, ease: detail ? 0 : across * 0.2, seed: 1 + chance() * 90 },
          dim(color, 0.88 + 0.24 * chance()),
        );
      for (const sx of [-1, 1])
        for (const sz of posts === 'front' ? [1] : [-1, 1])
          beam([sx * x, -sunk, sz * z], [sx * x, high + (sz < 0 ? rise : 0), sz * z], thick);
      for (const sz of posts === 'front' ? [1] : [-1, 1]) {
        const y = high + (sz < 0 ? rise : 0) - thick * 0.5;
        beam([-x - thick, y, sz * z], [x + thick, y, sz * z], thick * 0.8);
      }
      for (const sx of [-1, 1]) beam([sx * x, high + rise - thick * 1.4, -z], [sx * x, high - thick * 1.4, z], thick * 0.7);
    });
    return { top: Object.assign(standAt(own, [0, high + thick * 0.3 + sags, 0], wide, deep), { rise }) };
  },
);
