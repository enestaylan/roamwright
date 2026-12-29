/**
 * The hairs of a head that grow each by itself: the fine short ones its hairline is made of, and the grey ones among the dark. Also what goes
 * for every hair of a head (person-hair.js): its bones, and its colour from where no lock is told from another.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { CHEST, HAIR } from '../bodies/figure-bones.js';
import { alongEdge, surfaceOf } from './hair-combed.js';
import { underEar } from './ear-form.js';
import { scalp } from './hair-cuts.js';
import { LIE, SEEDS, STRAND, drawLock, layLock } from './hair-ribbon.js';
import { greyed, rootsAlong, rootsOver, withNeck } from './hair-roots.js';

const FALLS = [-52, -150], // heights between which hanging hair passes from the head's keeping to the swing of the nape's bone
  LAID = 0.72, // the share of its weight that hair lying on a shoulder gives to it
  HAIRS = 60, // hairs that are looked at to a square centimetre, for how many of them are grey,
  GREY_WIDE = [0.04, 0.065], //   half the breadth of one (millimetres),
  WHITENED = [0.42, 0.415, 0.41], //   and its colour
  EDGE = {
    hairs: 64,
    thick: [0.02, 0.85],
    long: [16, 40],
    swept: { hairs: 420, long: [5, 15] },
    wide: [0.05, 0.1],
    feathered: { hairs: 90, thick: [0.02, 0.7], long: [9, 26] },
  }; // to a square centimetre; where along the hairline; millimetres

/**
 * How many of a hundred single hairs are grey, 0 to 1.
 * @typedef {object} Greys
 * @property {number} [temples=0] At the temples and over the ears.
 * @property {number} [top=0] On the top and the back of the head.
 */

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

/**
 * The colour of a single hair. It is drawn a pixel broad from all but the closest view: grey by itself on dark hair it would be a white speck, so it
 * has the colour of the whole head. (The chance is taken all the same: what is grown after it stays as it is.)
 *
 * @param {import('./person-hair.js').HairLook} look
 * @param {() => number} chance
 * @returns {number[]} Linear.
 */
const singleColour = (look, chance) => {
  if (look.grey) chance();
  return fromAfar(look.colour, look.grey);
};

/**
 * What a point of the head's hair follows: the head, and below the jaw the bone at the nape that swings; what lies on a shoulder stays
 * there while the head turns, and swings the less.
 *
 * @param {number} t Where along its lock it is, 0 to 1.
 * @param {number[]} p The point, in the head's millimetres.
 * @param {number[]} held Its bones and their shares by turns, added to.
 * @param {number} [rest=0] How much of it lies on a shoulder, 0 to 1.
 */
function hairBones(t, p, held, rest = 0) {
  const falls = sstep(FALLS[0], FALLS[1], p[1]),
    lies = LAID * rest * falls;
  if (lies > 0.01) held.push(CHEST, lies);
  if (falls > 0.01) held.push(HAIR, falls * (1 - lies));
  withNeck(p, held, (1 - lies) * (1 - falls));
}

/**
 * Grows the fine short hairs a hairline is made of, lying with the locks that begin behind it.
 *
 * @param {object} grown What is being grown: its mesh, its warp, its `chance`; `lasting` where the hairs begin that are drawn however far off the head is.
 * @param {object} head The head it grows on.
 * @param {import('./person-hair.js').HairLook} look
 * @param {object} cut The cut (hair-choice.js, cutOf).
 */
function growEdge(grown, head, look, cut) {
  const { chance } = grown,
    brushed = look.quiff ? surfaceOf(look, cut) : null,
    combing = brushed ? alongEdge(cut) : cut.flow,
    feathered = cut.feathered && !brushed,
    { hairs, thick: line, long: lengths } = { ...EDGE, ...(brushed ? EDGE.swept : feathered && EDGE.feathered) },
    zone = (x, y, z) => {
      const thick = scalp(x, y, z, cut) * (feathered ? (cut.within?.(x, y, z) ?? 1) : 1);
      return thick < line[1] ? thick : 0;
    };
  const roots =
    brushed || feathered ? rootsAlong(head, zone, hairs, chance, 1) : rootsOver(head, zone, hairs * (1 + 2.5 * (cut.neat ?? 0)), chance, 1);
  for (const { root, thick } of roots) {
    if (thick < line[0] || chance() > thick * (feathered ? 2.5 : 5) || cut.faded?.(...root) < (brushed ? 0.8 : 0.35)) continue;
    const long = Math.min(cut.long(...root) * (look.length ?? 1), lerp(...lengths, chance())) * lerp(0.5, 1, Math.min(1, thick * 2.5));
    const path = layLock(root, {
      long,
      lift: Math.min(0.35, cut.lift) * chance(),
      bend: cut.bend,
      off: LIE + cut.full * lerp(0.1, 0.5, chance()) * lerp(0.4, 1, thick),
      stands: brushed && brushed(chance(), Math.min(1, cut.long(...root) / 26)),
      segments: long > 24 ? 3 : brushed || (feathered && long < 14) ? 1 : 2,
      flow: combing,
      tie: cut.held ? cut.tie : null,
      held: cut.held,
      aside: (chance() - 0.5) * (brushed ? 0.25 : 0.7),
      wave: cut.wave,
      phase: chance() * 6.3,
      level: cut.blunt ? cut.level - cut.blunt : cut.level,
    });
    if (feathered) {
      if (path.points.some(underEar)) continue;
      grown.lasting?.add(grown.mesh.corners.length);
    }
    drawLock(grown, path, {
      wide: lerp(...EDGE.wide, chance()),
      colour: singleColour(look, chance),
      tone: lerp(0.9, 1.35, chance()),
      seed: Math.floor(chance() * SEEDS),
      bones: hairBones,
      kind: STRAND.single,
      shade: () => 0.9,
    });
  }
}

/**
 * Grows single grey hairs among the dark, as many as there are in each part of the head.
 *
 * @param {object} grown What is being grown: its mesh, its warp, its `chance`.
 * @param {object} head The head it grows on.
 * @param {import('./person-hair.js').HairLook} look
 * @param {number | Greys} look.grey How many of a hundred are grey, and where.
 * @param {number} [look.length=1] Times the cut's own length.
 * @param {number} [look.volume=1] Times the cut's own fullness.
 * @param {object} cut The cut (hair-choice.js, cutOf).
 */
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

export { fromAfar, growEdge, growGreys, hairBones, singleColour };
