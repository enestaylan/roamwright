/**
 * How clothes of today look near by, as parts of a standard material's shader: the weave of each stuff, the seams, hems, stitches, plackets,
 * pockets, zips and ribs that a garment's own lines say run there (geometry/people/sewn-lines.js), and the creases where a body bends. All of
 * it is one height in millimetres, whose slope turns the light, and fades out as it grows finer than a pixel.
 *
 * ```js
 * material.onBeforeCompile = shader => drawClothes(shader, { value: texture });
 * ```
 *
 * @level part
 * @need clothes of today with their seams, pockets and zips, seen near by
 * @module
 */
import { CREASED, KIND, PLAIN, TAG_STEPS } from '../../geometry/bodies/garment-tags.js';
import { HAIR_FAR, HAIR_THIN } from '../../geometry/people/hair-tags.js';
import { IRONED, LAPS, PART, SEWN } from '../../geometry/people/sewn-lines.js';

const CUFF = 62; // how deep a shirt's cuff is, millimetres
const float = value => value.toFixed(4);

/** What each stuff is to the light, by `KIND`: how rough, how much of its rim is lit through its nap, how deep its creases go (mm). */
const STUFFS = [
  ['wool', 0.95, 0.3, 1.5],
  ['linen', 0.86, 0.08, 1.9],
  ['silk', 0.52, 0.05, 2],
  ['leather', 0.42, 0, 0.7],
  ['mail', 0.5, 0, 0],
  ['plate', 0.34, 0, 0],
  ['denim', 0.9, 0.05, 1.8],
  ['knit', 0.97, 0.4, 1.4],
  ['iron', 0.74, 0, 0],
  ['fur', 0.74, 0, 0],
  ['boiled', 0.74, 0, 0],
  ['polished', 0.16, 0, 0],
];
const POLISHED = [1, 0.5, 0.72]; // how much of a metal that is, and where it has gone dull (its tag's crease), and how rough it is there
const SKIN = { rough: 0.92 }; // bare skin. It has the colour it was given, as a near person's living flesh has, which it meets at the neck and the wrists without a line
// Hair from farther off is a smooth shell: strands throw the sky back in as many ways as they lie, and between them hardly at all.
const HAIR = { rough: 0.95, shine: 0.3 };
const table = column => `float[${STUFFS.length}](${STUFFS.map(row => float(row[column])).join(', ')})`;

const DECLARATIONS = /* glsl */ `
varying vec4 vSewn;
varying vec3 vLies, vLiesOut;
varying float vStuff, vPart;
flat varying vec4 vCut;
uniform sampler2D uCrumple;
float gClothHeight, gClothRough, gNap, gPixel, gHair;
bool sewnHas(float bit) { return mod(floor(vCut.x / bit), 2.0) > 0.5; }
// (a line finer than a pixel is drawn as broad as one, and as much fainter)
float ridge(float at, float half_) { float wide = max(half_, gPixel * 0.75); return exp(-(at * at) / (wide * wide)) * half_ / wide; }
// A row of stitches: beside a line, 3 mm long and a millimetre apart.
float stitched(float off, float along) { return ridge(off, 0.55) * smoothstep(0.1, 0.3, abs(fract(along * 0.25) - 0.5) * 2.0); }
// The folds a pressed shirt has of how it is worn: from the armpit over the breast, down from there to the belt and its slack over that, on the sleeve from the
// shoulder's point down, at the elbow and above the cuff. x: how high they stand, millimetres; y: how deep in a hollow between them a place lies, 0 to 1.
// "uneven" is a slow noise, 0 to 1, that keeps them from running alike.
float foldOf(float phase, float sharp) { return pow(0.5 + 0.5 * sin(phase), sharp); }
vec2 wornFolds(float part, float across, float along, float ahead, vec2 uneven) {
  if (part == ${float(PART.sleeve)}) {
    // at the elbow they run round the arm and lean; over the cuff its fullness is gathered in short ones that run down
    float elbow = exp(-pow((along - 325.0) / 72.0, 2.0)) * (0.35 + 0.65 * ahead), cuff = smoothstep(455.0, 515.0, along) * smoothstep(548.0, 530.0, along),
      arm = 0.8 * smoothstep(50.0, 120.0, along) * smoothstep(335.0, 250.0, along),
      round_ = foldOf((along + 0.55 * across) * 0.15 + 7.0 * uneven.x, 2.4), cross_ = foldOf((along - 0.8 * across) * 0.23 + 9.0 * uneven.y, 4.0),
      gathers = foldOf(across * 0.3 + 6.0 * uneven.y, 2.0), pulls = foldOf((0.42 * along + across) * 0.075 + 9.0 * uneven.y, 2.0);
    return vec2(elbow * (3.6 * round_ + 1.5 * cross_) + cuff * 1.6 * gathers + arm * 3.0 * pulls, max(elbow * (1.0 - round_), max(0.8 * cuff * (1.0 - gathers), arm * (1.0 - pulls))));
  }
  vec2 pit = vec2(abs(across) - 168.0, along - 1285.0);
  float far = length(pit), way = atan(pit.y, -pit.x);
  // they fan out of the armpit, flat over the breast and steeper toward the flank
  float fan = smoothstep(18.0, 48.0, far) * smoothstep(185.0, 70.0, far) * smoothstep(0.75, 0.2, way) * smoothstep(-1.5, -1.0, way),
    slack = exp(-pow((along - 1005.0) / 58.0, 2.0)) * (0.35 + 0.65 * smoothstep(40.0, 120.0, abs(across))),
    falls = smoothstep(1265.0, 1170.0, along) * smoothstep(880.0, 960.0, along) * smoothstep(28.0, 75.0, abs(across)),
    fans = foldOf(way * 5.2 + 3.0 * uneven.x + 0.008 * far, 1.6), slacks = foldOf((along + 0.16 * abs(across)) * 0.08 + 4.0 * uneven.y, 1.6),
    hangs = foldOf((abs(across) - 0.26 * (1200.0 - along)) * 0.056 + 3.0 * uneven.x, 1.6);
  // over the back it hangs from the shoulder blades and is drawn flatter
  slack *= 0.45 + 0.55 * ahead;
  falls *= 0.55 + 0.45 * ahead;
  return vec2(fan * 3.6 * fans + slack * 2.6 * slacks + falls * 4.0 * hangs, max(fan * (1.0 - fans), max(0.7 * slack * (1.0 - slacks), 0.9 * falls * (1.0 - hangs))));
}
// The outline of a box: how far a point is from it, millimetres, less than 0 inside.
float boxed(vec2 at, vec2 half_) { vec2 d = abs(at) - half_; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }`;

const COLOUR = /* glsl */ `
{
  gClothHeight = 0.0; gClothRough = 0.6; gNap = 0.0;
  vec3 lies = vLies * 1000.0;
  float size = max(length(dFdx(lies)), length(dFdy(lies))); gPixel = size;
  float part = floor(vCut.y + 0.5);
  if (vStuff < -0.02) {
    int stuff = int(clamp(floor(-vStuff), 0.0, ${float(STUFFS.length - 1)}));
    gClothRough = ${table(1)}[stuff];
    gNap = ${table(2)}[stuff];
    float edge = vSewn.x, side = part < 1.5 || part == ${float(PART.leg)} ? lies.z + 6.0 : 999.0, seam = min(abs(vSewn.y), abs(side)), across = vSewn.z, along = vSewn.w, crease = ${table(3)}[stuff];
    // behind, the way across comes round to itself at the spine: between two points to either side of it its number would run through the front's
    if (part == ${float(PART.trunk)} && lies.z < 0.0) across = (lies.x < 0.0 ? -1.0 : 1.0) * (360.0 - abs(lies.x));
    vec3 out_ = abs(vLiesOut);
    // the tile is laid on from before and from the side, and passes from one to the other where cloth is turned between them
    float ahead = smoothstep(-0.18, 0.18, out_.z - out_.x);
    vec2 weft = ahead > 0.5 ? lies.xy : lies.zy;
    // the creases: across where a limb bends, down where cloth hangs
    float bent = 0.12, hung = 0.3;
    if (part == ${float(PART.sleeve)}) bent += 0.95 * ridge(along - 330.0, 100.0);
    else if (part == ${float(PART.leg)}) { bent += 0.75 * ridge(along - 500.0, 90.0) + 0.8 * ridge(along - 860.0, 55.0) + 0.6 * ridge(along - 80.0, 80.0); hung = 0.2; }
    else if (part == ${float(PART.trunk)}) { bent += 0.45 * ridge(along - 1080.0, 80.0); hung = 0.45; }
    else if (part > 3.5) bent = hung = 0.06;
    vec4 rumple = mix(texture2D(uCrumple, lies.zy * 0.0031), texture2D(uCrumple, lies.xy * 0.0031), ahead),
      fine = mix(texture2D(uCrumple, lies.zy * 0.0113 + 0.31), texture2D(uCrumple, lies.xy * 0.0113 + 0.31), ahead);
    if (vCut.z >= ${float(IRONED)} && part < 3.5) {
      // ironed: of all creases only soft long folds, down from the shoulder and at the elbow's bend
      vec2 long_ = vec2(0.0021, 0.0005);
      rumple = mix(texture2D(uCrumple, lies.zy * long_), texture2D(uCrumple, lies.xy * long_), ahead);
      fine = vec4(0.0);
      bent *= part == ${float(PART.sleeve)} ? 0.6 : 0.1;
      hung *= 1.25;
    }
    float folds = bent * rumple.r + hung * rumple.g;
    // at the armhole a sleeve's numbers meet the trunk's, and mean nothing between the two: what is drawn by them ends short of it
    bool spans = abs(vPart - part) > 0.004;
    float sleeved = part < 2.5 ? (spans ? 0.0 : smoothstep(12.0, 34.0, abs(vSewn.y))) : 1.0;
    float sewnFlat = sleeved * (part < 3.5 ? smoothstep(2.0, 22.0, abs(side)) : 1.0); // cloth is held flat by its seams
    gClothHeight = crease * sewnFlat * (4.2 * folds + 0.12 * (fine.r + fine.g));
    if (vCut.z >= ${float(IRONED)} && part < 2.5 && sewnHas(${float(SEWN.buttoned)})) {
      vec2 slow = mix(texture2D(uCrumple, lies.zy * 0.0016 + 0.17), texture2D(uCrumple, lies.xy * 0.0016 + 0.17), ahead).rg;
      vec2 worn = (1.0 - smoothstep(7.0, 18.0, size)) * sleeved * wornFolds(part, across, along, smoothstep(-20.0, 25.0, lies.z), slow);
      gClothHeight += worn.x + 0.5 * sleeved * rumple.b;
      // less of the sky is seen from a hollow, which is what shows a fold where no sun falls
      diffuseColor.rgb *= 1.0 - worn.y * vec3(0.2, 0.185, 0.16);
    }
    diffuseColor.rgb *= (0.92 + 0.16 * rumple.b) * (1.0 - 0.16 * bent * (1.0 - smoothstep(0.0, 0.3, folds)));
    float near_ = 1.0 - smoothstep(1.2, 4.5, size);
    if (near_ > 0.0 && part > 0.5) {
      float dark = 0.0, thread = 0.0, tall = 0.0;
      bool denim = stuff == ${KIND.denim}, knit = stuff == ${KIND.knit}, jeans = sewnHas(${float(SEWN.jeans)});
      // a hem is turned in and sewn down
      float hem = mod(vCut.z, ${float(IRONED)});
      // a shirt's strip of buttonholes, which runs on up the one side of its opening
      float above = along - mod(vCut.w, ${float(LAPS)}) * 10.0, beside = edge; // over the hem, and in from the strip's edge
      bool lapped = part == ${float(PART.trunk)} && sewnHas(${float(SEWN.buttoned)}) && vCut.w >= ${float(LAPS)} && lies.z > 0.0;
      if (lapped && above < 60.0 && abs(across) < 110.0) {
        // near the hem a point's one distance is to whichever is nearer: there the strip is told by the way across, and the hem by its height
        beside = 16.0 - across;
        edge = above;
      }
      bool strip = lapped && !spans && above > hem && beside < 60.0 && across < 17.0 && across > -90.0;
      if (hem > 0.5 && !sewnHas(${float(SEWN.ribbed)}) && !strip && !(lapped && above > 60.0 && (edge < 0.0 || (across > 16.0 && across < 64.0)))) {
        float off = edge - hem;
        tall += 0.5 * smoothstep(1.2, -1.2, off);
        dark += 0.22 * ridge(off, 1.2);
        thread += stitched(off + 2.2, across + along);
      }
      if (part < 3.5) {
        tall -= 1.1 * ridge(seam, 1.5);
        dark += 0.4 * ridge(seam, 1.1);
      }
      // (a trunk's sides and a sleeve's top come as near the neck's edge as its band is broad, and have none)
      bool banded = part == ${float(PART.trunk)} ? along < 1150.0 : part != ${float(PART.sleeve)} || along > 400.0;
      if (sewnHas(${float(SEWN.ribbed)}) && edge < hem && banded) {
        float runs = part == ${float(PART.collar)} ? atan(vLies.x, vLies.z + 0.02) * 70.0 : (part == ${float(PART.sleeve)} ? atan(vLies.z, abs(vLies.x) - 0.17) * 32.0 : across);
        float rib = 0.5 + 0.5 * cos(runs * 1.5708), fade = 1.0 - smoothstep(0.8, 2.0, size);
        tall += 0.8 * rib * fade;
        dark += 0.2 * (1.0 - rib) * fade + 0.18 * ridge(edge - hem, 1.6);
      }
      if (part == ${float(PART.trunk)} && !spans) {
        float low = vCut.w * 10.0;
        if (sewnHas(${float(SEWN.quilted)})) {
          float row = abs(fract(along / 74.0) - 0.5) * 2.0;
          tall += 11.0 * sleeved * sqrt(max(0.0, 1.0 - row * row * row));
          dark += 0.3 * sleeved * smoothstep(0.9, 1.0, row);
        }
        // (what is fastened or laid on before runs straight on the cloth as it hangs, whose points lie a little aside of where they were sewn)
        if (vLiesOut.z > -0.2 && lies.z > 0.0) {
          across = lies.x;
          along = lies.y;
        }
        if (strip) {
          tall += 1.1 * smoothstep(0.0, 1.2, beside) - 1.1 * smoothstep(32.0, 33.5, beside);
          dark += 0.12 * ridge(beside - 33.0, 1.0);
          thread += stitched(beside - 4.5, along) + stitched(beside - 28.5, along);
        }
        if (vCut.w >= ${float(LAPS)}) dark += lapped && above > hem && beside < 0.0 && across < 26.0 ? 0.6 * smoothstep(-4.5, 0.0, beside) : 0.0;
        else if (sewnHas(${float(SEWN.buttoned)}) && abs(across) < 60.0) {
          tall += 0.5 * smoothstep(17.0, 15.5, abs(across));
          dark += 0.5 * ridge(across - 16.5, 0.8) + 0.12 * ridge(across + 16.5, 1.0);
          thread += stitched(abs(across) - 12.0, along);
        }
        if (sewnHas(${float(SEWN.zipped)}) && abs(across) < 60.0) {
          float at = abs(across), teeth = step(0.45, fract(along * 0.33 + step(0.0, across) * 0.5));
          tall += 1.2 * smoothstep(7.0, 9.0, at) - 1.2;
          dark += 0.45 * ridge(at - 8.0, 1.2);
          if (at < 3.2) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.24, 0.25) * (0.35 + teeth), near_);
          else if (at < 7.6) diffuseColor.rgb *= mix(1.0, 0.45, near_);
          thread += stitched(at - 13.0, along);
        }
        if (sewnHas(${float(SEWN.lapped)}) && along < low + 25.0 && abs(across) < 80.0) {
          tall += 1.6 * smoothstep(24.0, 22.5, across) * smoothstep(-80.0, -20.0, across) * smoothstep(low + 25.0, low - 25.0, along);
          dark += 0.75 * ridge(across - 24.0, 1.1) + 0.2 * smoothstep(33.0, 24.0, across) * step(24.0, across);
        }
        if (sewnHas(${float(SEWN.pockets)}) && sewnHas(${float(SEWN.buttoned)}) && vLiesOut.z > -0.2) {
          // a shirt's one pocket, a patch on the left breast that ends in a blunt point
          vec2 at = vec2(across + 80.0, along - 1262.0);
          float patch_ = max(boxed(at, vec2(51.0, 66.0)), (abs(at.x) * 0.36 - at.y - 64.0) * 0.94);
          tall += 0.9 * smoothstep(1.0, -1.0, patch_);
          dark += 0.3 * ridge(patch_, 1.2) + 0.2 * ridge(at.y - 45.0, 0.9) * step(patch_, 0.0);
          thread += stitched(patch_ + 4.0, along + across);
        } else if (sewnHas(${float(SEWN.pockets)}) && vLiesOut.z > -0.2) {
          float flap = boxed(vec2(abs(across) - 105.0, along - 905.0 - (abs(across) - 105.0) * 0.12), vec2(62.0, 20.0));
          if (sewnHas(${float(SEWN.ribbed)})) flap = max(boxed(vec2(across, along - 985.0), vec2(135.0, 72.0)), (abs(across) + (along - 985.0) * 0.8 - 148.0) * 0.78);
          tall += 1.1 * smoothstep(1.0, -1.0, flap);
          dark += 0.42 * ridge(flap, 1.3);
          thread += stitched(flap + 5.0, across + along);
        }
      }
      if (FINE && part == ${float(PART.sleeve)} && sewnHas(${float(SEWN.buttoned)}) && along > 400.0) {
        // a cuff of two layers, into which the sleeve is gathered in little pleats
        float cuff = edge - ${float(CUFF)}, above = smoothstep(0.0, 6.0, cuff) * smoothstep(70.0, 8.0, cuff);
        tall += 1.1 * smoothstep(1.2, -1.2, cuff) + 1.6 * above * sin(atan(vLies.z, abs(vLies.x) - 0.3) * 13.0);
        dark += 0.34 * ridge(cuff, 1.1);
        thread += stitched(cuff + 4.0, lies.z);
      }
      if (part == ${float(PART.leg)}) {
        bool front = vLiesOut.z > 0.0;
        if (jeans) {
          thread += stitched(seam - 3.0, along) * step(front ? 1.0 : 0.0, 2.0);
          // pockets: a curve at the hip before, a patch behind
          if (front) {
            float bow = length(vec2(abs(across) * 1.0 - 78.0, along - 1040.0) * vec2(1.0, 0.85)) - 82.0;
            if (across * vLies.x < 0.0 || abs(vLies.x) > 0.09) { thread += stitched(bow, along + across) + stitched(bow + 6.0, along + across); dark += 0.4 * ridge(bow - 1.5, 1.2); }
            float fly = abs(vLies.x * 1000.0 - 34.0);
            thread += along > 925.0 ? stitched(fly, along) : 0.0;
            dark += along > 890.0 ? 0.35 * ridge(vLies.x * 1000.0, 1.3) : 0.0;
          } else {
            vec2 at = vec2(360.0 - abs(across), along - 905.0);
            float patch_ = max(boxed(at, vec2(64.0, 70.0)), (abs(at.x) * 0.35 - at.y - 78.0) * 0.94);
            thread += stitched(patch_ + 3.0, along + across) + stitched(patch_ + 9.0, along + across);
            dark += 0.4 * ridge(patch_, 1.3);
            tall += 0.9 * smoothstep(1.0, -1.0, patch_);
          }
        } else {
          // pressed down the middle before and behind
          tall += 1.6 * exp(-abs(front ? across : 360.0 - abs(across)) / 5.0) * smoothstep(920.0, 780.0, along) * step(float(stuff), 0.5);
          if (front && along > 900.0) dark += 0.45 * ridge(abs(vLies.x) * 1000.0 - 128.0 + (along - 960.0) * 0.32, 1.2);
        }
      }
      if (part == ${float(PART.collar)} && hem < 0.5) { thread += stitched(edge - 5.0, across + weft.x + weft.y); dark += 0.15 * smoothstep(3.0, 0.0, edge); }
      if (part == ${float(PART.shoe)} && vCut.x > 0.5) {
        // laces over the tongue
        float to = along - 42.0;
        if (to > 0.0 && to < 66.0 && abs(across) < 24.0) {
          float lace = fract(to / 13.2 + 0.0006 * across * across) - 0.5;
          float over = smoothstep(0.24, 0.16, abs(lace)) * smoothstep(21.0, 19.0, abs(across));
          tall += 2.2 * over;
          diffuseColor.rgb = mix(diffuseColor.rgb * (abs(across) < 13.0 ? 0.62 : 0.9), mix(diffuseColor.rgb, vec3(0.62), 0.4), over * near_ + (1.0 - near_) * 0.0);
        }
        dark += 0.35 * ridge(along - 135.0 + 0.02 * across * across, 1.3);
      }
      if (part == ${float(PART.sole)}) tall -= 0.9 * ridge(edge - 9.0, 1.1);
      // the threads themselves
      float threads = (1.0 - smoothstep(0.35, 1.1, FINE && sewnHas(${float(SEWN.buttoned)}) ? size * 2.4 : size)) * smoothstep(0.0, 0.3, abs(ahead - 0.5));
      if (threads > 0.0) {
        vec2 at = weft * (FINE && sewnHas(${float(SEWN.buttoned)}) ? 8.0 : 3.4); // (a shirt's threads are the finer)
        float woven = denim ? sin((weft.x + weft.y) * 3.6) : knit ? sin(weft.x * 1.9 + 1.4 * abs(sin(weft.y * 1.25))) : sin(at.x) * sin(at.y);
        tall += threads * woven * (knit ? 0.35 : 0.07);
        diffuseColor.rgb *= 1.0 + threads * woven * (knit ? 0.12 : 0.07);
      }
      if (denim) {
        float worn = 0.5 * ridge(along - 740.0, 150.0) + 0.3 * ridge(along - 520.0, 60.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.035, worn * smoothstep(75.0, 10.0, abs(across)) * step(0.0, vLiesOut.z) * (0.5 + fine.b));
        diffuseColor.rgb *= 1.0 + 0.35 * near_ * ridge(seam - 7.0, 2.5) * fine.b;
      }
      thread = min(1.0, thread) * near_ * (1.0 - smoothstep(0.7, 2.2, size));
      gClothHeight += near_ * tall + thread * 0.25;
      // (light goes through pale cloth into its seams: they are no dark lines on it)
      diffuseColor.rgb *= 1.0 - near_ * min(0.8, dark) * (FINE ? mix(1.0, 0.3, smoothstep(0.25, 0.8, dot(diffuseColor.rgb, vec3(0.3333)))) : 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, jeans ? vec3(0.42, 0.2, 0.06) : diffuseColor.rgb * 0.72, thread * 0.75);
    }
  }
}`;

// The slope of that height, as a bump map's (three.js, bumpmap_pars_fragment), told from the pixels beside.
const NORMAL = /* glsl */ `
if (vStuff < -0.02) {
  vec3 onX = dFdx(vViewPosition), onY = dFdy(vViewPosition), r1 = cross(onY, normal), r2 = cross(normal, onX);
  float det = dot(onX, r1) * faceDirection;
  // where one part ends and the next begins the height jumps: no cloth is steeper than this
  float most = 1.1 * max(length(onX), length(onY)) * 1000.0;
  vec3 grad = sign(det) * (clamp(dFdx(gClothHeight), -most, most) * r1 + clamp(dFdy(gClothHeight), -most, most) * r2) * 0.001;
  normal = normalize(abs(det) * normal + grad);
}`;

// (skin has a sheen as faint as a near person's hands have: with a cloth's own the sky lay white on every bare arm)
// (where a head's hair has thinned out to nothing it is the skin, or a line would be drawn across the brow)
const ROUGH = `gHair = step(${float(HAIR_FAR - 0.02)}, vStuff) * clamp((${float(HAIR_THIN)} - vStuff) * ${float(1 / (HAIR_THIN - HAIR_FAR))}, 0.0, 1.0);
if (vStuff < -0.02) roughnessFactor = gClothRough;
else if (vStuff > ${float(HAIR_FAR - 0.02)}) roughnessFactor = mix(${float(SKIN.rough)}, ${float(HAIR.rough)}, gHair);`;

const METAL = `if (vStuff < ${float(-KIND.polished)} && vStuff > ${float(-KIND.polished - 1)}) {
  float dull = clamp((-vStuff - ${float(KIND.polished + PLAIN)}) / ${float(CREASED - PLAIN)}, 0.0, 1.0);
  metalnessFactor = mix(${float(POLISHED[0])}, ${float(POLISHED[1])}, dull);
  roughnessFactor = mix(gClothRough, ${float(POLISHED[2])}, dull);
}`;

const LIT = /* glsl */ `
reflectedLight.directSpecular *= 1.0 - gHair * ${float(1 - HAIR.shine)};
reflectedLight.indirectSpecular *= 1.0 - gHair * ${float(1 - HAIR.shine)};
if (gNap > 0.0) {
  float rim = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
  reflectedLight.indirectDiffuse *= 1.0 + gNap * 2.0 * rim * rim * rim;
  reflectedLight.directDiffuse *= 1.0 + gNap * rim * rim;
}`;

/**
 * Has a standard material's shader draw clothes by their sewn lines. Geometry without `aSewn` is drawn with its weave and creases alone.
 *
 * @param {object} shader What `onBeforeCompile` is given.
 * @param {{ value: import('three').Texture }} crumple A tile whose blue is how high creased cloth stands (cloth-textures.js, `crumple`).
 * @param {object} [options]
 * @param {number} [options.steps=16] How many steps of `aTag` are one whole tag: a crowd's are welded into whole numbers, one person's are as they were written, 1.
 * @param {boolean} [options.fine=false] For one who is seen at arm's length: a shirt has cuffs and finer threads, and pale cloth pale seams.
 */
export function drawClothes(shader, crumple, { fine = false, steps = TAG_STEPS } = {}) {
  shader.uniforms.uCrumple = crumple;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute float aTag; attribute vec4 aSewn, aCut;
varying vec4 vSewn; varying vec3 vLies, vLiesOut; varying float vStuff, vPart; flat varying vec4 vCut;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
  vSewn = aSewn; vCut = aCut; vPart = aCut.y; vLies = position; vLiesOut = normal; vStuff = aTag / ${float(steps)};`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nconst bool FINE = ${fine};\n${DECLARATIONS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOUR}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${ROUGH}`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${METAL}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${NORMAL}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIT}`);
}
