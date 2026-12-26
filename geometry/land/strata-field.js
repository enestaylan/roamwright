/**
 * Cliffs of layered rock on a grid of land: where they stand and what shape they have.
 *
 * ```js
 * const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // a land of eight cells a side, each four metres
 *   points = 9 * 9,
 *   heights = Float32Array.from({ length: points }, (_, i) => (i % 9 < 5 ? 0 : 24)); // a step 24 m high
 * field.planCliffShape({ heights, colours: new Uint8Array(3 * points), normals: new Float32Array(3 * points), exposure: () => 2 });
 * field.cliffMask(0, 0); // how much bare rock shows there
 * ```
 *
 * @level place
 * @need where cliffs of layered rock stand on a land, and their shape
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { createBedProfile } from './strata-beds.js';

/**
 * Bedded rock for the cliffs of a square heightfield centred on the origin: where cliffs stand, and the face, ledge, joints and
 * relief of each point of their meshes. All lengths and elevations are metres.
 *
 * @param {object} options
 * @param {number} [options.seed=0] Seed of the beds, joints and relief.
 * @param {number} options.cells Cells along each side of the heightfield.
 * @param {number} options.spacing Metres between its samples.
 * @param {number[]} [options.levels=[0.5, 1, 2]] Grid spacing of each level of detail, finest first, in metres.
 * @param {[number, number]} [options.slopeRange=[0.8, 1.08]] Exposure (rise over run) at which rock begins, and is whole.
 * @param {[number, number]} [options.bedRange=[-80, 460]] Elevations the beds are laid between.
 * @param {[number, number]} [options.dip=[0, 0]] How the beds tilt: metres they rise for each metre along +X and along +Z.
 * @param {{ height: number, width: number }} [options.fold={ height: 18, width: 240 }] How far the beds are folded up and down,
 *   and over what width.
 * @param {{ blocks: number, blocksSpread: number, beds: number, chips: number }} [options.joints] Sizes of the joints' cells:
 *   the large blocks through many beds (`blocks`, larger by up to `blocksSpread` in some bands), the blocks that change from bed
 *   to bed, and the chips broken off their faces at the finest level. Defaults: 7.5, 3, 3.1 and 1.25.
 * @param {{ thickness: [number, number], proud: number }} [options.bands] The great cliff bands, each many beds thick: a wall with
 *   a bench over it that stands up to `proud` metres out. They are drawn at every level, so they shape a face seen from far off.
 *   Defaults: 16 to 46 m thick, 7 m proud.
 * @param {{ spacing: number, depth: number }} [options.gullies] The gullies cut down the fall line: about how far apart, and the
 *   deepest cut. Defaults: 37 and 6.
 */
/**
 * Exposure is the caller's rise/run attenuated to zero wherever rock must be excluded.
 *
 * @param {object} o
 * @param {number} [o.seed=0] Which rock: the same seed, the same cliffs.
 * @param {object} o.cells How many cells the land's grid has along each side.
 * @param {number} o.spacing Metres between two of its points.
 * @param {number[]} [o.levels] Metres between the points of the rock, from near to far.
 * @param {[number, number]} [o.slopeRange] The slope at which rock begins to show and at which it is bare, rise over run.
 * @param {[number, number]} [o.bedRange] The heights the beds are worked out between, metres.
 * @param {[number, number]} [o.dip] How far the beds slope to x and to z.
 * @param {{ height: number, width: number }} [o.fold] How far they are folded, metres.
 * @param {object} [o.joints] How large the blocks are that the rock is cracked into, metres.
 * @param {object} [o.bands] How thick the hard bands are and how far they stand out, metres.
 * @param {object} [o.gullies] How far apart gullies are and how deep, metres.
 * @returns {object} The field, for `createStrataTiles`.
 */
export function createStrataField({
  seed = 0,
  cells,
  spacing,
  levels = [0.5, 1, 2],
  slopeRange = [0.8, 1.08],
  bedRange = [-80, 460],
  dip = [0, 0],
  fold = { height: 18, width: 240 },
  joints: jointSizes = { blocks: 7.5, blocksSpread: 3, beds: 3.1, chips: 1.25 },
  bands = { thickness: [16, 46], proud: 7 },
  gullies = { spacing: 37, depth: 6 },
}) {
  const stride = cells + 1,
    half = (cells * spacing) / 2;
  const { fbm, vnoise } = createNoise(seed),
    hash2 = createHash(seed);
  let heights, colours;
  function setGround(input) {
    heights = input.heights;
    colours = input.colours;
  }
  let mask = null, // 0..1, how much of a cliff stands here
    smoothedNormals = null, // the terrain normal smoothed over about 12 m, the direction the rock is pushed out
    band = null; // 0..1, the character of the band of cliffs a cell belongs to (relief, colour)
  function makeGrids() {
    mask ??= new Float32Array(stride * stride);
    smoothedNormals ??= new Float32Array(stride * stride * 3);
    band ??= new Float32Array(stride * stride);
  }

  // The beds, bottom to top, and the great bands they are gathered in.
  const beds = createBedProfile({ seed, bedRange, bandThickness: bands.thickness });
  const { bedAt, bandAt, bedProfile, bandProfile } = beds;

  function planCliffShape(input) {
    setGround(input);
    const normals = input.normals;
    makeGrids();
    band.fill(0);
    // Blur the supplied exposure so each band falls away through a soft edge.
    const raw = new Float32Array(stride * stride),
      tmp = new Float32Array(stride * stride);
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) {
        const k = j * stride + i,
          x = i * spacing - half,
          z = j * spacing - half,
          exposure = input.exposure(k, x, z);
        raw[k] = exposure;
      }
    blur(raw, tmp, 1);
    blur(raw, tmp, 1);
    for (let k = 0; k < mask.length; k++) mask[k] = sstep(slopeRange[0], slopeRange[1], raw[k]);
    // bands: neighbouring cliff cells grouped; a speck of a few cells is dropped, and each band gets a character of its own
    const id = new Int32Array(stride * stride).fill(-1),
      stack = [];
    let bands = 0;
    for (let k0 = 0; k0 < mask.length; k0++) {
      if (mask[k0] < 0.5 || id[k0] >= 0) continue;
      const connected = [];
      id[k0] = bands;
      stack.push(k0);
      while (stack.length) {
        const k = stack.pop(),
          i = k % stride,
          j = (k / stride) | 0;
        connected.push(k);
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const column = i + di,
              row = j + dj,
              kk = row * stride + column;
            if (column < 0 || row < 0 || column > cells || row > cells || id[kk] >= 0 || mask[kk] < 0.5) continue;
            id[kk] = bands;
            stack.push(kk);
          }
      }
      const ch = hash2(bands, 0, 532);
      for (const k of connected) band[k] = connected.length < 7 ? -1 : ch;
      bands++;
    }
    for (let k = 0; k < mask.length; k++)
      if (band[k] < 0) {
        band[k] = 0;
        mask[k] *= 0.3;
      } // a speck: a little rock, no cliff
    for (let pass = 0; pass < 3; pass++) {
      // each band's character reaches out over its soft edge
      tmp.set(band);
      for (let j = 1; j < cells; j++)
        for (let i = 1; i < cells; i++) {
          const k = j * stride + i;
          if (mask[k] >= 0.5 || mask[k] === 0) continue;
          let s = 0,
            n = 0;
          for (const kk of [k - 1, k + 1, k - stride, k + stride])
            if (tmp[kk] > 0) {
              s += tmp[kk];
              n++;
            }
          if (n) band[k] = s / n;
        }
    }
    // the smoothed normal
    for (let channel = 0; channel < 3; channel++) {
      for (let k = 0; k < raw.length; k++) raw[k] = normals[k * 3 + channel];
      blur(raw, tmp, 1);
      blur(raw, tmp, 1);
      blur(raw, tmp, 1);
      for (let k = 0; k < raw.length; k++) smoothedNormals[k * 3 + channel] = raw[k];
    }
    for (let k = 0; k < raw.length; k++) {
      const l = Math.hypot(smoothedNormals[k * 3], smoothedNormals[k * 3 + 1], smoothedNormals[k * 3 + 2]) || 1;
      smoothedNormals[k * 3] /= l;
      smoothedNormals[k * 3 + 1] /= l;
      smoothedNormals[k * 3 + 2] /= l;
    }
  }
  function blur(values, scratch, radius) {
    // separable box blur of the specified radius in cells, in place
    for (let pass = 0; pass < 2; pass++) {
      const src = pass ? scratch : values,
        dst = pass ? values : scratch,
        sx = pass ? stride : 1,
        sy = pass ? 1 : stride;
      for (let j = 0; j <= cells; j++)
        for (let i = 0; i <= cells; i++) {
          let s = 0,
            n = 0;
          for (let d = -radius; d <= radius; d++) {
            const ii = i + d;
            if (ii < 0 || ii > cells) continue;
            s += src[j * sy + ii * sx];
            n++;
          }
          dst[j * sy + i * sx] = s / n;
        }
    }
  }

  // Bilinear reads of the grids, and the terrain's own height as its finest mesh draws it (two triangles a cell, split the same way).
  const cell = { i: 0, j: 0, tx: 0, tz: 0 };
  function locate(x, z) {
    let fx = (x + half) / spacing,
      fz = (z + half) / spacing;
    fx = clamp(fx, 0, cells - 1e-4);
    fz = clamp(fz, 0, cells - 1e-4);
    cell.i = fx | 0;
    cell.j = fz | 0;
    cell.tx = fx - cell.i;
    cell.tz = fz - cell.j;
    return cell.j * stride + cell.i;
  }
  function bilerp(grid, cellIndex, components, channel) {
    const { tx, tz } = cell,
      nearLeft = grid[cellIndex * components + channel],
      nearRight = grid[(cellIndex + 1) * components + channel],
      farLeft = grid[(cellIndex + stride) * components + channel],
      farRight = grid[(cellIndex + stride + 1) * components + channel];
    return nearLeft + (nearRight - nearLeft) * tx + (farLeft - nearLeft) * tz + (nearLeft - nearRight - farLeft + farRight) * tx * tz;
  }
  function meshHeight(x, z) {
    const k = locate(x, z),
      { tx, tz } = cell,
      nearLeft = heights[k],
      nearRight = heights[k + 1],
      farLeft = heights[k + stride],
      farRight = heights[k + stride + 1];
    return tx + tz <= 1
      ? nearLeft + (nearRight - nearLeft) * tx + (farLeft - nearLeft) * tz
      : farRight + (farLeft - farRight) * (1 - tx) + (nearRight - farRight) * (1 - tz);
  }
  function cliffMask(x, z) {
    return mask ? bilerp(mask, locate(x, z), 1, 0) : 0;
  }

  // Joints: the nearest fracture-bounded block in a jittered grid of `size` metres. Writes the block's plane offset at (x, z), and the distance
  // to its nearest edge, to `jnt`.
  const jnt = { off: 0, edge: 0, id: 0 };
  function joints(x, z, size, seed, depth) {
    const gx = x / size,
      gz = z / size,
      ix = Math.floor(gx),
      iz = Math.floor(gz);
    let nearestSquared = 1e9,
      secondSquared = 1e9,
      ax = 0,
      az = 0,
      bx = 0,
      bz = 0,
      id = 0;
    for (let rowOffset = -1; rowOffset <= 1; rowOffset++)
      for (let columnOffset = -1; columnOffset <= 1; columnOffset++) {
        const cx = ix + columnOffset,
          cz = iz + rowOffset,
          sx = cx + 0.1 + 0.8 * hash2(cx, cz, seed),
          sz = cz + 0.1 + 0.8 * hash2(cx, cz, seed + 1);
        const distanceSquared = (sx - gx) ** 2 + (sz - gz) ** 2;
        if (distanceSquared < nearestSquared) {
          secondSquared = nearestSquared;
          bx = ax;
          bz = az;
          nearestSquared = distanceSquared;
          ax = sx;
          az = sz;
          id = cx * 7919 + cz;
        } else if (distanceSquared < secondSquared) {
          secondSquared = distanceSquared;
          bx = sx;
          bz = sz;
        }
      }
    const ex = bx - ax,
      ez = bz - az,
      el = Math.hypot(ex, ez) || 1;
    jnt.edge = (((bx + ax) * 0.5 - gx) * ex) / el + (((bz + az) * 0.5 - gz) * ez) / el; // to the bisector between the two nearest seeds
    jnt.edge *= size;
    const h1 = hash2(id, 3, seed + 2),
      h2 = hash2(id, 4, seed + 2) - 0.5,
      h3 = hash2(id, 5, seed + 2) - 0.5;
    jnt.off = depth * (0.35 + 0.65 * h1) + (h2 * (gx - ax) + h3 * (gz - az)) * size * 0.16 * depth;
    jnt.off = Math.max(jnt.off, 0);
    jnt.id = id;
    return jnt;
  }

  // The rock surface at the ground point (x, z) for level of detail `levelIndex`. Writes the position and what the shading needs to `output`:
  // output.p (x, y, z), output.yy (the bedding height), output.bed (its tint 0..1), output.hard, output.cav (how far back in a crevice), output.m (cliff mask).
  function cliffPoint(x, z, levelIndex, output) {
    const k = locate(x, z),
      maskValue = bilerp(mask, k, 1, 0),
      tint = bilerp(band, k, 1, 0);
    let nx = bilerp(smoothedNormals, k, 3, 0),
      ny = bilerp(smoothedNormals, k, 3, 1),
      nz = bilerp(smoothedNormals, k, 3, 2);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const height = meshHeight(x, z),
      gridSpacing = levels[levelIndex];
    const yy = height + dip[0] * x + dip[1] * z + fold.height * (fbm(x / fold.width, z / fold.width, 3, 533) - 0.5); // the beds dip and fold
    const bed = bedAt(yy),
      hard = clamp(bedProfile.hard[bed] + (tint - 0.5) * 0.3, 0, 1),
      bedThickness = bedProfile.thick[bed],
      u = 1 - (bedProfile.top[bed] - yy) / bedThickness;
    // strata: a face then a ledge in each bed, at the angles a bed of this hardness keeps on a slope this steep
    const slope = Math.acos(clamp(ny, 0.05, 1)),
      sinT = Math.max(Math.sin(slope), 0.3);
    const face = lerp(slope + 0.3, 1.62, hard * hard),
      ledge = lerp(slope - 0.15, 0.28, hard);
    const tf = Math.tan(clamp(face - slope, 0.05, 1.45)),
      tl = Math.tan(clamp(slope - ledge, 0.05, 1.3)),
      faceShare = tl / (tf + tl);
    let A = faceShare * (bedThickness / sinT) * tf;
    const cap = lerp(0.3, 2.6, sstep(0.25, 0.8, hard)) * (0.75 + 0.5 * tint);
    if (A > cap) A = cap;
    // Use the actual triangle's rise here. A smoothed normal can miss a near-vertical
    // patch: sampling alternating beds there gives one tooth per grid vertex.
    const upper = cell.tx + cell.tz > 1;
    const dhx = upper ? heights[k + stride + 1] - heights[k + stride] : heights[k + 1] - heights[k];
    const dhz = upper ? heights[k + stride + 1] - heights[k + 1] : heights[k + stride] - heights[k];
    const rise = Math.max((Math.abs(dhx) + Math.abs(dhz)) / spacing, 0.5);
    const sampleRise = gridSpacing * rise,
      resolved = sstep(4, 9, bedThickness / sampleRise);
    const edgeFade = sstep(0, sampleRise * 1.5, bedThickness * Math.min(u, 1 - u));
    const ra = u / faceShare,
      rb = (1 - u) / (1 - faceShare),
      tri = Math.max(0, (ra + rb - Math.sqrt((ra - rb) ** 2 + 0.06)) * 0.5); // the lip of each face worn round
    const strataOut = A * tri * resolved;
    // joints: large blocks through many beds, smaller ones that change from bed to bed, and the chips broken off their faces
    joints(x, z, jointSizes.blocks + jointSizes.blocksSpread * tint, 540, 1.0);
    let jointsOut = jnt.off;
    const e1 = jnt.edge;
    joints(x + bed * 1.7, z - bed * 2.3, jointSizes.beds, 560 + bed, 0.5);
    jointsOut += jnt.off * (levelIndex === 0 ? 1 : levelIndex === 1 ? 0.5 : 0) * resolved * edgeFade;
    const e2 = jnt.edge;
    if (levelIndex === 0) {
      joints(x - bed * 0.7, z + bed * 1.3, jointSizes.chips, 580 + bed, 0.2);
      jointsOut += jnt.off * resolved * edgeFade;
    }
    const groove =
      0.6 * sstep(0.9, 0, e1) * (levelIndex === 2 ? 0 : 1) + 0.3 * sstep(0.45, 0, e2) * (levelIndex === 0 ? 1 : 0) * resolved * edgeFade;
    jointsOut = Math.max(jointsOut - groove, 0);
    // relief: broad buttresses and bays, and creased (not rounded) swells at a few metres
    let reliefOut = 1.0 * fbm(x / 31, z / 31, 3, 520) + 0.5 * vnoise((x + z) / 47, yy / 19, 521);
    if (levelIndex < 2) reliefOut += 0.5 * Math.abs(vnoise((x + z) * 0.13, yy * 0.17, 522) + vnoise((x - z) * 0.13, yy * 0.17, 523) - 1);
    const amp = sstep(0.3, 0.9, maskValue) * (0.8 + 0.4 * tint),
      base = lerp(-1.6, 0.3, sstep(0.12, 0.55, maskValue));
    // Ribs and gullies down the fall line: noise drawn out along the slope, sharp on the crests, for faces turned north or south and
    // for faces turned east or west, mixed by which way this one faces
    const wz = (nz * nz) / (nx * nx + nz * nz + 1e-6),
      ridge = v => 1 - Math.abs(2 * v - 1);
    // The noise is carried sideways and climbs with the beds, so ribs lean, fork and end at a band: evenly spaced, they read as pleats.
    const warp = 22 * (vnoise(x / 63, z / 63, 545) - 0.5),
      climb = yy / 40,
      warpedX = x + warp,
      warpedZ = z + warp;
    const bandIndex = bandAt(yy),
      bandHard = bandProfile.hard[bandIndex],
      bandThickness = bandProfile.thick[bandIndex],
      v = clamp(1 - (bandProfile.top[bandIndex] - yy) / bandThickness, 0, 1);
    let rib =
      lerp(ridge(vnoise(warpedZ / 11, x / 52 + climb, 541)), ridge(vnoise(warpedX / 11, z / 52 + climb, 542)), wz) ** 1.6 *
      (0.5 + 3.2 * vnoise(x / 41, z / 41, 548)) *
      lerp(0.45, 1.2, bandHard);
    if (levelIndex < 2) rib += lerp(ridge(vnoise(z / 4.2, x / 19, 543)), ridge(vnoise(x / 4.2, z / 19, 544)), wz) * 0.55;
    // where the ground is near vertical the grid has few vertices up the face, so blocks and relief are kept low there (no flakes)
    const sheer = lerp(1, 0.3, sstep(0.95, 1.22, slope));
    // the band's wall and bench, pinching out and swelling along the face; never so proud that the bench folds under itself
    const wall = lerp(0.55, 0.8, bandHard),
      proud =
        Math.min(bands.proud, (0.55 * (1 - wall) * bandThickness) / sinT) *
        clamp(0.1 + 1.5 * vnoise(x / 70 + bandIndex * 7.3, z / 70, 549), 0, 1),
      wallRise = v / wall,
      benchFall = (1 - v) / (1 - wall),
      bench = proud * Math.max(0, (wallRise + benchFall - Math.sqrt((wallRise - benchFall) ** 2 + 0.05)) * 0.5);
    // gullies: narrow, far apart and of every depth, wider where the rock is soft
    const course = lerp(ridge(vnoise(warpedZ / gullies.spacing, x / 130, 546)), ridge(vnoise(warpedX / gullies.spacing, z / 130, 546)), wz),
      gully = sstep(lerp(0.68, 0.8, bandHard), 0.99, course) * gullies.depth * sstep(0.2, 0.75, vnoise(x / 90, z / 90, 547));
    // The whole face stands out by half a gully's depth and the cuts stop just over the ground, which would show through a sheet
    // that dipped under it. Both come on slowly from the cliff's edge, or its foot hangs over the scree as a plinth.
    const stand = sstep(0.4, 1, maskValue),
      relief =
        Math.min(strataOut + rib * lerp(0.5, 1, sstep(0.7, 1.1, slope)) + (jointsOut + reliefOut) * sheer, 5) +
        stand * ((bench - gully) * lerp(1, 0.5, sstep(0.95, 1.22, slope)) + gullies.depth * 0.5),
      off = base + amp * (0.5 + 0.5 * (relief + Math.sqrt(relief * relief + 1)));
    output.p[0] = x + nx * off;
    output.p[1] = height + ny * off;
    output.p[2] = z + nz * off;
    output.yy = yy;
    output.bed = lerp(0.5, bedProfile.tint[bed], resolved * edgeFade);
    output.hard = lerp(0.6, hard, resolved * edgeFade);
    output.m = maskValue;
    output.h = height;
    output.cav = clamp(
      (1 - (A > 0 ? strataOut / A : 1)) ** 3 * sstep(0.25, 1.5, A) * 0.8 * resolved * edgeFade +
        groove * 0.9 +
        (0.35 * gully) / gullies.depth,
      0,
      1,
    );
    return output;
  }
  // The baked ground colour at (x, z), in linear light.
  function groundColor(x, z, out) {
    const k = locate(x, z);
    for (let channel = 0; channel < 3; channel++) out[channel] = SRGB2LIN[Math.round(bilerp(colours, k, 3, channel))];
    return out;
  }

  // The plan as plain arrays (copies: a worker that planned keeps its own), and the page taking a plan a worker made as its own.
  const cliffShapePlan = () => ({ mask: mask.slice(), nrm: smoothedNormals.slice(), band: band.slice() });
  function takeCliffShape(plan, input) {
    setGround(input);
    ({ mask, nrm: smoothedNormals, band } = plan); // the worker's copies, the page's own once they have crossed
  }
  return { levels, bedColumn: beds.column, cliffMask, cliffPoint, cliffShapePlan, groundColor, planCliffShape, takeCliffShape };
}
