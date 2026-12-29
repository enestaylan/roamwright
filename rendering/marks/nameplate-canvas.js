/**
 * Two-tier nameplate canvas rendering and balanced subtitle wrapping.
 * Shared by `nameplates.js` and headless canvas tests.
 *
 * ```js
 * const { canvas: plate, plateH } = renderNameplateCanvas('Old Harbour', 'where the salt ships land', '#d8c49a');
 * ```
 *
 * @level world
 * @need a name with a smaller line under it, painted for a sign over a place
 * @module
 */

const MIDDLE = 256, // the middle of a plate's canvas, pixels across,
  LINE_ROOM = 496; // and the most room for a line of its subtitle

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
  let first = subtitle,
    second = '';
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
      first = subtitle.slice(0, best);
      second = subtitle.slice(best + 1);
      if (separator) {
        const trail = ' ' + separator;
        const lead = separator + ' ';
        if (first.endsWith(trail)) first = first.slice(0, -trail.length);
        if (second.startsWith(lead)) second = second.slice(lead.length);
      }
    }
  }
  return [first, second];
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
    context = canvas.getContext('2d');
  context.font = fonts.sub;
  const [first, second] = wrapSubtitle(subtitle, text => context.measureText(text).width, 480, separator);
  const heightPx = second ? 164 : 128;
  canvas.width = PLATE_CANVAS_WIDTH;
  canvas.height = heightPx;
  const grd = context.createRadialGradient(MIDDLE, heightPx / 2, 8, MIDDLE, heightPx / 2, 250);
  for (let i = 0; i < backdropStops.length; i++) grd.addColorStop(backdropStops[i][0], backdropStops[i][1]);
  context.save();
  context.translate(0, heightPx / 2);
  context.scale(1, heightPx / PLATE_CANVAS_WIDTH);
  context.translate(0, -heightPx / 2);
  context.fillStyle = grd;
  context.fillRect(0, heightPx / 2 - MIDDLE, PLATE_CANVAS_WIDTH, PLATE_CANVAS_WIDTH);
  context.restore();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = shadowColor;
  context.shadowBlur = shadowBlur;
  let widest = 0;
  const fit = (text, font, y, color, max) => {
    context.font = font;
    const width = context.measureText(text).width;
    widest = Math.max(widest, Math.min(width, max));
    context.save();
    context.translate(MIDDLE, y);
    if (width > max) context.scale(max / width, 1);
    context.fillStyle = color;
    context.fillText(text, 0, 0);
    context.fillText(text, 0, 0);
    context.restore();
  };
  fit(name, fonts.name, 42, nameColor, 490);
  fit(first, fonts.sub, 95, subColor, LINE_ROOM);
  if (second) fit(second, fonts.sub, 131, subColor, LINE_ROOM);
  return {
    canvas,
    plateH: heightPx / 128,
    plateWide: (widest / canvas.width) * PLATE_CANVAS_WIDE,
  };
}
