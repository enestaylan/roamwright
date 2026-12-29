/**
 * How the water's shader reads its mirror: one look for smooth water, a few spread up and down for rough.
 *
 * @level matter
 * @module
 */

/**
 * The water shader's planar-reflection taps: `accumulateReflTap` takes one, `smearedRefl` the two or four (twelve with `FINE_SMEAR`) spread up and down by
 * `smearY` of the picture's height that make a lookup blurred by the waves. The fitted mirror draws only `uReflPart`; outside it, clear-sentinel or
 * clamped edge texels must not become a hard reflection. Coverage falls back smoothly to the analytic sky, but not at the left and right
 * edge of the picture itself: there the last column goes on for the breadth of a wave, where sky would stand as a pale strip. `NEAR_SIDES`: how much of the
 * spread lies towards the eye. The sides of a wave that face it mirror what stands higher, so that a dark deck shows there and not the bright gap under it.
 */
export const WATER_REFLECTION_TAP = /* glsl */ `
      #define NEAR_SIDES 0.75
      void accumulateReflTap(vec2 baseUv, float offsetY, float weight, inout vec3 sumColor, inout float sumWeight) {
        vec4 ends = uReflPart + vec4(-step(uReflPart.x, 0.001), 0.0, step(0.999, uReflPart.z), 0.0);
        vec2 edge = smoothstep(ends.xy, ends.xy + 0.02, baseUv) * (1.0 - smoothstep(ends.zw - 0.02, ends.zw, baseUv));
        float covered = edge.x * edge.y;
        vec3 tap = texture2D(uRefl, clamp(baseUv + vec2(0.0, offsetY), 0.003, 0.997)).rgb;
        if (covered > 0.0 && tap.r >= 0.0 && tap.g >= 0.0 && tap.b >= 0.0 && tap.r < 200.0 && tap.g < 200.0 && tap.b < 200.0) {
          sumColor += min(tap, vec3(24.0)) * weight * covered;
          sumWeight += weight * covered;
        }
      }
      void smearedRefl(vec2 baseUv, float smearY, inout vec3 sumColor, inout float sumWeight) {
        if (smearY < 0.0022) {
          accumulateReflTap(baseUv, -0.35 * smearY, 0.5, sumColor, sumWeight); accumulateReflTap(baseUv, 0.35 * smearY, 0.5, sumColor, sumWeight);
        } else {
          #ifdef FINE_SMEAR
          // so close together that a bright gap under a dark bridge is drawn out softly, and does not stand on the water in flat bars; and
          // more of them on what stands higher, as one who looks low over ripples sees most of their near sides, which tilt the look up
          for (int i = 0; i < 12; i++) {
            float at = (float(i) - 5.5) / 5.5;
            accumulateReflTap(baseUv, (at - NEAR_SIDES) * smearY, (1.0 - 0.8 * at * at) / 8.218, sumColor, sumWeight);
          }
          #else
          accumulateReflTap(baseUv, -0.75 * smearY, 0.18, sumColor, sumWeight); accumulateReflTap(baseUv, -0.25 * smearY, 0.32, sumColor, sumWeight);
          accumulateReflTap(baseUv, 0.25 * smearY, 0.32, sumColor, sumWeight); accumulateReflTap(baseUv, 0.75 * smearY, 0.18, sumColor, sumWeight);
          #endif
        }
      }
`;
