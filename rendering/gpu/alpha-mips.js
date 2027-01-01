/**
 * Coverage-preserving alpha mipmap generation and transparent-border colour dilation for foliage and cutout atlases.
 *
 * ```js
 * const leaf = new Uint8Array(4 * 4 * 4).fill(255);
 * const sizes = buildCoveragePreservingMipmaps(leaf, 4, 4); // 4, 2 and 1 texels wide
 * ```
 *
 * @level matter
 * @need leaves and grass that do not grow thin far away
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { letGo } from '../../math/numbers/array-room.js';

const BYTE_SCALE = 255;
const BINARY_SEARCH_STEPS = 22;

/**
 * Measures the fraction of texels whose normalized alpha meets or exceeds `referenceThreshold`.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgbaData Packed RGBA8 texels (`width * height * 4` bytes).
 * @param {number} [referenceThreshold=0.5] Normalized alpha cutoff in `[0, 1]`.
 * @param {object} [region] Optional sub-rectangle `{ x, y, width, height, stride }` within an atlas.
 * @param {number} region.x Left texel coordinate of the sub-rectangle.
 * @param {number} region.y Top texel coordinate of the sub-rectangle.
 * @param {number} region.width Width of the sub-rectangle in texels.
 * @param {number} region.height Height of the sub-rectangle in texels.
 * @param {number} region.stride Full row width of `rgbaData` in texels.
 * @returns {number} Opaque texel share in `[0, 1]`.
 */
export function measureAlphaCoverage(rgbaData, referenceThreshold = 0.5, region) {
  const cutoffByte = referenceThreshold * BYTE_SCALE;
  if (!region) {
    const texelCount = rgbaData.length >>> 2;
    if (!texelCount) return 0;
    let opaqueCount = 0;
    for (let offset = 3; offset < rgbaData.length; offset += 4) {
      if (rgbaData[offset] >= cutoffByte) opaqueCount++;
    }
    return opaqueCount / texelCount;
  }
  const { x: rx, y: ry, width: width, height: height, stride } = region;
  const texelCount = width * height;
  if (!texelCount) return 0;
  let opaqueCount = 0;
  for (let row = 0; row < height; row++) {
    let offset = ((ry + row) * stride + rx) * 4 + 3;
    for (let col = 0; col < width; col++, offset += 4) {
      if (rgbaData[offset] >= cutoffByte) opaqueCount++;
    }
  }
  return opaqueCount / texelCount;
}

/**
 * Dilates opaque RGB texel colours outward into neighbouring transparent border texels without modifying alpha,
 * clamped to atlas tile boundaries so dark background fringes or neighbouring tiles never bleed under bilinear filtering.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgbaData Source RGBA8 image (`width * height * 4` bytes).
 * @param {number} width Image width in texels.
 * @param {number} height Image height in texels.
 * @param {object} [options]
 * @param {number} [options.passes=4] Number of 1-texel outward dilation rings to propagate.
 * @param {number} [options.alphaFloor=2] Alpha byte value at or below which a texel's RGB is replaced by dilated neighbours.
 * @param {number} [options.tileWidth=width] Atlas tile width in texels so dilation never crosses tile seams.
 * @param {number} [options.tileHeight=height] Atlas tile height in texels so dilation never crosses tile seams.
 * @returns {Uint8Array} New RGBA8 buffer with dilated border RGB and original alpha values.
 */
export function dilateRgbaBorders(rgbaData, width, height, options = {}) {
  const passes = Math.max(0, options.passes ?? 4),
    alphaFloor = options.alphaFloor ?? 2,
    tileWidth = Math.max(1, Math.min(width, options.tileWidth ?? width)),
    tileHeight = Math.max(1, Math.min(height, options.tileHeight ?? height)),
    texelCount = width * height,
    current = new Uint8Array(rgbaData);
  if (!passes || texelCount <= 1) return current;

  const next = new Uint8Array(current),
    validCurrent = new Uint8Array(texelCount),
    validNext = new Uint8Array(texelCount);
  for (let index = 0; index < texelCount; index++) {
    validCurrent[index] = current[index * 4 + 3] > alphaFloor ? 1 : 0;
  }

  for (let pass = 0; pass < passes; pass++) {
    validNext.set(validCurrent);
    let filledAny = false;
    for (let y = 0; y < height; y++) {
      const tileY0 = Math.floor(y / tileHeight) * tileHeight,
        tileY1 = Math.min(height, tileY0 + tileHeight);
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        if (validCurrent[index]) continue;
        const tileX0 = Math.floor(x / tileWidth) * tileWidth,
          tileX1 = Math.min(width, tileX0 + tileWidth);
        let sumR = 0,
          sumG = 0,
          sumB = 0,
          sumWeight = 0;
        for (let ny = Math.max(tileY0, y - 1); ny < Math.min(tileY1, y + 2); ny++) {
          for (let nx = Math.max(tileX0, x - 1); nx < Math.min(tileX1, x + 2); nx++) {
            if (nx === x && ny === y) continue;
            const neighborIndex = ny * width + nx;
            if (!validCurrent[neighborIndex]) continue;
            const neighborOffset = neighborIndex * 4,
              cardinalWeight = nx === x || ny === y ? 2 : 1,
              alphaWeight = Math.max(1, current[neighborOffset + 3]),
              weight = cardinalWeight * alphaWeight;
            sumR += current[neighborOffset] * weight;
            sumG += current[neighborOffset + 1] * weight;
            sumB += current[neighborOffset + 2] * weight;
            sumWeight += weight;
          }
        }
        if (sumWeight > 0) {
          const offset = index * 4;
          next[offset] = Math.round(sumR / sumWeight);
          next[offset + 1] = Math.round(sumG / sumWeight);
          next[offset + 2] = Math.round(sumB / sumWeight);
          validNext[index] = 1;
          filledAny = true;
        }
      }
    }
    if (!filledAny) break;
    current.set(next);
    validCurrent.set(validNext);
  }
  letGo(next, validCurrent, validNext);
  return current;
}

// Finds an alpha multiplier in [minScale, maxScale] whose quantized byte coverage matches `targetCoverage`.
function solveCoverageAlphaScale(rawAlpha, stride, rx, ry, width, height, referenceThreshold, targetCoverage, maxAlphaScale) {
  const texelCount = width * height;
  if (!texelCount || targetCoverage <= 0) return 1;
  const cutoffByte = referenceThreshold * BYTE_SCALE,
    targetOpaqueCount = Math.max(1, Math.min(texelCount, Math.round(targetCoverage * texelCount)));

  let maxRaw = 0;
  for (let row = 0; row < height; row++) {
    let index = (ry + row) * stride + rx;
    for (let col = 0; col < width; col++, index++) {
      if (rawAlpha[index] > maxRaw) maxRaw = rawAlpha[index];
    }
  }
  if (maxRaw <= 1e-6) return 1;

  const countAtScale = scale => {
    let count = 0;
    for (let row = 0; row < height; row++) {
      let index = (ry + row) * stride + rx;
      for (let col = 0; col < width; col++, index++) {
        const byteAlpha = Math.min(BYTE_SCALE, Math.round(rawAlpha[index] * scale * BYTE_SCALE));
        if (byteAlpha >= cutoffByte) count++;
      }
    }
    return count;
  };

  if (countAtScale(1) === targetOpaqueCount) return 1;

  let low = 0.2,
    high = maxAlphaScale,
    bestScale = 1,
    bestError = Math.abs(countAtScale(1) - targetOpaqueCount);
  for (let step = 0; step < BINARY_SEARCH_STEPS; step++) {
    const mid = (low + high) * 0.5,
      count = countAtScale(mid),
      error = Math.abs(count - targetOpaqueCount);
    if (error < bestError || (error === bestError && Math.abs(mid - 1) < Math.abs(bestScale - 1))) {
      bestError = error;
      bestScale = mid;
    }
    if (count < targetOpaqueCount) low = mid;
    else high = mid;
  }
  return bestScale;
}

/**
 * Builds a complete RGBA8 mipmap chain (`mip 0` down to `1x1`) for cutout or alpha-to-coverage foliage textures.
 * Transparent border texels receive dilated leaf RGB so dark fringes never bleed, and each mip level rescales alpha
 * so the share of texels above `referenceThreshold` matches mip 0's opaque coverage instead of thinning out at distance.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgbaData Source mip 0 RGBA8 buffer (`width * height * 4` bytes).
 * @param {number} width Mip 0 width in texels.
 * @param {number} height Mip 0 height in texels.
 * @param {object} [options]
 * @param {number} [options.referenceThreshold=0.5] Alpha cutoff in `(0, 1)` whose coverage is preserved across mips.
 * @param {number} [options.dilatePasses=4] Number of RGB border dilation passes on mip 0.
 * @param {number} [options.alphaFloor=2] Alpha byte threshold below which RGB is dilated from opaque neighbours.
 * @param {number} [options.maxAlphaScale=6] Upper bound on per-mip alpha boost.
 * @param {number} [options.tileWidth=width] Optional atlas tile width in texels for per-tile dilation and coverage matching.
 * @param {number} [options.tileHeight=height] Optional atlas tile height in texels for per-tile dilation and coverage matching.
 * @returns {Array<{ data: Uint8Array, width: number, height: number }>} Full mip chain ready for `DataTexture.mipmaps`.
 */
export const buildCoveragePreservingMipmaps = (rgbaData, width, height, options = {}) =>
  atOnce(coverageMipmapWork(rgbaData, width, height, options));

/**
 * The same as work in steps (runtime/frames/in-steps.js), one for each size.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgbaData The largest size, RGBA8.
 * @param {number} width Its texels from left to right. @param {number} height From top to bottom.
 * @param {object} [options] As `buildCoveragePreservingMipmaps`.
 * @returns {Generator<unknown, Array<{ data: Uint8Array, width: number, height: number }>>} For `overFrames`.
 */
export function* coverageMipmapWork(rgbaData, width, height, options = {}) {
  if (width < 1 || height < 1 || rgbaData.length < width * height * 4) {
    throw new RangeError(`Invalid RGBA buffer (${rgbaData.length} bytes for ${width}x${height})`);
  }
  const referenceThreshold = Math.min(0.98, Math.max(0.02, options.referenceThreshold ?? 0.5)),
    dilatePasses = options.dilatePasses ?? 4,
    alphaFloor = options.alphaFloor ?? 2,
    maxAlphaScale = Math.max(1, options.maxAlphaScale ?? 6),
    baseTileW = Math.max(1, Math.min(width, options.tileWidth ?? width)),
    baseTileH = Math.max(1, Math.min(height, options.tileHeight ?? height));

  const mip0 = dilateRgbaBorders(rgbaData, width, height, {
    passes: dilatePasses,
    alphaFloor,
    tileWidth: baseTileW,
    tileHeight: baseTileH,
  });

  const tileCols = Math.max(1, Math.floor(width / baseTileW)),
    tileRows = Math.max(1, Math.floor(height / baseTileH)),
    tileTargetCoverage = new Float32Array(tileCols * tileRows),
    tileLastScale = new Float32Array(tileCols * tileRows).fill(1);
  for (let ty = 0; ty < tileRows; ty++) {
    for (let tx = 0; tx < tileCols; tx++) {
      tileTargetCoverage[ty * tileCols + tx] = measureAlphaCoverage(mip0, referenceThreshold, {
        x: tx * baseTileW,
        y: ty * baseTileH,
        width: tx === tileCols - 1 ? width - tx * baseTileW : baseTileW,
        height: ty === tileRows - 1 ? height - ty * baseTileH : baseTileH,
        stride: width,
      });
    }
  }
  const globalTargetCoverage = measureAlphaCoverage(mip0, referenceThreshold);
  let globalLastScale = 1;

  const mipmaps = [{ data: mip0, width, height }];
  let prevData = mip0,
    prevW = width,
    prevH = height,
    currTileW = baseTileW,
    currTileH = baseTileH;

  while (prevW > 1 || prevH > 1) {
    yield;
    const nextW = Math.max(1, prevW >>> 1),
      nextH = Math.max(1, prevH >>> 1),
      nextTileW = Math.max(1, currTileW >>> 1),
      nextTileH = Math.max(1, currTileH >>> 1),
      rawAlpha = new Float32Array(nextW * nextH),
      draftData = new Uint8Array(nextW * nextH * 4);

    for (let y = 0; y < nextH; y++) {
      const sy0 = Math.min(prevH - 1, y * 2),
        sy1 = Math.min(prevH - 1, y * 2 + 1);
      // Keep box-filter taps inside the same atlas tile while tiles are at least two texels across.
      const tileTop = currTileH >= 2 ? Math.floor(sy0 / currTileH) * currTileH : 0,
        tileBottom = currTileH >= 2 ? Math.min(prevH - 1, tileTop + currTileH - 1) : prevH - 1,
        cy0 = Math.min(tileBottom, Math.max(tileTop, sy0)),
        cy1 = Math.min(tileBottom, Math.max(tileTop, sy1));

      for (let x = 0; x < nextW; x++) {
        const sx0 = Math.min(prevW - 1, x * 2),
          sx1 = Math.min(prevW - 1, x * 2 + 1),
          tileLeft = currTileW >= 2 ? Math.floor(sx0 / currTileW) * currTileW : 0,
          tileRight = currTileW >= 2 ? Math.min(prevW - 1, tileLeft + currTileW - 1) : prevW - 1,
          cx0 = Math.min(tileRight, Math.max(tileLeft, sx0)),
          cx1 = Math.min(tileRight, Math.max(tileLeft, sx1));

        const p00 = (cy0 * prevW + cx0) * 4,
          p10 = (cy0 * prevW + cx1) * 4,
          p01 = (cy1 * prevW + cx0) * 4,
          p11 = (cy1 * prevW + cx1) * 4;
        const a00 = prevData[p00 + 3],
          a10 = prevData[p10 + 3],
          a01 = prevData[p01 + 3],
          a11 = prevData[p11 + 3],
          alphaSum = a00 + a10 + a01 + a11;

        const outIndex = y * nextW + x,
          outOffset = outIndex * 4;
        if (alphaSum > 0) {
          draftData[outOffset] = Math.round(
            (prevData[p00] * a00 + prevData[p10] * a10 + prevData[p01] * a01 + prevData[p11] * a11) / alphaSum,
          );
          draftData[outOffset + 1] = Math.round(
            (prevData[p00 + 1] * a00 + prevData[p10 + 1] * a10 + prevData[p01 + 1] * a01 + prevData[p11 + 1] * a11) / alphaSum,
          );
          draftData[outOffset + 2] = Math.round(
            (prevData[p00 + 2] * a00 + prevData[p10 + 2] * a10 + prevData[p01 + 2] * a01 + prevData[p11 + 2] * a11) / alphaSum,
          );
        } else {
          draftData[outOffset] = (prevData[p00] + prevData[p10] + prevData[p01] + prevData[p11] + 2) >>> 2;
          draftData[outOffset + 1] = (prevData[p00 + 1] + prevData[p10 + 1] + prevData[p01 + 1] + prevData[p11 + 1] + 2) >>> 2;
          draftData[outOffset + 2] = (prevData[p00 + 2] + prevData[p10 + 2] + prevData[p01 + 2] + prevData[p11 + 2] + 2) >>> 2;
        }
        rawAlpha[outIndex] = alphaSum / (4 * BYTE_SCALE);
      }
    }

    if (nextTileW >= 2 && nextTileH >= 2 && (tileCols > 1 || tileRows > 1)) {
      for (let ty = 0; ty < tileRows; ty++) {
        const ry = ty * nextTileH,
          height = ty === tileRows - 1 ? nextH - ry : nextTileH;
        for (let tx = 0; tx < tileCols; tx++) {
          const rx = tx * nextTileW,
            width = tx === tileCols - 1 ? nextW - rx : nextTileW,
            tileIdx = ty * tileCols + tx,
            target = tileTargetCoverage[tileIdx];
          const scale =
            width * height >= 4
              ? solveCoverageAlphaScale(rawAlpha, nextW, rx, ry, width, height, referenceThreshold, target, maxAlphaScale)
              : tileLastScale[tileIdx];
          tileLastScale[tileIdx] = scale;
          for (let row = 0; row < height; row++) {
            let idx = (ry + row) * nextW + rx;
            for (let col = 0; col < width; col++, idx++) {
              draftData[idx * 4 + 3] = Math.min(BYTE_SCALE, Math.round(rawAlpha[idx] * scale * BYTE_SCALE));
            }
          }
        }
      }
    } else {
      const texelCount = nextW * nextH;
      const scale =
        texelCount >= 4
          ? solveCoverageAlphaScale(rawAlpha, nextW, 0, 0, nextW, nextH, referenceThreshold, globalTargetCoverage, maxAlphaScale)
          : globalLastScale;
      globalLastScale = scale;
      for (let idx = 0; idx < texelCount; idx++) {
        draftData[idx * 4 + 3] = Math.min(BYTE_SCALE, Math.round(rawAlpha[idx] * scale * BYTE_SCALE));
      }
    }

    const nextData =
      nextW > 1 || nextH > 1
        ? dilateRgbaBorders(draftData, nextW, nextH, {
            passes: 1,
            alphaFloor,
            tileWidth: nextTileW,
            tileHeight: nextTileH,
          })
        : draftData;

    mipmaps.push({ data: nextData, width: nextW, height: nextH });
    prevData = nextData;
    prevW = nextW;
    prevH = nextH;
    currTileW = nextTileW;
    currTileH = nextTileH;
  }

  return mipmaps;
}
