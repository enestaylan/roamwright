/**
 * The hair of a head, in the cut the look names. A near head's is a mass that follows the skull and thins out at the hairline
 * (figure-hair-patch.js), locks that lie on it along the lie of the cut (hair-locks.js), and what hangs or is gathered behind
 * (figure-hair-hangs.js), all one patch of hair whose strands the material draws (figure-hair-patch.js). A far head's is one layer as full
 * as all of that (figure-hair-far.js).
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { OVER, bind, fall, fallShape, farHair } from './figure-hair-far.js';
import { layFall, nearFall, nearTie } from './figure-hair-hangs.js';
import { nearFallRings } from './hair-gathers.js';
import { growMass, hairPatch, massOf, shellOf } from './figure-hair-patch.js';
import { roundPole } from './hair-shell.js';
import { drawLock, hangLock, layLock } from './hair-locks.js';

/** How the skin at the hairline darkens towards the hair's colour: `roots` how much of it, `skin` how strongly. */
const CROWN = new THREE.Vector3(0, 0.8, -0.6), // where the hair turns about, at the back of the top of the head
  GOLDEN = Math.PI * (3 - Math.sqrt(5)),
  UNDER = 0.78, // the mass under the locks is in their shadow
  // hair is darker at its roots: the skin at the hairline darkens toward so much of the hair's colour, by so much (figure-head.js),
  // and the mass begins in that colour,
  HAIR_EDGE = { roots: 0.6, skin: 0.7 },
  EDGE_WIDE = 0.035, // reaching its own this far inside the hairline (as the hairline is measured)
  bell = (v, c, s2) => Math.exp((-(v - c) * (v - c)) / s2),
  usual = () => 0.7, // a hairline at the usual height of a forehead
  sweptLine = x => 0.73 + 0.05 * bell(Math.abs(x), 0.45, 0.05),
  fringeLine = x => 0.57 - 0.03 * Math.cos(x * 7),
  thinLine = x => 0.8 + 0.14 * bell(Math.abs(x), 0.42, 0.04); // drawn back at the temples

const _f = new THREE.Vector3(),
  _root = new THREE.Vector3();
// The lie of the hair at a direction from the head's middle: out from the crown, drawn back toward a point behind the head, or
// down from a parting.
const fromCrown = (d, out) =>
    out
      .copy(d)
      .addScaledVector(CROWN, -d.dot(CROWN) / CROWN.lengthSq())
      .addScaledVector(_f.crossVectors(CROWN, d), 0.35), // with the turn of a whorl
  drawnBack = (d, out) => out.set(-d.x * 0.25, -0.3 - 0.5 * Math.max(0, d.y - 0.3), -1),
  fromParting = at => (d, out) => out.set(Math.sign(d.x - at) * (0.5 + 0.5 * Math.abs(d.x - at)), -0.55, -0.3),
  // a short cut lies out from the crown, but over the brow it is pushed up and to one side instead of falling into the eyes
  offTheBrow = (d, out) => {
    fromCrown(d, out);
    return out.lerp(_f.set(d.x > -0.12 ? 0.9 : -0.9, 0.25, -0.3), 0.85 * sstep(0.15, 0.7, d.z) * sstep(0.3, 0.6, d.y));
  };
// The pole a cut's hair lies away from or is drawn to, which its strands run to: the crown's whorl, the top of the head under
// a parting, the nape where a tail is tied, the knot.
const AT_CROWN = [0, 0.8, -0.6],
  ON_TOP = [0, 1, -0.1],
  AT_NAPE = [0, -0.45, -0.9],
  AT_BUN = [0, 0.55, -0.85],
  AT_KNOT = [0, 1, -0.3],
  drawnTo = pole => (d, out) => out.set(pole[0] - d.x, pole[1] - d.y, pole[2] - d.z);

// A cut. line(x): the hairline over the brow; nape: the hairline at the neck; bare(x, y, z): where a balding head has none.
// far: how far the far mesh's one layer stands off the skull; n, grain: that layer's roughness and the lie of its strands
// (capFn); drop: how far the hair hangs below the ears; tint: how much scalp shows through. falls: the height above the ground
// to which long hair hangs down the back; thick: how full that fall is.
// A near head's: over: how much of that layer's standing is the locks', not the mass's; lumps, lumpy: the mass's lumps
// (figure-hair-patch.js); pole: where its strands run to. roots: how many locks are tried over the whole head; flow: their lie;
// len(d): their length (metres); segs; wide: half a lock's width; rise and tip: how far a lock climbs over those below by its
// end, and how far its tip stands up besides (metres); wave and coil: how far it winds from side to side and how fast; curl:
// how far it turns at each step; neck: how far they are kept from the axis of the neck.
const SHORT = {
    far: 1.055,
    n: 0.02,
    over: 0.02,
    lumps: 0.004,
    pole: AT_CROWN,
    roots: 980, // many narrow locks: a few broad ones read as shards of slate
    flow: offTheBrow,
    len: () => 0.05,
    segs: 4,
    wide: 0.0029,
    rise: 0.0022,
    tip: 0.003,
    neck: 0.072,
  },
  LONG = {
    far: 1.045,
    n: 0.02,
    over: 0.012,
    pole: ON_TOP,
    roots: 400,
    wide: 0.0052,
    neck: 0.116, // long locks hang over the fall of hair behind, not through it
    falls: 1.3,
  },
  TIED = {
    far: 1.03,
    n: 0.012,
    grain: 1,
    over: 0.006,
    pole: AT_NAPE,
    line: sweptLine,
    roots: 190,
    flow: drawnBack,
    len: () => 0.13,
    segs: 9,
    wide: 0.0045,
    rise: 0.0012,
    tip: 0.0006, // combed flat to the head
    neck: 0.072,
  };
// the locks over the brow of a cut with a fringe
const FRINGE = { flow: (d, out) => out.set(d.x * 0.4, -0.5, 1), len: () => 0.045, segs: 4, wide: 0.0055, rise: 0.0015, tip: 0.002 };
const CUTS = {
  short: SHORT,
  receding: { ...SHORT, line: thinLine, len: () => 0.035, segs: 4 },
  fringe: { ...SHORT, line: fringeLine, flow: fromCrown, len: d => 0.045 + 0.02 * sstep(0.2, 0.7, d.z) },
  parted: { ...SHORT, line: x => 0.72 - 0.1 * sstep(-0.25, 0.55, x), flow: fromParting(-0.27), pole: ON_TOP, len: () => 0.06 },
  wavy: {
    ...SHORT,
    roots: 620,
    len: () => 0.075,
    segs: 5,
    tip: 0.005,
    rise: 0.0035,
    wide: 0.004,
    wave: 0.55,
    coil: 1.2,
    far: 1.16,
    over: 0.05,
    lumps: 0.029,
    lumpy: 6,
  },
  curly: {
    ...SHORT,
    line: x => 0.61 + 0.05 * Math.sin(13 * x),
    roots: 860,
    flow: fromCrown,
    len: () => 0.04,
    segs: 5,
    tip: 0.004,
    rise: 0.003,
    curl: 0.68,
    wide: 0.003,
    far: 1.19,
    over: 0.055,
    lumps: 0.046,
    lumpy: 9,
  },
  wild: {
    ...SHORT,
    roots: 380,
    len: d => 0.14 * (1 - 0.55 * sstep(0.1, 0.5, d.z)), // shorter over the brow
    segs: 8,
    wide: 0.007,
    rise: 0.004,
    tip: 0.012,
    wave: 0.4,
    coil: 1.1,
    far: 1.11,
    over: 0.04,
    lumps: 0.02,
    drop: 0.3,
  },
  cropped: { far: 0.99, n: 0.012, over: 0.005, pole: AT_CROWN, line: () => 0.73, tint: 0.3, roots: 0 },
  // a bald crown with hair at the sides and back
  balding: {
    ...SHORT,
    bare: (x, y, z) => y - lerp(0.52, -0.3, sstep(-0.1, 0.5, z)),
    flow: (d, out) => out.set(d.x * 0.3, -1, -0.4),
    pole: ON_TOP,
    len: () => 0.05,
  },
  swept: TIED,
  tail: TIED,
  bun: { ...TIED, flow: drawnTo(AT_BUN), pole: AT_BUN },
  plait: TIED,
  topknot: { ...TIED, flow: drawnTo(AT_KNOT), pole: AT_KNOT },
  braids: { ...TIED, far: 1.04, over: 0.012 },
  long: LONG,
  long1: { ...LONG, line: x => 0.7 + 0.07 * bell(x, 0, 0.012) }, // parted in the middle
  long2: { ...LONG, line: sweptLine, grain: 1, pole: AT_NAPE }, // drawn straight back
  long3: { ...LONG, line: fringeLine, fringe: 1, pole: AT_CROWN }, // with a fringe
  mane: { ...LONG, pole: AT_CROWN, far: 1.09, over: 0.03, lumps: 0.01, falls: 1.02, thick: 1.25 },
  bob: { ...LONG, line: fringeLine, nape: -0.74, fringe: 1, pole: AT_CROWN, far: 1.05, drop: 0.32, falls: 1.535 }, // cut off at the jaw
};
const POOL_WOMAN = ['bun', 'plait', 'bob', 'tail'],
  POOL_GREY = ['receding', 'short', 'balding', 'swept', 'cropped', 'wavy'],
  POOL_MAN = ['short', 'parted', 'cropped', 'swept', 'curly', 'fringe', 'receding', 'tail', 'wavy', 'topknot', 'curly', 'short'],
  FALL_OFF = 0.0015, // how far off the mass the fall of long hair begins (metres)
  BASE_LIFT = 0.0009, // the least a lock lies off the mass (metres): nearer, the two would show through each other
  HANG_IN = 0.14, // how far inside the hairline over the brow the first locks of long hair combed back take root,
  FRINGE_IN = 0.3, //   and those of a fringe, which lie forward over the mass to its edge
  // a lock of long hair: its lengths over the head and hanging, its lift off the mass, how it wavers, and the height at which it
  // leaves the head for the fall (a share of the head's): the top of the fall
  HANG = { combed: 6, segs: 7, lift: 0.003, sway: 0.05, from: 0.3 },
  // where the mass of long hair lies under the fall, at a direction: behind the face, below where the locks leave the head
  underFall = d => sstep(HANG.from + 0.12, HANG.from - 0.1, d.y) * sstep(0.3, 0.05, d.z);

// The locks of a cut, grown from roots spread evenly over the scalp inside the hairline. Long hair is combed back over the head
// and hangs over the fall behind; where the cut has a fringe, the locks over the brow are short and lie forward instead.
function locks(fig, head, patch, cut, mass, fallen) {
  const { hair, seed, sw: shoulderBreadth, HY: headHeight } = fig,
    hash = fig.kit.hash,
    { inHair } = mass,
    direction = new THREE.Vector3(),
    salt = seed & 1023;
  for (let i = 0; i < cut.roots; i++) {
    const y = 1 - (2 * (i + 0.5)) / cut.roots,
      r = Math.sqrt(1 - y * y),
      a = i * GOLDEN;
    direction.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const fringe = cut.fringe && direction.z > 0.3 && direction.y < 0.86,
      hangs = fallen && !fringe,
      within = inHair(direction.x, direction.y, direction.z);
    if (within < (fringe ? FRINGE_IN : hangs ? HANG_IN * sstep(-0.2, 0.3, direction.z) + 0.04 : 0.04)) continue; // over the brow the mass makes the hairline
    if (hangs && direction.y < HANG.from + 0.05) continue; // what grows under the fall is not seen
    const chance = hash(i, 7, salt),
      kind = fringe ? FRINGE : cut,
      path = hangs
        ? hangLock(mass, _root.copy(direction), {
            round:
              Math.min(TAU - 0.2, Math.max(Math.PI + 0.2, Math.atan2(-Math.abs(direction.z) - 0.35, direction.x) + TAU)) +
              (chance - 0.5) * 0.25,
            shape: at => fallen.at(at + headHeight),
            end: fallen.end - headHeight + 0.02 - 0.05 * hash(i, 5, salt), // to the fall's hem, or a little past it
            from: HANG.from,
            combed: HANG.combed,
            segs: HANG.segs,
            lift: HANG.lift * hash(i, 3, salt),
            sway: HANG.sway,
            phase: chance * TAU,
          })
        : layLock(mass, _root.copy(direction), {
            flow: kind.flow,
            aside: [(chance - 0.5) * 0.3, (hash(i, 5, salt) - 0.5) * 0.3],
            length: kind.len(direction) * (0.75 + 0.5 * chance) * (0.45 + 0.55 * sstep(0.04, 0.5, within)), // shorter at the hairline
            segs: kind.segs,
            base: BASE_LIFT * (1 + hash(i, 3, salt)),
            rise: kind.rise * (0.6 + 0.8 * hash(i, 17, salt)),
            tip: kind.tip * (0.3 + 1.4 * hash(i, 19, salt)),
            wave: cut.wave || 0,
            coil: cut.coil || 0,
            curl: (cut.curl || 0) * (chance < 0.5 ? -1 : 1),
            phase: chance * TAU,
            neck: cut.neck,
            shoulder: 0.172 * shoulderBreadth + 0.03,
          });
    drawLock(patch, head.place, mass, path, {
      half: kind.wide * (0.75 + 0.5 * hash(i, 11, salt)),
      colour: hair,
      tone: 0.96 + 0.08 * hash(i, 13, salt),
      strand: chance * 40,
    });
  }
}

/**
 * The cut of a head's hair: the look's, or one that suits the person, picked by their seed. key: its name; inHair(x, y, z): how far a
 * direction from the head's middle lies inside the hairline (below 0: bare skin). None for a bald head, or one whose hair is hidden
 * under a hood or a helmet (a skull without hair of its own may wear a helm: createFigureBuilder, bareSkull).
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 * @returns {object | null} The cut.
 */
function hairCut(fig) {
  const { L, fem, hair, age } = fig,
    grey = age || (hair[0] > 0.2 && Math.max(hair[0], hair[1], hair[2]) - Math.min(hair[0], hair[1], hair[2]) < 0.1),
    pool = fem ? POOL_WOMAN : grey ? POOL_GREY : POOL_MAN,
    named = L.hairStyle || pool[Math.min(pool.length - 1, (fig.hairPick * pool.length) | 0)],
    style = fig.kit.hairCuts[named]?.like ?? named; // a world's own cut is worn by a figure built in steps as the one it says it is like
  if (style === 'bald' || (L.hood && !L.hoodDown) || (L.helm && !L.helmHair) || (L.skull && !L.hairStyle)) return null;
  const key = style === 'long' && !fig.sheen ? 'long' + (1 + Math.min(2, (fig.lengthPick * 3) | 0)) : style, // long hair is varied at the front
    cut = CUTS[key] || CUTS.short,
    line = cut.line || usual,
    nape = cut.nape ?? -0.62;
  return {
    style,
    key,
    cut,
    inHair: (x, y, z) => Math.min(y - lerp(line(x), nape, sstep(0.55, -0.35, z)), cut.bare ? -cut.bare(x, y, z) : 1),
  };
}

// The fall of a near head's long hair: the cut's, begun on the mass where the long locks leave the head.
function nearFallOf(fig, cut, mass) {
  const { rings, end } = fallShape(fig, cut),
    round = Math.sqrt(1 - HANG.from * HANG.from),
    side = mass.at(_root.set(round, HANG.from, 0), 0, _f).x,
    back = -mass.at(_root.set(0, HANG.from, -round), 0, _f).z,
    fallen = nearFallRings(rings, [fig.HY + _f.y, side + FALL_OFF, back + FALL_OFF, 0]);
  fallen.end = end;
  return fallen;
}

// Grows a near head's hair in its cut.
function nearHair(fig, head) {
  const { body, hair, skin, seed } = fig,
    { style, key, cut, inHair } = head.cut,
    stand = cut.far - cut.over,
    mass = massOf({
      scale: [OVER[0] * stand, OVER[1] * stand, OVER[2] * stand],
      inHair,
      drop: cut.drop,
      lumps: cut.lumps,
      lumpy: cut.lumpy,
      tucked: cut.falls ? underFall : null,
    }),
    fallen = cut.falls ? nearFallOf(fig, cut, mass) : null,
    full = cut.tint ? hair.map((v, i) => lerp(v, skin[i], cut.tint)) : hair,
    layer = dim(full, cut.roots ? UNDER : 1),
    edge = skin.map((v, i) => lerp(v, hair[i] * HAIR_EDGE.roots, HAIR_EDGE.skin)),
    patch = { points: [], triangles: [] };
  growMass(fig, head, shellOf(key, mass, roundPole(cut.pole)), (inside, x, y, z, out) => {
    // from the skin's colour at the hairline to the hair's own
    const own = sstep(0, EDGE_WIDE, inside),
      tone = 0.94 + 0.06 * Math.sin(x * 9 + z * 7) * Math.sin(y * 8 - z * 5);
    for (let i = 0; i < 3; i++) out[i] = lerp(edge[i], layer[i] * tone, own);
  });
  if (cut.roots) locks(fig, head, patch, cut, mass, fallen);
  if (fallen) nearFall(patch, fallen.rings, { colour: dim(hair, UNDER), salt: seed & 1023, hash: fig.kit.hash, laid: !!fig.L.laid });
  if (fallen && fig.L.laid) layFall(patch, 0, fallen);
  bind(fig, head, style);
  nearTie(patch, fig, head, style, mass);
  hairPatch(body, patch.points, patch.triangles);
}

/**
 * Grows the hair of a head in its cut (head.cut, from hairCut). Returns the cut's name.
 *
 * @param {boolean} [underHelm=false] Only what shows under a helmet.
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function growHair(fig, head, underHelm = false) {
  if (!head.cut) return '';
  if (underHelm) {
    const { cut } = head.cut;
    if (!cut.falls) return '';
    if (fig.lod) fall(fig, cut);
    else {
      const patch = { points: [], triangles: [] },
        { rings } = fallShape(fig, cut);
      nearFall(patch, rings, { colour: fig.hair, salt: fig.seed & 1023, hash: fig.kit.hash, laid: !!fig.L.laid });
      if (fig.L.laid) layFall(patch, 0, nearFallRings(rings, rings[0]));
      hairPatch(fig.body, patch.points, patch.triangles);
    }
  } else if (fig.lod) farHair(fig, head);
  else nearHair(fig, head);
  return head.cut.key;
}

export { HAIR_EDGE, growHair, hairCut };
