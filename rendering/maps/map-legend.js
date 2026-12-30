/**
 * The legends beside a map's sheets: rows of a glyph and a label (each row of a land's legend a switch for the layer it
 * names), the colours of a land's ground read off its own sheet, and the first names of its rivers or roads.
 *
 * ```js
 * const list = document.createElement('div');
 * list.innerHTML = mapLegendRows([{ id: 'roads', label: 'Roads' }, { id: 'water', label: 'Water' }], 'button');
 * ```
 *
 * @level page
 * @need a legend beside my map whose rows switch its layers
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * One row of a legend: the layer's glyph on a small canvas, its label and an optional note.
 *
 * @param {string} tag The row's element, `'button'` for a switch or `'div'` for a plain row.
 * @param {string} id The layer id, also the glyph drawn.
 * @param {string} label
 * @param {string} [note]
 * @returns {string} The row's markup.
 */
export function mapLegendRow(tag, id, label, note) {
  return `<${tag} class="lg" data-layer="${id}"><canvas width="48" height="48" data-glyph="${id}"></canvas><span>${label}${note ? `<small>${note}</small>` : ''}</span></${tag}>`;
}

/**
 * The rows of a legend, under a heading each time the rows' `group` changes; rows without one stand under none.
 *
 * @param {{ id: string, label: string, group?: string, note?: string }[]} list
 * @param {string} tag The rows' element (see {@link mapLegendRow}).
 * @param {(row: object) => string} [note] A row's note, where the row gives none.
 * @param {(row: object) => string} [after] Markup that stands under a row (the swatches of the ground under the ground's row).
 * @returns {string} The rows' markup.
 */
export function mapLegendRows(list, tag, note = () => '', after = () => '') {
  let html = '',
    group = '';
  for (const r of list) {
    if (r.group && r.group !== group) html += `<h4>${(group = r.group)}</h4>`;
    html += mapLegendRow(tag, r.id, r.label, r.note ?? note(r)) + after(r);
  }
  return html;
}

/**
 * Draws each `canvas[data-glyph]` under an element: its glyph at twice the size, centred in its 24-point square.
 *
 * @param {Element} el
 * @param {(g: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number) => void} drawGlyph
 */
export function drawLegendGlyphs(el, drawGlyph) {
  el.querySelectorAll('canvas[data-glyph]').forEach(canvas => {
    const g = canvas.getContext('2d');
    g.scale(2, 2);
    drawGlyph(g, canvas.dataset.glyph, 12, 12, 1);
  });
}

/**
 * Makes a legend's rows the switches of their layers: a click on a row flips its layer and greys a row switched off.
 *
 * @param {Element} el The legend.
 * @param {Record<string, boolean>} layers The layers, changed in place.
 * @param {(id: string) => void} [onToggle] Told of each flip.
 */
export function bindLegendSwitches(el, layers, onToggle) {
  el.addEventListener('click', e => {
    const button = e.target.closest('[data-layer]');
    if (!button) return;
    const id = button.dataset.layer;
    layers[id] = !layers[id];
    button.classList.toggle('off', !layers[id]);
    onToggle?.(id);
  });
}

/**
 * Greys the rows of a legend whose layers are switched off.
 *
 * @param {Element} el The legend.
 * @param {Record<string, boolean>} layers
 */
export function markLegendSwitches(el, layers) {
  el.querySelectorAll('[data-layer]').forEach(b => b.classList.toggle('off', !layers[b.dataset.layer]));
}

/**
 * The colours of a land's ground as legend swatches: each the colour of the land's own sheet, averaged over a square
 * where a named place lies and named for it; water once, under its own label. Places whose squares overlap one already
 * read are passed over.
 *
 * @param {{ stride: number, size: number, x0: number, z0: number, depth: (index: number) => number }} land The land's
 *   baked grid: `stride` points a side over `size` metres, and the water's depth at a point.
 * @param {{ x: number, z: number, name: string }[]} places The places to read the ground at, in order.
 * @param {(index: number, out: number[]) => number[]} shade The sheet's shaded colour at a grid point, into `out`.
 * @param {object} [options]
 * @param {string} [options.water='Water'] The label of the water's swatch.
 * @param {number} [options.patch=9] The side, in grid points, of the square a colour is averaged over.
 * @returns {string} The swatches' markup.
 */
export function landSwatches(land, places, shade, { water: waterLabel = 'Water', patch = 9 } = {}) {
  const n = land.stride,
    perMetre = (n - 1) / land.size,
    half = patch >> 1,
    seen = [],
    rgb = [0, 0, 0];
  let html = '',
    water = false;
  for (const loc of places) {
    const i = clamp(Math.round((loc.x - land.x0) * perMetre), half, n - 1 - half),
      j = clamp(Math.round((loc.z - land.z0) * perMetre), half, n - 1 - half),
      wet = land.depth(j * n + i) > 0;
    if (seen.some(q => Math.hypot(q[0] - i, q[1] - j) < patch) || (wet && water)) continue;
    seen.push([i, j]);
    water = water || wet;
    const sum = [0, 0, 0];
    for (let dj = -half; dj <= half; dj++)
      for (let di = -half; di <= half; di++) {
        shade((j + dj) * n + i + di, rgb);
        for (let c = 0; c < 3; c++) sum[c] += rgb[c];
      }
    html += `<span><i style="background:rgb(${sum.map(v => Math.round(v / (patch * patch))).join()})"></i>${wet ? waterLabel : loc.name}</span>`;
  }
  return `<div class="sw">${html}</div>`;
}

/**
 * The first few names of a list of named things, and an ellipsis if there are more.
 *
 * @param {{ name?: string }[]} list
 * @param {number} [count=3]
 * @returns {string}
 */
export function firstNames(list, count = 3) {
  const names = list.map(r => r.name).filter(Boolean);
  return names.slice(0, count).join(', ') + (names.length > count ? ', …' : '');
}
