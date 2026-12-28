/**
 * A face by itself, with the skull and the neck it goes on into: the one sculpted head everybody in the engine has, in any skin, of any age, build
 * and cast. The seed makes it somebody's, and a few words of its traits a whole people's. Its eyes and its hair are parts of their own
 * (eye-part.js, hair-part.js), which stand on its joints; head-part.js puts all of them together.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { eye } from 'roamwright/geometry/people/eye-part.js';
 * import { face } from 'roamwright/geometry/people/face-part.js';
 *
 * const into = new GeometryBuilder(),
 *   { eyes } = face(into, { skin: 0x3f6fae, earPoint: 1, traits: { cheek: 1.5, jaw: 0.2 } });
 * for (const fits of eyes) eye(into, { iris: 0xc9a13b, at: fits.at, fits });
 * ```
 *
 * @level part
 * @need a face, in any skin and of any cast
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { HEAD } from '../bodies/figure-bones.js';
import { openEdges } from './cloth-cut.js';
import { closeRim } from './close-rim.js';
import { EAR_AT } from './ear-form.js';
import { facingAt, farNet, fill, fillNostril, jawAt, lidLoop, skinAt, twoBones } from './far-face.js';
import { farEarOf, lightEar } from './far-features.js';
import { ROOTED } from './far-hair.js';
import { FLESH } from './flesh-mesh.js';
import { BROW, EYE, SEAM } from './head-form.js';
import { HAIR_WORDS, headLook } from './head-look.js';
import { outward } from './head-mesh-ease.js';
import { along } from './head-mesh-folds.js';
import { headNear } from './head-near.js';
import { PaintedHead, frameAt, nodded } from './head-paint.js';
import { seatsOf } from './head-seats.js';
import { headWarp } from './head-traits.js';
import { JAW_HINGE, ballOf, buildPersonHead } from './person-head.js';
import { scarsOf } from './person-of.js';

const CLOSED = 10, // how far the closed foot of the neck stands out (millimetres)
  NECK = { wide: 0.115, deep: 0.12 }, // how broad and deep it is there (metres)
  CORNER = [0.42, 0.16, 0.14], // the flesh behind the lids, seen in the corners of an eye
  UPRIGHT = new Matrix4();

// Where the skin of the sculpted head is met from outside, along a way.
function skinOn([x, y, z], way) {
  const p = [x, y, z];
  for (let k = 0; k < 40; k++) {
    const gone = Math.max(0, headNear.distance(...p)) * 0.8;
    for (let n = 0; n < 3; n++) p[n] -= way[n] * gone;
  }
  return p;
}

// Everything of a face but the balls of its eyes, close by: lids, ears, nostrils, lips, teeth and tongue.
const nearFace = (mesh, look) => buildPersonHead(look, (p, out) => ((out[0] = p[0]), (out[1] = p[1]), (out[2] = p[2]), out), mesh);

// And in the coarse nets of who stands farther off.
function farFace(mesh, look, hair, detail) {
  const net = farNet(look, hair, detail, true),
    { mesh: sculpted, count, warp, grows } = net,
    at = new Float64Array(sculpted.at.length),
    n = [0, 0, 0],
    place = i => [sculpted.at[i * 3], sculpted.at[i * 3 + 1], sculpted.at[i * 3 + 2]],
    add = (p, way, colour, _tag, bone = HEAD, other = bone, held = 1) =>
      mesh.add(p, way, colour, 0, 0, 255, 0, FLESH.skin, [bone, held, other, 1]);
  for (let i = 0; i < count; i++) at.set(warp(place(i), [0, 0, 0]), i * 3);
  const out = outward(at, sculpted.index);
  for (let i = 0; i < count; i++) {
    const roots = net.grows.jaw[i] > grows.head[i] ? net.beardColour : net.hairColour,
      colour = skinAt(net, i).map((v, k) => lerp(v, roots[k], ROOTED * grows.thick[i]));
    add(at.subarray(i * 3, i * 3 + 3), facingAt(net, out, i, n), colour, 0, ...twoBones(jawAt(sculpted, i), ...place(i)));
  }
  mesh.corners.push(...sculpted.index);
  for (const side of [1, -1]) {
    const turned = (a, b, c) => (side > 0 ? mesh.triangle(a, b, c) : mesh.triangle(a, c, b)),
      o = { add, warp, turned },
      behind = CORNER.map((v, k) => lerp(v, look.skin[k], 0.35));
    // what is seen beside the ball of the eye, in its corners
    fill(sculpted, side, lidLoop(sculpted), { ...o, at: EYE.at, colour: behind, rim: () => behind });
    fillNostril(net, side, o);
    if (look.ears === false) continue;
    if (detail === 1) farEarOf(side, { ...o, look });
    else lightEar(side, { ...o, look });
  }
}

// Closes the neck at its foot.
function closeNeck(into, mesh, bone) {
  const { colours } = into,
    lowest = loop => loop.reduce((sum, i) => sum + mesh.placed[i * 3 + 1], 0) / loop.length,
    [rim] = openEdges(mesh.corners).sort((a, b) => lowest(a) - lowest(b)),
    colour = [0, 1, 2].map(k => colours[(mesh.first + rim[0]) * 3 + k]);
  into.M = mesh.frame;
  closeRim(into, mesh.placed, rim, {
    put: (i, facing) => into.raw(...mesh.placed.slice(i * 3, i * 3 + 3), ...facing, ...colour, bone),
    middle: (place, facing) => into.raw(...place, ...facing, ...colour, bone),
    rounded: CLOSED,
  });
  into.M = null;
}

/**
 * A face, the skull behind it and the neck under it. It stands on the middle of its neck's foot, upright (+y), and faces +z.
 *
 * `skin`, `lips` (worked out from the skin if not said) and `teeth` are its colours. `size` is times a grown one's, and by itself what it is at that
 * `age` in years; `build` makes it fuller, `gaunt` starves it, `fem` makes it a woman's. The seed makes it somebody's: `traits` are how strongly its
 * features are drawn (geometry/people/head-traits.js: jaw, chin, nose, brow, cheek, lips, tilt, wide …), said of a man's with every feature
 * at about 1, and `varied` how much one face differs from the next, 0 for all alike. `measures` gives it those
 * taken from somebody (`{ height: 236, jaw: 131, nose: 39 }`, millimetres; geometry/people/face-measures.js). `weather` is what sun and wind have done, `scars` how many old cuts it
 * has, `paint` what is drawn on it (`{ colour, at(across, up, forward) }`, in millimetres, linear). `ears` may be left out; `earSize` and `earPoint` (0 to
 * 1) make them larger and pointed. `filed` files its teeth.
 *
 * `shut` draws down its lids, 0 to 1, and `gape` lets down its jaw, in radians. The words about hair (`cut`, `beardCut`, `hairColour`, `brow` …; hair-part.js)
 * colour its brows and the skin under its hair, and `iris` its eyes, which whatever stands on its joints takes from it.
 *
 * On a skeleton: `bone` moves the skull, and `bones` names those it has besides, `{ jaw, neck, chest, lid, brow, corner, eye }`, the last three as
 * lists of two, its own right first.
 *
 * Joints: `eyes`, two of them, its own right first, where a ball lies looking along +z; `ears`; `mouth`, between the lips; `brow`, out of the middle of
 * the forehead; `bridge`, where glasses rest on the nose, with the way to the `ears`; `crown`, up out of the top of the skull; `scalp` and `jaw`, where hair and a beard are laid on; and `neck`, where it stands.
 */
export const face = definePart(
  'face',
  {
    skin: [0xb98463],
    lips: [null],
    teeth: [null],
    iris: [null],
    size: [null, 0.05, 60, 'times'],
    age: [30, 0, 120, 'years'],
    build: [1, 0.6, 2, 'times'],
    gaunt: [0, 0, 1],
    fem: [false],
    traits: [{}],
    measures: [null],
    varied: [1, 0, 2, 'times'],
    weather: [0.35, 0, 1],
    tired: [0, 0, 1],
    scars: [0, 0, 6],
    paint: [null],
    ears: [true],
    earSize: [1, 0.3, 2.5, 'times'],
    earPoint: [0, 0, 1.5],
    filed: [false],
    shut: [0, 0, 1],
    gape: [0, 0, 0.6, 'radians'],
    bones: [null],
    ...HAIR_WORDS,
  },
  (into, own) => {
    const { bone, bones, detail } = own,
      head = headLook({ ...own, cuts: own.scars ? scarsOf(own.scars, own.seed) : [] }),
      look = head.face(),
      { size, hair } = head,
      warp = headWarp(look.traits, mulberry32(own.seed)),
      eyeAt = warp(EYE.at, [0, 0, 0]),
      mesh = new PaintedHead(into, { at: own.at, bone, bones, size, shut: head.shut, gape: head.gape, eye: eyeAt });
    if (detail) farFace(mesh, look, hair, detail);
    else nearFace(mesh, look);
    mesh.done();
    closeNeck(into, mesh, bones?.chest ?? bones?.neck ?? bone);

    const frame = own.at,
      ball = 0.001 * ballOf(warp),
      lips = warp(skinOn([0, along(SEAM, 0), 140], [0, 0, 1]), [0, 0, 0]),
      // a joint out of the skin, where the sculpted head is met from outside along a way
      onSkin = (from, way, turn, wide, on = bone) => ({
        at: frameAt(frame, size, warp(skinOn(from, way), [0, 0, 0])).multiply(turn),
        wide: wide * size,
        deep: wide * size,
        bone: on,
      }),
      sides = [-1, 1],
      jaw = bones?.jaw ?? bone,
      seats = Object.fromEntries(Object.entries(seatsOf()).map(([name, p]) => [name, warp(p, [0, 0, 0])])),
      held = { at: own.at, bone, head };
    nodded(lips, own.gape / 2, JAW_HINGE, 1);
    return {
      eyes: sides.map((side, i) => ({
        at: frameAt(frame, size, warp([side * EYE.at[0], EYE.at[1], EYE.at[2]], [0, 0, 0])),
        wide: 2 * ball * size,
        deep: 2 * ball * size,
        bone: bones?.eye?.[i] ?? bone,
        iris: look.iris,
      })),
      ears: sides.map(side => onSkin([side * 120, ...EAR_AT], [side, 0, 0], new Matrix4().makeRotationY((side * Math.PI) / 2), 0.06)),
      mouth: { at: frameAt(frame, size, lips), wide: 0.05 * size, deep: 0.05 * size, bone: jaw },
      brow: onSkin([0, BROW[0][1] + 22, 140], [0, 0, 1], UPRIGHT, 0.05),
      bridge: {
        at: frameAt(frame, size, seats.bridge),
        wide: 0.02 * size,
        deep: 0.02 * size,
        bone,
        ears: seats.ear.map((v, k) => (v - seats.bridge[k]) * 0.001 * size),
      },
      crown: onSkin([0, 190, -8], [0, 1, 0], new Matrix4().makeRotationX(-Math.PI / 2), 0.155),
      scalp: { ...held, bones: bones ?? null },
      jaw: { ...held, bones: bones ?? null },
      neck: { at: own.at ?? new Matrix4(), wide: NECK.wide * size, deep: NECK.deep * size, bone: bones?.neck ?? bone },
    };
  },
);
