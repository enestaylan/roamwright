/**
 * Cartographic 2D canvas glyphs, lettering, compass rose, scale bar, and sheet notes shared by
 * world sheets, land sheets, mini-maps, legends, and gazetteers.
 *
 * ```js
 * const pen = canvas.getContext('2d');
 * drawPeak(pen, 80, 60, 14);
 * drawMapGlyph(pen, 'cities', 120, 90, 1.2);
 * drawMapLabel(pen, 'Low Haven', 120, 108, 13, { italic: true });
 * drawMapCompass(pen, 20, 20, 1);
 * ```
 *
 * @level page
 * @need the signs, letters and compass of a drawn map
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

/** Default serif stack for cartographic lettering. */
export const DEFAULT_MAP_FONT = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';

/** Shared cartographic palette constants. */
export const MAP_COLORS = Object.freeze({
  ink: '#10181c',
  paper: '#f3ecd9',
  accent: '#ffb25a',
  stone: '#d6cbb0',
  doorLight: '#ffc27a',
  reliefInk: 'rgba(62,46,26,.8)',
  duneInk: 'rgba(120,86,40,.75)',
});

const DIAMOND = [0, -5, 5, 0, 0, 5, -5, 0];

/**
 * Traces a closed polygon path from flat `[x0, y0, x1, y1, ...]` coordinates.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReadonlyArray<number>} pts
 */
export function drawMapPoly(ctx, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

/**
 * Draws a filled and stroked disc centred at the origin.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} radius
 * @param {string} fill
 * @param {string} stroke
 * @param {number} lineWidth
 */
export function drawMapDisc(ctx, radius, fill, stroke, lineWidth) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

/**
 * Traces an arch of half-width `halfWidth` standing on `y = foot` with straight jambs and a round head.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} halfWidth
 * @param {number} foot
 */
export function drawMapArch(ctx, halfWidth, foot) {
  const spring = foot - halfWidth * 1.1;
  ctx.beginPath();
  ctx.moveTo(-halfWidth, foot);
  ctx.lineTo(-halfWidth, spring);
  ctx.arc(0, spring, halfWidth, Math.PI, 0);
  ctx.lineTo(halfWidth, foot);
  ctx.closePath();
}

/**
 * Draws one shaded mountain peak with a lit west slope, shaded east slope, and ridge outline.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Base centre X.
 * @param {number} y Base Y.
 * @param {number} size Half-width of the peak.
 */
export function drawPeak(ctx, x, y, size) {
  ctx.fillStyle = 'rgba(238,228,196,.75)';
  drawMapPoly(ctx, [x - size, y, x - 0.1 * size, y - 1.25 * size, x + 0.15 * size, y - 0.5 * size, x - 0.1 * size, y]);
  ctx.fill();
  ctx.fillStyle = 'rgba(74,56,34,.62)';
  drawMapPoly(ctx, [x - 0.1 * size, y - 1.25 * size, x + size, y, x - 0.1 * size, y, x + 0.15 * size, y - 0.5 * size]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x - 0.1 * size, y - 1.25 * size);
  ctx.lineTo(x + size, y);
  ctx.stroke();
}

/**
 * Draws one forest tree crown with darker underside shading.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Trunk base X.
 * @param {number} y Trunk base Y.
 * @param {number} size Crown radius.
 */
export function drawTree(ctx, x, y, size) {
  ctx.fillStyle = 'rgba(64,92,52,.9)';
  ctx.beginPath();
  ctx.arc(x, y - size, size, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(36,54,32,.55)';
  ctx.beginPath();
  ctx.arc(x, y - size, size, 0.15, Math.PI - 0.55);
  ctx.fill();
}

/**
 * Draws one desert dune crest with wind-blown sand dots in its lee.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Centre X.
 * @param {number} y Base Y.
 * @param {number} size Half-width.
 */
export function drawDune(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.quadraticCurveTo(x - 0.1 * size, y - 0.9 * size, x + size, y);
  ctx.stroke();
  ctx.fillRect(x - 0.2 * size, y + 0.3 * size, 0.14 * size, 0.14 * size);
  ctx.fillRect(x + 0.45 * size, y + 0.5 * size, 0.14 * size, 0.14 * size);
}

/**
 * Built-in cartographic glyph drawers keyed by symbol id, each painting in a nominal `[-10, 10]` local box.
 * Worlds may pass additional glyphs via `extraGlyphs` in `drawMapGlyph`.
 * @type {Record<string, (ctx: CanvasRenderingContext2D, font: string) => void>}
 */
export const MAP_GLYPHS = {
  cities(ctx) {
    ctx.fillStyle = MAP_COLORS.paper;
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.fillStyle = MAP_COLORS.ink;
    ctx.fillRect(-2, -2, 4, 4);
  },
  landmarks(ctx) {
    ctx.fillStyle = MAP_COLORS.paper;
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 1.5;
    drawMapPoly(ctx, DIAMOND);
    ctx.fill();
    ctx.stroke();
  },
  enter(ctx) {
    const blur = 6 * Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
    drawMapArch(ctx, 6.2, 5.5);
    ctx.fillStyle = '#1c130b';
    ctx.fill();
    ctx.shadowColor = 'rgba(255,186,104,.95)';
    ctx.shadowBlur = blur;
    ctx.strokeStyle = MAP_COLORS.doorLight;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.shadowBlur = 0;
    drawMapArch(ctx, 2.6, 3.9);
    ctx.fillStyle = '#ffd59a';
    ctx.fill();
  },
  scenes: ctx => drawMapDisc(ctx, 6, 'rgba(20,12,4,.75)', MAP_COLORS.accent, 2),
  waypoint(ctx) {
    ctx.strokeStyle = MAP_COLORS.accent;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(-9, 7);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = MAP_COLORS.accent;
    drawMapPoly(ctx, [0, -6, 6, 0, 0, 6, -6, 0]);
    ctx.fill();
  },
  player(ctx) {
    ctx.fillStyle = '#2f8fff';
    ctx.strokeStyle = '#06100f';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawMapPoly(ctx, [0, -5.5, 4, 4, 0, 1.8, -4, 4]);
    ctx.fill();
  },
  roads(ctx) {
    ctx.strokeStyle = '#2a2118';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.quadraticCurveTo(0, -8, 10, 3);
    ctx.stroke();
    ctx.strokeStyle = '#ecd9a8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
  },
  rivers(ctx) {
    ctx.strokeStyle = '#5a9cc4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.quadraticCurveTo(-2, 8, 2, -1);
    ctx.quadraticCurveTo(5, -7, 10, 4);
    ctx.stroke();
  },
  regions(ctx, font) {
    ctx.fillStyle = MAP_COLORS.paper;
    ctx.font = 'italic 13px ' + font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Aa', 0, 0);
  },
  terrain(ctx) {
    const swatches = ['#a59c5e', '#6f8a45', '#8d887f', '#3a6a86'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = swatches[i];
      ctx.fillRect(-9 + (i % 2) * 9, -9 + (i >> 1) * 9, 9, 9);
    }
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.strokeRect(-9, -9, 18, 18);
  },
  walls(ctx) {
    ctx.strokeStyle = 'rgba(243,236,217,.6)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-2.5, 0);
    ctx.moveTo(2.5, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.strokeStyle = '#1f1810';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#1f1810';
    ctx.strokeStyle = 'rgba(243,236,217,.6)';
    ctx.lineWidth = 1;
    for (const x of [-10, 10]) {
      ctx.fillRect(x - 2.5, -2.5, 5, 5);
      ctx.strokeRect(x - 2.5, -2.5, 5, 5);
    }
  },
  quays(ctx) {
    ctx.fillStyle = '#3a6a86';
    ctx.fillRect(-10, -9, 20, 11);
    ctx.fillStyle = MAP_COLORS.stone;
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 1;
    ctx.fillRect(-10, 1, 20, 3.4);
    ctx.strokeRect(-10, 1, 20, 3.4);
    ctx.fillRect(-1.6, -8, 3.2, 9);
    ctx.strokeRect(-1.6, -8, 3.2, 9);
  },
  holy(ctx) {
    ctx.fillStyle = MAP_COLORS.paper;
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.fillStyle = '#b8862e';
    drawMapPoly(ctx, [0, -3.4, 3.4, 0, 0, 3.4, -3.4, 0]);
    ctx.fill();
  },
  town: ctx => drawMapDisc(ctx, 3.2, MAP_COLORS.paper, MAP_COLORS.ink, 1.3),
  battle(ctx) {
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let q = 0; q < 2; q++) {
      ctx.beginPath();
      ctx.moveTo(-4.5, -4.5);
      ctx.lineTo(4.5, 4.5);
      ctx.moveTo(4.5, -4.5);
      ctx.lineTo(-4.5, 4.5);
      ctx.stroke();
      ctx.strokeStyle = '#e39a66';
      ctx.lineWidth = 1.6;
    }
  },
  frame(ctx) {
    ctx.strokeStyle = '#62e6cb';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.fillStyle = 'rgba(98,230,203,.18)';
    ctx.fillRect(-7, -7, 14, 14);
  },
  route(ctx) {
    ctx.fillStyle = MAP_COLORS.paper;
    ctx.strokeStyle = MAP_COLORS.ink;
    ctx.lineWidth = 1.2;
    drawMapPoly(ctx, [-6, 1.5, 6, 1.5, 4, 5, -4, 5]);
    ctx.fill();
    ctx.stroke();
    drawMapPoly(ctx, [-3.6, -6, 3.6, -6, 4.2, 0, -4.2, 0]);
    ctx.fill();
    ctx.stroke();
  },
  range(ctx) {
    ctx.strokeStyle = MAP_COLORS.reliefInk;
    ctx.lineWidth = 0.9;
    drawPeak(ctx, -4.5, 3, 5);
    drawPeak(ctx, 4, 6, 6);
  },
  forest(ctx) {
    drawTree(ctx, -5, 0, 3.4);
    drawTree(ctx, 3, -1, 3.8);
    drawTree(ctx, -1, 6, 3.6);
    drawTree(ctx, 7, 6, 3);
  },
  desert(ctx) {
    ctx.strokeStyle = ctx.fillStyle = MAP_COLORS.paper;
    ctx.lineWidth = 1.1;
    drawDune(ctx, -4, -2, 5);
    drawDune(ctx, 4, 5, 5.5);
  },
  plateau(ctx) {
    ctx.strokeStyle = MAP_COLORS.paper;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 5, 0, 0, TAU);
    for (let a = 0; a < TAU; a += TAU / 12) {
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 7);
    }
    ctx.stroke();
  },
};

const GROUP_MARK = 'group:';

/**
 * Draws a map glyph at `(x, y)` scaled by `scale`. Supports built-in `MAP_GLYPHS`, caller-supplied
 * `extraGlyphs`, and `group:<key>` marker discs in the colours of `groupColors`.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} id Glyph identifier or `'group:<key>'`.
 * @param {number} x Canvas X in pixels.
 * @param {number} y Canvas Y in pixels.
 * @param {number} scale Uniform scale factor.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {Record<string, (ctx: CanvasRenderingContext2D, font: string) => void>} [options.extraGlyphs]
 * @param {Record<string, string | { color: string }>} [options.groupColors]
 */
export function drawMapGlyph(ctx, id, x, y, scale, { font = DEFAULT_MAP_FONT, extraGlyphs, groupColors } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  if (id.startsWith(GROUP_MARK)) {
    const entry = groupColors?.[id.slice(GROUP_MARK.length)];
    const color = typeof entry === 'string' ? entry : (entry?.color ?? MAP_COLORS.paper);
    drawMapDisc(ctx, 4, color, '#06100f', 1.2);
  } else {
    const fn = extraGlyphs?.[id] ?? MAP_GLYPHS[id];
    if (fn) fn(ctx, font);
  }
  ctx.restore();
}

/**
 * Draws haloed cartographic text centred vertically at `(x, y)`.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x Canvas X in pixels.
 * @param {number} y Canvas Y in pixels.
 * @param {number} px Font size in canvas pixels.
 * @param {object} [options]
 * @param {boolean} [options.italic=false]
 * @param {string} [options.color=MAP_COLORS.paper]
 * @param {CanvasTextAlign} [options.align='center']
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 */
export function drawMapLabel(ctx, text, x, y, px, { italic = false, color, align, font = DEFAULT_MAP_FONT } = {}) {
  ctx.font = (italic ? 'italic ' : '') + px + 'px ' + font;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = px * 0.28;
  ctx.strokeStyle = 'rgba(6,12,14,.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || MAP_COLORS.paper;
  ctx.fillText(text, x, y);
}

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
 * @param {number} width Canvas width in pixels.
 * @param {number} height Canvas height in pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string} [options.color='rgba(243,236,217,.8)']
 */
export function drawMapNote(ctx, text, width, height, u, { font = DEFAULT_MAP_FONT, color = 'rgba(243,236,217,.8)' } = {}) {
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
