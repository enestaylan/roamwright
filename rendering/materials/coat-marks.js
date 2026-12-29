/**
 * Shader snippets that paint each beast of a herd its own coat (geometry/animals/coat-breeds.js) on the one skin they share. The skin's corners carry shares in
 * place of colours (geometry/animals/coat-shares.js) and where they were at rest, so that patches lie still on a body that walks; the instance's colour carries
 * the coat. Bare skin, horn and eyes are drawn in the colours they have. A beast drawn alone has its colours on its corners, and beside them those of its
 * patches; a skin with neither is drawn as it always was. A patch ends in the hairs that lie over its edge, on the one skin and on the other.
 *
 * @level matter
 * @module
 */
import { COAT_PAINT, PATCH_WHOLE } from '../../geometry/animals/coat-paint.js';
import { COAT_CODE } from '../../geometry/animals/coat-tags.js';
import { FULL, PATCH, REST_SPAN } from '../../geometry/animals/coat-shares.js';

const float = value => value.toFixed(4),
  vec = values => `vec3(${values.map(float).join(', ')})`;

/** The coat of a beast whose instance says nothing of it but a plain colour: points and a belly of middling strength, and no white. */
const PLAIN = 'vec3(37.0, 8.0, 7.0)';

/**
 * Snippets for a crowd's animals that share one body: each one's own patches, stripes, dirt and points, painted in the shader from
 * numbers of its own and the place on the resting body, so that a herd of one mesh has no two alike. The keys name the places of the
 * shader they go in.
 */
const coatMarks = {
  // the fourth of a resting place is a half at most; a geometry without them reads one
  vertexDeclarations:
    '\nattribute vec4 aRest; varying vec4 vCoatAt; varying vec4 vCoatShare; flat varying vec3 vCoatTint; flat varying vec3 vCoatCode;',
  vertexAssign: `
        vCoatShare = vec4(0.0); vCoatAt = vec4(0.0); vCoatTint = vec3(0.0); vCoatCode = vec3(0.0);
        if (aRest.w > 0.52 && aRest.w < 0.9) {
          vCoatAt = vec4(aRest.xyz, (aRest.w - ${float(PATCH.middle)}) / ${float(PATCH.half)}); vCoatCode = vec3(-1.0);
        }
        #if defined( USE_COLOR ) && defined( USE_INSTANCING_COLOR )
        if (aRest.w < 0.52) {
          float hair = min(1.0, step(6.5, aTag) + step(0.4, aTag) * step(aTag, 0.63) + step(0.87, aTag) * step(aTag, 0.89));
          vCoatAt = vec4(aRest.xyz * ${float(REST_SPAN)}, aRest.w * ${float(REST_SPAN)});
          vCoatShare = vec4(color.rgb * hair, hair);
          vColor.rgb = color.rgb * (1.0 - hair);
          vCoatCode = floor(instanceColor.rgb * 0.25);
          vCoatTint = instanceColor.rgb - 4.0 * vCoatCode;
          if (vCoatCode.r < 0.5) vCoatCode = ${PLAIN};
        }
        #endif`,
  declarations: `
varying vec4 vCoatAt; varying vec4 vCoatShare; flat varying vec3 vCoatTint; flat varying vec3 vCoatCode;
// The noise that makes patches, as coat-paint.js has it: no corner of its net lies near the value from which on the coat is white.
float coatPatches(vec2 p, float edge) {
  vec2 i = floor(p), f = smoothstep(0.0, 1.0, p - i);
  vec4 off = vec4(coatHash(i), coatHash(i + vec2(1.0, 0.0)), coatHash(i + vec2(0.0, 1.0)), coatHash(i + vec2(1.0, 1.0))) - 0.5 - edge;
  off *= 1.0 + ${float(PATCH_WHOLE)} * inversesqrt(off * off + ${float(PATCH_WHOLE * PATCH_WHOLE * 0.1)});
  return edge + mix(mix(off.x, off.y, f.x), mix(off.z, off.w, f.x), f.y);
}
// How much of a pixel is within a patch, within being 0 on its edge and more inside. A hair has the colour of the place it is rooted in, a part of its
// length back along the way it lies: so the edge runs out in locks where the coat lies across it, all of them grown fast to their own side, and is
// clean where the coat lies along it. A stray of the point itself, whatever way the hair lies, would tear specks of the one colour out of the other.
float coatPatch(float within) {
  float whole = max(vLay.y, 0.01), long_ = min(${float(COAT_CODE.shortest)} * exp2(vLay.z / whole * ${float(Math.log2(COAT_CODE.longest / COAT_CODE.shortest))}), 0.035);
  float turn = vLay.x / whole * 3.14159265, pixel = length(fwidth(vL));
  vec2 slope = vec2(dFdx(within), dFdy(within));
  float steep = length(slope) / max(pixel, 1e-5), soft = 0.75 * fwidth(within) + 1e-4, reach = vTuft.z > 0.5 ? 0.0 : (0.003 + long_) * steep;
  if (abs(within) >= soft + 1.2 * reach) return step(0.0, within); // no hair strays so far: well within a patch, or well out of it
  float along = -dot(vL.zy, vec2(cos(turn), sin(turn))), over = dot(vL.zy, vec2(-sin(turn), cos(turn))) + vL.x * 0.7; // along rises towards the tips
  vec2 onward = vec2(dFdx(along), dFdy(along)), sideward = vec2(dFdx(over), dFdy(over)), lock = vec2(over, along * 0.16) / max(0.0022 + 0.09 * long_, 2.5 * pixel);
  // how fast the edge is crossed on the way along the hair, on the skin itself, whatever side it is seen from
  float turned = onward.x * sideward.y - onward.y * sideward.x, bent = (slope.x * sideward.y - slope.y * sideward.x) * turned / max(turned * turned, 1e-14);
  float across = clamp(bent, -steep, steep) * smoothstep(0.3, 0.75, abs(bent) / max(steep, 1e-6)) * (0.003 + long_) * step(vTuft.z, 0.5);
  float rooted = clamp(0.5 + coatNoise(lock + 200.0) + 0.5 * coatNoise(lock * vec2(2.3, 1.7) + 320.0), 0.0, 1.0);
  return smoothstep(-soft, soft, within - rooted * across + 0.4 * reach * coatNoise(vL.zy * 21.0 + vL.x * 17.0 + 60.0));
}
vec3 coatPainted(vec3 share) {
  float seed = vCoatCode.r, white = floor(vCoatCode.g / 16.0) / 15.0, points = mod(vCoatCode.g, 16.0) / 15.0;
  float marks = floor(vCoatCode.b / 16.0), pale = mod(vCoatCode.b, 16.0) / 15.0, x = vCoatAt.x, part = vCoatAt.w;
  float leg = max(part, 0.0), head = max(-part, 0.0), ends = smoothstep(0.03, 0.3, max(leg, head)), trunk = 1.0 - ends;
  vec2 p = vCoatAt.zy + seed * vec2(3.7, 1.9);
  // finer than a pixel, a mark is only its own mean
  float fine = length(fwidth(vCoatAt.zy)) + 1e-5;
  vec3 c = vCoatTint;
  c = mix(c, mix(vCoatTint * 0.62, ${vec(COAT_PAINT.black)}, points), clamp(share.g * 2.0 - 1.0, 0.0, 1.0) * mix(0.35, 1.0, points));
  vec3 under = abs(marks - 5.0) < 0.5 ? vCoatTint * ${vec(COAT_PAINT.stain)} : max(vCoatTint * 1.12, ${vec(COAT_PAINT.cream)});
  c = mix(c, under, clamp(1.0 - share.g * 2.0, 0.0, 1.0) * pale);
  if (marks < 0.5) {}
  else if (marks < 1.5) {
    float stripe = coatNoise(vec2(p.x * 105.0 + 11.0 * coatNoise(p.yx * 4.0), p.y * 7.0 + x * 6.0));
    c *= 1.0 - 0.6 * mix(smoothstep(-0.04, 0.2, stripe), 0.4, smoothstep(0.004, 0.013, fine)) * mix(1.0, 0.4, ends);
  } else if (marks < 2.5) {
    float round_ = coatNoise(vec2(p.x * 15.0 + x * 8.0, p.y * 15.0)) + 0.4 * coatNoise(vec2(p.x * 31.0, p.y * 31.0 + x * 17.0));
    float most = max(vCoatTint.r, max(vCoatTint.g, vCoatTint.b)), hue = 1.0 - min(vCoatTint.r, min(vCoatTint.g, vCoatTint.b)) / max(most, 1e-4);
    c *= 1.0 + mix(1.1, 0.4, min(1.0, 3.0 * hue)) * round_ * trunk * (1.0 - smoothstep(0.03, 0.08, fine));
  } else if (marks < 3.5) {
    float flecks = coatNoise(vec2(p.x * 420.0 + x * 210.0, p.y * 150.0)) * (1.0 - smoothstep(0.0009, 0.003, fine)) + 0.12 * coatNoise(vec2(p.x * 11.0, p.y * 9.0 + x * 7.0));
    c = mix(c, ${vec(COAT_PAINT.white)}, clamp(0.36 + 0.5 * flecks, 0.0, 1.0) * mix(0.15, 0.85, trunk));
  } else if (marks < 4.5) {
    c = mix(c, ${vec(COAT_PAINT.white)}, 0.8 * mix(smoothstep(0.17, 0.25, coatNoise(vec2(p.x * 33.0 + x * 24.0, p.y * 33.0))), 0.13, smoothstep(0.01, 0.03, fine)));
  } else if (marks > 5.5) { // patches of black through a ginger coat, no two of a size
    float patchy = coatNoise(vec2(p.x * 7.5 + x * 6.0, p.y * 9.0)) + 0.5 * coatNoise(vec2(p.x * 23.0, p.y * 27.0 + x * 19.0));
    c = mix(c, ${vec(COAT_PAINT.black)}, 0.93 * smoothstep(-0.03, 0.05, patchy));
  }
  c *= 1.0 + 0.22 * coatNoise(vec2(p.x * 4.0 + x * 2.0, p.y * 5.0 + 31.0));
  if (white > 0.0) {
    float own = (part > 0.0 ? coatHash(vec2(seed + (x > 0.0 ? 11.0 : 3.0), vCoatAt.z > 0.0 ? 7.0 : 23.0)) : coatHash(vec2(seed, 41.0))) - 0.45;
    float short_ = 1.03 - white - share.b - 0.62 * own * ends, strong = mix(1.05, 0.12, ends);
    float wander = 0.13 * coatNoise(vec2(p.x * 7.0 + x * 5.0, p.y * 8.0 + 9.0));
    float blot = coatPatches(vec2(p.x * 2.5 + x * 2.3 + wander, p.y * 2.8 - x * 1.4 - wander), short_ / strong);
    c = mix(c, ${vec(COAT_PAINT.white)}, coatPatch(strong * blot - short_));
  }
  c *= share.r * ${float(1 / FULL)};
  float fouled = 0.95 * coatHash(vec2(seed, 57.0)) * (0.95 * leg + 0.42 * (1.0 - smoothstep(-0.5, -0.15, vCoatAt.z)) * (1.0 - smoothstep(0.5, 0.95, vCoatAt.y)));
  fouled += 0.55 * coatNoise(vec2(p.x * 9.0 + x * 6.0, p.y * 9.0 + 60.0));
  return mix(c, ${vec(COAT_PAINT.mud)}, 0.75 * smoothstep(0.22, 0.42, fouled));
}`,
  // the colour of its hair in place of its shares, where a surface takes its corners' colours
  colour: fragment =>
    fragment.replace(
      '#include <color_fragment>',
      `/* glsl */
      if (vCoatCode.r < -0.5) diffuseColor.rgb *= mix(vColor.rgb, vCoatAt.rgb, coatPatch(vCoatAt.w));
      else if (vCoatShare.w > 0.004) diffuseColor.rgb *= vColor.rgb + vCoatShare.w * coatPainted(vCoatShare.rgb / vCoatShare.w);
      else {
        #include <color_fragment>
      }`,
    ),
};

export { coatMarks };
