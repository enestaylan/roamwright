// Photo statistics of a rendered frame and checks against thresholds and a kept baseline, for a guard of a world's look.
// Pure RGBA8 pixel analyzer that runs both inside Chromium (via Function/eval) and in Node tests.
'use strict';

const LOOK_THRESHOLDS = {
  clippedMax: 0.06, // L > 0.985 share above 6% warns of blown highlights
  crushedMax: 0.12, // L < 0.02 share above 12% warns of crushed shadows
  saturationMax: 0.68, // mean saturation above 0.68 warns of oversaturated/garish colour
  contrastMin: 0.09, // luminance std-dev below 0.09 warns of washed-out / fogged-flat frames
};

const LOOK_DRIFT_SLACK = {
  brightness: 0.08,
  contrast: 0.04,
  saturation: 0.1,
  clipped: 0.03,
  crushed: 0.05,
  greenHueSpread: 5.0,
  greenLightSpread: 0.04,
  topBottomDelta: 0.1,
  bottomFlatness: 0.15,
};

// Measures photographic statistics from an sRGB RGBA8 Uint8Array / Uint8ClampedArray of size width * height * 4.
function measureLookStats(rgba, width, height) {
  const totalPixels = width * height;
  if (!totalPixels || rgba.length < totalPixels * 4) {
    throw new Error(`measureLookStats: invalid buffer (${rgba.length} bytes for ${width}x${height})`);
  }

  let sumL = 0,
    sumL2 = 0,
    sumSat = 0,
    clippedCount = 0,
    crushedCount = 0,
    greenCount = 0,
    greenSumHue = 0,
    greenSumHue2 = 0,
    greenSumL = 0,
    greenSumL2 = 0,
    topSumL = 0,
    topCount = 0,
    botSumL = 0,
    botCount = 0,
    botFlatCount = 0,
    botPairCount = 0;

  const topEnd = Math.floor(height / 3),
    botStart = Math.floor((2 * height) / 3),
    prevRowL = new Float32Array(width);

  let idx = 0;
  for (let y = 0; y < height; y++) {
    let prevL = 0;
    const inTop = y < topEnd,
      inBot = y >= botStart;
    for (let x = 0; x < width; x++, idx += 4) {
      const sr = rgba[idx] / 255,
        sg = rgba[idx + 1] / 255,
        sb = rgba[idx + 2] / 255;
      // Rec. 709 perceptual luma over display sRGB channels in [0, 1].
      const lum = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
      sumL += lum;
      sumL2 += lum * lum;
      if (lum > 0.985) clippedCount++;
      if (lum < 0.02) crushedCount++;

      const maxC = sr > sg ? (sr > sb ? sr : sb) : sg > sb ? sg : sb,
        minC = sr < sg ? (sr < sb ? sr : sb) : sg < sb ? sg : sb,
        chroma = maxC - minC,
        // Floor denominator at 0.04 so near-black 8-bit quantization noise does not read as 100% saturated.
        sat = chroma / (maxC > 0.04 ? maxC : 0.04);
      sumSat += sat;

      // Green vegetation/turf pixels (yellow-green crop through cool pine, [55 deg, 165 deg]).
      if (chroma > 0.035 && sat > 0.12 && lum > 0.025 && lum < 0.96) {
        let hue;
        if (maxC === sr) hue = ((((sg - sb) / chroma) % 6) + 6) % 6;
        else if (maxC === sg) hue = (sb - sr) / chroma + 2;
        else hue = (sr - sg) / chroma + 4;
        const hueDeg = hue * 60;
        if (hueDeg >= 55 && hueDeg <= 165) {
          greenCount++;
          greenSumHue += hueDeg;
          greenSumHue2 += hueDeg * hueDeg;
          greenSumL += lum;
          greenSumL2 += lum * lum;
        }
      }

      if (inTop) {
        topSumL += lum;
        topCount++;
      } else if (inBot) {
        botSumL += lum;
        botCount++;
        if (x > 0 && y > botStart) {
          const dx = Math.abs(lum - prevL),
            dy = Math.abs(lum - prevRowL[x]);
          if ((dx > dy ? dx : dy) < 0.004) botFlatCount++;
          botPairCount++;
        }
        prevRowL[x] = lum;
        prevL = lum;
      }
    }
  }

  const brightness = sumL / totalPixels,
    contrast = Math.sqrt(Math.max(0, sumL2 / totalPixels - brightness * brightness)),
    saturation = sumSat / totalPixels,
    clipped = clippedCount / totalPixels,
    crushed = crushedCount / totalPixels,
    greenShare = greenCount / totalPixels,
    greenMeanHue = greenCount >= 32 ? greenSumHue / greenCount : 0,
    greenHueSpread = greenCount >= 32 ? Math.sqrt(Math.max(0, greenSumHue2 / greenCount - greenMeanHue * greenMeanHue)) : 0,
    greenMeanL = greenCount >= 32 ? greenSumL / greenCount : 0,
    greenLightSpread = greenCount >= 32 ? Math.sqrt(Math.max(0, greenSumL2 / greenCount - greenMeanL * greenMeanL)) : 0,
    topThirdLum = topCount ? topSumL / topCount : 0,
    bottomThirdLum = botCount ? botSumL / botCount : 0,
    topBottomDelta = topThirdLum - bottomThirdLum,
    bottomFlatness = botPairCount ? botFlatCount / botPairCount : 0;

  const round4 = v => +v.toFixed(4);
  return {
    brightness: round4(brightness),
    contrast: round4(contrast),
    saturation: round4(saturation),
    clipped: round4(clipped),
    crushed: round4(crushed),
    greenShare: round4(greenShare),
    greenHueSpread: +greenHueSpread.toFixed(2),
    greenLightSpread: round4(greenLightSpread),
    topThirdLum: round4(topThirdLum),
    bottomThirdLum: round4(bottomThirdLum),
    topBottomDelta: round4(topBottomDelta),
    bottomFlatness: round4(bottomFlatness),
  };
}

function evaluateThresholds(stats, thresholds = LOOK_THRESHOLDS) {
  const warnings = [];
  if (stats.clipped > thresholds.clippedMax) {
    warnings.push(`clipped ${(stats.clipped * 100).toFixed(1)}% > ${(thresholds.clippedMax * 100).toFixed(0)}%`);
  }
  if (stats.crushed > thresholds.crushedMax) {
    warnings.push(`crushed ${(stats.crushed * 100).toFixed(1)}% > ${(thresholds.crushedMax * 100).toFixed(0)}%`);
  }
  if (stats.saturation > thresholds.saturationMax) {
    warnings.push(`saturation ${stats.saturation.toFixed(3)} > ${thresholds.saturationMax}`);
  }
  if (stats.contrast < thresholds.contrastMin) {
    warnings.push(`contrast ${stats.contrast.toFixed(3)} < ${thresholds.contrastMin}`);
  }
  return warnings;
}

function compareViewStats(nowStats, baseStats, slack = LOOK_DRIFT_SLACK) {
  const drifts = [];
  if (!baseStats) return drifts;
  for (const [metric, limit] of Object.entries(slack)) {
    const isVal = nowStats[metric],
      wasVal = baseStats[metric];
    if (typeof isVal !== 'number' || typeof wasVal !== 'number') continue;
    const delta = isVal - wasVal;
    if (Math.abs(delta) > limit) {
      drifts.push({
        metric,
        was: wasVal,
        is: isVal,
        delta: +delta.toFixed(4),
      });
    }
  }
  return drifts;
}

module.exports = {
  LOOK_DRIFT_SLACK,
  LOOK_THRESHOLDS,
  compareViewStats,
  evaluateThresholds,
  measureLookStats,
  measureLookStatsSource: measureLookStats.toString(),
};
