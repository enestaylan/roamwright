/**
 * What each tile of the leaf atlas shows (geometry/plants/leaf-atlas.js paints them): the leaves of a twig as numbers, each kind's own shape,
 * size and way of sitting on its twig. Worker-safe: plain arithmetic.
 *
 * ```js
 * const leaves = tileLeaves(LEAF_CARD_TILES.broad);
 * ```
 *
 * @level matter
 * @need which leaves the engine can hang on a tree: broad, round, narrow, needles
 * @module
 */

import { lerp, TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';

/**
 * The atlas's tiles, by the leaf they show. Sprays, the leaves of one twig: `broad` oval leaves (beeches, limes), `round` small
 * round ones (box, myrtle, garden shrubs), `narrow` long narrow ones (willows, olives), `needle` a pine's twig, its
 * shoots ending in brushes of long needles, `oak` tufts of lobed leaves, `cedar` a level spray of needle rosettes, `feather` an acacia's or thorn's
 * leaves of tiny leaflets, `frond` the leaflets down one side of a length of palm frond (its rib along the tile's foot) and
 * `twigs` a bare winter spray. A `…Bough` is a whole bough of many such sprays, for a card that stands for several near ones or
 * a tree of tiny leaves: a leaf then keeps its own size however large the card. A card's tile is `LEAF_CARD_TILES[name]`.
 */
export const LEAF_CARD_TILES = Object.freeze({
  broad: 0,
  round: 1,
  narrow: 2,
  needle: 3,
  broadBough: 4,
  roundBough: 5,
  narrowBough: 6,
  needleBough: 7,
  oak: 8,
  cedar: 9,
  feather: 10,
  frond: 11,
  oakBough: 12,
  cedarBough: 13,
  featherBough: 14,
  twigs: 15,
});
/** How many tiles there are. */
export const TILES = Object.keys(LEAF_CARD_TILES).length;
/** Tiles to the atlas's side: it is TILES_ACROSS × TILES_ACROSS tiles, in the order of LEAF_CARD_TILES, row by row from v = 0. */
export const TILES_ACROSS = 4;
// the spray each bough bears, by tile
/**
 * The leaves of a tile, in tile coordinates (0 to 1, v up from the tile's foot): each { x, y, angle, length, width, tone, shape }
 * with its foot at (x, y), pointing along `angle` (radians from +u), `width` its widest half-width as a share of its length,
 * `shape` its outline ('oval' unless given). Twigs are drawn as lines (`twig` set, `width` in tile units): dark stems for the
 * leaves to hang on. A bough's tile is made of its spray's leaves (`boughOf`) and has none of its own.
 * @param {number} tile - The tile (`LEAF_CARD_TILES`).
 * @returns {Array<object>}
 */
export function tileLeaves(tile) {
  const random = mulberry32(9011 + tile * 97),
    leaves = [],
    twig = (x0, y0, x1, y1, thick) =>
      leaves.push({
        x: x0,
        y: y0,
        angle: Math.atan2(y1 - y0, x1 - x0),
        length: Math.hypot(x1 - x0, y1 - y0),
        width: thick,
        tone: 0.32,
        twig: true,
      });
  if (tile === LEAF_CARD_TILES.broad) {
    // the end of a twig and its side shoots, oval leaves set by turns to either side along each and one at its tip, lapping over
    // one another as they do to fill the light, with sky between the shoots
    const shoots = [
      [0.5, 0.04, 0.52, 0.86, 13],
      [0.5, 0.3, 0.17, 0.66, 9],
      [0.5, 0.36, 0.84, 0.72, 9],
      [0.5, 0.14, 0.13, 0.36, 8],
      [0.5, 0.18, 0.88, 0.4, 8],
      [0.5, 0.54, 0.32, 0.9, 7],
      [0.51, 0.58, 0.72, 0.92, 7],
      [0.5, 0.06, 0.28, 0.14, 4],
      [0.5, 0.08, 0.74, 0.16, 4],
    ];
    for (const [x0, y0, x1, y1] of shoots) twig(x0, y0, x1, y1, 0.005);
    for (const [x0, y0, x1, y1, count] of shoots) {
      const way = Math.atan2(y1 - y0, x1 - x0);
      for (let k = 0; k <= count; k++) {
        const t = lerp(0.25, 1, k / count),
          tip = k === count;
        leaves.push({
          x: lerp(x0, x1, t),
          y: lerp(y0, y1, t),
          angle: way + (tip ? 0 : (k % 2 ? 1 : -1) * lerp(0.6, 1.15, random())),
          length: lerp(0.105, 0.145, random()),
          width: lerp(0.24, 0.33, random()),
          tone: lerp(0.6, 1.16, random()),
        });
      }
    }
  } else if (tile === LEAF_CARD_TILES.round) {
    // small round leaves crowding a disc, each on its own heading
    for (let k = 0; k < 74; k++) {
      const a = random() * TAU,
        r = 0.4 * Math.sqrt(random()),
        x = 0.5 + Math.cos(a) * r,
        y = 0.5 + Math.sin(a) * r;
      leaves.push({
        x,
        y,
        angle: random() * TAU,
        length: lerp(0.1, 0.15, random()),
        width: lerp(0.36, 0.46, random()),
        tone: lerp(0.45, 1.27, random()),
      });
    }
  } else if (tile === LEAF_CARD_TILES.narrow) {
    // slim shoots leaving a twig, each set with pairs of narrow leaves that lie forward along it, as a willow's or an olive's
    const shoots = [
      [0.5, 0.03, 0.51, 0.8, 15],
      [0.5, 0.2, 0.2, 0.66, 10],
      [0.5, 0.26, 0.8, 0.7, 10],
      [0.5, 0.1, 0.14, 0.38, 8],
      [0.5, 0.14, 0.86, 0.42, 8],
      [0.5, 0.46, 0.35, 0.86, 8],
      [0.5, 0.5, 0.68, 0.88, 8],
    ];
    for (const [x0, y0, x1, y1, pairs] of shoots) {
      twig(x0, y0, x1, y1, 0.0045);
      const way = Math.atan2(y1 - y0, x1 - x0);
      for (let k = 0; k <= pairs; k++)
        for (const side of k === pairs ? [0] : [-1, 1]) {
          const t = lerp(0.18, 1, (k + side * 0.15) / pairs);
          leaves.push({
            x: lerp(x0, x1, t),
            y: lerp(y0, y1, t),
            angle: way + side * lerp(0.35, 0.95, random()),
            length: lerp(0.1, 0.155, random()),
            width: lerp(0.085, 0.12, random()),
            tone: lerp(0.6, 1.16, random()),
          });
        }
    }
  } else {
    SPRAYS[tile](leaves, twig, random);
  }
  return fitTile(leaves);
}
// A bough: a stem with twigs to either side by turns, each ending in a spray of the tile given, turned the way its twig runs. The
// sprays crowd the bough's middle and stand apart at its rim, so its outline is a tree's and not a leaf's.
const BOUGH = { twigs: 30, spray: 0.27 }; // how many twigs, and a spray's size beside the bough's
/**
 * A bough tile as its stems and the sprays they bear, in tile coordinates: the painter lays the painted spray at each place, so
 * a leaf of a bough is the spray's own leaf made small.
 * @param {number} tile - The tile (`LEAF_CARD_TILES`).
 * @returns {{spray: number, stems: Array<object>, places: Array<{x: number, y: number, turn: number, size: number, tone: number, slim?: number}>}|null}
 *   The spray's tile, its stems (as `tileLeaves` gives a twig) and each spray's middle, turn (radians), size beside a tile,
 *   shade and, under 1, how much narrower it is than its tile; null for a tile that is no bough.
 */
export function boughOf(tile) {
  const spray = SPRAY_OF.get(tile);
  if (spray === undefined) return null;
  const random = mulberry32(9511 + spray * 89),
    stems = [],
    stem = (x0, y0, x1, y1, width) =>
      stems.push({
        x: x0,
        y: y0,
        angle: Math.atan2(y1 - y0, x1 - x0),
        length: Math.hypot(x1 - x0, y1 - y0),
        width,
        tone: 0.3,
        twig: true,
      });
  stem(0.5, 0.02, 0.5, 0.8, 0.006);
  const places = [];
  for (let k = 0; k < BOUGH.twigs; k++) {
    const t = k / (BOUGH.twigs - 1),
      side = k % 2 ? 1 : -1,
      // by turns a short twig and a long one, so the bough is leafy to its stem
      reach = k % 4 < 2 ? lerp(0.26, 0.46, random()) : lerp(0.02, 0.24, random()),
      out = k === BOUGH.twigs - 1 ? 0.02 : reach * Math.sin(Math.PI * (0.18 + 0.7 * t)),
      from = 0.08 + 0.66 * t,
      x = 0.5 + side * out,
      y = from + 0.05 + out * lerp(0.2, 0.7, random()),
      turn = Math.atan2(y - from, x - 0.5) + (random() - 0.5) * 0.5 - Math.PI / 2;
    stem(0.5, from, x, y, 0.0028);
    // a spray hangs on its twig by its foot: its middle stands a little beyond the twig's end
    places.push({
      x: x - Math.sin(turn) * 0.15 * BOUGH.spray,
      y: y + Math.cos(turn) * 0.15 * BOUGH.spray,
      turn,
      size: BOUGH.spray,
      tone: lerp(0.72, 1.12, random()),
    });
  }
  const bounds = places.map(({ x, y, size }) => ({ x, y, angle: 0, length: 0, width: size * 0.42, twig: true }));
  const fit = fitting([...stems, ...bounds]);
  for (const piece of [...stems, ...places]) fit(piece);
  return { spray, stems, places };
}
const TILE_MARGIN = 0.03;
// Scales and moves a tile's leaves together until they lie wholly within it, a margin clear of its edges, so no leaf is cut
// off straight where the card ends.
function fitTile(leaves) {
  leaves.forEach(fitting(leaves));
  return leaves;
}
// What fits a tile's pieces into it: a function that scales and moves one of them in place.
function fitting(leaves) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const leaf of leaves) {
    const pad = leaf.twig ? leaf.width : leaf.length * leaf.width * 0.6,
      tipX = leaf.x + Math.cos(leaf.angle) * leaf.length,
      tipY = leaf.y + Math.sin(leaf.angle) * leaf.length;
    x0 = Math.min(x0, leaf.x - pad, tipX - pad);
    x1 = Math.max(x1, leaf.x + pad, tipX + pad);
    y0 = Math.min(y0, leaf.y - pad, tipY - pad);
    y1 = Math.max(y1, leaf.y + pad, tipY + pad);
  }
  const span = 1 - 2 * TILE_MARGIN,
    scale = Math.min(1, span / (x1 - x0), span / (y1 - y0)),
    dx = 0.5 - ((x0 + x1) / 2) * scale,
    dy = TILE_MARGIN - y0 * scale + (span - (y1 - y0) * scale) / 2;
  return piece => {
    piece.x = piece.x * scale + dx;
    piece.y = piece.y * scale + dy;
    if (piece.size) piece.size *= scale;
    else piece.length *= scale;
    if (piece.twig) piece.width *= scale;
  };
}

const NEEDLES = 60; // to a pine's brush: thin, long and apart, so that light comes between their tips and none reads as a lobed leaf
const SPRAYS = {
  // a pine's twig: bare at its foot, parting into shoots that each end in a brush of long stiff needles standing out all round, with sky between
  // one brush and the next
  [LEAF_CARD_TILES.needle](leaves, twig, random) {
    const brush = (x0, y0, way, length) => {
      const [dx, dy] = [Math.cos(way), Math.sin(way)],
        tone = lerp(0.72, 1.12, random());
      twig(x0, y0, x0 + dx * length, y0 + dy * length, 0.007);
      for (let k = 0; k < NEEDLES; k++) {
        const t = k / (NEEDLES - 1),
          at = length * lerp(0.12, 1, t),
          off = lerp(0.08, 1.15, random()); // the upper ranks lie along the shoot, the lower stand out from it
        leaves.push({
          x: x0 + dx * at,
          y: y0 + dy * at,
          angle: way + (k % 2 ? 1 : -1) * off * (1 - 0.45 * t),
          length: lerp(0.13, 0.23, random()),
          width: 0.0145,
          tone: tone * lerp(0.7, 1.15, random()) * (1.16 - 0.4 * off),
          shape: 'needle',
        });
      }
    };
    twig(0.5, 0, 0.5, 0.62, 0.012);
    for (const [y, turn, length] of [
      // (they turn up to the light like candles, one over the other)
      [0.03, 0.86, 0.46],
      [0.08, -0.82, 0.48],
      [0.2, 0.62, 0.5],
      [0.27, -0.58, 0.48],
      [0.4, 0.42, 0.42],
      [0.46, -0.38, 0.38],
      [0.52, 0.04, 0.36],
    ])
      brush(0.5, y, Math.PI / 2 + turn * lerp(0.92, 1.08, random()), length);
  },
  // a spruce's bough at the size of its own needles: side shoots shorter and shorter to its point, each with shoots of its own, every
  // one a brush of needles, pale along its back and dark at its sides, with sky between it and the next
  [LEAF_CARD_TILES.needleBough](leaves, twig, random) {
    const NEEDLE = 0.024, // of the tile: 18 mm on a card of three quarters of a metre
      brush = (x0, y0, way, length) => {
        const x1 = x0 + Math.cos(way) * length,
          y1 = y0 + Math.sin(way) * length,
          tone = lerp(0.62, 1.12, random()),
          count = Math.ceil(length * 210);
        twig(x0, y0, x1, y1, 0.0036);
        // the lower ranks stand out to the sides, the upper lie along the shoot
        for (const [out, reach, light] of [
          [1.05, 1, 0.7],
          [0.6, 0.95, 0.95],
          [0.16, 0.7, 1.14],
        ])
          for (let k = 0; k <= count; k++) {
            const t = k / count;
            leaves.push({
              x: lerp(x0, x1, t),
              y: lerp(y0, y1, t),
              angle: way + (k % 2 ? 1 : -1) * out * lerp(0.75, 1.2, random()) * (1 - 0.5 * t * t),
              length: NEEDLE * reach * lerp(0.8, 1.15, random()),
              width: 0.092,
              tone: tone * light * lerp(0.85, 1.12, random()),
              shape: 'needle',
            });
          }
      };
    const ranks = 21;
    for (let k = 0; k < ranks; k++) {
      const t = k / (ranks - 1),
        side = k % 2 ? 1 : -1,
        length = (0.47 * Math.pow(1 - t, 0.75) + 0.07) * lerp(0.66, 1.08, random()),
        way = Math.PI / 2 + side * lerp(1.15, 0.7, t) * lerp(0.9, 1.1, random()),
        y = 0.03 + 0.82 * t;
      for (let j = 1; j * 0.075 < length - 0.06; j++) {
        const along = j * 0.075,
          s = j % 2 ? 1 : -1;
        brush(
          0.5 + Math.cos(way) * along,
          y + Math.sin(way) * along,
          way + s * lerp(0.6, 0.85, random()),
          (length - along) * lerp(0.3, 0.55, random()) + 0.03,
        );
      }
      brush(0.5, y, way, length);
    }
    twig(0.5, 0.0, 0.5, 0.9, 0.009);
    brush(0.5, 0.3, Math.PI / 2, 0.66);
  },
  // winding shoots, each ending in a tuft of lobed leaves turned every way, a few leaves along it
  [LEAF_CARD_TILES.oak](leaves, twig, random) {
    const tuft = (x, y, way, count) => {
      for (let k = 0; k < count; k++)
        leaves.push({
          x: x + (random() - 0.5) * 0.03,
          y: y + (random() - 0.5) * 0.03,
          angle: way + (k - (count - 1) / 2) * lerp(0.72, 0.95, random()),
          length: lerp(0.115, 0.17, random()),
          width: lerp(0.24, 0.32, random()),
          tone: lerp(0.62, 1.06, random()),
          shape: 'lobed',
        });
    };
    twig(0.5, 0.02, 0.48, 0.5, 0.009);
    twig(0.48, 0.5, 0.54, 0.8, 0.006);
    const ends = [
      [0.54, 0.8],
      [0.33, 0.78],
      [0.74, 0.7],
      [0.19, 0.6],
      [0.83, 0.47],
      [0.4, 0.56],
      [0.63, 0.55],
      [0.24, 0.36],
      [0.69, 0.3],
      [0.47, 0.34],
      [0.36, 0.17],
      [0.58, 0.68],
      [0.62, 0.16],
      [0.35, 0.48],
    ];
    ends.forEach(([x, y], k) => {
      const from = Math.max(0.05, y - 0.24);
      if (k) twig(0.49, from, x, y, 0.005);
      const way = k ? Math.atan2(y - from, x - 0.49) : Math.PI / 2;
      tuft(lerp(0.49, x, 0.6), lerp(from, y, 0.6), way + (k % 2 ? 0.9 : -0.9), 3);
      tuft(x, y, way, 7);
    });
  },
  // forking level shoots set with short spurs, each bearing a rosette of needles
  [LEAF_CARD_TILES.cedar](leaves, twig, random) {
    const rosette = (x, y) => {
      const turn = random() * TAU,
        tone = lerp(0.66, 1.08, random());
      for (let k = 0; k < 13; k++)
        leaves.push({
          x,
          y,
          angle: turn + ((k + random() * 0.6) / 13) * TAU,
          length: lerp(0.034, 0.048, random()),
          width: 0.11,
          tone: tone * lerp(0.85, 1.15, random()),
          shape: 'needle',
        });
    };
    const shoot = (x0, y0, way, length) => {
      const x1 = x0 + Math.cos(way) * length,
        y1 = y0 + Math.sin(way) * length,
        count = Math.round(length / 0.052);
      twig(x0, y0, x1, y1, 0.006);
      for (let k = 1; k <= count; k++) {
        const t = k / count,
          off = (k % 2 ? 1 : -1) * 0.016;
        rosette(lerp(x0, x1, t) - Math.sin(way) * off, lerp(y0, y1, t) + Math.cos(way) * off);
      }
    };
    shoot(0.5, 0.03, Math.PI / 2, 0.9);
    for (let k = 0; k < 13; k++) {
      const t = k / 12,
        side = k % 2 ? 1 : -1,
        way = Math.PI / 2 + side * lerp(1.25, 0.6, t) * lerp(0.85, 1.1, random()),
        length = 0.46 * Math.sin(Math.PI * (0.22 + 0.66 * t)) * lerp(0.7, 1.1, random()),
        y = 0.08 + 0.72 * t;
      shoot(0.5, y, way, length);
      if (length > 0.24) shoot(0.5 + Math.cos(way) * length * 0.4, y + Math.sin(way) * length * 0.4, way - side * 0.75, length * 0.5);
    }
  },
  // a crooked thorny twig, tufts of leaves at its joints, each leaf a rib with pairs of tiny leaflets
  [LEAF_CARD_TILES.feather](leaves, twig, random) {
    const feather = (x, y, way) => {
      const length = lerp(0.13, 0.19, random()),
        pairs = 8,
        tone = lerp(0.68, 1.08, random());
      twig(x, y, x + Math.cos(way) * length, y + Math.sin(way) * length, 0.0025);
      for (let k = 1; k <= pairs; k++)
        for (const side of [-1, 1])
          leaves.push({
            x: x + Math.cos(way) * length * (k / pairs),
            y: y + Math.sin(way) * length * (k / pairs),
            angle: way + side * 1.15,
            length: 0.036 * (1 - 0.3 * Math.abs(k / pairs - 0.45)),
            width: 0.24,
            tone: tone * lerp(0.92, 1.08, random()),
          });
    };
    const shoot = (x, y, way, joints) => {
      for (let k = 0; k < joints; k++) {
        const bend = way + (k % 2 ? 0.32 : -0.32),
          nx = x + Math.cos(bend) * 0.105,
          ny = y + Math.sin(bend) * 0.105;
        twig(x, y, nx, ny, 0.007 - k * 0.0005);
        for (const s of [-1, 0.15, 1]) feather(nx, ny, bend + s * lerp(0.8, 1.35, random()));
        x = nx;
        y = ny;
      }
    };
    shoot(0.5, 0.02, Math.PI / 2, 8);
    shoot(0.47, 0.2, Math.PI / 2 + 0.95, 4);
    shoot(0.53, 0.24, Math.PI / 2 - 0.95, 4);
    shoot(0.5, 0.46, Math.PI / 2 + 0.75, 3);
    shoot(0.5, 0.5, Math.PI / 2 - 0.75, 3);
  },
  // leaflets off a palm frond's rib, which lies along the tile's foot: long, stiff, slanting to the frond's tip, two ranks of
  // them at slightly different set so light comes between
  [LEAF_CARD_TILES.frond](leaves, twig, random) {
    for (let k = 0; k < 19; k++) {
      const x = 0.02 + (0.62 * k) / 18;
      leaves.push({
        x,
        y: 0.03,
        angle: lerp(0.92, 1.2, random()),
        length: lerp(0.78, 1, random()),
        width: lerp(0.016, 0.022, random()),
        tone: lerp(0.66, 1.1, random()),
        shape: 'blade',
      });
    }
  },
  // a leafless spray: a twig that forks and forks again
  [LEAF_CARD_TILES.twigs](leaves, twig, random) {
    const fork = (x, y, way, length, width) => {
      const x1 = x + Math.cos(way) * length,
        y1 = y + Math.sin(way) * length;
      twig(x, y, x1, y1, width);
      if (length < 0.07) return;
      for (const [t, turn] of [
        [0.45, 0.75],
        [0.7, -0.7],
        [1, 0.28],
        [1, -0.35],
      ])
        fork(
          lerp(x, x1, t),
          lerp(y, y1, t),
          way + turn * lerp(0.7, 1.25, random()),
          length * lerp(0.5, 0.72, random()),
          Math.max(0.0032, width * 0.62),
        );
    };
    fork(0.5, 0.02, Math.PI / 2, 0.34, 0.012);
  },
};
// The boughs made of another tile's spray, and that tile: all but the ones painted whole above.
const SPRAY_OF = new Map(
  Object.entries(LEAF_CARD_TILES)
    .filter(([name, tile]) => name.endsWith('Bough') && !SPRAYS[tile])
    .map(([name, tile]) => [tile, LEAF_CARD_TILES[name.replace('Bough', '')]]),
);
