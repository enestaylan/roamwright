/**
 * The words that screens show, set once on a sheet that all of them read: names in different types, and under them the lines that run
 * round a building.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { onCardOnly } from '../gpu/textures.js';
import { WORD_SHEET } from './screen-pictures.js';

/** The types the words are set in by turns, as CSS writes them, without a size. */
export const SCREEN_TYPES = Object.freeze([
  '900 {} "Helvetica Neue", Arial, sans-serif',
  '700 {} Georgia, "Times New Roman", serif',
  '800 {} "Avenir Next Condensed", "Arial Narrow", sans-serif',
  'italic 700 {} Georgia, "Times New Roman", serif',
  '700 {} Futura, "Century Gothic", sans-serif',
  'italic 900 {} "Helvetica Neue", Arial, sans-serif',
]);

/**
 * Sets the sheet.
 *
 * @param {object} o
 * @param {readonly string[]} o.words The names, in Latin letters; those past the sheet's room are left out, and a short list is gone round again.
 * @param {readonly string[]} [o.lines] What the running lines say, one after another.
 * @param {readonly string[]} [o.types] The types, `{}` for the size.
 * @returns {{ sheet: THREE.Texture, breadths: number[] }} The sheet, whose red is the letters, and which share of its room each word takes in breadth.
 */
export function createScreenSheet({ words, lines = words, types = SCREEN_TYPES }) {
  const { columns, rows, lines: running, width, height } = WORD_SHEET,
    canvas = document.createElement('canvas'),
    [wide, high] = [width / columns, width / columns / 4],
    from = rows * high,
    tall = (height - from) / running;
  [canvas.width, canvas.height] = [width, height];
  const pen = canvas.getContext('2d', { willReadFrequently: false });
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = '#fff';
  pen.textBaseline = 'middle';
  pen.textAlign = 'center';
  const breadths = Array.from({ length: columns * rows }, () => 1);
  for (let i = 0; i < columns * rows && words.length; i++) {
    const text = words[i % words.length],
      type = types[(i % words.length) % types.length],
      size = high * 0.86;
    pen.font = type.replace('{}', size + 'px');
    const long = pen.measureText(text).width,
      fits = Math.min(1, (wide * 0.94) / long);
    breadths[i] = (long * fits) / wide;
    pen.save();
    pen.translate(((i % columns) + 0.5) * wide, (Math.floor(i / columns) + 0.52) * high);
    // a long name is set smaller, and a little narrower before that
    pen.scale(fits, Math.min(1, fits * 1.25));
    pen.fillText(text, 0, 0);
    pen.restore();
  }
  pen.textAlign = 'left';
  pen.font = types[0].replace('{}', tall * 0.74 + 'px').replace('900', '700');
  let said = 0;
  for (let i = 0; i < running && lines.length; i++) {
    let x = tall * 0.5;
    for (;;) {
      const text = lines[said % lines.length].toUpperCase() + '   \u2022   ',
        long = pen.measureText(text).width;
      if (x + long > width) break;
      pen.fillText(text, x, from + (i + 0.54) * tall);
      x += long;
      said++;
    }
  }
  const sheet = new THREE.CanvasTexture(canvas);
  sheet.format = THREE.RedFormat;
  sheet.flipY = false;
  sheet.generateMipmaps = true;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.anisotropy = 4;
  return { sheet: onCardOnly(sheet), breadths };
}
