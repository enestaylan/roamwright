/**
 * How a near person's own flesh meets the light (geometry/people/person-head.js builds it): GLSL stages for the surface material
 * (surface-material.js, `person: 'flesh'`), the same stages a garment gives.
 *
 * Skin is lit three ways at once. An oily film on its surface throws back a soft and a sharper shine, broken by pores and by the
 * net of fine creases between them. Light that enters it wanders and comes out a little way off, red furthest: so a small round
 * form (a nose, a nostril's wing) is lit past the edge of the light, and the fine relief is drawn softer in red than in blue.
 * Where it folds deep, what light is left is red. Eyes are clear domes over a sunken iris; wet flesh and teeth shine.
 *
 * What a point is comes by its `aTag` (person-head.js's FLESH), its place on the face, how open it is to the light and what
 * grows there by its `aFace`.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { MARKS } from '../../geometry/people/face-marks.js';
import { COLOUR_KEPT } from '../../geometry/people/flesh-mesh.js';
import { RAW } from '../../geometry/people/person-skin-colour.js';
import { CHART_CODE } from '../../geometry/people/hand-skin.js';
import { HAND_CHART } from '../../math/people/hand-chart.js';
import { CHART, CHARTS, GRAIN } from '../../math/people/skin-textures.js';
import { faceChartTexture, skinGrainTexture } from './person-textures.js';
import { UNDER_HEAD, underHeadUniforms } from './under-head.js';

/**
 * A face and hair are wiped and shaken clean of what lies on the clothes: `taken` of it stays.
 *
 * @param {string} wear The shader statements that lay dust, blood and soot on the colour.
 * @param {number} taken The share of it that stays, 0 to 1.
 * @returns {string} Shader statements to put in their place.
 */
const keptClean = (wear, taken) =>
  `{ vec3 clean = diffuseColor.rgb;\n${wear}\ndiffuseColor.rgb = mix(clean, diffuseColor.rgb, ${taken.toFixed(2)}); }`;

const literal = v => v.toFixed(5);
const LOOK = {
  drift: { wide: [173, 67], tint: [0.02, -0.075, -0.075], second: 0.7 }, // how colour wanders over the skin: the spread of it (millimetres to a tile), and the change at its fullest
  uneven: { high: 0.8, worn: 1.1, apart: 1.3, fade: [1.2, 3.4] }, // the small swells and hollows of living skin, which break its shine: how high (millimetres, and what years add), how far apart two places are that a slope is taken from, and the pixel from which they are gone
  pore: { dark: 0.24, fade: [0.3, 0.95] }, // how much darker a pore is, and the pixel (millimetres) from which the grain fades and is gone
  // small things by the millimetre: spots and freckles (the cell each may lie in, how many cells have one), moles, and the fine red veins of the cheeks and nose
  spot: { cell: 8.5, share: 0.1, dark: [0.04, 0.1, 0.11] },
  // and of the freckled: how many cells have one at the most, where most lie, and how far about it (millimetres of the face)
  freckles: { share: 0.85, at: [20, -26], about: [40, 26] },
  mole: { cell: 27, share: 0.025, dark: [0.34, 0.45, 0.5] },
  vein: { wide: 31, dark: [0.03, 0.1, 0.08] },
  fuzz: 0.075, // the down of a cheek, pale against the light
  cool: { tint: [0.78, 0.88, 1.06], share: 2.1, bounce: 0.9, rough: 0.72, base: 0.16 }, // a very dark skin shows its form by what it throws back, a little blue: broad and soft (`rough`), as skin's net of creases scatters it, or it would be polished stone (`base`: how much rougher all of it is)
  // Out of the lamps' light a deep-coloured skin gives almost nothing back from within, and its form is told by the film on it alone:
  // what it mirrors of the light about it anywhere, where it mirrors the sky, and at a grazing look; and the green of a skin between
  // which it does so (a paler one is told by its own colour). It keeps a part of that light's `hue`, or black skin under an open sky
  // would be blue, and in a bright place it is `held` back, where less of it tells the form. The planes that look elsewhere stay as
  // dark as the skin is.
  sheen: { any: 0.13, sky: 0.27, grazing: 2.2, hue: 0.3, held: 10, tone: [0.03, 0.15] },
  // Where a face is oilier than the rest of it, over the bones and on the lips: there a deep-coloured skin mirrors a lamp and the sky more
  // sharply, and so its bones are read. Each: how far round and how high (millimetres), its breadth and height, how strong.
  oils: [
    [0, -14, 8, 34, 1], // the ridge of the nose
    [52, -19, 21, 11, 0.7], // the cheekbone
    [0, 48, 36, 20, 0.6], // the brow
    [31, 22, 20, 7, 0.45], // the bone over the eye
    [0, -104, 13, 10, 0.55], // the chin
  ],
  shown: { least: 0.62, most: 1.9, rough: 0.2, spec: 0.5 }, // how strong the film is between those places and on them; how much smoother it is there, and how much of its own light a lamp's gives
  // By night the eye opens to what is dark: a deep-coloured skin is seen by more of its own colour, and its form by the cool light that
  // comes round its edge from the sky
  night: { own: 11, lit: 11, film: 1.15, rim: 0.85, tint: [0.72, 0.86, 1.12], lamp: 4, room: 0.3, eye: 1.1 }, // (`lit`: how soon a lamp's light ends that, or it would be a brown skin beside a fire; `lamp`: how soon it ends the film's and the rim's, or it would be a grey one in a lit room; `room`: what is left there of the film, for walls are no open sky to mirror; `eye`: the same for the eyes)
  // In the shade of day it opens a little too: to that skin's own colour, and to the eyes under the brow (`lit`: how soon the light ends that)
  shade: { own: 0.8, eye: 0.7, lit: 3 },
  // a hand: how deep its lines lie in youth and how much years add; how lined it is as its veins begin to show and stand out whole; a nail over its bed, its free edge and half-moon, and how smooth it is
  hand: { lines: [0.62, 0.75], veins: [0.2, 0.75], nail: [0.6, 0.34, 0.29], edge: [0.62, 0.5, 0.42], shine: 0.36 },
  // the folds round a neck: how high each lies at the throat and how much higher at the nape (millimetres of the head), how broad they are, how deep in an old neck, and where they end
  // above the collar and begin under the jaw
  neck: { at: [[-128, 30], [-141, 24], [-160, 16]], broad: 3, deep: 0.45, dark: 0.26, from: [-100, -112], to: [-176, -160], round: 251 }, // prettier-ignore
  crease: [0.24, 0.38, 0.42], // how much of each colour a deep line takes away
  rough: { skin: 0.8, oily: 0.7, lip: 0.58, wet: 0.2, tooth: 0.17, ball: 0.09, cornea: 0.05, sweat: 0.24, far: 0.08 },
  carried: [0.1, 0.06, 0.046], // how far past its edge the light is carried in each colour: evenly, for how round a form is can only be read triangle by triangle, and shows as patches
  from: -0.45, // how far past its edge any light is seen at all (carried, and in the down): there too it is asked whether something stands in the way (lit-from.js)
  fold: [0.2, 0.75], // how shut a place is where the light in it begins to take the skin's own colour, and has it whole: an open cheek keeps the light's
  open: 0.8, // how open an even cheek and brow lie, which no skin is darker for: what is less open is a fold
  under: 0.32, // how much of the light from all about comes from over the head
  wet: 0.3, // how much of what is about them the wet edges of the lids mirror, between the lashes and the ball
  film: { sharper: 0.62, share: 0.09, bounce: 0.55 }, // the second, sharper shine of the film, how much of it there is, and how much a face throws back at all beside a plain surface
  catch: { spot: 260, share: 1.25, least: 0.07 }, // the light an eye catches from about it: how small the spot is, how much of what falls on the face it throws back, and in the dark
  bounded: [0.4, 0.27], // the brightness from which skin close to a strong lamp is held back by night, and how much more it can take on
  sunlit: 1, // and that from which it is by day: the sun lies on a fair skin as on all else
};
const vec = v => `vec3(${v.map(literal).join(', ')})`;

// How many cells of the skin have a spot at a place of it, of a crowd's freckled people: many over the nose and the cheeks, by the sixteen kinds of skin there are.
const FEW = literal(LOOK.spot.share),
  freckles = share => `
float spotted(vec2 at, float marks, float hand) {
  vec2 off = (at - vec2(${LOOK.freckles.at.map(literal).join(', ')})) / vec2(${LOOK.freckles.about.map(literal).join(', ')});
  return mix(${FEW}, ${literal(LOOK.freckles.share)}, step(marks + 0.5, ${literal(16 * share)}) * (hand > 0.5 ? 0.4 : exp(-dot(off, off))));
}`,
  SPOTS = `skinMark(own, ${literal(LOOK.spot.cell)}, `;

const DECLARATIONS = `/* glsl */
#define LIT_FROM ${literal(LOOK.from)}
uniform sampler2D uSkinGrain, uFaceChart, uFaceMarks;
uniform vec4 uIris; // a colour of the iris for the mood, and how far it stands in the place of its own (iris-moods.js)
uniform vec4 uFacePaint; // the colour of what is drawn on this face, and whether anything is (1), or its cuts are open ones too (2)
varying vec4 vFace;
float gScalp = 0.0; // how far the skin lies under hair too thick for any light (person-head.js, underHair)
varying float vFlesh;
float gKind = 0.0, gBare = 0.0, gEye = 0.0, gOpen = 1.0, gFine = 0.0, gRough = 0.5;
vec2 gSlope = vec2(0.0);
float gNail = 0.0; // how much of a nail lies here
float gOil = 0.0, gTone = 1.0, gDeep = 0.0, gOiled = 1.0; // gDeep: how deep-coloured the skin is; gOiled: how strong the film on it is here
float skinPlace(vec2 off) { return exp(-dot(off, off)); }
float skinHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
// How much of a small round mark lies here: at most one to a cell, in some of the cells.
float skinMark(vec2 at, float cell, float share, vec2 size, float own, float pixel) {
  vec2 q = at / cell, c = floor(q);
  float has = step(skinHash(c + own * 7.0), share), r = mix(size.x, size.y, skinHash(c + own + 3.7));
  vec2 m = (c + 0.25 + 0.5 * vec2(skinHash(c + own + 11.3), skinHash(c + own + 23.9))) * cell;
  return has * (1.0 - smoothstep(r * 0.55 - pixel * 0.5, r + pixel, length(at - m))) * min(1.0, r * 1.6 / max(pixel, 1e-4));
}
vec3 gPlaced = vec3(0.0); // what the lights that have a place have given, and not the town's lamps or a room's
vec3 gCarried = vec3(0.0), gForm = vec3(0.0, 0.0, 1.0);
// Turns a surface's normal down a slope given along two coordinates of it (in the surface's own length for each of theirs).
vec3 downSlope(vec3 n, vec2 slope, vec2 along, vec2 up) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, n), r2 = cross(n, px);
  float det = dot(px, r1);
  vec3 turned = abs(det) * n - sign(det) * (dot(slope, along) * r1 + dot(slope, up) * r2);
  float l = dot(turned, turned);
  return l > 1e-20 ? turned * inversesqrt(l) : n;
}
${UNDER_HEAD}`;

// In the surface's colour, once the point's own colour is in it.
const COLOUR = `/* glsl */
      {
        gKind = floor(vFlesh + 0.001);
        float lines = pow(fract(vFlesh + 0.0005), 1.4);
        float code = floor(vFace.z / 256.0), marks = mod(code, 16.0);
        gOil = floor(code / 16.0) / 7.0;
        gOpen = clamp((vFace.z - 256.0 * code) / ${literal(255 * LOOK.open)}, 0.0, 1.0);
        vec2 at = vFace.xy, ax = dFdx(at), ay = dFdy(at);
        if (gKind < 0.5) {
          // a hand's places are told finer, and lie in a chart of their own beside the face's
          float hand = step(${literal(CHART_CODE.from * 0.5)}, at.x), palm = hand * step(at.x, ${literal(CHART_CODE.from + CHART_CODE.side * 0.75)});
          if (hand > 0.5) {
            at.x -= ${literal(CHART_CODE.from)} + (1.0 - palm) * ${literal(CHART_CODE.side)};
            at /= ${literal(CHART_CODE.fine)};
            ax /= ${literal(CHART_CODE.fine)};
            ay /= ${literal(CHART_CODE.fine)};
          }
          float pixel = max(length(ax), length(ay)), lip = clamp(-vFace.w / 255.0, 0.0, 1.0), root = clamp(vFace.w / 255.0, 0.0, 1.0);
          gBare = 1.0;
          if (uFacePaint.w > 0.5 && hand < 0.5) {
            float half_ = vL.x < 0.0 ? -0.5 : 0.5;
            vec2 scale = vec2(half_ / ${literal(MARKS.wide)}, 1.0 / ${literal(MARKS.high - MARKS.low)});
            vec2 drawn = textureGrad(uFaceMarks, vec2(0.5 + at.x * scale.x, (at.y - ${literal(MARKS.low)}) * scale.y), ax * scale, ay * scale).rg;
            vec3 healed = uFacePaint.w > 1.5 ? ${vec(RAW)} : min(diffuseColor.rgb * vec3(1.3, 1.36, 1.4) + 0.035, 1.0);
            // (within a beard and under hair nobody paints: white between black hairs is a grey face over a brown throat)
            float painted = drawn.r * (1.0 - smoothstep(0.12, 0.5, root));
            diffuseColor.rgb = mix(mix(diffuseColor.rgb, uFacePaint.rgb, painted), healed, drawn.g);
          }
          gTone = diffuseColor.g;
          gFine = 1.0 - smoothstep(${literal(LOOK.pore.fade[0])}, ${literal(LOOK.pore.fade[1])}, pixel);
          vec2 own = at + (vL.x < 0.0 ? vec2(17.3, 9.1) : vec2(0.0)) + marks * vec2(31.7, 19.3); // the two halves of a face have their own pores
          vec4 slow = textureGrad(uSkinGrain, own / ${literal(LOOK.drift.wide[0])}, ax / ${literal(LOOK.drift.wide[0])}, ay / ${literal(LOOK.drift.wide[0])});
          vec2 qx = ax.yx / ${literal(LOOK.drift.wide[1])}, qy = ay.yx / ${literal(LOOK.drift.wide[1])};
          float quick = textureGrad(uSkinGrain, own.yx / ${literal(LOOK.drift.wide[1])}, qx, qy).a - 0.5;
          float swell = 1.0 - smoothstep(${literal(LOOK.uneven.fade[0])}, ${literal(LOOK.uneven.fade[1])}, pixel);
          vec2 rise = vec2(0.0);
          if (swell > 0.0)
            rise = (vec2(textureGrad(uSkinGrain, (own.yx + vec2(0.0, ${literal(LOOK.uneven.apart)})) / ${literal(LOOK.drift.wide[1])}, qx, qy).a, textureGrad(uSkinGrain, (own.yx + vec2(${literal(LOOK.uneven.apart)}, 0.0)) / ${literal(LOOK.drift.wide[1])}, qx, qy).a) - 0.5 - quick) *
              ((${literal(LOOK.uneven.high)} + ${literal(LOOK.uneven.worn)} * lines) * swell * (1.0 - lip) / ${literal(LOOK.uneven.apart)});
          float drift = (slow.a - 0.5) + ${literal(LOOK.drift.second)} * quick;
          diffuseColor.rgb *= 1.0 + 2.1 * drift * ${vec(LOOK.drift.tint)};
          float bare = (1.0 - lip) * (1.0 - root) * (1.0 - palm) * smoothstep(-110.0, -103.0, at.y), // (under the chin the coordinate is drawn out)
             pale = smoothstep(0.03, 0.2, diffuseColor.g);
          diffuseColor.rgb *= 1.0 - ${SPOTS}${FEW}, vec2(0.45, 1.3), marks, pixel) * bare * pale * ${vec(LOOK.spot.dark)};
          diffuseColor.rgb *= 1.0 - skinMark(own + 5.0, ${literal(LOOK.mole.cell)}, ${literal(LOOK.mole.share)}, vec2(0.5, 1.25), marks, pixel) * bare * ${vec(LOOK.mole.dark)};
          // fine red veins where the weather reaches the skin: beside the nose and over the cheeks
          float ridge = 1.0 - abs(textureGrad(uSkinGrain, own / ${literal(LOOK.vein.wide)}, ax / ${literal(LOOK.vein.wide)}, ay / ${literal(LOOK.vein.wide)}).a - 0.5) * 22.0;
          float reach = exp(-dot((at - vec2(38.0, -30.0)) / vec2(34.0, 22.0), (at - vec2(38.0, -30.0)) / vec2(34.0, 22.0)));
          diffuseColor.rgb *= 1.0 - clamp(ridge, 0.0, 1.0) * reach * (1.0 - hand) * bare * pale * (0.35 + lines) * ${vec(LOOK.vein.dark)};
          vec2 where = vec2(at.x / ${literal(CHART.wide)}, (at.y - ${literal(CHART.low)}) / ${literal(CHART.high - CHART.low)});
          vec2 scale = vec2(1.0 / ${literal(CHART.wide)}, 1.0 / ${literal(CHART.high - CHART.low)});
          float worn = where.x < 1.0 && where.y > 0.0 && where.y < 1.0 ? lines : 0.0;
          vec2 part = vec2(${literal(CHART.across / CHARTS.across)}, 1.0); // the face's share of the image
          if (hand > 0.5) {
            scale = vec2(1.0 / ${literal(HAND_CHART.wide)}, 1.0 / ${literal(HAND_CHART.high)});
            where = clamp(at * scale, 0.0, 1.0);
            part.x = ${literal(HAND_CHART.across / CHARTS.across)};
            worn = ${literal(LOOK.hand.lines[0])} + ${literal(LOOK.hand.lines[1])} * lines;
          }
          scale *= part;
          vec4 chart = textureGrad(uFaceChart, vec2(where.x * part.x + hand * (${literal(CHART.across / CHARTS.across)} + (1.0 - palm) * part.x), where.y), ax * scale, ay * scale);
          float nail = chart.a * hand * (1.0 - palm);
          chart.a *= 1.0 - hand;
          // what stands out on the back beside its lines and nails are veins, which not everybody shows
          worn *= mix(1.0, max(smoothstep(${literal(LOOK.hand.veins[0])}, ${literal(LOOK.hand.veins[1])}, lines), smoothstep(0.0, 0.05, chart.b + nail)), hand * (1.0 - palm));
          gSlope = (chart.rg * 2.0 - 1.0) * ${literal(CHART.slope)} * max(worn * mix(1.0, 0.4, chart.a), lip) + rise;
          diffuseColor.rgb *= 1.0 - chart.b * worn * mix(1.0, 0.45, chart.a) * ${vec(LOOK.crease)};
          // the folds a neck lies in: each its own way round, deeper in one place than in another
          float throat = (1.0 - hand) * lines * smoothstep(${literal(LOOK.neck.from[0])}, ${literal(LOOK.neck.from[1])}, at.y - 0.12 * at.x) * smoothstep(${literal(LOOK.neck.to[0])}, ${literal(LOOK.neck.to[1])}, at.y);
          if (throat > 0.004) {
            float round_ = at.x / ${literal(LOOK.neck.round)}, broad = max(${literal(LOOK.neck.broad)}, 1.2 * pixel), folded = 0.0;
            ${LOOK.neck.at
              .map(
                ([y, climbs], k) =>
                  `{ float d = at.y - (${literal(y)} + ${literal(climbs)} * round_ * round_ + 9.0 * (slow.a - 0.5) + 2.5 * sin(at.x * 0.031 + marks + ${literal(2.3 * k)})), g = exp(-d * d / (broad * broad)) * smoothstep(-0.25, 0.2, sin(at.x * ${literal(0.021 + 0.007 * k)} + ${literal(1.1 + 1.9 * k)} + marks) + 1.4 * throat - 0.2);
              folded = max(folded, g); gSlope.y += ${literal(2 * LOOK.neck.deep)} * throat * g * d / (broad * broad); }`,
              )
              .join('\n            ')}
            diffuseColor.rgb *= 1.0 - folded * ${literal(LOOK.neck.dark)} * min(1.0, 1.5 * throat) * min(1.0, ${literal(LOOK.neck.broad)} / broad) * ${vec(LOOK.crease)};
          }
          // the nose, the cheeks beside it and the brow are coarser and oilier than the rest
          float coarse = exp(-at.x * at.x / 700.0) * smoothstep(-60.0, -30.0, at.y) * (1.0 - smoothstep(60.0, 90.0, at.y)) * (1.0 - hand);
          gNail = smoothstep(0.15, 0.4, nail);
          if (gNail > 0.0) {
            float white = 0.6 * smoothstep(0.53, 0.61, nail), edge = smoothstep(0.74, 0.94, nail), dim = mix(0.5, 1.0, smoothstep(0.03, 0.3, diffuseColor.g));
            vec3 plate = mix(diffuseColor.rgb, ${vec(LOOK.hand.nail)} * dim, 0.42);
            plate = mix(plate, ${vec(LOOK.hand.edge)} * dim, 0.45 * white + 0.3 * edge);
            diffuseColor.rgb = mix(diffuseColor.rgb, plate, gNail);
          }
          float pit = 0.0;
          if (gFine > 0.0) {
            vec4 grain = textureGrad(uSkinGrain, own / ${literal(GRAIN.wide)}, ax / ${literal(GRAIN.wide)}, ay / ${literal(GRAIN.wide)});
            float deep = gFine * (0.5 + 0.7 * coarse + 0.5 * lines) * (1.0 - 0.75 * lip) * (1.0 - 0.92 * gNail) * (1.0 - 0.45 * palm);
            pit = grain.b * deep;
            gSlope += (grain.rg * 2.0 - 1.0) * ${literal(GRAIN.slope)} * deep;
            diffuseColor.rgb *= 1.0 - ${literal(LOOK.pore.dark)} * pit * vec3(0.8, 1.0, 1.05);
            // cut hair shows as dark points in the skin it grows from
            float points = textureGrad(uSkinGrain, own.yx / ${literal(GRAIN.wide * 0.62)}, ax.yx / ${literal(GRAIN.wide * 0.62)}, ay.yx / ${literal(GRAIN.wide * 0.62)}).b;
            diffuseColor.rgb *= 1.0 - root * 0.6 * smoothstep(0.25, 0.75, points) * gFine;
          }
          gRough = mix(mix(${literal(LOOK.rough.skin)}, ${literal(LOOK.rough.oily)}, coarse) - gOil * (0.1 + 0.12 * coarse), ${literal(LOOK.rough.lip)}, lip) + 0.2 * pit - 0.18 * drift + ${literal(LOOK.rough.far)} * (1.0 - gFine) + 0.12 * root;
          gRough = mix(gRough, ${literal(LOOK.hand.shine)}, gNail);
          gRough += ${literal(LOOK.cool.base)} * (1.0 - smoothstep(0.012, 0.06, gTone));
          gDeep = 1.0 - smoothstep(${literal(LOOK.sheen.tone[0])}, ${literal(LOOK.sheen.tone[1])}, gTone);
          gScalp = smoothstep(0.6, 0.95, root) * smoothstep(0.012, 0.004, gTone);
          gDeep *= 1.0 - smoothstep(0.05, 0.4, root); // the scalp is dark by the hair on it, and hair has no film and no deep colour of its own to show
          if (gDeep > 0.0) {
            float oiled = (1.0 - hand) * min(1.0, 0.8 * lip * (1.0 - uNight) + ${LOOK.oils
              .map(
                ([x, y, wide, high, strong]) =>
                  `${literal(strong)} * skinPlace((at - vec2(${literal(x)}, ${literal(y)})) / vec2(${literal(wide)}, ${literal(high)}))`,
              )
              .join(' + ')});
            // under hair there is no film to see
            gOiled = mix(1.0, mix(${literal(LOOK.shown.least)}, ${literal(LOOK.shown.most)}, oiled) * (1.0 - smoothstep(0.05, 0.4, root)), gDeep);
            gRough -= ${literal(LOOK.shown.rough)} * oiled * gDeep;
          }
          if (hand > 0.5) gSlope /= ${literal(CHART_CODE.fine)}; // told for a millimetre, and used by the steps of the hand's places
          gRough = mix(gRough, ${literal(LOOK.rough.sweat)}, 0.7 * uActorWear.y * (0.6 + 0.8 * slow.a));
        } else if (gKind < 1.5) {
          gBare = 0.6;
          gRough = ${literal(LOOK.rough.wet)};
        } else if (gKind > 2.5) {
          gBare = 0.35;
          gRough = ${literal(LOOK.rough.tooth)};
        } else {
          gEye = 1.0;
          vec2 p = at / 10000.0, gx = ax / 10000.0, gy = ay / 10000.0;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
#ifdef FLAT_SHADED
          vec3 n = normalize(cross(px, py));
#else
          vec3 n = normalize(vNormal);
#endif
          vec3 a1 = cross(py, n), a2 = cross(n, px);
          vec3 T = a1 * gx.x + a2 * gy.x, B = a1 * gx.y + a2 * gy.y, eye = normalize(vViewPosition);
          T *= inversesqrt(max(dot(T, T), 1e-20)); B *= inversesqrt(max(dot(B, B), 1e-20));
          float r = length(p), edge = 0.488;
          // the ray bends at the clear dome and goes on down to the iris, which lies flat behind it
          vec2 slant = vec2(dot(eye, T), dot(eye, B)) / 1.336;
          float deep = 0.2 * max(0.0, 1.0 - r * r / (edge * edge));
          vec2 q = (p - slant * deep / sqrt(max(0.2, 1.0 - dot(slant, slant)))) / edge;
          float s = length(q), turn = atan(q.y, q.x) * 0.15915494, soft = max(length(gx), length(gy)) / edge;
          vec2 ray = vec2(turn * 1.0, s * 0.16 + 0.31 * step(0.0, vFace.w));
          float thread = textureLod(uSkinGrain, ray * vec2(2.0, 1.0), 2.0).a, thick = textureLod(uSkinGrain, ray * vec2(5.0, 1.4), 1.0).a;
          vec3 iris = mix(diffuseColor.rgb, uIris.rgb, uIris.w) * (0.35 + 1.5 * thread) * (0.6 + 0.8 * thick);
          iris *= mix(vec3(1.5, 1.2, 0.8), vec3(1.0), smoothstep(0.36, 0.62, s + 0.18 * (thread - 0.5))); // the ring about the pupil is warmer
          iris *= 1.0 - 0.78 * smoothstep(0.74, 1.0, s);
          iris *= 0.75 + 0.7 * clamp(0.5 - 0.62 * q.y, 0.0, 1.0); // light that comes in from above gathers low in the iris
          float open = lines > 0.25 ? length(q * vec2(5.6, 1.18)) : s / 0.37;
          iris *= smoothstep(0.92 - soft * 2.0, 1.06 + soft * 2.0, open);
          float red = textureLod(uSkinGrain, p * vec2(0.9, 1.7) + 0.13, 0.0).b, corner = smoothstep(0.5, 0.98, abs(p.x));
          vec3 white = mix(vec3(0.4, 0.355, 0.32), vec3(0.42, 0.26, 0.21), 0.75 * corner);
          white *= 1.0 - vec3(0.05, 0.3, 0.3) * smoothstep(0.35, 0.9, red) * (0.25 + corner);
          diffuseColor.rgb = mix(iris, white, smoothstep(edge * 0.93, edge * 1.06, r));
          diffuseColor.rgb *= gOpen * (1.0 + ${literal(LOOK.night.eye)} * uNight);
          gRough = mix(${literal(LOOK.rough.cornea)}, ${literal(LOOK.rough.ball)}, smoothstep(edge * 0.95, edge * 1.1, r));
        }
      }`;

// Once the surface's normal is known: the fine relief.
const NORMAL = `/* glsl */
        gForm = normal;
        if (gBare > 0.0) {
          gCarried = ${vec(LOOK.carried)} * gBare;
          if (gKind < 0.5) normal = downSlope(normal, gSlope * 0.001, dFdx(vFace.xy), dFdy(vFace.xy));
        }`;

// After the physical material's own lighting is declared: every light of it passes through RE_Direct, which is wrapped.
const LIGHTS = `/* glsl */
#define LAMP_HUE 0.32
float gDark() { return step(gKind, 0.5) * (1.0 - smoothstep(0.012, 0.06, gTone)); }
void fleshLight(const in vec3 lamp, const in vec3 toLamp, const in vec3 facing, const in vec3 eye, const in PhysicalMaterial stuff, inout ReflectedLight sum) {
  if (gBare <= 0.0) return;
  float plain = max(dot(facing, toLamp), 0.0), form = dot(gForm, toLamp), fine = dot(facing, toLamp);
  // red has travelled furthest and forgotten the fine relief; blue comes out where it went in
  vec3 turned = vec3(mix(fine, form, 0.7), mix(fine, form, 0.35), mix(fine, form, 0.15));
  vec3 past = gCarried * (1.0 - 0.85 * smoothstep(0.1, 0.55, form)); // only the edge of the light is tinted, not what is well lit
  vec3 carried = max(turned + past, 0.0) / ((1.0 + past) * (1.0 + 0.5 * past));
  // the eye takes a flame's colour for white and sees the skin under it: a coloured lamp keeps its brightness, and less of its hue
  vec3 seen = mix(lamp, vec3(dot(lamp, vec3(0.2126, 0.7152, 0.0722))), LAMP_HUE);
  sum.directDiffuse += (seen * carried - lamp * plain) * stuff.diffuseContribution * (0.318310 * gBare);
  // the down on it catches the light that comes from behind the edge
  float edge = 1.0 - clamp(dot(gForm, eye), 0.0, 1.0), skin = step(gKind, 0.5);
  sum.directSpecular += lamp * (edge * edge * edge * clamp(form - LIT_FROM, 0.0, 1.0) * ${literal(LOOK.fuzz)} * skin * smoothstep(0.0, 0.25, stuff.diffuseContribution.g));
  if (plain > 0.0) {
    PhysicalMaterial film = stuff;
    film.roughness = max(0.09, stuff.roughness * ${literal(LOOK.film.sharper)});
    sum.directSpecular += lamp * plain * BRDF_GGX(toLamp, eye, facing, film) * ((${literal(LOOK.film.share)} + 0.3 * gOil * skin) * gBare * (1.0 - 0.8 * gDark()));
    film.roughness = ${literal(LOOK.cool.rough)} - ${literal(LOOK.shown.rough)} * smoothstep(1.0, ${literal(LOOK.shown.most)}, gOiled);
    sum.directSpecular += lamp * ${vec(LOOK.cool.tint)} * plain * BRDF_GGX(toLamp, eye, facing, film) * (${literal(LOOK.cool.share)} * gDark() * mix(1.0, gOiled, ${literal(LOOK.shown.spec)}));
  }
}
#undef RE_Direct
#define RE_Direct( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ) { if (gKind < 0.5) lampA.color *= underHead(lampA.direction); RE_Direct_Physical( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ); fleshLight( lampA.color, lampA.direction, facingA, eyeA, stuffA, sumA ); gPlaced = sumA.directDiffuse; }`;

// Once all light is in: what the folds keep out, the warm rest of it in them, and the hold on a face close to a lamp.
const CLOSED = `/* glsl */
      if (gKind < 0.5) {
        // the sky, and the lamps of a street and of a room, hang over people: a head takes its part of what they give, which comes from all sides
        float over = mix(1.0, underHead(viewMatrix[1].xyz), ${literal(LOOK.under)});
        reflectedLight.directDiffuse = gPlaced + (reflectedLight.directDiffuse - gPlaced) * over;
        reflectedLight.indirectDiffuse *= over;
      }
      { float shut = 1.0 - gOpen;
        // light that finds its way into a fold goes from one side of it to the other, and a pale skin gives most of it on (the usual fit
        // of that to how open a place is and what it is coloured)
        vec3 give = diffuseColor.rgb * gBare, open = vec3(gOpen),
          left = max(open, ((open * (2.0404 * give - 0.3324) + (0.6417 - 4.7951 * give)) * open + 2.7552 * give + 0.6903) * open);
        left = mix(vec3(dot(left, vec3(0.3333))), left, smoothstep(${literal(LOOK.fold[0])}, ${literal(LOOK.fold[1])}, shut));
        if (gEye < 0.5) {
          reflectedLight.indirectDiffuse *= left;
          reflectedLight.directDiffuse *= mix(vec3(1.0), left, 0.55);
        }
        float shine = clamp(1.0 - 1.5 * shut, 0.0, 1.0) * mix(1.0, ${literal(LOOK.film.bounce)}, step(gKind, 0.5));
        shine *= 1.0 - 0.92 * gScalp; // no light comes through hair to be thrown back by the skin under it
        if (gKind > 0.5 && gKind < 1.5) shine *= ${literal(LOOK.wet)};
        reflectedLight.directSpecular *= shine;
        reflectedLight.indirectSpecular *= shine * mix(1.0, 0.65, step(gKind, 0.5)) * mix(vec3(1.0), ${vec(LOOK.cool.tint)} * (1.0 + ${literal(LOOK.cool.bounce)}), gDark());
        if (gDeep > 0.0) {
          vec3 look = normalize(vViewPosition), about = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.002));
          float graze = 1.0 - clamp(dot(normal, look), 0.0, 1.0), sky = smoothstep(-0.2, 0.85, dot(reflect(-look, normal), viewMatrix[1].xyz));
          float bright = dot(about, vec3(0.2126, 0.7152, 0.0722));
          vec3 tone = mix(vec3(bright), about, ${literal(LOOK.sheen.hue)});
          float seen = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.3333)) / max(dot(diffuseColor.rgb, vec3(0.3333)), 0.002);
          float dim = uNight * exp(-${literal(LOOK.night.lamp)} * seen);
          reflectedLight.indirectSpecular += tone * ${vec(LOOK.night.tint)} * (dim * gDeep * (1.0 - shut) * gOpen * gOpen * gOpen * ${literal(LOOK.night.rim)} * (0.3 + 0.7 * sky) * graze * graze * graze * min(1.0, gOiled * 2.0));
          reflectedLight.indirectSpecular += tone * (gDeep * gOiled * (1.0 + ${literal(LOOK.night.film)} * dim) * mix(1.0, ${literal(LOOK.night.room)}, uNight - dim) / (1.0 + ${literal(LOOK.sheen.held)} * bright) * (1.0 - shut) *
            (${literal(LOOK.sheen.any)} + ${literal(LOOK.sheen.sky)} * sky * sky + ${literal(LOOK.sheen.grazing)} * (0.35 + 0.65 * sky) * graze * graze * graze * graze));
          seen = 1.0 + gDeep * mix(${literal(LOOK.shade.own)} * exp(-${literal(LOOK.shade.lit)} * seen), ${literal(LOOK.night.own)} * exp(-${literal(LOOK.night.lit)} * seen), uNight);
          reflectedLight.directDiffuse *= seen;
          reflectedLight.indirectDiffuse *= seen;
        }
        vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        if (gEye > 0.5) {
          vec3 eye = normalize(vViewPosition), come = lit / max(diffuseColor.rgb, vec3(0.02));
          float opened = 1.0 + ${literal(LOOK.shade.eye)} * (1.0 - uNight) * exp(-${literal(LOOK.shade.lit)} * dot(come, vec3(0.3333)));
          reflectedLight.directDiffuse *= opened;
          reflectedLight.indirectDiffuse *= opened;
          lit *= opened;
          float spot = pow(max(dot(normal, normalize(eye + normalize(vec3(-0.26, 0.42, 0.87)))), 0.0), ${literal(LOOK.catch.spot)});
          reflectedLight.directSpecular += spot * (${literal(LOOK.catch.least)} + ${literal(LOOK.catch.share)} * dot(come, vec3(0.3333)));
        }
        float top = max(lit.r, max(lit.g, lit.b)), from = mix(${literal(LOOK.sunlit)}, ${literal(LOOK.bounded[0])}, uNight), over = top - from;
        if (over > 0.0) {
          float held = (from + ${literal(LOOK.bounded[1])} * (1.0 - exp(-over / ${literal(LOOK.bounded[1])}))) / top;
          reflectedLight.directDiffuse *= held;
          reflectedLight.indirectDiffuse *= held;
        } }`;

/**
 * The stages of a near person's flesh.
 * @param {object} [options]
 * @param {{ declarations: string, color: string }} options.wear What dirties and bloodies the surface (garment-material.js's figureWear).
 * @param {number} [options.freckled] How many people have freckles over the nose and the cheeks, as a share; none.
 * @returns {{ vertexDeclarations: string, vertexAssign: string, declarations: string, color: string, normal: string, roughness: string, lights: string, closed: string, uniforms: object }}
 *   `color` follows the vertex colour, `normal` the surface's normal, `roughness` the material's own; `lights` follows
 *   the physical lighting's declarations and `closed` the lights.
 */
function personSkin({ wear, freckled = 0 }) {
  return {
    vertexDeclarations: '\nattribute vec4 aFace; attribute float aTag; varying vec4 vFace; varying float vFlesh;',
    vertexAssign: ` vFace = aFace; vFlesh = aTag; ${COLOUR_KEPT}`,
    declarations: `${wear.declarations}\n${DECLARATIONS}${freckled ? freckles(freckled) : ''}`,
    color: `${freckled ? COLOUR.replace(SPOTS + FEW, SPOTS + 'spotted(at, marks, hand)') : COLOUR}\n${keptClean(wear.color, 0.55)}`,
    normal: NORMAL,
    roughness: 'roughnessFactor = clamp(gRough + gWearRough, 0.04, 0.95);',
    lights: LIGHTS,
    closed: CLOSED,
    uniforms: {
      uSkinGrain: { value: skinGrainTexture() },
      uFaceChart: { value: faceChartTexture() },
      uFaceMarks: { value: null },
      uFacePaint: { value: new THREE.Vector4() },
      uIris: { value: new THREE.Vector4(0, 0, 0, 0) },
      ...underHeadUniforms(),
    },
  };
}

export { keptClean, personSkin };
