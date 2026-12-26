/**
 * The leaves of a grown tree: a spray on every twig that carries leaves, lit by what really hangs over it, so a crown has lobes, gaps
 * and inner shade where its limbs left them. The far crown is the near one's twigs gathered by place, so both have one outline.
 * Worker-safe: plain arithmetic.
 *
 * @level part
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { LEAF_CARD_TILES } from './leaf-tiles.js';
import { writeLeafCard } from './leaf-cards.js';
import { C } from '../builder/primitives.js';

const NEIGHBOURS = 1.5, // metres round a twig whose leaves decide which way it looks out of the crown
  SHADE_CELL = 0.7, // metres across a cell of the crown's shade
  SHADE_REACH = 5, // cells looked through towards the sky
  SKY = [
    [0, 1, 0],
    [0.7, 0.7, 0],
    [-0.7, 0.7, 0],
    [0, 0.7, 0.7],
    [0, 0.7, -0.7],
  ];
/**
 * How much sky a place in a crown sees through its leaves.
 * @param {Array<{p: number[]}>} twigs - The leafy twigs.
 * @param {number} thick - How much light one twig's leaves in a cell take, as an exponent.
 * @returns {(p: number[]) => number} 1 in the open, towards 0 deep under leaves.
 */
function crownShade(twigs, thick) {
  const cells = new Map(),
    key = (x, y, z) =>
      (Math.floor(x / SHADE_CELL) + 512) * 1048576 + (Math.floor(y / SHADE_CELL) + 512) * 1024 + Math.floor(z / SHADE_CELL) + 512;
  for (const { p } of twigs) cells.set(key(p[0], p[1], p[2]), (cells.get(key(p[0], p[1], p[2])) ?? 0) + 1);
  return p => {
    let sky = 0;
    for (const way of SKY) {
      let over = 0;
      for (let k = 1; k <= SHADE_REACH; k++) {
        const d = k * SHADE_CELL;
        over += cells.get(key(p[0] + way[0] * d, p[1] + way[1] * d, p[2] + way[2] * d)) ?? 0;
      }
      sky += Math.exp(-over * thick);
    }
    return sky / SKY.length;
  };
}

/**
 * Finds which way each twig looks out of its crown: away from the leaves round it, and a little from the crown's middle. Sets
 * `out` (a unit vector) and `sky` (`crownShade`) on each.
 * @param {Array<{p: number[], out?: number[], sky?: number}>} twigs - The leafy twigs.
 * @param {number} thick - See `crownShade`.
 */
export function lookOut(twigs, thick) {
  const middle = [0, 1, 2].map(a => twigs.reduce((sum, t) => sum + t.p[a], 0) / Math.max(1, twigs.length)),
    shade = crownShade(twigs, thick);
  for (const twig of twigs) {
    const away = [0, 0, 0];
    let near = 0;
    for (const other of twigs) {
      const x = twig.p[0] - other.p[0],
        y = twig.p[1] - other.p[1],
        z = twig.p[2] - other.p[2];
      if (Math.abs(x) > NEIGHBOURS || Math.abs(y) > NEIGHBOURS || Math.abs(z) > NEIGHBOURS) continue;
      away[0] += x;
      away[1] += y;
      away[2] += z;
      near++;
    }
    const crown = unit([twig.p[0] - middle[0], twig.p[1] - middle[1], twig.p[2] - middle[2]]),
      lobe = away.map(v => (v / near) * (2 / NEIGHBOURS));
    twig.out = unit([lobe[0] + crown[0] * 0.55, lobe[1] + crown[1] * 0.55 + 0.25, lobe[2] + crown[2] * 0.55]);
    twig.sky = shade(twig.p);
  }
  return twigs;
}

/**
 * Hangs leaf cards on twigs.
 * @param {object} parts - The plant's parts (`shapeParts`).
 * @param {Array<{p: number[], way: number[], out: number[], sky: number, limb: number, full?: number}>} twigs - The leafy
 *   twigs (`lookOut`): where each ends, the way it runs, and the limb it belongs to.
 * @param {object} leaf - How the species' leaves sit (tree-species.js).
 * @param {string} leaf.tile - The atlas tile.
 * @param {number} leaf.card - Metres across a card.
 * @param {number} leaf.each - Cards to a twig.
 * @param {number} leaf.spread - How far a card leans off its twig, 0 along it to 1 square to it.
 * @param {number} leaf.level - How far a card lies level, its face to the sky: 0 any way, 1 a shelf.
 * @param {number} leaf.hang - How far a card hangs down, 0 to 1 (birch and willow).
 * @param {number[]} leaf.greens - sRGB hex colours, one drawn for each limb and strayed from by each card.
 * @param {number} [leaf.under] - How bright a card's underside is beside its face, for shelves.
 * @param {number} [leaf.shade=0.5] - How bright the crown's deepest leaves are beside its outermost.
 * @param {() => number} random - The tree's own stream.
 */
export function hangLeaves(parts, twigs, leaf, random) {
  const { tile, card, each, spread, level, hang, greens, under, shade = 0.5 } = leaf,
    colours = greens.map(hex => C(hex)),
    code = LEAF_CARD_TILES[tile];
  for (const twig of twigs) {
    const across = unit(cross(twig.way, Math.abs(twig.way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    for (let k = 0; k < each; k++) {
      const side = each === 1 ? 0.3 : (k * 2) / (each - 1) - 1,
        jitter = () => random() - 0.5,
        size = card * lerp(0.78, 1.22, random()) * (twig.full ?? 1),
        rise = unit([
          twig.way[0] * (1 - spread * 0.5) + across[0] * side * spread + twig.out[0] * 0.45 + jitter() * 0.7,
          (twig.way[1] * (1 - spread * 0.5) + across[1] * side * spread + twig.out[1] * 0.45 + jitter() * 0.7) * (1 - level * 0.8) -
            hang * 1.6,
          twig.way[2] * (1 - spread * 0.5) + across[2] * side * spread + twig.out[2] * 0.45 + jitter() * 0.7,
        ]),
        loose = 1 - level * 0.75,
        // a spray turns its face to the light it gets: out of the crown and up, each a little its own way
        face = [
          twig.out[0] * loose + jitter() * 1.5 * loose,
          twig.out[1] * loose + 0.12 + level * 1.7 + jitter() * 1.2 * loose,
          twig.out[2] * loose + jitter() * 1.5 * loose,
        ],
        dot = face[0] * rise[0] + face[1] * rise[1] + face[2] * rise[2];
      for (let a = 0; a < 3; a++) face[a] -= rise[a] * dot;
      const looks = unit(face),
        at = twig.p.map((v, a) => v + rise[a] * size * 0.4),
        base = colours[(twig.limb * 7 + (random() < 0.3 ? 1 : 0)) % colours.length],
        lit = lerp(shade, 1.12, clamp(twig.sky, 0, 1)) * lerp(0.88, 1.12, random()),
        warm = 1 + (twig.sky - 0.55) * 0.22, // leaves in the sun are thicker and yellower than those in the shade
        normal = unit([0, 1, 2].map(a => twig.out[a] * 0.8 + looks[a] * 0.35));
      const colour = (p, out) => {
        const edge = 1 + (0.16 * ((p[0] - at[0]) * twig.out[0] + (p[1] - at[1]) * twig.out[1] + (p[2] - at[2]) * twig.out[2])) / size;
        out[0] = base[0] * lit * warm * edge;
        out[1] = base[1] * lit * edge;
        out[2] = (base[2] * lit * edge) / warm;
      };
      writeLeafCard(parts, at, looks, rise, size, normal, code, colour, under);
    }
  }
}

/**
 * The pointed top of a tree of one leader, for its lighter forms, whose broad boughs would leave it blunt: two sprays standing
 * across each other round the last of its stem.
 * @param {object} parts - The plant's parts (`shapeParts`).
 * @param {number[][]} stem - The stem's points, foot to tip.
 * @param {number} share - How much of the tree's height they cover.
 * @param {object} leaf - How the species' leaves sit; its tile is a pointed bough's.
 * @param {() => number} random - The tree's own stream.
 */
export function hangSpire(parts, stem, share, leaf, random) {
  const tip = stem.at(-1),
    size = tip[1] * share,
    turn = random() * Math.PI,
    base = C(leaf.greens[0]),
    at = [tip[0], tip[1] - size * 0.46, tip[2]];
  for (const a of [turn, turn + Math.PI / 2]) {
    const face = [Math.cos(a), 0, Math.sin(a)];
    writeLeafCard(parts, at, face, [0, 1, 0], size, unit([face[0] * 0.4, 0.9, face[2] * 0.4]), LEAF_CARD_TILES[leaf.tile], (p, out) => {
      const lit = lerp(0.62, 1.1, clamp((p[1] - at[1]) / size + 0.5, 0, 1));
      for (let k = 0; k < 3; k++) out[k] = base[k] * lit;
    });
  }
}

/**
 * The far crown's twigs: the near ones gathered by place, one for each cell of the crown that holds leaves.
 * @param {Array<object>} twigs - The leafy twigs (`lookOut`).
 * @param {number | number[]} cell - Metres across a cell, or its [breadth, height].
 * @returns {Array<object>} Twigs for `hangLeaves`, each `full` by how many it stands for.
 */
export function gathered(twigs, cell) {
  const [broad, high] = Array.isArray(cell) ? cell : [cell, cell],
    cells = new Map();
  for (const twig of twigs) {
    const key = twig.p.map((v, a) => Math.floor(v / (a === 1 ? high : broad))).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(twig);
  }
  const most = Math.max(...[...cells.values()].map(own => own.length));
  return [...cells.values()].map(own => {
    const mean = name => [0, 1, 2].map(a => own.reduce((sum, t) => sum + t[name][a], 0) / own.length),
      out = unit(mean('out')),
      full = lerp(0.72, 1, Math.min(1, (own.length / most) * 1.8));
    return {
      p: mean('p').map((v, a) => v - out[a] * broad * 0.2), // a card is broad: drawn in, its rim is the near crown's
      way: unit(mean('way')),
      out,
      sky: own.reduce((sum, t) => sum + t.sky, 0) / own.length,
      limb: own[0].limb,
      full: (full * own.reduce((sum, t) => sum + (t.full ?? 1), 0)) / own.length,
    };
  });
}
