/**
 * The mini-map: a small round of the land about the visitor, north up, with the mark they are led to pinned to its rim
 * when it lies further off, and the visitor's sign at its middle. Where there is no land to show (a room, a place of its
 * own) it writes that place's name instead.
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
 * @param {object} [options.land] The land they are in.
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
  if (canvas.width !== px) canvas.width = canvas.height = px; // the canvas follows the size the page gives it, at the screen's density
  const g = canvas.getContext('2d'),
    S = canvas.width,
    baseR = shown * metresPerPixel,
    R = note === null && land?.size ? Math.min(baseR, Math.max(40, land.size * 0.45)) : baseR;
  if (note !== null) {
    g.fillStyle = GROUND;
    g.fillRect(0, 0, S, S);
    g.fillStyle = NOTE_INK;
    g.font = 'italic 22px ' + font;
    g.textAlign = 'center';
    g.fillText(note, S / 2, S / 2 + 6);
    return R;
  }
  view.land = land;
  view.x0 = centre.x - R;
  view.z0 = centre.z - R;
  view.k = S / (R * 2);
  view.w = view.h = S;
  view.u = 2;
  view.mini = true;
  paintSheet(g, view);
  if (waypoint) {
    // the waypoint's pip, pinned to the rim when out of range
    let dx = waypoint.x - centre.x,
      dz = waypoint.z - centre.z;
    const d = Math.hypot(dx, dz),
      lim = R * RIM_SHARE;
    if (d > lim) {
      dx *= lim / d;
      dz *= lim / d;
    }
    drawGlyph(g, 'waypoint', S / 2 + ((dx / R) * S) / 2, S / 2 + ((dz / R) * S) / 2, 1.7);
  }
  paintMapVisitor(g, S / 2, S / 2, sign, centre.yaw, false); // drawn a few times a second: a halo that breathed would step
  g.fillStyle = NORTH_INK;
  g.font = '600 20px ' + font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(6,12,14,.8)';
  g.strokeText('N', S / 2, 17);
  g.fillText('N', S / 2, 17);
  return R;
}
