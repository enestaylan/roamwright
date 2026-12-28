/**
 * What stands at the edge of a drawn map: its compass, its scale and its notes.
 *
 * ```js
 * const pen = canvas.getContext('2d');
 * drawMapCompass(pen, 20, 20, 1);
 * ```
 *
 * @level page
 * @need a compass, a scale bar or a note on a drawn map
 * @module
 */
import { DEFAULT_MAP_FONT, MAP_COLORS, drawMapLabel } from './map-glyphs.js';

/**
 * Draws a north arrow and `'N'` label at `(x, y)` on a map sheet.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Canvas X in pixels.
 * @param {number} y Canvas Y in pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string} [options.label='N']
 * @param {string} [options.paper=MAP_COLORS.paper]
 * @param {string} [options.accent=MAP_COLORS.accent]
 */
export function drawMapCompass(
  ctx,
  x,
  y,
  u,
  { font = DEFAULT_MAP_FONT, label = 'N', paper = MAP_COLORS.paper, accent = MAP_COLORS.accent } = {},
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(6,12,14,.85)';
  ctx.lineWidth = 3 * u;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(0, -13 * u);
  ctx.lineTo(5 * u, 6 * u);
  ctx.lineTo(0, 2 * u);
  ctx.lineTo(-5 * u, 6 * u);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  drawMapLabel(ctx, label, x, y - 21 * u, 11 * u, { italic: false, color: accent, font });
}

/**
 * Draws a scale bar and compass rose at the bottom corners of a land map sheet.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ w: number, h: number, k: number, u: number }} view Map view metrics (`k`: pixels per metre, `u`: DPR).
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string} [options.unit='m'] What a length is said in.
 * @param {ReadonlyArray<number>} [options.choices=[50, 100, 200, 500, 1000, 2000]]
 * @param {number} [options.maxCssPx=150]
 */
export function drawMapScaleBar(
  ctx,
  { w: width, h: height, k, u },
  { font = DEFAULT_MAP_FONT, unit = 'm', choices = [50, 100, 200, 500, 1000, 2000], maxCssPx = 150 } = {},
) {
  const bx = 14 * u;
  const by = height - 16 * u;
  let metres = choices[0];
  for (let i = 0; i < choices.length; i++) if (choices[i] * k <= maxCssPx * u) metres = choices[i];
  ctx.strokeStyle = 'rgba(6,12,14,.85)';
  ctx.lineWidth = 4.5 * u;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + metres * k, by);
  ctx.stroke();
  ctx.strokeStyle = MAP_COLORS.paper;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(bx, by - 4 * u);
  ctx.lineTo(bx, by);
  ctx.lineTo(bx + metres * k, by);
  ctx.lineTo(bx + metres * k, by - 4 * u);
  ctx.stroke();
  drawMapLabel(ctx, `${metres} ${unit}`, bx + (metres * k) / 2, by - 10 * u, 10.5 * u, { italic: false, color: MAP_COLORS.paper, font });
  drawMapCompass(ctx, width - 26 * u, height - 30 * u, u, { font });
}

/**
 * Wraps and centres an italic note across an empty or unbuilt map sheet.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {object} options
 * @param {number} options.width Canvas width in pixels.
 * @param {number} options.height Canvas height in pixels.
 * @param {number} options.u Physical pixels per CSS pixel.
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string} [options.color='rgba(243,236,217,.8)']
 */
export function drawMapNote(ctx, text, { width, height, u, font = DEFAULT_MAP_FONT, color = 'rgba(243,236,217,.8)' }) {
  const px = 13 * u;
  const lines = [''];
  ctx.font = 'italic ' + px + 'px ' + font;
  for (const word of text.split(' ')) {
    const line = lines[lines.length - 1];
    const longer = line ? line + ' ' + word : word;
    if (line && ctx.measureText(longer).width > width - 40 * u) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  lines.forEach((line, i) =>
    drawMapLabel(ctx, line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * px * 1.4, px, {
      italic: true,
      color,
      font,
    }),
  );
}
