// What a picture loses to the eye when the world is drawn with less: two pictures of one moment, compared as they are seen.
//
// Runs in the page (`installLoss` is handed over whole), on the canvas itself, so no picture has to be sent:
// - both are brought to the size they are seen at, so what is finer than the screen shows counts for nothing;
// - the difference of each pixel is taken in a space even to the eye (OKLab), with what is lost of the grain (a pixel against its
//   surroundings) counted beside what is changed in tone;
// - faces, people near and the middle of the picture weigh more than the far and the edge;
// - flicker is the difference of the differences: how otherwise a pixel changes from one frame to the next as the lens turns.
'use strict';

/** How much a part of the picture counts, beside 1 for the rest. */
const WEIGHTS = { face: 12, person: 4, middle: 0.5 };
/** What a unit of each kind of loss counts. */
const KINDS = { tone: 1, grain: 1.5, flicker: 3 };

function installLoss({ debug, seen, weights, kinds }) {
  const app = window[debug],
    canvas = app.renderer.domElement;
  const LEAST_PERSON = 12, // pixels tall: a smaller one is part of the crowd's grain
    LEAST_FACE = 6,
    WHOLE_FACE = 40; // from here on a face counts whole
  let width = 0,
    height = 0,
    screen,
    pen;
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  function size() {
    width = seen;
    height = Math.round((seen * canvas.height) / canvas.width);
    screen = new OffscreenCanvas(width, height);
    pen = screen.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'high';
  }
  // The picture as it stands, light and colour, in OKLab.
  function take() {
    if (!screen) size();
    pen.drawImage(canvas, 0, 0, width, height);
    const from = pen.getImageData(0, 0, width, height).data,
      to = new Float32Array(width * height * 3);
    for (let i = 0, o = 0; i < from.length; i += 4, o += 3) {
      const r = linear[from[i]],
        g = linear[from[i + 1]],
        b = linear[from[i + 2]],
        l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
        m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
        s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      to[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
      to[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
      to[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    }
    return to;
  }
  // The light alone, each pixel less the mean of the 9 x 9 about it.
  function grain(picture) {
    const light = new Float32Array(width * height),
      sums = new Float64Array((width + 1) * (height + 1)),
      REACH = 4;
    for (let y = 0; y < height; y++)
      for (let x = 0, row = 0; x < width; x++) {
        row += picture[(y * width + x) * 3];
        sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
      }
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - REACH),
          x1 = Math.min(width, x + REACH + 1),
          y0 = Math.max(0, y - REACH),
          y1 = Math.min(height, y + REACH + 1),
          mean =
            (sums[y1 * (width + 1) + x1] - sums[y0 * (width + 1) + x1] - sums[y1 * (width + 1) + x0] + sums[y0 * (width + 1) + x0]) /
            ((x1 - x0) * (y1 - y0));
        light[y * width + x] = picture[(y * width + x) * 3] - mean;
      }
    return light;
  }
  // Where the people of the view stand in the picture: `near`, each `{ x, y, z, height }` in metres, the feet's place.
  function mask(near) {
    if (!screen) size();
    const out = new Float32Array(width * height),
      camera = app.camera,
      tall = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    let faces = 0,
      people = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const dx = (x / width) * 2 - 1,
          dy = (y / height) * 2 - 1;
        out[y * width + x] = 1 + weights.middle * Math.exp(-2 * (dx * dx + dy * dy));
      }
    const fill = (at, wide, high, weight) => {
      const x = ((at.x + 1) / 2) * width,
        y = ((1 - at.y) / 2) * height;
      for (let j = Math.max(0, Math.round(y - high / 2)); j < Math.min(height, y + high / 2); j++)
        for (let i = Math.max(0, Math.round(x - wide / 2)); i < Math.min(width, x + wide / 2); i++)
          out[j * width + i] = Math.max(out[j * width + i], weight);
    };
    for (const one of near) {
      const at = camera.position
        .clone()
        .set(one.x, one.y + one.height * 0.5, one.z)
        .project(camera);
      if (at.z > 1 || Math.abs(at.x) > 1.1 || Math.abs(at.y) > 1.1) continue;
      const far = Math.hypot(camera.position.x - one.x, camera.position.y - one.y - one.height, camera.position.z - one.z),
        high = (tall * one.height) / far;
      if (high < LEAST_PERSON) continue;
      people++;
      fill(at, high * 0.4, high, 1 + weights.person * Math.min(1, high / (height * 0.25)));
      const head = high * 0.16;
      if (head < LEAST_FACE) continue;
      faces++;
      at.set(one.x, one.y + one.height * 0.93, one.z).project(camera);
      fill(at, head, head * 1.2, 1 + weights.face * Math.min(1, head / WHOLE_FACE));
    }
    return { weight: out, faces, people };
  }
  // Root of the weighed mean square, in hundredths: a loss of 1 is hardly seen, of 5 at a glance.
  const mean = (at, weight) => {
    let sum = 0,
      of = 0;
    for (let i = 0; i < weight.length; i++) {
      sum += at(i) * weight[i];
      of += weight[i];
    }
    return 100 * Math.sqrt(sum / of);
  };
  /** Compares two films of the same moments, `less` with `full`, each a list of pictures of `take`. */
  function compare(full, less, weight) {
    const [a] = full,
      [b] = less,
      ga = grain(a),
      gb = grain(b),
      tone = mean(i => (a[i * 3] - b[i * 3]) ** 2 + (a[i * 3 + 1] - b[i * 3 + 1]) ** 2 + (a[i * 3 + 2] - b[i * 3 + 2]) ** 2, weight),
      lost = mean(i => (Math.abs(ga[i]) - Math.abs(gb[i])) ** 2, weight);
    let flicker = 0;
    for (let f = 1; f < full.length; f++) {
      const a0 = full[f - 1],
        a1 = full[f],
        b0 = less[f - 1],
        b1 = less[f];
      flicker += mean(i => (a1[i * 3] - a0[i * 3] - b1[i * 3] + b0[i * 3]) ** 2, weight);
    }
    flicker /= Math.max(1, full.length - 1);
    return { tone, grain: lost, flicker, loss: kinds.tone * tone + kinds.grain * lost + kinds.flicker * flicker };
  }
  /** The picture as a small still, for the eye to judge by too. */
  async function still() {
    if (!screen) size();
    pen.drawImage(canvas, 0, 0, width, height);
    const bytes = new Uint8Array(await (await screen.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(text);
  }
  window.__loss = { take, mask, compare, still };
}

module.exports = { KINDS, WEIGHTS, installLoss };
