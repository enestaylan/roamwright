/**
 * The hair of a head and a beard, as shapes painted in one builder with the head they lie on: for a doll, a statue, a puppet, a crowd of one's own.
 * They lie on the engine's face (face-part.js), or on a head of your own. For hair seen from close by as single strands there is
 * rendering/people/hair.js, a mesh with a material of its own; the words are the same.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { beard, hair } from 'roamwright/geometry/people/hair-part.js';
 *
 * const into = new GeometryBuilder();
 * hair(into, { cut: 'long', hairColour: 0x7a4a34 }); // a wig, where the head would be
 * beard(into, { beardCut: 'full', hairColour: 0x7a4a34, grey: 0.4 });
 * ```
 *
 * @level part
 * @need hair or a beard on a head made of parts
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { HEAD } from '../bodies/figure-bones.js';
import { farNet, skinAt, twoBones } from './far-face.js';
import { underEar } from './ear-form.js';
import { hang, parted, shellOver } from './far-hair.js';
import { FLESH } from './flesh-mesh.js';
import { EYE } from './head-form.js';
import { HAIR_WORDS, haired, headLook, inkedHair } from './head-look.js';
import { PaintedHead } from './head-paint.js';
import { growLocks } from './person-hair.js';

const FROM = 0.1, // how thick hair must stand to be seen at all: its edge is where its shell comes out of the skin
  CLOSES = 0.45, // and how much thicker yet it is where nothing of the skin shows through
  UNDER_LOCKS = { free: 0.5, held: 0.3 }, // how much of a cut's fullness lies under the locks near by, and under those drawn back to a tie
  LIT = 1.3, //   and how much lighter it is there than hair seen from farther off, whose locks shade one another
  COMMON = { age: 30, build: 1, gaunt: 0, weather: 0, varied: 0, traits: {}, shut: 0, gape: 0 }, // whom it is on, where nobody is said
  WORDS = { ...HAIR_WORDS, skin: [null], size: [null, 0.05, 60, 'times'], bones: [null] };

// Whose head it lies on: that of the face it stands on, with what is said of the hair itself; or a common one.
function headUnder(own, usual) {
  const { fits, size } = own;
  if (!fits?.head) return headLook({ ...COMMON, ...own, skin: own.skin ?? 0xb98463, size: size ?? 1, ...usual });
  const words = Object.fromEntries(Object.keys(HAIR_WORDS).map(name => [name, own[name]]));
  return { ...fits.head, hair: inkedHair(haired(fits.head.hair, words)) };
}

// The net with its hair beginning at an edge of its own: this shell lies on a skin that goes on under it, and does not pass into it.
function fromEdge(net, detail) {
  const { head, jaw, thick } = net.grows,
    inside = list => list.map(v => Math.max(0, (v - FROM) / (1 - FROM)));
  return {
    ...net,
    low: detail ? 1 : UNDER_LOCKS[net.cut?.held ? 'held' : 'free'],
    grows: { head: inside(head), jaw: inside(jaw), thick: inside(thick) },
  };
}

const placeOf = ({ at }, i) => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];

// Lays the hair of a head, or its beard, over its net; near by with its locks on it.
function laid(into, own, head, hair) {
  const { at, bone, detail } = own,
    bones = own.bones ?? own.fits?.bones ?? null,
    look = head.face(),
    // near by the shell is the shade under the locks, which give the hair its form
    net = fromEdge(farNet(look, hair, detail, true), detail),
    lit = detail ? 1 : LIT,
    { mesh: sculpted, warp, cut, kind } = net;
  if (!cut && !kind) return;
  const mesh = new PaintedHead(into, { at, bone, bones, size: head.size, shut: 0, gape: head.gape, eye: warp(EYE.at, [0, 0, 0]) }),
    add = (p, way, colour, _tag, first = HEAD, other = first, held = 1) =>
      mesh.add(p, way, colour, 0, 0, 255, 0, FLESH.wet, [first, held, other, 1]);
  const { grown } = parted(sculpted.index, net.grows.thick),
    seen =
      detail || look.ears === false
        ? grown
        : grown.filter((_, n) => ![0, 1, 2].some(k => underEar(placeOf(sculpted, grown[n - (n % 3) + k]))));
  shellOver(net, seen, {
    add,
    corners: mesh.corners,
    colourAt: (i, lock) => {
      const skin = skinAt(net, i);
      return lock.map((v, k) => lerp(skin[k], v * lit, sstep(0, CLOSES, net.grows.thick[i])));
    },
    bonesAt: twoBones,
  });
  if (cut && detail) for (const part of [cut, ...(cut.also ?? [])]) hang(part, hair, { add, warp, corners: mesh.corners });
  if (!detail)
    growLocks(
      { mesh, warp, set: (p, out) => ((out[0] = p[0]), (out[1] = p[1]), (out[2] = p[2]), out), chance: mulberry32(head.seed) },
      hair,
    );
  mesh.done();
}

/**
 * The hair of a head, on the `scalp` of a face, or where that head would stand.
 *
 * `cut` is its cut by name (cropped, short, fringe, parted, wavy, curly, ragged, shaggy, wild, receding, balding, bob, long, swept, tail, tied, plait,
 * bun, topknot, braids …; hair-cuts.js), a row like theirs, or 'none'; not said, it is one its wearer's years have, by the seed. `hairColour` is its
 * colour, `grey` the share of it gone grey; `length` and `volume` are times the cut's own. The words about beards and brows are the face's and
 * the beard's: whoever tells a whole head tells all of them once.
 *
 * It follows the bones of the face it is on; `bones.hair` is what long hair swings with.
 */
export const hair = definePart('hair', WORDS, (into, own) => {
  const head = headUnder(own, { beardCut: 'none', cut: own.cut ?? 'short' });
  laid(into, own, head, { ...head.hair, beard: null });
  return {};
});

/**
 * A beard, on the `jaw` of a face, or where that head would stand. It moves with the jaw.
 *
 * `beardCut` is its cut by name (full, long, short, goatee, moustache; hair-cuts.js), a row like theirs, or 'none'; not said, a face has none, and one by
 * itself is full. `beardColour` is its colour, and without it `hairColour`; `beardLength` is times the cut's own.
 */
export const beard = definePart('beard', WORDS, (into, own) => {
  const head = headUnder(own, { cut: 'none', beardCut: own.beardCut ?? 'full' });
  laid(into, own, head, { ...head.hair, cut: null });
  return {};
});
