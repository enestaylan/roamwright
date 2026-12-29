/**
 * Where hair grows on the sculpted head, and the cuts it is worn in. A place is given in the head's millimetres (head-form.js);
 * each zone answers how thick the hair stands there, 0 to 1, and thins out toward its edge as hair does.
 *
 * @level part
 * @module
 */
import { bell, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { LOWER_LIP, SEAM, UPPER_LIP } from './head-form.js';
import { along } from './head-mesh-folds.js';

// The hairline: its height at each bearing round the head, in degrees from the front.
const LINE = [
    [0, 70],
    [14, 72],
    [27, 74],
    [38, 68],
    [47, 55],
    [55, 40],
    [63, 21],
    [71, 2],
    [77, -17],
    [87, -22],
    [92, 8],
    [99, 24],
    [109, 23],
    [118, 2],
    [126, -32],
    [140, -62],
    [160, -72],
    [180, -74],
  ],
  DOWN = [-104, -140], // heights between which a beard thins out down the neck: gone before the throat, where it would be a band
  EDGE = 15; // how far inside its line the hair reaches its full thickness
/** The common hairline: its height at a bearing from the front (degrees). */
const hairlineAt = at => along(LINE, Math.abs(at));
const bearing = (x, z) => (Math.atan2(Math.abs(x), z) * 180) / Math.PI;
/**
 * How thick the hair of the head stands at a place.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {{ line?: function(number, number): number, bald?: number, nape?: number, below?: number, edge?: number, ragged?: number }} cut - `line` moves the hairline over the
 *   brow (by the bearing, and the side of it); `bald` how far up the sides a bare crown begins; `nape` raises the line behind;
 *   `below` the height under which alone it is seen, of one who wears a helmet; `ragged` how uneven it runs, 1 as it grows and 0 drawn with a blade; `edge` over how much the hairline comes to its full thickness (millimetres).
 * @returns {number} 0 to 1.
 */
function scalp(x, y, z, cut = {}) {
  const at = bearing(x, z),
    raise = (cut.line?.(x < 0 ? -at : at) ?? 0) + (cut.nape ?? 0) * sstep(112, 135, at),
    ragged = 2.2 * Math.sin(x * 0.55 + z * 0.3) + 1.6 * Math.sin(z * 0.8 - x * 0.27);
  let thick = sstep(0, cut.edge ?? EDGE, y - along(LINE, at) - raise + ragged * (cut.ragged ?? (cut.edge ? cut.edge / EDGE : 1)));
  if (cut.bald) {
    // the crown is bare from the brow back, above a band round the sides
    const top = lerp(46, 58, sstep(90, 180, at));
    thick *= sstep(top + 17, top - 15, y + 2.5 * ragged); // it thins out upward, along no line
  }
  if (cut.below !== undefined) thick *= sstep(cut.below + 3, cut.below - 5, y) * sstep(6, -8, z); // (none before the ear, where it would be a patch by itself)
  return thick;
}

/**
 * How thick a beard stands at a place.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {{ cheek?: number, lip?: number, chin?: number, within?: number, drop?: number, soft?: number, sag?: number, even?: number, tuft?: number, burns?: number }} parts - How much of it grows on the cheeks, the upper lip, the
 *   chin, and how far round from the nose it shows (degrees) where cloth lies over the rest; `drop` how much lower than common its upper line runs beside the mouth, and
 *   `soft` over how much it comes to its full thickness there, `sag` how far that line hangs through on the cheek (all in millimetres), `even` how evenly it runs, 0 as it grows to 1 as a
 *   barber leaves it, `tuft` half the breadth of the hair under the lower lip (millimetres),
 *   and `burns` how thick the sideburn stands that joins it to the hair of the temple.
 * @returns {number} 0 to 1.
 */
function beard(x, y, z, { cheek = 1, lip = 1, chin = 1, within = 180, drop = 0, soft = 15, sag = 7, even = 0, tuft = 7, burns = 0 }) {
  const ax = Math.abs(x),
    ragged = 1.6 * Math.sin(x * 0.7 + y * 0.45) + 1.2 * Math.sin(y * 0.9 - x * 0.33),
    mouth = SEAM[SEAM.length - 1][0];
  if (y < DOWN[1] - 6 || z < -4) return 0;
  // the red of the lips, and a hair's breadth about it, is bare
  if (z > 74 && ax < mouth + 1.5 && y < along(UPPER_LIP, Math.min(ax, mouth)) + 0.8 && y > along(LOWER_LIP, Math.min(ax, mouth)) - 1.2)
    return 0;
  // it goes on under the jaw and thins out down the neck
  const throat = sstep(DOWN[1], DOWN[0], y + 2 * ragged),
    // the upper line on the cheek falls from the side of the ear to the corner of the mouth
    at = bearing(x, z),
    top = lerp(-52 - drop, -16, sstep(28, 74, at)) - sag * bell(at - 50, 16),
    side = sstep(6, 6 - soft, y - top + ragged * (1 - even)) * sstep(ax < 40 ? 24 : 0, 34, ax + (y < -78 ? 14 : 0)) * sstep(96, 82, at),
    over = z > 74 && y > -68 ? sstep(-53.5, -57.5, y + 0.12 * ax) * sstep(mouth + 9, mouth + 1, ax) * lerp(0.62, 1, sstep(1, 6, ax)) : 0,
    under = z > 62 && y < -74 ? sstep(34, 20, ax) * Math.max(sstep(-90, -96 - 0.5 * (soft - 15), y), bell(ax, tuft) * 0.9) : 0,
    neck =
      sstep(-90, -104, y) *
      sstep(96, 80, at) *
      sstep(80, 62, z) *
      lerp(cheek, Math.max(cheek, chin), sstep(38, 22, ax)) *
      (within < 180 ? 0 : 1),
    burn = burns && burns * bell(at - 77, 9) * sstep(-72, -52, y) * sstep(50, 28, y),
    ring = z > 62 && y < -58 ? bell(ax - mouth - 4, 7) * sstep(-56, -64, y) : 0;
  return clamp(
    Math.max(side * cheek, burn, over * lip, under * chin, neck, ring * Math.min(lip, chin)) *
      throat *
      (within < 180 ? sstep(within, within - 10, at) : 1),
    0,
    1,
  );
}

// A cut. `long`: how long a lock is at a place (millimetres); `lift`: how steeply it leaves the skin (radians); `bend`: how soon
// it falls over (0 stiff, 1 limp); `flow`: which way it is combed; `full`: how far off the head the hair stands (millimetres);
// `wide`: half a lock's breadth; `roots`: how many locks a square centimetre; `wave` and `turns`: how far it winds and how
// often; `held`: it is drawn along the head to a tie, at `tie`; `hang`: what hangs from the tie; `coil` and `pitch`:
// its curl; `whorl`: where the hair of the crown turns out from; `part`: where across the head it is parted; `taper`: how far a lock narrows to its end; `swells`: how many times as high it stands at a place; `neat`: how far its locks keep to the way they are combed, 0 to 1;
// `together`: how far neighbouring locks wind and fall as one, for long hair of some weight; `fore`: how much of it falls before the
// shoulders, and `spread` how broadly (1: in one fall); `also`: further cuts worn with it on the same head, each `within` its own part of it; `plaits` and `temples`: how many thin
// plaits hang among it, and whether they hang from the temples; `level`: the height its ends are cut to, and `blunt` by how many millimetres they differ there, where
// each is cut across; `curtain`: how far round from behind it hangs as one sheet when seen from farther off (degrees), instead of a sheet to the ears and a fall before
// each shoulder; `offEars`: it is cut round the ears, and no lock lies across one; `feathered`: its hairline runs out hair by hair into the skin, from however far it is
// seen, and the skin under it darkens by and by; `stout`: how many times as thick the tail, the plait or the bun is that hangs from the tie.
const crown = [0, 104, -38];
const ASIDE = -46; // where hair that is combed over to one side is parted
const FLOW = {
  // out from the whorl at the crown and down, pushed off the brow and to one side
  crown: ([x, y, z], out) => {
    const [dx, dy, dz] = [x - crown[0], y - crown[1], z - crown[2]],
      brow = sstep(28, 70, z) * sstep(48, 80, y);
    out[0] = dx + 0.35 * dz + brow * 74;
    out[1] = dy - 14 + brow * 30;
    out[2] = dz - 0.35 * dx - brow * 46;
  },
  // over the top to the person's left, a little forward at the brow and back behind the crown; down the sides and the back
  aside: ([x, y, z], out) => {
    // it stands up off the hairline and goes over, or it would hang before the brow
    const top = Math.max(sstep(56, 80, y - 0.12 * z), sstep(40, 58, z) * sstep(44, 60, y)),
      front = sstep(44, 74, z);
    // from the parting on the other side it lies down as the sides do
    out[0] = lerp(0.12 * x, 52, top) * (x < ASIDE ? -0.3 : 1);
    out[1] = x < ASIDE ? -58 : lerp(-58, 10 * front - 46 * sstep(26, 60, x), top); // and down again on the far side
    // where it comes to the far temple it turns back, and does not hang over it
    out[2] = lerp(-14, lerp(-26, -20 - 34 * sstep(16, 52, x), front), top);
  },
  forward: ([x, y, z], out) => {
    out[0] = 0.5 * x;
    out[1] = y > 40 ? -18 : -50;
    out[2] = 50 + 0.3 * z;
  },
  back: ([x, y, z], out) => {
    out[0] = -0.22 * x;
    out[1] = -14 - 0.55 * Math.max(0, 60 - y) - (z < 0 ? 24 : 0);
    out[2] = -62;
  },
  parted: ([x, y, z], out) => {
    const side = x > 0 ? 1 : -1;
    // out to the sides from the parting, then straight down from where the head is widest
    const over = sstep(0, 55, y),
      front = sstep(35, 72, z); // off the brow it goes back first: along the hairline each lock would lie as a loose line
    out[0] = side * 60 * over * sstep(-108, -60, z) * (1 - 0.6 * front); // behind, it falls as it lies
    out[1] = -40 + 0.2 * y - 30 * (1 - over);
    out[2] = -18 - 80 * front - 12 * sstep(20, 50, z); // and behind the temples
  },
  sideParted: ([x, y, z], out) => {
    const side = x > -27 ? 1 : -1;
    out[0] = side * 58;
    out[1] = -30 + 0.25 * y;
    out[2] = z > 30 ? -14 : -30;
  },
  // back off the brow, out over the ears, and from there straight down on either side of the neck
  spilled: ([x, y, z], out) => {
    const top = sstep(20, 85, y);
    out[0] = x * lerp(0.35, 0.12, top);
    out[1] = -18 - 0.75 * Math.max(0, 75 - y);
    out[2] = -66 * top - 8 - (z < 0 ? 16 : 0);
  },
  down: ([x, , z], out) => {
    out[0] = 0.18 * x;
    out[1] = -60;
    out[2] = -0.14 * z - 9;
  },
};
const NAPE = [0, -30, -104],
  KNOT = [0, 112, -58],
  BUN = [0, 34, -112];
const SHORT = {
    long: (x, y, z) => 13 + 27 * sstep(-10, 85, y) + 6 * sstep(20, 70, z),
    lift: 0.5,
    bend: 0.2,
    flow: FLOW.crown,
    whorl: crown,
    full: 6,
    wide: 2,
    roots: 5.2,
    wave: 0.05,
    turns: 1,
  },
  LONG = {
    long: x => 400 - 0.9 * Math.abs(x), // longest down the middle of the back, not cut along a line
    lift: 0.2,
    bend: 0.9,
    flow: FLOW.parted,
    part: 0,
    full: 7,
    wide: 3.25,
    roots: 4.4,
    wave: 0.075,
    turns: 2.1,
    segments: 11,
    taper: 0.62,
    uneven: 0.34,
    under: true,
    together: 0.8,
    fore: 0.55,
  },
  TIED = {
    long: () => 200,
    lift: 0.1,
    bend: 0,
    flow: FLOW.back,
    full: 4.5,
    wide: 3,
    roots: 3,
    wave: 0.015,
    turns: 1,
    held: true,
    tie: NAPE,
    taper: 0.2,
    segments: 9,
  };
const BOUND = [0, 62, -106], // where the hair of the crown is bound, high behind the head
  // the parts of a head whose upper hair is worn otherwise than the rest, from the temples to behind the crown
  above = (x, y, z) => sstep(24, 34, y - 0.22 * z),
  below = (x, y, z) => 1 - above(x, y, z);
const MANE = {
  ...LONG,
  long: x => 480 - 1.2 * Math.abs(x),
  lift: 0.3,
  bend: 0.86,
  flow: FLOW.back,
  part: undefined,
  segments: 12,
  full: 9,
  wide: 3.25,
  roots: 4.4,
  wave: 0.1,
  turns: 2.4,
  uneven: 0.42,
  fore: 0.35,
};
const temples = deep => at => deep * bell(Math.abs(at) - 32, 13);
/**
 * The cuts of hair the kit knows, by name: where the hairline runs, how far the hair stands off the skull, which way it lies and what
 * it gathers into.
 */
const CUTS = {
  short: SHORT,
  // clipped short all over, longest on the crown: it lies in its growth and covers the scalp
  cropped: {
    ...SHORT,
    long: (x, y) => 13 + 9 * sstep(10, 90, y),
    lift: 0.28,
    bend: 0.08,
    full: 3.5,
    wide: 1.6,
    roots: 10,
    stubble: 1,
    segments: 2,
    taper: 0.45,
  },
  receding: { ...SHORT, line: at => temples(15)(at) + 9, long: () => 28 },
  fringe: { ...SHORT, flow: FLOW.forward, long: (x, y, z) => 34 + 22 * sstep(30, 70, z), lift: 0.35, bend: 0.4, full: 9 },
  parted: { ...SHORT, flow: FLOW.sideParted, part: -27, long: (x, y) => 34 + 34 * sstep(20, 80, y), lift: 0.4, bend: 0.4, full: 9 },
  wavy: {
    ...SHORT,
    long: (x, y) => 58 + 26 * sstep(0, 80, y),
    lift: 0.6,
    bend: 0.42,
    full: 13,
    wide: 3,
    roots: 3.2,
    wave: 0.2,
    turns: 1.6,
    segments: 7,
  },
  // short and smooth, combed over to one side
  combed: {
    ...SHORT,
    flow: FLOW.aside,
    whorl: undefined,
    long: (x, y) => 20 + 26 * sstep(30, 90, y),
    lift: 0.04,
    bend: 0.04,
    full: 9,
    wide: 2.6,
    roots: 6.5,
    wave: 0.02,
    segments: 6,
    taper: 0.55,
    uneven: 0.2,
    neat: 0.8,
    part: ASIDE,
    swells: (x, y, z) =>
      0.8 +
      0.4 * Math.exp(-(((Math.abs(x + 7) - 32) / 18) ** 2)) * sstep(-60, 40, z) -
      0.6 * sstep(30, 58, x) * sstep(10, 56, z) -
      0.55 * sstep(ASIDE + 26, ASIDE - 2, x), // squared: higher over the corners of the brow than between them, and low along the parting
    edge: 5,
  },
  curly: {
    ...SHORT,
    long: (x, y) => 40 + 22 * sstep(0, 80, y),
    lift: 0.8,
    bend: 0.25,
    full: 9,
    wide: 1.9,
    roots: 4.4,
    wave: 0.03,
    segments: 12,
    coil: 5.2,
    pitch: 23,
    taper: 0.6,
  },
  ragged: {
    ...SHORT,
    long: (x, y) => 62 + 34 * sstep(0, 80, y),
    lift: 0.55,
    bend: 0.5,
    full: 12,
    wide: 3,
    roots: 3.2,
    wave: 0.12,
    turns: 1.2,
    segments: 6,
    uneven: 0.5,
  },
  shaggy: {
    ...SHORT,
    long: () => 105,
    lift: 0.6,
    bend: 0.55,
    full: 14,
    wide: 3.4,
    roots: 2.7,
    wave: 0.12,
    turns: 1.6,
    segments: 7,
    uneven: 0.4,
  },
  wild: {
    ...SHORT,
    long: () => 150,
    lift: 0.85,
    bend: 0.42,
    full: 20,
    wide: 3.6,
    roots: 2.6,
    wave: 0.2,
    turns: 2,
    segments: 9,
    uneven: 0.5,
  },
  balding: { ...SHORT, bald: 1, flow: FLOW.down, long: () => 28, lift: 0.35, full: 6 },
  long: LONG,
  // swept back from the brow, thick and long: over the shoulders and down the back
  mane: MANE,
  // coarse and heavy, standing off the head all round and falling thick over the shoulders and the back: a beast's as much as a man's
  fullMane: {
    ...MANE,
    long: (x, y) => 385 - 0.4 * Math.abs(x) + 0.4 * y,
    flow: FLOW.spilled,
    lift: 0.5,
    bend: 0.5,
    full: 46,
    wide: 4.05,
    roots: 3.95,
    wave: 0.17,
    turns: 2.9,
    uneven: 0.38,
    together: 0.45,
    fore: 0.8,
    spread: 2.6,
  },
  // the crown's hair drawn back and bound behind the head over what hangs loose
  halfTied: { ...MANE, long: () => 390, within: below, also: [{ ...TIED, tie: BOUND, within: above, hang: 'tail', tail: 300 }] },
  // long and parted, with a thin plait from either temple
  templePlaits: { ...LONG, long: () => 390, plaits: 2, temples: true },
  // all of it drawn up and bound high, the way of those who fight
  highTail: { ...TIED, tie: BOUND, hang: 'tail', tail: 420 },
  bob: { ...LONG, long: (x, y) => 120 + 0.95 * y, flow: FLOW.parted, full: 12, segments: 9, level: -82 },
  braids: { ...LONG, plaits: 7, wave: 0.05 },
  swept: { ...TIED, held: false, flow: FLOW.back, long: () => 170, bend: 0.4, line: temples(9) },
  tail: { ...TIED, hang: 'tail' },
  tied: { ...TIED, hang: 'tail', tail: 130 },
  plait: { ...TIED, hang: 'plait' },
  bun: { ...TIED, tie: BUN, hang: 'bun' },
  topknot: { ...TIED, tie: KNOT, hang: 'tail', tail: 120 },
};
/** The beards by name: where each grows, how long, how full. */
const BEARDS = {
  full: { parts: {}, long: 42, full: 11, bend: 0.5, lift: 0.7 },
  long: { parts: {}, long: 120, full: 15, bend: 0.75, lift: 0.7 },
  short: { parts: {}, long: 13, full: 3.5, bend: 0.3, lift: 0.35 },
  goatee: { parts: { cheek: 0 }, long: 24, full: 6, bend: 0.4, lift: 0.6 },
  moustache: { parts: { cheek: 0, chin: 0 }, long: 17, full: 4, bend: 0.5, lift: 0.35 },
  // combed to a form of their own (beard-outline.js, BeardShape): as broad as the jaw and rounded; drawn to a point; cut nearly straight; short at the cheeks and
  // long on the chin alone
  broad: { parts: {}, long: 130, full: 12, bend: 0.75, lift: 0.75, shape: {} },
  pointed: {
    parts: {},
    long: 95,
    full: 10,
    bend: 0.75,
    lift: 0.7,
    shape: { cheek: 9, jaw: 22, narrow: 0.3, round: 1.05, forward: 22, deep: 40 },
  },
  spade: { parts: {}, long: 70, full: 11, bend: 0.75, lift: 0.7, shape: { cheek: 12, jaw: 52, narrow: 0.86, round: 4.5, forward: 12 } },
  chin: {
    parts: { cheek: 0.12 },
    long: 110,
    full: 9,
    bend: 0.75,
    lift: 0.7,
    shape: { cheek: 4, jaw: 8, narrow: 0.34, round: 1.3, forward: 18, deep: 32 },
  },
};
/** The moustaches by name, worn alone or over a beard (moustache.js, Moustache). */
const MOUSTACHES = {
  natural: {},
  chevron: { long: 15, wide: 0.72, over: 8, out: 1.5, gathers: 0.15, parted: 0.25 },
  walrus: { long: 34, over: 15, full: 10, sweep: -10, out: 4, gathers: 0.2, parted: 0.4 },
  handlebar: { long: 40, wide: 1.28, sweep: 15, over: 4, full: 6, out: 13, gathers: 0.88 },
  thin: { long: 9, wide: 0.75, over: 0, full: 2, out: 0.5, gathers: 0.35, dense: 0.8 },
};

export { BEARDS, CUTS, MOUSTACHES, beard, hairlineAt, scalp };
