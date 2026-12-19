import { CREASED, PLAIN } from '../geometry/garment-tags.js';
import { FOLD_SLOPES } from '../math/cloth-textures.js';
import { glslVec3 } from './glsl-literal.js';
import { WOUNDS } from './figure-wounds.js';

const DEFAULT_GARMENT_FOLDS = {
  hang: [1, 0.3], //      the long folds' texture tiles round the body (once: no fold comes twice) and for each metre up it
  crumple: [5, 4.2], //   the crumple's, and how far it leans round the body for each metre up it
  lean: 1.3,
  deep: [0.014, 0.009], // how far each stands out at its fullest (metres)
  smooth: 0.28, //        how much of the long folds cloth that lies smooth has, of what cloth hanging in folds has
  shade: [0.55, 0.45], // how much darker the foot of a long fold is, and a crease of the crumple
  fade: [0.008, 0.022], // the size of a pixel (metres) from which the folds fade and are gone: a fold a pixel or two wide would crawl
  slope: FOLD_SLOPES, //    the steepest slope each field's byte holds (of its height, for each tile)
};
const shaderFloat = value => value.toFixed(4);
const vec3Expr = value => (typeof value === 'string' ? value : glslVec3(value));
// What each kind of garment is to the eye (KIND order): how much of the
// cloth texture's weave is smoothed away and the tone it is left at (of a plain weave's), how much of the long folds and of
// the crumple it takes, how rough it is (a plain weave keeps the material's own: 0) and how much a metal.
const DEFAULT_GARMENT_KINDS = [
  [0, 1, 1, 1, 0, 0], //            wool: the weave as it is, soft and matte
  [0.55, 1.14, 1, 1.35, 0.84, 0], // linen: a finer, paler weave, which crumples more
  [0.82, 1.04, 1.05, 0.6, 0.6, 0], // silk: its fine weave barely seen, and a soft sheen that moves with the light over its folds
  [0.92, 0.96, 0.22, 0.75, 0.56, 0], // leather: smooth, creased where it bends, with a low sheen
  [1, 0.87, 0, 0, 0.48, 0.48], //    mail: small links over a dark backing
  [1, 1.12, 0, 0, 0.34, 0.6], //     plate: smooth and bright, no folds
];
const DEFAULT_GARMENT_WEAR = {
  dustTint: 'vec3(0.50, 0.48, 0.45)',
  spatterTint: 'vec3(0.18, 0.03, 0.03)',
  woundTint: 'vec3(0.30, 0.07, 0.07)', // what a wound's blood leaves on cloth and skin: the surface's own shade, darkened and red
  scorchDarken: 0.72,
  catchlightTint: 'vec3(0.96, 0.97, 1.0)',
};
const DEFAULT_WEAVE_TONE = 0.76, // the tone of the plain weave (the cloth texture's, with its gain), which a smoothed kind keeps
  DEFAULT_LEATHER = { grain: 0.14, worn: 0.18 },
  DEFAULT_PLATE_WEAR = { face: 0.22, edge: 0.38 },
  DEFAULT_MAIL = { around: 120, up: 210, fade: [0.18, 0.44] }; // links to the circumference and rows per metre
const WOUND_RUN = 5.0; // how far a wound's blood runs down it, in the wound's sizes

function buildKindExpr(kinds, column) {
  if (!kinds.length) throw new TypeError('garmentShader requires at least one garment kind');
  if (kinds.length === 1) return shaderFloat(kinds[0][column]);
  const parts = [];
  for (let i = 0; i < kinds.length - 1; i++) {
    parts.push(`kind < ${(i + 0.5).toFixed(1)} ? ${shaderFloat(kinds[i][column])}`);
  }
  return `(${parts.join(' : ')} : ${shaderFloat(kinds[kinds.length - 1][column])})`;
}

// What the fragment shader declares: the textures; the folds' slopes across the screen (metres of height a pixel), which
// GARMENT_FOLDS works out and FOLD_RELIEF turns the normal by; and how worn smooth a spot of leather is, for its sheen.
// `itemTint` (a figure drawn as itself, never a crowd's): what it holds in its hands takes a tint while it burns, from
// `uActorBurn` (the fire's colour, and how much of it the item takes), on the vertices skinned to the item bones (`vHeld`).
// `wounds`: blood where the figure was struck, at the points of `uActorWounds`.
function foldPars(itemTint, wounds) {
  return `/* glsl */
uniform sampler2D uFolds, uCrumple;
uniform vec4 uActorWear;
${itemTint ? 'uniform vec4 uActorBurn;\nvarying float vHeld;\n' : ''}${wounds ? `uniform vec4 uActorWounds[${WOUNDS}];\n` : ''}vec2 gFold = vec2(0.0);
float gWorn = 0.0;
float gWearRough = 0.0;
float mailLink(vec2 uv, float row, float aa) {
  float x = fract(uv.x + 0.5 * mod(row, 2.0)) - 0.5;
  float y = uv.y - row - 0.5;
  float radius = length(vec2(x + y * (0.24 - 0.48 * mod(row, 2.0)), y * 0.74));
  return 1.0 - smoothstep(0.052, 0.052 + aa, abs(radius - 0.42));
}`;
}

// In the surface's colour (after vSk, the tag, and vL, the point as built, are known): the garment's own weave or smoothness,
// the folds' slopes, and their shade.
function garmentFoldsSnippet({ folds, kinds, weaveTone, leather, plateWear, mail, leatherKind, mailKind, plateKind, sampleArea }) {
  const kindOf = col => buildKindExpr(kinds, col);
  const leatherMatch = leatherKind >= 0 ? `1.0 - step(0.5, abs(kind - ${leatherKind.toFixed(1)}))` : '0.0';
  const plateMatch = plateKind >= 0 ? `step(${(plateKind - 0.5).toFixed(1)}, kind)` : '0.0';
  const mailBlock =
    mailKind >= 0
      ? `
          if (kind == ${mailKind.toFixed(1)}) {
            float pixel = max(length(round) * ${shaderFloat(mail.around)}, length(up) * ${shaderFloat(mail.up)});
            float detail = 1.0 - smoothstep(${shaderFloat(mail.fade[0])}, ${shaderFloat(mail.fade[1])}, pixel);
            if (detail > 0.0) {
              vec2 uv = vec2(turn * ${shaderFloat(mail.around)}, vL.y * ${shaderFloat(mail.up)});
              float row = floor(uv.y), aa = max(0.02, pixel * 0.5);
              // Alternating rows lean and stagger so adjacent links meet on the half-row.
              float link = max(mailLink(uv, row, aa), mailLink(uv, row + (fract(uv.y) < 0.5 ? -1.0 : 1.0), aa));
              diffuseColor.rgb *= 1.0 + detail * (link - 0.4) * 0.75;
              gH += detail * (link - 0.4) * 0.10;
              gWorn = detail * link * 0.32;
            }
          }`
      : '';
  return `/* glsl */
      { float worn = -vSk, kind = floor(worn + 0.001), show = step(0.05, worn) * (1.0 - smoothstep(${shaderFloat(folds.fade[0])}, ${shaderFloat(folds.fade[1])}, length(fwidth(vViewPosition))));
        vec3 bx = dFdx(vL), by = dFdy(vL);
        if (worn > 0.05) { float even = ${kindOf(0)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${shaderFloat(weaveTone)}), even) * ${kindOf(1)}; gH = mix(gH, 0.5, even); }
        if (show > 0.0) {
          float crease = clamp((worn - kind - ${shaderFloat(PLAIN)}) / ${shaderFloat(CREASED - PLAIN)}, 0.0, 1.0), turn = atan(vL.x, vL.z) * 0.15915494;
          // how far round the body, and up it, a pixel to the right and a pixel up are
          vec2 round = vec2(vL.z * bx.x - vL.x * bx.z, vL.z * by.x - vL.x * by.z) / (6.2832 * max(dot(vL.xz, vL.xz), 0.0036)), up = vec2(bx.y, by.y);
          vec2 hu = round * ${shaderFloat(folds.hang[0])}, cu = round * ${shaderFloat(folds.crumple[0])} + up * ${shaderFloat(folds.lean)}, cv = up * ${shaderFloat(folds.crumple[1])};
          vec2 hang = textureLod(uFolds, vec2(turn * ${shaderFloat(folds.hang[0])}, vL.y * ${shaderFloat(folds.hang[1])}), 0.5 * log2(max(dot(hu, hu), dot(up, up) * ${shaderFloat(folds.hang[1] ** 2)}) * ${sampleArea})).rg;
          vec3 crumple = textureLod(uCrumple, vec2(turn * ${shaderFloat(folds.crumple[0])} + vL.y * ${shaderFloat(folds.lean)}, vL.y * ${shaderFloat(folds.crumple[1])}), 0.5 * log2(max(dot(cu, cu), dot(cv, cv)) * ${sampleArea})).rgb;
          // half gathered, the cloth hangs in its long folds; past that it is crumpled as well. Leather is creased a little wherever it is
          float leather = ${leatherMatch}, fall = show * mix(${shaderFloat(folds.smooth)}, 1.0, min(1.0, crease * 2.0)) * ${kindOf(2)};
          float crush = max(crease * 2.0 - 1.0, 0.0); crush = show * max(crush * crush, 0.15 * leather) * ${kindOf(3)};
          gFold = fall * ${shaderFloat(folds.deep[0] * folds.slope[0])} * (hang.r * 2.0 - 1.0) * hu
            + crush * ${shaderFloat(folds.deep[1] * folds.slope[1])} * ((crumple.r * 2.0 - 1.0) * cu + (crumple.g * 2.0 - 1.0) * cv);
          diffuseColor.rgb *= (1.0 - ${shaderFloat(folds.shade[0])} * fall * (1.0 - hang.g)) * (1.0 - ${shaderFloat(folds.shade[1])} * crush * (1.0 - crumple.b));
          // Plate's tag can mark an exposed edge. The existing crease field breaks up its polish.
          float plate = ${plateMatch};
          float edge = plate * smoothstep(0.65, 0.96, crease) * mix(0.6, 1.0, crumple.b);
          gWorn = show * max(max(leather, plate) * crumple.b, edge);
          diffuseColor.rgb *= 1.0 + show * (${shaderFloat(plateWear.edge)} * edge - plate * ${shaderFloat(plateWear.face)} * (1.0 - crumple.b) * (1.0 - edge));
          diffuseColor.rgb *= 1.0 + leather * show * (${shaderFloat(leather.worn)} * crumple.b * crumple.b - ${shaderFloat(leather.grain)} * (1.0 - crumple.b));${mailBlock}
        } }`;
}

// After the material's own roughness and metalness are known: the garment's, plus progressive sweat/blood/dust/scorch wear.
function garmentSheenSnippet(kinds, itemTint) {
  const kindOf = col => buildKindExpr(kinds, col);
  return `/* glsl */
        { float worn = -vSk, kind = floor(worn + 0.001), rough = ${kindOf(4)};
          if (worn > 0.05) { if (rough > 0.0) roughnessFactor = rough - 0.16 * gWorn; metalnessFactor = ${kindOf(5)}; }
          roughnessFactor = clamp(roughnessFactor + gWearRough, 0.08, 0.99);${itemTint ? ITEM_TINT_SHEEN : ''} }`;
}

// The blood of a wound: at the point it struck, and running down from it in a streak that narrows and breaks off, both
// darkening the surface like soaked cloth; gone before it is a pixel or two wide, when it would crawl.
function woundSnippet(smoothness, wear) {
  return `/* glsl */
      if (uActorWounds[0].w > 0.0 && (${smoothness}) < 1.4) {
        float stain = 0.0, pixel = length(fwidth(vL));
        for (int i = 0; i < ${WOUNDS}; i++) {
          vec4 wound = uActorWounds[i];
          if (wound.w <= 0.0) break;
          vec3 dv = vL - wound.xyz;
          float blob = 1.0 - smoothstep(wound.w * 0.5, wound.w, length(dv));
          float down = wound.xyz.y - vL.y, along = clamp(down / (wound.w * ${WOUND_RUN.toFixed(1)}), 0.0, 1.0);
          float ragged = texture2D(uCrumple, vec2(0.37 * wound.x + 0.61 * wound.z + 0.5, vL.y * 6.0 + wound.y)).g;
          float width = wound.w * (0.5 - 0.3 * along) * (0.6 + 0.8 * ragged);
          float streak = step(0.0, down) * (1.0 - smoothstep(width * 0.4, width, length(dv.xz))) * (1.0 - smoothstep(0.4, 1.0, along));
          stain = max(stain, max(blob, streak) * (1.0 - smoothstep(wound.w * 0.12, wound.w * 0.4, pixel)));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${vec3Expr(wear.woundTint)}, stain);
        gWearRough -= 0.3 * stain;
      }`;
}

// What the figure holds, alight: its surface takes the fire's colour in proportion to how much it burns.
const ITEM_TINT_COLOUR = `/* glsl */
      { float lit = vHeld * uActorBurn.w;
        if (lit > 0.001) diffuseColor.rgb *= mix(vec3(1.0), uActorBurn.rgb, lit); }`;

// An item that burns with a dark fire is soot and not polished metal: it keeps little of either.
const ITEM_TINT_SHEEN = `/* glsl */
          { float lit = vHeld * uActorBurn.w;
            if (lit > 0.001) { metalnessFactor *= 1.0 - 0.75 * lit; roughnessFactor = mix(roughnessFactor, 0.58, lit); } }`;

// Progressive per-actor dust (x), sweat sheen (y), blood spatter (z), and scorch soot (w) accumulated across a scene.
// On patterned bare skin (patternMask > 0), heavy cloth-crumple spatter blobs and wet-gloss drops are attenuated so body markings stay legible.
const actorWearSnippet = (smoothness, wear, patternMask = '0.0') => `/* glsl */
      if (dot(uActorWear, vec4(1.0)) > 0.001 && (${smoothness}) < 1.4) {
        vec3 wearSample = texture2D(uCrumple, vec2(atan(vL.x, vL.z) * 0.6366 + vL.y * 0.85, vL.y * 2.35)).rgb;
        float patFade = 1.0 - 0.88 * clamp(${patternMask}, 0.0, 1.0);
        float hemWeight = 1.0 - smoothstep(0.18, 1.08, vL.y);
        float shoulderWeight = smoothstep(1.15, 1.52, vL.y) * (1.0 - smoothstep(1.54, 1.72, vL.y));
        float dustMask = clamp(uActorWear.x * (0.34 + 0.66 * hemWeight + 0.24 * shoulderWeight) * (0.55 + 0.7 * wearSample.g), 0.0, 0.78);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3Expr(wear.dustTint)} * (0.76 + 0.36 * wearSample.r), dustMask);
        float torsoMask = smoothstep(0.45, 1.48, vL.y) * (1.0 - smoothstep(1.52, 1.78, vL.y));
        float spatter = smoothstep(0.66 - 0.26 * uActorWear.z, 0.86 - 0.22 * uActorWear.z, wearSample.r * 0.65 + wearSample.b * 0.45) * torsoMask * step(0.01, uActorWear.z) * patFade;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${vec3Expr(wear.spatterTint)}, clamp(spatter * uActorWear.z * 1.15, 0.0, 0.88));
        float scorchMask = clamp(uActorWear.w * (0.35 + 0.65 * wearSample.b) * smoothstep(0.15, 1.55, vL.y), 0.0, 0.82);
        diffuseColor.rgb *= 1.0 - ${wear.scorchDarken} * scorchMask;
        float skinMask = clamp(${smoothness}, 0.0, 1.0);
        gWearRough = 0.14 * dustMask + 0.12 * scorchMask - 0.26 * uActorWear.y * skinMask * patFade - 0.32 * spatter * uActorWear.z;
      }`;

// Crisp view-space corneal catchlight and subtle wet tearline sheen on eye vertices (tagged above skin smoothness > 1.5).
const cornealCatchlightSnippet = (smoothness, wear) => `/* glsl */
        if ((${smoothness}) > 1.5) {
          vec3 viewDir = normalize(vViewPosition);
          vec3 keyHalf = normalize(viewDir + normalize(vec3(-0.26, 0.38, 0.89)));
          float specSpot = pow(max(dot(normal, keyHalf), 0.0), 56.0);
          float tearRim = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 3.0) * max(-normal.y, 0.0);
          float paintedGlint = smoothstep(0.82, 0.98, dot(diffuseColor.rgb, vec3(0.3333)));
          totalEmissiveRadiance += ${vec3Expr(wear.catchlightTint)} * (0.30 * specSpot + 0.16 * paintedGlint + 0.05 * tearRim);
        }`;

// After the surface's normal is known: turned down the folds' slopes.
const FOLD_RELIEF = `/* glsl */
        { vec3 fgx = dFdx(-vViewPosition), fgy = dFdy(-vViewPosition), f1 = cross(fgy, normal), f2 = cross(normal, fgx);
          float fdet = dot(fgx, f1);
          vec3 fn = abs(fdet) * normal - sign(fdet) * (gFold.x * f1 + gFold.y * f2); float fl = dot(fn, fn);
          if (fl > 1e-16) normal = fn * inversesqrt(fl); }`;

// GLSL stages for a standard material. The host supplies its object-space position vL,
// garment tag vSk, sampled weave tx, and scalar relief gH.
function garmentShader({
  scale = 1,
  threads = 64,
  smoothness = 'vSk',
  textureSize = 256,
  folds = DEFAULT_GARMENT_FOLDS,
  kinds = DEFAULT_GARMENT_KINDS,
  weaveTone = DEFAULT_WEAVE_TONE,
  leather = DEFAULT_LEATHER,
  plateWear = DEFAULT_PLATE_WEAR,
  mail = DEFAULT_MAIL,
  leatherKind = 3,
  mailKind = 4,
  plateKind = 5,
  wear = {},
  patternMask = '0.0',
  itemTint = false,
  wounds = false,
} = {}) {
  const sampleArea = (textureSize * textureSize).toFixed(1);
  const weaveScale = typeof scale === 'number' ? scale.toFixed(4) : scale;
  const resolvedFolds = { ...DEFAULT_GARMENT_FOLDS, ...folds };
  const resolvedWear = { ...DEFAULT_GARMENT_WEAR, ...wear };
  const resolvedLeather = { ...DEFAULT_LEATHER, ...leather };
  const resolvedPlate = { ...DEFAULT_PLATE_WEAR, ...plateWear };
  const resolvedMail = { ...DEFAULT_MAIL, ...mail };
  return {
    declarations: foldPars(itemTint, wounds),
    color: `/* glsl */
      { float sk = clamp(${smoothness}, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.14 + 0.12 * tx.g), sk); gH = mix(gH, 0.5, sk); }
      gH = mix(gH, 0.5, smoothstep(0.15, 0.45, length(fwidth(vViewPosition)) * ${weaveScale} * ${threads.toFixed(1)}));
      ${garmentFoldsSnippet({
        folds: resolvedFolds,
        kinds,
        weaveTone,
        leather: resolvedLeather,
        plateWear: resolvedPlate,
        mail: resolvedMail,
        leatherKind,
        mailKind,
        plateKind,
        sampleArea,
      })}
      ${actorWearSnippet(smoothness, resolvedWear, patternMask)}
      ${wounds ? woundSnippet(smoothness, resolvedWear) : ''}
      ${itemTint ? ITEM_TINT_COLOUR : ''}`,
    normal: FOLD_RELIEF,
    roughness: `roughnessFactor = mix(mix(roughnessFactor, 0.56, clamp(${smoothness}, 0.0, 1.0)), 0.06, clamp(${smoothness} - 1.0, 0.0, 1.0));`,
    metalness: garmentSheenSnippet(kinds, itemTint),
    emissive: cornealCatchlightSnippet(smoothness, resolvedWear),
  };
}
export { DEFAULT_GARMENT_FOLDS, DEFAULT_GARMENT_KINDS, DEFAULT_GARMENT_WEAR, garmentShader };
