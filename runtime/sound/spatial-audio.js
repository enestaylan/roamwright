/**
 * The pieces of sound in a world that do not depend on what is heard: a loop of noise to cut beds and voices from, a panner that
 * places a sound in the world, and the listener carried with the camera. `soundscape.js` builds a world's sound from them.
 *
 * @level matter
 * @module
 */

/**
 * Makes the noise every bed and voice is cut from, its end blended into its start so it loops unheard: pink (Kellet's filter, as
 * much in each octave, normalised to `peak`) for wind and air, or brown (a leaky sum, with a little white) for water,
 * crowds and rain.
 * @param {BaseAudioContext} audioContext
 * @param {object} [options]
 * @param {boolean} [options.pink=false]
 * @param {number} [options.seconds=8] Its length: long, so its loop is not heard.
 * @param {number} [options.crossfade=0.25] Seconds of its end blended into its start; a loop should end that long before its end.
 * @param {number} [options.peak=0.9] Target peak amplitude for pink noise normalisation.
 * @param {() => number} [options.random=Math.random]
 * @returns {AudioBuffer} One channel at the context's rate.
 */
export function createNoiseLoop(
  audioContext,
  { pink = false, seconds = 8, crossfade = 0.25, peak: targetPeak = 0.9, random = Math.random } = {},
) {
  const n = Math.floor(audioContext.sampleRate * seconds),
    seam = Math.min(n, Math.floor(audioContext.sampleRate * crossfade)),
    buffer = audioContext.createBuffer(1, n, audioContext.sampleRate),
    samples = buffer.getChannelData(0);
  let low = 0,
    b1 = 0,
    b2 = 0,
    peak = 0;
  for (let i = 0; i < n; i++) {
    const white = random() * 2 - 1;
    if (pink) {
      low = 0.99765 * low + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      samples[i] = low + b1 + b2 + white * 0.1848;
    } else {
      low = (low + 0.03 * white) / 1.03;
      samples[i] = low * 3.2 + white * 0.05;
    }
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < seam; i++) {
    const k = i / seam;
    samples[i] = samples[i] * k + samples[n - seam + i] * (1 - k);
  }
  if (pink && peak > 0) for (let i = 0; i < n; i++) samples[i] *= targetPeak / peak;
  return buffer;
}

/**
 * Makes a panner that places a sound at (x, y, z) in the world: heard from that side and at full level within
 * `referenceDistance`, falling off past it according to `distanceModel`. Connect it to the output and the sound to it.
 * @param {BaseAudioContext} audioContext
 * @param {number} x Metres.
 * @param {number} y Metres.
 * @param {number} z Metres.
 * @param {{ referenceDistance?: number, panningModel?: string, distanceModel?: string, rolloffFactor?: number, maxDistance?: number }} [options]
 *   The panner's own settings; distances in metres, `referenceDistance` 10 when not given.
 * @returns {PannerNode}
 */
export function createSpatialPanner(audioContext, x, y, z, options = {}) {
  const pan = audioContext.createPanner();
  pan.panningModel = options.panningModel ?? 'equalpower';
  pan.distanceModel = options.distanceModel ?? 'inverse';
  pan.refDistance = options.referenceDistance ?? 10;
  if (options.rolloffFactor !== undefined) pan.rolloffFactor = options.rolloffFactor;
  if (options.maxDistance !== undefined) pan.maxDistance = options.maxDistance;
  if (pan.positionX) {
    pan.positionX.value = x;
    pan.positionY.value = y;
    pan.positionZ.value = z;
  } else pan.setPosition(x, y, z);
  return pan;
}

/**
 * Places the ears where a camera stands and turns them as it looks, from its world matrix (its 16 numbers in column order): it
 * looks down its own −z and its up is its +y.
 * @param {AudioListener} listener
 * @param {ArrayLike<number>} elements The matrix's elements.
 */
export function placeListenerAt(listener, elements) {
  if (!listener.positionX) return; // a browser without the listener's parameters hears every sound where it stands
  listener.positionX.value = elements[12];
  listener.positionY.value = elements[13];
  listener.positionZ.value = elements[14];
  listener.forwardX.value = -elements[8];
  listener.forwardY.value = -elements[9];
  listener.forwardZ.value = -elements[10];
  listener.upX.value = elements[4];
  listener.upY.value = elements[5];
  listener.upZ.value = elements[6];
}

/**
 * Places the ears by a matrix that holds its numbers in `elements` (a Three.js `Matrix4`), as `placeListenerAt`.
 * @param {AudioListener} listener
 * @param {{ elements: ArrayLike<number> }} matrix
 */
export function placeListener(listener, matrix) {
  placeListenerAt(listener, matrix.elements);
}
