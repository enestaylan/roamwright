/**
 * Running water: ripples that travel downstream, and the white water of a steep reach.
 *
 * @level matter
 * @module
 */

/**
 * Flow-local coordinates are in metres. Skew and warp the ripples so the crests
 * stay in short, staggered patches as they travel downstream.
 *
 * White water needs `seaNoise` (sea-shaders.js). It breaks where the bed breaks it, over stones and shoals that keep their
 * place, while the foam itself runs through: two noises stand still and two are carried by the current, and nothing in it is a
 * sine, whose crests would stripe a steep reach.
 */
export const STREAM_FLOW_GLSL = /* glsl */ `
  float streamWaveDetail(float footprint, float frequency) {
    return 1.0 - smoothstep(1.05, 2.8, footprint * frequency);
  }

  vec3 streamFlow(vec4 flow, float acrossMetres, float travel, float footprint) {
    vec2 flowPosition = vec2(acrossMetres, flow.y - travel);
    footprint = max(footprint, max(length(dFdx(flowPosition)), length(dFdy(flowPosition))));
    vec2 broad = vec2(0.78, 0.24), middle = vec2(-1.35, 0.43), fine = vec2(2.4, 1.22);
    vec2 broadWarp = vec2(0.33, -0.22), middleWarp = vec2(0.38, 0.28), fineWarp = vec2(-0.58, 0.63);
    float broadWarpPhase = dot(flowPosition, broadWarp), middleWarpPhase = dot(flowPosition, middleWarp), fineWarpPhase = dot(flowPosition, fineWarp);
    float broadPhase = dot(flowPosition, broad) + 1.55 * sin(broadWarpPhase);
    float middlePhase = dot(flowPosition, middle) + 1.35 * cos(middleWarpPhase);
    float finePhase = dot(flowPosition, fine) + 0.9 * sin(fineWarpPhase);
    vec2 broadRate = broad + 1.55 * cos(broadWarpPhase) * broadWarp;
    vec2 middleRate = middle - 1.35 * sin(middleWarpPhase) * middleWarp;
    vec2 fineRate = fine + 0.9 * cos(fineWarpPhase) * fineWarp;
    float broadDetail = streamWaveDetail(footprint, length(broadRate));
    float middleDetail = streamWaveDetail(footprint, length(middleRate));
    float fineDetail = streamWaveDetail(footprint, length(fineRate));
    float packet = seaNoise(flowPosition * vec2(0.21, 0.11) + 3.7);
    vec2 slope = 0.085 * broadRate * cos(broadPhase) * broadDetail * (0.38 + 0.62 * packet)
               + 0.048 * middleRate * cos(middlePhase) * middleDetail * (1.0 - 0.55 * packet)
               + 0.016 * fineRate * cos(finePhase) * fineDetail;
    float fleck = smoothstep(0.66, 0.98, sin(middlePhase)) * smoothstep(0.54, 0.95, packet)
                * (0.08 + 0.32 * flow.z) * middleDetail;
    float bank = 1.0 - 0.65 * smoothstep(0.62, 1.0, abs(flow.x));
    return vec3(slope, fleck) * bank;
  }

  // one size of mark, let go to its mean where it is finer than a pixel (pixel: metres to one, across and along the stream)
  float streamMark(vec2 at, vec2 size, vec2 pixel) {
    float seen = 1.0 - smoothstep(0.45, 1.1, max(pixel.x * size.x, pixel.y * size.y));
    return seen > 0.0 ? mix(0.5, seaNoise(at * size), seen) : 0.5;
  }

  // The water's depth over the bed's own shoals and hollows, which are finer than the ground's mesh and than the ribbon's corners:
  // without them every line of one depth runs straight from corner to corner. They take from the depth and add to it in its own
  // measure, so a stream keeps its mean depth. At the edge gravel and stones come up through the last hand of water, and a bank
  // that lies in long shoals runs in and out by a pace or two, where the ribbon's own edge is ruled.
  float streamBed(vec4 flow, float acrossMetres, float depth) {
    vec2 bed = vec2(acrossMetres, flow.y);
    vec2 pixel = max(abs(dFdx(bed)), abs(dFdy(bed)));
    float shoals = streamMark(bed + vec2(19.0, 0.0), vec2(0.13, 0.08), pixel);
    vec2 at = bed + 3.0 * (shoals - 0.5);
    float bars = streamMark(at + vec2(47.0, 0.0), vec2(0.41, 0.27), pixel);
    float gravel = streamMark(at + vec2(83.0, 0.0), vec2(1.5, 1.1), pixel);
    float relief = 0.5 * shoals + 0.33 * bars + 0.17 * gravel - 0.5;
    // The water draws back from its banks, never from its middle, and furthest in the deep pool under a fall, whose steep sides would
    // hide a smaller step. (The bank's slope, read from pixel to pixel, jumps between the ribbon's triangles and drew a seam there.)
    float atPool = flow.w > 0.0 ? 0.0 : exp(0.55 * flow.w);
    float drawnBack = 0.02 + smoothstep(0.34, 0.68, 0.7 * shoals + 0.3 * bars) * (0.5 + 1.9 * atPool) * smoothstep(0.25, 0.8, abs(flow.x));
    float wandered = depth - drawnBack * exp(-max(depth, 0.0) / (1.5 * drawnBack));
    return wandered - 1.7 * depth * relief - 0.9 * max(relief, 0.0) * smoothstep(2.6, 0.5, depth);
  }

  // How much of the water is there at its own edge, of the share the ribbon gives (1 within, 0 at its rim). Where it ends over a
  // bed still deep, as under a fall, no bank breaks that line: the water creeps out and draws back by a pace instead of being ruled.
  float streamRim(vec4 flow, float acrossMetres, float share) {
    if (share >= 1.0 || share <= 0.0) return clamp(share, 0.0, 1.0);
    vec2 bed = vec2(acrossMetres, flow.y);
    vec2 pixel = max(abs(dFdx(bed)), abs(dFdy(bed)));
    float creeps = 0.65 * streamMark(bed + vec2(7.0, 0.0), vec2(0.31, 0.37), pixel) + 0.35 * streamMark(bed + vec2(61.0, 0.0), vec2(1.1, 1.3), pixel);
    float line = 0.7 * smoothstep(0.25, 0.75, creeps);
    return smoothstep(line, line + 0.3, share);
  }

  // How far the water is white, 0 to 1: flow.z how steep it runs, depth of the water in metres as the eye takes it. A steep bed
  // goes down in steps, askew and none right across: the water lies white under each and runs dark and smooth over the next,
  // drawn out all the way into threads by its own speed.
  float streamWhite(vec4 flow, float acrossMetres, float depth, float travel) {
    vec2 bed = vec2(acrossMetres, flow.y), carried = vec2(acrossMetres, flow.y - travel);
    vec2 pixel = max(abs(dFdx(bed)), abs(dFdy(bed)));
    if (flow.z < 0.02) return 0.0;
    float steep = smoothstep(0.03, 0.85, flow.z);
    float stepAt = flow.y * 0.085 + 2.2 * streamMark(bed + vec2(5.0, 0.0), vec2(0.17, 0.05), pixel)
                 + 0.9 * streamMark(bed + vec2(31.0, 0.0), vec2(0.62, 0.2), pixel);
    float stepOf = floor(stepAt), past = stepAt - stepOf;
    float under = smoothstep(0.0, 0.3, past) * (1.0 - smoothstep(0.3, 1.0, past))
                * smoothstep(0.25, 0.7, seaNoise(vec2((acrossMetres + stepOf * 13.7) * 0.33, stepOf * 5.3)));
    float drift = streamMark(vec2(acrossMetres, flow.y - travel * 0.6), vec2(0.4, 0.1), pixel) * 1.6;
    float threads = streamMark(carried + vec2(drift + 63.0, 0.0), vec2(1.3, 0.11), pixel);
    float strands = streamMark(carried + vec2(drift * 1.4 + 11.0, 0.0), vec2(3.6, 0.42), pixel);
    float lace = streamMark(carried + vec2(87.0, 0.0), vec2(6.5, 2.6), pixel);
    float stones = streamMark(bed + vec2(17.0, 0.0), vec2(0.55, 0.16), pixel);
    float broken = 0.2 * under + 0.36 * threads + 0.3 * strands + 0.14 * lace + 0.28 * stones;
    float least = mix(0.8, 0.3, steep) + 0.04 * smoothstep(0.4, 3.0, depth);
    return smoothstep(least, least + 0.42, broken) * mix(0.7, 1.0, 0.6 * strands + 0.4 * lace) * mix(0.55, 1.0, steep)
         * smoothstep(0.02, 1.1, depth - 0.7 * (1.0 - stones));
  }

  // The chop a fall throws up in its pool, as a slope (x across the stream, y down it), and in z how much of it there is: it runs
  // off from the foot and dies down. Without it the pool holds the cliff's outline against the sky as sharply as a still lake.
  vec3 streamChop(vec4 flow, float acrossMetres, float time) {
    if (flow.w > 0.0 || flow.w < -5.0) return vec3(0.0);
    vec2 at = vec2(acrossMetres, flow.y);
    vec2 pixel = max(abs(dFdx(at)), abs(dFdy(at)));
    float chop = exp(0.55 * flow.w);
    vec2 broad = vec2(streamMark(at + vec2(3.0, -time * 0.9), vec2(0.8, 0.9), pixel), streamMark(at + vec2(29.0, -time * 0.9), vec2(0.7, 1.1), pixel));
    vec2 fine = vec2(streamMark(at + vec2(time * 0.4, 7.0 - time * 1.3), vec2(2.3, 2.6), pixel), streamMark(at + vec2(57.0 - time * 0.4, -time * 1.3), vec2(2.1, 2.9), pixel));
    return vec3((0.62 * broad + 0.38 * fine - 0.5) * chop, chop);
  }

  // The pool under a fall, 0 to 1: at the foot the water boils white, then breaks into patches, and what foam is left drifts off
  // in rings that open downstream and thin out. flow.w is how far it lies from the foot, below nought (1 where no fall is above).
  float streamPool(vec4 flow, float acrossMetres, float depth, float time) {
    if (flow.w > 0.0 || flow.w < -3.2) return 0.0;
    vec2 bed = vec2(acrossMetres, flow.y);
    vec2 pixel = max(abs(dFdx(bed)), abs(dFdy(bed)));
    float past = -flow.w, away = flow.y + 0.45 * acrossMetres * acrossMetres / (abs(acrossMetres) + 4.0) * smoothstep(0.0, 0.6, past) - time * 0.8;
    vec2 at = vec2(acrossMetres + 1.4 * (streamMark(vec2(acrossMetres, away), vec2(0.23, 0.31), pixel) - 0.5), away);
    float boils = streamMark(at + vec2(0.0, time * 0.3), vec2(0.7, 0.8), pixel);
    float froth = streamMark(at + vec2(41.0, 0.0), vec2(1.9, 2.3), pixel);
    float lace = streamMark(at + vec2(13.0, 0.0), vec2(5.2, 6.1), pixel);
    float rings = streamMark(at + vec2(71.0, 0.0), vec2(0.16, 1.25), pixel);
    float open = smoothstep(0.3, 1.1, past);
    float foam = mix(0.42 * boils + 0.33 * froth + 0.25 * lace, 0.14 * boils + 0.5 * rings + 0.2 * froth + 0.16 * lace, open);
    float least = mix(0.0, 0.61, 1.0 - exp(-1.15 * past));
    return smoothstep(least, least + 0.16, foam) * mix(mix(0.85, 0.6, open), 1.0, 0.5 * froth + 0.5 * lace) * exp(-0.42 * past) * smoothstep(0.0, 0.5, depth);
  }
`;
