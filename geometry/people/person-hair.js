/**
 * The hair of one person's near head (person-head.js), grown from their own skin: brows, lashes, the head's hair in its cut
 * (hair-cuts.js) and a beard. It grows in locks, each a narrow ribbon that leaves the skin at its root, falls as it is combed
 * and as its weight takes it, and lies on whatever it meets; the material (rendering/materials/person-strands.js) draws the single hairs
 * across each lock and lets its tips run out one by one. Plain numbers, so that a worker can grow it.
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { cross } from '../../math/numbers/vectors.js';
import { CHEST, HAIR, HEAD, HEAD_BONES, NECK } from '../bodies/figure-bones.js';
import { FleshMesh, STRANDS } from './flesh-mesh.js';
import { growBrows, growLashes } from './face-hair.js';
import { BEARDS, CUTS, beard, scalp } from './hair-cuts.js';
import { hangHair } from './hair-hangs.js';
import { LIE, SEEDS, STRAND, drawLock, layLock } from './hair-ribbon.js';
import { underEar } from './ear-form.js';
import { headMesh } from './head-mesh.js';
import { headNear } from './head-near.js';
import { neckFollow } from './neck-follow.js';
import { jawShare } from './person-head.js';

const LOOSE = 120, // hairs that lie as they will, over a head of hair
  FREE = 45, // the length (millimetres) up to which such a hair stands off as it likes
  ASTRAY = { over: -70, off: 9, throat: [-88, 18] }, // above this height one that stands so much further off the head than the rest is left out (millimetres); under what height and how far forward lies the throat
  PART_ROOTS = 420,
  PART_FINE = 0.42, // the share of a full lock each of them is,
  BESIDE = 3.5, //   and how near the line no broader one begins (millimetres),
  PART_FRONT = 52, //   but for its front end, where the locks part from each other at the brow and would leave a bare wedge
  FALLS = [-52, -150], // heights between which hanging hair passes from the head's keeping to the swing of the nape's bone
  LAID = 0.72, // the share of its weight that hair lying on a shoulder gives to it
  GATHERS = [0.05, 0.043, 0.047], // how near each other (radians to a millimetre) the locks spring that wind together, as one fall of heavy hair
  WHORL = 13, // how far round the whorl of the crown the locks lie every way over it (millimetres),
  TOUSLED = 6, //   and how much (radians): combed straight out from it they would leave it bare
  EDGE_HAIR = 2.6, // how many more locks stand along a hairline than inside it, each as much finer
  HEAVY_EDGE = 1.7, //   and of long hair, which the locks behind them cover
  SHADE = 0.25, // the share of the locks that cast their shade
  GLINT = 0.35, // how much lighter than the rest the few strands are that have bleached or catch the light
  THINS = 2.2, // how much sooner than its thickness the number of hairs is whole, inside the edge of clipped hair and of a beard
  STUBBLED = 0.14, // how thick clipped hair must stand to be seen at all: below that its few hairs are loose dashes on the brow
  TOP = [0, 90, 0], // the place whose hair tells how long a head's is,
  SHORT_TO = [45, 90], //   and between which lengths there it passes from short to long (millimetres)
  LOCKED = 0.3; // how thick hair stands where it first gathers into locks: outside of that it is single short hairs (growEdge)

const EDGE = { hairs: 64, thick: [0.02, 0.85], long: [16, 40], wide: [0.05, 0.1] }; // to a square centimetre; where along the hairline; millimetres

// Locks drawn solid and not as strands: how thick hair must stand for one, what share of them there is, and how many times as broad each is
const SOLID = { from: 0.4, long: { share: 0.55, broad: 2.6 }, short: { share: 0.75, broad: 1.6 } };

const GREY = { colour: [0.43, 0.42, 0.4], share: 0.4 }; // a hair gone grey (linear), and how many of a lock's are: a lock all grey is a white fleck
const greyed = colour => colour.map((v, k) => lerp(v, GREY.colour[k], GREY.share));
// The colour of the next lock: of a head going grey, some of them are streaked with it.
const nextColour = (colour, grey, chance) => (grey && chance() < grey ? greyed(colour) : colour);
/**
 * What a head of hair, some of it gone grey, looks like from where no lock is told from another.
 * @param {number[]} colour Linear.
 * @param {number} [grey=0] The share gone grey.
 * @returns {number[]} The colour of the whole.
 */
const fromAfar = (colour, grey = 0) => (grey ? greyed(colour).map((v, k) => lerp(colour[k], v, grey)) : colour);

// A single hair is drawn a pixel broad from all but the closest view: grey by itself on dark hair it would be a white speck, so it has the
// colour of the whole head. (The chance is taken all the same: what is grown after it stays as it is.)
const singleColour = (look, chance) => {
  if (look.grey) chance();
  return fromAfar(look.colour, look.grey);
};

// Roots spread evenly over the skin where a zone lets hair grow: a place on the sculpted head, how thick it stands there.
// (`more`: how many times as close along its edge, and finer.)
function* rootsOver(head, zone, perArea, chance, more = EDGE_HAIR) {
  const { at, index } = head.mesh;
  let owed = chance();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      thick = zone((at[a] + at[b] + at[c]) / 3, (at[a + 1] + at[b + 1] + at[c + 1]) / 3, (at[a + 2] + at[b + 2] + at[c + 2]) / 3);
    if (thick <= 0.02) continue;
    const u = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]],
      v = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]],
      area = Math.hypot(...cross(u, v)) / 200; // square centimetres
    owed += area * perArea * lerp(more, 1, Math.min(1, thick * 1.6)); // fine short hair along the edge, and more of it
    while (owed >= 1) {
      owed--;
      let [r, s] = [chance(), chance()];
      if (r + s > 1) [r, s] = [1 - r, 1 - s];
      yield { root: [0, 1, 2].map(k => at[a + k] + u[k] * r + v[k] * s), thick };
    }
  }
}

const _follows = [1, 0];
// What the skin there follows besides, of the share that is `left`: the head and, down the nape and the throat, the neck's own bone.
function withNeck([x, y, z], held, left) {
  const [head] = neckFollow(x, y, z, _follows);
  if (head < 0.99) held.push(NECK, left * (1 - head));
  held.push(HEAD, 1);
}
// What a point of the head's hair follows: the head, and below the jaw the bone at the nape that swings; what lies on a shoulder stays
// there while the head turns, and swings the less.
function hairBones(t, p, held, rest = 0) {
  const falls = sstep(FALLS[0], FALLS[1], p[1]),
    lies = LAID * rest * falls;
  if (lies > 0.01) held.push(CHEST, lies);
  if (falls > 0.01) held.push(HAIR, falls * (1 - lies));
  withNeck(p, held, (1 - lies) * (1 - falls));
}

// The roots along a parting: close beside the line on either side, so that no more than a thread of scalp shows between.
function* partRoots(cut, zone, chance) {
  const [front, behind] = [76, -66];
  for (let i = 0; i < PART_ROOTS; i++) {
    const side = i % 2 ? 1 : -1,
      bent = 1.6 * Math.sin(i * 0.09) + 0.7 * Math.sin(i * 0.31),
      z = lerp(front, behind, (i + chance()) / PART_ROOTS),
      x = cut.part + bent + side * lerp(0.4, 1.7, chance());
    let y = 150;
    for (let k = 0; k < 40; k++) y -= Math.max(0, headNear.distance(x, y, z)) * 0.8;
    const thick = zone(x, y, z);
    if (thick > 0.05) yield { root: [x, y, z], thick: thick * PART_FINE };
  }
}

// The fine short hairs a hairline is made of, lying with the locks that begin behind it.
function growEdge(grown, head, look, cut) {
  const { chance } = grown,
    zone = (x, y, z) => {
      const thick = scalp(x, y, z, cut);
      return thick < EDGE.thick[1] ? thick : 0;
    };
  for (const { root, thick } of rootsOver(head, zone, EDGE.hairs, chance, 1)) {
    if (thick < EDGE.thick[0] || chance() > thick * 5) continue;
    const long = Math.min(cut.long(...root) * (look.length ?? 1), lerp(...EDGE.long, chance())) * lerp(0.5, 1, Math.min(1, thick * 2.5));
    drawLock(
      grown,
      layLock(root, {
        long,
        lift: Math.min(0.35, cut.lift) * chance(),
        bend: cut.bend,
        off: LIE + cut.full * lerp(0.1, 0.5, chance()) * lerp(0.4, 1, thick),
        segments: long > 24 ? 3 : 2,
        flow: cut.flow,
        tie: cut.held ? cut.tie : null,
        held: cut.held,
        aside: (chance() - 0.5) * 0.7,
        wave: cut.wave,
        phase: chance() * 6.3,
        level: cut.level,
      }),
      {
        wide: lerp(...EDGE.wide, chance()),
        colour: singleColour(look, chance),
        tone: lerp(0.9, 1.35, chance()),
        seed: Math.floor(chance() * SEEDS),
        bones: hairBones,
        kind: STRAND.single,
        shade: () => 0.9,
      },
    );
  }
}

// Where the hair of a root goes with that about it, -1 to 1: neighbours alike, so that long hair parts and gathers in broad strands.
const gathers = ([x, y, z]) =>
  (Math.sin(x * GATHERS[0] + z * GATHERS[1] + 1.3) +
    Math.sin(z * GATHERS[2] * 1.9 - y * GATHERS[1] * 1.3 + (x < 0 ? 2.1 : 0)) +
    Math.sin(x * 0.11 - z * 0.09)) /
  3;

// Which outer strands of heavy hair are the lighter ones, 0 to 1: a few narrow ones, not every other.
const gleams = ([x, y, z]) => (Math.sin(x * 0.61 + z * 0.37 + y * 0.12) - 0.72) / 0.28;

// Where a lock of long hair gathers to as it hangs (layLock's `falls`): those of the temples before their shoulder, as many as the cut has,
// the others down the back.
function fallsOf(cut, root, own) {
  if (cut.fore === undefined) return null;
  const side = root[0] < (cut.part ?? 0) ? -1 : 1;
  if (root[2] > lerp(60, -40, cut.fore) + 18 * own) return [side * (74 + 16 * own * (cut.spread ?? 1)), 62, 0.008];
  return [root[0] * 1.4 + 14 * own, -92, 0.005];
}

// Whether a point of a lock hangs before the bare face.
const beforeFace = ([x, y, z]) => z > 42 && y < 62 && y > -110 && Math.abs(x) < 66;

// Whether a lock combed back or parted has come down over the bare brow or cheek instead: one such lies there like a wire.
const strays = ({ points }, cut) => points.some(([x, y, z], i) => i && z > 30 && y > -70 && Math.abs(x) < 66 && scalp(x, y, z, cut) < 0.02);

// Long hair is seen by its outer locks, whose line stands against what is behind: they bend at more points, those they hide at fewer.
const bendsOf = layer => (layer > 0.72 ? 3 : layer < 0.5 ? -1 : 0);

// A solid lock may not hang before the face, as a few strands may, nor pass through an ear.
const misplaced = ({ points }, cut) =>
  (cut.together && points.some(beforeFace)) || (cut.held ? points.some(underEar) : underEar(points[0]));

function growScalp(grown, head, look, cut) {
  const { chance, solid, share = 1 } = grown,
    zone = (x, y, z) => scalp(x, y, z, cut) * (cut.within?.(x, y, z) ?? 1),
    volume = look.volume ?? 1,
    length = look.length ?? 1;
  let roots = [...rootsOver(head, zone, cut.roots * share, chance, cut.together ? HEAVY_EDGE : EDGE_HAIR)];
  if (cut.part !== undefined) {
    roots = roots.filter(({ root: [x, y, z] }) => y < 60 || z > PART_FRONT || Math.abs(x - cut.part) > BESIDE);
    roots.push(...partRoots(cut, zone, chance));
  }
  for (const { root, thick } of roots) {
    if (thick < (solid ? SOLID.from : cut.stubble ? STUBBLED : LOCKED)) continue;
    // clipped hair has no longer locks behind its edge to cover it: it thins out there hair by hair
    if ((cut.stubble || cut.bald) && chance() > thick * (cut.bald ? 1 : THINS)) continue;
    const layer = chance(),
      // a head of curls has them of several sizes, each patch its own
      size = cut.coil
        ? clamp(
            0.75 +
              0.42 * (Math.sin(root[0] * 0.16 + root[1] * 0.1) + Math.sin(root[2] * 0.13 - root[1] * 0.17)) * 0.8 +
              0.3 * (chance() - 0.5),
            0.45,
            1.5,
          )
        : 1,
      long = cut.long(...root) * length * (1 - (cut.uneven ?? 0.22) * chance()) * lerp(0.28, 1, Math.min(1, thick * 1.3));
    if (long < 2) continue;
    const own = cut.together ? gathers(root) : 0;
    let reach = long;
    if (cut.held) reach = Math.max(12, Math.hypot(...root.map((v, k) => v - cut.tie[k])) * 1.12);
    const path = layLock(root, {
      long: reach,
      lift: cut.lift * lerp(0.6, 1.3, chance()) * lerp(0.55, 1, thick),
      bend: cut.bend,
      off: LIE + cut.full * volume * lerp(0.12, cut.together ? 0.78 : 1, layer) * lerp(0.35, 1, thick),
      segments: (cut.segments ?? 4) + (cut.together ? bendsOf(layer) : 0),
      flow: cut.flow,
      tie: cut.held ? cut.tie : null,
      held: cut.held,
      aside:
        (chance() - 0.5) *
        (cut.held
          ? 0.06
          : 0.5 * (1 - 0.6 * (cut.together ?? 0)) +
            (cut.whorl ? TOUSLED * Math.exp(-(((root[0] - cut.whorl[0]) ** 2 + (root[2] - cut.whorl[2]) ** 2) / WHORL ** 2)) : 0)),
      wave: cut.wave * lerp(0.6, 1.4, chance()),
      turns: cut.turns,
      phase: cut.together ? own * 5.2 + (1 - cut.together) * chance() * 6.3 : chance() * Math.PI * 2,
      level: cut.level,
      falls: cut.held ? null : fallsOf(cut, root, own),
      coil: cut.coil && cut.coil * size,
      over: look.over,
      pitch: cut.pitch * lerp(0.7, 1.35, size - 0.45),
    });
    if (cut.together && strays(path, cut)) continue;
    if (solid && misplaced(path, cut)) continue;
    if (path.points.some(beforeFace)) grown.before.add(grown.mesh.corners.length);
    drawLock(grown, path, {
      wide: cut.wide * lerp(0.7, 1.25, chance()) * lerp(0.05, 1, Math.min(1, thick * 1.1)),
      colour: nextColour(look.colour, look.grey, chance),
      // the strands of heavy hair are each of one tone, not every lock its own
      tone: cut.together
        ? 1 + 0.1 * own + 0.1 * (chance() - 0.5) + (layer > 0.6 ? GLINT * Math.max(0, gleams(root)) : 0)
        : lerp(0.9, 1.1, chance()),
      turn: (chance() - 0.5) * (cut.together ? 0.3 : 0.5),
      seed: Math.floor(chance() * SEEDS),
      kind: cut.together ? STRAND.heavy : STRAND.lock,
      bones: hairBones,
      // what lies under the other locks is in their shade, and every root
      shade: t => lerp(cut.together ? 0.3 : 0.42, 1, layer) * lerp(0.5, 1, Math.min(1, t * 2.4)),
      taper: cut.taper ?? 0.82,
    });
  }
  // single hairs out of their place, standing off the rest
  if (!cut.stubble && !cut.within && !solid) {
    growEdge(grown, head, look, cut);
    let left = LOOSE;
    for (const { root, thick } of rootsOver(head, zone, (LOOSE * 1.6) / 600, chance)) {
      if (!left--) break;
      const long = (cut.held ? 0.3 : 1) * cut.long(...root) * length * lerp(0.6, 1.1, chance()) * Math.max(0.35, thick),
        // a long hair is weighed down by its own length: it strays less far from the rest
        free = clamp(FREE / long, 0.2, 1);
      const path = layLock(root, {
        long,
        lift: cut.lift * 0.8 + 0.3 * chance() * free,
        bend: cut.bend * lerp(1, 0.6, free),
        off: LIE + cut.full * volume * lerp(0.9, 1 + 0.5 * free, chance()),
        segments: Math.min(9, (cut.segments ?? 4) + 2),
        flow: cut.flow,
        aside: (chance() - 0.5) * (cut.held ? 0.8 : 1.6) * free,
        wave: cut.wave + 0.1 * chance() * free,
        turns: 1 + chance(),
        phase: chance() * 6.3,
        level: cut.level,
        coil: cut.coil && cut.coil * lerp(0.8, 1.7, chance()),
        over: look.over,
        pitch: cut.pitch * 1.3,
      });
      if (cut.together && strays(path, cut)) continue;
      if (path.points.some(p => p[1] > ASTRAY.over && headNear.distance(...p) > cut.full * volume + ASTRAY.off)) continue;
      // nor one that hangs alone before the throat or over a shoulder, which would be a wire there
      if (path.rests || path.points.some(([, y, z]) => y < ASTRAY.throat[0] && z > ASTRAY.throat[1])) continue;
      drawLock(grown, path, {
        wide: 0.1,
        colour: singleColour(look, chance),
        tone: lerp(0.9, 1.2, chance()),
        seed: Math.floor(chance() * SEEDS),
        bones: hairBones,
        kind: STRAND.single,
        shade: () => 0.95,
      });
    }
  }
  if (cut.hang || cut.plaits) hangHair(grown, look, cut, { drawLock, hairBones });
}

function growBeard(grown, head, look, kind) {
  const { chance, share = 1 } = grown,
    zone = (x, y, z) => beard(x, y, z, kind.parts),
    long = kind.long * (look.beardLength ?? 1);
  for (const { root, thick } of rootsOver(head, zone, (look.beardThick ?? 17) * share, chance)) {
    if (chance() > thick * THINS) continue;
    const ax = Math.abs(root[0]),
      over = root[1] > -67 && root[2] > 74 && ax < 34, // the moustache lies out to the sides
      layer = chance(),
      jaw = jawShare(ax, root[1], root[2]),
      own =
        long *
        (over ? Math.min(1, 15 / long) : lerp(0.45, 1, sstep(30, 95, root[2]) * sstep(-60, -96, root[1]))) *
        lerp(0.6, 1.1, chance()) *
        lerp(0.3, 1, Math.min(1, thick * 1.5));
    const path = layLock(root, {
      long: Math.max(3.5, own),
      lift: kind.lift * lerp(0.6, 1.2, chance()) * (over ? 0.5 : 1),
      bend: kind.bend * 0.5,
      off: LIE + kind.full * lerp(0.1, 1, layer) * thick * (over ? 0.5 : 1),
      segments: own > 30 ? 5 : 3,
      flow: over
        ? ([x], out) => {
            out[0] = (x < 0 ? -1 : 1) * 40;
            out[1] = -36;
            out[2] = -8;
          }
        : ([x, y, z], out) => {
            out[0] = -0.12 * x;
            out[1] = -60;
            out[2] = z > 60 ? 12 : 34 + 0.05 * y;
          },
      aside: (chance() - 0.5) * 0.7,
      wave: 0.1 + 0.12 * chance(),
      turns: 1.4,
      phase: chance() * 6.3,
    });
    grown.before.add(grown.mesh.corners.length);
    drawLock(grown, path, {
      wide: lerp(0.5, 1.15, chance()) * lerp(0.2, 1, Math.min(1, thick * 1.3)),
      colour: nextColour(look.beardColour ?? look.colour, look.grey, chance),
      tone: lerp(0.8, 1.16, chance()),
      turn: (chance() - 0.5) * 0.9,
      seed: Math.floor(chance() * SEEDS),
      bones: (t, p, held) => {
        if (jaw > 0.01) held.push(HEAD_BONES.jaw, jaw);
        withNeck(root, held, 1 - jaw);
      },
      shade: t => lerp(0.45, 1, layer) * lerp(0.55, 1, t),
    });
  }
}

// How much higher one's own hairline runs than the common one at a bearing from the front (degrees): its peak in the middle and its corners
// over the temples higher or lower, the whole a little askew, and nowhere a drawn line.
function ownLine({ peak = 0, temples = 0, lean = 0, phase = 0 }, at) {
  const front = sstep(66, 46, Math.abs(at));
  return (
    front *
    (peak * Math.exp(-((at / 13) ** 2)) +
      temples * Math.exp(-(((Math.abs(at) - 33) / 12) ** 2)) +
      lean * at +
      2 * Math.sin(at * 0.17 + phase) +
      1.3 * Math.sin(at * 0.41 + 2.3 * phase))
  );
}

/**
 * The cut a person wears, with their own hairline: `recede` draws it back, most at the temples (1: a man well past his youth), and
 * `hairline` is how it runs besides, for no two run alike, nor the two halves of one.
 *
 * @param {object} look The person's look.
 * @returns {object | null} The cut; null for a bald head.
 */
function cutOf(look) {
  const cut = CUTS[look.cut] ?? (typeof look.cut === 'object' ? look.cut : null),
    back = look.recede ?? 0,
    own = look.hairline;
  if (!cut || !(back || own)) return cut;
  const line = cut.line;
  return {
    ...cut,
    line: at =>
      (line?.(at) ?? 0) +
      back * (11 + 10 * Math.exp(-(((Math.abs(at) - 32) / 13) ** 2))) * sstep(62, 48, Math.abs(at)) +
      (own ? ownLine(own, at) : 0),
  };
}

/**
 * The beard a person wears.
 * @param {HairLook} look
 * @returns {object | null} Its row; none for one without a beard.
 */
const beardOf = ({ beard: kind }) => BEARDS[kind] ?? (typeof kind === 'object' ? kind : null);

/**
 * How short the hair is that a head shows from farther off, by which its locks are drawn there (rendering/materials/living-surface.js).
 * @param {HairLook} look
 * @returns {number} 1 for cropped and short hair, or a short beard alone, down to 0 for hair that falls.
 */
function shortnessOf(look) {
  const cut = cutOf(look),
    kind = beardOf(look),
    long = cut ? cut.long(...TOP) * (look.length ?? 1) : (kind?.long ?? 0) * (look.beardLength ?? 1);
  return sstep(SHORT_TO[1], SHORT_TO[0], long);
}

/**
 * @typedef {object} HairLook
 * @property {string|object} [cut] - A name of hair-cuts.js's CUTS, or a row like theirs; none for a bald or a covered head.
 * @property {string|object} [beard] - A name of its BEARDS, or a row like theirs.
 * @property {number[]} colour - Linear, 0 to 1 each; `beardColour`, `browColour` and `lashColour` where they differ.
 * @property {number} [grey=0] - The share of the locks that are streaked with grey.
 * @property {number} [length=1] - Longer or shorter than the cut's; `beardLength` the beard's.
 * @property {number} [volume=1]
 * @property {number} [recede=0] - How far the hairline has gone back.
 * @property {{ peak?: number, temples?: number, lean?: number, phase?: number }} [hairline] - How one's own runs: millimetres its peak and its
 *   corners lie higher, how far it leans (millimetres a degree), and a chance.
 * @property {number} [brow=1] - How thick the brows are; 0 for none.
 * @property {import('./face-hair.js').BrowForm} [browForm] - How they lie.
 * @property {number} [shaven=0] - How much of a shaved beard's shadow shows.
 * @property {number} [lash=1]
 * @property {boolean} [lashes=true]
 * @property {function(number[], number): boolean} [over] - The shoulders long hair falls over (shoulder-form.js).
 */
// Puts the locks of a head in no order, after the first corners that are always drawn, so that any first part of them is spread
// over the whole head: from farther off a part is drawn, each lock the broader for it (person-strands.js). Single hairs come after
// all of them: they are seen from near only, and cast no shade of their own.
// Returned are the corners the hair casts its shade with: a part of its locks, which stand for the others, and none that hang before the face,
// whose few would throw spots on it.
function shuffleLocks({ corners, locks, aRun }, always, chance, before) {
  const ends = [...locks, corners.length],
    order = [];
  for (let i = 0; i < locks.length; i++) if (locks[i] >= always) order.push(i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(chance() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const from = corners.slice(),
    single = i => aRun[corners[locks[i]] * 4 + 3] === STRAND.single;
  order.sort((a, b) => single(a) - single(b));
  let n = always;
  for (const i of order) for (let c = ends[i]; c < ends[i + 1]; c++) corners[n++] = from[c];
  const shade = [],
    most = (corners.length - always) * SHADE;
  for (const i of order) {
    if (shade.length >= most || single(i)) break;
    if (!before.has(locks[i])) for (let c = ends[i]; c < ends[i + 1]; c++) shade.push(from[c]);
  }
  return shade;
}

/**
 * Grows a person's hair. The mesh's `always` is how many of its first corners are brows and lashes, drawn at any distance; the
 * locks after them lie in no order. Its `shade` is the corners it casts its shade with.
 * @param {HairLook} look
 * @param {object} head - What buildPersonHead gave.
 * @param {function(number[], number[]): number[]} set - Sets a point of the head's millimetres in the figure.
 * @param {function(): number} chance
 * @returns {FleshMesh}
 */
function growPersonHair(look, head, set, chance) {
  const mesh = new FleshMesh(24000, STRANDS),
    grown = { mesh, warp: head.warp, set, chance, before: new Set() },
    cut = cutOf(look);
  growBrows(grown, look);
  if (look.lashes !== false) growLashes(grown, look, head);
  mesh.always = mesh.corners.length;
  if (cut) for (const part of [cut, ...(cut.also ?? [])]) growScalp(grown, head, look, part);
  const kind = beardOf(look);
  if (kind) growBeard(grown, head, look, kind);
  mesh.shade = shuffleLocks(mesh, mesh.always, chance, grown.before);
  return mesh;
}

/**
 * Grows the locks of a head's hair and beard alone, as solid ribbons with no single hairs among them, for a head whose material draws no strands.
 * @param {{ mesh: object, warp: Function, set: Function, chance: function(): number }} grown - What it goes into (head-paint.js), the person's own
 *   shape of head, the way into the figure and their chances.
 * @param {HairLook} look
 */
function growLocks(grown, look) {
  const into = { ...grown, before: new Set(), solid: true },
    head = { mesh: headMesh() },
    cut = cutOf(look),
    kind = beardOf(look);
  if (cut)
    for (const part of [cut, ...(cut.also ?? [])]) growScalp({ ...into, ...(part.together ? SOLID.long : SOLID.short) }, head, look, part);
  if (kind) growBeard({ ...into, ...SOLID.short }, head, look, kind);
}

// Combed over its own hairline, hair shades the skin there nearly as much as where it stands thickest: no bare patch shows
// between the first locks.
const closed = thick => Math.max(thick, 0.88 * sstep(0.02, 0.4, thick));

/**
 * How thick hair stands at a place of a head with this look, which its skin is darkened by.
 *
 * @returns {(x: number, y: number, z: number) => number} The thickness at a place, 0 to 1.
 */
function rootsOf(look) {
  const cut = cutOf(look),
    kind = beardOf(look);
  const shaven = kind ? 0 : (look.shaven ?? 0) * 0.34; // the shadow of a beard shaved off
  if (!cut && !kind && !shaven) return () => 0;
  const shaded = cut?.bald ? thick => thick * thick : closed; // round a bare crown the hair falls away from its edge, and hides none of it
  return (x, y, z) =>
    Math.max(shaven && shaven * beard(x, y, z, {}), cut ? shaded(scalp(x, y, z, cut)) : 0, kind ? beard(x, y, z, kind.parts) * 0.75 : 0);
}

export { beardOf, cutOf, fromAfar, growLocks, growPersonHair, rootsOf, shortnessOf };
