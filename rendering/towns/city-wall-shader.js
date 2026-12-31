/**
 * Brick, stone, plaster and sheet finishes of a town. Each sets the colour multiplier, relief and gloss in the surface shader.
 *
 * @level matter
 * @module
 */
import { GLOSS, SURFACE } from '../../geometry/builder/city-surface.js';

import { cityMarble } from './city-marble.js';
import { cityTravertine } from './city-travertine.js';

/** The wall branch of `cityColour`. */
export const cityWalls = /* glsl */ `
  if (kind == ${SURFACE.brick}) {
    vec2 size = vec2(0.225, 0.075), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 id = floor(c);
    float joint = cityJoints(fract(c), size, 0.0052, pixel), far = smoothstep(0.3, 1.1, pixel / size.y), h = cityHash(id + seed);
    float one = mix(0.72 + 0.46 * h + (h > 0.93 ? -0.3 : 0.0), 0.95, far);
    tone *= one * (0.86 + 0.28 * fine.g);
    tone = mix(tone, tone * vec3(1.06, 0.98, 0.9), cityHash(id * 1.7 + seed) * (1.0 - far));
    body = mix(body * tone, vec3(0.36, 0.33, 0.29) * (0.75 + 0.5 * mid.r), joint * 0.82); tone = vec3(1.0);
    relief = (1.0 - joint) * (0.8 + 0.2 * fine.g); cityRough = 0.9; cityStands = 0.007;
  } else if (kind == ${SURFACE.travertinePanels}) {
    // Vein-cut slabs, the beds running across them. Another cut of the quarry in the odd replacement.
    float upper = step(0.4, fract(q.y)), height = 0.4 + upper * 0.2;
    vec2 id = vec2(floor(q.x), 2.0 * floor(q.y) + upper), at = vec2(fract(q.x), (fract(q.y) - upper * 0.4) / height);
    // A joint five millimetres wide covers at most that much of the pixel, even seen edge on.
    vec2 span = max(dq, vec2(0.0001)), edge = min(at, 1.0 - at) * vec2(1.0, height);
    vec2 seam = clamp((0.0025 - edge) / span + 0.5, vec2(0.0), min(vec2(1.0), 0.005 / span));
    float joint = mix(max(seam.x, seam.y), 0.015, grey), cut = cityHash(id + seed), near = 1.0 - grey;
    float bed = 0.5;
    if (afar < 1.0) bed = texture2D(uDetail, q * vec2(0.12, 1.7) + vec2(cut, mid.r * 0.05)).r;
    float pores = smoothstep(0.63, 0.83, fine.g * 0.6 + bed * 0.4) * (1.0 - afar);
    tone *= 1.0 + (0.2 * (cut - 0.5) - 0.32 * step(0.975, cut) * wear) * near + 0.15 * (mid.r - 0.5) + 0.12 * (bed - 0.5) * (1.0 - afar);
    tone *= 1.0 - 0.32 * pores - 0.66 * joint;
    relief = (1.0 - joint) * (0.93 - 0.4 * pores); cityRough = 0.68 + 0.12 * mid.g; cityStands = 0.003;
  } else if (kind == ${SURFACE.cladding}) {
    // Smooth sheets hung in line, their open joints dark: three unlike breadths to every three modules, a low course and a high one, nothing of the quarry in them.
    float m = max(seed, 10.0) * 0.01, third = q.x / (3.0 * m), a = fract(third) * 3.0, b = fract(q.y / (2.6 * m)) * 2.6;
    vec2 low = vec2(a < 0.8 ? 0.0 : a < 2.0 ? 0.8 : 2.0, b < 1.0 ? 0.0 : 1.0), high = vec2(a < 0.8 ? 0.8 : a < 2.0 ? 2.0 : 3.0, b < 1.0 ? 1.0 : 2.6);
    vec2 size = (high - low) * m, f = (vec2(a, b) - low) / (high - low), id = vec2(floor(third) * 3.0 + low.x, floor(q.y / (2.6 * m)) * 2.6 + low.y);
    float joint = cityJoints(f, size, 0.007, pixel), lot = cityHash(id * 3.7 + 5.0);
    tone *= (0.965 + 0.07 * lot) * (0.95 + 0.1 * broad.r) * (0.97 + 0.06 * mid.r) * (1.0 - 0.62 * joint);
    // dust runs out of the joint over a sheet and dries in its upper third
    tone *= 1.0 - 0.22 * wear * (1.0 - afar) * smoothstep(0.55, 0.85, streak.r) * smoothstep(0.65, 1.0, f.y);
    relief = (1.0 - joint) * (0.92 + 0.08 * mid.r); cityRough = 0.55 + 0.12 * mid.g; cityStands = 0.006;
  } else if (kind == ${SURFACE.stone}) {
    float row = floor(q.y / 0.42), wide = 0.72 + 0.34 * cityHash(vec2(row, seed));
    vec2 size = vec2(wide, 0.42), c = vec2(q.x / wide + 0.5 * mod(row, 2.0), q.y / 0.42);
    float joint = cityJoints(fract(c), size, 0.004, pixel);
    tone *= (0.88 + 0.2 * cityHash(floor(c) + seed)) * (0.86 + 0.3 * mid.r) * (0.94 + 0.12 * fine.g) * (1.0 - 0.45 * joint);
    relief = (1.0 - joint) * (0.85 + 0.15 * fine.r); cityRough = 0.82; cityStands = 0.005;
  } else if (kind == ${SURFACE.travertine} || kind == ${SURFACE.mottledTravertine}) {
${cityTravertine}
  } else if (kind == ${SURFACE.marble} || kind == ${SURFACE.honedTravertine}) {
${cityMarble}
  } else if (kind == ${SURFACE.rubble}) {
    // broken stones laid as they fit: rows that wander, each stone its own length and shade, their corners worn round, lime between them
    // and in patches of a few metres what was mended in another age: with small stuff, or with great squared blocks, greyer or redder than the rest
    vec2 ragged = 2.0 * vec2(broad.g, broad.b) - 1.0; float mended = cityHash(floor((q + 0.9 * ragged) / vec2(3.7, 2.3)) + seed * 1.3), small = step(0.8, mended), great = step(mended, 0.2);
    vec2 cell = vec2(0.43, 0.255) * (1.0 - 0.4 * small + 0.5 * great), p = (q + 0.03 * (vec2(mid.r, mid.g) - 0.5) + (0.3 - 0.24 * great) * (vec2(broad.g, broad.r) - 0.5)) / cell;
    vec3 row = cityUneven(p.y, seed), one = cityUneven(p.x + 7.3 * cityHash(vec2(row.x, seed)), row.x * 1.7 + seed);
    vec2 e = vec2(min(one.y, one.z), min(row.y, row.z)) * cell; float edge = 0.045 - length(max(vec2(0.045) - e, 0.0)), far = smoothstep(0.3, 1.1, pixel / cell.y);
    float h = cityHash(vec2(one.x, row.x) + seed), lot = fract(h * 7.31), joint = mix(cityJoint(edge, 0.005 + 0.013 * mid.b, pixel), 0.1, smoothstep(0.25, 0.7, pixel / cell.y));
    tone *= mix(0.6 + 0.68 * h, 0.95, far) * (0.76 + 0.48 * mid.r) * (0.82 + 0.36 * fine.g);
    tone *= mix(lot < 0.34 ? vec3(1.14, 1.02, 0.82) : lot > 0.72 ? vec3(0.9, 0.97, 1.05) : lot > 0.6 ? vec3(1.16, 0.93, 0.84) : vec3(1.0), vec3(1.02, 1.0, 0.95), far);
    tone *= mix(vec3(1.0), small > 0.5 ? vec3(1.16, 0.96, 0.84) : great > 0.5 ? vec3(0.94, 0.98, 1.04) : vec3(1.0), 0.8);
    body = mix(body, vec3(dot(body, vec3(0.3, 0.6, 0.1))) * vec3(1.03, 1.0, 0.95), 0.62 * smoothstep(0.35, 0.7, fract(h * 3.7) * 0.5 + broad.b * 0.6)); // some brown, some all but grey
    body = mix(body * tone, vec3(0.3, 0.27, 0.225) * (0.66 + 0.68 * mid.g), joint * 0.8); tone = vec3(1.0);
    // dark where the rain has run for ages, pale where the lime was washed out over it, green and black low down
    float ran = smoothstep(0.5, 0.78, streak.r * 0.75 + broad.g * 0.3), damp = level ? 0.0 : 1.0 - smoothstep(0.3, 3.6, vL.y - vStreet + 2.4 * (broad.r - 0.5));
    body *= 1.0 - 0.26 * wear * ran; body = mix(body, vec3(0.36, 0.34, 0.3), 0.3 * wear * smoothstep(0.6, 0.85, streak.g) * (1.0 - ran));
    body = mix(body, vec3(0.05, 0.062, 0.028), damp * wear * smoothstep(0.42, 0.72, broad.b * 0.6 + mid.b * 0.4) * 0.6);
    relief = (1.0 - joint) * smoothstep(-0.01, 0.045, edge) * (0.6 + 0.28 * mid.r + 0.12 * fine.g); cityRough = 0.94; cityStands = 0.024;
  } else if (kind == ${SURFACE.concrete}) {
    vec2 size = vec2(2.4, 1.2), c = q / size; vec2 f = fract(c);
    float joint = cityJoints(f, size, 0.006, pixel), board = cityHash(vec2(floor(q.y / 0.15), seed));
    vec2 tie = (abs(f - 0.5) - vec2(0.25)) * size;
    float hole = (1.0 - smoothstep(0.016, 0.022 + pixel, length(tie))) * (1.0 - smoothstep(0.008, 0.024, pixel));
    tone *= (0.8 + 0.42 * broad.r) * (0.88 + 0.24 * mid.r) * (0.96 + 0.08 * board) * (0.93 + 0.14 * fine.g) * (1.0 - 0.35 * joint) * (1.0 - 0.55 * hole);
    tone *= 1.0 - 0.12 * smoothstep(0.55, 0.9, mid.b) * wear;
    relief = (1.0 - joint) * (1.0 - hole) * (0.9 + 0.1 * fine.r); cityRough = 0.86; cityStands = 0.004;
  } else if (kind == ${SURFACE.render}) {
    float crack = smoothstep(0.9, 0.97, broad.a) * wear * (1.0 - afar), old = smoothstep(0.55, 0.92, wear), gone = smoothstep(0.7, 0.74, broad.r * 0.6 + mid.r * 0.4 + wear * 0.1 + 0.036 * old);
    // a coat that is kept clean is of one shade; it clouds with the years
    tone *= mix(1.0, (0.84 + 0.3 * broad.g) * (0.92 + 0.16 * mid.r), 0.25 + 0.75 * smoothstep(0.0, 0.3, wear)) * (0.95 + 0.1 * fine.g) * (1.0 - 0.4 * crack);
    // where it has come off: the coarse coat under it, and in the midst of a great hole the bricks
    body = mix(body, vec3(0.34, 0.31, 0.28), gone * wear * 0.8);
    if (gone * old > 0.01) { vec2 size = vec2(0.225, 0.075), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
      float bare = old * smoothstep(0.755, 0.785, broad.r * 0.6 + mid.r * 0.4 + wear * 0.1 + 0.036 * old), joint = cityJoints(fract(c), size, 0.006, pixel);
      body = mix(body, mix(vec3(0.27, 0.115, 0.07) * (0.7 + 0.5 * cityHash(floor(c) + seed)), vec3(0.33, 0.3, 0.26), joint * 0.8), bare); }
    // here and there a patch of newer coat
    tone *= 1.0 + 0.1 * step(0.9, cityHash(floor(q / vec2(3.1, 2.3)) + seed)) * step(0.35, wear);
    relief = 0.8 + 0.2 * fine.r - 0.5 * gone * wear; cityRough = 0.93; cityStands = 0.004;
  } else if (kind == ${SURFACE.slabPanels}) {
    // slabs hung before a wall, their size told by the seed: courses begun each elsewhere, upright ones with their heads at no one height, great panels in line
    vec2 size = 0.3 * max(vec2(floor(seed / 16.0), mod(seed, 16.0)), 1.0), c = q / size; bool great = min(size.x, size.y) > 2.0;
    if (!great && size.y > size.x) c.y += cityHash(vec2(floor(c.x), seed)); else if (!great) c.x += cityHash(vec2(floor(c.y), seed));
    float joint = cityJoints(fract(c), size, great ? 0.011 : 0.0035, pixel), h = cityHash(floor(c) + seed), far = smoothstep(0.3, 1.1, pixel / min(size.x, size.y));
    // the beds of the stone run along each slab
    float beds = great || afar >= 1.0 ? 0.5 : mix(texture2D(uDetail, (size.y > size.x ? q.yx : q) * vec2(0.13, 1.9) + h).r, 0.5, afar);
    tone *= mix(great ? 0.96 + 0.08 * h : 0.88 + 0.22 * h, 1.0, far) * (0.9 + 0.2 * broad.r) * (0.94 + 0.12 * mid.r) * (0.95 + 0.1 * fine.g) * (0.92 + 0.16 * beds) * (1.0 - (great ? 0.5 : 0.36) * joint);
    if (!great) tone = mix(tone, tone * vec3(1.05, 1.0, 0.92), step(0.6, fract(h * 7.0)) * (1.0 - far));
    relief = (1.0 - joint) * (0.88 + 0.12 * fine.r); cityRough = 0.8; cityStands = 0.005;
  } else if (kind == ${SURFACE.panel}) {
    // sheets as they came from the works: lengths of several breadths, each lot of them a shade of its own, none lying quite flat
    float row = floor(q.y / 0.9), wide = 1.2 + 0.6 * step(0.5, fract(seed * 0.37)), run = wide * (2.0 + floor(3.0 * cityHash(vec2(row, seed))));
    vec2 size = vec2(run, 0.9), c = vec2(q.x / run + cityHash(vec2(row, seed + 5.0)), q.y / 0.9), id = floor(c), f = fract(c);
    float joint = cityJoints(f, size, 0.006, pixel), lot = cityHash(id + seed), bowed = sin(f.x * 3.14159) * sin(f.y * 3.14159);
    tone *= (0.9 + 0.2 * lot) * mix(1.0, 0.97 + 0.06 * bowed, 1.0 - afar) * (1.0 - 0.6 * joint) * (0.93 + 0.14 * broad.r) * (0.97 + 0.06 * mid.r);
    tone = mix(tone, tone * vec3(1.05, 1.0, 0.94), step(0.6, fract(lot * 7.0)));
    relief = (1.0 - joint) * (0.8 + 0.2 * bowed); cityRough = 0.42 + 0.12 * fract(lot * 5.0); cityStands = 0.005;
  } else if (kind == ${SURFACE.seamed}) {
    // trays folded up at their sides: a bright line and its shade at each seam, the sheet between them never quite flat, dust washed down it in streaks
    float tray = seed < 10.0 ? 0.5 : seed * 0.01, c = q.x / tray, f = fract(c), h = cityHash(vec2(floor(c), 3.0)), far = smoothstep(0.25, 0.8, pixel / tray);
    float seam = mix(cityJoint(min(f, 1.0 - f) * tray, 0.011, pixel), 0.022 / tray, far), shade = mix(cityJoint(abs(f * tray - 0.026), 0.014, pixel), 0.028 / tray, far);
    float washed = texture2D(uDetail, vec2(q.x * 0.6, q.y * 0.045) + own).r;
    tone *= (0.95 + 0.1 * h) * (0.98 + 0.04 * sin(f * 6.2831853) * (1.0 - far)) * (0.93 + 0.14 * broad.r) * (0.97 + 0.06 * mid.r) * (1.0 + 0.16 * seam) * (1.0 - 0.34 * shade);
    tone *= 1.0 - 0.22 * wear * smoothstep(0.5, 0.8, washed * 0.7 + broad.b * 0.3);
    cityMetal = 0.35; cityRough = 0.46 + 0.14 * mid.r + 0.12 * wear; relief = 0.9 + 0.1 * seam; cityStands = 0.008;
  } else if (kind == ${SURFACE.metal}) {
    // painted iron rusts where the wet stands, along a seam or a ledge above and at its foot in the splash, and runs down from there; what
    // lies between has a few pits where the paint was knocked off. Only iron that nobody has painted for long goes brown all over
    float splash = level ? 0.0 : 1.0 - smoothstep(0.0, 0.45, abs(vL.y - vStreet)), begins = max(vSeen.x, splash * 0.8);
    float runs = 0.0, pits = smoothstep(0.84, 0.88, fine.r * 0.6 + mid.b * 0.4) * (1.0 - grey), all = (0.35 + 0.5 * streak.r + 0.15 * mid.r) * smoothstep(0.72, 0.95, wear);
    if (begins > 0.3) { float thin = texture2D(uDetail, vec2(q.x * 1.9, q.y * 0.09) + own).r; runs = smoothstep(0.74, 0.92, thin + 0.75 * (streak.r - 0.6)) * smoothstep(0.52, 0.82, begins + 0.28 * (thin - 0.8)); }
    float rust = wear * max(all, max(runs * 1.2, pits * 0.7));
    tone *= 0.88 + 0.24 * mid.g; body = mix(body, vec3(0.2, 0.09, 0.045) * (0.6 + 0.8 * fine.g), rust * 0.75);
    cityMetal = 0.55 * (1.0 - rust); cityRough = mix(0.4 + 0.2 * mid.r, 0.95, rust);
    if (seed == ${GLOSS.toFixed(1)}) { cityMetal = 0.0; cityRough = mix(0.24 + 0.14 * mid.r, 0.95, rust); } // a coat of gloss paint mirrors the sky though it is black
  } else if (kind == ${SURFACE.steel}) {
    // rubbed along its length: fine lines that part the light, wiped clean in arcs, a little hollow between its folds; fat and fingers dull it
    float lines = afar < 1.0 ? mix(texture2D(uDetail, vec2(q.x * 0.23, q.y * 7.3) + own).r, 0.5, afar) : 0.5, dull = wear * smoothstep(0.4, 0.75, mid.b * 0.6 + broad.r * 0.4);
    tone *= (0.95 + 0.1 * lines) * (0.98 + 0.04 * broad.g) * (1.0 - 0.14 * dull);
    cityMetal = 0.88 - 0.2 * dull; cityRough = 0.2 + 0.12 * lines + 0.05 * mid.r + 0.16 * dull;
  } else if (kind == ${SURFACE.slate}) {
    vec2 size = vec2(0.26, 0.2), c = q / size; c.x += 0.5 * mod(floor(c.y), 2.0);
    vec2 f = fract(c); float joint = cityJoints(f, size, 0.004, pixel), far = smoothstep(0.3, 1.1, pixel / size.y);
    tone *= mix(0.72 + 0.5 * cityHash(floor(c) + seed), 0.97, far) * (0.85 + 0.3 * mid.r) * (1.0 - 0.5 * joint) * (0.88 + 0.12 * mix(f.y, 0.5, far));
    body = mix(body, vec3(0.12, 0.14, 0.05), smoothstep(0.62, 0.8, broad.g) * wear * 0.6);
    relief = (1.0 - joint) * (1.0 - 0.6 * f.y); cityRough = 0.6; cityStands = 0.012;
  } else if (kind == ${SURFACE.pantiles}) {
    // hollow tiles laid down the slope: each row a channel and a ridge, each course lapping the one below, some paler, some mossed
    vec2 size = vec2(0.215, 0.36), c = q / size, id = floor(c), f = fract(c); float far = smoothstep(0.35, 1.3, pixel / size.x), h = cityHash(id + seed);
    float hollow = 0.5 + 0.5 * cos((f.x - 0.5) * 6.2832), lap = smoothstep(0.0, 0.12, f.y);
    tone *= mix(0.78 + 0.32 * h, 0.94, far) * mix(0.34 + 0.76 * hollow, 0.8, far) * mix(0.7 + 0.3 * lap, 0.97, far) * (0.76 + 0.48 * mid.r);
    tone = mix(tone, tone * vec3(1.12, 1.1, 1.05), step(0.82, fract(h * 13.0)) * (1.0 - far));
    body = mix(body, vec3(dot(body, vec3(0.4, 0.4, 0.2))) * vec3(1.05, 1.0, 0.9), 0.45 * smoothstep(0.4, 0.75, broad.g) * wear);
    body = mix(body, vec3(0.09, 0.1, 0.04), smoothstep(0.6, 0.78, broad.r * 0.7 + mid.g * 0.3) * wear * 0.55);
    relief = mix(hollow * (0.55 + 0.45 * (1.0 - f.y)), 0.5, far); cityRough = 0.88; cityStands = 0.035;
  } else if (kind == ${SURFACE.wood}) {
    float c = q.x / 0.13, joint = cityJoint(min(fract(c), 1.0 - fract(c)) * 0.13, 0.004, pixel);
    vec4 grain = texture2D(uDetail, vec2(q.x * 2.9, q.y * 0.21) + own);
    tone *= (0.72 + 0.5 * cityHash(vec2(floor(c), seed))) * (0.76 + 0.5 * grain.g) * (1.0 - 0.6 * joint); relief = 1.0 - joint; cityRough = 0.88; cityStands = 0.005;
  } else if (kind == ${SURFACE.veneer}) {
    // cut from one trunk and laid sheet by sheet: a wide quiet figure along the grain, fine pores, a hair between two sheets, a coat of satin varnish
    float c = q.x / 1.22, joint = cityJoint(min(fract(c), 1.0 - fract(c)) * 1.22, 0.0016, pixel);
    vec4 grain = texture2D(uDetail, vec2(q.x * 2.3, q.y * 0.16) + own), figure = texture2D(uDetail, vec2(q.x * 0.5, q.y * 0.045) + own);
    tone *= (0.95 + 0.1 * cityHash(vec2(floor(c), seed))) * (0.93 + 0.14 * grain.g) * (0.91 + 0.18 * figure.r) * (1.0 - 0.5 * joint) * (1.0 - 0.12 * wear * mid.r);
    relief = 1.0 - joint; cityRough = 0.46 + 0.2 * wear; cityStands = 0.001;
  } else if (kind == ${SURFACE.parquet}) {
    // sorted boards, hardly a shade between them, each strip begun elsewhere: hair joints, a quiet grain, lacquer that feet dull
    float wide = seed < 2.0 ? 0.07 : seed * 0.01, row = floor(q.x / wide), board = 0.9 + wide * 3.0, at = q.y / board + cityHash(vec2(row, 5.0)), far = smoothstep(0.4, 1.3, pixel / wide);
    float joint = cityJoints(vec2(fract(q.x / wide), fract(at)), vec2(wide, board), 0.0011, pixel) * (1.0 - far);
    vec4 grain = texture2D(uDetail, vec2(q.x * 2.7, q.y * 0.19 + row * 0.37) + own);
    tone *= mix(0.92 + 0.16 * cityHash(vec2(row, floor(at) + 3.0)), 1.0, far) * (0.93 + 0.14 * grain.g) * (1.0 - 0.32 * joint) * (1.0 - 0.14 * wear * mid.r);
    relief = 1.0 - joint; cityRough = 0.3 + 0.36 * wear + 0.08 * mid.r; cityStands = 0.0004;
  } else if (kind == ${SURFACE.quay}) {
    // great blocks in courses, their height counted from the water: slime under it, weed at its edge, a dark band as high as the waves wet
    float high = level ? 0.41 : 0.56, row = floor(q.y / high), wide = level ? 0.56 + 0.22 * cityHash(vec2(row, seed)) : 1.15 + 0.5 * cityHash(vec2(row, seed)), h, ragged = 0.32 * (broad.g - 0.5) + 0.3 * (mid.r - 0.5) + 0.42 * (streak.r - 0.5);
    vec2 size = vec2(wide, high), c = vec2(q.x / wide + 0.5 * mod(row, 2.0), q.y / high), f = fract(c); h = cityHash(floor(c) + seed);
    float joint = cityJoints(f, size, level ? 0.005 : 0.011, pixel), draught = 1.0 - smoothstep(0.02, 0.05 + pixel, min(min(f.x, 1.0 - f.x) * wide, min(f.y, 1.0 - f.y) * high));
    tone *= (0.78 + 0.4 * h) * (0.84 + 0.32 * mid.r) * (0.9 + 0.2 * fine.g) * (1.0 - 0.55 * joint) * (1.0 + 0.06 * draught * (1.0 - joint));
    body = mix(body, body * vec3(1.12, 0.94, 0.74), smoothstep(0.55, 0.75, streak.g) * 0.5);
    float up = q.y + ragged, wetted = 1.0 - smoothstep(0.85, 1.35, up), weed = 1.0 - smoothstep(0.42, 0.62, up), slime = 1.0 - smoothstep(0.05, 0.2, up);
    tone *= mix(1.0, 0.56, wetted) * (1.0 + 0.22 * exp(-pow((up - 1.42) * 9.0, 2.0)));
    // it hangs in tufts from the joints and thins upward
    float tuft = smoothstep(0.3, 0.62, mid.g * 0.5 + fine.r * 0.25 + 0.3 * joint + 0.35 * weed);
    body = mix(body, mix(vec3(0.075, 0.1, 0.022), vec3(0.03, 0.045, 0.016), fine.g), weed * tuft * 0.9); body = mix(body, vec3(0.022, 0.028, 0.014), slime * 0.85);
    relief = (1.0 - joint) * (0.62 + 0.38 * mid.r) + weed * tuft * 0.2; cityRough = mix(0.86, 0.34, wetted); cityStands = 0.016;
    if (level) {
      // where it is walked and worked on: slabs mended in another stone, rust from the chains and what was trodden in; no dark patch without a cause one sees
      float trod = cityHash(floor(vL.xz * 2.3) + 3.0); vec2 at = fract(vL.xz * 2.3) - 0.3 - 0.4 * vec2(trod, fract(trod * 9.0));
      tone *= mix(1.0, 1.0 / (0.78 + 0.4 * h), 0.6) * (1.0 + 0.1 * step(0.94, h) - 0.12 * step(h, 0.07)) * (1.0 - 0.36 * step(0.72, trod) * (1.0 - smoothstep(0.03, 0.05 + pixel * 2.0, length(at))));
      tone = mix(tone, tone * vec3(1.12, 0.9, 0.72), smoothstep(0.66, 0.84, broad.g * 0.7 + mid.g * 0.3)); tone *= 0.86 + 0.28 * smoothstep(0.3, 0.7, vast.r);
      // earth and slime in the joints, wider where they are never swept, and the tide lines that fish water dried in
      float beside = min(min(f.x, 1.0 - f.x) * wide, min(f.y, 1.0 - f.y) * high), dirt = 1.0 - smoothstep(0.0, 0.004 + 0.024 * smoothstep(0.45, 0.8, broad.b) + pixel, beside + 0.03 * (fine.r - 0.5));
      tone *= 1.0 - 0.24 * dirt * (1.0 - afar); body = mix(body, vec3(0.06, 0.066, 0.035), 0.5 * dirt * (1.0 - afar) * smoothstep(0.5, 0.7, broad.b));
      float dried = broad.g * 0.6 + mid.b * 0.4, line = 1.0 - smoothstep(0.0, 0.03, abs(dried - 0.42)); tone *= 1.0 - (0.07 * line + 0.1 * smoothstep(0.41, 0.52, dried)) * smoothstep(0.5, 0.66, vast.b) * (1.0 - afar);
    }
  } else if (kind == ${SURFACE.cloth}) {
    // canvas: the weave near by, seams from breadth to breadth, the sun's bleaching and the green where water stands
    float weave = 0.5 + 0.25 * sin(q.x * 1900.0) + 0.25 * sin(q.y * 1900.0);
    tone *= (0.9 + 0.2 * broad.r) * mix(1.0, 0.86 + 0.28 * weave, 1.0 - smoothstep(0.0004, 0.0014, pixel)) * (0.95 + 0.1 * mid.r);
    body = mix(body, vec3(0.13, 0.13, 0.1), smoothstep(0.52, 0.85, streak.r * 0.6 + broad.b * 0.4) * wear * 0.55);
    cityRough = 0.95; cityStands = 0.0; relief = 0.5;
  } else if (kind == ${SURFACE.tile}) {
    // each fired a shade of its own and set a hair out of true, in pale grout; large ones of a floor are pressed and nearly alike
    vec2 size = vec2(seed < 2.0 ? 0.1 : seed * 0.01), c = q / size, id = floor(c); float joint = cityJoints(fract(c), size, 0.0022, pixel), far = smoothstep(0.3, 1.1, pixel / size.y);
    tone *= mix(0.98 + (seed > 29.0 ? 0.07 : 0.24) * (cityHash(id) - 0.5), 0.98, far) * (0.95 + 0.1 * mid.r); body = mix(body * tone, vec3(0.5, 0.5, 0.47) * (0.8 + 0.3 * mid.g - 0.4 * wear), joint * 0.85); tone = vec3(1.0);
    relief = 1.0 - joint; cityRough = mix(0.16 + 0.1 * cityHash(id * 1.3), 0.9, joint); cityStands = 0.003;
  }`;
