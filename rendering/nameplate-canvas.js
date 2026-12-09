/**
 * Two-tier nameplate canvas rendering and balanced subtitle wrapping.
 * Shared by `nameplates.js` and headless canvas tests.
 * @module
 */

/** Default title and subtitle canvas font strings. */
export const DEFAULT_PLATE_FONTS = Object.freeze({
  name: '600 44px "Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif',
  sub: '500 36px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
});

/** Default radial backdrop gradient stops behind plate lettering. */
export const DEFAULT_PLATE_BACKDROP = Object.freeze([
  [0, 'rgba(4,9,11,.78)'],
  [0.55, 'rgba(4,9,11,.44)'],
  [1, 'rgba(4,9,11,0)'],
]);

/** Nameplate canvas width in plate-height units (4:1 aspect for single-line plates). */
export const PLATE_CANVAS_WIDE = 4;

const PLATE_CANVAS_WIDTH = 512;

/**
 * Splits a long subtitle onto two balanced lines at the space closest to its midpoint,
 * stripping a trailing or leading separator token (`'·'` by default) at the break point.
 *
 * @param {string} subtitle - Subtitle string.
 * @param {(text: string) => number} measureWidth - Returns pixel width of a line in the subtitle font.
 * @param {number} [maxWidth=480] - Maximum single-line width (canvas pixels) before wrapping.
 * @param {string} [separator='·'] - Inline separator stripped at line breaks when present.
 * @returns {[string, string]} Primary line and optional second line (`''` when unwrapped).
 */
export function wrapSubtitle(subtitle, measureWidth, maxWidth = 480, separator = '·') {
  let l1 = subtitle,
    l2 = '';
  if (measureWidth(subtitle) > maxWidth) {
    let best = -1,
      bestWidth = 1e9;
    for (let i = subtitle.indexOf(' '); i > 0; i = subtitle.indexOf(' ', i + 1)) {
      const w = Math.max(measureWidth(subtitle.slice(0, i)), measureWidth(subtitle.slice(i + 1)));
      if (w < bestWidth) {
        bestWidth = w;
        best = i;
      }
    }
    if (best > 0) {
      l1 = subtitle.slice(0, best);
      l2 = subtitle.slice(best + 1);
      if (separator) {
        const trail = ' ' + separator;
        const lead = separator + ' ';
        if (l1.endsWith(trail)) l1 = l1.slice(0, -trail.length);
        if (l2.startsWith(lead)) l2 = l2.slice(lead.length);
      }
    }
  }
  return [l1, l2];
}

/**
 * Renders a two-tier nameplate (title and one- or two-line subtitle over a soft radial
 * backdrop) onto a canvas and reports its aspect ratio and measured lettering width.
 *
 * @param {string} name - Primary title text.
 * @param {string} subtitle - Secondary descriptor text.
 * @param {string} subColor - CSS colour string for the subtitle line(s).
 * @param {object} [options]
 * @param {{ name: string, sub: string }} [options.fonts=DEFAULT_PLATE_FONTS] - Canvas font strings.
 * @param {string} [options.nameColor='#f3ecd9'] - CSS colour string for the title text.
 * @param {ReadonlyArray<[number, string]>} [options.backdropStops=DEFAULT_PLATE_BACKDROP] - Radial gradient colour stops.
 * @param {string} [options.shadowColor='rgba(0,0,0,.95)'] - Text drop shadow colour.
 * @param {number} [options.shadowBlur=7] - Text drop shadow blur radius (canvas pixels).
 * @param {string} [options.separator='·'] - Separator stripped at wrap boundaries.
 * @param {() => HTMLCanvasElement} [options.createCanvas] - Canvas factory (defaults to `document.createElement('canvas')`).
 * @returns {{ canvas: HTMLCanvasElement, plateH: number, plateWide: number }}
 */
export function renderNameplateCanvas(
  name,
  subtitle,
  subColor,
  {
    fonts = DEFAULT_PLATE_FONTS,
    nameColor = '#f3ecd9',
    backdropStops = DEFAULT_PLATE_BACKDROP,
    shadowColor = 'rgba(0,0,0,.95)',
    shadowBlur = 7,
    separator = '·',
    createCanvas = () => document.createElement('canvas'),
  } = {},
) {
  const canvas = createCanvas(),
    g = canvas.getContext('2d');
  g.font = fonts.sub;
  const [l1, l2] = wrapSubtitle(subtitle, text => g.measureText(text).width, 480, separator);
  const heightPx = l2 ? 164 : 128;
  canvas.width = PLATE_CANVAS_WIDTH;
  canvas.height = heightPx;
  const grd = g.createRadialGradient(256, heightPx / 2, 8, 256, heightPx / 2, 250);
  for (let i = 0; i < backdropStops.length; i++) grd.addColorStop(backdropStops[i][0], backdropStops[i][1]);
  g.save();
  g.translate(0, heightPx / 2);
  g.scale(1, heightPx / PLATE_CANVAS_WIDTH);
  g.translate(0, -heightPx / 2);
  g.fillStyle = grd;
  g.fillRect(0, heightPx / 2 - 256, PLATE_CANVAS_WIDTH, PLATE_CANVAS_WIDTH);
  g.restore();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = shadowColor;
  g.shadowBlur = shadowBlur;
  let widest = 0;
  const fit = (text, font, y, color, max) => {
    g.font = font;
    const w = g.measureText(text).width;
    widest = Math.max(widest, Math.min(w, max));
    g.save();
    g.translate(256, y);
    if (w > max) g.scale(max / w, 1);
    g.fillStyle = color;
    g.fillText(text, 0, 0);
    g.fillText(text, 0, 0);
    g.restore();
  };
  fit(name, fonts.name, 42, nameColor, 490);
  fit(l1, fonts.sub, 95, subColor, 496);
  if (l2) fit(l2, fonts.sub, 131, subColor, 496);
  return {
    canvas,
    plateH: heightPx / 128,
    plateWide: (widest / canvas.width) * PLATE_CANVAS_WIDE,
  };
}
