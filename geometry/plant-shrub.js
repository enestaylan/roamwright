// A shrub grown from one root, from a form of plain numbers: woody stems that bend and fork, leaves at nodes along every twig,
// upright shoots and dry stalks, and a far version of a few lobes of leaf over the same outline. Also the small stem helpers the
// kit's trees share. Worker-safe.
import { clamp, lerp, TAU } from '../math/scalar.js';
import { C, TRS } from './primitives.js';
import { addLeafSpray, addLimb, shapeParts } from './foliage.js';
import { addLeafCards } from './leaf-cards.js';

/** A point moved from `at` along `way` by `distance` metres. */
export const moved = (at, way, distance) => at.map((value, i) => value + way[i] * distance),
  /** The point `part` (0..1) of the way from `from` to `to`. */
  between = (from, to, part) => from.map((value, i) => value + (to[i] - value) * part),
  /** The unit direction of `heading` round the upright and `tilt` from it, both in radians. */
  direction = (heading, tilt) => [Math.sin(heading) * Math.sin(tilt), Math.cos(tilt), Math.cos(heading) * Math.sin(tilt)],
  /** A twig's line `way`, turned a little towards the sky by `lift`. */
  lifted = (way, lift) => [way[0], way[1] + lift, way[2]];
const dimmed = (tint, share) => (x, y, z, out) => {
  tint(x, y, z, out);
  out[0] *= share;
  out[1] *= share;
  out[2] *= share;
};

/**
 * The shrub grower bound to a world's hash and the kit's tints.
 * @param {object} o
 * @param {Function} o.hash - A seeded integer hash (`createHash`), which picks and shades each leaf's green.
 * @param {Function} o.barkTint - The kit's bark tint (`createPlantTints`).
 * @returns {{shrubParts: Function}} `shrubParts(form, random)`: a shrub of `form` grown from the stream `random`, as
 *   `{ near, far }` sets of parts for `partsGeometry` (the form's fields are listed above the function).
 */
export function createShrubs({ hash: hash2, barkTint }) {
  // ════════════════════════════════════════════════════════════════════════
  //  A shrub grown from one root: what the brush of a cover, a thorn bush of dry hills and a ruin's scrub are made of. Its stems
  //  rise out of one root crown, bend and fork three times over from low down, and upright shoots leave them towards the light.
  //  Every twig carries a few leaves at each of several nodes along its outer length, standing out from it as a shoot's leaves
  //  do, so that near at hand it is woody below and leafy from a third of the way up, every leaf on a twig and none radiating
  //  from a bare point; its far version is the same outline in a few lobes of leaf.
  // ════════════════════════════════════════════════════════════════════════
  const ROOT_UNDER = 0.04, // metres the root crown stands under the ground, so that a slope never shows its foot
    ROOT_TOP = 0.05, // how high the root crown rises before its stems part
    STEM_BENDS_AT = 0.55, // how far along its length a stem bends
    LOW_FORK_LEAVES_AT = 0.6, // how far up a stem's lower length its first fork leaves it
    HIGH_FORK_LEAVES_AT = 0.45, // and how far up its upper length its third fork leaves it
    UPRIGHT = 1.45, // the most a stem or fork may lean from upright, in radians
    SHOOT_LEAN = 0.55, // the most one of the upright shoots leans from upright, in radians
    FAR_LOBE_SPANS = 2.6, // a far shrub's lobe of leaf, as a multiple of the leaf: it stands for a spray's leaves spread in depth
    FAR_LOBE_GROWS = 1.14, // and this much larger still, so that the shrub's outline holds where one version gives way to the other
    FAR_LOBE_BRIGHTENS = 1.2, // and this much brighter: a spray's leaves turn their faces to the light, where a lobe is shaded round
    FAR_LOBE_CARD = 0.6; // a far lobe's leaf cards, as a share of the lobe across: a few to a lobe

  // The stems of a shrub grown from a count rather than laid out for it: [heading, length in metres, lean from upright in radians],
  // each to its own side of the root, a golden angle (2.399) from the last, and of its own length and lean.
  function stemPlan(count, random, lengths, leans) {
    const stems = [];
    for (let i = 0; i < count; i++)
      stems.push([i * 2.399 + random() * 0.4, lerp(lengths[0], lengths[1], random()), lerp(leans[0], leans[1], random())]);
    return stems;
  }

  // The colour of a leaf by where it stands on a shrub: one of its `greens`, a different one from spray to spray; darker low down
  // and within the crown than at its sunlit tips and its outer edge. `height` is how high the shrub rises and `reach` how far its
  // crown spreads from its middle, in metres.
  function shrubLeafTint(greens, height, reach) {
    const palette = greens.map(hex => C(hex));
    return (x, y, z, out) => {
      const green = palette[(hash2(Math.round(x * 23), Math.round(z * 29) + Math.round(y * 19), 64) * palette.length) | 0],
        up = clamp(y / height, 0, 1),
        edge = clamp(Math.hypot(x, z) / reach, 0, 1),
        shade = (0.72 + 0.4 * up) * (0.84 + 0.2 * edge) * (0.9 + 0.2 * hash2(Math.round(x * 41), Math.round(z * 43), 65));
      out[0] = green[0] * shade;
      out[1] = green[1] * shade;
      out[2] = green[2] * shade;
    };
  }

  // A shrub of `form` grown from the stream `random`: { near, far }, each a set of parts for partsGeometry. The form says:
  //   stems     the stems as [heading, length, lean] (a clump every copy of a cover shares), or a count to
  //             grow them from `lengths` and `leans` (each [least, most])
  //   root      the root crown's radius in metres;  wood  the sides of a stem (3 or 4)
  //   leaf      the long leaf of a node, in metres;  leaves  the leaves at a node of a twig;  splay  the narrowest angle a
  //             leaf makes with its twig, in radians (a right angle: a flat fan square to the twig; about 1: leaves standing out
  //             from it, as a shoot's do)
  //   cluster   further nodes of leaf gathered round each fork's end, where a shoot's leaves grow thickest
  //   crown     upright shoots rising from the stems towards the light, leaf at two nodes along each
  //   heart     nodes of leaf in shade low on the stems, which the upper ones part to show
  //   bark, greens, straw   the wood, the leaves, and the dead wood and dry stalks (all sRGB)
  //   dead      how many of the last stems stand bare and bleached;  stalks  dry stalks rising from the root
  //   far       the lobes of its far version
  function shrubParts(form, random) {
    const near = shapeParts(),
      far = shapeParts(),
      stems = Array.isArray(form.stems) ? form.stems : stemPlan(form.stems, random, form.lengths, form.leans),
      rise = Math.max(...stems.map(([, length, lean]) => length * Math.cos(lean))),
      reach = Math.max(...stems.map(([, length, lean]) => length * Math.sin(lean))) + form.leaf * 1.6,
      leaf = shrubLeafTint(form.greens, rise, reach),
      strawLeaf = shrubLeafTint(form.strawLeaves ?? form.greens, rise, reach),
      bark = barkTint(form.bark),
      deadWood = barkTint(form.straw ?? form.bark),
      tips = [];
    // a node of leaf: the form's `leaves` leaves leaving a twig together at `at` and standing out round its line `way`, each a
    // little its own way about it
    const leafNode = (at, way, size, tint = leaf) =>
      addLeafSpray(near, {
        at,
        facing: [way[0] + (random() - 0.5) * 0.5, way[1] + (random() - 0.5) * 0.4, way[2] + (random() - 0.5) * 0.5],
        length: form.leaf * size,
        leaves: form.leaves,
        tint,
        random,
        splay: form.splay,
      });
    // leaf at nodes along a twig from `from` to `end`, further out the larger, as a shoot's leaves grow towards its tip
    const leafNodes = (from, end, way, parts) => parts.forEach(part => leafNode(between(from, end, part), way, 0.75 + 0.25 * part));
    // a short upright shoot from `from` on a stem, leaf at two nodes along it
    const shoot = from => {
      const way = direction(random() * TAU, random() * SHOOT_LEAN),
        end = moved(from, way, rise * (0.22 + 0.3 * random()));
      addLimb(near, from, end, form.root * 0.3, form.root * 0.12, 3, bark);
      leafNodes(from, end, way, [0.55, 1]);
    };
    addLimb(near, [0, -ROOT_UNDER, 0], [0, ROOT_TOP, 0], form.root, form.root * 0.8, 5, bark); // the root crown
    stems.forEach(([heading, length, lean], i) => {
      const dead = i >= stems.length - (form.dead ?? 0), // the last stems stand dead: bare, and bleached by the sun
        wood = dead ? deadWood : bark,
        kink = moved([0, 0.01, 0], direction(heading, lean), length * STEM_BENDS_AT),
        on = direction(heading + (random() - 0.5) * 0.8, Math.min(lean + 0.1 + random() * 0.45, UPRIGHT)),
        tip = moved(kink, on, length * (1 - STEM_BENDS_AT)), // a stem bends on as it rises, a little aside and further from upright
        thick = (0.012 + 0.01 * random()) * Math.sqrt(length / 0.8);
      addLimb(near, [0, 0.01, 0], kink, thick, thick * 0.7, form.wood, wood);
      addLimb(near, kink, tip, thick * 0.7, thick * 0.4, 3, wood);
      tips.push(tip);
      // three forks to alternating sides, the first low on the stem and the second from the bend, so that the leaves reach from
      // a third of the way up it to beyond its tip and the shrub is a dome of leaf and not an umbrella of bare stems
      for (const [from, side] of [
        [between([0, 0.01, 0], kink, LOW_FORK_LEAVES_AT), -1],
        [kink, 1],
        [between(kink, tip, HIGH_FORK_LEAVES_AT), -1],
      ]) {
        const fork = direction(heading + side * (0.5 + 0.45 * random()), Math.min(lean + (random() - 0.25) * 0.5, UPRIGHT)),
          end = moved(from, fork, length * (0.36 + 0.22 * random()));
        addLimb(near, from, end, thick * 0.42, thick * 0.16, 3, wood);
        if (dead) continue;
        // leaf at three nodes along the fork's outer length, as a shoot's leaves stand, and the cluster's further nodes at its end
        leafNodes(from, end, fork, [0.4, 0.7, 1]);
        for (let n = 0; n < form.cluster; n++)
          leafNode(moved(end, [random() - 0.5, random() * 0.5, random() - 0.5], form.leaf * 1.2), fork, 0.9);
      }
      if (!dead) {
        leafNodes(kink, tip, on, [0.35, 1]);
        for (let n = 0; n < form.heart; n++)
          leafNode(between([0, 0.01, 0], kink, 0.7 + 0.25 * random()), lifted(direction(heading, lean), 0.7), 0.85, dimmed(leaf, 0.6));
      }
    });
    // the upright shoots, spread over the stems' upper lengths
    for (let n = 0; n < form.crown; n++) {
      const [heading, length, lean] = stems[n % stems.length],
        kink = moved([0, 0.01, 0], direction(heading, lean), length * STEM_BENDS_AT);
      shoot(between(kink, tips[n % stems.length], random() * 0.8));
    }
    for (let n = 0; n < (form.stalks ?? 0); n++) {
      // a dry stalk: a thin straw-coloured stem near upright, and three dry leaves at its top
      const way = direction(random() * TAU, 0.12 + random() * 0.3),
        top = moved([0, 0.02, 0], way, rise * (0.7 + 0.5 * random()));
      addLimb(near, [0, 0.02, 0], top, 0.004, 0.002, 3, deadWood);
      addLeafSpray(near, {
        at: top,
        facing: lifted(way, 0.5),
        length: form.leaf * 0.55,
        leaves: 3,
        tint: strawLeaf,
        random,
        splay: form.splay,
      });
    }
    // far off, where a leaf is thinner than a pixel, the shrub is a lobe of leaf cards over its crown and one over every other
    // stem's tip, each a little larger than the spray it stands for
    const over = form.far - 1,
      stride = Math.max(1, Math.ceil((tips.length - 1) / over)),
      wide = form.leaf * FAR_LOBE_SPANS * FAR_LOBE_GROWS,
      lobe = (at, seed) =>
        addLeafCards(
          far,
          TRS(at[0], at[1], at[2], wide, wide * 0.62, wide),
          (x, y, z, out) => {
            leaf(x * wide + at[0], y * wide * 0.62 + at[1], z * wide + at[2], out);
            out[0] *= FAR_LOBE_BRIGHTENS;
            out[1] *= FAR_LOBE_BRIGHTENS;
            out[2] *= FAR_LOBE_BRIGHTENS;
          },
          { seed, leaf: 'round', card: wide * FAR_LOBE_CARD },
        );
    lobe([0, rise * 0.6, 0], 390);
    for (let n = 0; n < over; n++) lobe(tips[Math.min(n * stride, tips.length - 1)], 391 + n);
    return { near, far };
  }
  return { shrubParts };
}
