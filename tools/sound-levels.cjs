/**
 * How loud the engine's voices and beds are, each rendered alone and without a world, from its source modules with no build. For each it tells
 * the loudest 400 ms (LUFS, ITU-R BS.1770 weighting; the ear tells steps of about 1), the highest sample (dBFS, 0 is where it clips) and how
 * long it is heard over -60 LUFS. A voice is random: the figures are the middle and the loudest of its takes.
 *
 *   const { runSoundLevels } = require('roamwright/tools/sound-levels.cjs');
 *   await runSoundLevels(driver, { sounds: [{ voice: 'low', strength: 2.2, metres: 60 }, { bed: 'wind', level: 0.03 }] });
 * @module
 */
'use strict';

/** Runs in the page: one sound rendered `takes` times, each `{ loudest, peak, heard }`, with the engine's modules at `modules`. */
async function renderTakes({ sound, takes, modules }) {
  const { createSoundscape } = await import(modules + 'runtime/sound/soundscape.js');
  const RATE = 48000,
    SECONDS = 6,
    BLOCK = RATE * 0.1; // the 400 ms windows step by this
  // the weighting's two filters at 48 kHz (BS.1770-5, tables 1 and 2)
  const WEIGHTING = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ];
  const weigh = samples =>
    WEIGHTING.reduce((input, [b0, b1, b2, a1, a2]) => {
      const output = new Float64Array(input.length);
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      for (let i = 0; i < input.length; i++) {
        output[i] = b0 * input[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = input[i];
        y2 = y1;
        y1 = output[i];
      }
      return output;
    }, samples);
  const results = [];
  for (let take = 0; take < takes; take++) {
    const context = new OfflineAudioContext(2, RATE * SECONDS, RATE);
    Object.defineProperty(context, 'state', { value: 'running' }); // a soundscape sounds only in a running context
    const scape = createSoundscape({
      host: {
        AudioContext: function () {
          return context;
        },
      },
    });
    scape.mute(false);
    if (sound.bed) scape.beds[sound.bed].gain.gain.value = sound.level;
    else scape.placed(0, 0, -(sound.metres ?? 1), () => scape[sound.voice](sound.strength ?? 1));
    const buffer = await context.startRendering(),
      channels = [buffer.getChannelData(0), buffer.getChannelData(1)],
      energy = new Float64Array(Math.floor(buffer.length / BLOCK));
    let peak = 0;
    for (const channel of channels) {
      for (const sample of channel) peak = Math.max(peak, Math.abs(sample));
      weigh(channel).forEach((sample, i) => (energy[Math.floor(i / BLOCK)] += (sample * sample) / BLOCK));
    }
    const windows = Array.from(energy.slice(3), (_, i) => (energy[i] + energy[i + 1] + energy[i + 2] + energy[i + 3]) / 4),
      loudness = windows.map(power => -0.691 + 10 * Math.log10(power + 1e-12));
    results.push({
      loudest: Math.max(...loudness),
      peak: 20 * Math.log10(peak + 1e-9),
      heard: loudness.filter(level => level > -60).length / 10,
    });
  }
  return results;
}

/** The takes of a sound as the figures told of it: the middle and the loudest of them, the highest sample, the longest heard. */
function levelsOf(takes) {
  const sorted = takes.map(take => take.loudest).sort((a, b) => a - b);
  return {
    middle: sorted[sorted.length >> 1],
    loudest: sorted.at(-1),
    peak: Math.max(...takes.map(take => take.peak)),
    heard: Math.max(...takes.map(take => take.heard)),
  };
}

/**
 * Prints a line for each sound.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {Array<{ voice?: string, strength?: number, metres?: number, bed?: string, level?: number, name?: string }>} [options.sounds=[]] A voice of
 *   `createSoundscape`, how strong and from how far, or a bed and its level.
 * @param {number} [options.takes=6]
 * @param {string} [options.modules='node_modules/roamwright/'] Where the engine's modules lie, from the address the driver opens.
 * @param {string} [options.page=''] A page of the same server to stand on; what it shows does not matter.
 * @returns {Promise<Array<{ middle: number, loudest: number, peak: number, heard: number }>>}
 */
async function runSoundLevels(driver, { sounds = [], takes = 6, modules = 'node_modules/roamwright/', page: stand = '' } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    page = await browser.newPage(),
    told = [];
  page.on('pageerror', error => console.log('PAGE ERROR', error.message.slice(0, 400)));
  try {
    await page.goto(new URL(stand, driver.BASE).href).catch(() => {});
    console.log('  LUFS middle  loudest   peak dBFS   heard s');
    for (const sound of sounds) {
      const levels = levelsOf(await page.evaluate(renderTakes, { sound, takes, modules: new URL(modules, driver.BASE).href })),
        cells = Object.values(levels).map(value => value.toFixed(1).padStart(10));
      console.log(cells.join(''), ' ', sound.name ?? JSON.stringify(sound));
      told.push(levels);
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  return told;
}

module.exports = { levelsOf, runSoundLevels };
