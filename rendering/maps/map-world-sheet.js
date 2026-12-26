/**
 * The sheet of a whole world: painted ground under it, the lands that can be flown framed on it as one shape, routes, places'
 * marks with something to tap on each, the visitor, and the names, the weightiest first and each lesser kind from its own zoom.
 * What the marks and names are is the world's own: they are given as lists.
 *
 * ```js
 * const row = { x: 310, y: 120, desc: 'Three days by boat.', go: 'farIsle' }, // of the world's atlas
 *   mark = atlasMark(row, { name: 'The Far Isle', kind: 'Island' }, { glyph: 'cities', room: 6, reach: 11 });
 * console.log(mark.at.go, mark.reach); // what a tap on it tells, and how near the tap must be
 * ```
 *
 * @level page
 * @need the sheet of a whole world, with its places to tap and the names in their order
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { rectUnionGaps, rectUnionOutline } from '../../runtime/maps/map-view.js';
import { DEFAULT_MAP_FONT } from './map-glyphs.js';
import { createMapLabelSet } from './map-labels.js';
import { keepOffPick, paintMapPick, paintMapVisitor } from './map-signs.js';

const COMPASS = { right: 26, bottom: 30, keep: 22 }, // CSS pixels: where the north arrow stands, and the room it keeps
  VISITOR_ROOM = 12,
  MARKS_A_STEP = 12, // marks drawn, and names set out or written, between two rests of a sheet painted in steps
  NAMES_A_STEP = 8,
  WARM_SIDE = 1024; // pixels: the side of the canvas the first sheet's kinds of drawing are tried on

/** The tint and edge of the lands that can be flown. */
export const WORLD_SHEET_FRAME = Object.freeze({ fill: 'rgba(98,230,203,.12)', line: '#62e6cb', width: 1.8 });

/**
 * @typedef {object} SheetMark A place on the sheet. Every zoom is of the sheet, 1 where it is `cssWidth` CSS pixels wide.
 * @property {number} x On the sheet.
 * @property {number} y
 * @property {string} glyph
 * @property {number} size The glyph's scale.
 * @property {string} [text] Written on the glyph (a number), in `textColor` at `textSize` CSS pixels.
 * @property {number} [from=0] The zoom from which it is drawn.
 * @property {number} [selectFrom=from] The zoom from which a tap picks it.
 * @property {number} [keepFrom=from] The zoom from which names keep clear of it.
 * @property {number} [room=0] The room names leave round it, in CSS pixels.
 * @property {number} [reach=0] How near a tap must be, in CSS pixels.
 * @property {object} [at] What a tap on it tells; without it the mark cannot be picked.
 * @property {boolean} [inside] Passed over while it lies outside the view.
 */

/**
 * A mark with what a tap on it tells.
 *
 * @param {{ x: number, y: number, name: string }} at What is there, handed back when it is picked.
 * @param {object} look The mark's other fields.
 * @returns {SheetMark}
 */
export const sheetMark = (at, look) => ({ x: at.x, y: at.y, ...look, at });

/**
 * A mark made of a row of the world's atlas, with where the row leads: to a place (`go`), to a space of its own (`vision`), to a framed land
 * (`chart`), or to an article.
 *
 * @param {{ x: number, y: number, desc?: string, go?: string, vision?: string, chart?: { id?: string }, article?: string }} row
 * @param {{ name: string, kind: string }} told What a tap on it tells besides, or in place of the row's own; the row itself is told as `mark`.
 * @param {object} look The mark's other fields.
 * @returns {SheetMark}
 */
export function atlasMark(row, told, look) {
  const { x, y, desc, go, vision, chart, article } = row;
  return sheetMark({ x, y, desc, go, vision, chart: chart?.id, article, mark: row, ...told }, look);
}

/**
 * @typedef {object} SheetName
 * @property {string} text
 * @property {number} x
 * @property {number} y
 * @property {number} px The size in CSS pixels.
 * @property {number} [from=0]
 * @property {boolean} [on] Written across its spot (a sea, a continent), not beside it.
 * @property {boolean} [city] Sized with `cityScale`.
 * @property {boolean} [inView] Written only while its spot is in view (for a name that must be written: it would pile up on the rim).
 * @property {'first' | 'always'} [picked] The selected place's name: `first` writes it before every other and only then,
 *   `always` writes it here too; otherwise it is left out here.
 * @property {boolean} [visitor] Written beside the visitor, wherever that is; it needs no spot, and is left out with nobody on the sheet.
 * @property {object} [look] `gap`, `color`, `italic`, `must` (`rendering/maps/map-labels.js`).
 */

/**
 * @param {object} options
 * @param {(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number) => void} options.drawGlyph
 * @param {(ctx: CanvasRenderingContext2D, x: number, y: number, u: number) => void} options.drawCompass
 * @param {(view: object) => CanvasImageSource} options.ground The painted ground of a view.
 * @param {{ x: number, y: number, side: number }[]} options.frames The lands that can be flown, as squares of the sheet.
 * @param {number} options.sheetWidth The sheet's width in its own units.
 * @param {number} [options.cssWidth=620] Its width in CSS pixels at zoom 1.
 * @param {number} [options.meet=2] Sheet units: frames' edges this close are one edge.
 * @param {string} [options.font]
 * @param {object} [options.frameLook] Over `WORLD_SHEET_FRAME`.
 * @param {(cssWidth: number) => number} [options.cityScale] How much larger the names marked `city` are written on a sheet this wide.
 * @param {string} [options.textColor]
 * @param {number} [options.textSize]
 * @returns {{ paint: (ctx: CanvasRenderingContext2D, view: object, content: object) => void,
 *   paintSteps: (ctx: CanvasRenderingContext2D, view: object, content: object) => Generator<void, void>, warm: (draw?: Function) => void }}
 *   `paint(ctx, view, content)`: `view` is `{ x0, z0, k, w, h, u }`, the corner of the view in sheet units, pixels to a unit, the
 *   size in pixels and pixels to a CSS pixel; `content` is `{ hits, marks, names, routes, visitor, picked, pick }`, `hits` an
 *   array filled with what can be tapped, `routes` marks without a glyph, `visitor` `{ x, y, dx, dy, yaw }` (`dx`, `dy` an
 *   offset in CSS pixels), `picked` the selected place's name, `pick` `{ x, y, name }` its sign. `paintSteps` is the same
 *   sheet as work in small steps (`runtime/frames/in-steps.js`), for one painted while the page draws something else. `warm(draw)` does the first
 *   opening's work in idle time: `draw(ctx)` draws samples of the world's own letters and glyphs.
 */
export function createWorldSheet({
  drawGlyph,
  drawCompass,
  ground,
  frames,
  sheetWidth,
  cssWidth = 620,
  meet = 2,
  font = DEFAULT_MAP_FONT,
  frameLook = {},
  cityScale = () => 1,
  textColor = '#ffd9a0',
  textSize = 7.5,
}) {
  const tint = { ...WORLD_SHEET_FRAME, ...frameLook };
  let outline = null, // the frames' joined outline, [x0, y0, x1, y1, ...], and the strips it joins them across: worked out once
    gaps = null;
  function layFrames() {
    outline ??= rectUnionOutline(frames, meet);
    gaps ??= rectUnionGaps(frames, meet);
  }

  function paintFrames(ctx, sheet) {
    layFrames();
    ctx.fillStyle = tint.fill;
    ctx.beginPath();
    for (const f of frames) ctx.rect(sheet.X(f.x), sheet.Y(f.y), f.side * sheet.k, f.side * sheet.k);
    for (const [x0, y0, x1, y1] of gaps) ctx.rect(sheet.X(x0), sheet.Y(y0), (x1 - x0) * sheet.k, (y1 - y0) * sheet.k);
    ctx.fill('nonzero'); // overlaps tinted once
    ctx.strokeStyle = tint.line;
    ctx.lineWidth = tint.width * sheet.u;
    ctx.lineCap = 'square'; // so that two segments meeting at a corner close it
    ctx.beginPath();
    for (let i = 0; i < outline.length; i += 4) {
      ctx.moveTo(sheet.X(outline[i]), sheet.Y(outline[i + 1]));
      ctx.lineTo(sheet.X(outline[i + 2]), sheet.Y(outline[i + 3]));
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function paintMark(ctx, sheet, mark, zoom, hits, names) {
    const { from = 0, selectFrom = from, keepFrom = from } = mark,
      x = sheet.X(mark.x),
      y = sheet.Y(mark.y);
    if (mark.inside && (x < 0 || y < 0 || x > sheet.w || y > sheet.h)) return;
    if (zoom >= from) {
      if (mark.glyph) drawGlyph(ctx, mark.glyph, x, y, sheet.u * mark.size);
      if (mark.text) {
        ctx.font = `600 ${textSize * sheet.u}px ${font}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textColor;
        ctx.fillText(mark.text, x, y + 0.5 * sheet.u);
      }
      if (mark.at && zoom >= selectFrom) hits.push({ x, y, r: mark.reach * sheet.u, at: mark.at });
    }
    if (mark.room && zoom >= keepFrom) names.keep(x, y, mark.room * sheet.u);
  }

  function writeName(sheet, names, name, city) {
    const x = sheet.X(name.x),
      y = sheet.Y(name.y),
      px = name.px * (name.city ? city : 1) * sheet.u;
    if (name.inView && !(x >= 0 && x <= sheet.w && y >= 0 && y <= sheet.h)) return;
    names[name.on ? 'on' : 'beside'](name.text, x, y, px, name.look);
  }

  function* paintSteps(ctx, view, { hits, marks, names: list, routes = [], visitor = null, picked = '', pick = null }) {
    const { w: width, h: height, k, u } = view,
      sheet = { k, u, w: width, h: height, X: x => (x - view.x0) * k, Y: y => (y - view.z0) * k },
      zoom = ((k / u) * sheetWidth) / cssWidth,
      names = createMapLabelSet(ctx, width, height, u, { font }),
      city = cityScale(width / u),
      found = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(ground(view), 0, 0);
    yield;
    ctx.lineJoin = 'round';
    for (const route of routes) paintMark(ctx, sheet, route, zoom, found, names);
    paintFrames(ctx, sheet);
    for (let i = 0; i < marks.length; i++) {
      if (i % MARKS_A_STEP === 0) yield;
      paintMark(ctx, sheet, marks[i], zoom, found, names);
    }
    const north = [width - COMPASS.right * u, height - COMPASS.bottom * u];
    names.keep(...north, COMPASS.keep * u);
    const here = visitor && [sheet.X(visitor.x) + (visitor.dx ?? 0) * u, sheet.Y(visitor.y) + (visitor.dy ?? 0) * u];
    if (here) {
      paintMapVisitor(ctx, here[0], here[1], u, visitor.yaw ?? null);
      names.keep(here[0], here[1], VISITOR_ROOM * u);
    }
    if (pick) keepOffPick(names, sheet.X(pick.x), sheet.Y(pick.y), u, pick.name ?? '');
    const isNamed = !!pick?.name; // over its pin
    for (const name of list) if (name.picked === 'first' && name.text === picked && !isNamed) writeName(sheet, names, name, city);
    let written = 0;
    for (const name of list) {
      if (name.picked === 'first' || zoom < (name.from ?? 0) || (name.text === picked && name.picked !== 'always')) continue;
      if (written++ % NAMES_A_STEP === 0) yield;
      if (name.visitor) {
        if (here) names.beside(name.text, here[0], here[1], name.px * u, name.look);
      } else writeName(sheet, names, name, city);
    }
    yield* names.flushSteps(NAMES_A_STEP);
    drawCompass(ctx, ...north, u);
    if (pick) paintMapPick(ctx, sheet.X(pick.x), sheet.Y(pick.y), u, pick.name, { font });
    hits.length = 0; // filled only now: a sheet given up half painted leaves the taps of the last one
    hits.push(...found);
  }

  const paint = (ctx, view, content) => atOnce(paintSteps(ctx, view, content));

  // Draws the frames as large as the sheet has them, over a picture laid whole: the browser draws a form of hundreds of pixels,
  // and a picture, by other pipelines than a small one.
  function sampleSheet(ctx) {
    const { width: width, height: height } = ctx.canvas,
      k = width / sheetWidth;
    ctx.drawImage(ctx.canvas, 0, 0, width, height);
    paintFrames(ctx, { k, u: 1, w: width, h: height, X: x => x * k, Y: y => y * k });
  }

  // Lays the frames out, and draws them and `samples` on a canvas thrown away after, behind a title or in idle time: the first
  // painting of the sheet then neither works out its frames nor waits for the browser's 2D pipelines and letters.
  function warm(samples = () => {}) {
    layFrames();
    try {
      // drawn on the card, as every canvas of more than 256 x 256; transferToImageBitmap has it drawn at once
      const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(WARM_SIDE, WARM_SIDE) : document.createElement('canvas');
      canvas.width = canvas.height = WARM_SIDE;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        sampleSheet(ctx);
        ctx.lineJoin = 'round';
        ctx.fillStyle = tint.fill;
        ctx.fillRect(8, 8, 60, 40);
        ctx.strokeStyle = tint.line;
        ctx.lineWidth = 2 * tint.width;
        ctx.lineCap = 'square';
        ctx.strokeRect(8, 8, 60, 40);
        ctx.lineCap = 'butt';
        samples(ctx);
        paintMapVisitor(ctx, 220, 160, 2, 0.5);
        drawCompass(ctx, 220, 220, 2);
        canvas.transferToImageBitmap?.().close?.();
      }
      canvas.width = canvas.height = 0;
    } catch {
      // a page with no canvas to warm
    }
  }

  return { paint, paintSteps, warm };
}
