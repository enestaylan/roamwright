/**
 * Shader snippets for a coat of hair on a figure's skin, from the bridge of a nose to a ruff. The skin's tags (geometry/animals/coat-tags.js) say which way the
 * hair lies and how long it is, and the locks are drawn as wide as hair of that length gathers in: fine and sleek where it is short, broad and
 * shaggy where it is long, with no edge between the two. Each lock lies over the root of the next, dark at its own root and paler at its tip, stands a
 * little out of the skin and draws the light out along itself. Where the locks are finer than a pixel the coat is drawn in the next broader
 * ones, as an eye sees a short coat from a few steps off, and never as bare skin; only far off do they fade, and leave the coat's own
 * colour as it was. A tuft that stands off the skin is one sheet, cut here into its hairs. A fleece is of soft round tufts, each a bundle of
 * small curls, with shade in the hollows between them. At the body's outline every coat ends in the tips of its hairs, as deep as they are long.
 *
 * @level matter
 * @module
 */
import { COAT_CODE, COAT_FAR, COAT_TAG, TUFT_TAG, WOOL_TAG } from '../../geometry/animals/coat-tags.js';

const shaderFloat = value => value.toFixed(4);
const COAT_SMOOTH = 0.86; // the tag the rest of the material reads for a coat drawn here: its hairs and its gloss are this file's own
const CUT_INSIDE = 2.2; // how much further in than the tips themselves the inside of the skin is cut away behind them
const TUFT_CORNERS = COAT_CODE.kinds * 2 * COAT_CODE.rows; // the numbers a tuft's tag holds below its length
/**
 * How a coat looks: how wide its locks are for their length, how far they stand out and wander, how they catch the light. Where a figure is a
 * pair, it is short hair's and long hair's, and hair between the two is given what lies between. `coatShader` takes changes to them.
 */
const DEFAULT_COAT_LOOK = {
  long: [0.012, 0.04], // metres: hair no longer than the first is sleek, and from the second on it is shaggy
  lock: [0.0006, 0.1], //  how wide a lock is: metres, and a share of its hair's length more
  finest: 0.0008, //      metres: the finest locks drawn; each octave of them is twice as wide as the one before
  drawn: 3, //          pixels a lock takes at least: where its own width is less, a broader octave stands in
  fade: [3, 10], //       how many times broader than its own the locks may be drawn before they fade, and are gone
  close: [0.003, 0.006], // metres to a pixel over which what is finest and least in a coat goes: the small stains of its dust
  slim: 8, //           how much longer than wide a lock is drawn
  hairs: [2.7, 1.9, 0.5], // the hairs in a lock: how much finer across it, and along it, and how much they show beside it
  wander: 2.6, //         how far the lie wanders from place to place, in twelfths of the half circle
  bend: 0.55, //          how far a lock bends aside over its length, in its own widths
  tone: [0.36, 0.6], //  how much lighter and darker the hairs are than one another
  relief: [0.09, 0.2], // how far they stand out of the skin
  part: 0.22, //          how dark the partings are where the locks fall away from each other
  nap: [0.45, 0.5], //     how much light the tips catch where the coat turns away from the eye
  shade: [0.002, 0.6], // how far off the skin a coat is asked whether it is in shadow: metres, and a share of its hair's length more
  sheen: [9, 24], //      metres from the eye over which the light's band is drawn back to a round spot
  lie: [0.3, 0.16], //    how far the light is drawn out across the hair
  shift: 0.3, //          how far it shifts from one lock to the next
  rough: [0.88, 0.94], // how rough the coat is to the light,
  gloss: 0.2, //          and how much less where a sleek one shines
  skim: 0.25, //          how much of the sky's light skims off a coat seen edge on, beside what would off a hard surface: hairs stand in its way
  dull: 0.8, //           how rough a sleek coat is drawn from afar
  tips: [0.2, 0.22, 0.2], // how far in from the outline short hair, long hair and a fleece are cut into tips (the cosine to the eye)
  ragged: [0.008, 0.03], // metres: hair no longer than the first leaves the outline whole, for its tips are finer than an eye sees; from the second on it is cut whole
  rim: [0.4, 1.3], //     and how far in at most, in lengths of the hair: all of them within the first, none past the second
  turned: [0.3, 0.45], // how far the skin's own face may look at the eye (that cosine) before it is cut less, and not at all
  dust: { tint: [0.4, 0.33, 0.25], most: 0.15, low: 0.45 }, // what lies in a coat: its colour, how much, and the height (metres) below which there is most
  tuft: { hairs: [2, 8], pixels: 2, lean: 0.8 }, // the hairs a standing tuft is cut into, fewest and most, the pixels each takes, and how far their tips lean aside
  staples: 42, //         a fleece's tufts to a metre,
  clump: 0.2, //          how much of a tuft a pixel may cover before tufts twice as broad stand in for it, and so on,
  apart: [1.5, 3.5], //   how many times they may double before they fade, and are gone,
  crimp: 3.4, //          how much smaller the curls they are made of are,
  fleece: 0.75, //        and how much lighter a tuft is than the hollows round it
};

/**
 * The hair of a coat as snippets for a figure's shader: locks and hairs that lie along the body, drawn as light and relief on the skin, and the
 * tufts that stand off it cut into theirs. Where the skin's tags say there is no coat they change nothing.
 *
 * @param {Partial<typeof DEFAULT_COAT_LOOK>} [look={}] What differs from {@link DEFAULT_COAT_LOOK}.
 * @returns {Record<string, string>} GLSL for each place of the shader it goes in; the keys name the places.
 */
function coatShader(look = {}) {
  const cfg = { ...DEFAULT_COAT_LOOK, ...look },
    // a figure of short hair's or of long hair's, or between them, as the point's hair is
    either = name => `mix(${shaderFloat(cfg[name][0])}, ${shaderFloat(cfg[name][1])}, gShaggy)`,
    { lies, shortest, longest, full, lengths, rows } = COAT_CODE;
  return {
    vertexDeclarations: '\nvarying vec4 vLay; varying vec3 vTuft;',
    // vLay: which way the hair lies, how much of a coat there is, how long the hair is (`lengthShare`), how much of a fleece it is; all but the
    // second times it, so that they hold to the last hair. vTuft: across a tuft, along it, and which it is, 0 on the skin. The rest of the
    // material sees plain smooth skin.
    vertexAssign: `
        { float isCoat = step(${shaderFloat(COAT_TAG - 0.5)}, aTag), isTuft = step(${shaderFloat(TUFT_TAG - 0.001)}, aTag);
          float held = (aTag - ${shaderFloat(COAT_TAG)}) * ${shaderFloat(lies)}, lie = floor(held + 0.0005), long_ = (held - lie) / ${shaderFloat(full)};
          float isWool = step(${shaderFloat(WOOL_TAG - 0.001)}, aTag); vTuft = vec3(0.0);
          if (isWool > 0.5) { lie = ${shaderFloat(lies / 2)}; long_ = (aTag - ${shaderFloat(WOOL_TAG)}) / ${shaderFloat(full)}; }
          if (isTuft > 0.5) {
            isWool = step(${shaderFloat(TUFT_TAG + 1 - 0.000001)}, aTag);
            held = floor((aTag - ${shaderFloat(TUFT_TAG)} - isWool) * ${shaderFloat(lies * lengths * TUFT_CORNERS)});
            float corner = mod(held, ${shaderFloat(TUFT_CORNERS)}), body = floor(held / ${shaderFloat(TUFT_CORNERS)});
            vTuft = vec3(mod(floor(corner / ${shaderFloat(rows)}), 2.0), mod(corner, ${shaderFloat(rows)}) / ${shaderFloat(rows - 1)}, 1.0 + floor(corner / ${shaderFloat(2 * rows)}));
            lie = floor(body / ${shaderFloat(lengths)}); long_ = mod(body, ${shaderFloat(lengths)}) / ${shaderFloat(lengths - 1)};
          }
          vLay = isCoat * vec4(lie / ${shaderFloat(lies - 1)}, 1.0, clamp(long_, 0.0, 1.0), isWool);
          vSk = mix(vSk, ${shaderFloat(COAT_SMOOTH)}, isCoat); vPat *= 1.0 - isCoat; }`,
    // The light of a lamp or the sun is asked for a hair's lift off the skin: a tuft would else throw its whole sheet's shadow on the coat it lies in.
    vertexShadow: `/* glsl */
        #if defined( USE_SHADOWMAP )
          if (vLay.y > 0.5) worldPosition.xyz += inverseTransformDirection(transformedNormal, viewMatrix) * (${shaderFloat(cfg.shade[0])} + ${shaderFloat(cfg.shade[1] * shortest)} * exp2(vLay.z * ${shaderFloat(Math.log2(longest / shortest))}));
        #endif`,
    // The sun's shadow is asked for as far off as for any surface (its `normalBias`), but towards the sun and not along the skin's own normal: that is
    // further than a small beast is broad, so the sides of one leg would each be told of another place, and a dark line run down it between them.
    vertexShadowed: `/* glsl */
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          if (vLay.y > 0.5) {
            #pragma unroll_loop_start
            for (int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++) {
              vDirectionalShadowCoord[i] = directionalShadowMatrix[i] * vec4(worldPosition.xyz - directionalLightShadows[i].shadowNormalBias * normalize(vec3(directionalShadowMatrix[i][0].z, directionalShadowMatrix[i][1].z, directionalShadowMatrix[i][2].z)), 1.0);
            }
            #pragma unroll_loop_end
          }
        #endif`,
    declarations: `
varying vec4 vLay; varying vec3 vTuft;
float gCoat = 0.0, gLock = 0.0, gShaggy = 0.0, gWool = 0.0, gGloss = 0.0, gHairLong = 0.0, gLockWide = 0.001; vec2 gAlong = vec2(0.0);
float coatHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 coatHashes(vec3 p) { vec3 q = fract(p * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
float coatNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(coatHash(i), coatHash(i + vec2(1.0, 0.0)), f.x), mix(coatHash(i + vec2(0.0, 1.0)), coatHash(i + vec2(1.0, 1.0)), f.x), f.y) - 0.5;
}
// The hairs in the locks, laid like thatch: each from a dark root to a pale tip over the root of the next, and no two in step.
float coatHairs(vec2 p) {
  float n = 0.0;
  for (int i = 0; i < 2; i++) {
    float across = p.x + float(i) * 0.5, column = floor(across), down = p.y + coatHash(vec2(column, float(i) * 17.0 + 3.0)) * 9.0, tip = fract(down);
    float own = coatHash(vec2(column, floor(down) + float(i) * 53.0)), from = across - column - 0.5 + 0.3 * (own - 0.5);
    n = max(n, (1.0 - smoothstep(0.12, 0.5, abs(from))) * smoothstep(0.0, 0.75, tip) * (1.0 - smoothstep(0.74, 1.0, tip)) * (0.45 + 0.55 * own));
  }
  return n - 0.36;
}
// The round tuft of a fleece a point is on: how high on it, 1 at its middle, and the tuft's own number.
vec2 coatTuft(vec3 p) {
  vec3 base = floor(p - 0.5);
  float near = 9.0, own = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 cell = base + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2));
    vec3 at = coatHashes(cell), to = cell + 0.2 + 0.6 * at - p;
    float d = dot(to, to);
    if (d < near) { near = d; own = at.x; }
  }
  return vec2(1.0 - 1.35 * near, own);
}
// A fleece at a point of the body: soft tufts that hang a little longer than they are broad, some lighter than others, each of small curls.
float coatWool(vec3 p, float curls) {
  float bow = coatNoise(p.yz * 0.7 + 11.0), sway = coatNoise(p.zx * 0.7 + p.y * 0.5 + 23.0);
  p += 1.1 * vec3(bow, sway, 0.7 * (bow - sway));
  vec2 tuft = coatTuft(p * vec3(1.0, 0.62, 1.0));
  float n = 0.42 * (smoothstep(-0.1, 0.8, tuft.x) - 0.7) + 0.24 * (tuft.y - 0.5);
  if (curls > 0.01) {
    float bent = 0.35 * coatNoise(vec2(p.y * 2.3 + p.z * 1.7, p.x * 2.1 + p.z));
    vec2 curl = coatTuft((p + vec3(bent, bent, -bent)) * vec3(1.0, 0.8, 1.0) * ${shaderFloat(cfg.crimp)} + 70.0);
    n += curls * (0.62 * (curl.x - 0.62) + 0.2 * (curl.y - 0.5));
  }
  return n;
}
// The locks of hair lying at the k-th of twelve directions round the half circle, seen on a side (1) or on a top or a front (0), so many to a metre.
float coatLocks(float k, float side, float many, float finer) {
  float turn = k * 0.2617994, along = -dot(vL.zy, vec2(cos(turn), sin(turn))), over = dot(vL.zy, vec2(-sin(turn), cos(turn)));
  float n = 0.0;
  for (int i = 0; i < 2; i++) {
    float share = i == 0 ? side : 1.0 - side;
    if (share < 0.02) continue;
    vec2 at = vec2(i == 0 ? over : vL.x, along * ${shaderFloat(1 / cfg.slim)}) * many + vec2(400.0 + float(i) * 31.0, 400.0 + k * 7.0);
    float drift = coatNoise(at * vec2(0.23, 0.7)); // no lock is quite straight, and where two drift apart the coat parts
    at.x += ${shaderFloat(2 * cfg.bend)} * drift;
    n += share * (coatHairs(at) - ${shaderFloat(cfg.part)} * (1.0 - smoothstep(0.0, 0.13, abs(drift))));
    if (finer > 0.01) n += share * finer * ${shaderFloat(cfg.hairs[2])} * coatHairs(at * vec2(${shaderFloat(cfg.hairs[0])}, ${shaderFloat(cfg.hairs[1])}) + 91.0);
  }
  return n;
}
// The locks at a point whose hair lies between two of the twelve directions, turnStep being which.
float coatAt(float turnStep, float side, float many, float finer) {
  float k = floor(turnStep), between = smoothstep(0.42, 0.58, turnStep - k);
  float n = between < 0.99 ? (1.0 - between) * coatLocks(k, side, many, finer) : 0.0;
  return between > 0.01 ? n + between * coatLocks(k + 1.0, side, many, finer) : n;
}
// A sheet standing off the skin, cut into hairs that run out to points, some shorter than others; how high the point is on its hair, or below 0 where there is none.
float coatTuftHair(vec3 tuft) {
  float many = clamp(exp2(floor(log2(max(1.0 / max(fwidth(tuft.x), 1e-4) / ${shaderFloat(cfg.tuft.pixels)}, 1.0)))), ${shaderFloat(cfg.tuft.hairs[0])}, ${shaderFloat(cfg.tuft.hairs[1])});
  float at = tuft.x * many, best = -1.0;
  for (int i = 0; i < 2; i++) {
    float near = at + float(i) * 0.5, cell = floor(near), own = coatHash(vec2(cell + tuft.z * 13.0, float(i) * 7.0 + tuft.z));
    float reach = tuft.y / mix(0.5, 1.0, own), aside = abs(near - cell - 0.5 + (own - 0.5) * ${shaderFloat(cfg.tuft.lean)} * tuft.y * tuft.y) * 2.0;
    best = max(best, (1.0 - reach * reach) * (0.8 + 0.2 * own) - aside);
  }
  // the sheet has no straight sides, for its outer hairs are the shortest, and no straight root: each hair leaves the coat at a place of its own
  best = min(best, 5.0 * (tuft.y - 0.22 * coatHash(vec2(floor(at) + tuft.z * 7.0, tuft.z + 3.0))));
  return min(best, 1.0 - tuft.y * 0.75 - smoothstep(0.3, 0.5, abs(tuft.x - 0.5)) * 0.9 * tuft.y);
}`,
    // In the surface's colour, once the point as built (vL) and its normal there (vLN) are known.
    strands: `/* glsl */
      if (vLay.y > 0.01) {
        float whole = max(vLay.y, 0.01);
        gHairLong = ${shaderFloat(shortest)} * exp2(vLay.z / whole * ${shaderFloat(Math.log2(longest / shortest))});
        gWool = step(0.5, vLay.w / whole);
        gShaggy = max(gWool, smoothstep(${shaderFloat(cfg.long[0])}, ${shaderFloat(cfg.long[1])}, gHairLong));
        float pixel = 0.7 * length(fwidth(vL)), close = 1.0 - smoothstep(${shaderFloat(cfg.close[0])}, ${shaderFloat(cfg.close[1])}, pixel);
        float worn = coatNoise(vL.zy * 4.3 + vL.x * 3.1 + 70.0);
        if (close > 0.0) worn += 0.5 * close * coatNoise(vL.zy * 19.0 + vL.x * 13.0 + 20.0);
        float dust = ${shaderFloat(cfg.dust.most)} * clamp(0.35 + worn + 0.4 * max(vLN.y, 0.0) + 0.6 * smoothstep(${shaderFloat(cfg.dust.low)}, 0.05, vL.y), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${cfg.dust.tint.map(shaderFloat).join(', ')}), dust);
        // the light lies on a coat where the muscle under it is round and the hair flat: in bands along the hair, broken from place to place
        if (gShaggy < 0.999) gGloss = (1.0 - gShaggy) * smoothstep(0.0, 0.4, coatNoise(vec2(vL.z * 5.0 + vL.y * 3.0, vL.y * 9.0 - vL.z * 2.0) + vL.x * 5.0 + 1.6 * worn + 33.0) + 0.35 * worn - 0.5 * dust);
        float own = ${shaderFloat(cfg.lock[0])} + ${shaderFloat(cfg.lock[1])} * gHairLong;
        float turnStep = clamp(vLay.x / whole, 0.0, 1.0) * 12.0;
        gLockWide = max(own, ${shaderFloat(cfg.drawn)} * pixel);
        gCoat = min(vLay.y, 1.0) * (1.0 - smoothstep(${shaderFloat(cfg.fade[0])}, ${shaderFloat(cfg.fade[1])}, gLockWide / own));
        if (gWool > 0.5) {
          float staple = length(fwidth(vL)) * ${shaderFloat(cfg.staples)}, coarser = max(log2(staple * ${shaderFloat(1 / cfg.clump)}), 0.0);
          float seen = 1.0 - smoothstep(${shaderFloat(cfg.apart[0])}, ${shaderFloat(cfg.apart[1])}, coarser), base = floor(coarser), broader = smoothstep(0.42, 0.58, coarser - base);
          gCoat = 0.0;
          if (seen > 0.01) {
            float many = exp2(-base), curls = 1.0 - smoothstep(0.1, 0.24, staple * many * ${shaderFloat(cfg.crimp * 0.5)});
            gLock = broader < 0.99 ? (1.0 - broader) * coatWool(vL * ${shaderFloat(cfg.staples)} * many + 300.0, curls) : 0.0;
            if (broader > 0.01) gLock += broader * coatWool(vL * ${shaderFloat(cfg.staples * 0.5)} * many + 300.0, curls);
            gLock *= seen;
          }
          if (vTuft.z > 0.5) { // a staple of wool, round and ragged at its rim
            vec2 middle = vec2(vTuft.x - 0.5, vTuft.y - 0.4) * vec2(2.0, 1.6);
            float rim = 1.0 - dot(middle, middle) + 0.9 * coatNoise(vTuft.xy * vec2(5.0, 7.0) + vTuft.z * 19.0);
            if (rim < 0.12) discard;
            gLock += 0.16 * (vTuft.y - 0.4);
          }
          diffuseColor.rgb *= 1.0 + ${shaderFloat(cfg.fleece)} * gLock;
          gH = 0.5 + 0.2 * gLock;
        } else {
          float turn = min(turnStep, 12.0) * 0.2617994;
          gAlong = -(cos(turn) * vec2(dFdx(vL.z), dFdy(vL.z)) + sin(turn) * vec2(dFdx(vL.y), dFdy(vL.y)));
          if (vTuft.z > 0.5) {
            float high = coatTuftHair(vTuft);
            if (high < 0.0) discard;
            gLock = 0.75 * smoothstep(0.0, 0.6, high) * (0.35 + 0.65 * vTuft.y) - 0.3 + 0.25 * (coatHash(vec2(vTuft.z, 5.0)) - 0.5);
          } else if (gCoat > 0.01) {
            turnStep = max(turnStep + ${shaderFloat(cfg.wander)} * coatNoise(vL.zy * 13.0 + vL.x * 9.0 + 50.0), 0.0);
            float side = smoothstep(0.42, 0.58, abs(normalize(vLN).x)), octave = max(log2(gLockWide * ${shaderFloat(1 / cfg.finest)}), 0.0);
            float base = floor(octave), broader = smoothstep(0.42, 0.58, octave - base), many = exp2(-base) * ${shaderFloat(1 / cfg.finest)};
            float finer = 1.0 - smoothstep(0.45, 0.88, pixel * many * ${shaderFloat(cfg.hairs[0])});
            gLock = broader < 0.99 ? (1.0 - broader) * coatAt(turnStep, side, many, finer) : 0.0;
            if (broader > 0.01) gLock += broader * coatAt(turnStep, side, 0.5 * many, finer);
          }
          float shown = vTuft.z > 0.5 ? min(vLay.y, 1.0) : gCoat;
          diffuseColor.rgb *= 1.0 + shown * ${either('tone')} * gLock;
          gH = 0.5 + shown * ${either('relief')} * gLock; // no weave shows through a coat
        }
      }`,
    // After the material's own roughness is known.
    sheen: `/* glsl */
        if (abs(vSk - ${shaderFloat(COAT_FAR)}) < 0.004) roughnessFactor = ${shaderFloat(cfg.dull)};
        roughnessFactor = mix(roughnessFactor, ${either('rough')} - ${shaderFloat(cfg.gloss)} * gGloss, min(vLay.y, 1.0));`,
    // After three.js has made the material the lights shine on.
    skim: `
        if (vLay.y > 0.01) material.specularF90 = mix(1.0, ${shaderFloat(cfg.skim)}, min(vLay.y, 1.0));`,
    // After the surface's normal is known: turned towards the one a hair shows the eye, square to the hair.
    lie: `/* glsl */
        if (vLay.y > 0.01) {
          // a lock is one sheet of hair, lit from without on whichever side it is seen: turned to the eye, its back would be black
          if (!gl_FrontFacing) normal = -normal;
          if (vTuft.z < 0.5) {
            // the outline ends in the tips of hairs: what lies turned away from the eye there is cut between them, and the inside of the skin behind it with it
            float over = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
            // what faces the eye more than that is never cut, and most of a coat does
            if (over < ${shaderFloat(CUT_INSIDE * Math.max(...cfg.tips))}) {
              float grain = length(fwidth(vViewPosition.xy)), tips = gWool > 0.5 ? ${shaderFloat(cfg.tips[2])} : ${either('tips')};
              // only beside the outline itself, as deep as the hair is long: a neck or a back seen along its length lies turned away for a hand's breadth, and would be cut full of holes
              vec2 inward = vec2(dFdx(over), dFdy(over));
              float within = over * grain / max(length(inward), 1e-5);
              tips *= max(gWool, smoothstep(${shaderFloat(cfg.ragged[0])}, ${shaderFloat(cfg.ragged[1])}, gHairLong)) * (1.0 - smoothstep(0.0025, 0.008, grain)) * (1.0 - smoothstep(${shaderFloat(cfg.rim[0])}, ${shaderFloat(cfg.rim[1])}, within / gHairLong));
              // and only where the skin itself turns away: a chest drawn out by a stride faces the eye while its normal still looks aside
              vec3 flatWay = cross(dFdx(vViewPosition), dFdy(vViewPosition));
              tips *= 1.0 - smoothstep(${shaderFloat(cfg.turned[0])}, ${shaderFloat(cfg.turned[1])}, abs(dot(flatWay, normalize(vViewPosition))) / max(length(flatWay), 1e-12));
              // nor where the skin is hollow, for no outline is ever seen there: the crease behind a cheek or a shoulder turns away as an outline does, and cut
              // together with the rim before it, it would let the ground be seen through the body
              vec3 bend = dFdx(nonPerturbedNormal) * inward.x + dFdy(nonPerturbedNormal) * inward.y, along = dFdx(vViewPosition) * inward.x + dFdy(vViewPosition) * inward.y;
              if (dot(bend, along) * faceDirection > 0.0) tips = 0.0;
              if (!gl_FrontFacing && over < tips * ${shaderFloat(CUT_INSIDE)}) discard;
              if (over < tips) {
                float hairs = coatNoise(vec2(vL.x * 1.4 + vL.y * 0.2, vL.z * 0.4 + vL.y) * exp2(-floor(log2(gLockWide * ${shaderFloat(1 / cfg.finest)}))) * 600.0) + 0.5;
                if (over < tips * hairs) discard;
              }
            }
          }
        }
        if (vLay.y > 0.01 && gWool < 0.5 && dot(gAlong, gAlong) > 1e-14) {
          vec3 cgx = dFdx(-vViewPosition), cgy = dFdy(-vViewPosition), c1 = cross(cgy, normal), c2 = cross(normal, cgx);
          vec3 hairWay = sign(dot(cgx, c1)) * (gAlong.x * c1 + gAlong.y * c2);
          float hl = dot(hairWay, hairWay);
          if (hl > 1e-20) {
            hairWay = normalize(hairWay * inversesqrt(hl) + normal * (${shaderFloat(cfg.shift)} * gCoat * gLock));
            vec3 toEye = normalize(vViewPosition), shown = toEye - hairWay * dot(toEye, hairWay);
            float drawn = ${either('lie')} * min(vLay.y, 1.0) * (1.0 - smoothstep(${shaderFloat(cfg.sheen[0])}, ${shaderFloat(cfg.sheen[1])}, length(vViewPosition)));
            float edge = 1.0 - max(dot(normal, toEye), 0.0);
            diffuseColor.rgb *= 1.0 + ${either('nap')} * min(vLay.y, 1.0) * edge * edge * edge;
            normal = normalize(mix(normal, shown * inversesqrt(max(dot(shown, shown), 1e-8)), drawn));
          }
        }`,
  };
}

/**
 * A figure's hair of both kinds: the long strands' snippets (hair-strands.js) with the coat's after each, and the coat's own varyings
 * and its place in the shadows.
 *
 * @param {object} hair `hairShader`'s.
 * @returns {object} The snippets of both, for the figure's material.
 */
function withCoat(hair) {
  const coat = coatShader(),
    both = {
      ...hair,
      vertexDeclarations: coat.vertexDeclarations,
      vertexAssign: coat.vertexAssign,
      vertexShadow: coat.vertexShadow,
      vertexShadowed: coat.vertexShadowed,
      skim: coat.skim,
    };
  for (const part of ['declarations', 'strands', 'sheen', 'lie']) both[part] = hair[part] + coat[part];
  return both;
}

export { DEFAULT_COAT_LOOK, withCoat };
