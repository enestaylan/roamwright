/**
 * Collision-avoiding 2D map label placement. Offer names in descending priority order: each takes
 * the first candidate spot clear of reserved marks and previously placed names, or is skipped
 * (unless `must: true`, in which case it takes the least-overlapping in-bounds spot).
 * @module
 */
import { clamp } from '../math/scalar.js';
import { DEFAULT_MAP_FONT, drawMapLabel } from './map-glyphs.js';

const SIDES = [
  [0, -1, 0],
  [1, 0, 1],
  [0, 1, 0],
  [-1, 0, -1],
  [0, -1.9, 0],
  [0, 1.9, 0],
];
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
 * cleanly above all map features.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width Sheet canvas width in pixels.
 * @param {number} height Sheet canvas height in pixels.
 * @param {number} u Physical pixels per CSS pixel.
 * @param {object} [options]
 * @param {string} [options.font=DEFAULT_MAP_FONT]
 * @param {Array<[number, number, number, number]>} [options.reserved] Initial obstacle boxes `[x0, y0, x1, y1]`; defaults to the top-right zoom-button corner.
 * @param {(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, italic?: boolean, color?: string, align?: CanvasTextAlign) => void} [options.drawLabel]
 * @returns {{ keep: (x: number, y: number, r: number) => void, beside: (text: string, x: number, y: number, px: number, o?: object) => { x: number, y: number } | null,
 *   on: (text: string, x: number, y: number, px: number, o?: object) => { x: number, y: number } | null, flush: () => void }}
 */
export function createMapLabelSet(
  ctx,
  width,
  height,
  u,
  {
    font = DEFAULT_MAP_FONT,
    reserved = [[width - 50 * u, 0, width, 92 * u]],
    drawLabel = (g, text, x, y, px, italic, color, align) => drawMapLabel(g, text, x, y, px, { italic, color, align, font }),
  } = {},
) {
  const taken = reserved.map(box => [...box]);
  const written = [];

  const overlap = box => {
    let sum = 0;
    for (let i = 0; i < taken.length; i++) {
      const o = taken[i];
      sum += Math.max(0, Math.min(box[2], o[2]) - Math.max(box[0], o[0])) * Math.max(0, Math.min(box[3], o[3]) - Math.max(box[1], o[1]));
    }
    return sum;
  };
  const inside = box => box[0] >= 0 && box[2] <= width && box[1] >= 0 && box[3] <= height;
  const within = (c, half, size) => clamp(c, Math.min(half, size / 2), Math.max(size - half, size / 2));

  const write = (box, text, x, y, px, o, align) => {
    taken.push(box);
    written.push({ text, x, y, px, o, align });
    return { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 };
  };

  const measureWidth = (text, px, italic) => {
    ctx.font = (italic ? 'italic ' : '') + px + 'px ' + font;
    return ctx.measureText(text).width;
  };

  return {
    keep(x, y, r) {
      taken.push([x - r, y - r, x + r, y + r]);
    },
    beside(text, x, y, px, o = {}) {
      const tw = measureWidth(text, px, o.italic);
      const th = px * 1.15;
      const gap = (o.gap ?? 15) * u;
      let best = null;
      let least = Infinity;
      for (let i = 0; i < SIDES.length; i++) {
        const [sx, sy, anchor] = SIDES[i];
        const ax = x + sx * gap * 0.67;
        const cx = ax + (anchor * tw) / 2;
        const cy = y + sy * gap;
        const box = [cx - tw / 2 - 3 * u, cy - th / 2, cx + tw / 2 + 3 * u, cy + th / 2];
        const align = anchor > 0 ? 'left' : anchor < 0 ? 'right' : 'center';
        if (!inside(box)) continue;
        const covered = overlap(box);
        if (covered === 0) return write(box, text, ax, cy, px, o, align);
        if (covered < least) {
          least = covered;
          best = { box, ax, cy, align };
        }
      }
      if (!o.must) return null;
      if (best) return write(best.box, text, best.ax, best.cy, px, o, best.align);
      const cy = y - gap;
      const cx = within(x, tw / 2 + 3 * u, width);
      const my = within(cy, th / 2, height);
      return write([cx - tw / 2 - 3 * u, my - th / 2, cx + tw / 2 + 3 * u, my + th / 2], text, cx, my, px, o, 'center');
    },
    on(text, x, y, px, o = {}) {
      const tw = measureWidth(text, px, o.italic);
      const th = px * 1.15;
      const c = Math.abs(Math.cos(o.turn || 0));
      const s = Math.abs(Math.sin(o.turn || 0));
      const bw = tw * c + th * s + 6 * u;
      const bh = tw * s + th * c;
      if (x < -bw / 2 || x > width + bw / 2) return null;
      const cx = within(x, bw / 2, width);
      let best = null;
      let least = Infinity;
      const heights = o.alt ? [y, ...o.alt] : [y];
      const slides = o.must ? SLIDES : SLIDES.slice(0, 1);
      for (let hi = 0; hi < heights.length; hi++) {
        const at = heights[hi];
        for (let si = 0; si < slides.length; si++) {
          const slide = slides[si];
          for (let ni = 0; ni < NUDGES.length; ni++) {
            const n = NUDGES[ni];
            const sx = within(cx + slide * bw, bw / 2, width);
            const cy = at + n * th;
            const box = [sx - bw / 2, cy - bh / 2, sx + bw / 2, cy + bh / 2];
            if (box[1] < 0 || box[3] > height) continue;
            const covered = overlap(box);
            if (covered === 0) return write(box, text, sx, cy, px, o);
            if (covered < least) {
              least = covered;
              best = { box, sx, cy };
            }
          }
        }
      }
      if (!o.must) return null;
      if (best) return write(best.box, text, best.sx, best.cy, px, o);
      const cy = within(y, bh / 2, height);
      return write([cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2], text, cx, cy, px, o);
    },
    flush() {
      for (let i = 0; i < written.length; i++) {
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
    },
  };
}
