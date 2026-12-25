/**
 * A graph drawn in an element: laid out, drawn, moved by hand, a node chosen by a tap. It has no search, legend or card, so it can stand in
 * an article, on a card or in a page of one's own; `graph-page.js` is one such page.
 *
 * ```js
 * import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
 * import { createGraphView } from 'roamwright/runtime/graph/graph-view.js';
 *
 * const view = createGraphView({
 *   root: document.body, // its size is the drawing's
 *   graph: createGraph({
 *     nodes: [{ id: 'lantern', name: 'Far Lantern' }, { id: 'ring', name: 'The Ring' }],
 *     links: [{ from: 'lantern', says: 'was built at', to: 'ring' }],
 *   }),
 *   free: false, // it stands in a page one scrolls
 *   onChoose: node => console.log(node?.name),
 * });
 * view.choose('lantern'); // flies to it and lights what it is linked to
 * ```
 *
 * @module
 * @level page
 * @need who is linked to whom, drawn in an article or a page of one's own
 */

import { escapeHtml } from '../pages/html-text.js';
import { applyPageTheme, PAGE_THEME } from '../pages/page-theme.js';
import { blendGraphCamera, createGraphCamera, frameGraph, zoomGraphAt } from './graph-camera.js';
import { nodeRadius } from './graph-data.js';
import { layOutGraphInSlices } from './graph-layout.js';
import { createGraphPainter } from './graph-paint.js';
import { nodeAtPoint } from './graph-pick.js';
import { createGraphPointer } from './graph-pointer.js';
import { addGraphViewStyle } from './graph-style.js';
import { GRAPH_WORDS } from './graph-words.js';

const FLIGHT_MS = 650; // a flight to a chosen node
const BUTTON_ZOOM = 1.8;
const FINGER_REACH = 14; // pixels round a node that a finger may miss it by
const FULL_SIZE = 1100; // a view this wide (or 1.6 times this tall) draws nodes at their full radius
const NO_ROOM = Object.freeze({ right: 0, below: 0 });

/**
 * @typedef {object} GraphViewOptions
 * @property {HTMLElement} root The element it is put in, whose size it takes.
 * @property {import('./graph-data.js').Graph} graph From `createGraph`.
 * @property {number} [step] The furthest step shown (every one when left out).
 * @property {Iterable<string>} [kindsOff] Kinds that are hidden at first.
 * @property {{ x: ArrayLike<number>, y: ArrayLike<number> }} [places] Where each node stands, for a graph that a build or a world has laid
 *   out: it is drawn at once.
 * @property {(input: object) => Promise<{ x: ArrayLike<number>, y: ArrayLike<number> }>} [layout] Lays out `layOutGraph`'s input some other
 *   way, or in a worker (a slice of each frame on this thread when left out).
 * @property {object} [layoutOptions] More of `layOutGraph`'s options (`scaling`, `iterations`, `linLog`, …).
 * @property {(node: object) => number} [radius] A node's radius with the whole graph in view, in pixels (by its number of links).
 * @property {Parameters<typeof createGraphPainter>[1]['mark']} [mark] Draws a node in place of the disc.
 * @property {Parameters<typeof createGraphPainter>[1]['line']} [line] Draws a link in place of the plain line.
 * @property {Partial<import('./graph-paint.js').GraphLook>} [look] What it is drawn in, where the page's look should not say.
 * @property {number} [labelsFrom=5] The smallest radius on screen that is named: 0 names everything there is room for.
 * @property {number} [labelsApart=14] The pixels kept clear round a name with the whole graph in view; fewer the closer one comes.
 * @property {boolean} [free=true] False in a page one scrolls: see `createGraphPointer`.
 * @property {() => { right: number, below: number }} [room] What stands over the drawing at its right and its foot, in pixels: a chosen node
 *   is brought to the middle of what is left.
 * @property {(node: object | null) => void} [onChoose] Told whenever the chosen node changes.
 * @property {Partial<typeof PAGE_THEME>} [theme] Its colours and typefaces.
 * @property {Partial<typeof GRAPH_WORDS>} [words] Its words.
 * @property {(event: PointerEvent | WheelEvent, element: HTMLElement) => number[]} [pointAt] See `createGraphPointer`.
 * @property {object} [host=globalThis] The window: `document`, `requestAnimationFrame`, `ResizeObserver` and the like.
 */

/**
 * Draws a graph in an element.
 *
 * @param {GraphViewOptions} options
 * @returns {GraphView}
 */
export function createGraphView(options) {
  return new GraphView(options);
}

/** A graph in an element; {@link createGraphView} makes one. */
export class GraphView {
  /** @param {GraphViewOptions} options */
  constructor(options) {
    const { root, graph, step = Infinity, kindsOff = [], places = null, look = {}, theme = {}, words = {}, host = globalThis } = options;
    this.graph = graph;
    /** The drawing's size, in CSS pixels. */
    this.width = 0;
    this.height = 0;
    this.camera = createGraphCamera();
    /** @type {import('./graph-data.js').GraphShown} What is shown now. */
    this.shown = graph.shown({ step, kindsOff });
    this._options = {
      layout: input => layOutGraphInSlices(input, { host }),
      layoutOptions: {},
      room: () => NO_ROOM,
      onChoose: () => {},
      labelsFrom: 5,
      labelsApart: 14,
      ...definedOf(options),
    };
    this._host = host;
    this._words = { ...GRAPH_WORDS, ...words };
    this._givenLook = look;
    this._step = step;
    this._kindsOff = kindsOff;
    this._places = null; // { x, y } of every node, NaN where it is not laid out
    this._given = places && { x: Float32Array.from(places.x), y: Float32Array.from(places.y) };
    this._layouts = new Map(); // by step, kept for the visit
    this._ticket = 0; // of the layout asked for last
    this._chosen = -1;
    this._hovered = -1;
    this._isFramed = false;
    this._isGone = false;
    this._frame = 0;
    this._flight = null;
    this._flightFrom = createGraphCamera();
    this._flightTo = createGraphCamera();
    this._ownRadius = options.radius ?? (node => nodeRadius(node.degree));
    this._radius = Float32Array.from(graph.nodes, this._ownRadius);
    this._drawnRadius = Float32Array.from(this._radius); // smaller in a small view, so its nodes stand apart
    this._lit = new Uint8Array(graph.nodes.length);
    this._painter = createGraphPainter(graph, options);
    this._draw = this._draw.bind(this);
    this._makeElement(root, theme);
    this._paint = {
      ...{ width: 0, height: 0, camera: this.camera, places: null, radius: this._drawnRadius, shown: this.shown },
      ...{ look: null, focus: -1, chosen: -1, lit: null, labelsFrom: this._options.labelsFrom, labelsApart: this._options.labelsApart },
    };
    this._resize();
    this._layOut();
  }

  /**
   * The node chosen by a tap or by `choose`.
   *
   * @returns {object | null} As the graph holds it; null when none is chosen.
   */
  get chosen() {
    return this.graph.nodes[this._chosen] ?? null;
  }

  /**
   * Shows the graph up to a step, or without some kinds. What is left out stays as it is.
   *
   * @param {{ step?: number, kindsOff?: Iterable<string> }} what
   */
  show({ step = this._step, kindsOff = this._kindsOff }) {
    const isNewStep = step !== this._step;
    this._step = step;
    this._kindsOff = kindsOff;
    this.shown = this._paint.shown = this.graph.shown({ step, kindsOff });
    this._hovered = -1;
    this._say();
    if (this._chosen >= 0 && !this.shown.nodes[this._chosen]) this.choose(null);
    if (isNewStep) this._layOut();
    this.redraw();
  }

  /**
   * Chooses a node: it is flown to, and lit with what it is linked to.
   *
   * @param {string | null} id Null, or a node that is not shown, chooses none.
   */
  choose(id) {
    const index = this.graph.indexOf.get(id) ?? -1;
    this._chosen = this.shown.nodes[index] ? index : -1;
    this._options.onChoose(this.chosen); // before the flight: what it puts over the drawing takes room
    if (this._chosen >= 0) this.flyTo(id);
    this.redraw();
  }

  /**
   * Brings a node, with what it is linked to, to the middle.
   *
   * @param {string} id
   */
  flyTo(id) {
    const index = this.graph.indexOf.get(id) ?? -1,
      { x, y } = this._places ?? {};
    if (!this.width || !Number.isFinite(x?.[index])) return;
    const target = this._flightTo,
      { fitScale } = this.camera,
      room = this._options.room();
    this._frameOn(target, [index, ...this._linkedTo(index)], room, { margin: 50 });
    target.scale = Math.min(fitScale * 10, Math.max(fitScale * 1.6, target.scale));
    // the node itself at the middle of the room that is left
    target.x = x[index] + room.right / 2 / target.scale;
    target.y = y[index] + room.below / 2 / target.scale;
    this._fly();
  }

  /**
   * Brings all that is shown into view.
   *
   * @param {{ isFlown?: boolean }} [options] False: at once.
   */
  fit({ isFlown = true } = {}) {
    if (!this._places || !this.width) return;
    const target = isFlown ? this._flightTo : this.camera,
      room = this._options.room(),
      shown = [...this.graph.nodes.keys()].filter(i => this.shown.nodes[i]);
    this._frameOn(target, shown, room, { margin: 28, keep: 0.99 });
    target.x += room.right / 2 / target.scale;
    target.y += room.below / 2 / target.scale;
    this.camera.fitScale = this._flightTo.fitScale = target.scale;
    this._isFramed = true;
    if (isFlown) this._fly();
    else this.redraw();
  }

  /**
   * Comes closer to the middle, or goes back from it.
   *
   * @param {number} factor Above 1 comes closer.
   */
  zoom(factor) {
    Object.assign(this._flightTo, this.camera);
    zoomGraphAt(this._flightTo, factor, { px: this.width / 2, py: this.height / 2, width: this.width, height: this.height });
    this._fly();
  }

  /** Draws it again at the next frame. */
  redraw() {
    if (!this._frame && !this._isGone) this._frame = this._host.requestAnimationFrame(this._draw);
  }

  /** Reads its size and the page's look anew: after a change of theme, or once a typeface has come. */
  refresh() {
    this._paint.look = null;
    this._resize();
    this.redraw();
  }

  /** Takes it off the page. */
  destroy() {
    this._isGone = true;
    this._ticket++;
    this._watcher?.disconnect();
    this.element.remove();
  }

  _makeElement(root, theme) {
    const { document } = this._host,
      say = this._words,
      button = (what, sign) => `<button type="button" data-zoom="${what}" aria-label="${escapeHtml(say[what])}">${sign}</button>`;
    addGraphViewStyle(document);
    /** @type {HTMLElement} What was put in `root`. */
    this.element = document.createElement('div');
    this.element.className = 'rwg-view';
    this.element.innerHTML = `<canvas role="img"></canvas><p class="rwg-status" role="status" hidden></p><div class="rwg-zoom">${button('zoomIn', '+')}${button('zoomOut', '−')}${button('fit', '⤢')}</div>`;
    applyPageTheme(this.element, theme);
    root.append(this.element);
    this._canvas = this.element.querySelector('canvas');
    this._context = this._canvas.getContext('2d');
    this._status = this.element.querySelector('.rwg-status');
    this._say();
    this.element.querySelector('.rwg-zoom').addEventListener('click', event => {
      const how = event.target.closest('button')?.dataset.zoom;
      if (how === 'fit') this.fit();
      else if (how) this.zoom(how === 'zoomIn' ? BUTTON_ZOOM : 1 / BUTTON_ZOOM);
    });
    createGraphPointer({
      element: this._canvas,
      camera: this.camera,
      size: this,
      free: this._options.free,
      pointAt: this._options.pointAt,
      onStart: () => (this._flight = null),
      onMove: () => this.redraw(),
      onTap: (x, y, type) => this.choose(this.graph.nodes[this._nodeAt(x, y, type === 'mouse' ? undefined : FINGER_REACH)]?.id ?? null),
      onHover: (x, y) => this._hover(this._nodeAt(x, y)),
      onLeave: () => this._hover(-1),
    });
    if (this._host.ResizeObserver) {
      this._watcher = new this._host.ResizeObserver(() => this._resize());
      this._watcher.observe(this.element);
    }
  }

  // What it is, for who cannot see it
  _say() {
    const count = marks => marks.reduce((sum, mark) => sum + mark, 0),
      { nodes, links } = this.shown;
    this._canvas.setAttribute('aria-label', this._words.drawing(count(Array.from(nodes)), count(Array.from(links))));
  }

  _resize() {
    const { clientWidth: width, clientHeight: height } = this.element; // as laid out: a transform round the page is left aside
    if (!width || !height) return;
    const ratio = Math.min(this._host.devicePixelRatio || 1, 3),
      size = Math.min(1.25, Math.max(0.55, Math.min(width, height * 1.6) / FULL_SIZE));
    this.width = this._paint.width = width;
    this.height = this._paint.height = height;
    this._canvas.width = Math.round(width * ratio);
    this._canvas.height = Math.round(height * ratio);
    this._context.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (let i = 0; i < this._radius.length; i++) this._drawnRadius[i] = this._radius[i] * size;
    if (!this._isFramed) this.fit({ isFlown: false });
    this.redraw();
  }

  // Lays the step out, unless it was laid out before; only the step asked for last is shown
  async _layOut() {
    const ticket = ++this._ticket,
      step = this._step;
    let places = this._given ?? this._layouts.get(step);
    if (!places) {
      this._setStatus(this._words.laying);
      try {
        places = await this._laidOut(step);
      } catch (error) {
        if (ticket === this._ticket) this._setStatus(this._words.failed);
        this._host.console?.error(error);
        return;
      }
      this._layouts.set(step, places);
    }
    if (ticket !== this._ticket) return;
    this._setStatus('');
    this._places = this._paint.places = places;
    this._isFramed = false;
    this.fit({ isFlown: false });
    if (this._chosen >= 0) this.flyTo(this.chosen.id);
  }

  async _laidOut(step) {
    const { layout, layoutOptions } = this._options,
      { members, input } = this.graph.layoutInput({ step, radius: this._ownRadius, ...layoutOptions }),
      { x, y } = await layout(input),
      places = { x: new Float32Array(this.graph.nodes.length).fill(NaN), y: new Float32Array(this.graph.nodes.length).fill(NaN) };
    members.forEach((member, i) => {
      places.x[member] = x[i];
      places.y[member] = y[i];
    });
    return places;
  }

  _setStatus(text) {
    this._status.textContent = text;
    this._status.hidden = !text;
  }

  _linkedTo(index) {
    return this.graph.around[index].filter(link => this.shown.links[link]).map(link => this._otherEnd(link, index));
  }

  _otherEnd(link, index) {
    const { from, to } = this.graph.links[link];
    return from === index ? to : from;
  }

  _frameOn(camera, indices, { right, below }, options) {
    const { x: across, y: down } = this._places;
    frameGraph(camera, { across, down, indices, width: this.width - right, height: this.height - below, ...options });
  }

  _fly() {
    if (this._host.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      Object.assign(this.camera, this._flightTo);
      this._flight = null;
    } else {
      Object.assign(this._flightFrom, this.camera);
      this._flight = { start: this._host.performance.now() };
    }
    this.redraw();
  }

  _nodeAt(px, py, reach) {
    if (!this._places) return -1;
    const { x, y } = this._places;
    return nodeAtPoint({ x, y, radius: this._drawnRadius, shown: this.shown.nodes }, this.camera, {
      ...{ px, py, width: this.width, height: this.height },
      ...(reach && { reach }),
    });
  }

  _hover(index) {
    if (index === this._hovered) return;
    this._hovered = index;
    this._canvas.classList.toggle('is-over', index >= 0);
    this.redraw();
  }

  _draw(now) {
    this._frame = 0;
    if (this._isGone) return;
    if (this._flight) {
      const t = (now - this._flight.start) / FLIGHT_MS;
      blendGraphCamera(this.camera, this._flightFrom, this._flightTo, t);
      if (t >= 1) this._flight = null;
      else this.redraw();
    }
    if (!this._places || !this.width) return;
    const paint = this._paint;
    paint.look ??= this._readLook();
    paint.chosen = this._chosen;
    paint.focus = this._hovered >= 0 ? this._hovered : this._chosen;
    paint.lit = paint.focus >= 0 ? this._light(paint.focus) : null;
    this._painter.draw(this._context, paint);
  }

  _light(focus) {
    this._lit.fill(0);
    this._lit[focus] = 1;
    for (const link of this.graph.around[focus]) if (this.shown.links[link]) this._lit[this._otherEnd(link, focus)] = 1;
    return this._lit;
  }

  // A canvas has no stylesheet: what the page's look says is read off its element
  _readLook() {
    const style = this._host.getComputedStyle?.(this.element),
      read = name => style?.getPropertyValue?.(`--rw-${name}`).trim() || PAGE_THEME[name];
    return {
      link: read('line'),
      rim: read('paper'),
      label: read('text'),
      labelDim: read('dim'),
      halo: read('paper'),
      ring: read('text'),
      font: `12px ${read('font')}`,
      ...this._givenLook,
    };
  }
}

const definedOf = options => Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));
