/**
 * High-contrast map overlay signs drawn last over every map sheet: the picked-place pulsing pin
 * and the visitor's breathing position beacon with directional sight cone.
 *
 * ```js
 * const pen = canvas.getContext('2d');
 * paintMapPick(pen, 200, 120, 1, 'The mill');
 * paintMapVisitor(pen, 160, 140, 1, 0.6);
 * ```
 *
 * @level page
 * @need a pin on the map where I tapped, and an arrow where I stand
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { DEFAULT_MAP_FONT, drawMapGlyph } from './map-glyphs.js';

const PIN = '#ff6a45';
const INK = 'rgba(6,12,14,.9)';
const RING_SECONDS = 2.2;
const RINGS = 2;
const RING_REACH = 46;
const HEAD = 11;
const STEM = 34;
const NAME_PX = 17;

const YOU_HALO = 24;
const YOU_BREATH = 2.6;
const CONE = 0.62;
const CONE_REACH = 42;

/**
 * Draws an animated selection pin with expanding concentric rings and an optional bold label above it.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Pin foot X in canvas pixels.
 * @param {number} y Pin foot Y in canvas pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {string} [name] Optional title rendered above the pin head.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {number} [options.now] Elapsed seconds for ring animation (defaults to `performance.now() / 1000`).
 */
export function paintMapPick(ctx, x, y, u, name, { font = DEFAULT_MAP_FONT, now } = {}) {
  const t = now ?? performance.now() / 1000;
  ctx.save();
  for (let i = 0; i < RINGS; i++) {
    const s = (t / RING_SECONDS + i / RINGS) % 1;
    const radius = (8 + s * (RING_REACH - 8)) * u;
    ctx.globalAlpha = (1 - s) * 0.9;
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = PIN;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 5 * u, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 2.5 * u;
  ctx.strokeStyle = PIN;
  ctx.stroke();
  const hy = y - STEM * u;
  const headRadius = HEAD * u;
  const side = Math.asin(headRadius / (STEM * u));
  ctx.beginPath();
  ctx.moveTo(x, y - 4 * u);
  ctx.arc(x, hy, headRadius, Math.PI / 2 + side, Math.PI / 2 - side + TAU);
  ctx.closePath();
  ctx.fillStyle = PIN;
  ctx.fill();
  ctx.lineWidth = 2.5 * u;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#fff6ea';
  ctx.beginPath();
  ctx.arc(x, hy, headRadius * 0.38, 0, TAU);
  ctx.fill();
  if (name) {
    ctx.font = 'bold ' + NAME_PX * u + 'px ' + font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.lineWidth = NAME_PX * 0.32 * u;
    ctx.strokeStyle = INK;
    const ny = hy - headRadius - 6 * u;
    ctx.strokeText(name, x, ny);
    ctx.fillStyle = '#ffe2d6';
    ctx.fillText(name, x, ny);
  }
  ctx.restore();
}

/**
 * Keeps a sheet's names off the pin that is drawn last, and off its own name.
 *
 * @param {{ keep: (x: number, y: number, r: number) => void }} names The sheet's label set, before anything is named.
 * @param {number} x Pin foot X in canvas pixels.
 * @param {number} y Pin foot Y in canvas pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {string} [name=''] What stands above the pin.
 */
export function keepOffPick(names, x, y, u, name = '') {
  names.keep(x, y - (STEM / 2) * u, (STEM / 2) * u);
  names.keep(x, y - STEM * u, (HEAD + 3) * u);
  const half = NAME_PX / 2,
    middle = y - (STEM + HEAD + 6 + half) * u,
    reach = Math.max(0, name.length * NAME_PX * 0.29 - half); // about half of its width
  for (let off = -reach; off <= reach; off += NAME_PX) names.keep(x + off * u, middle, half * u);
}

/**
 * Draws the visitor's map marker: a softly breathing blue halo, an optional directional sight wedge
 * (when `yaw !== null`), and the player arrow disc.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Centre X in canvas pixels.
 * @param {number} y Centre Y in canvas pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {number | null} yaw Facing angle in radians (0 = north), or null when direction is unknown.
 * @param {object} [options]
 * @param {boolean} [options.breathe=true] Whether the halo breathes.
 * @param {number} [options.now] The time its breath is taken at, seconds; the page's clock when not given.
 */
export function paintMapVisitor(ctx, x, y, u, yaw, { breathe = true, now = performance.now() / 1000 } = {}) {
  const breath = breathe ? 0.5 + 0.5 * Math.sin((now / YOU_BREATH) * TAU) : 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(64,160,255,${0.16 + 0.14 * breath})`;
  ctx.beginPath();
  ctx.arc(0, 0, (YOU_HALO - 5 + 5 * breath) * u, 0, TAU);
  ctx.fill();
  if (yaw !== null) {
    ctx.rotate(-yaw);
    const cone = ctx.createRadialGradient(0, 0, 4 * u, 0, 0, CONE_REACH * u);
    cone.addColorStop(0, 'rgba(160,215,255,.55)');
    cone.addColorStop(1, 'rgba(160,215,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, CONE_REACH * u, -Math.PI / 2 - CONE, -Math.PI / 2 + CONE);
    ctx.closePath();
    ctx.fill();
  }
  drawMapGlyph(ctx, 'player', 0, 0, u * 1.25);
  ctx.restore();
}
