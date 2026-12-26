/**
 * A saurian's hide: the colour of its skin at each point and the scales it is covered in. Great plates stand along the back and thin out to beads on the
 * belly, the throat and the inner side of every joint, where the skin folds; feet and hands are horny; the lips and the mouth are bare.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { beastHeadPlace, headEyes } from './beast-skull.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, folded } from './hide-tags.js';
import { bendOf } from './limb-flesh.js';
import { C } from '../builder/primitives.js';
import { hangs } from './saurian-head.js';

/**
 * @typedef {object} SaurianHide Colours are sRGB hex.
 * @property {number} back @property {number} belly @property {number} [mark] Its bars and blotches. @property {number} [face] @property {number} [crest]
 * @property {number} [eye] @property {number} [mouth] @property {number} [claw] @property {number} [tooth] @property {number} [wing]
 * @property {number} [bars] How strongly it is barred across, 0 to 1. @property {number} [blotch] and blotched.
 * @property {[number, number]} [scales] How many scales to a metre on the back and on the belly, on a beast one metre at the hip.
 * @property {number} [wrinkled] How creased the whole of the skin is, 0 a snake's to 1 an elephant's (0.3); its joints and its throat are folded besides.
 * @property {number} [raise] How high the scales stand, 1 a reptile's and 0 smooth. @property {number} [wet] How it shines, 0 dry to 1 oiled (0.1).
 * @property {number} [dust] How much dust it has taken up from the ground, 0 to 1 (0.34). @property {number} [pupil] The colour of its pupils, black if not given.
 * @property {number} [veins] How far the veins of its limbs, neck, belly and cheeks stand out, 0 to 1 (0). @property {number} [mud] How much mud has dried on
 *   its feet, legs and belly (0). @property {number} [blood] and how much old blood on its lips, its throat and its hands (0).
 * @property {number} [dead] 0 living, 1 dried on the bone: no wet, no light in the eye, the skin torn and dark in its hollows.
 * @property {boolean} [bare] No hide at all: bone, cracked and stained.
 * @property {boolean} [blind] No eyes: the sockets are empty.
 */
const HIDE_COLOURS = {
  back: 0x57563f,
  belly: 0xa39a74,
  mark: 0x2f3022,
  eye: 0x8a6a24,
  mouth: 0x6e3230,
  claw: 0x24211d,
  tooth: 0xcdbf98,
};
const LIP = [0.02, 0.016, 0.014],
  DUST = [0.3, 0.24, 0.17],
  CALLUS = [0.21, 0.19, 0.17], // what a worn elbow or knee goes towards
  MUD = [0.17, 0.13, 0.088], // dried; darker where it is thin and still damp
  BLOOD = [0.052, 0.0095, 0.006],
  WARM = [1.07, 1, 0.9], // the cast of such a hide: dust and old hair, where a true grey would be blue under the sky and the moon
  DARKEST = 0.05, // no living hide gives back less of the light than this: a rhinoceros's, a black horse's and a gorilla's face all give more
  DUSKY = 0.12; // and one that gives back less than this is dusty too, the more the darker it is

// A colour as a living hide has it: one told darker than any is becomes the darkest there is, and every dark one is dusty: a cast of its own would be all that is
// left of it by night, when the moon is blue already.
function living(c) {
  const light = 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2],
    given = Math.hypot(light, DARKEST),
    lack = clamp(1 - light / DUSKY, 0, 1);
  return c.map((v, i) => lerp((v * given) / Math.max(light, 1e-4), given * WARM[i], 0.85 * Math.min(1, 1.3 * lack)));
}

/**
 * The colours a skin is painted in: a look's own over the build's, and these over plain ones of the module's.
 *
 * @param {import('./saurian-landmarks.js').SaurianBuild} build Its `hide` is a `SaurianHide`, its colours sRGB hex.
 * @param {Partial<SaurianHide>} [look={}] What one animal has of its own; an entry that is undefined counts as none.
 * @returns {object} Every colour of a `SaurianHide` as linear [r, g, b] (`face` null where it has none), and its shares and marks with their defaults.
 */
function hideColours(build, look = {}) {
  const chosen = { ...HIDE_COLOURS, ...build.hide, ...Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined)) },
    of = name => C(chosen[name]),
    skin = name => living(of(name));
  return {
    back: skin('back'),
    belly: skin('belly'),
    mark: skin('mark'),
    eye: of('eye'),
    mouth: of('mouth'),
    claw: of('claw'),
    tooth: of('tooth'),
    pupil: chosen.pupil === undefined ? undefined : of('pupil'),
    face: chosen.face === undefined ? null : skin('face'),
    crest: skin(chosen.crest === undefined ? 'back' : 'crest'),
    wing: chosen.wing === undefined ? shade(skin('back'), 0.8) : skin('wing'),
    bars: chosen.bars ?? 0.4,
    blotch: chosen.blotch ?? 0.4,
    scales: chosen.scales ?? [30, 110],
    raise: chosen.raise ?? 1,
    wrinkled: chosen.wrinkled ?? 0.3,
    wet: chosen.wet ?? 0.1,
    dust: chosen.dust ?? 0.34,
    veins: chosen.veins ?? 0,
    mud: chosen.mud ?? 0,
    blood: chosen.blood ?? 0,
    dead: chosen.dead ?? 0,
    bare: chosen.bare ?? false,
    blind: chosen.blind ?? false,
  };
}

/**
 * Where the skin of a beast's limbs is not as the rest: the inner side of each joint, where it is all folds, and the points of elbow, knee and heel, where it
 * is worn grey and hard.
 *
 * @param {import('./limbed-landmarks.js').LimbedLimb[]} limbs The limbs of the right side.
 * @returns {{ creases: [number[], number][], knobs: [number[], number][] }} Each a place [x, y, z] and how far round it, in hip heights.
 */
function limbJoints(limbs) {
  const middle = (a, b, c) => b.map((v, i) => v + 0.12 * (a[i] - v) + 0.12 * (c[i] - v));
  return {
    creases: limbs.flatMap(({ at, flesh }) => [
      [at[0], 1.25 * flesh[0]],
      [middle(at[0], at[1], at[2]), 1.3 * flesh[2]],
      [middle(at[1], at[2], at[3]), 1.6 * flesh[3]],
    ]),
    knobs: limbs.flatMap(({ at, flesh, hangs }) => {
      const out = bendOf(at);
      return [
        [at[1].map((v, i) => v + 0.7 * flesh[2] * out[i]), 1.1 * flesh[2]],
        [at[2].map((v, i) => v - 0.8 * flesh[3] * out[i]), (hangs ? 1 : 1.5) * flesh[3]],
      ];
    }),
  };
}

/**
 * The hide of a build, as `HideBuilder.sculpted` asks for it.
 *
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers; how slack and how gaunt it is folds the hide.
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {object} colours What `hideColours` gives.
 * @param {object} joints What `limbJoints` gives of its limbs, and `limb`.
 * @param {[number[], number][]} joints.creases Where the skin folds at a joint, told as `knobs` are.
 * @param {[number[], number][]} joints.knobs Where a bone rubs the skin bare: the place [x, y, z] and how far round it, in hip heights.
 * @param {(i: number) => number} joints.limb how much of a point of the skin, told by its number, belongs to a limb and not to the trunk, 0 to 1 (`limbShare`).
 * @returns {(x: number, y: number, z: number, nx: number, ny: number, nz: number, open: number, i?: number) => { color: number[], hide: number[] }} Gives the linear colour
 *   and the hide's tags at a point in hip heights that faces (nx, ny, nz); `open` is 1 on a bare flank and 0 at the bottom of a fold.
 */
function saurianHide(build, landmarks, colours, { creases, knobs, limb: limbOf }) {
  const { head } = build,
    onHead = beastHeadPlace(hangs(landmarks), head),
    eyes = headEyes(head),
    place = [0, 0, 0],
    [, hingeUp, hingeAlong] = head.hinge,
    from = landmarks.head[2] - 0.1 * head.long,
    under = landmarks.head[1] - 0.95 * head.long,
    corner = head.lip.at(-1),
    ground = (landmarks.footR?.[1] ?? 0.05) * 1.5,
    lipLine = along => {
      const L = head.lip;
      let i = 0;
      while (i < L.length - 2 && along < L[i + 1][2]) i++;
      const t = clamp((along - L[i][2]) / (L[i + 1][2] - L[i][2]), 0, 1);
      return [lerp(L[i][1], L[i + 1][1], t), lerp(L[i][0], L[i + 1][0], t)];
    },
    [backScales, bellyScales] = colours.scales.map(s => s / build.hip);
  return (x, y, z, nx, ny, nz, open, i = -1) => {
    onHead(x, y, z, place);
    const across = Math.abs(place[0]),
      side = Math.abs(x),
      face = z > from && y > under ? sstep(0.0, 0.16, place[2]) : 0,
      wide = mottle(x * 1.9 + 3, y * 1.9, z * 1.9 + 11),
      big = mottle(x * 5 + 7, y * 5, z * 5),
      small = mottle(x * 17, y * 17 + 3, z * 17),
      fine = mottle(x * 47, y * 47, z * 47 + 9),
      foot = sstep(ground * 1.8, ground * 0.6, y),
      limb = (i < 0 ? sstep(0.75, 0.45, y) : limbOf(i)) * (1 - face),
      inner = limb * sstep(0.15, 0.85, -nx * Math.sign(x)); // the side a limb turns to the body
    let fold = 0,
      worn = 0;
    for (const [at, r] of creases) fold = Math.max(fold, sstep(r, 0.35 * r, Math.hypot(side - at[0], y - at[1], z - at[2])));
    for (const [at, r] of knobs)
      worn = Math.max(worn, sstep(r, 0.3 * r, Math.hypot(side - at[0], y - at[1], z - at[2]) + 0.3 * r * (small - 0.5)));
    // back, flank and belly by the way the skin faces, ragged where they meet
    const over = sstep(-0.75, 0.5, ny + 0.7 * (big - 0.5) + 0.55 * (small - 0.5) + 0.25 * sstep(0.1, 0.4, side) * (1 - face)),
      cover = Math.max(over * (1 - 0.35 * inner), 0.7 * limb * (1 - 0.75 * inner), foot);
    let col = blend(colours.belly, colours.back, cover);
    // darkest along the spine, and in broad uneven patches: no beast is of one tone
    col = shade(
      col,
      lerp(1, 0.76, (1 - limb) * sstep(0.55, 0.97, ny) * (1 - face)) * lerp(0.78, 1.26, sstep(0.28, 0.72, 0.6 * wide + 0.4 * big)),
    );
    // bars across the back and the tail, broken; blotches on the flanks
    const bar = 0.5 + 0.5 * Math.sin(z * 21 + 5 * (big - 0.5) + 2.6 * (small - 0.5));
    col = blend(col, colours.mark, colours.bars * cover * (1 - 0.7 * face) * sstep(0.55, 0.85, bar) * (0.45 + 0.55 * small));
    col = blend(col, colours.mark, 0.75 * colours.blotch * cover * sstep(0.56, 0.72, 0.62 * small + 0.38 * big));
    col = blend(col, shade(colours.back, 1.5), 0.35 * cover * sstep(0.45, 0.3, small));
    if (colours.face && face) {
      // the pale face runs back into the hide over the crown and the nape
      col = blend(col, colours.face, face * lerp(1, 0.25, sstep(0.1, 0.24, place[1] + 0.1 * (small - 0.5))) * sstep(-0.02, 0.2, place[2]));
    }
    // great scales in drifts among small ones, not an even coat of them
    let count = lerp(
        bellyScales,
        backScales,
        sstep(0.25, 0.95, cover) * (1 - 0.55 * limb) * lerp(0.35, 1, sstep(0.36, 0.62, 0.65 * big + 0.35 * small)),
      ),
      raise = lerp(0.55, 1, cover) * colours.raise,
      { wet } = colours;
    count = lerp(count, 1.35 * bellyScales, Math.max(0.75 * fold, 0.6 * face));
    count = lerp(count, 1.1 * bellyScales, foot);
    let folds = Math.max(
      0.95 * fold,
      (build.slack ?? 0.3) * (1 - 0.6 * cover),
      0.75 * (build.gaunt ?? 0),
      colours.wrinkled * lerp(0.7, 1.15, big),
      0.8 * worn,
    );
    // dark in every hollow; hard and grey on the points of elbow, knee and heel
    const tone = (0.7 + 0.3 * fine + 0.3 * small) * lerp(0.34, 1.06, clamp(open * 1.12, 0, 1));
    col = shade(col, tone);
    col = blend(col, CALLUS, 0.34 * worn * (0.4 + 0.9 * fine));
    // dust that has settled on the back, and mud and dust from below, higher here than there, thick between the toes
    const from_ = y + 0.3 * (big - 0.5) + 0.14 * (small - 0.5),
      splash = sstep(0.7, 0.8, 0.55 * fine + 0.45 * small) * sstep(0.75, 0.3, y);
    col = blend(
      col,
      DUST,
      colours.dust *
        clamp(1.15 * sstep(0.4, 0.02, from_) + 0.35 * sstep(0.35, 0.95, ny) * (0.3 + 0.9 * small) * (1 - face) + 0.7 * splash, 0, 1) *
        lerp(0.55, 1, open),
    );
    raise *= 1 - 0.5 * worn;
    if (colours.mud) {
      // caked to the ankle, in plates and splashes above it, and smeared along the belly
      const caked = Math.max(
        sstep(0.5, 0.62, 0.9 * sstep(0.5, 0.04, y) + 0.5 * (0.5 * big + 0.5 * small) - 0.06 + 0.12 * (fine - 0.5)),
        0.8 * sstep(0.6, 0.68, 0.6 * small + 0.4 * fine) * sstep(0.85, 0.35, y),
        0.7 * sstep(-0.5, -0.9, ny) * sstep(0.5, 0.6, small) * (1 - face),
      );
      col = blend(col, shade(MUD, lerp(0.5, 1.1, fine) * lerp(0.5, 1, open)), 0.85 * colours.mud * caked);
      raise *= 1 - 0.6 * colours.mud * caked;
    }
    if (colours.blood) {
      const spilt = sstep(0.52, 0.66, 0.6 * small + 0.4 * fine),
        hand = limb * foot * sstep(0.05, 0.2, z),
        throat =
          sstep(under - 0.35, under + 0.1, y) *
          sstep(from - 0.3, from + 0.1, z) *
          sstep(0.1, -0.6, ny) *
          sstep(0.45, 0.65, mottle(x * 23, y * 3, z * 9));
      col = blend(col, BLOOD, colours.blood * Math.max(0.85 * hand * (0.3 + 0.7 * spilt), 0.75 * throat));
    }
    if (colours.dead) {
      // dried: stretched pale over what stands out, black where it has shrunk in, and torn
      const torn = sstep(0.62, 0.68, 0.7 * small + 0.3 * fine) * (1 - 0.5 * face);
      col = blend(col, shade(colours.belly, 0.8), 0.55 * colours.dead * sstep(0.88, 1, open) * big);
      col = shade(col, (1 - 0.72 * colours.dead * torn) * lerp(1, 0.45 + 0.6 * sstep(0.5, 1, open), colours.dead));
      raise *= 1 - 0.6 * colours.dead;
      wet = 0.04;
    }
    if (face) {
      let away = Infinity;
      for (const { at, r } of eyes) away = Math.min(away, Math.hypot(across - at[0], (place[1] - at[1]) * 1.1, place[2] - at[2]) / r);
      col = blend(col, shade(colours.mark, 0.6), 0.65 * sstep(2.1, 1.15, away));
      if (colours.blind) col = shade(col, lerp(1, 0.06, sstep(1.45, 0.95, away)));
      const du = place[1] - hingeUp,
        da = place[2] - hingeAlong,
        half = Math.atan2(-du, da),
        lower = da > 0.03 && half > head.gape / 2 + 0.12,
        cg = Math.cos(head.gape),
        sg = Math.sin(head.gape),
        up = lower ? hingeUp + du * cg + da * sg : place[1],
        along = lower ? hingeAlong + da * cg - du * sg : place[2];
      if (along > corner[2] - 0.05) {
        const [edge, wide] = lipLine(along),
          c0 = Math.cos(head.slope),
          s0 = Math.sin(head.slope),
          n = ny * c0 + nz * s0,
          turned = lower ? sstep(0.05, 0.5, n) : sstep(0.05, -0.5, n),
          // the floor and the roof are vaulted: deepest in the middle
          vault = 0.26 * sstep(0.95 * wide, 0.35 * wide, across),
          at = lower ? sstep(edge - 0.08 - vault, edge - 0.03 - vault, up) : sstep(edge + 0.03 + vault, edge - 0.015 + vault, up),
          within = sstep(1.08 * wide, 0.86 * wide, across + (along > 0.95 ? 0.06 : 0)),
          mouth = turned * at * within,
          line = sstep(0.03, 0.008, Math.abs(up - edge + (lower ? 0.035 : 0))) * (1 - mouth);
        col = blend(col, LIP, 0.7 * line);
        if (colours.blood) {
          const smeared = sstep(0.17, 0.02, Math.abs(up - edge)) * (0.35 + 0.65 * sstep(0.4, 0.62, mottle(x * 31, y * 9, z * 31)));
          col = blend(col, BLOOD, 0.85 * colours.blood * smeared * (1 - mouth));
        }
        if (mouth > 0) {
          col = blend(col, shade(colours.mouth, lerp(0.3, 1, open)), mouth);
          raise = lerp(raise, 0.2, mouth);
          wet = lerp(wet, 0.85 * (1 - colours.dead), mouth);
          folds *= 1 - mouth;
        }
      }
    }
    if (colours.bare) return { color: col, hide: [6 * x + 5 * z, 26 * y, HIDE.horn, 0.03] };
    if (colours.veins && !colours.dead) {
      // they stand out where the skin is thin over muscle, and never through a callus, a fold or a wet lip: dry skin alone has them (rendering/materials/hide-leather.js)
      const veined =
        colours.veins *
        Math.max(0.95 * limb, 0.7 * (1 - cover), 0.55 * face) *
        lerp(0.45, 1, sstep(0.35, 0.65, wide)) *
        (1 - fold) *
        (1 - worn) *
        (1 - 0.7 * foot) *
        sstep(0.5, 0.2, wet);
      wet = wet * (1 - Math.min(1, 4 * veined)) - veined;
    }
    // round a limb that stands the folds lie level, round the neck and the trunk they stand
    return {
      color: col,
      hide: [count, clamp(raise, 0, 1), folded(clamp(folds, 0, 1) * (limb > 0.5 ? 1 : -1) * sstep(0, 0.35, Math.abs(limb - 0.5))), wet],
    };
  };
}

export { hideColours, limbJoints, saurianHide };
