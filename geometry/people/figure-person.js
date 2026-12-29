/**
 * The head of someone whose own face is known, set on a figure (figure-body.js): a look's `face` names it among the kit's
 * `faces`. The near body has the whole of it (person-head.js, person-hair.js), as two skins of their own beside the body's; the
 * far ones have the same head in a few hundred triangles of the body's skin (person-far.js). Both are moved by the same traits,
 * so whoever they are they keep their outline as they come nearer.
 *
 * What hides or replaces a face (a mask, a bare skull, tusks) is still fitted to the plain head (figure-head.js), and a look
 * that wears one has that head.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HEAD, HEAD_JOINT, LIDS } from '../bodies/figure-bones.js';
import { BROW, EYE, headForm } from './head-form.js';
import { along } from './head-mesh-folds.js';
import { CUTS } from './hair-cuts.js';
import { inkedFace, inkedHair } from './head-look.js';
import { headWarp } from './head-traits.js';
import { seatsOf } from './head-seats.js';
import { buildFarHead } from './person-far.js';
import { SHUT, lidsAtRest } from './person-eyes.js';
import { isRightHanded } from './handedness.js';
import { growPersonHair } from './person-hair.js';
import { beardOf, cutOf, shortnessOf } from './hair-choice.js';
import { ontoBody } from './neck-join.js';
import { CHART_CODE } from './hand-skin.js';
import { addNeckChain } from './neck-chain.js';
import { addFlesh } from './person-flesh.js';
import { buildPersonHead, ownSkin } from './person-head.js';
import { personOf } from './person-of.js';
import { complexion } from './person-skin-colour.js';
import { shadeIndex } from '../meshes/shade-index.js';
import { shoulderForm } from './shoulder-form.js';

const HELM_RIM = 20, // how high a helmet's lower rim lies on the head (millimetres; figure-headwear.js)
  EARS_OPEN = new Set(['open', 'visor']); // the helmets that leave the ears bare
const HOOD_OPEN = 46; // how far round from the nose a hood is open, degrees
const MILLIMETRE = 0.001,
  MIDDLE = [0, 1.665, -0.001], // where the middle of the sculpted head stands in a figure (metres): its jaw turns where the figure's does
  SLIM = [-172, -100], // a slender people are narrower for their height, their heads are not: down the neck the one passes into the other
  HANGS = 90, // millimetres of a cut past which it swings
  SHOULDER = 58, // how far the shoulders reach past the joints of the arms (millimetres),
  CHEST_DEEP = 112, //   half the depth of a chest,
  CLOAKED = [80, 26], //   and what a cloak adds to either
  THICK = { leather: 16, armor: 20, fur: 24 }, // how far stiff or thick clothes stand off the back (millimetres), which long hair falls over
  BROW_AT = 31, // how far from the middle a brow turns
  ARMS_REACH = 1.15, // no hand is further from the eyes than this, however the arms are held
  HAND_SHADE = 0.007,
  SHADE = 0.012; // the cubes the flesh's shade is drawn together in (metres)

/**
 * The face of someone with a head of their own: the one their look names, or the one it gives them (`person`, person-of.js); or nothing.
 * @param {object} kit - The figure builder's kit.
 * @param {object} look - The look.
 * @param {number} seed
 * @returns {?object}
 */
function faceOf(kit, look, seed) {
  if (look.mask || look.skull || look.tusks) return null;
  return (
    kit.faces?.[look.face] ?? (look.person ? personOf(kit.profile ? { profile: kit.profile, ...look } : look, look.faceSeed ?? seed) : null)
  );
}

// The face as the head's makers take it: its colours linear, its hair as it is worn under whatever covers the head.
function readied(fig, face) {
  const { L: worn, kit } = fig,
    hooded = worn.hood && !worn.hoodDown,
    covered = hooded || worn.helm,
    hair = inkedHair(face.hair);
  hair.cut = kit.hairCuts[hair.cut] ?? hair.cut;
  hair.beard = kit.beards[hair.beard] ?? hair.beard;
  // under a helmet's rim the hair of the nape and temples is seen, cut short
  if (hooded) delete hair.cut;
  else if (worn.helm && cutOf(hair)) hair.cut = { ...CUTS.cropped, below: HELM_RIM };
  // what a hood lies over does not come out through it: a beard shows as far round as the cloth is open
  const grown = worn.hood && !worn.hoodDown && beardOf(hair);
  if (grown) hair.beard = { ...grown, parts: { ...grown.parts, within: HOOD_OPEN } };
  const [wide, deep] = worn.cloak ? CLOAKED : [SHOULDER, THICK[worn.garb] ?? 0];
  hair.mirrored = isRightHanded(worn, fig.seed);
  hair.over = shoulderForm(fig.sx / MILLIMETRE + wide, CHEST_DEEP * fig.w ** 0.5 + deep);
  return {
    hair,
    look: {
      ...inkedFace(face, hair),
      under: worn.helm && !hooded ? HELM_RIM : undefined, // above which height a helmet hides the head
      ears: !covered || (!hooded && EARS_OPEN.has(worn.helm)),
      paint: kit.paints[worn.tattoo],
      softHairline: !!kit.softHairline,
      dyed: worn.dyed || worn.ofCrowd, // (hair and skin are then not mixed: a crowd's shader does it, with its wearer's own)
    },
  };
}

// The near skins are kept with the lids shut, and their bone turns them open: what follows it by a share is turned back by so
// much that it comes out as it was made (as figure-head.js shuts the plain head's).
function shutLids({ position, normal, skinIndex, skinWeight }, eye, turn) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < position.length / 3; i++) {
    let share = 0;
    for (let k = 0; k < 4; k++) if (skinIndex[i * 4 + k] === LIDS) share += skinWeight[i * 4 + k] / 255;
    if (!share) continue;
    const a = 1 - share + share * cos,
      b = share * sin,
      det = a * a + b * b,
      [y, z] = [position[i * 3 + 1] - eye[1], position[i * 3 + 2] - eye[2]],
      [ny, nz] = [normal[i * 4 + 1], normal[i * 4 + 2]],
      long = Math.hypot(a, b);
    position[i * 3 + 1] = eye[1] + (a * y - b * z) / det;
    position[i * 3 + 2] = eye[2] + (b * y + a * z) / det;
    normal[i * 4 + 1] = Math.round((a * ny - b * nz) / long);
    normal[i * 4 + 2] = Math.round((b * ny + a * nz) / long);
  }
}

// How far the furthest point of a skin lies from the eyes: its bounds, however the head is held.
function reachOf({ position }, [, y0, z0]) {
  let most = 0;
  for (let i = 0; i < position.length; i += 3)
    most = Math.max(most, position[i] ** 2 + (position[i + 1] - y0) ** 2 + (position[i + 2] - z0) ** 2);
  return Math.sqrt(most);
}

/**
 * Builds the head of a known person into a figure, and what else of their skin is bare.
 * @param {object} fig - The figure being built (figure-body.js).
 * @param {object} face - The face (faceOf).
 * @param {object} build - Their build (person-dress.js, buildOf).
 * @param {object} dressed - What they wear, put on (person-dress.js, dressPerson).
 * @returns {{ lidA: number, lidRest: number, eyeP: number[], browP: number[], seats: Record<string, number[]>, swings: string, hd: object, known: boolean, short: number, own: ?object }} What
 *   the skeleton needs, the same of the near body and the far one, and the view of the head's bone what is worn on it is built in
 *   (as buildHead's); `swings` is not empty for hair that does; `short` how short the hair is (hair-choice.js, `shortnessOf`); `own`, of a near body, is the head's two skins: `flesh` and `hair` (their arrays), `shade` (the corners the flesh casts its shade with), `marks` (what is drawn on the skin, face-marks.js), `always` (how many of the hair's corners are drawn at any distance), `hairShade` (the corners the hair casts its shade with), and
 *   the balls they lie in: how far `up` the head's joint their middle is, and the `reach` of each (metres).
 */
function buildPerson(fig, face, build, dressed) {
  const { L: figureLook, lod, seed } = fig,
    { look, hair } = readied(fig, face),
    faceSeed = figureLook.faceSeed ?? seed,
    chance = () => mulberry32(faceSeed),
    slim = 1 / (figureLook.slim || 1),
    set = (p, out) => {
      const wide = MILLIMETRE * lerp(1, slim, sstep(SLIM[0], SLIM[1], p[1]));
      [out[0], out[1], out[2]] = [MIDDLE[0] + p[0] * wide, MIDDLE[1] + p[1] * MILLIMETRE, MIDDLE[2] + p[2] * wide];
      return out;
    },
    // the flesh, whose neck passes into the body's own
    neck = ontoBody(build),
    setFlesh = (p, out) => neck.onto(set(p, out)),
    warp = headWarp(look.traits, chance()),
    placed = p => set(warp(p, [0, 0, 0]), [0, 0, 0]),
    browLine = along(BROW, BROW_AT);
  let front = 110;
  for (let k = 0; k < 40; k++) front -= Math.max(0, headForm.distance(BROW_AT, browLine, front)) * 0.8;
  const seats = Object.fromEntries(Object.entries(seatsOf()).map(([name, p]) => [name, placed(p)])),
    cut = cutOf(hair),
    swings = !!cut && (!!cut.hang || !!cut.plaits || cut.long(60, 40, -40) * (hair.length ?? 1) > HANGS),
    head = {
      lidA: SHUT,
      lidRest: lidsAtRest(look.traits, warp),
      eyeP: placed(EYE.at),
      browP: placed([BROW_AT, browLine, front]),
      seats,
      known: true,
      short: shortnessOf(hair),
      swings: swings ? 'long' : '',
      hd: fig.view(HEAD, 0, 0, 0),
      own: null,
    };
  const skin = {
    person: complexion({ ...look, paint: null, scars: null }),
    own: ownSkin(look),
    paint: look.paint,
    dyed: figureLook.dyed,
  };
  if (lod) {
    addFlesh(fig, dressed, build, { ...skin, flesh: null });
    buildFarHead(
      fig.body,
      { ...look, alike: figureLook.alike, chance: chance() },
      hair,
      { skin: setFlesh, hair: set, onBody: neck.facingAt, heldOnBody: neck.heldAt },
      lod,
    );
    return head;
  }
  const made = buildPersonHead({ ...look, chance: chance() }, setFlesh),
    grown = growPersonHair(hair, made, set, mulberry32(faceSeed ^ 0x9e3779b9)),
    strands = grown.parts();
  neck.facing(made.flesh);
  addFlesh(fig, dressed, build, { ...skin, flesh: made.flesh });
  if (figureLook.pendant) addNeckChain(fig.body, { net: dressed.wearer.net, build, neck: made.flesh }, figureLook.pendant);
  const flesh = made.flesh.parts();
  for (const skin of [flesh, strands]) shutLids(skin, head.eyeP, SHUT);
  head.own = {
    flesh,
    // (a finger is no broader than two of a head's cubes)
    shade: Uint16Array.from(shadeIndex(flesh, SHADE, i => (flesh.aFace[i * 4] >= CHART_CODE.from ? HAND_SHADE : SHADE))),
    marks: made.marks,
    hair: strands,
    always: grown.always,
    hairShade: Uint32Array.from(grown.shade),
    up: head.eyeP[1] - HEAD_JOINT[1],
    reach: { flesh: Math.max(ARMS_REACH, reachOf(flesh, head.eyeP)), hair: reachOf(strands, head.eyeP) },
  };
  return head;
}

export { buildPerson, faceOf };
