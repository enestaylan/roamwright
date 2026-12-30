/**
 * Collision-avoiding 2D map label placement. Offer names in descending priority order: each takes
 * the first candidate spot clear of reserved marks and previously placed names, or is skipped
 * (unless `must: true`, in which case it takes the least-overlapping in-bounds spot, over marks before over another name).
 *
 * ```js
 * const names = createMapLabelSet(canvas.getContext('2d'), 600, 400, 1);
 * names.keep(120, 90, 8); // a mark that no name may cover
 * names.beside('Low Haven', 120, 90, 13, { must: true });
 * names.on(spacedCaps('The Downs'), 300, 200, 15); // "T H E  D O W N S"
 * names.flush(); // last, over all that was painted
 * ```
 *
 * @level page
 * @need names on a drawn map that keep clear of one another
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { DEFAULT_MAP_FONT, drawMapLabel } from './map-glyphs.js';

const SIDES = [
  [0, -1, 0],
  [1, 0, 1],
  [0, 1, 0],
  [-1, 0, -1],
  [0, -1.9, 0],
  [0, 1.9, 0],
];
// Further spots for a name that must be written, looked at only when each one beside its mark would cover another name: a name
// further out than it needs to be reads as the next mark's.
const FAR_SIDES = [
  [0.8, -0.9, 1],
  [0.8, 0.9, 1],
  [-0.8, 0.9, -1],
  [-0.8, -0.9, -1],
  [0.8, -1.7, 1],
  [0.8, 1.7, 1],
  [-0.8, 1.7, -1],
  [-0.8, -1.7, -1],
];
const MUST_SIDES = [...SIDES, ...FAR_SIDES];
// The rim has little space above and below. Try a larger horizontal gap to clear the marks directly beside the arrow.
const RIM_SIDES = [...SIDES, [1.8, -1.7, 1], [-1.8, -1.7, -1], [1.8, 1.7, 1], [-1.8, 1.7, -1]];
const OVER_NAME = 50; // how much worse a name lies over another name, which leaves both unreadable, than over a mark
const NUDGES = [0, -1, 1, -2, 2];
const SLIDES = [0, -0.5, 0.5];

/**
 * Formats a region or continent name in wide-tracked capitals (`"A B C"`).
 *
 * @param {string} name
 * @returns {string}
 */
export function spacedCaps(name) {
  return name.toUpperCase().split('').join(' ');
}

/**
 * Computes an upright rotation angle in radians along the segment from `(ax, ay)` to `(bx, by)`.
 *
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @returns {number} Angle in `[-PI/2, PI/2]`.
 */
export function turnAlongLine(ax, ay, bx, by) {
  const t = Math.atan2(by - ay, bx - ax);
  return t > Math.PI / 2 ? t - Math.PI : t < -Math.PI / 2 ? t + Math.PI : t;
}

/**
 * Creates a deferred collision-aware label set for a map sheet of `width` by `height` physical pixels.
 * Call `keep`, `beside`, and `on` while painting the sheet, then `flush()` last so every label renders
 * cleanly above all map features. Pass `{ rim: true }` to `beside` to try diagonal positions as well
 * without requiring a label when all its positions are occupied.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width Sheet canvas width in pixels.
 * @param {number} height Sheet canvas height in pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {string | null} [options.ink] The colour of a name that is given none; `halo` that of its edge. Light on a dark edge unless given.
 * @param {string} [options.halo]
 * @param {Array<[number, number, number, number]>} [options.reserved] Initial obstacle boxes `[x0, y0, x1, y1]`; defaults to the top-right zoom-button corner.
 * @param {boolean} [options.round=false] Whether the sheet is shown as the circle within it, as a mini-map is: `beside` then keeps names from its rim.
 * @param {(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, italic?: boolean, color?: string, align?: CanvasTextAlign) => void} [options.drawLabel]
 * @returns {{ keep: (x: number, y: number, r: number) => void, beside: (text: string, x: number, y: number, px: number, o?: object) => { x: number, y: number } | null,
 *   on: (text: string, x: number, y: number, px: number, o?: object) => { x: number, y: number } | null, flush: () => void,
 *   flushSteps: (each: number) => Generator<number, void> }} `flushSteps(each)` is `flush` as work that rests after every `each` names, and says
 *   at each rest how many it has written since the last.
 */
export function createMapLabelSet(
  ctx,
  width,
  height,
  u,
  {
    font = DEFAULT_MAP_FONT,
    ink = null,
    halo = undefined,
    reserved = [[width - 50 * u, 0, width, 92 * u]],
    round = false,
    drawLabel = (g, text, x, y, px, italic, color, align) =>
      drawMapLabel(g, text, x, y, px, { italic, color: color ?? ink, halo, align, font }),
  } = {},
) {
  const taken = reserved.map(box => [...box]);
  const names = new Set(); // the boxes of `taken` that hold a name
  const written = [];

  const overlap = box => {
    let sum = 0;
    for (let i = 0; i < taken.length; i++) {
      const options = taken[i];
      const area =
        Math.max(0, Math.min(box[2], options[2]) - Math.max(box[0], options[0])) *
        Math.max(0, Math.min(box[3], options[3]) - Math.max(box[1], options[1]));
      if (area > 0) sum += names.has(options) ? area * OVER_NAME : area;
    }
    return sum;
  };
  const coversName = box => {
    for (const o of names) if (box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3]) return true;
    return false;
  };
  // from the sheet's middle to the corner of a box that lies furthest out, as shares of the half width and height
  const reachOf = box =>
    Math.hypot(
      Math.max(Math.abs(box[0] * 2 - width), Math.abs(box[2] * 2 - width)) / width,
      Math.max(Math.abs(box[1] * 2 - height), Math.abs(box[3] * 2 - height)) / height,
    );
  const inside = box => (round ? reachOf(box) <= 1 : box[0] >= 0 && box[2] <= width && box[1] >= 0 && box[3] <= height);
  const within = (c, half, size) => clamp(c, Math.min(half, size / 2), Math.max(size - half, size / 2));

  const write = (box, text, x, y, px, options, align) => {
    taken.push(box);
    names.add(box);
    written.push({ text, x, y, px, o: options, align });
    return { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 };
  };

  const measureWidth = (text, px, italic) => {
    ctx.font = (italic ? 'italic ' : '') + px + 'px ' + font;
    return ctx.measureText(text).width;
  };

  function* flushSteps(each) {
    for (let i = 0; i < written.length; i++) {
      if (i % each === 0) yield i && each;
      const n = written[i];
      if (!n.o.turn) {
        drawLabel(ctx, n.text, n.x, n.y, n.px, n.o.italic, n.o.color, n.align);
        continue;
      }
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.o.turn);
      drawLabel(ctx, n.text, 0, 0, n.px, n.o.italic, n.o.color);
      ctx.restore();
    }
  }

  return {
    keep(x, y, r) {
      taken.push([x - r, y - r, x + r, y + r]);
    },
    beside(text, x, y, px, options = {}) {
      const textWidth = measureWidth(text, px, options.italic);
      const textHeight = px * 1.15;
      const gap = (options.gap ?? 15) * u;
      let best = null;
      let least = Infinity;
      const sides = options.must ? MUST_SIDES : options.rim ? RIM_SIDES : SIDES;
      for (let i = 0; i < sides.length; i++) {
        if (options.must && i === SIDES.length && best && !coversName(best.box)) break;
        const [sx, sy, anchor] = sides[i];
        const ax = x + sx * gap * 0.67;
        const cx = ax + (anchor * textWidth) / 2;
        const cy = y + sy * gap;
        const box = [cx - textWidth / 2 - 3 * u, cy - textHeight / 2, cx + textWidth / 2 + 3 * u, cy + textHeight / 2];
        const align = anchor > 0 ? 'left' : anchor < 0 ? 'right' : 'center';
        if (!inside(box)) continue;
        const covered = overlap(box);
        if (covered === 0) return write(box, text, ax, cy, px, options, align);
        if (covered < least) {
          least = covered;
          best = { box, ax, cy, align };
        }
      }
      if (!options.must) return null;
      if (best) return write(best.box, text, best.ax, best.cy, px, options, best.align);
      const cy = y - gap;
      const cx = within(x, textWidth / 2 + 3 * u, width);
      const my = within(cy, textHeight / 2, height);
      return write(
        [cx - textWidth / 2 - 3 * u, my - textHeight / 2, cx + textWidth / 2 + 3 * u, my + textHeight / 2],
        text,
        cx,
        my,
        px,
        options,
        'center',
      );
    },
    on(text, x, y, px, options = {}) {
      const textWidth = measureWidth(text, px, options.italic);
      const textHeight = px * 1.15;
      const cosTurn = Math.abs(Math.cos(options.turn || 0));
      const s = Math.abs(Math.sin(options.turn || 0));
      const boxWidth = textWidth * cosTurn + textHeight * s + 6 * u;
      const boxHeight = textWidth * s + textHeight * cosTurn;
      if (x < -boxWidth / 2 || x > width + boxWidth / 2) return null;
      const cx = within(x, boxWidth / 2, width);
      let best = null;
      let least = Infinity;
      const heights = options.alt ? [y, ...options.alt] : [y];
      const slides = options.must ? SLIDES : SLIDES.slice(0, 1);
      for (let hi = 0; hi < heights.length; hi++) {
        const at = heights[hi];
        for (let si = 0; si < slides.length; si++) {
          const slide = slides[si];
          for (let ni = 0; ni < NUDGES.length; ni++) {
            const n = NUDGES[ni];
            const sx = within(cx + slide * boxWidth, boxWidth / 2, width);
            const cy = at + n * textHeight;
            const box = [sx - boxWidth / 2, cy - boxHeight / 2, sx + boxWidth / 2, cy + boxHeight / 2];
            if (box[1] < 0 || box[3] > height) continue;
            const covered = overlap(box);
            if (covered === 0) return write(box, text, sx, cy, px, options);
            if (covered < least) {
              least = covered;
              best = { box, sx, cy };
            }
          }
        }
      }
      if (!options.must) return null;
      if (best) return write(best.box, text, best.sx, best.cy, px, options);
      const cy = within(y, boxHeight / 2, height);
      return write([cx - boxWidth / 2, cy - boxHeight / 2, cx + boxWidth / 2, cy + boxHeight / 2], text, cx, cy, px, options);
    },
    flush() {
      atOnce(flushSteps(Infinity));
    },
    flushSteps,
  };
}
