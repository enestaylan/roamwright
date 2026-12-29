/**
 * The mini-map: a small round of the land about the visitor, north up, with the mark they are led to pinned to its rim
 * when it lies further off, and the visitor's sign at its middle. Where there is no land to show (a room, a place of its
 * own) it writes that place's name instead.
 *
 * ```js
 * const view = { land: null, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 1, mini: true };
 * const rim = paintMiniMap(canvas, view, { centre: { x: 100, z: -40, yaw: 0.5 }, land: { id: 'valley' }, reach: 200, paintSheet() {}, waypoint: { x: 400, z: 0 } });
 * ```
 *
 * @level page
 * @need a small round map in the corner that shows where I am and where to go
 * @module
 */
import { DEFAULT_MAP_FONT, drawMapGlyph } from './map-glyphs.js';
import { paintMapVisitor } from './map-signs.js';

const NORTH_INK = '#ffb25a',
  NOTE_INK = '#9fb0ab',
  GROUND = '#0b1114',
  RIM_SHARE = 0.9; // how far out a waypoint beyond the mini-map's reach is pinned, as a share of its radius

/**
 * Paints the mini-map into its canvas, sizing the canvas to the size the page gives it at the screen's density (at
 * least twice), and returns the metres from its middle to its rim.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} view The view record the sheet painter reads (`land`, `x0`, `z0`, `k`, `w`, `h`, `u`, `mini`), set here.
 * @param {object} options
 * @param {{ x: number, z: number, yaw: number }} options.centre The visitor: where they are, in metres, and their heading.
 * @param {object} [options.land] The land they are in; its `reach`, if it has one, is how far is shown, metres.
 * @param {number} [options.reach] How far is shown just now, metres, before the land's own: less in a house.
 * @param {string|null} [options.note=null] Where there is no land to show, the name written instead.
 * @param {(g: CanvasRenderingContext2D, view: object) => void} options.paintSheet Paints the land's sheet into the view
 *   (`paintLandSheet` with the view's `mini` set).
 * @param {{ x: number, z: number }|null} [options.waypoint] The mark the visitor is led to, in this land.
 * @param {(g, id: string, x: number, y: number, scale: number) => void} [options.drawGlyph] Draws the waypoint's glyph.
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {number} [options.metresPerPixel=2] Metres of land from the middle to the rim per CSS pixel of width, so a larger
 *   mini-map shows more land at the same scale.
 * @param {number} [options.cssSize=118] The width in CSS pixels where the page has not laid the canvas out yet.
 * @param {number} [options.sign=1.4] The visitor's sign, in canvas pixels to the sheets' CSS pixel.
 * @param {object} [options.host=globalThis] Gives `devicePixelRatio`.
 * @returns {number} Metres from the middle to the rim.
 */
export function paintMiniMap(
  canvas,
  view,
  {
    centre,
    land,
    reach,
    note = null,
    paintSheet,
    waypoint = null,
    drawGlyph = drawMapGlyph,
    font = DEFAULT_MAP_FONT,
    metresPerPixel = 2,
    cssSize = 118,
    sign = 1.4,
    host = globalThis,
  },
) {
  const shown = canvas.clientWidth || cssSize,
    px = Math.round(shown * Math.max(2, host.devicePixelRatio || 1));
  if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px; // the canvas follows the size the page gives it, at the screen's density
  const context = canvas.getContext('2d'),
    side = canvas.width,
    baseR = shown * metresPerPixel,
    radius = note !== null || !land?.size ? baseR : (reach ?? land.reach ?? Math.min(baseR, Math.max(40, land.size * 0.45)));
  if (note !== null) {
    context.fillStyle = GROUND;
    context.fillRect(0, 0, side, side);
    context.fillStyle = NOTE_INK;
    context.font = 'italic 22px ' + font;
    context.textAlign = 'center';
    context.fillText(note, side / 2, side / 2 + 6);
    return radius;
  }
  view.land = land;
  view.x0 = centre.x - radius;
  view.z0 = centre.z - radius;
  view.k = side / (radius * 2);
  view.w = view.h = side;
  view.u = 2;
  view.mini = true;
  paintSheet(context, view);
  if (waypoint) {
    // the waypoint's pip, pinned to the rim when out of range
    let dx = waypoint.x - centre.x,
      dz = waypoint.z - centre.z;
    const distance = Math.hypot(dx, dz),
      lim = radius * RIM_SHARE;
    if (distance > lim) {
      dx *= lim / distance;
      dz *= lim / distance;
    }
    drawGlyph(context, 'waypoint', side / 2 + ((dx / radius) * side) / 2, side / 2 + ((dz / radius) * side) / 2, 1.7);
  }
  paintMapVisitor(context, side / 2, side / 2, sign, centre.yaw, { breathe: false }); // drawn a few times a second: a halo that breathed would step
  context.fillStyle = NORTH_INK;
  context.font = '600 20px ' + font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 5;
  context.lineJoin = 'round';
  context.strokeStyle = 'rgba(6,12,14,.8)';
  context.strokeText('N', side / 2, 17);
  context.fillText('N', side / 2, 17);
  return radius;
}
