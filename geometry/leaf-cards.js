// Leaf cards: the foliage of the plant kit's crowns. A clump of leaves is many small square cards, each showing a spray of
// leaves cut out of a generated leaf atlas, set through the clump's volume, thicker at its shell and in its lobes, hanging at
// its lower rim, with sky between them. Every card faces both ways and shades as the whole crown does, so a crown reads as one
// soft mass of leaves and never as faceted lumps. Worker-safe: plain arithmetic, no DOM or WebGL.
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { LEAF_CARD_TILES, TILES_ACROSS } from './leaf-atlas.js';

// The vertex leaf flag (`aLeaf`) of the plant kit: 0 bark, 1 solid foliage, and from LEAF_CARD_BASE a card's corner and tile
// packed in one float (`LEAF_CARD_BASE + tile * 4 + corner`), so a card needs no attribute a solid leaf has not.
export const LEAF_CARD_BASE = 2;
// A twig's `aLeaf`: bark in the light and the wind, and cast into no shadow map (it is thinner than the sun's maps' texels, and
// a wood of them would be drawn into every cascade for nothing: the leaf cards' shadow cut drops it).
export const LEAF_TWIG = -1;

/**
 * The leaf cards of the plant kit's tree kinds (`addLeafCards` options), near and far: the atlas tile, metres across a card,
 * and how thickly they fill a clump. A far card stands for several near ones, so a far crown keeps the near one's outline with
 * fewer of them.
 */
export const LEAF_CLUMPS = Object.freeze({
  thorn: { leaf: 'narrow', card: 0.4, density: 0.7 },
  thornFar: { leaf: 'narrow', card: 1, density: 0.9 },
  acacia: { leaf: 'narrow', card: 0.52, density: 0.65, flat: 0.6, droop: 0.15 },
  acaciaFar: { leaf: 'narrow', card: 1.4, density: 0.9, flat: 0.6, droop: 0.15 },
  cedar: { leaf: 'needle', card: 1.2, density: 1.3, flat: 0.8, droop: 0.1 },
  cedarFar: { leaf: 'needle', card: 2.2, density: 1, flat: 0.8, droop: 0.1 },
});

const CORNERS = 4,
  // a kite card's codes follow every square card's: its corners are the foot, the right, the tip and the left of its tile
  KITE_CODES = Object.keys(LEAF_CARD_TILES).length * CORNERS,
  KITE_SIDE = 0.55; // how far up its tile a kite card is widest, where a needle tile's fan is

/**
 * The `aLeaf` value of a card's corner: `corner` 0 to 3 runs (0, 0), (1, 0), (1, 1), (0, 1) round the tile; on a kite card
 * (`kite`) it runs the foot (0.5, 0), the right (1, 0.55), the tip (0.5, 1) and the left (0, 0.55).
 * @param {number} tile - The tile (`LEAF_CARD_TILES`).
 * @param {number} corner - The corner, 0 to 3.
 * @param {boolean} [kite=false] - A kite card's corner.
 * @returns {number}
 */
export const leafCardCode = (tile, corner, kite = false) => LEAF_CARD_BASE + (kite ? KITE_CODES : 0) + tile * CORNERS + corner;

/**
 * A card corner's place in the atlas from its `aLeaf` value, as the shader decodes it (`leafCardGLSL`): written into `out` as
 * [u, v] from 0 to 1 over the whole atlas. Returns false for a vertex that is not a card's.
 * @param {number} code - The vertex's `aLeaf`.
 * @param {number[]} out - Receives [u, v].
 * @returns {boolean}
 */
export function leafCardUv(code, out) {
  let card = Math.round(code) - LEAF_CARD_BASE;
  if (card < 0) return false;
  const kite = card >= KITE_CODES;
  if (kite) card -= KITE_CODES;
  const tile = Math.floor(card / CORNERS),
    corner = card - tile * CORNERS,
    low = TILE_INSET,
    high = 1 - TILE_INSET,
    u = kite ? [0.5, high, 0.5, low][corner] : corner === 1 || corner === 2 ? high : low,
    v = kite ? [low, KITE_SIDE, high, KITE_SIDE][corner] : corner >= 2 ? high : low;
  out[0] = ((tile % TILES_ACROSS) + u) / TILES_ACROSS;
  out[1] = (Math.floor(tile / TILES_ACROSS) + v) / TILES_ACROSS;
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
  bool kite = card > ${(KITE_CODES - 0.5).toFixed(1)};
  if (kite) card -= ${KITE_CODES.toFixed(1)};
  float tile = floor(card / ${CORNERS.toFixed(1)});
  float corner = card - tile * ${CORNERS.toFixed(1)};
  vec2 inTile = vec2(corner > 0.5 && corner < 2.5 ? ${(1 - TILE_INSET).toFixed(2)} : ${TILE_INSET.toFixed(2)}, corner > 1.5 ? ${(1 - TILE_INSET).toFixed(2)} : ${TILE_INSET.toFixed(2)});
  if (kite) inTile = corner < 0.5 ? vec2(0.5, ${TILE_INSET.toFixed(2)}) : corner < 1.5 ? vec2(${(1 - TILE_INSET).toFixed(2)}, ${KITE_SIDE.toFixed(2)}) : corner < 2.5 ? vec2(0.5, ${(1 - TILE_INSET).toFixed(2)}) : vec2(${TILE_INSET.toFixed(2)}, ${KITE_SIDE.toFixed(2)});
  return vec3((vec2(mod(tile, ${TILES_ACROSS.toFixed(1)}), floor(tile / ${TILES_ACROSS.toFixed(1)})) + inTile) / ${TILES_ACROSS.toFixed(1)}, 1.0);
}
`;

/**
 * Writes one leaf card into a plant's parts: a square `size` metres across centred `at`, lying in the plane of `face`, the
 * tile's foot-to-tip way along `rise` (at right angles to `face`), on both faces with the same normals, which lean from `normal`
 * out towards each corner (cupped as a spray is, so the light runs across it and it is never one flat patch).
 * `colour(p, out)` writes a corner's linear [r, g, b] from its place `p` in the plant. With `underside` given, the face turned
 * away from `face` is that share as bright and lit by `normal` mirrored through the card: a spray's shaded underside.
 * @param {{ p: number[], n: number[], c: number[], l: number[] }} parts - The plant's parts (`shapeParts`).
 * @param {number[]} at - The card's middle.
 * @param {number[]} face - The unit way the card faces.
 * @param {number[]} rise - The unit way from the tile's foot to its tip, across the face.
 * @param {number} size - Metres across.
 * @param {number[]} normal - The unit normal it is lit by.
 * @param {number} tile - The atlas tile (`LEAF_CARD_TILES`).
 * @param {(p: number[], out: number[]) => void} colour - A corner's colour.
 * @param {number} [underside] - How bright the far face is beside the near one, if it is to be drawn apart.
 * @param {boolean} [kite=false] - A kite in place of the square: its foot, sides and tip on the tile's, where a fan of needles
 *   lies, with half the square's area and so half the pixels to shade and cut for the same needles.
 */
export function writeLeafCard(parts, at, face, rise, size, normal, tile, colour, underside, kite = false) {
  const side = unitInPlace([
      rise[1] * face[2] - rise[2] * face[1],
      rise[2] * face[0] - rise[0] * face[2],
      rise[0] * face[1] - rise[1] * face[0],
    ]), // rise × face
    half = size / 2,
    corners = [];
  for (let k = 0; k < CORNERS; k++) {
    const u = kite ? [0, 1, 0, -1][k] : k === 1 || k === 2 ? 1 : -1,
      v = kite ? [-1, KITE_SIDE * 2 - 1, 1, KITE_SIDE * 2 - 1][k] : k >= 2 ? 1 : -1,
      p = [0, 1, 2].map(i => at[i] + side[i] * u * half + rise[i] * v * half),
      c = [0, 0, 0];
    colour(p, c);
    corners.push({
      p,
      c,
      l: leafCardCode(tile, k, kite),
      n: unitInPlace([0, 1, 2].map(i => normal[i] + (side[i] * u + rise[i] * v) * CUPPED)),
    });
  }
  // both faces, one normal: 0 1 2, 0 2 3 look along the face; 0 2 1, 0 3 2 the other way (its own, with an underside)
  const ORDER = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2];
  for (let j = 0; j < ORDER.length; j++) {
    const corner = corners[ORDER[j]],
      n = corner.n;
    parts.p.push(corner.p[0], corner.p[1], corner.p[2]);
    parts.l.push(corner.l);
    if (underside === undefined || j < 6) {
      parts.n.push(n[0], n[1], n[2]);
      parts.c.push(corner.c[0], corner.c[1], corner.c[2]);
      continue;
    }
    const d = 2 * (n[0] * face[0] + n[1] * face[1] + n[2] * face[2]);
    parts.n.push(n[0] - d * face[0], n[1] - d * face[1], n[2] - d * face[2]);
    parts.c.push(corner.c[0] * underside, corner.c[1] * underside, corner.c[2] * underside);
  }
}

// ════════════════════════════════════════════════════════════════════════
//  A clump of leaf cards.
// ════════════════════════════════════════════════════════════════════════
const CARD_FILL = 1.7, // cards to a clump's shell, as a share of the shell's area over one card's: they overlap, as leaves do
  MOST_CARDS = 140,
  LEAST_CARDS = 3,
  LOBES = 3, // bulges of a clump's outline
  CUPPED = 0.35, // how far a card's corner normals lean out towards its corners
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
 * the plant whatever the clump's scale, so a flat clump holds flat-lying leaves rather than squashed ones. The cards come in
 * sprays, as a twig's leaves do, which crowd its shell and its lobes and thin between them, so its outline is ragged and sky
 * shows through between the sprays; its underside is drawn in
 * (`flat`), and those at its lower rim hang (`droop`). Each card is written on both faces with the same normals, bent from its
 * own face towards the way out of the crown (from `crown` if given, else the clump's middle) and cupped towards its corners,
 * so a front-face material draws it from either side and the crown is lit as one soft mass with light running over it. Colours come from `tint(x, y, z, out)` in the unit clump's space,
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
 * @param {number} [options.bend=0.7] - How far each card's normal is bent from its face to the way out, 0 to 1: the rest is
 *   the card's own turn, so spray by spray the crown catches the light a little differently.
 * @param {number[]} [options.crown] - [x, y, z] in the plant: the crown's middle, whose outward way the normals take.
 * @param {number} [options.heart=0.6] - How dark the clump's heart is beside its shell (1 for none): its deep shade.
 * @param {number} [options.sprays=4] - Cards to a spray: the cards crowd round the ways out of the clump that the sprays take,
 *   with sky between the sprays (1 for cards each on its own).
 * @returns {number} The cards written.
 */
export function addLeafCards(parts, transform, tint, options = {}) {
  const {
      seed = 0,
      leaf = 'broad',
      card = 0.7,
      density = 1,
      flat = 0.75,
      droop = 0.35,
      bend = 0.7,
      crown = null,
      heart = 0.6,
      sprays = 4,
    } = options,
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
  // the cards come in sprays, as a twig's leaves do: each spray a way out of the clump and a depth, its cards crowded round it,
  // with sky between the sprays. How far a card strays from its spray's way, in the unit clump: about a card and a fifth
  const strays = clamp((card * 1.2) / Math.max(1e-3, Math.min(sx, sz) * 0.5), 0.05, 1.2),
    spray = [0, 0, 0];
  let written = 0,
    sprayLeft = 0,
    sprayDepth = 1,
    sprayLobe = 1;
  for (let tries = 0; written < count && tries < count * 4; tries++) {
    if (sprayLeft <= 0) {
      // a new spray: a way out of the clump, crowding the lobes and thin between them, and how deep in it hangs
      const y = random() * 2 - 1,
        a = random() * TAU,
        r = Math.sqrt(1 - y * y);
      spray[0] = Math.cos(a) * r;
      spray[1] = y;
      spray[2] = Math.sin(a) * r;
      sprayLobe = lobeOf(spray);
      if (random() > 0.3 + 0.7 * sprayLobe) continue; // thin between the lobes: gaps for the sky
      sprayDepth = Math.pow(random(), 0.5); // 0 the clump's heart, 1 its shell
      sprayLeft = sprays;
    }
    sprayLeft--;
    // a card of the spray: its way out strays a little from the spray's, and its depth a little from the spray's
    const d = unitInPlace([
        spray[0] + (random() - 0.5) * strays,
        spray[1] + (random() - 0.5) * strays,
        spray[2] + (random() - 0.5) * strays,
      ]),
      lobe = sprayLobe;
    const depth = clamp(sprayDepth + (random() - 0.5) * 0.2, 0, 1),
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
    const shade = lerp(heart, 1, depth) * (1 - 0.18 * Math.max(0, -d[1])) * lerp(0.9, 1.1, random()), // deep within, and under
      normal = unitInPlace([
        face[0] * (1 - bend) + outward[0] * bend,
        face[1] * (1 - bend) + outward[1] * bend,
        face[2] * (1 - bend) + outward[2] * bend,
      ]),
      cool = 1 + 0.08 * (1 - depth);
    writeLeafCard(parts, at, face, rise, size, normal, tile, (p, out) => {
      // the corner's colour, from where it stands in the unit clump
      const q = _v.set(p[0], p[1], p[2]).applyMatrix4(_inverse);
      tint(q.x, q.y, q.z, _tint);
      out[0] = _tint[0] * shade;
      out[1] = _tint[1] * shade;
      out[2] = _tint[2] * shade * cool;
    });
    written++;
  }
  return written;
}
