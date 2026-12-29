/**
 * Draws a graph that has been laid out on a 2D canvas: quiet links, nodes in their kind's colour and sized by how much is linked to them,
 * and names, the most linked first, none over another. A node in focus lights itself, its links and what they lead to, and dims the rest.
 * The canvas's context comes in as a parameter: nothing here asks for a document.
 *
 * ```js
 * import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
 * import { createGraphPainter, GRAPH_LOOK } from 'roamwright/runtime/graph/graph-paint.js';
 *
 * const graph = createGraph({ nodes: [{ id: 'a' }, { id: 'b' }], links: [{ from: 'a', to: 'b' }] });
 * const painter = createGraphPainter(graph);
 * painter.draw(document.createElement('canvas').getContext('2d'), {
 *   width: 300,
 *   height: 150,
 *   camera: { x: 0, y: 0, scale: 1, fitScale: 1 }, // createGraphCamera
 *   places: { x: [-60, 60], y: [0, 0] }, // layOutGraph
 *   radius: [6, 6],
 *   shown: graph.shown(),
 *   look: GRAPH_LOOK,
 * });
 * ```
 *
 * @module
 * @level page
 * @need a graph on a canvas of one's own
 */

import { PAGE_THEME } from '../pages/page-theme.js';
import { screenRadius } from './graph-camera.js';
import { createLabelPlacer } from './graph-labels.js';

const TURN = Math.PI * 2;
const FADED = 1, // how a node stands in the frame; 0: not in it
  LIT = 2;
const NEAREST_NAMES = 4; // pixels clear round a name, however close the view
const FAR_DRAG = 0.5; // of the view: dragged further than this, the names are chosen anew
const FAR_ZOOM = 1.15; // zoomed by more than this too; until then those that stand keep their side, or go where it grows too narrow
/** What of a frame the names' places hang on, beside its zoom. */
const PLACES_NAMES = ['width', 'height', 'places', 'radius', 'shown', 'look', 'focus', 'chosen', 'labelsFrom', 'labelsApart'];

/**
 * @typedef {object} GraphLook What a graph is drawn in.
 * @property {string} link The links.
 * @property {string} rim The line round each node.
 * @property {string} label The names.
 * @property {string} labelDim Those out of focus.
 * @property {string} halo What parts a name from the drawing under it.
 * @property {string} ring The line round the chosen node.
 * @property {string} font The names' font, as CSS writes it, its size in pixels.
 */

/**
 * The default look, on the default paper.
 * @type {Readonly<GraphLook>}
 */
export const GRAPH_LOOK = Object.freeze({
  link: PAGE_THEME.line,
  rim: PAGE_THEME.paper,
  label: PAGE_THEME.text,
  labelDim: PAGE_THEME.dim,
  halo: PAGE_THEME.paper,
  ring: PAGE_THEME.text,
  font: `12px ${PAGE_THEME.font}`,
});

/**
 * @typedef {object} GraphFrame What one drawing shows.
 * @property {number} width The view's size, in CSS pixels (the context's transform is set to them).
 * @property {number} height
 * @property {{ x: number, y: number, scale: number, fitScale: number }} camera
 * @property {{ x: ArrayLike<number>, y: ArrayLike<number> }} places Where each node stands.
 * @property {ArrayLike<number>} radius Each node's radius with the whole graph in view, in CSS pixels.
 * @property {import('./graph-data.js').GraphShown} shown What is shown.
 * @property {GraphLook} look
 * @property {number} [focus=-1] The node in focus.
 * @property {number} [chosen=-1] The chosen node, which has a ring.
 * @property {Uint8Array | null} [lit=null] With a focus: 1 for it and all it is linked to.
 * @property {number} [labelsFrom=5] The smallest radius on screen that is named outside a focus.
 * @property {number} [labelsApart=14] The pixels kept clear round a name with the whole graph in view; fewer the closer one comes.
 */

/**
 * Makes a painter for a graph. It holds its memory between drawings, so a frame allocates nothing however large the graph is.
 *
 * @param {import('./graph-data.js').Graph} graph
 * @param {object} [options]
 * @param {(context: CanvasRenderingContext2D, node: object, x: number, y: number, radius: number, color: string, isLit: boolean) => void}
 *   [options.mark] Draws a node in place of the disc (a portrait, a shield), at its place on screen.
 * @param {(context: CanvasRenderingContext2D, link: object, x1: number, y1: number, x2: number, y2: number, isLit: boolean) => void}
 *   [options.line] Draws a link in place of the plain line (an arrow, a broken line).
 * @returns {GraphPainter}
 */
export function createGraphPainter(graph, options) {
  return new GraphPainter(graph, options);
}

/** Draws a graph; {@link createGraphPainter} makes one. */
export class GraphPainter {
  /**
   * @param {import('./graph-data.js').Graph} graph
   * @param {Parameters<typeof createGraphPainter>[1]} [options]
   */
  constructor(graph, { mark = null, line = null } = {}) {
    this.graph = graph;
    this._mark = mark;
    this._line = line;
    const count = graph.nodes.length;
    this._x = new Float32Array(count); // on screen, this frame
    this._y = new Float32Array(count);
    this._r = new Float32Array(count);
    this._state = new Uint8Array(count);
    this._from = Uint32Array.from(graph.links, link => link.from);
    this._to = Uint32Array.from(graph.links, link => link.to);
    this._byDegree = Uint32Array.from(graph.nodes.keys()).sort((a, b) => graph.nodes[b].degree - graph.nodes[a].degree || a - b);
    this._kinds = [...new Set(graph.nodes.map(node => node.kind))].map(id => ({
      color: graph.kind(id)?.color ?? null,
      members: Uint32Array.from(graph.nodes.keys()).filter(i => graph.nodes[i].kind === id),
    }));
    this._colors = graph.nodes.map(node => graph.kind(node.kind)?.color ?? null);
    this._widths = new Float32Array(count); // of the names in the look's font; -1 until measured
    this._look = null;
    this._lineHeight = 0;
    this._labels = createLabelPlacer();
    this._chosenFor = { x: 0, y: 0, scale: 0, fitScale: 0 }; // the frame the names were chosen in
    this._placedScale = 0; // the zoom they were last placed at
    this._placeRoom = { lineHeight: 0, apart: 0 }; // these two told anew, not made anew, for each name
    this._placeHow = { before: 0, always: false, isOnlyNamed: false };
    this._named = new Uint32Array(count); // who has a name in it, and where: on the drawing, as large as its zoom has it
    this._namedCount = 0;
    this._left = new Float64Array(count);
    this._top = new Float64Array(count);
    this._sides = new Uint8Array(count); // which side of its node each name stands on; 0 where it has none
  }

  /**
   * Draws the graph as the camera sees it.
   *
   * @param {CanvasRenderingContext2D} context
   * @param {GraphFrame} frame
   * @returns {number} How many names were drawn.
   */
  draw(context, frame) {
    this._place(frame);
    context.clearRect(0, 0, frame.width, frame.height);
    this._drawLinks(context, frame);
    this._drawNodes(context, frame);
    return this._drawLabels(context, frame);
  }

  // Where each node stands on screen, and whether it is lit, faded or not in the frame
  _place({ width, height, camera, places, radius, shown, lit = null }) {
    const { _x, _y, _r, _state } = this,
      { x, y } = places;
    for (let i = 0; i < _x.length; i++) {
      const sx = (x[i] - camera.x) * camera.scale + width / 2,
        sy = (y[i] - camera.y) * camera.scale + height / 2,
        r = screenRadius(radius[i], camera);
      _x[i] = sx;
      _y[i] = sy;
      _r[i] = r;
      const isIn = shown.nodes[i] && sx + r >= 0 && sy + r >= 0 && sx - r <= width && sy - r <= height;
      _state[i] = !isIn ? 0 : lit && !lit[i] ? FADED : LIT;
    }
  }

  // All of them quiet, or with a focus the rest fainter still and its own in its colour
  _drawLinks(context, frame) {
    const { look, focus = -1, lit = null } = frame;
    context.lineWidth = 0.75;
    context.strokeStyle = look.link;
    context.globalAlpha = lit ? 0.25 : 1;
    if (!this._line) context.beginPath();
    for (let link = 0; link < this._from.length; link++)
      if (!lit || (this._from[link] !== focus && this._to[link] !== focus)) this._drawLink(context, frame, link, false);
    if (!this._line) context.stroke();
    if (lit) {
      context.lineWidth = 1.4;
      context.strokeStyle = this._colors[focus] ?? look.ring;
      context.globalAlpha = 0.85;
      if (!this._line) context.beginPath();
      for (const link of this.graph.around[focus]) this._drawLink(context, frame, link, true);
      if (!this._line) context.stroke();
    }
    context.globalAlpha = 1;
  }

  // One link, unless it is hidden or wholly to one side of the view
  _drawLink(context, { width, height, shown }, link, isLit) {
    if (!shown.links[link]) return;
    const from = this._from[link],
      to = this._to[link],
      x1 = this._x[from],
      y1 = this._y[from],
      x2 = this._x[to],
      y2 = this._y[to];
    if ((x1 < 0 && x2 < 0) || (y1 < 0 && y2 < 0) || (x1 > width && x2 > width) || (y1 > height && y2 > height)) return;
    if (this._line) this._line(context, this.graph.links[link], x1, y1, x2, y2, isLit);
    else {
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
    }
  }

  // One path a kind, the faded first so that the lit stand over them
  _drawNodes(context, { look, chosen = -1 }) {
    context.lineWidth = 1;
    context.strokeStyle = look.rim;
    for (let state = FADED; state <= LIT; state++) {
      context.globalAlpha = state === FADED ? 0.22 : 1;
      for (const { color, members } of this._kinds) this._drawMembers(context, members, color ?? look.label, state);
    }
    context.globalAlpha = 1;
    if (chosen < 0 || !this._state[chosen]) return;
    context.lineWidth = 2;
    context.strokeStyle = look.ring;
    context.beginPath();
    context.arc(this._x[chosen], this._y[chosen], this._r[chosen] + 3.5, 0, TURN);
    context.stroke();
  }

  _drawMembers(context, members, color, state) {
    const { _x, _y, _r, _state, _mark } = this;
    let isBegun = false;
    for (let k = 0; k < members.length; k++) {
      const i = members[k];
      if (_state[i] !== state) continue;
      if (_mark) {
        _mark(context, this.graph.nodes[i], _x[i], _y[i], _r[i], color, state === LIT);
        continue;
      }
      if (!isBegun) {
        context.fillStyle = color;
        context.beginPath();
        isBegun = true;
      }
      context.moveTo(_x[i] + _r[i], _y[i]);
      context.arc(_x[i], _y[i], _r[i], 0, TURN);
    }
    if (!isBegun) return;
    context.fill();
    context.stroke();
  }

  // Names in their places, which stay while the view is dragged. Zoomed a little, the names that stand are placed again; which nodes have
  // one is found anew when the view has moved far or shows something else.
  _drawLabels(context, frame) {
    const { width, height, camera, look, lit = null } = frame,
      across = width / 2 - camera.x * camera.scale, // from the names' places to the screen
      down = height / 2 - camera.y * camera.scale;
    context.font = look.font;
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 3;
    context.strokeStyle = look.halo;
    if (this._isFarFromChosen(frame)) this._placeLabels(context, frame, false);
    else if (camera.scale !== this._placedScale) this._placeLabels(context, frame, true);
    const middle = this._lineHeight / 2;
    let drawn = 0;
    for (let k = 0; k < this._namedCount; k++) {
      const i = this._named[k],
        left = this._left[i] + across,
        top = this._top[i] + down;
      if (left > width || top > height || left + this._widths[i] < 0 || top + 2 * middle < 0) continue;
      const { name } = this.graph.nodes[i];
      context.fillStyle = lit && !lit[i] ? look.labelDim : look.label;
      context.strokeText(name, left, top + middle);
      context.fillText(name, left, top + middle);
      drawn++;
    }
    return drawn;
  }

  // Whether the frame is another than the one the names were chosen in, by more than a little dragging and zooming; it is that one then
  _isFarFromChosen(frame) {
    const last = this._chosenFor,
      { x, y, scale, fitScale } = frame.camera;
    let isFar =
      last.fitScale !== fitScale ||
      scale > last.scale * FAR_ZOOM ||
      scale < last.scale / FAR_ZOOM ||
      Math.abs(last.x - x) * scale > frame.width * FAR_DRAG ||
      Math.abs(last.y - y) * scale > frame.height * FAR_DRAG;
    for (const what of PLACES_NAMES) {
      isFar ||= last[what] !== frame[what];
      last[what] = frame[what];
    }
    if (isFar) Object.assign(last, frame.camera);
    return isFar;
  }

  // The focus and the chosen first, then what is lit, then the rest, each the most linked first
  _placeLabels(context, frame, isOnlyNamed) {
    const { width, height, camera, look, focus = -1, chosen = -1, lit = null, labelsFrom = 5, labelsApart = 14 } = frame,
      { scale, fitScale } = camera,
      left = camera.x * scale - width / 2, // the view, on the drawing as large as this zoom has it
      top = camera.y * scale - height / 2;
    if (this._look !== look) this._takeLook(look);
    // the further away, the fewer names: each has more room round it
    this._placeRoom.lineHeight = this._lineHeight;
    this._placeRoom.apart = Math.max(NEAREST_NAMES, (labelsApart * fitScale) / scale);
    this._labels.begin(left, top, left + width, top + height, this._placeRoom);
    this._placeHow.isOnlyNamed = isOnlyNamed;
    this._placedScale = scale;
    this._namedCount = 0;
    if (focus >= 0) this._placeLabel(context, frame, focus, true);
    if (chosen >= 0 && chosen !== focus) this._placeLabel(context, frame, chosen, true);
    if (lit) for (const i of this._byDegree) if (lit[i] && i !== focus && i !== chosen) this._placeLabel(context, frame, i, false);
    for (const i of this._byDegree) {
      if (lit?.[i] || i === focus || i === chosen) continue;
      if (this._r[i] >= labelsFrom) this._placeLabel(context, frame, i, false);
      else this._sides[i] = 0;
    }
  }

  _placeLabel(context, { width, height, camera, places, shown }, i, always) {
    const how = this._placeHow;
    how.before = this._sides[i];
    how.always = always;
    this._sides[i] = 0;
    // beyond the view as far as it can be dragged before they are chosen anew
    const reach = 0.5 + FAR_DRAG;
    if (!shown.nodes[i] || !(Math.abs(this._x[i] - width / 2) < width * reach && Math.abs(this._y[i] - height / 2) < height * reach))
      return;
    const x = places.x[i] * camera.scale,
      y = places.y[i] * camera.scale;
    if (this._widths[i] < 0) this._widths[i] = context.measureText(this.graph.nodes[i].name).width;
    this._labels.keepClear(x, y, this._r[i]); // a name may cover a smaller node than its own, never a larger one
    if (how.isOnlyNamed && !how.before) return;
    this._sides[i] = this._labels.place(x, y, this._r[i], this._widths[i], how);
    if (!this._sides[i]) return;
    this._named[this._namedCount++] = i;
    this._left[i] = this._labels.left;
    this._top[i] = this._labels.top;
  }

  // Another look may have another font, whose names are of other widths
  _takeLook(look) {
    this._look = look;
    this._widths.fill(-1);
    this._lineHeight = parseFloat(look.font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '12') + 2;
  }
}
