/**
 * The carpentry of a building and its yard: a frame of posts, rails and braces on a wall, single posts and beams, boards laid side by side as a
 * floor, a wall or a roof, struts and ladders, whole or with boards gone, and broken wood in a heap. Each stands on its joint, its front to +z, and is built into a house's site
 * (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { boarding, timberFrame } from 'roamwright/geometry/towns/woodwork-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * boarding(into, { stands: true, wide: 4, long: 2.4, count: 12, missing: 0.1, wood: 0x6b5236 }); // a wall of planks, some gone
 * timberFrame(into, { ahead: 0.15, posts: [-2, 2], high: 2.6, rails: [0.3, 2.3], braces: [[-2, 0.3, 2, 2.3]] });
 * boarding(into, { up: 2.6, wide: 4.2, long: 3, count: 9 }); // and its roof
 * ```
 *
 * @level part
 * @need a frame of posts and braces, boards for a wall, a floor or a lean-to, a ladder, a wreck's splinters
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { buildPoleScaffold } from '../props/prop-scaffold.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // from one stick to the next, so that they lie all round
const WOOD = { wood: [null], vary: [0, 0, 1], stuff: ['wood'] };

/** One upright timber. Its joints: `top`, `solids` when solid, and `treads` when its square top is walked on. */
export const post = placedPart(
  'post',
  {
    wide: [0.2, 0.01, 200, 'm'],
    deep: [null, 0.01, 200, 'm'], // null, as `wide`
    high: [2.6, 0.01, 200, 'm'],
    sunk: [0, 0, 60, 'm'],
    round: [false],
    tapered: [false], // a round one that narrows as it rises, to three fifths
    ...WOOD,
    solid: [false],
    walked: [false], // whether the square top carries a walker
  },
  (into, own) => {
    const { wide, high, sunk } = own,
      deep = own.deep ?? wide,
      color = shaded(woodOf(into, own.wood), own.vary, mulberry32(own.seed)),
      shape = own.tapered ? into.shapes.taper : own.round ? into.shapes.cyl : into.shapes.box;
    inFrame(into, own, () => into[own.stuff].add(shape, color, TRS(0, -sunk, 0, wide, high + sunk, deep)));
    const top = uprightJoint(own, [0, high, 0], { wide, deep });
    return {
      top,
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [],
      treads: own.walked && !own.round && !own.tapered ? [top] : [],
    };
  },
);

/** A strut, a rafter or a pole from one point to another, both `[x, y, z]` metres from its joint; mirrored where it is the other of a pair. */
export const strut = placedPart(
  'strut',
  {
    from: [[0, 0, 0]],
    to: [[0, 1, 1]],
    thick: [0.15, 0.005, 10, 'm'],
    round: [false],
    tapered: [false], // a round one that narrows towards `to`
    ...WOOD,
  },
  (into, own) => {
    const { side, thick } = own,
      [a, b] = [own.from, own.to].map(([x, y, z]) => [x * side, y, z]),
      { taper, cyl6, box } = into.shapes,
      color = shaded(woodOf(into, own.wood), own.vary, mulberry32(own.seed));
    inFrame(into, own, () => stick(into[own.stuff], a, b, thick, color, own.tapered ? taper : own.round ? cyl6 : box));
    return { end: uprightJoint(own, b) };
  },
);

/**
 * A frame on the face of a wall: `posts` at so many metres across, `rails` at so many up, `braces` as `[across, up, across, up]` from end to end. It may
 * stand by itself, without a wall behind it. Its joint: `top`.
 */
export const timberFrame = placedPart(
  'timberFrame',
  {
    posts: [[]],
    rails: [[]],
    braces: [[]],
    high: [3, 0.1, 100, 'm'], // its posts
    sunk: [0, 0, 60, 'm'],
    wide: [null, 0.1, 400, 'm'], // its rails; null, from the first post to the last
    post: [0.2, 0.01, 6, 'm'],
    rail: [0.16, 0.01, 6, 'm'],
    brace: [0.1, 0.005, 6, 'm'],
    out: [0.2, 0.01, 6, 'm'], // how thick it is, half of it before the joint
    ...WOOD,
  },
  (into, own) => {
    const { posts, high, sunk, rail, brace, out } = own,
      wood = woodOf(into, own.wood),
      chance = mulberry32(own.seed),
      builder = into[own.stuff],
      first = Math.min(...posts, 0),
      wide = own.wide ?? Math.max(...posts, 0) - first + own.post,
      middle = own.wide === null && posts.length ? first + (wide - own.post) / 2 : 0,
      tone = () => shaded(wood, own.vary, chance);
    inFrame(into, own, () => {
      for (const x of posts) builder.box(x, -sunk, 0, own.post, high + sunk, out, tone());
      for (const up of own.rails) builder.box(middle, up, 0, wide, rail, out * 1.1, tone());
      for (const [x, y, a, b] of own.braces) stick(builder, [x, y, 0], [a, b, 0], brace, tone(), into.shapes.box);
    });
    return { top: uprightJoint(own, [middle, high, 0], { wide, deep: out }) };
  },
);

/** A fence of posts and rails along x, its middle over the joint, for a pen or a yard: its posts lean a little and are not all as high. */
export const railFence = placedPart(
  'railFence',
  {
    long: [8, 0.3, 2000, 'm'],
    high: [1.25, 0.2, 20, 'm'],
    apart: [2.4, 0.2, 40, 'm'], // from one post to the next, at most
    ups: [[0.48, 1.03]], // how high each rail is
    post: [0.14, 0.01, 4, 'm'],
    rail: [0.1, 0.01, 4, 'm'],
    uneven: [0.1, 0, 4, 'm'], // how far a post may lean aside, or be higher or lower than told
    sunk: [0.1, 0, 10, 'm'],
    round: [true],
    knob: [0, 0, 4, 'm'], // a ball on each post, so far across; 0 for none
    railWood: [null], // null, the posts'
    ...WOOD,
    vary: [0.1, 0, 1],
    follows: [false], // with `onGround`: whether each post stands on the ground under it, and the rails go up and down with them
    solid: [true],
  },
  (into, own) => {
    const { long, high, post, uneven, sunk, vary } = own,
      wood = woodOf(into, own.wood),
      railWood = own.railWood === null ? wood : woodOf(into, own.railWood),
      chance = mulberry32(own.seed),
      shape = own.round ? into.shapes.cyl : into.shapes.box,
      count = Math.max(1, Math.ceil(long / own.apart)),
      groundAt = own.follows ? groundUnder(into, own) : () => 0,
      feet = Array.from({ length: count + 1 }, (_, i) => {
        const x = (i / count - 0.5) * (long - post);
        return [x, groundAt(x, 0)];
      }),
      // from post to post over ground that falls, in one length over level ground
      runs = own.follows
        ? feet.slice(1).map((foot, i) => [feet[i], foot])
        : [
            [
              [-long / 2, 0],
              [long / 2, 0],
            ],
          ];
    inFrame(into, own, () => {
      for (const [x, y] of feet) {
        const head = [x + (chance() - 0.5) * uneven, y + high + (chance() - 0.5) * uneven, 0],
          tone = shaded(wood, vary, chance);
        stick(into[own.stuff], [x, y - sunk, 0], head, post, tone, shape);
        if (own.knob) into[own.stuff].add(into.shapes.sph, tone, TRS(...head, own.knob, own.knob, own.knob));
      }
      for (const up of own.ups)
        for (const [[x0, y0], [x1, y1]] of runs)
          stick(into[own.stuff], [x0, y0 + up, 0], [x1, y1 + up, 0], own.rail, shaded(railWood, vary, chance), shape);
    });
    return { solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: long, deep: Math.max(0.2, post) })] : [] };
  },
);

/**
 * Boards side by side across `wide`, each `long`: flat, as a floor, a deck or a lid, their middle on the joint; or upright (`stands`), as a wall or a
 * door of planks, their foot on it; laid of stone (`stuff`) they are the slabs of a path. Each has a tone of its own, and may be a little longer than
 * the next, askew, or gone. With `round` they are poles or reeds. Its joints: `top` and, where one walks on it, `treads`.
 */
export const boarding = placedPart(
  'boarding',
  {
    wide: [2, 0.05, 400, 'm'], // across all of them
    long: [2, 0.05, 400, 'm'], // each
    count: [null, 1, 2000], // null, boards of about 0.25 m
    thick: [0.09, 0.005, 4, 'm'],
    seam: [0.01, -0.2, 2, 'm'],
    stands: [false],
    round: [false], // poles or reeds in place of boards, as thick as they are wide apart
    uneven: [0, 0, 20, 'm'], // how much longer one may be than the next
    flush: [false], // whether their near ends lie in line all the same, as where the far ones are broken off
    walked: [false], // whether it carries a visitor
    slopes: [0, -20, 20, 'm'], // how much higher the last lies than the first
    leans: [0, -3, 3, 'rad'], // each board tipped along its length
    askew: [0, 0, 1, 'rad'],
    missing: [0, 0, 1],
    gone: [null], // which are, by their number from the left
    ...WOOD,
    vary: [0.13, 0, 1],
  },
  (into, own) => {
    const { wide, long, thick, seam, stands, uneven, flush, slopes, askew } = own,
      count = own.count ?? Math.max(1, Math.round(wide / 0.25)),
      each = wide / count,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      builder = into[own.stuff],
      apart = own.walked && uneven > 0, // each board carries as far as it goes
      treads = own.walked && !apart ? [uprightJoint(own, [0, thick, 0], { wide, deep: long })] : [];
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const isGone = chance() < own.missing || own.gone?.includes(i),
          color = shaded(wood, own.vary, chance),
          more = uneven * chance(),
          twist = (chance() - 0.5) * 2 * askew,
          x = (i + 0.5) * each - wide / 2,
          y = count > 1 ? (slopes * i) / (count - 1) : 0,
          z = flush ? more / 2 : 0;
        if (isGone) continue;
        if (apart) treads.push(uprightJoint(own, [x, y + thick, z], { wide: each, deep: long + more }));
        if (own.round) {
          const pole = each - seam,
            tall = long + more,
            [at, pitch] = stands ? [y, own.leans] : [y + pole / 2, own.leans + Math.PI / 2];
          builder.add(into.shapes.cyl6, color, TRS(x, at, stands ? 0 : z - tall / 2, pole, tall, pole, stands ? 0 : twist, pitch));
        } else if (stands) builder.box(x, y, 0, each - seam, long + more, thick, color, 0, own.leans, twist);
        else builder.box(x, y, z, each - seam, thick, long + more, color, twist, own.leans);
      }
    });
    return { top: uprightJoint(own, [0, stands ? long : thick, 0], { wide, deep: stands ? thick : long }), treads };
  },
);

/** A ladder from its foot at the joint to a point `reach` ahead of it and `high` over it, with those rungs in it that are left. */
export const ladder = placedPart(
  'ladder',
  {
    high: [5, 0.5, 60, 'm'],
    reach: [1, -30, 30, 'm'], // how far ahead of its foot its head leans
    wide: [0.58, 0.2, 3, 'm'], // from stile to stile
    thick: [0.09, 0.01, 1, 'm'],
    step: [0.29, 0.1, 2, 'm'], // from rung to rung, up
    round: [false], // of bars, as one of bronze is
    rung: [null, 0.005, 1, 'm'], // how thick a rung is; null, as its stiles nearly
    gone: [null], // of every so many, the ones that are: `[3, 1]`, the second of each three; `[3, 1, 2]`, all but the third
    ...WOOD,
    vary: [0.12, 0, 1],
  },
  (into, own) => {
    const { high, reach, wide, thick, step, gone } = own,
      wood = woodOf(into, own.wood),
      chance = mulberry32(own.seed),
      rung = own.rung ?? thick * 0.9,
      shape = own.round ? into.shapes.cyl6 : into.shapes.box,
      builder = into[own.stuff];
    inFrame(into, own, () => {
      for (const side of [-1, 1]) stick(builder, [(side * wide) / 2, 0, 0], [(side * wide) / 2, high, reach], thick, wood, shape);
      for (let i = 1; i * step < high - 0.1; i++) {
        const color = shaded(wood, own.vary, chance);
        if (gone && gone.indexOf(i % gone[0], 1) > 0) continue;
        const ahead = (reach * i * step) / high,
          half = wide / 2 + thick * 0.7;
        if (own.round) stick(builder, [-half, i * step, ahead], [half, i * step, ahead], rung, color, shape);
        else builder.box(0, i * step - rung / 2, ahead, half * 2, rung, rung * 1.05, color);
      }
    });
    return { head: uprightJoint(own, [0, high, reach], { wide }) };
  },
);

/**
 * A mason's scaffold along a wall or by itself: two rows of poles and a deck of planks on each level, with braces between the outer poles, from
 * one deck to the next, and a rail along the outer edge where it is told how high. Its joint: `top`, on its highest deck.
 */
export const poleScaffold = placedPart(
  'poleScaffold',
  {
    long: [null, 0.5, 400, 'm'], // null, as long as what it stands on, or 8 m
    deep: [2, 0.4, 20, 'm'],
    high: [6, 0.5, 200, 'm'], // its poles
    uneven: [1, 0, 20, 'm'], // how much higher one may be than the next
    bays: [4, 1, 400],
    levels: [2, 1, 60],
    rise: [2.4, 0.5, 20, 'm'], // from one deck to the next
    pole: [0.12, 0.02, 2, 'm'],
    deck: [0.12, 0.02, 2, 'm'], // how thick
    inset: [0.6, 0, 20, 'm'], // of the first and last poles from its ends
    braced: [false],
    rail: [0, 0, 4, 'm'], // how high over each deck, 0 for none
    planks: [0x6a5440],
    wood: [null], // its poles, braces and rails
    stuff: ['wood'],
    solid: [false],
  },
  (into, own) => {
    const { deep, high, bays, levels, rise, pole, deck, inset, braced, rail } = own,
      long = own.long ?? own.fits?.wide ?? 8,
      builder = into[own.stuff],
      wood = woodOf(into, own.wood),
      outer = deep / 2 - pole,
      bay = (long - 2 * inset) / bays;
    inFrame(into, own, () => {
      buildPoleScaffold(builder, {
        length: long,
        depth: deep,
        bays,
        poleInset: inset,
        poleHeight: high,
        poleSpread: own.uneven,
        poleDiameter: pole,
        levels,
        deckSpacing: rise,
        deckThickness: deck,
        poleColor: own.wood ?? 0x5a4632,
        plankColor: own.planks,
        random: mulberry32(own.seed),
        shapes: into.shapes,
      });
      for (let level = 0; level < levels; level++) {
        const up = level * rise;
        for (let i = 0; braced && i < bays; i++) {
          const from = -long / 2 + inset + (i + ((i + level) % 2)) * bay,
            to = -long / 2 + inset + (i + 1 - ((i + level) % 2)) * bay;
          stick(builder, [from, up, outer], [to, up + rise, outer], pole * 0.75, wood, into.shapes.box);
        }
        if (rail) into.wood.box(0, up + rise + rail, outer, long, pole / 2, pole / 2, wood);
      }
    });
    return {
      top: uprightJoint(own, [0, levels * rise + deck, 0], { wide: long, deep }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: long, deep })] : [],
    };
  },
);

/**
 * A roof of one slope over a shed, a byre or a lean-to: high at the back and low at the front, with boards closing it at the back and stepped up its
 * sides. It takes its size from the walls it stands on. Its joint: `top`, the middle of its slope.
 */
export const penRoof = placedPart(
  'penRoof',
  {
    wide: [null, 0.3, 400, 'm'],
    deep: [null, 0.3, 400, 'm'],
    rise: [0.95, 0.05, 60, 'm'], // how much higher its back is
    over: [0.4, 0, 10, 'm'], // how far it stands out all round
    thick: [0.24, 0.02, 4, 'm'],
    boards: [6, 1, 200], // up each side
    roof: [null],
    wood: [null],
    stuff: ['roof'],
  },
  (into, own) => {
    const { fits, rise, over, thick, boards } = own,
      wide = own.wide ?? fits?.wide ?? 4,
      deep = own.deep ?? fits?.deep ?? wide,
      wood = woodOf(into, own.wood),
      roof = own.roof === null ? (into.house.rc ?? wood) : paint(into, own.roof),
      slope = Math.atan2(rise, deep),
      each = deep / boards;
    inFrame(into, own, () => {
      for (const side of [-1, 1])
        for (let i = 0; i < boards; i++)
          into.wood.box(side * (wide / 2 - 0.08), 0, (i + 0.5) * each - deep / 2, 0.16, rise * (1 - (i + 0.5) / boards), each, wood);
      into.wood.box(0, 0, 0.08 - deep / 2, wide - 0.16, rise, 0.15, wood);
      into[own.stuff].add(
        into.shapes.box,
        roof,
        TRS(0, rise / 2 - 0.02, 0, wide + 2 * over, thick, (deep + 2 * over) / Math.cos(slope), 0, slope),
      );
    });
    return { top: uprightJoint(own, [0, rise / 2 + thick, 0], { wide, deep }) };
  },
);

/**
 * Broken wood lying anyhow: the splinters of a wrecked cart, a fallen fence, drift on a beach, brushwood for a fire; or, kept from its middle by `hollow`
 * and laid along it, a great bird's nest.
 */
export const stickHeap = placedPart(
  'stickHeap',
  {
    wide: [1.4, 0.05, 100, 'm'],
    deep: [null, 0.05, 100, 'm'], // null, as `wide`
    high: [0.2, 0, 20, 'm'], // how high the last lies
    count: [14, 1, 2000],
    long: [1.2, 0.05, 40, 'm'], // the longest
    broad: [0.12, 0.005, 4, 'm'],
    thick: [0.07, 0.005, 4, 'm'],
    hollow: [0, 0, 1], // the share of its breadth about the middle that is left free
    tipped: [0, 0, 1.5, 'rad'], // how far a piece may lie out of the level
    ...WOOD,
    vary: [0.16, 0, 1],
    solid: [false],
  },
  (into, own) => {
    const { wide, high, count, hollow } = own,
      deep = own.deep ?? wide,
      wood = woodOf(into, own.wood),
      chance = mulberry32(own.seed);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const angle = ((i + 0.6 * chance()) * GOLDEN) % (Math.PI * 2),
          off = (hollow + (1 - hollow) * Math.sqrt(chance())) / 2,
          along = hollow ? angle + (chance() - 0.5) * 0.5 : chance() * Math.PI,
          long = own.long * (0.45 + 0.55 * chance());
        into[own.stuff].box(
          Math.sin(angle) * off * wide,
          (high * i) / count,
          Math.cos(angle) * off * deep,
          long,
          own.thick,
          own.broad,
          shaded(wood, own.vary, chance),
          along,
          ...(own.tipped ? [(chance() - 0.5) * 2 * own.tipped, (chance() - 0.5) * 2 * own.tipped] : []),
        );
      }
    });
    return { solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [] };
  },
);
