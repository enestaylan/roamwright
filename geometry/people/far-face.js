/**
 * A head in a coarse net, as it is seen from farther off (person-far.js) and as the parts of a head are made (face-part.js, hair-part.js): the
 * sculpted head at that fineness with its owner's traits, how thick their hair stands at each point of it, the colour of their skin
 * there, and what closes its nostrils. The hair itself is far-hair.js's.
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { keptOnce } from '../../runtime/workers/kept-once.js';
import { CHEST, HEAD, HEAD_BONES, NECK } from '../bodies/figure-bones.js';
import { SHADOWED, evened, overBrow } from './far-hair.js';
import { paintedAt } from './face-marks.js';
import { browOf, browsOf } from './face-hair.js';
import { beard, scalp } from './hair-cuts.js';
import { headForm } from './head-form.js';
import { RING, headMesh } from './head-mesh.js';
import { headWarp } from './head-traits.js';
import { fromAfar } from './hair-single.js';
import { beardOf, cutOf } from './hair-choice.js';
import { rootsOf } from './hair-shade.js';
import { neckFollow } from './neck-follow.js';
import { jawShare } from './person-head.js';
import { complexion, skinColour } from './person-skin-colour.js';

const NEAR = 3, // the level of detail of a crowd seen near by,
  LIGHT = 2, //   and the lightest, on which hair is a colour and an eye a dark place: on a light preset the one between is seen from four metres
  COARSE = [1, 2, 4, 1.6], // how coarse the net is, by the level of detail
  OVER_EDGE = 7, // millimetres by which hair covers more of the skin than it grows from: its locks lie out over their edge
  SHUT = { open: 0.8, share: 0.6, least: 0.75 }, // how much of the sky a brow sees, how much darker a place is for each share less than that, and the
  //   darkest: the sockets, the nose's sides and what lies under nose, lip and jaw keep their shade as they do up close, where one side of a fold
  //   lights the other (person-skin.js)
  UNDER = { shade: 0.8, from: [-92, -112], to: [-185, -160] }, // how light the neck is under the head, which keeps the sky off it (under-head.js), and between
  //   which heights it comes into that shade under the jaw and out of it on the way to the body (millimetres)
  SMOOTH = 15, // millimetres over which the way a face turns is read: its net is too coarse to tell
  THROAT = [-62, -50], // between which heights a near beard ends on the throat, falling off backward (millimetres): lower its single hairs would be patches
  FOOT = [-112, -148], // between which heights a near neck passes into the light of the body it stands on (millimetres)
  LASHES = 0.16, // how dark the upper lid's edge is, with its lashes,
  PARTED = 0.3, //   and the line between the lips, in shares of their colour, which runs out toward the corners
  CLEAN = [0.2, 0.55], // how thick hair must stand to hide the skin where a head keeps its likeness,
  CLIPPED = [0.12, 0.5], //   and how much of its length the clipper must have left it,
  DEEP = 0.6, // how light its hair is, of its colour: a smooth shell has none of the shade between the locks,
  BROWN = 1.5, // how much more a brow's colour covers the skin than under the hairs of a near one,
  UNDER_LIP = [-80, -90, 40], // between which heights a long beard covers the chin, and how far to either side (millimetres)
  LIPS = 0.9, // how much of the lips' own red is in it
  SPREAD = [-1, -0.5, 0, 0.5, 1], // where about a point what is drawn on the face is looked at, as a share of how far it is looked round
  ROUNDS = [2.5, 9, 9, 2.5], // and how far that is by the level of detail (millimetres): as much of the face as a point of its net stands for
  MOUSTACHE = [-76, -44, 62, 7], // between which heights and how far forward it is, and how far to the side it is looked for: its hairs lie over the bare middle of the lip
  BROWED = [
    [3, 1, 0],
    [4.2, 0.95, 1.5],
    [7, 0.95, 1.5],
    [3, 1, 0],
  ]; // how far from its line a brow darkens the net (millimetres), how much, and how far lower it is drawn, by the level of detail: on a coarse net the
//   point over the line carries it up the forehead, and a brow that took its full colour there would be a painted arch
// The same where a brow runs out into the skin by shares (`softHairline`): broad enough for a net of that fineness to carry it without gaps.
const SOFT_BROWED = [
  [3, 1, 0],
  [5.2, 0.8, 1],
  [7, 0.75, 1],
  [4.4, 0.88, 0.4],
];
const _n = [0, 0, 0],
  _follows = [1, 0];

/**
 * The way out of the sculpted head at each point of its net: closely, for hair to stand off it, and evened. Kept.
 *
 * @param {import('./head-mesh.js').HeadMesh} mesh The net.
 * @param {number} level How coarse it is (`headMesh`).
 * @returns {{ close: Float32Array, smooth: Float32Array }}
 */
const facingOf = (mesh, level) => keptOnce(`way out of head ${level}`, () => facingMade(mesh));
function facingMade(mesh) {
  const [close, smooth] = [0.8, SMOOTH].map(step => {
    const out = new Float32Array(mesh.at.length);
    for (let i = 0; i < out.length; i += 3) {
      headForm.gradient(mesh.at[i], mesh.at[i + 1], mesh.at[i + 2], _n, step);
      out.set(_n, i);
    }
    return out;
  });
  return { close, smooth };
}

// How thick a moustache lies over a point of the lip from beside it.
const overLip = (x, y, z, parts) =>
  z > MOUSTACHE[2] && y > MOUSTACHE[0] && y < MOUSTACHE[1] ? beard(Math.abs(x) + MOUSTACHE[3], Math.min(y, -58), z, parts) : 0;

// What is drawn on a face, as strongly as it covers the skin about a point.
const spread = (paint, wide, bearded) =>
  paint && {
    colour: paint.colour,
    at: (x, y, z) => {
      let sum = 0;
      for (const dx of SPREAD) for (const dy of SPREAD) sum += paintedAt(paint, x + dx * wide, y + dy * wide, z);
      return (sum / SPREAD.length ** 2) * (bearded ? sstep(-70, -60, y) : 1); // (nobody paints the lips within a beard)
    },
  };

// How thick hair stands at each point of the net: on the head, on the jaw, and the thicker of the two.
function growthOf(mesh, cut, kind, close) {
  const { at, ring } = mesh,
    count = at.length / 3,
    each = thick => Float64Array.from({ length: count }, (_, i) => thick(at[i * 3], at[i * 3 + 1], at[i * 3 + 2])),
    // the ragged edge of the hair, too fine for this net, is evened out of both sides
    onHead = each((x, y, z) =>
      cut ? Math.max((scalp(x, y + OVER_EDGE, z, cut) + scalp(-x, y + OVER_EDGE, z, cut)) / 2, overBrow(cut, x, y, z)) : 0,
    ),
    onJaw = each((x, y, z) =>
      kind ? Math.max(beard(x, y, z, kind.parts), overLip(x, y, z, kind.parts)) * (close ? sstep(...THROAT, y + 0.9 * z) : 1) : 0,
    ),
    [head, jaw] = close ? [onHead, onJaw].map(thick => evened(mesh, thick, i => ring[i] > 0 && ring[i] < RING.nostril)) : [onHead, onJaw];
  return { head, jaw, thick: head.map((v, i) => Math.max(v, jaw[i])) };
}

// The same where a head keeps its likeness (`alike`): the net is fine enough for the very edges of what grows close by.
function likeness(mesh, cut, kind) {
  const { at, ring } = mesh,
    count = at.length / 3,
    each = thick => Float64Array.from({ length: count }, (_, i) => thick(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], i));
  const head = each((x, y, z) =>
      cut ? sstep(...CLEAN, scalp(x, y, z, cut)) * (cut.faded ? sstep(...CLIPPED, cut.faded(x, y, z)) : 1) : 0,
    ),
    jaw = each((x, y, z, i) => {
      if (!kind || (ring[i] > 0 && ring[i] < RING.nostril)) return 0;
      const hangs =
        kind.shape && z > MOUSTACHE[2] ? sstep(UNDER_LIP[0], UNDER_LIP[1], y) * sstep(UNDER_LIP[2], UNDER_LIP[2] - 10, Math.abs(x)) : 0;
      return Math.max(
        hangs,
        sstep(...CLEAN, Math.max(beard(x, y, z, kind.parts), overLip(x, y, z, kind.parts))) * sstep(...THROAT, y + 0.9 * z),
      );
    });
  return { head, jaw, thick: head.map((v, i) => Math.max(v, jaw[i])) };
}

/**
 * The two bones a point of the head's skin follows, and the share of the first: the jaw and the head, or what a neck does.
 *
 * @param {number} jaw How much of the jaw it follows.
 * @param {number} x Where it is, in the head's millimetres; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number[]} A bone, the other, and the first one's share.
 */
function twoBones(jaw, x, y, z) {
  if (jaw > 0.01) return [HEAD_BONES.jaw, HEAD, jaw];
  const [head, chest] = neckFollow(x, y, z, _follows);
  return chest > 0 ? [CHEST, NECK, chest] : [HEAD, NECK, head];
}

/**
 * A head at one of the coarser levels of detail, as what is made of it needs it.
 *
 * @param {import('./person-head.js').PersonLook} look With `alike` its net is the finest, and hair and brows have the outlines they have close by: of one
 *   whom somebody sees go over from the near head to this one.
 * @param {import('./person-hair.js').HairLook} hair
 * @param {0 | 1 | 2 | 3} lod 1, 2 for the lightest, 3 for one in a crowd near by, 0 for the finest net, as a part close by has it.
 * @param {boolean} [close] Whether its hair lies on it as a shell of its own; if not, the net itself is raised where hair grows.
 * @returns {object} The net and all that is worked out on it once.
 */
function farNet(look, hair, lod, close = lod !== LIGHT) {
  const { alike = false } = look,
    fineness = alike ? COARSE[0] : COARSE[lod],
    mesh = headMesh(fineness),
    cut = cutOf(hair),
    kind = beardOf(hair),
    drawn = spread(look.paint, ROUNDS[alike ? 0 : lod], !!kind);
  return {
    mesh,
    count: mesh.at.length / 3,
    facing: facingOf(mesh, fineness),
    warp: headWarp(look.traits, look.chance ?? null),
    look,
    hair,
    cut,
    kind,
    lod,
    near: lod === NEAR,
    close,
    drawn, // what is painted on the face
    person: complexion({ ...look, lips: lod > 1 ? look.skin : look.lips, paint: look.dyed ? null : drawn }), // (the coarsest net has no point within a lip)
    brow: browOf(hair),
    softBrows: !alike && !!look.softHairline && !!look.dyed,
    hairColour: fromAfar(hair.colour, hair.grey).map(v => v * (alike ? DEEP : 1)),
    beardColour: fromAfar(hair.beardColour ?? hair.colour, hair.grey).map(v => v * (alike ? DEEP : 1)),
    grows: alike ? likeness(mesh, cut, kind) : growthOf(mesh, cut, kind, close),
    // how the skin is darkened by the hair on it, and by the brows, as it is close by
    roots: alike ? rootsOf(hair) : null,
    browned: alike ? browsOf(hair) : null,
  };
}

/**
 * The colour of the skin at a point of the net, in the shade of the brow and the nose, with the lids' and the lips' lines and the brows on it.
 *
 * @param {object} net farNet's.
 * @param {number} i Which point.
 * @returns {number[]} Linear.
 */
function skinAt(net, i) {
  const { mesh, look, hair, person, close } = net,
    [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]],
    colour = [0, 0, 0];
  skinColour(x, y, z, person, colour);
  const shade = lerp(clamp(1 - SHUT.share * (SHUT.open - mesh.hollow[i]), SHUT.least, 1), 1, close ? sstep(...FOOT, y) : 0);
  const neck = close ? lerp(1, UNDER.shade, sstep(...UNDER.from, y) * sstep(...UNDER.to, y)) : 1; // (farther off the head's own shadow is enough)
  for (let k = 0; k < 3; k++) colour[k] *= shade * neck;
  if (mesh.ring[i] === RING.upperLid) for (let k = 0; k < 3; k++) colour[k] *= LASHES;
  if (mesh.ring[i] === RING.upperSeam || mesh.ring[i] === RING.lowerSeam) {
    // at the corners both the red and the line run out into the skin
    const corner = sstep(0.62, 0.95, mesh.share[i]);
    for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], look.lips[k], LIPS * (1 - corner)) * lerp(PARTED, 0.8, corner);
  }
  if (net.browned) {
    const share = Math.min(1, BROWN * net.browned(x, y, z));
    for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], (hair.browColour ?? hair.colour)[k] * SHADOWED, share);
  } else if (!net.softBrows) {
    const share = browAt(net, i);
    for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], (hair.browColour ?? hair.colour)[k] * SHADOWED, share);
  }
  return colour;
}

/**
 * How much of the skin the brow covers at a point of the net.
 *
 * @param {object} net farNet's; with `softBrows` they are paler and run out more softly.
 * @param {number} i Which point.
 * @returns {number} 0 to 1.
 */
function browAt(net, i) {
  const { mesh, brow, hair, lod, softBrows } = net;
  const [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]];
  if (z <= 40) return 0;
  const [broad, darkens, lower] = (softBrows ? SOFT_BROWED : BROWED)[lod],
    u = (Math.abs(x) - brow.inner) / (brow.outer - brow.inner),
    off = (y + lower - brow.line(clamp(u, 0, 1))) / (broad * lerp(0.85, 1.3, clamp((hair.brow ?? 1) - 0.5, 0, 1)));
  return Math.min(1, darkens * Math.min(1, hair.brow ?? 1) * Math.exp(-off * off) * sstep(-0.14, 0.09, u) * sstep(1.18, 0.88, u));
}

/**
 * How much of the jaw a point of the net follows: at the line of the lips the one goes with it and the other stays.
 *
 * @param {object} mesh The net: `at`, its points, and `ring`, the ring round the mouth each is on.
 * @param {number} i Which point.
 * @returns {number} The share, 0 to 1.
 */
function jawAt(mesh, i) {
  const { at, ring } = mesh;
  return ring[i] === RING.lowerSeam ? 1 : ring[i] === RING.upperSeam ? 0 : jawShare(Math.abs(at[i * 3]), at[i * 3 + 1], at[i * 3 + 2]);
}

/**
 * The way out of a face at a point of the net: of the net as it is moved, and toward the front of the sculpted head's own round.
 *
 * @param {object} net farNet's: its `mesh`, and `facing`, which way its points face.
 * @param {ArrayLike<number>} out The way out at each point of the moved net.
 * @param {number} i Which point.
 * @param {number[]} into Written to.
 * @param {boolean} [hairy] Whether the point is raised with hair, and not skin.
 * @returns {number[]} `into`.
 */
function facingAt(net, out, i, into, hairy = false) {
  const { mesh, facing } = net,
    [y, z] = [mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]],
    smooth = hairy ? 0 : sstep(10, 35, z) * sstep(-108, -82, y);
  for (let k = 0; k < 3; k++) into[k] = lerp(out[i * 3 + k], facing.smooth[i * 3 + k], smooth);
  return into;
}

/**
 * Closes an opening of the net by a fan about a point.
 *
 * @param {object} mesh The net.
 * @param {1 | -1} side Which half of the face.
 * @param {number[]} loop The points round the opening of the left half.
 * @param {object} o
 * @param {(place: number[], out: number[], colour: number[]) => number} o.add Adds a point of the head.
 * @param {Function} o.warp The person's own shape of face.
 * @param {(a: number, b: number, c: number) => void} o.turned Adds a triangle, turned round on the other side of the face.
 * @param {number[]} o.at The point.
 * @param {number[]} o.colour Its colour.
 * @param {(place: number[]) => number[]} o.rim The colour at a place of the loop.
 */
function fill(mesh, side, loop, { add, warp, turned, at, colour, rim }) {
  const place = p => warp([side * p[0], p[1], p[2]], [0, 0, 0]),
    out = [0.2 * side, 0, 0.98],
    middle = add(place(at), out, colour),
    round = loop.map(i => {
      const p = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]];
      return add(place(p), out, rim(p));
    });
  round.forEach((p, i) => turned(middle, round[(i + 1) % round.length], p));
}

/**
 * The points round the opening between the lids of the left eye.
 *
 * @param {object} mesh The net.
 * @returns {number[]} Their numbers.
 */
const lidLoop = mesh => [...mesh.loops.upperLid, ...mesh.loops.lowerLid.slice().reverse()];

/**
 * Closes a nostril, dark within.
 *
 * @param {object} net farNet's.
 * @param {1 | -1} side Which half of the face.
 * @param {object} o `add`, `warp` and `turned`, as {@link fill} takes them.
 */
function fillNostril(net, side, o) {
  const { mesh, look } = net,
    { nostril } = mesh.loops,
    at = [0, 1, 2].map(k => nostril.reduce((sum, i) => sum + mesh.at[i * 3 + k], 0) / nostril.length);
  fill(mesh, side, nostril, { ...o, at, colour: look.skin.map(v => v * 0.3), rim: () => look.skin.map(v => v * 0.6) });
}

export { browAt, facingAt, facingOf, farNet, fill, fillNostril, jawAt, lidLoop, skinAt, twoBones };
