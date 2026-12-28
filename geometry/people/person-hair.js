/**
 * The hair of one person's near head (person-head.js), grown from their own skin: brows, lashes, the head's hair in its cut
 * (hair-cuts.js) and a beard. It grows in locks, each a narrow ribbon that leaves the skin at its root, falls as it is combed
 * and as its weight takes it, and lies on whatever it meets; the material (rendering/materials/person-strands.js) draws the single hairs
 * across each lock and lets its tips run out one by one. Plain numbers, so that a worker can grow it.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST, HAIR, HEAD_BONES } from '../bodies/figure-bones.js';
import { FleshMesh, STRANDS } from './flesh-mesh.js';
import { growBrows, growLashes } from './face-hair.js';
import { beard, scalp } from './hair-cuts.js';
import { hangHair } from './hair-hangs.js';
import { LIE, RISEN, SEEDS, STRAND, drawLock, hiddenIn, layLock, manyOf } from './hair-ribbon.js';
import { underEar } from './ear-form.js';
import { headMesh } from './head-mesh.js';
import { headNear } from './head-near.js';
import { EDGE_HAIR, greyed, nextColour, rootsAlong, rootsOver, withNeck } from './hair-roots.js';
import { jawShare } from './person-head.js';
import { beardOf, cutOf, moustacheOf } from './hair-choice.js';
import { growMoustache, growShapedBeard } from './facial-hair.js';
import { alongEdge, bandOf, brushedUp, comesUp, surfaceOf, trimmed } from './hair-combed.js';

const LOOSE = 120, // hairs that lie as they will, over a head of hair
  FREE = 45, // the length (millimetres) up to which such a hair stands off as it likes
  ASTRAY = { over: -70, off: 9, throat: [-88, 18] }, // above this height one that stands so much further off the head than the rest is left out (millimetres); under what height and how far forward lies the throat
  PART_ROOTS = 420,
  PART_FINE = 0.42, // the share of a full lock each of them is,
  BESIDE = 3.5, //   and how near the line no broader one begins (millimetres),
  PART_SHOWS = 64, //   and how far forward such a closed one begins to show at all,
  PART_FRONT = 52, //   but for its front end, where the locks part from each other at the brow and would leave a bare wedge
  FALLS = [-52, -150], // heights between which hanging hair passes from the head's keeping to the swing of the nape's bone
  LAID = 0.72, // the share of its weight that hair lying on a shoulder gives to it
  GATHERS = [0.05, 0.043, 0.047], // how near each other (radians to a millimetre) the locks spring that wind together, as one fall of heavy hair
  WHORL = 13, // how far round the whorl of the crown the locks lie every way over it (millimetres),
  TOUSLED = 6, //   and how much (radians): combed straight out from it they would leave it bare
  HEAVY_EDGE = 1.7, //   and of long hair, which the locks behind them cover
  SHADE = 0.25, // the share of the locks that cast their shade
  GLINT = 0.35, // how much lighter than the rest the few strands are that have bleached or catch the light
  THINS = 2.2, // how much sooner than its thickness the number of hairs is whole, inside the edge of clipped hair and of a beard
  STUBBLED = 0.14, // how thick clipped hair must stand to be seen at all: below that its few hairs are loose dashes on the brow
  HAIRS = 60, // hairs that are looked at to a square centimetre, for how many of them are grey,
  GREY_WIDE = [0.04, 0.065], //   half the breadth of one (millimetres),
  WHITENED = [0.42, 0.415, 0.41], //   and its colour
  CLOSER = 8, // how many times as many locks clipped hair is drawn with
  FINE = 0.17, // how broad a lock of the shortest is, of a common one's breadth
  BESIDE_PART = 10, // how near a parting the locks come up at once, or a trench would run along it (millimetres),
  RISES_IN = 18, //   and over what length elsewhere (millimetres),
  BRUSHED_CLEAN = 20, // from how far forward on no hair of a brushed-up front goes astray (millimetres),
  PARTED = 32, // how far beside a parting the hair that is combed off it needs to be to be covered by others (millimetres)
  RISES = 0.2, // how much steeper than the rest hair brushed up off the brow leaves its root (radians),
  FRONT_FINE = 0.5, //   and how broad its locks are, of a common one's breadth: they end the hair before the bare brow
  CLIPPED = 4, // the shortest hair of a clipper that is drawn by itself (millimetres); what is shorter is a shade of the skin
  SWEPT_EDGE = 7, // how many times as close the roots of such hair stand along that line: no skin shows between them
  BROAD = 2, // half the breadth of a cut's locks from which on half as many are drawn as one ribbon (millimetres): broader, it would not lie round the head
  BENDS = 6, // the length for each of the points a lock bends at that is one of few (millimetres),
  SHEET = 40, // the length from which on several locks may be drawn as one ribbon (millimetres): shorter, it would lie on the head like a scale
  THINNER = 0.55, // how broad such shorter locks are drawn there, of their breadth
  BROW_LINE = 30, // how far forward on the head its front line begins (millimetres before the ears),
  EDGE_FINE = 0.35, // and how broad the locks are in it, of their breadth: broad ones would end as a row of points
  LINED = 0.06, // how thick hair brushed up off a clean front line stands where its locks begin,
  LOCKED = 0.3; // how thick hair stands where it first gathers into locks: outside of that it is single short hairs (growEdge)

const EDGE = { hairs: 64, thick: [0.02, 0.85], long: [16, 40], swept: { hairs: 420, long: [5, 15] }, wide: [0.05, 0.1] }; // to a square centimetre; where along the hairline; millimetres

// Locks drawn solid and not as strands: how thick hair must stand for one, what share of them there is, and how many times as broad each is
const SOLID = { from: 0.4, long: { share: 0.55, broad: 2.6 }, short: { share: 0.75, broad: 1.6 } };

/**
 * What a head of hair, some of it gone grey, looks like from where no lock is told from another.
 * @param {number[]} colour Linear.
 * @param {number | Greys} [grey=0] The share gone grey.
 * @returns {number[]} The colour of the whole.
 */
const fromAfar = (colour, grey = 0) => {
  const share = typeof grey === 'object' ? ((grey.temples ?? 0) + (grey.top ?? 0)) / 2 : grey;
  return share ? greyed(colour).map((v, k) => lerp(colour[k], v, share)) : colour;
};

// A single hair is drawn a pixel broad from all but the closest view: grey by itself on dark hair it would be a white speck, so it has the
// colour of the whole head. (The chance is taken all the same: what is grown after it stays as it is.)
const singleColour = (look, chance) => {
  if (look.grey) chance();
  return fromAfar(look.colour, look.grey);
};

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
// (`combing`, of hair combed to one surface: the way it lies; there the locks begin behind the brow beyond the line and lie over it, as thick hair does)
function* partRoots(cut, zone, chance, combing = null) {
  const [front, behind] = [76, -66];
  for (let i = 0; i < PART_ROOTS; i++) {
    const side = i % 2 ? 1 : -1,
      bent = 1.6 * Math.sin(i * 0.09) + 0.7 * Math.sin(i * 0.31),
      z = lerp(front, behind, (i + chance()) / PART_ROOTS),
      x = cut.part + bent + side * lerp(0.4, 1.7, chance()) * (combing && z < PART_SHOWS ? -2 : 1);
    let y = 150;
    for (let k = 0; k < 40; k++) y -= Math.max(0, headNear.distance(x, y, z)) * 0.8;
    const thick = zone(x, y, z);
    if (thick > 0.05) yield { root: [x, y, z], thick: thick * PART_FINE, ...(combing && { flow: from(cut, side, combing) }) };
  }
}

// How the hair of one side of a parting is combed, wherever it lies.
const from =
  (cut, side, combing) =>
  ([x, y, z], out) =>
    combing([side > 0 ? Math.max(x, cut.part + 1) : Math.min(x, cut.part - 1), y, z], out);

// The fine short hairs a hairline is made of, lying with the locks that begin behind it.
function growEdge(grown, head, look, cut) {
  const { chance } = grown,
    brushed = look.quiff ? surfaceOf(look, cut) : null,
    combing = brushed ? alongEdge(cut) : cut.flow,
    zone = (x, y, z) => {
      const thick = scalp(x, y, z, cut);
      return thick < EDGE.thick[1] ? thick : 0;
    };
  const roots = brushed
    ? rootsAlong(head, zone, EDGE.swept.hairs, chance, 1)
    : rootsOver(head, zone, EDGE.hairs * (1 + 2.5 * (cut.neat ?? 0)), chance, 1);
  for (const { root, thick } of roots) {
    if (thick < EDGE.thick[0] || chance() > thick * 5 || cut.faded?.(...root) < (brushed ? 0.8 : 0.35)) continue;
    const long =
      Math.min(cut.long(...root) * (look.length ?? 1), lerp(...(brushed ? EDGE.swept.long : EDGE.long), chance())) *
      lerp(0.5, 1, Math.min(1, thick * 2.5));
    drawLock(
      grown,
      layLock(root, {
        long,
        lift: Math.min(0.35, cut.lift) * chance(),
        bend: cut.bend,
        off: LIE + cut.full * lerp(0.1, 0.5, chance()) * lerp(0.4, 1, thick),
        stands: brushed && brushed(chance(), Math.min(1, cut.long(...root) / 26)),
        segments: long > 24 ? 3 : brushed ? 1 : 2,
        flow: combing,
        tie: cut.held ? cut.tie : null,
        held: cut.held,
        aside: (chance() - 0.5) * (brushed ? 0.25 : 0.7),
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

// Single grey hairs among the dark, as many as there are in each part of the head.
function growGreys(grown, head, { grey, length = 1, volume = 1 }, cut) {
  const { chance } = grown,
    zone = (x, y, z) => scalp(x, y, z, cut);
  for (const { root, thick } of rootsOver(head, zone, HAIRS, chance, 1)) {
    const [, y, z] = root,
      side = sstep(62, 30, y) * sstep(-104, -40, z);
    if (thick < 0.25 || chance() > lerp(grey.top ?? 0, grey.temples ?? 0, side)) continue;
    const long = cut.long(...root) * length * lerp(0.7, 1.1, chance());
    drawLock(
      grown,
      layLock(root, {
        long: Math.max(1.6, long),
        lift: cut.lift * lerp(0.8, 1.4, chance()),
        bend: cut.bend,
        off: LIE + Math.min(cut.full * volume, long * 0.5) * lerp(0.7, 1.12, chance()),
        segments: long > 12 ? (cut.segments ?? 4) : 2,
        flow: cut.flow,
        aside: (chance() - 0.5) * 0.7,
        wave: cut.wave,
        phase: chance() * 6.3,
      }),
      {
        wide: lerp(...GREY_WIDE, chance()) * lerp(1.7, 1, sstep(4, 16, long)), // (a clipped one shows its whole end)
        colour: WHITENED,
        tone: lerp(0.7, 1.2, chance()),
        seed: Math.floor(chance() * SEEDS),
        bones: hairBones,
        kind: STRAND.single,
        shade: () => 0.95,
      },
    );
  }
}

function growScalp(grown, head, look, cut) {
  const { chance, solid, share = 1 } = grown,
    zone = (x, y, z) => scalp(x, y, z, cut) * (cut.within?.(x, y, z) ?? 1),
    volume = look.volume ?? 1,
    length = look.length ?? 1,
    brushed = look.quiff ? surfaceOf(look, cut) : null,
    combing = brushed ? alongEdge(cut) : cut.flow;
  const close = cut.roots * share * (cut.faded ? CLOSER : 1);
  let roots = [
    ...(brushed
      ? rootsAlong(head, zone, close, chance, SWEPT_EDGE)
      : rootsOver(head, zone, close, chance, cut.together ? HEAVY_EDGE : EDGE_HAIR)),
  ];
  if (cut.part !== undefined) {
    // (clipped hair is so close beside the line that it hides it)
    if (!cut.faded) roots = roots.filter(({ root: [x, y, z] }) => y < 60 || z > PART_FRONT || Math.abs(x - cut.part) > BESIDE);
    roots.push(...partRoots(cut, zone, chance, brushed && combing));
  }
  for (const { root, thick, flow = combing } of roots) {
    if (thick < (solid ? SOLID.from : cut.stubble ? STUBBLED : brushed ? LINED : LOCKED)) continue;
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
      through = brushed ? lerp(1, look.through ?? 1, sstep(0.6, 0.95, cut.faded?.(...root) ?? 1)) : 1,
      long = cut.long(...root) * length * through * (1 - (cut.uneven ?? 0.22) * chance()) * lerp(0.28, 1, Math.min(1, thick * 1.3));
    if (long < (cut.faded ? CLIPPED : 2)) continue;
    const many = !solid && long > SHEET ? manyOf((look.ribbon ?? 1) / (cut.wide > BROAD ? 2 : 1), thick) : 1;
    if ((many > 1 && chance() > 1 / many) || (long > CLIPPED * 2 && !solid && hiddenIn(look.ribbon ?? 1, layer, chance))) continue;
    if (brushed && chance() > sstep(CLIPPED, CLIPPED + 5, long)) continue; // (a fade thins out by number too, or it ends in a row of strokes)
    // clipped hair does not lie over its neighbours: it takes more of it to look as thick
    // (beside a parting no neighbour lies over the skin: there it stands as close as clipped hair)
    const up = look.quiff ? brushedUp(cut, root) : 0,
      covered = cut.part === undefined ? 1 : lerp(0.3, 1, sstep(4, PARTED, Math.abs(root[0] - cut.part)));
    if (through > 1 && chance() > 1.4 / through) continue; // (the longer they are, the more of them lie over each place)
    if (cut.faded && chance() < (1 - 1 / CLOSER) * covered * lerp(1, 0.7, Math.min(1, 2 * up)) * sstep(6, 16, long) * lerp(0.9, 1, up))
      continue;
    const own = cut.together ? gathers(root) : 0;
    let reach = long;
    if (cut.held) reach = Math.max(12, Math.hypot(...root.map((v, k) => v - cut.tie[k])) * 1.12);
    const path = layLock(root, {
      long: reach,
      lift: cut.lift * lerp(0.6, 1.3, chance()) * lerp(0.55, 1, thick) + RISES * up,
      bend: cut.bend,
      stands: brushed && brushed(lerp(0.06, 1, layer ** 0.7), comesUp(long)),
      rises: cut.part !== undefined && Math.abs(root[0] - cut.part) < BESIDE_PART ? 8 : Math.max(RISEN, long / RISES_IN),
      off:
        LIE +
        (cut.swells?.(...root) ?? 1) *
          (cut.faded ? Math.min(cut.full, long * 0.42 * sstep(3, 26, long)) : cut.full) *
          volume *
          lerp(0.12, cut.together ? 0.78 : 1, layer) *
          lerp(0.35, 1, thick),
      segments:
        cut.faded && long < 9
          ? 1
          : look.ribbon > 1 && long <= BENDS * (cut.segments ?? 4)
            ? Math.ceil(long / BENDS)
            : (cut.segments ?? 4) +
              (cut.together ? bendsOf(layer) : brushed && long > 24 && (many === 1 || layer > 0.5) ? Math.round(2 * through) : 0),
      flow,
      tie: cut.held ? cut.tie : null,
      held: cut.held,
      aside:
        (chance() - 0.5) *
        (cut.held
          ? 0.06
          : 0.5 * (1 - 0.6 * (cut.together ?? 0)) * (1 - (cut.neat ?? 0)) +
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
    if (brushed) trimmed(path, cut);
    if (cut.together && strays(path, cut)) continue;
    if (solid && misplaced(path, cut)) continue;
    if (path.points.some(beforeFace)) grown.before.add(grown.mesh.corners.length);
    drawLock(grown, path, {
      wide:
        cut.wide *
        (look.ribbon > 1 && long < SHEET ? THINNER : 1) *
        (cut.faded ? lerp(FINE, 1, sstep(4, 18, long)) : 1) *
        lerp(1, FRONT_FINE, Math.min(1, 2 * up)) *
        (cut.faded ? lerp(0.3, 1, sstep(CLIPPED, CLIPPED + 6, long)) : 1) *
        lerp(0.7, 1.25, chance()) *
        lerp(0.05, 1, Math.min(1, thick * 1.1)) *
        (brushed && root[2] > BROW_LINE ? lerp(EDGE_FINE, 1, sstep(0.3, 0.95, thick)) : 1),
      colour: nextColour(look.colour, typeof look.grey === 'object' ? 0 : look.grey, chance),
      // the strands of heavy hair are each of one tone, not every lock its own
      tone: cut.together
        ? 1 + 0.1 * own + 0.1 * (chance() - 0.5) + (layer > 0.6 ? GLINT * Math.max(0, gleams(root)) : 0)
        : lerp(0.9, 1.1, chance()) * (brushed ? bandOf(cut, root) : 1),
      // (combed to one surface, its locks all face the same way out of it)
      turn: (chance() - 0.5) * (cut.together ? 0.3 : brushed ? 0.06 : 0.5),
      seed: Math.floor(chance() * SEEDS),
      many,
      kind: cut.together || (brushed && long > (look.ribbon > 1 ? SHEET : 12)) ? STRAND.heavy : STRAND.lock, // (combed hair lies together to its ends)
      bones: hairBones,
      // what lies under the other locks is in their shade, and every root
      // (where a lock of combed hair rises to its surface it is still among the others, and catches no light)
      shade: t =>
        lerp(cut.together ? 0.3 : 0.42, 1, layer) * lerp(lerp(0.5, 0.45, Math.min(1, 2 * up)), 1, Math.min(1, t * (brushed ? 1.7 : 2.4))),
      taper: brushed ? 0.96 : (cut.taper ?? 0.82), // (combed to one surface, blunt ends would lie on it like shingles)
    });
  }
  // single hairs out of their place, standing off the rest
  if (!cut.stubble && !cut.within && !solid) {
    growEdge(grown, head, look, cut);
    let left = LOOSE;
    for (const { root, thick } of rootsOver(head, zone, (LOOSE * 1.6) / 600, chance)) {
      if (!left--) break;
      if (brushed && root[2] > BRUSHED_CLEAN) continue; // nor before the front edge of combed hair
      if (cut.faded?.(...root) < 0.7) continue; // none is left loose where it is clipped
      const long = (cut.held ? 0.3 : 1) * cut.long(...root) * length * lerp(0.6, 1.1, chance()) * Math.max(0.35, thick),
        // a long hair is weighed down by its own length: it strays less far from the rest
        free = clamp(FREE / long, 0.2, 1);
      const path = layLock(root, {
        long,
        lift: cut.lift * 0.8 + 0.3 * chance() * free * (1 - (cut.neat ?? 0)),
        bend: cut.bend * lerp(1, 0.6, free),
        off: LIE + cut.full * volume * lerp(0.9, 1 + 0.5 * free * (1 - (cut.neat ?? 0)), chance()),
        stands: brushed && brushed(lerp(0.9, 1.02, chance()), Math.min(1, cut.long(...root) / 26)),
        segments: Math.min(9, (cut.segments ?? 4) + 2),
        flow: cut.flow,
        aside: (chance() - 0.5) * (cut.held ? 0.8 : 1.6) * free * (1 - (cut.neat ?? 0)),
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
  if (kind.shape) return growShapedBeard(grown, head, look, kind);
  const { chance, share = 1 } = grown,
    parts = look.moustache ? { ...kind.parts, lip: 0 } : kind.parts,
    zone = (x, y, z) => beard(x, y, z, parts),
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

/**
 * How many of a hundred single hairs are grey, 0 to 1.
 * @typedef {object} Greys
 * @property {number} [temples=0] At the temples and over the ears.
 * @property {number} [top=0] On the top and the back of the head.
 */
/**
 * @typedef {object} HairLook
 * @property {string|object} [cut] - A name of hair-cuts.js's CUTS, or a row like theirs; none for a bald or a covered head.
 * @property {string|object} [beard] - A name of its BEARDS, or a row like theirs.
 * @property {number[]} colour - Linear, 0 to 1 each; `beardColour`, `browColour` and `lashColour` where they differ.
 * @property {number | Greys} [grey=0] - The share of the locks that are streaked with grey, or how many single hairs are grey in each part of the head.
 * @property {string|object} [moustache] - A name of its MOUSTACHES, or a row like theirs (facial-hair.js, Moustache), worn alone or over a beard; `moustacheColour` where it differs.
 * @property {import('./hair-choice.js').Fade} [fade] - The sides and the nape clipped.
 * @property {'left' | 'right'} [combed] - The side of the person the hair of a parted cut is combed over to; without it as the cut is built. `mirrored` tells that the figure is
 *   drawn as the mirror image of what is built, as a right-handed one is (handedness.js): buildPerson knows it.
 * @property {number} [length=1] - Longer or shorter than the cut's; `beardLength` the beard's.
 * @property {number} [volume=1]
 * @property {number} [through=1] - With `quiff`: how many times as long its locks run along the combing, so that one goes from the parting to the far side.
 * @property {number} [ribbon=1] - How many locks lying side by side are drawn as one ribbon, with all their hairs on it: 3 or 4 for smooth, thick hair and a long
 *   beard, which cost that many times fewer points and look the same; loose and curled hair keeps 1.
 * @property {number} [quiff=0] - How far the hair over the brow is brushed up off it, millimetres: highest along the front edge, and less toward the crown.
 * @property {number} [recede=0] - How far the hairline has gone back.
 * @property {{ peak?: number, temples?: number, lean?: number, phase?: number, square?: number, edge?: number }} [hairline] - How one's own runs: millimetres its peak and its
 *   corners lie higher, how far it leans (millimetres a degree), and a chance; `square` how straight it runs
 *   and how sharply it turns at the corners, 0 to 1.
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
    cut = cutOf(look),
    kind = beardOf(look),
    lip = moustacheOf(look);
  growBrows(grown, look);
  if (look.lashes !== false) growLashes(grown, look, head);
  mesh.always = mesh.corners.length;
  if (cut) for (const part of [cut, ...(cut.also ?? [])]) growScalp(grown, head, look, part);
  if (cut && typeof look.grey === 'object') growGreys(grown, head, look, cut);
  if (kind) growBeard(grown, head, look, kind);
  if (lip) growMoustache(grown, head, look, lip, kind);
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
    kind = beardOf(look),
    lip = moustacheOf(look);
  if (cut)
    for (const part of [cut, ...(cut.also ?? [])]) growScalp({ ...into, ...(part.together ? SOLID.long : SOLID.short) }, head, look, part);
  if (kind) growBeard({ ...into, ...SOLID.short }, head, look, kind);
  if (lip) growMoustache({ ...into, ...SOLID.short }, head, look, lip, kind);
}

export { fromAfar, growLocks, growPersonHair };
