/**
 * Grows a whole tree of a species: its skeleton, wood and leaves, near and far from one form. Worker-safe.
 *
 * ```js
 * const { near, far } = growTree({ ...OAK, bole: { ...OAK.bole, height: 3.4 } }, 11);
 * ```
 *
 * @level whole
 * @need a tree of a species of my own, grown from its numbers
 * @module
 */

import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { BARKS } from './bark-atlas.js';
import { shapeParts } from './foliage.js';
import { C } from '../builder/primitives.js';
import { gathered, hangLeaves, hangSpire, lookOut } from './tree-crown.js';
import { boleNodes, crownLobes, forkNodes, growToLight, lightPoints, limbsOf, settle } from './tree-skeleton.js';
import { whorlNodes } from './tree-whorls.js';
import { rootFlare, rootLimbs, skinLimb, thinned } from './tree-wood.js';

const NEAR_SIDES = [
    [0.2, 20],
    [0.1, 13],
    [0.07, 11],
    [0.045, 8],
    [0.018, 5],
    [0, 3],
  ],
  // The wood of a tree seen from thirty metres and on: a twig thinner than this is less than two pixels wide there on the finest
  // screens, and stands among its own leaves.
  LIGHT_SIDES = [
    [0.2, 12],
    [0.1, 8],
    [0.045, 5],
    [0.018, 3],
  ],
  FAR_SIDES = [
    [0.2, 6],
    [0.08, 4],
    [0.045, 3],
  ];
const DISTANT = 2; // how much broader a distant tree's cards and their cells are than its far form's
const sidesFor = (table, radius) => table.find(([least]) => radius >= least)?.[1] ?? 0;

/**
 * A species' wood colour: earth-dark at its foot, paler where young wood has the light. `tint(x, y, z, out)`.
 *
 * @param {number} hex - sRGB.
 * @param {number} top - The tree's height.
 * @returns {Function} The tint.
 */
function woodTint(hex, top) {
  const c = C(hex);
  return (x, y, z, out) => {
    const k = lerp(0.72, 1.1, clamp(y / (top * 0.35), 0, 1));
    out[0] = c[0] * k;
    out[1] = c[1] * k;
    out[2] = c[2] * k;
  };
}

// A species' nodes and how many of them are its bare stem.
function skeleton(species, random) {
  const { bole, crown, shoots, whorls } = species,
    drawn = random() * TAU,
    leanWay = bole.way ?? drawn,
    lean = bole.lean * lerp(0.5, 1.2, random()),
    top = [Math.cos(leanWay) * lean, Math.sin(leanWay) * lean];
  if (whorls) {
    const nodes = whorlNodes(bole, whorls, shoots.step, random, top);
    return { nodes, bare: nodes.filter(node => node.stem).length - 2 }; // its very tip is green
  }
  const nodes = boleNodes({ height: bole.height, step: shoots.step, lean: top, wander: bole.wander, random });
  if (bole.fork) forkNodes(nodes, bole.fork, shoots.step, random);
  if (!crown) return { nodes, bare: nodes.length }; // a stump
  const bare = nodes.length,
    lobes = crownLobes(crown, random, top);
  growToLight(nodes, lightPoints(lobes, crown.light, random), { ...shoots, clear: bole.clear, random });
  return { nodes, bare };
}

/**
 * Grows one tree of a species: the same species and seed give the same tree. Even a sapling keeps its stem at every distance.
 * @param {object} species - The kind's numbers (tree-species.js): a tree of lobes (`crown`), of one leader (`whorls`), or
 *   a bare bole (neither).
 * @param {number} seed - The tree's own seed.
 * @param {object} [o]
 * @param {boolean} [o.crownOnly=false] - Only what grows above `species.bole.clear`: no roots, no foot, no stubs, for a crown set on a
 *   bole of the caller's own.
 * @param {boolean} [o.distant=false] - Also a third form, a fifth of the far one, for woods of thousands standing past a hundred metres.
 * @returns {{near: object, far: object, distant?: object, limbs: Array<object>, twigs: Array<object>}} The forms' parts, and what they were
 *   made from, for tests.
 */
export function growTree(species, seed, { crownOnly = false, distant = false } = {}) {
  const random = mulberry32(seed >>> 0),
    { bole, shoots, wood, leaf, far: farLeaf } = species,
    { nodes, bare } = skeleton(species, random);
  settle(nodes, shoots.sag ?? 0);
  const { axes } = limbsOf(nodes, wood),
    near = shapeParts(),
    far = shapeParts(),
    bark = woodTint(wood.colour, Math.max(...nodes.map(({ p }) => p[1]))),
    { swell, ways } = rootFlare(wood, random),
    young = wood.dark && woodTint(wood.dark, 1), // a birch is white only where its wood is old
    look = { tint: bark, bark: wood.bark, moss: wood.moss, start: random() },
    lightWood = leaf && shapeParts();
  axes.forEach((axis, k) => {
    if (axis.rank > 1 && axis.path.length < 3 && leaf) return; // a last shoot is drawn on its own spray
    // A nursery tree can be thinner than a mature tree’s twigs. Its stem still has to carry the crown.
    const stemSides = k ? 0 : 3,
      stout = Math.max(...axis.radii),
      sides = sidesFor(NEAR_SIDES, stout),
      few = sidesFor(FAR_SIDES, stout) || stemSides,
      flare = k || crownOnly ? undefined : swell,
      broken = { snapped: !k && !!bole.snapped },
      limb = !k && crownOnly ? aboveClear(axis, bole.clear) : axis,
      sapling = young && stout < wood.girth * 0.3 && { tint: young, bark: BARKS.bare },
      ringed = Math.min(clamp(stout * 4, 0.25, 0.5), bole.height / 6),
      light = sidesFor(LIGHT_SIDES, stout) || stemSides;
    if (stout >= (wood.least ?? 0))
      skinLimb(near, thinned(limb, stout < 0.02 ? 0.55 : ringed), {
        ...look,
        ...sapling,
        ...broken,
        sides: k ? sides : (wood.round ?? 24),
        swell: flare,
      });
    if (lightWood && light && stout >= (wood.least ?? 0))
      skinLimb(lightWood, thinned(limb, Math.min(clamp(stout * 8, 0.75, 1), bole.height / 5)), {
        ...look,
        ...sapling,
        ...broken,
        sides: light,
        swell: flare,
      });
    if (few && stout >= (wood.farLeast ?? 0)) skinLimb(far, thinned(limb, 1.2), { ...look, ...broken, sides: few, swell: flare });
  });
  if (!crownOnly) {
    for (const root of rootLimbs(wood, ways, random)) skinLimb(near, root, { ...look, sides: 9 });
    for (const stub of deadStubs(axes[0], wood, random)) skinLimb(near, stub, { ...look, sides: 7, snapped: true });
  }
  if (!leaf) return { near, far, limbs: axes, twigs: [] };
  const leafy = leafyTwigs(nodes, axes, leaf, bare);
  if (leaf.streamer) leafy.push(...streamers(leafy, leaf, random));
  const twigs = lookOut(leafy, leaf.thick);
  const wooden = near.l.length;
  hangLeaves(near, twigs, leaf, random);
  near.light = { wood: lightWood, kept: [[wooden, near.l.length]] };
  hangLeaves(far, gathered(twigs, farLeaf.cell), { ...leaf, ...farLeaf }, random);
  if (species.whorls) hangSpire(far, axes[0].path, 0.17, leaf, random);
  const forms = { near, far };
  if (distant) {
    forms.distant = shapeParts();
    skinLimb(forms.distant, thinned(axes[0], bole.height / 3), { ...look, sides: 4, swell });
    const { cell, card } = farLeaf,
      wide = Array.isArray(cell) ? cell.map(v => v * DISTANT) : cell * DISTANT;
    const boughs = gathered(twigs, wide);
    if (species.whorls) {
      const tall = axes[0].path.at(-1)[1];
      for (const bough of boughs) bough.full *= 1 - 0.5 * clamp(bough.p[1] / tall, 0, 1) ** 1.5; // no bough stands out past the spire
      hangSpire(forms.distant, axes[0].path, 0.3, leaf, random);
    }
    hangLeaves(forms.distant, boughs, { ...leaf, ...farLeaf, each: 1, card: card * DISTANT * 0.92 }, random);
  }
  for (const parts of Object.values(forms)) while (parts.b.length < parts.p.length) parts.b.push(0); // leaves wear no bark
  return { ...forms, limbs: axes, twigs };
}

// A bole from `clear` metres up.
function aboveClear(axis, clear) {
  const from = Math.max(
    0,
    axis.path.findIndex(p => p[1] >= clear),
  );
  return { ...axis, path: axis.path.slice(from), radii: axis.radii.slice(from) };
}

// The twigs that carry leaves: the last of every shoot, `leaf.along` nodes back from its end, each with the limb it grew on.
function leafyTwigs(nodes, axes, leaf, bare) {
  const top = leaf.young ? Math.max(...nodes.map(({ p }) => p[1])) : 0;
  const limbOf = new Int32Array(nodes.length),
    fromTip = new Int32Array(nodes.length),
    twigs = [];
  axes.forEach((axis, k) => axis.nodes.slice(axis.from ? 1 : 0).forEach(i => (limbOf[i] = axis.rank < 2 ? k : limbOf[axis.nodes[0]])));
  for (let i = nodes.length - 1; i > 0; i--) fromTip[nodes[i].parent] = Math.max(fromTip[nodes[i].parent], fromTip[i] + 1);
  for (let i = bare; i < nodes.length; i++) {
    if (fromTip[i] >= leaf.along) continue;
    const from = nodes[nodes[i].parent].p,
      { p } = nodes[i],
      length = Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) || 1;
    twigs.push({
      p,
      way: p.map((v, a) => (v - from[a]) / length),
      limb: limbOf[i],
      full: leaf.young ? clamp(0.4 + (top - p[1]) / leaf.young, 0.4, 1) : 1,
    });
  }
  return twigs;
}

// The long shoots that hang from a weeping tree's twigs, as leafy twigs one under another: they fall nearly straight, swing out a
// little from the crown and stop clear of the ground.
function streamers(twigs, { card, streamer: { chance, length, ground } }, random) {
  const made = [];
  for (const { p, limb } of twigs) {
    if (random() > chance) continue;
    const out = Math.hypot(p[0], p[2]) || 1,
      long = Math.min(lerp(length[0], length[1], random()), p[1] - ground);
    for (let run = card * 0.6; run < long; run += card * 0.62) {
      const swing = 0.16 * Math.sqrt(run);
      made.push({
        p: [p[0] + (p[0] / out) * swing + (random() - 0.5) * 0.08, p[1] - run, p[2] + (p[2] / out) * swing + (random() - 0.5) * 0.08],
        way: [0, -1, 0],
        limb,
        full: lerp(1, 0.7, run / long),
      });
    }
  }
  return made;
}

// Limbs the bole lost to shade: snapped stubs under the crown, no two alike.
function deadStubs(bole, { girth, stubs = 0 }, random) {
  const made = [];
  for (let k = 0; k < stubs; k++) {
    const place = lerp(0.35, 0.8, random()),
      { path, radii } = bole,
      i = clamp(Math.floor(place * path.length * 0.6), 1, path.length - 2),
      angle = random() * TAU,
      length = radii[i] + girth * lerp(0.3, 1.6, random()),
      stout = radii[i] * lerp(0.16, 0.34, random()),
      way = [Math.cos(angle), lerp(0.1, 0.7, random()), Math.sin(angle)];
    made.push({
      path: [0, 0.5, 1].map(t => path[i].map((v, a) => v + way[a] * length * t - (a === 1 ? 0.1 * t * t * length : 0))),
      radii: [stout, stout * 0.9, stout * 0.72],
      rank: 1,
      from: radii[i],
    });
  }
  return made;
}
