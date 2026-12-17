// Leaf cards: the foliage of the plant kit's crowns. A clump of leaves is many small square cards, each showing a spray of
// leaves cut out of a generated leaf atlas, set through the clump's volume, thicker at its shell and in its lobes, hanging at
// its lower rim, with sky between them. Every card faces both ways and shades as the whole crown does, so a crown reads as one
// soft mass of leaves and never as faceted lumps. Worker-safe: plain arithmetic, no DOM or WebGL.
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';

/**
 * The atlas's tiles, by the leaf they show: `broad` a spray of broad oval leaves on a twig (oaks, beeches, limes), `round` small
 * round leaves (box, myrtle, garden shrubs), `narrow` long narrow leaves (willows, olives, acacias, thorns), `needle` sprays of
 * needles (cedars, firs). A card's tile is `LEAF_CARD_TILES[name]`.
 */
export const LEAF_CARD_TILES = Object.freeze({ broad: 0, round: 1, narrow: 2, needle: 3 });

// The vertex leaf flag (`aLeaf`) of the plant kit: 0 bark, 1 solid foliage, and from LEAF_CARD_BASE a card's corner and tile
// packed in one float (`LEAF_CARD_BASE + tile * 4 + corner`), so a card needs no attribute a solid leaf has not.
export const LEAF_CARD_BASE = 2;
const CORNERS = 4,
  TILES_ACROSS = 2; // the atlas is 2 × 2 tiles

/**
 * The `aLeaf` value of a card's corner: `corner` 0 to 3 runs (0, 0), (1, 0), (1, 1), (0, 1) round the tile.
 * @param {number} tile - The tile (`LEAF_CARD_TILES`).
 * @param {number} corner - The corner, 0 to 3.
 * @returns {number}
 */
export const leafCardCode = (tile, corner) => LEAF_CARD_BASE + tile * CORNERS + corner;

/**
 * A card corner's place in the atlas from its `aLeaf` value, as the shader decodes it (`leafCardGLSL`): written into `out` as
 * [u, v] from 0 to 1 over the whole atlas. Returns false for a vertex that is not a card's.
 * @param {number} code - The vertex's `aLeaf`.
 * @param {number[]} out - Receives [u, v].
 * @returns {boolean}
 */
export function leafCardUv(code, out) {
  const card = Math.round(code) - LEAF_CARD_BASE;
  if (card < 0) return false;
  const tile = Math.floor(card / CORNERS),
    corner = card - tile * CORNERS;
  out[0] = ((tile % TILES_ACROSS) + (corner === 1 || corner === 2 ? 1 - TILE_INSET : TILE_INSET)) / TILES_ACROSS;
  out[1] = (Math.floor(tile / TILES_ACROSS) + (corner >= 2 ? 1 - TILE_INSET : TILE_INSET)) / TILES_ACROSS;
  return true;
}
// A card reads its tile a little inside the tile's edge, so the coarser mipmaps of the neighbouring tile never bleed into it.
const TILE_INSET = 0.02;

/**
 * GLSL that decodes a card corner from its `aLeaf` value (`attribute float aLeaf`) into `vec3(u, v, 1)` over the atlas, or
 * `vec3(0)` for bark and solid foliage: `vec3 leafCardOf(float leaf)`. Matches `leafCardUv`.
 */
export const LEAF_CARD_VERTEX_GLSL = /* glsl */ `
vec3 leafCardOf(float leaf) {
  float card = floor(leaf + 0.5) - ${LEAF_CARD_BASE.toFixed(1)};
  if (card < 0.0) return vec3(0.0);
  float tile = floor(card / ${CORNERS.toFixed(1)});
  float corner = card - tile * ${CORNERS.toFixed(1)};
  vec2 inTile = vec2(corner > 0.5 && corner < 2.5 ? ${(1 - TILE_INSET).toFixed(2)} : ${TILE_INSET.toFixed(2)}, corner > 1.5 ? ${(1 - TILE_INSET).toFixed(2)} : ${TILE_INSET.toFixed(2)});
  return vec3((vec2(mod(tile, ${TILES_ACROSS.toFixed(1)}), floor(tile / ${TILES_ACROSS.toFixed(1)})) + inTile) / ${TILES_ACROSS.toFixed(1)}, 1.0);
}
`;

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
    // the end of a twig and its two side shoots, each crowded with broad oval leaves standing out all round it, more of them
    // up and out than down: a spray as an oak's or a lime's twig carries it
    twig(0.5, 0.18, 0.5, 0.6, 0.012);
    const shoots = [
      [0.5, 0.62, 8],
      [0.33, 0.42, 6],
      [0.67, 0.45, 6],
      [0.5, 0.36, 5],
    ];
    twig(0.5, 0.26, 0.32, 0.36, 0.008);
    twig(0.5, 0.28, 0.68, 0.38, 0.008);
    for (const [x, y, count] of shoots)
      for (let k = 0; k < count; k++) {
        const angle = ((k + random() * 0.6) / count) * TAU,
          lift = Math.sin(angle) < -0.4 ? 0.7 : 1; // the leaves below a shoot are shorter, hidden by it
        leaves.push({
          x: x + (random() - 0.5) * 0.05,
          y: y + (random() - 0.5) * 0.05,
          angle,
          length: lerp(0.26, 0.34, random()) * lift,
          width: lerp(0.3, 0.38, random()),
          tone: lerp(0.78, 1.18, random()),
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
        tone: lerp(0.78, 1.2, random()),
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
        tone: lerp(0.8, 1.16, random()),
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

// ════════════════════════════════════════════════════════════════════════
//  A clump of leaf cards.
// ════════════════════════════════════════════════════════════════════════
const CARD_FILL = 1.7, // cards to a clump's shell, as a share of the shell's area over one card's: they overlap, as leaves do
  MOST_CARDS = 140,
  LEAST_CARDS = 3,
  LOBES = 3, // bulges of a clump's outline
  _m = new THREE.Matrix4(),
  _inverse = new THREE.Matrix4(),
  _normalMatrix = new THREE.Matrix3(),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _tint = [0, 0, 0];

// The surface area of an ellipsoid of half-axes a, b and c (Thomsen's formula, within about 1 %).
function ellipsoidArea(a, b, c) {
  const p = 1.6075;
  return 4 * Math.PI * Math.pow((Math.pow(a * b, p) + Math.pow(a * c, p) + Math.pow(b * c, p)) / 3, 1 / p);
}
const unitInPlace = v => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= length;
  v[1] /= length;
  v[2] /= length;
  return v;
};

/**
 * Adds a clump of leaf cards to a plant's parts: the unit clump (a ball 1 across, centred on its origin) placed by `transform`
 * (turned, moved and scaled into the plant), filled with square cards of the atlas's `leaf` tile, each `card` metres across in
 * the plant whatever the clump's scale, so a flat clump holds flat-lying leaves rather than squashed ones. The cards crowd its
 * shell and its lobes and thin between them, so its outline is ragged and sky shows through; its underside is drawn in
 * (`flat`), and those at its lower rim hang (`droop`). Each card is written on both faces with one normal, bent from its own
 * face towards the way out of the crown (from `crown` if given, else the clump's middle), so a front-face material draws it
 * from either side and the crown is lit as one soft mass. Colours come from `tint(x, y, z, out)` in the unit clump's space,
 * as `addShape` gives them, darkened towards the clump's heart and cooled a little there.
 *
 * @param {{ p: number[], n: number[], c: number[], l: number[] }} parts - The plant's parts (`shapeParts`).
 * @param {THREE.Matrix4} transform - The clump's place, turn and size in the plant. Read at once; a shared matrix is safe.
 * @param {(x: number, y: number, z: number, out: number[]) => void} tint - Linear [r, g, b] at a point of the unit clump.
 * @param {object} [options]
 * @param {number} [options.seed=0] - The clump's own stream: the same seed lays the same cards.
 * @param {string} [options.leaf='broad'] - The atlas tile (`LEAF_CARD_TILES`).
 * @param {number} [options.card=0.7] - Metres across a card.
 * @param {number} [options.density=1] - Cards to the shell, as a share of the kit's fill.
 * @param {number} [options.flat=0.75] - How far the clump's underside is drawn in (1 a full ball).
 * @param {number} [options.droop=0.35] - How far the cards at its lower rim hang, 0 to 1.
 * @param {number} [options.bend=0.8] - How far each card's normal is bent from its face to the way out, 0 to 1.
 * @param {number[]} [options.crown] - [x, y, z] in the plant: the crown's middle, whose outward way the normals take.
 * @param {number} [options.heart=0.72] - How dark the clump's heart is beside its shell (1 for none).
 * @returns {number} The cards written.
 */
export function addLeafCards(parts, transform, tint, options = {}) {
  const { seed = 0, leaf = 'broad', card = 0.7, density = 1, flat = 0.75, droop = 0.35, bend = 0.8, crown = null, heart = 0.72 } = options,
    tile = LEAF_CARD_TILES[leaf] ?? LEAF_CARD_TILES.broad,
    m = _m.copy(transform),
    random = mulberry32(Math.floor(seed * 7919 + 17) >>> 0),
    e = m.elements,
    sx = Math.hypot(e[0], e[1], e[2]),
    sy = Math.hypot(e[4], e[5], e[6]),
    sz = Math.hypot(e[8], e[9], e[10]),
    area = ellipsoidArea(sx * 0.5, sy * 0.5 * (1 + flat) * 0.5, sz * 0.5),
    count = clamp(Math.round((density * CARD_FILL * area) / (card * card)), LEAST_CARDS, MOST_CARDS);
  _inverse.copy(m).invert();
  _normalMatrix.getNormalMatrix(m);
  // the lobes: ways out of the clump where it bulges and its cards crowd
  const lobes = [];
  for (let k = 0; k < LOBES; k++) {
    const y = random() * 1.4 - 0.5,
      a = random() * TAU,
      r = Math.sqrt(Math.max(0, 1 - y * y));
    lobes.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const lobeOf = d => {
    let most = 0;
    for (const c of lobes) most = Math.max(most, Math.exp(-(1 - (d[0] * c[0] + d[1] * c[1] + d[2] * c[2])) * 2.6));
    return most; // 1 at a lobe's middle, falling away from it
  };
  let written = 0;
  for (let tries = 0; written < count && tries < count * 3; tries++) {
    // a way out of the clump, and how far out along it: most cards near the shell, some within
    const y = random() * 2 - 1,
      a = random() * TAU,
      r = Math.sqrt(1 - y * y),
      d = [Math.cos(a) * r, y, Math.sin(a) * r],
      lobe = lobeOf(d);
    if (random() > 0.45 + 0.55 * lobe) continue; // thin between the lobes: gaps for the sky
    const depth = Math.pow(random(), 0.4), // 0 the clump's heart, 1 its shell
      reach = 0.5 * (0.8 + 0.28 * lobe) * lerp(0.25, 1, depth),
      local = [d[0] * reach, d[1] * reach * (d[1] < 0 ? flat : 1), d[2] * reach * 1],
      size = card * lerp(0.8, 1.25, random()),
      low = clamp(-d[1] * 1.6 + 0.2, 0, 1) * depth; // the lower rim's cards hang
    // where the card stands in the plant, and the way out there
    const at = _v.set(local[0], local[1], local[2]).applyMatrix4(m).toArray();
    at[1] -= droop * low * size * 0.45;
    const outward = _w.set(d[0], d[1], d[2]).applyMatrix3(_normalMatrix).normalize().toArray();
    if (crown) {
      const fromCrown = unitInPlace([at[0] - crown[0], (at[1] - crown[1]) * 1.3, at[2] - crown[2]]);
      for (let i = 0; i < 3; i++) outward[i] = outward[i] * 0.35 + fromCrown[i] * 0.65;
      unitInPlace(outward);
    }
    // the card's face: out of the clump, turned at random and a little up to the light
    const face = unitInPlace([
      outward[0] * 0.75 + (random() - 0.5) * 1.3,
      outward[1] * 0.75 + (random() - 0.5) * 1.3 + 0.25,
      outward[2] * 0.75 + (random() - 0.5) * 1.3,
    ]);
    // the tile's foot-to-tip way across the face: out and up, hanging at the lower rim
    const rise = [outward[0] * 0.6, 0.55 - low * droop * 2.2, outward[2] * 0.6],
      dot = rise[0] * face[0] + rise[1] * face[1] + rise[2] * face[2];
    for (let i = 0; i < 3; i++) rise[i] -= face[i] * dot;
    if (Math.hypot(rise[0], rise[1], rise[2]) < 1e-3) rise[0] += 1;
    unitInPlace(rise);
    const side = unitInPlace([
        rise[1] * face[2] - rise[2] * face[1],
        rise[2] * face[0] - rise[0] * face[2],
        rise[0] * face[1] - rise[1] * face[0],
      ]), // rise × face
      half = size / 2,
      shade = lerp(heart, 1, depth) * lerp(0.9, 1.1, random()),
      normal = unitInPlace([
        face[0] * (1 - bend) + outward[0] * bend,
        face[1] * (1 - bend) + outward[1] * bend,
        face[2] * (1 - bend) + outward[2] * bend,
      ]),
      corners = [];
    for (let k = 0; k < CORNERS; k++) {
      const u = k === 1 || k === 2 ? 1 : -1,
        v = k >= 2 ? 1 : -1,
        p = [0, 1, 2].map(i => at[i] + side[i] * u * half + rise[i] * v * half);
      // the corner's colour, from where it stands in the unit clump
      const q = _v.set(p[0], p[1], p[2]).applyMatrix4(_inverse);
      tint(q.x, q.y, q.z, _tint);
      corners.push({
        p,
        c: [_tint[0] * shade, _tint[1] * shade, _tint[2] * shade * (1 + 0.08 * (1 - depth))],
        l: leafCardCode(tile, k),
      });
    }
    // both faces, one normal: 0 1 2, 0 2 3 look along the face; 0 2 1, 0 3 2 the other way
    for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
      const corner = corners[k];
      parts.p.push(corner.p[0], corner.p[1], corner.p[2]);
      parts.n.push(normal[0], normal[1], normal[2]);
      parts.c.push(corner.c[0], corner.c[1], corner.c[2]);
      parts.l.push(corner.l);
    }
    written++;
  }
  return written;
}
