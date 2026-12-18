// Needle sprays: the foliage of the plant kit's conifers. A conifer's bough carries its needles as flat sprays of branchlets
// lying out along it, layered a few deep: a plate lit on its top, dark beneath, ragged and thin at its rim so the sky shows
// through, its outer sprays drooping. Each spray is a small leaf card of the atlas's needle tile (leaf-cards.js), lying nearly
// level with its tip turned away from the bough's root, so a conifer is drawn by the same leaf program and casts the same
// cut-out shadow as every leafy crown. Worker-safe: plain arithmetic, no DOM or WebGL.
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { LEAF_CARD_TILES } from './leaf-atlas.js';
import { writeLeafCard } from './leaf-cards.js';

/**
 * The needle plates of the plant kit's conifers (`addNeedleSprays` options), near and far: metres across a spray's card, how
 * thickly they fill a plate, how much of it is the dark underside, how far its rim droops, how far each spray tilts out of
 * level, the fewest cards a plate has, and how much light its needles give back (a spruce's are dark). A far card stands for several near ones, so a far plate keeps the near one's outline with fewer of them.
 */
export const NEEDLE_PLATES = Object.freeze({
  cedar: { card: 0.75, density: 2.4, under: 0.32, droop: 0.12, tilt: 0.85 },
  cedarFar: { card: 1.6, density: 1.3, under: 0.15, droop: 0.12, tilt: 0.85, least: 2 },
  spruce: { card: 1.25, density: 1.15, under: 0.3, droop: 0.3, tilt: 0.9, light: 0.72 },
  spruceFar: { card: 2.8, density: 0.7, under: 0.15, droop: 0.3, tilt: 0.9, least: 1, light: 0.72 },
  redwood: { card: 1.5, density: 0.75, under: 0.3, droop: 0.22, tilt: 0.85 },
  redwoodFar: { card: 3.2, density: 0.65, under: 0.12, droop: 0.22, tilt: 0.85, least: 1 },
});

const PLATE_FILL = 2.1, // cards to a plate's top, as a share of its area over one card's: they overlap, as branchlets do
  MOST_CARDS = 160,
  RIM = 0.62, // a share of the plate's radius beyond which its sprays thin, letting the sky through
  RIM_LEFT = 0.3, // the share of sprays still standing at the very rim
  SPRAY = 3, // cards to a spray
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
 * Adds a plate of needle sprays to a plant's parts: the unit plate (a disc 1 across in its x-z plane, 1 deep along y, centred on
 * its origin) set by `transform` into the plant, filled with small cards of the atlas's needle tile, `card` metres across in the
 * plant whatever the plate's scale. Each card lies nearly level in the plate (tilted up to `tilt` radians), its tile's foot
 * towards the plate's `root` and its tip away, the sprays a few cards together. The upper sprays are the plate's lit top: their
 * normals lean up and out. The lower ones (`under`, a share) are its shaded underside: darker, leaning more out than up. Every
 * card's lower face is darker again and lit by its normal mirrored through the card, down and out, so a plate seen from below is
 * dark. The sprays thin towards the rim, where the sky shows between them, and the rim's sprays droop (`droop`).
 * Colours come from `tint(x, y, z, out)` in the unit plate's space, as `addShape` gives them.
 *
 * @param {{ p: number[], n: number[], c: number[], l: number[] }} parts - The plant's parts (`shapeParts`).
 * @param {THREE.Matrix4} transform - The plate's place, turn and size in the plant (`needlePlateAlong`). Read at once.
 * @param {(x: number, y: number, z: number, out: number[]) => void} tint - Linear [r, g, b] at a point of the unit plate.
 * @param {object} [options]
 * @param {number} [options.seed=0] - The plate's own stream: the same seed lays the same sprays.
 * @param {number} [options.card=0.6] - Metres across a card.
 * @param {number} [options.density=1] - Cards to the plate, as a share of the kit's fill.
 * @param {number} [options.under=0.3] - The share of cards on the underside.
 * @param {number} [options.droop=0.15] - How far the rim's sprays hang: twice this, in the plate's depths, below its middle at the rim, and their tips tilted down.
 * @param {number} [options.tilt=0.3] - Radians a spray turns out of the plate's level at most.
 * @param {number} [options.least=4] - The fewest cards the plate has, however small: a small plate still reads as sprays.
 * @param {number} [options.light=1] - How much light the needles give back: a dark-needled tree's is less.
 * @param {number[]} [options.root=[-0.5, 0, 0]] - Where the sprays grow from, in the unit plate: its inner end along a bough,
 *   or its middle for a plate round a leader.
 * @returns {number} The cards written.
 */
export function addNeedleSprays(parts, transform, tint, options = {}) {
  const { seed = 0, card = 0.6, density = 1, under = 0.3, droop = 0.15, tilt = 0.3, least = 4, light = 1, root = [-0.5, 0, 0] } = options,
    tile = LEAF_CARD_TILES.needle,
    m = _m.copy(transform),
    random = mulberry32(Math.floor(seed * 7919 + 31) >>> 0),
    e = m.elements,
    sx = Math.hypot(e[0], e[1], e[2]),
    sz = Math.hypot(e[8], e[9], e[10]),
    area = Math.PI * sx * 0.5 * sz * 0.5,
    count = clamp(Math.round((density * PLATE_FILL * area) / (card * card)), least, MOST_CARDS),
    up = _up.set(e[4], e[5], e[6]).normalize().toArray(); // the plate's up in the plant
  _inverse.copy(m).invert();
  const spray = [0, 0];
  let written = 0,
    sprayLeft = 0,
    below = false;
  for (let tries = 0; written < count && tries < count * 4; tries++) {
    if (sprayLeft <= 0) {
      // a new spray: a place on the plate, fewer towards its rim
      const a = random() * TAU,
        r = Math.sqrt(random()) * 0.5;
      if (r > RIM * 0.5 && random() > lerp(1, RIM_LEFT, (r / 0.5 - RIM) / (1 - RIM))) continue;
      spray[0] = Math.cos(a) * r;
      spray[1] = Math.sin(a) * r;
      below = random() < under;
      sprayLeft = SPRAY;
    }
    sprayLeft--;
    const x = spray[0] + (random() - 0.5) * (card / sx) * 0.9,
      z = spray[1] + (random() - 0.5) * (card / sz) * 0.9,
      rim = clamp(Math.hypot(x, z) / 0.5, 0, 1),
      // the top's sprays lie in its upper half and the underside's in its lower, both thinning to the rim, which droops
      depth = (below ? -lerp(0.1, 0.45, random()) : lerp(0.05, 0.5, random())) * (1 - 0.55 * rim * rim) - droop * rim * rim * 2,
      at = _v.set(x, depth, z).applyMatrix4(m).toArray();
    // away from the root, in the plant: the way the spray's tip points
    const out = _w
      .set(x - root[0], 0, z - root[2])
      .transformDirection(m)
      .toArray();
    let flat = out[0] * up[0] + out[1] * up[1] + out[2] * up[2];
    for (let i = 0; i < 3; i++) out[i] -= up[i] * flat;
    unitInPlace(out);
    // turned a little about the plate's up, and tilted out of level, more so at the drooping rim
    const turn = (random() - 0.5) * 1.1,
      ct = Math.cos(turn),
      st = Math.sin(turn),
      across = unitInPlace([up[1] * out[2] - up[2] * out[1], up[2] * out[0] - up[0] * out[2], up[0] * out[1] - up[1] * out[0]]),
      rise = unitInPlace([0, 1, 2].map(i => out[i] * ct + across[i] * st)),
      lean = (random() - 0.5) * 2 * tilt + droop * rim * 1.6, // its tip down at the rim
      roll = (random() - 0.5) * 2 * tilt,
      face = unitInPlace([0, 1, 2].map(i => up[i] + rise[i] * lean + across[i] * roll));
    flat = rise[0] * face[0] + rise[1] * face[1] + rise[2] * face[2];
    for (let i = 0; i < 3; i++) rise[i] -= face[i] * flat;
    unitInPlace(rise);
    // the upper face lit up and out (the underside's sprays more out than up, under the top's), the lower face by the same
    // mirrored through the card: down and out
    const normal = below
        ? unitInPlace([0, 1, 2].map(i => up[i] * 0.35 + out[i] * 0.75 + face[i] * 0.2))
        : unitInPlace([0, 1, 2].map(i => up[i] * (0.8 - 0.35 * rim) + out[i] * (0.25 + 0.4 * rim) + face[i] * 0.25)),
      shade = (below ? UNDER_SHADE : lerp(0.78, 0.95, rim)) * light * lerp(0.9, 1.1, random()),
      size = card * lerp(0.8, 1.2, random());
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
    );
    written++;
  }
  return written;
}
