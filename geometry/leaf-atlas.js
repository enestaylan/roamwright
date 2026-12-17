// The leaf atlas of the plant kit's leaf cards (geometry/leaf-cards.js): four tiles of leaves drawn in code, each texel two
// bytes, the leaf's tone and its coverage, with mipmaps that keep each tile's share of covered texels. Worker-safe: plain
// arithmetic, no DOM or WebGL.
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';

/**
 * The atlas's tiles, by the leaf they show: `broad` a spray of broad oval leaves on a twig (oaks, beeches, limes), `round` small
 * round leaves (box, myrtle, garden shrubs), `narrow` long narrow leaves (willows, olives, acacias, thorns), `needle` sprays of
 * needles (cedars, firs). A card's tile is `LEAF_CARD_TILES[name]`.
 */
export const LEAF_CARD_TILES = Object.freeze({ broad: 0, round: 1, narrow: 2, needle: 3 });

/** Tiles to the atlas's side: it is TILES_ACROSS × TILES_ACROSS tiles, in the order of LEAF_CARD_TILES, row by row from v = 0. */
export const TILES_ACROSS = 2;

// ════════════════════════════════════════════════════════════════════════
//  The leaf atlas: four tiles of leaves drawn in code, each texel two bytes, its leaf's tone (dark at its foot and edges,
//  lighter along its blade) and its coverage. Its mipmaps keep each tile's share of covered texels, so a card far off, whose
//  texels are averaged, is cut out as much as near: an alpha-tested crown does not thin to nothing with distance.
// ════════════════════════════════════════════════════════════════════════
const SUPERSAMPLE = 3, // samples to a texel's side, for smooth leaf edges
  OVATE = 2.6, // scales √t (1 − t), the leaf's outline along its length t, to 1 at its widest
  COVERED = 0.5; // the coverage a card's fragment needs to be drawn, as the shader tests it

// The leaves of each tile, in tile coordinates (0 to 1, v up from the tile's foot): each { x, y, angle, length, width, tone }
// with its foot at (x, y), pointing along `angle` (radians from +u), `width` its widest half-width as a share of its length.
// Twigs are leaves of width zero drawn as lines (`twig` set): dark stems for the leaves to hang on.
function tileLeaves(tile) {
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
    // the end of a twig and its side shoots, each crowded with small oval leaves standing out all round it, more of them up and
    // out than down: a spray as an oak's or a lime's twig carries it, of many small leaves with light between them
    twig(0.5, 0.1, 0.5, 0.66, 0.011);
    const shoots = [
      [0.5, 0.7, 7],
      [0.3, 0.55, 6],
      [0.7, 0.58, 6],
      [0.22, 0.32, 5],
      [0.78, 0.35, 5],
      [0.5, 0.44, 6],
      [0.38, 0.2, 4],
      [0.63, 0.22, 4],
    ];
    for (const [x, y] of shoots) twig(0.5, Math.max(0.12, y - 0.16), x, y, 0.007);
    for (const [x, y, count] of shoots)
      for (let k = 0; k < count; k++) {
        const angle = ((k + random() * 0.6) / count) * TAU,
          lift = Math.sin(angle) < -0.4 ? 0.7 : 1; // the leaves below a shoot are shorter, hidden by it
        leaves.push({
          x: x + (random() - 0.5) * 0.04,
          y: y + (random() - 0.5) * 0.04,
          angle,
          length: lerp(0.15, 0.2, random()) * lift,
          width: lerp(0.32, 0.4, random()),
          tone: lerp(0.62, 1.28, random()),
        });
      }
  } else if (tile === LEAF_CARD_TILES.round) {
    // small round leaves crowding a disc, each on its own heading
    for (let k = 0; k < 60; k++) {
      const a = random() * TAU,
        r = 0.36 * Math.sqrt(random()),
        x = 0.5 + Math.cos(a) * r,
        y = 0.5 + Math.sin(a) * r;
      leaves.push({
        x,
        y,
        angle: random() * TAU,
        length: lerp(0.15, 0.21, random()),
        width: lerp(0.4, 0.5, random()),
        tone: lerp(0.62, 1.28, random()),
      });
    }
  } else if (tile === LEAF_CARD_TILES.narrow) {
    // long narrow leaves fanning and arching from a twig's end, their tips lower than their middles
    twig(0.5, 0.02, 0.5, 0.46, 0.01);
    for (let k = 0; k < 26; k++) {
      const foot = [0.5 + (random() - 0.5) * 0.2, lerp(0.2, 0.5, random())],
        angle = Math.PI / 2 + (random() - 0.5) * 2.6;
      leaves.push({
        x: foot[0],
        y: foot[1],
        angle,
        length: lerp(0.3, 0.46, random()),
        width: lerp(0.1, 0.14, random()),
        tone: lerp(0.66, 1.24, random()),
      });
    }
  } else {
    // five twigs of needles fanning from the card's foot, the needles standing both ways off each twig and forward along it
    for (let s = 0; s < 5; s++) {
      const x0 = 0.5 + (s - 2) * 0.05,
        a = Math.PI / 2 + (s - 2) * 0.36,
        length = 0.8 - Math.abs(s - 2) * 0.1;
      twig(x0, 0.04, x0 + Math.cos(a) * length, 0.04 + Math.sin(a) * length, 0.009);
      for (let k = 0; k < 34; k++) {
        const t = 0.1 + (0.9 * k) / 33,
          side = k % 2 ? 1 : -1,
          fx = x0 + Math.cos(a) * length * t,
          fy = 0.04 + Math.sin(a) * length * t;
        leaves.push({
          x: fx,
          y: fy,
          angle: a + side * lerp(0.7, 1.1, random()),
          length: lerp(0.12, 0.17, random()) * (1.1 - 0.4 * t),
          width: 0.09,
          tone: lerp(0.8, 1.15, random()),
        });
      }
    }
  }
  return fitTile(leaves);
}
// Scales and moves a tile's leaves together until they lie wholly within it, a margin clear of its edges, so no leaf is cut
// off straight where the card ends.
function fitTile(leaves) {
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
  for (const leaf of leaves) {
    leaf.x = leaf.x * scale + dx;
    leaf.y = leaf.y * scale + dy;
    leaf.length *= scale;
    if (leaf.twig) leaf.width *= scale;
  }
  return leaves;
}
const TILE_MARGIN = 0.03;

// Paints one leaf's tone and coverage into a tile of `size` texels whose corner is (x0, y0) in the atlas (`tone`, `cover`: a
// float per texel), over only the texels its bounds reach.
function paintLeaf(leaf, tone, cover, atlasSize, x0, y0, size) {
  const c = Math.cos(leaf.angle),
    s = Math.sin(leaf.angle),
    reach = leaf.length + leaf.length * leaf.width,
    lo = v => clamp(Math.floor(v * size) - 1, 0, size - 1),
    hi = v => clamp(Math.ceil(v * size) + 1, 0, size - 1),
    tipX = leaf.x + c * leaf.length,
    tipY = leaf.y + s * leaf.length,
    pad = leaf.twig ? leaf.width : leaf.length * leaf.width;
  const minX = lo(Math.min(leaf.x, tipX) - pad),
    maxX = hi(Math.max(leaf.x, tipX) + pad),
    minY = lo(Math.min(leaf.y, tipY) - pad),
    maxY = hi(Math.max(leaf.y, tipY) + pad),
    step = 1 / (size * SUPERSAMPLE);
  if (!(reach > 0)) return;
  for (let ty = minY; ty <= maxY; ty++)
    for (let tx = minX; tx <= maxX; tx++) {
      let hits = 0,
        shade = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy++)
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const px = (tx + (sx + 0.5) / SUPERSAMPLE) / size - leaf.x,
            py = (ty + (sy + 0.5) / SUPERSAMPLE) / size - leaf.y,
            along = (px * c + py * s) / leaf.length, // 0 at the leaf's foot, 1 at its tip
            across = -px * s + py * c;
          if (along < 0 || along > 1) continue;
          if (leaf.twig) {
            if (Math.abs(across) > leaf.width * (1 - 0.5 * along) + step * 0.5) continue;
            hits++;
            shade += leaf.tone;
            continue;
          }
          // an oval leaf, widest a third of the way up and running to a point
          const half = leaf.length * leaf.width * OVATE * Math.sqrt(along) * (1 - along),
            edge = Math.abs(across) / Math.max(half, 1e-6);
          if (edge > 1) continue;
          hits++;
          // darker at its foot and at its edges, a light midrib down its blade
          shade += leaf.tone * (0.72 + 0.28 * along) * (1 - 0.3 * edge * edge) * (edge < 0.1 ? 1.12 : 1);
        }
      if (!hits) continue;
      const i = (y0 + ty) * atlasSize + x0 + tx,
        share = hits / (SUPERSAMPLE * SUPERSAMPLE);
      // a later leaf lies over an earlier one
      tone[i] = lerp(tone[i], shade / hits, share);
      cover[i] = Math.max(cover[i], share);
    }
}

let atlasCache = null;
/**
 * The leaf atlas as two-byte texels (tone, coverage) and its mipmaps, made once and kept: `size` texels square (a power of
 * two), four tiles of `size / 2`. Each mipmap keeps its tiles' share of texels covered at the shader's threshold.
 * @param {number} [size=256] - Texels to a side.
 * @returns {{ size: number, levels: Array<{ data: Uint8Array, width: number, height: number }> }}
 */
export function leafCardAtlas(size = 256) {
  if (atlasCache?.size === size) return atlasCache;
  const tone = new Float32Array(size * size).fill(0.8),
    cover = new Float32Array(size * size),
    tileSize = size / TILES_ACROSS;
  for (let tile = 0; tile < TILES_ACROSS * TILES_ACROSS; tile++) {
    const x0 = (tile % TILES_ACROSS) * tileSize,
      y0 = Math.floor(tile / TILES_ACROSS) * tileSize;
    for (const leaf of tileLeaves(tile)) paintLeaf(leaf, tone, cover, size, x0, y0, tileSize);
  }
  const levels = [packLevel(tone, cover, size)];
  const covered = tileShares(cover, size, tileSize);
  let levelTone = tone,
    levelCover = cover,
    width = size;
  while (width > 1) {
    const half = width / 2,
      nextTone = new Float32Array(half * half),
      nextCover = new Float32Array(half * half);
    for (let y = 0; y < half; y++)
      for (let x = 0; x < half; x++) {
        let sum = 0,
          toned = 0;
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const i = (y * 2 + dy) * width + x * 2 + dx;
          sum += levelCover[i];
          toned += levelTone[i] * levelCover[i];
        }
        nextCover[y * half + x] = sum / 4;
        nextTone[y * half + x] = sum > 0 ? toned / sum : 0.8; // the tone of the leaves only, so edges do not darken far off
      }
    keepCoverage(nextCover, half, Math.max(1, tileSize >> levels.length), covered);
    levels.push(packLevel(nextTone, nextCover, half));
    levelTone = nextTone;
    levelCover = nextCover;
    width = half;
  }
  atlasCache = { size, levels };
  return atlasCache;
}
// Each tile's share of texels at or over the threshold.
function tileShares(cover, width, tileSize) {
  const shares = [];
  for (let tile = 0; tile < TILES_ACROSS * TILES_ACROSS; tile++) {
    const x0 = (tile % TILES_ACROSS) * tileSize,
      y0 = Math.floor(tile / TILES_ACROSS) * tileSize;
    let over = 0;
    for (let y = 0; y < tileSize; y++) for (let x = 0; x < tileSize; x++) if (cover[(y0 + y) * width + x0 + x] >= COVERED) over++;
    shares.push(over / (tileSize * tileSize));
  }
  return shares;
}
// Scales each tile's coverage in a mipmap (its tiles `tileSize` texels across, or the whole level once a tile is under a
// texel) until the share of its texels over the threshold is the full-size tile's again.
function keepCoverage(cover, width, tileSize, shares) {
  const tiles = width >= TILES_ACROSS ? TILES_ACROSS * TILES_ACROSS : 1,
    span = width >= TILES_ACROSS ? tileSize : width,
    target = width >= TILES_ACROSS ? shares : [shares.reduce((a, b) => a + b, 0) / shares.length];
  for (let tile = 0; tile < tiles; tile++) {
    const x0 = (tile % TILES_ACROSS) * span,
      y0 = Math.floor(tile / TILES_ACROSS) * span,
      share = scale => {
        let over = 0;
        for (let y = 0; y < span; y++) for (let x = 0; x < span; x++) if (cover[(y0 + y) * width + x0 + x] * scale >= COVERED) over++;
        return over / (span * span);
      };
    let low = 0.5,
      high = 8;
    for (let k = 0; k < 14; k++) {
      const mid = (low + high) / 2;
      if (share(mid) < target[tile]) low = mid;
      else high = mid;
    }
    for (let y = 0; y < span; y++)
      for (let x = 0; x < span; x++) {
        const i = (y0 + y) * width + x0 + x;
        cover[i] = Math.min(1, cover[i] * high);
      }
  }
}
function packLevel(tone, cover, width) {
  const data = new Uint8Array(width * width * 2);
  for (let i = 0; i < width * width; i++) {
    data[i * 2] = clamp(Math.round(tone[i] * 200), 0, 255); // tone 1 at 200, so a bright leaf has room above it
    data[i * 2 + 1] = clamp(Math.round(cover[i] * 255), 0, 255);
  }
  return { data, width, height: width };
}

/**
 * How covered the atlas is at [u, v] (0 to 1 over the whole atlas), on its full-size level: what a renderer without the
 * texture (an impostor baker) reads to cut a card out as the shader does.
 * @param {number} u
 * @param {number} v
 * @returns {number} 0 to 1.
 */
export function leafCardCoverage(u, v) {
  const { size, levels } = leafCardAtlas(),
    x = clamp(Math.floor(u * size), 0, size - 1),
    y = clamp(Math.floor(v * size), 0, size - 1);
  return levels[0].data[(y * size + x) * 2 + 1] / 255;
}
