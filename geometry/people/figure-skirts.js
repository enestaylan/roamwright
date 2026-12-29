/**
 * What hangs from a person's belt: a tunic's or a fur coat's skirts, a jerkin's, a robe or a gown, ragged or whole.
 *
 * @level part
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { HANGS } from '../bodies/garment-tags.js';
import { loft } from './figure-sculpt.js';
import { SMOOTH, pipes, refined } from './cloth-folds.js';
import { BELT, LEG_L, LEG_R, SHIN_L, SHIN_R, SHOULDERS } from '../bodies/figure-bones.js';
import { BELT_Y } from './figure-trunk.js';

// What hangs from a person's belt (figure-clothes.js): a tunic's or a fur coat's skirts, a jerkin's, a robe or gown
// to the ground. Each is a tube whose front halves follow the legs and shins under them while the rear panel drapes from the belt,
// so sitting or kneeling flares the rear cloth smoothly over benches and stone rims instead of tearing or sinking through seats.

// A garment worn to rags (a look's `ragged`, 0 to 1: furs rotting off a long-dead body): its hem torn into tatters of their own
// lengths, a few torn deep, and its stuff mottled where it has rotted and worn through. TEARS tatters round a hem, RAG metres the
// deepest falls below the hem's line.
const TEARS = 36,
  RAG = 0.075;
/**
 * How far below its line a ragged hem falls at the angle a round it (0 to RAG), for a garment `salt` tells from the others, by the
 * figure kit's `hash`.
 *
 * @returns {number} Metres.
 */
const tatter = (hash, ragged, a, salt) => {
  const h = hash(Math.round((a / TAU) * TEARS), salt, 977);
  return ragged * RAG * h * h;
};
/**
 * How a ragged garment's colour is mottled at the angle a round it and the height y: patches darker and paler by turns.
 *
 * @param {(a: number, b: number, c: number) => number} hash The figure kit's.
 * @returns {number} Times as light.
 */
const rotted = (hash, ragged, a, y) => 1 - ragged * (0.2 - 0.38 * hash(Math.round(a * 5), Math.round(y * 25), 978));
// A fold of cloth round a tube: n pleats of depth amp, starting at phase ph, deeper towards the hem (v).
const pleat =
  (n, amp, ph = 0) =>
  (v, a) =>
    1 + v * amp * Math.cos(a * n + ph) + v * amp * 0.45 * Math.cos(a * (n * 0.5 + 1.5) + 1 + ph);
// The bones a skirt's ring at height y and angle a follows, and how much: the upper belly and hips below the belt stay on the
// pelvis so seated thigh lift cannot cave the front waist inward or drag cloth up into the ribs; below the hip crease the front
// apron blends smoothly across both legs and shins, while the rear arc drapes on BELT so seated and kneeling postures clear seats.
const skirtWeights = [0, 0, 1];
function skirtBones(y, a) {
  const cos = Math.cos(a),
    sin = Math.sin(a),
    leg = cos < 0 ? LEG_L : LEG_R,
    rear = sstep(0.05, -0.48, sin),
    // Front cloth over a belly stays on the pelvis down past the hip pivot (0.93) before following the lifted thigh;
    // rear cloth begins hinging on BELT just below the seat's fullness so tucking clear of a chair back keeps hip depth.
    free = lerp(sstep(0.92, 0.74, y), sstep(0.97, 0.85, y), rear);
  if (free < 1) {
    skirtWeights[0] = rear >= 0.5 ? BELT : leg;
    skirtWeights[1] = 0;
    skirtWeights[2] = free * (rear >= 0.5 ? rear : 1);
    return skirtWeights;
  }
  if (rear > 0) {
    skirtWeights[0] = BELT;
    skirtWeights[1] = y > 0.47 ? leg : leg === LEG_L ? SHIN_L : SHIN_R;
    skirtWeights[2] = rear * lerp(0.76, 1, sstep(0.02, 0.52, y));
    return skirtWeights;
  }
  if (y > 0.52) {
    const span = 0.36 * sstep(0.86, 0.68, y) * sstep(0.12, 0.52, sin);
    skirtWeights[0] = LEG_L;
    skirtWeights[1] = LEG_R;
    skirtWeights[2] = span > 0.01 ? sstep(span, -span, cos) : cos < 0 ? 1 : 0;
  } else {
    const shin = leg === LEG_L ? SHIN_L : SHIN_R,
      shinShare = sstep(0.52, 0.4, y);
    if (shinShare < 1) {
      skirtWeights[0] = shin;
      skirtWeights[1] = leg;
      skirtWeights[2] = shinShare;
    } else {
      const span = 0.38 * sstep(0.4, 0.26, y) * sstep(0.12, 0.52, sin);
      skirtWeights[0] = SHIN_L;
      skirtWeights[1] = SHIN_R;
      skirtWeights[2] = span > 0.01 ? sstep(span, -span, cos) : cos < 0 ? 1 : 0;
    }
  }
  return skirtWeights;
}
/**
 * Skirts hang from under the belt, where they lie on the trunk: each ring below is [height, half-width, depth before the middle,
 * depth behind it] for hips of girth 1 and a trunk of depth 1, wide enough before for the two thighs and behind for the seat.
 * A hem falls a little lower where a pleat stands out than between two.
 * A near body's skirt has folds of its own: uneven, standing out from the skirt's line, `full` times as far at their fullest as
 * the far bodies' even pleats reach.
 */
const SKIRT_SIDES = 28,
  SKIRT_TOP = [1.0, 1.012], // where a skirt begins, under the belt, and its girth over the trunk's there
  SKIRT_SQUARE = 2.5, //       the power of a skirt's section: flatter across the thighs and the seat than an ellipse
  HEM_FALL = 0.004,
  SKIRTS = {
    // a tunic's, to the middle of the thigh
    tunic: {
      rings: [
        [0.93, 0.186, 0.124, 0.146],
        [0.84, 0.198, 0.136, 0.156],
        [0.72, 0.21, 0.15, 0.164],
        [0.58, 0.22, 0.162, 0.172],
      ],
      pleats: 8,
      deep: 0.06,
      full: 2.2,
    },
    // a jerkin's: short and stiff, over the hips (a near body's only: the far bodies' trunk is its colour down to its hem)
    jerkin: {
      rings: [
        [0.955, 0.177, 0.113, 0.137],
        [0.915, 0.186, 0.121, 0.147],
        [0.878, 0.193, 0.127, 0.153],
      ],
      pleats: 4,
      deep: 0.022,
      full: 1,
      stiff: true, // leather: it does not fall in a cloth's finer folds
    },
    // a fur coat's, heavier and longer
    fur: {
      rings: [
        [0.93, 0.19, 0.128, 0.148],
        [0.84, 0.202, 0.14, 0.158],
        [0.7, 0.214, 0.154, 0.168],
        [0.5, 0.226, 0.168, 0.178],
      ],
      pleats: 9,
      deep: 0.1,
      full: 1.3,
      stiff: true,
    },
    // a robe or a gown, to the ground, sweeping back a little as it falls
    robe: {
      rings: [
        [0.93, 0.184, 0.122, 0.146],
        [0.8, 0.196, 0.137, 0.163],
        [0.64, 0.208, 0.152, 0.18],
        [0.52, 0.222, 0.165, 0.195],
        [0.44, 0.232, 0.172, 0.206],
        [0.3, 0.25, 0.186, 0.224],
        [0.1, 0.275, 0.208, 0.254],
        [0.025, 0.29, 0.22, 0.274],
      ],
      pleats: 9,
      deep: 0.075,
      full: 2,
    },
  };
// A near body's skirt: more sides and closer rings (metres apart at most) for its folds, and a hem with its thickness, turned up
// inside ([how far below the hem's line its edge is, how far up inside the cloth is seen, how thick]); a short skirt's folds are
// so much shallower at the sides, where the hands hang beside it (a robe's wearer holds the arms clear instead: skirtClear).
const SKIRT_NEAR = { sides: 32, step: 0.075, hem: [0.004, 0.012, 0.007], shade: 0.46, inside: 0.55, crease: 0.75, sidesFlat: 0.7 },
  SKIRT_SEED = 0x5c1a7e5,
  PLEATS_OUT = 1.45; // how far out a skirt's folds reach at its hem, of their depth (pleat: two waves, the second at 0.45)
// How far out a near skirt's folds reach at their fullest, of the skirt's half-width there, `v` of the way along it.
const foldsOut = (kind, v) => SKIRTS[kind].full * PLEATS_OUT * SKIRTS[kind].deep * v;
// How far along a skirt of a kind the height y is, as its folds deepen: 0 under the belt, 1 at the hem, by its rings.
function alongSkirt(rings, y) {
  const count = rings.length;
  if (y >= rings[0][0]) return clamp((SKIRT_TOP[0] - y) / (SKIRT_TOP[0] - rings[0][0]), 0, 1) / count;
  let i = 1;
  while (i < count - 1 && rings[i][0] > y) i++;
  return (i + clamp((rings[i - 1][0] - y) / (rings[i - 1][0] - rings[i][0]), 0, 1)) / count;
}
/**
 * A skirt of one of those kinds in a cloth, its hem of `hem` (if it has a border), hung from the belt. `tails`: the two ends of a sash
 * hanging down a near skirt from the belt ({ at, wide, low, off, colour }, figure-clothes.js), lying on its folds.
 *
 * @param {string} kind Which kind.
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function skirt(fig, kind, cloth, hem = cloth, tails = null) {
  const { body, w, trunk, lod, seed } = fig,
    { rings, pleats, deep } = SKIRTS[kind],
    wide = trunk.hipGirth,
    hemY = rings[rings.length - 1][0],
    phase = w * 2.5,
    falls = hemY > 0.1, // a hem on the ground does not fall further
    near = !lod,
    rows = near ? refined(rings, [[rings[0][0], hemY, SKIRT_NEAR.step]]) : rings,
    last = rows.length - 1,
    rand = mulberry32(seed ^ SKIRT_SEED),
    ragged = fig.L.ragged ?? 0,
    pipe = near ? pipes(pleats + Math.round(rand() * 2 - 1), rand) : null,
    lofted = rows.map(([y, rx, zf, zb], i) => {
      // below the belt the cloth goes on over a paunch, or a child carried, as the trunk under it does
      const ring = [
        y,
        rx * wide,
        ((zf + zb) / 2) * trunk.depth + trunk.belly(y) / 2,
        0,
        ((zf - zb) / 2) * trunk.depth + trunk.belly(y) / 2,
        kind === 'robe' && y <= rings[rings.length - 2][0] ? hem : cloth,
        0,
      ];
      ring.hem = i === last;
      return ring;
    });
  if (near) {
    // the hem's edge, and the cloth's inner side a little way up
    const [under, up, thick] = SKIRT_NEAR.hem,
      edge = lofted[last],
      turned = (dy, thin) => {
        const ring = edge.slice();
        ring[0] += dy;
        ring[1] -= thin;
        ring[2] -= thin;
        ring.hem = true;
        return ring;
      };
    lofted.push(turned(-under, thick * 0.35), turned(up, thick));
    lofted[lofted.length - 1].inside = true;
  }
  const lay = (p, a, ring) => {
    const square = sstep(SKIRT_TOP[0], 0.9, ring[0]), // from the trunk's own round under the belt
      power = lerp(2, SKIRT_SQUARE, square),
      k = Math.pow(Math.pow(Math.abs(Math.cos(a)), power) + Math.pow(Math.abs(Math.sin(a)), power), -1 / power);
    p[0] *= k;
    p[2] = ring[4] + (p[2] - ring[4]) * k;
    if (falls && ring.hem) p[1] -= near ? 2 * HEM_FALL * pipe(a, 1) : HEM_FALL * (1 + Math.cos(a * pleats + phase));
    if (ragged && ring.hem) p[1] -= tatter(fig.kit.hash, ragged, a, 1);
  };
  if (tails)
    tails.low.forEach((low, i) => {
      // each end lies on the skirt's folds at their fullest, from under the sash down to where it ends
      const rings = [trunk.ring(SKIRT_TOP[0], SKIRT_TOP[1], tails.colour), ...lofted.filter(r => !r.hem && r[0] > low)];
      rings.push(rings[rings.length - 1].slice());
      rings[rings.length - 1][0] = low;
      const hung = rings.map(r => {
        const out = 1 + foldsOut(kind, alongSkirt(SKIRTS[kind].rings, r[0])) + tails.off / r[1],
          ring = [r[0], r[1] * out, r[2] * out, 0, r[4], tails.colour, 0];
        return ring;
      });
      loft(body, 0, 0, 0, hung, 2, {
        joined: true,
        a0: tails.at + (i - 1) * tails.wide * 0.5,
        a1: tails.at + (i - 1) * tails.wide * 0.5 + tails.wide * 0.46,
        crease: SMOOTH,
        kind: fig.cloth,
        sk: skirtBones,
        lay,
        tint: (p, a, ring) => (i ? 0.86 : 1) * (ring[0] === low ? 0.8 : 1),
      });
    });
  loft(body, 0, 0, 0, [trunk.ring(SKIRT_TOP[0], SKIRT_TOP[1], cloth), ...lofted], near ? SKIRT_NEAR.sides : SKIRT_SIDES, {
    joined: true,
    fold: near ? null : pleat(pleats, deep, phase),
    // a near skirt's folds: as far out at their fullest as the pleats, deepening to the hem
    relief: near
      ? (y, a, ring) =>
          foldsOut(kind, alongSkirt(rings, y)) *
          ring[1] *
          pipe(a, alongSkirt(rings, y)) *
          (falls ? 1 - SKIRT_NEAR.sidesFlat * Math.cos(a) ** 4 : 1)
      : null,
    // gathered under the belt, hanging in folds below
    crease: SKIRTS[kind].stiff ? null : near ? y => lerp(SKIRT_NEAR.crease, HANGS, sstep(0, 0.35, alongSkirt(rings, y))) : SMOOTH,
    kind: fig.cloth,
    sk: skirtBones,
    lay,
    // darker in the folds' hollows, and under the belt; a near skirt's inner side is in its own shade
    tint: (p, a, ring) => {
      const v = (BELT_Y - ring[0]) / (BELT_Y - hemY),
        hollow = near
          ? SKIRT_NEAR.shade * Math.sqrt(alongSkirt(rings, ring[0])) * (1 - pipe(a, alongSkirt(rings, ring[0]))) ** 1.5
          : 0.16 * v * (0.5 - 0.5 * Math.cos(a * pleats + phase));
      return (
        (1 - hollow - 0.12 * sstep(0.06, 0, v)) *
        (ring.inside ? SKIRT_NEAR.inside : 1) *
        (ragged ? rotted(fig.kit.hash, ragged, a, ring[0]) : 1)
      );
    },
  });
}
// How far out from the side (radians) the wearer of a skirt (`kind`: a robe's, a tunic's, a fur coat's) holds an arm that hangs
// at rest, so that the hand hangs clear of the skirt instead of in it: the arm hangs from the shoulder at sx, and the skirt's
// widest pleat over the heights the hand hangs at (from the wrist to the fingertips, metres below the shoulder) can stand
// further out than that: a robe's on a woman's hips, and any skirt on broad hips. A hand below the hem hangs clear of it.
const HAND_HANGS = [0.64, 0.68, 0.72, 0.76], // the wrist, the palm and the fingers, below the shoulder
  PALM_HALF = 0.02, //                         half the palm's thickness, across the arm
  SLEEVE_HALF = 0.03, //                       half the width of a robe's sleeve at the wrist (figure-arms.js), wider than the hand in it
  CLOTH_GAP = 0.008; //                        and the hand's least distance from the cloth
/**
 * How far a skirt must stand off so that the legs clear it in a stride.
 *
 * @param {object} fig The figure being built.
 * @param {string} kind The kind of skirt.
 * @returns {object} The distance for each ring of it, metres.
 */
function skirtClear(fig, kind) {
  const { rings } = SKIRTS[kind],
    wide = fig.trunk.hipGirth,
    count = rings.length, // the skirt's rings after the one under the belt: the pleats deepen by ring
    sleeve = kind === 'robe' ? SLEEVE_HALF : PALM_HALF,
    sides = rings[count - 1][0] > 0.1 ? 1 - SKIRT_NEAR.sidesFlat : 1; // a short skirt's folds are shallower at the sides
  let clear = 0;
  for (const hang of HAND_HANGS) {
    const y = SHOULDERS - hang;
    if (y < rings[count - 1][0]) continue;
    let i = 1;
    while (i < count - 1 && rings[i][0] > y) i++;
    const [y0, r0] = rings[i - 1],
      [y1, r1] = rings[i],
      u = clamp((y0 - y) / (y0 - y1), 0, 1),
      v = (i + u) / count, // as the skirt's loft counts its rings (the first is the trunk's under the belt)
      cloth = lerp(r0, r1, u) * wide * (1 + foldsOut(kind, v) * sides); // its widest fold at the side, as a near body has them
    clear = Math.max(clear, Math.asin(clamp((cloth + (hang === HAND_HANGS[0] ? sleeve : PALM_HALF) + CLOTH_GAP - fig.sx) / hang, 0, 1)));
  }
  return clear;
}
/**
 * What a cape hangs over below the belt, where a skirt or a robe is worn (`kind`): how far behind the body's middle and to each side
 * it reaches at height y with its folds, a near body's or a far one's pleats. Widens `under` ({ back, half }) to it.
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function skirtUnder(fig, kind, y, under) {
  if (y >= SKIRT_TOP[0]) return;
  const { rings, deep } = SKIRTS[kind],
    last = rings.length - 1;
  let i = 0;
  while (i < last && rings[i + 1][0] > y) i++;
  const r0 = rings[i],
    r1 = rings[Math.min(i + 1, last)],
    t = r1[0] < r0[0] ? clamp((r0[0] - y) / (r0[0] - r1[0]), 0, 1) : 0,
    out = 1 + (fig.lod ? deep * PLEATS_OUT : foldsOut(kind, 1));
  under.back = Math.max(under.back, lerp(r0[3], r1[3], t) * fig.trunk.depth * out);
  under.half = Math.max(under.half, lerp(r0[1], r1[1], t) * fig.trunk.hipGirth * out);
}

export { rotted, tatter, SKIRTS, skirtClear, skirt, skirtUnder };
