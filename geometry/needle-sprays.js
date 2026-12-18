// Needle sprays: the foliage of the plant kit's conifers. A conifer's bough carries its needles as flat sprays of branchlets
// lying out along it, layered a few deep: a plate lit on its top, dark beneath, ragged and thin at its rim so the sky shows
// through, its outer sprays drooping. Each spray is a small leaf card of the atlas's needle tile (leaf-cards.js), lying nearly
// level with its tip turned away from the bough's root, so a conifer is drawn by the same leaf program and casts the same
// cut-out shadow as every leafy crown. Worker-safe: plain arithmetic, no DOM or WebGL.
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { LEAF_CARD_TILES } from './leaf-atlas.js';
import { LEAF_TWIG, writeLeafCard } from './leaf-cards.js';

/**
 * The needle plates of the plant kit's conifers (`addNeedleSprays` options), near and far: metres across a spray's card, how
 * thickly they fill a plate, how much of it is the dark underside, how far its rim droops, how far each spray tilts out of
 * level, the fewest cards a plate has, and how much light its needles give back (a spruce's are dark). A far card stands for several near ones, so a far plate keeps the near one's outline with fewer of them.
 */
export const NEEDLE_PLATES = Object.freeze({
  cedar: { card: 0.75, density: 2.1, under: 0.32, droop: 0.12, tilt: 0.85, light: 1.15 },
  cedarFar: { card: 1.6, density: 1.3, under: 0.15, droop: 0.12, tilt: 0.85, least: 2, light: 1.15 },
  spruce: { card: 1.2, density: 0.4, under: 0, droop: 0.7, tilt: 0.9, least: 1, light: 0.9, taper: 1 }, // over a solid bough's outer half
  redwood: { card: 2, density: 0.45, under: 0.15, droop: 0.22, tilt: 0.85, least: 2, taper: 0.5 },
});

const PLATE_FILL = 2.1, // cards to a plate's top, as a share of its area over one card's: they overlap, as branchlets do
  MOST_CARDS = 160,
  TWIG_GAP = 0.8,
  CARD_REACH = 0.8, // the longest a card is, as a share of its plate's length // cards apart that the side twigs leave the stem, either side in turn
  TWIG_ANGLE = 0.85, // radians forward of square to the stem a side twig reaches
  RAGGED = 0.35, // how much short of the plate's outline a twig may stop: its ragged edge
  UNDER_SHADE = 0.55, // how dark the underside's sprays are beside the top's
  UNDERSIDE = 0.5, // and how dark each spray's lower face is beside its upper, which the sun reaches
  _m = new THREE.Matrix4(),
  _inverse = new THREE.Matrix4(),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _up = new THREE.Vector3(),
  _tint = [0, 0, 0];

const unitInPlace = v => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= length;
  v[1] /= length;
  v[2] /= length;
  return v;
};

/**
 * The matrix that sets a unit needle plate along a bough: its root (the unit plate's `-x` end) at `from`, reaching `length`
 * metres out along the level heading `heading` (radians from +x towards +z), `width` metres across and `thickness` metres
 * deep, its far end dipped `dip` radians below level (a drooping bough).
 * @param {number[]} from - [x, y, z]: where the plate's root is.
 * @param {number} heading - Radians: the way it reaches, level.
 * @param {number} length - Metres along.
 * @param {number} width - Metres across.
 * @param {number} thickness - Metres deep.
 * @param {number} [dip=0] - Radians its far end hangs below level.
 * @returns {THREE.Matrix4}
 */
export function needlePlateAlong(from, heading, length, width, thickness, dip = 0) {
  const c = Math.cos(heading),
    s = Math.sin(heading),
    cd = Math.cos(dip),
    sd = Math.sin(dip),
    way = [c * cd, -sd, s * cd]; // along the plate
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(way[0], way[1], way[2]),
    new THREE.Vector3(c * sd, cd, s * sd), // the plate's up, square to its way
    new THREE.Vector3(-s, 0, c),
  );
  m.scale(new THREE.Vector3(length, thickness, width));
  m.setPosition(from[0] + (way[0] * length) / 2, from[1] + (way[1] * length) / 2, from[2] + (way[2] * length) / 2);
  return m;
}

/**
 * Adds a plate of needle sprays to a plant's parts, a bough's flat fishbone: the unit plate (1 long along x from its root at
 * `-x`, 1 across along z, 1 deep along y, centred on its origin) set by `transform` into the plant. A stem runs along its
 * middle from the root to its tip, and side twigs leave it in turn on either side, reaching forward and out to the plate's
 * outline (an oval, or with `taper` a feather broad near the root and narrowing to the tip), each stopping a little short of it
 * at random so the edge is ragged, the twigs' tips swept down at the rim (`droop`). Every card, of the atlas's needle tile,
 * `card` metres across in the plant whatever the plate's scale and kite-shaped (`writeLeafCard`), has its foot on the stem or
 * a twig and fans off it forward, both ways in turn: no spray hangs in the air. The upper cards are the plate's lit top, lying
 * near level and tilted up to `tilt` radians, their normals leaning up and out; the lower ones (`under`, a share) hang below
 * their twig as its shaded underside, darker and leaning more out than up. Every card's lower face is darker again and lit by
 * its normal mirrored through the card, so a plate seen from below is dark. With `wood` the stem and twigs are drawn, three
 * faces each tapering to their tips, `twig` metres thick at their feet (the stem twice that). Nothing is laid below `floor`:
 * a twig that reaches it stops there, so a low bough never sinks into the ground.
 * Colours come from `tint(x, y, z, out)` (and the wood's from `wood`) in the unit plate's space, as `addShape` gives them.
 *
 * @param {{ p: number[], n: number[], c: number[], l: number[] }} parts - The plant's parts (`shapeParts`).
 * @param {THREE.Matrix4} transform - The plate's place, turn and size in the plant (`needlePlateAlong`). Read at once.
 * @param {(x: number, y: number, z: number, out: number[]) => void} tint - Linear [r, g, b] at a point of the unit plate.
 * @param {object} [options]
 * @param {number} [options.seed=0] - The plate's own stream: the same seed lays the same sprays.
 * @param {number} [options.card=0.6] - Metres across a card, or four fifths of the plate's length if that is less.
 * @param {number} [options.density=1] - Cards to the plate, as a share of the kit's fill.
 * @param {number} [options.under=0.3] - The share of cards on the underside.
 * @param {number} [options.droop=0.15] - How far the rim's twigs hang: twice this, in the plate's depths, below its stem at the rim, and their cards' tips tilted down.
 * @param {number} [options.tilt=0.3] - Radians a card turns out of the plate's level at most.
 * @param {number} [options.least=4] - The fewest cards the plate has, however small: a small plate still reads as sprays.
 * @param {number} [options.light=1] - How much light the needles give back: a dark-needled tree's is less.
 * @param {number} [options.taper=0] - From 0, an oval plate, to 1, a feather narrowing from near its root to its tip.
 * @param {((x: number, y: number, z: number, out: number[]) => void) | null} [options.wood=null] - The stem's and twigs' colour, if they are drawn.
 * @param {number} [options.twig=0.02] - Metres thick a twig is at its foot.
 * @param {number} [options.floor=-Infinity] - The plant's height below which nothing is laid.
 * @returns {number} The cards written.
 */
export function addNeedleSprays(parts, transform, tint, options = {}) {
  const {
      seed = 0,
      card: cardWanted = 0.6,
      density = 1,
      under = 0.3,
      droop = 0.15,
      tilt = 0.3,
      least = 4,
      light = 1,
      taper = 0,
      wood = null,
      twig = 0.02,
      floor = -Infinity,
    } = options,
    tile = LEAF_CARD_TILES.needle,
    m = _m.copy(transform),
    random = mulberry32(Math.floor(seed * 7919 + 31) >>> 0),
    e = m.elements,
    sx = Math.hypot(e[0], e[1], e[2]),
    sz = Math.hypot(e[8], e[9], e[10]),
    card = Math.min(cardWanted, sx * CARD_REACH), // a short bough's sprays are no longer than it: a spire stays narrow
    up = _up.set(e[4], e[5], e[6]).normalize().toArray(), // the plate's up in the plant
    count = clamp(Math.round((density * PLATE_FILL * Math.PI * sx * 0.5 * sz * 0.5) / (card * card)), least, MOST_CARDS);
  _inverse.copy(m).invert();
  // the stem, then the side twigs, in the unit plate: [x0, y0, z0, x1, y1, z1] each, the stem first
  const stems = [[-0.5, 0, 0, 0.47, -droop * 1.6, 0]],
    twigs = Math.max(1, Math.round((0.9 * sx) / (card * TWIG_GAP)));
  for (let i = 0; i < twigs; i++) {
    const s = 0.05 + ((i + 0.5 + (random() - 0.5) * 0.5) / twigs) * 0.88, // along the stem, from its root
      side = i % 2 ? 1 : -1,
      reach = halfWidth(s, taper) * lerp(1 - RAGGED, 1.04, random()), // out across the plate, a share of its width
      ahead = (reach * sz) / Math.tan(TWIG_ANGLE + (random() - 0.5) * 0.4) / sx, // forward along it, a share of its length
      end = Math.min(0.49, s + ahead),
      rim = clamp(Math.hypot(end - 0.5, reach) / 0.5, 0, 1);
    if (reach * sz < card * 0.35) continue;
    stems.push([s - 0.5, -droop * 1.6 * s, 0, end - 0.5, -droop * 2 * rim * rim - droop * 1.6 * end, side * reach]);
  }
  // each in the plant, cut at the floor; its length in metres
  const segments = [];
  let total = 0;
  for (const [x0, y0, z0, x1, y1, z1] of stems) {
    const a = _v.set(x0, y0, z0).applyMatrix4(m).toArray(),
      b = _w.set(x1, y1, z1).applyMatrix4(m).toArray();
    if (a[1] < floor) continue;
    if (b[1] < floor) {
      const keep = (a[1] - floor) / (a[1] - b[1]);
      for (let k = 0; k < 3; k++) b[k] = a[k] + (b[k] - a[k]) * keep;
    }
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (length < 0.01) continue;
    segments.push({ a, b, length, rim: Math.min(1, Math.hypot(x1, z1) / 0.5) });
    total += length;
  }
  if (wood) for (let k = 0; k < segments.length; k++) addTwig(parts, segments[k].a, segments[k].b, twig * (k === 0 ? 2 : 1), up, wood);
  const step = total / Math.max(1, count);
  let written = 0;
  for (const { a, b, length, rim: rimEnd } of segments) {
    const way = unitInPlace([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
      n = Math.max(1, Math.round(length / step));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.25 + random() * 0.5) / n,
        foot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
        rim = rimEnd * t,
        below = random() < under,
        size = card * lerp(0.8, 1.2, random()),
        // fanning off the twig forward, to either side in turn, the last on its tip along it
        turn = j === n - 1 && t > 0.8 ? (random() - 0.5) * 0.3 : (j % 2 ? 1 : -1) * lerp(0.3, 0.8, random()),
        lean = (below ? -lerp(0.25, 0.65, random()) : lerp(-0.1, 0.6, random()) * tilt) - droop * rim * 1.6,
        roll = (random() - 0.5) * 1.2 * tilt,
        shadeJitter = lerp(0.9, 1.1, random());
      // the way along the plate, level in it, turned about its up
      const level = [0, 1, 2].map(k => way[k]);
      let flat = level[0] * up[0] + level[1] * up[1] + level[2] * up[2];
      for (let k = 0; k < 3; k++) level[k] -= up[k] * flat;
      unitInPlace(level);
      const across = unitInPlace([
          up[1] * level[2] - up[2] * level[1],
          up[2] * level[0] - up[0] * level[2],
          up[0] * level[1] - up[1] * level[0],
        ]),
        ct = Math.cos(turn),
        st = Math.sin(turn),
        out = [0, 1, 2].map(k => level[k] * ct + across[k] * st),
        cl = Math.cos(lean),
        sl = Math.sin(lean),
        rise = unitInPlace([0, 1, 2].map(k => out[k] * cl + up[k] * sl)),
        side = unitInPlace([rise[1] * up[2] - rise[2] * up[1], rise[2] * up[0] - rise[0] * up[2], rise[0] * up[1] - rise[1] * up[0]]),
        upright = unitInPlace([
          side[1] * rise[2] - side[2] * rise[1],
          side[2] * rise[0] - side[0] * rise[2],
          side[0] * rise[1] - side[1] * rise[0],
        ]),
        face = unitInPlace([0, 1, 2].map(k => upright[k] * Math.cos(roll) + side[k] * Math.sin(roll))),
        at = [0, 1, 2].map(k => foot[k] + rise[k] * size * 0.42);
      if (at[1] - size * 0.5 < floor) continue;
      flat = face[0] * up[0] + face[1] * up[1] + face[2] * up[2];
      if (flat < 0) for (let k = 0; k < 3; k++) face[k] = -face[k];
      // the upper face lit up and out (the underside's more out than up), the lower face by the same mirrored through the card
      const normal = below
          ? unitInPlace([0, 1, 2].map(k => up[k] * 0.35 + out[k] * 0.75 + face[k] * 0.2))
          : unitInPlace([0, 1, 2].map(k => up[k] * (0.8 - 0.35 * rim) + out[k] * (0.25 + 0.4 * rim) + face[k] * 0.25)),
        shade = (below ? UNDER_SHADE : lerp(0.78, 0.95, rim)) * light * shadeJitter;
      writeLeafCard(
        parts,
        at,
        face,
        rise,
        size,
        normal,
        tile,
        (p, colour) => {
          const q = _v.set(p[0], p[1], p[2]).applyMatrix4(_inverse);
          tint(q.x, q.y, q.z, _tint);
          colour[0] = _tint[0] * shade;
          colour[1] = _tint[1] * shade;
          colour[2] = _tint[2] * shade * (below ? 1.06 : 1);
        },
        UNDERSIDE,
        true,
      );
      written++;
    }
  }
  return written;
}

// How far out a plate reaches at `s` along it (0 at its root, 1 at its tip), as a share of its width: an oval, or a feather.
function halfWidth(s, taper) {
  const oval = Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)),
    feather = (Math.min(1, s / 0.18) * Math.pow(1 - s, 0.75)) / 0.86;
  return 0.5 * lerp(oval, Math.min(1, feather), taper);
}

/**
 * Appends a needle plate as one solid feather, for a far tree (or the core of a near one) drawn by the hundred: no cut-out, so
 * early depth keeps a wood of them cheap. In the unit plate (`needlePlateAlong`) its root is at -x and its tip at +x; it is as
 * wide along it as a plate of sprays of the same `taper`, notched at every other point of its rim, its rim swept below its
 * ridge and its tip hanging; the top a fan from the ridge round the rim, the underside two triangles, darker.
 * @param {{ p: number[], n: number[], c: number[], l: number[] }} parts - Shape parts to append to.
 * @param {THREE.Matrix4} transform - Places the unit plate (`needlePlateAlong`).
 * @param {(x: number, y: number, z: number, out: number[]) => void} tint - Colours a point (unit plate coordinates).
 * @param {object} options
 * @param {() => number} options.random - Notches each plate its own way.
 * @param {number} [options.taper=1] - 0 an oval, 1 a feather widest near its root, as `addNeedleSprays`'s.
 * @param {number[]} [options.light=[1, 1, 1]] - Multiplies the top's colour, channel by channel.
 * @param {number} [options.under=0.55] - The underside's colour, as a share of the top's.
 * @param {number} [options.droop=0.9] - How far its tip hangs below its rim's root, in plate thicknesses.
 * @param {number} [options.floor=-Infinity] - The plant's height it is cut at: whatever hangs lower lies along it.
 */
export function addNeedleFeather(
  parts,
  transform,
  tint,
  { random, taper = 1, light = [1, 1, 1], under = 0.55, droop = 0.9, floor = -Infinity },
) {
  const at = taper > 0.75 ? [0.2, 0.38, 0.56] : [0.18, 0.4, 0.62, 0.8],
    rim = (s, half, side) => [s - 0.5, -0.3 - droop * s * s, side * half],
    side = k =>
      at.map((s, i) => {
        const along = s + (random() - 0.5) * 0.08;
        return rim(along, halfWidth(s, taper) * (i % 2 ? 0.75 + random() * 0.35 : 0.9 + random() * 0.2), k);
      }),
    left = side(-1),
    right = side(1),
    root = [-0.5, 0.2, 0],
    tip = rim(1, 0, 1),
    loop = [root, ...left, tip, ...right.reverse()],
    ridge = [0.05, 0.25, 0],
    wide = at.reduce((best, s, i) => (halfWidth(s, taper) > halfWidth(at[best], taper) ? i : best), 0),
    top = [],
    beneath = [root, left[wide], tip, root, tip, right[right.length - 1 - wide]];
  for (let i = 0; i < loop.length; i++) top.push(ridge, loop[(i + 1) % loop.length], loop[i]);
  writeFeather(parts, transform, tint, top, light, 1, floor);
  writeFeather(parts, transform, tint, beneath, light, under, floor);
}
// Writes triangles given in the unit plate, placed by `transform` and cut at `floor`, each with its own face's normal, solid
// foliage.
function writeFeather(parts, transform, tint, corners, light, shade, floor) {
  const e = transform.elements,
    place = ([x, y, z]) => [
      e[0] * x + e[4] * y + e[8] * z + e[12],
      Math.max(floor, e[1] * x + e[5] * y + e[9] * z + e[13]),
      e[2] * x + e[6] * y + e[10] * z + e[14],
    ];
  for (let k = 0; k < corners.length; k += 3) {
    const [a, b, c] = corners.slice(k, k + 3).map(place),
      normal = unitInPlace([
        (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
      ]);
    for (let j = 0; j < 3; j++) {
      const local = corners[k + j],
        point = [a, b, c][j];
      tint(local[0], local[1], local[2], _tint);
      parts.p.push(point[0], point[1], point[2]);
      parts.n.push(normal[0], normal[1], normal[2]);
      parts.c.push(_tint[0] * light[0] * shade, _tint[1] * light[1] * shade, _tint[2] * light[2] * shade);
      parts.l.push(1);
    }
  }
}

// A twig (`LEAF_TWIG`: bark that casts no shadow) from `a` to `b`: three faces from a triangle `radius` metres round `a` to a point at `b`, coloured by `wood`, bark.
function addTwig(parts, a, b, radius, up, wood) {
  const way = unitInPlace([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  let one = [way[1] * up[2] - way[2] * up[1], way[2] * up[0] - way[0] * up[2], way[0] * up[1] - way[1] * up[0]];
  if (Math.hypot(one[0], one[1], one[2]) < 1e-4) one = [1, 0, 0];
  unitInPlace(one);
  const two = unitInPlace([way[1] * one[2] - way[2] * one[1], way[2] * one[0] - way[0] * one[2], way[0] * one[1] - way[1] * one[0]]),
    // the ring turned so that its first face would look straight up: that face, under the sprays, is left out
    upward = Math.atan2(up[0] * two[0] + up[1] * two[1] + up[2] * two[2], up[0] * one[0] + up[1] * one[1] + up[2] * one[2]),
    ring = [0, 1, 2].map(k => {
      const angle = upward - TAU / 6 + (k / 3) * TAU;
      return [0, 1, 2].map(i => a[i] + (one[i] * Math.cos(angle) + two[i] * Math.sin(angle)) * radius);
    });
  for (let k = 1; k < 3; k++) {
    const p = ring[k],
      q = ring[(k + 1) % 3],
      mid = upward + (k / 3) * TAU,
      normal = unitInPlace([0, 1, 2].map(i => one[i] * Math.cos(mid) + two[i] * Math.sin(mid)));
    for (const v of [p, q, b]) {
      const local = _v.set(v[0], v[1], v[2]).applyMatrix4(_inverse);
      wood(local.x, local.y, local.z, _tint);
      parts.p.push(v[0], v[1], v[2]);
      parts.n.push(normal[0], normal[1], normal[2]);
      parts.c.push(_tint[0], _tint[1], _tint[2]);
      parts.l.push(LEAF_TWIG);
    }
  }
}
