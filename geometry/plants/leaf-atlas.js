/**
 * The leaf atlas of the plant kit's leaf cards (geometry/plants/leaf-cards.js): tiles of leaves drawn in code, each texel two bytes, the
 * leaf's tone and its coverage, with mipmaps that keep each tile's share of covered texels. Worker-safe: plain arithmetic, no DOM or
 * WebGL.
 *
 * ```js
 * const { levels } = leafCardAtlas(256); // and its smaller copies
 * ```
 *
 * @level matter
 * @need leaves for a tree's twigs without an image file
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { boughOf, TILES, TILES_ACROSS, tileLeaves } from './leaf-tiles.js';

// ════════════════════════════════════════════════════════════════════════
//  The leaf atlas: tiles of leaves drawn in code, each texel two bytes, its leaf's tone (dark at its foot and edges,
//  lighter along its blade) and its coverage. Its mipmaps keep each tile's share of covered texels, so a card far off, whose
//  texels are averaged, is cut out as much as near: an alpha-tested crown does not thin to nothing with distance.
// ════════════════════════════════════════════════════════════════════════
const COVERED = 0.5; // the coverage a card's fragment needs to be drawn, as the shader tests it

// Paints one leaf's tone and coverage into a tile of `size` texels whose corner is (x0, y0) in the atlas (`tone`, `cover`: a
// float per texel), over only the texels its bounds reach. A texel is covered by how far its middle lies inside the outline,
// so an edge is smooth from one sample.
function paintLeaf(leaf, tone, cover, atlasSize, x0, y0, size) {
  const { twig, width } = leaf,
    length = leaf.length * size, // in texels from here on, the leaf's foot at (footX, footY)
    footX = leaf.x * size,
    footY = leaf.y * size,
    broad = twig ? width * size : length * width,
    cos = Math.cos(leaf.angle),
    sin = Math.sin(leaf.angle),
    outline = OUTLINES[leaf.shape ?? 'oval'],
    lo = v => clamp(Math.floor(v - broad) - 1, 0, size - 1),
    hi = v => clamp(Math.ceil(v + broad) + 1, 0, size - 1),
    minX = lo(Math.min(footX, footX + cos * length)),
    maxX = hi(Math.max(footX, footX + cos * length)),
    minY = lo(Math.min(footY, footY + sin * length)),
    maxY = hi(Math.max(footY, footY + sin * length)),
    steep = Math.abs(sin) > Math.abs(cos),
    reach = (broad + 1) / Math.max(Math.abs(sin), Math.abs(cos)); // how far along a row or column the leaf's band runs
  if (!(length > 0)) return;
  // along whichever of the rows or columns cross the leaf, only the texels of its band
  for (let row = steep ? minY : minX; row <= (steep ? maxY : maxX); row++) {
    const middle = steep ? footX + ((row + 0.5 - footY) * cos) / sin : footY + ((row + 0.5 - footX) * sin) / cos,
      from = Math.max(steep ? minX : minY, Math.floor(middle - reach)),
      to = Math.min(steep ? maxX : maxY, Math.ceil(middle + reach));
    for (let k = from; k <= to; k++) {
      const tx = steep ? k : row,
        ty = steep ? row : k,
        px = tx + 0.5 - footX,
        py = ty + 0.5 - footY,
        along = (px * cos + py * sin) / length; // 0 at the leaf's foot, 1 at its tip
      if (along < 0 || along > 1) continue;
      const across = Math.abs(py * cos - px * sin),
        half = twig ? broad * (1 - 0.5 * along) : broad * outline(along),
        share = Math.min(1, half + 0.5 - across, 2 * half + (twig ? 0.4 : 0.1));
      if (share <= 0) continue;
      const edge = across / Math.max(half, 0.5),
        i = (y0 + ty) * atlasSize + x0 + tx,
        // darker at a leaf's foot and at its edges, a light midrib down its blade
        shade = twig ? leaf.tone : leaf.tone * (0.72 + 0.28 * along) * (1 - 0.3 * Math.min(1, edge * edge)) * (edge < 0.1 ? 1.12 : 1);
      // a later leaf lies over an earlier one
      tone[i] = lerp(tone[i], shade, share);
      if (share > cover[i]) cover[i] = share;
    }
  }
}

// A leaf's half-width at `t` along it, 0 at its foot to 1 at its tip, as a share of its widest, by its shape.
const OUTLINES = {
  oval: t => 2.6 * Math.sqrt(t) * (1 - t), // widest a third of the way up, running to a point
  // an oak's: narrow at its foot, widest past its middle, its margin in round lobes, blunt at its tip
  lobed: t => Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(t, 1.35)))) * (0.45 + 0.55 * t) * (0.86 + 0.3 * Math.cos(t * 26)),
  needle: t => (t < 0.8 ? 1 : (1 - t) * 5),
  blade: t => Math.min(1, 0.35 + t * 5) * (1 - t * t * t), // a palm's leaflet: long and even, drawn out to a point
};

// Lays a painted spray into a bough's tile at one place, read from the spray made half and half again as small, so a leaf far
// thinner than a texel is still leaf and not fringe.
function laySpray(
  { tone: sprayTone, cover: sprayCover, side },
  { x, y, turn, size: share, tone: shade, slim = 1 },
  tone,
  cover,
  atlasSize,
  x0,
  y0,
  size,
) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn),
    reach = share * size * 0.71, // half the spray's diagonal, in texels
    minX = clamp(Math.floor(x * size - reach), 0, size - 1),
    maxX = clamp(Math.ceil(x * size + reach), 0, size - 1),
    minY = clamp(Math.floor(y * size - reach), 0, size - 1),
    maxY = clamp(Math.ceil(y * size + reach), 0, size - 1),
    step = side / (share * size); // texels of the spray to one of the bough
  for (let ty = minY; ty <= maxY; ty++)
    for (let tx = minX; tx <= maxX; tx++) {
      const px = tx + 0.5 - x * size,
        py = ty + 0.5 - y * size,
        u = ((px * cos + py * sin) * step) / slim + side / 2 - 0.5,
        v = (py * cos - px * sin) * step + side / 2 - 0.5,
        iu = Math.floor(u),
        iv = Math.floor(v);
      if (iu < 0 || iv < 0 || iu >= side - 1 || iv >= side - 1) continue;
      const a = iv * side + iu,
        fu = u - iu,
        fv = v - iv,
        between = from => lerp(lerp(from[a], from[a + 1], fu), lerp(from[a + side], from[a + side + 1], fu), fv),
        share = Math.min(1, between(sprayCover) * 1.15);
      if (share < 0.04) continue;
      const i = (y0 + ty) * atlasSize + x0 + tx;
      tone[i] = lerp(tone[i], between(sprayTone) * shade, share);
      if (share > cover[i]) cover[i] = share;
    }
}
// A painted tile cut out of the atlas and made a quarter as large, its share of covered texels kept.
function sprayMadeSmall(tile, tone, cover, atlasSize, size) {
  let from = { tone: new Float32Array(size * size), cover: new Float32Array(size * size), side: size };
  const x0 = (tile % TILES_ACROSS) * size,
    y0 = Math.floor(tile / TILES_ACROSS) * size;
  let covered = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      from.tone[y * size + x] = tone[(y0 + y) * atlasSize + x0 + x];
      if ((from.cover[y * size + x] = cover[(y0 + y) * atlasSize + x0 + x]) >= COVERED) covered++;
    }
  for (let k = 0; k < 2; k++) from = halved(from);
  keepShare(from.cover, from.side, 0, 0, from.side, covered / (size * size));
  return from;
}
// A square of texels made half as wide: coverage averaged, and the tone of the leaves only, so edges do not darken far off.
function halved({ tone, cover, side }) {
  const half = side / 2,
    next = { tone: new Float32Array(half * half), cover: new Float32Array(half * half), side: half };
  for (let y = 0; y < half; y++)
    for (let x = 0; x < half; x++) {
      const a = y * 2 * side + x * 2,
        b = a + side,
        sum = cover[a] + cover[a + 1] + cover[b] + cover[b + 1],
        toned = tone[a] * cover[a] + tone[a + 1] * cover[a + 1] + tone[b] * cover[b] + tone[b + 1] * cover[b + 1];
      next.cover[y * half + x] = sum / 4;
      next.tone[y * half + x] = sum > 0 ? toned / sum : 0.8;
    }
  return next;
}

const atlases = new Map(); // by size: the page's own, and the small one an impostor baker cuts its leaves by
/**
 * The leaf atlas as two-byte texels (tone, coverage) and its mipmaps, made once a size and kept: `size` texels square (a power
 * of two), its tiles `size / TILES_ACROSS` across. Each mipmap keeps its tiles' share of texels covered at the shader's
 * threshold. A bough's tile is its spray's, painted once and laid small at each of its twigs.
 * @param {number} [size=1024] - Texels to a side.
 * @returns {{ size: number, levels: Array<{ data: Uint8Array, width: number, height: number }> }}
 */
export function leafCardAtlas(size = 1024) {
  if (atlases.has(size)) return atlases.get(size);
  const tone = new Float32Array(size * size).fill(0.8),
    cover = new Float32Array(size * size),
    tileSize = size / TILES_ACROSS,
    corner = tile => [(tile % TILES_ACROSS) * tileSize, Math.floor(tile / TILES_ACROSS) * tileSize],
    boughs = [];
  for (let tile = 0; tile < TILES; tile++) {
    const bough = boughOf(tile);
    if (bough) boughs.push({ tile, ...bough });
    else for (const leaf of tileLeaves(tile)) paintLeaf(leaf, tone, cover, size, ...corner(tile), tileSize);
  }
  for (const { tile, spray, stems, places } of boughs) {
    const small = sprayMadeSmall(spray, tone, cover, size, tileSize);
    for (const stem of stems) paintLeaf(stem, tone, cover, size, ...corner(tile), tileSize);
    for (const place of places) laySpray(small, place, tone, cover, size, ...corner(tile), tileSize);
  }
  const levels = [packLevel(tone, cover, size)];
  const covered = tileShares(cover, size, tileSize);
  let level = { tone, cover, side: size };
  while (level.side > 1) {
    level = halved(level);
    keepCoverage(level.cover, level.side, Math.max(1, tileSize >> levels.length), covered);
    levels.push(packLevel(level.tone, level.cover, level.side));
  }
  const atlas = { size, levels };
  atlases.set(size, atlas);
  return atlas;
}
// Each tile's share of texels at or over the threshold.
function tileShares(cover, width, tileSize) {
  const shares = [];
  for (let tile = 0; tile < TILES; tile++) {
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
  if (width < TILES_ACROSS) return keepShare(cover, width, 0, 0, width, shares.reduce((a, b) => a + b, 0) / shares.length);
  for (let tile = 0; tile < TILES; tile++)
    keepShare(cover, width, (tile % TILES_ACROSS) * tileSize, Math.floor(tile / TILES_ACROSS) * tileSize, tileSize, shares[tile]);
}
const SHARES = new Uint32Array(1025); // texels of a tile by coverage
// The same for one square of `span` texels at (x0, y0) of a level `width` across.
function keepShare(cover, width, x0, y0, span, share) {
  const wanted = Math.round(share * span * span);
  if (wanted < 1) return;
  // the coverage of the last texel that must be drawn: scaled to the threshold, it and every texel over it are
  SHARES.fill(0);
  for (let y = 0; y < span; y++)
    for (let x = 0; x < span; x++) SHARES[Math.floor(cover[(y0 + y) * width + x0 + x] * (SHARES.length - 1))]++;
  let least = SHARES.length,
    drawn = 0;
  while (least > 0 && drawn < wanted) drawn += SHARES[--least];
  const scale = clamp((COVERED + 1e-4) / Math.max(least / (SHARES.length - 1), 1e-6), 0.5, 8);
  for (let y = 0; y < span; y++)
    for (let x = 0; x < span; x++) {
      const i = (y0 + y) * width + x0 + x;
      cover[i] = Math.min(1, cover[i] * scale);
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

const BAKER_SIZE = 256; // texels to a side of the atlas an impostor is cut by: its own texels are far coarser
/**
 * How covered the atlas is at [u, v] (0 to 1 over the whole atlas): what a renderer without the texture (an impostor baker)
 * reads to cut a card out as the shader does.
 * @param {number} u
 * @param {number} v
 * @returns {number} 0 to 1.
 */
export function leafCardCoverage(u, v) {
  const { size, levels } = leafCardAtlas(BAKER_SIZE),
    x = clamp(Math.floor(u * size), 0, size - 1),
    y = clamp(Math.floor(v * size), 0, size - 1);
  return levels[0].data[(y * size + x) * 2 + 1] / 255;
}
