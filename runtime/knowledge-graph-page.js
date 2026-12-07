/**
 * A knowledge-graph page: a world's people, places, events and ideas drawn as one graph a visitor can search and walk.
 *
 * The page fills an element with a search box (fuzzy, as the visitor types; the chosen match is flown to and lit with its
 * neighbours), a filter of how far into the tale to show (a book, a volume, an age), a legend of the node kinds that switches
 * each on and off, the drawn graph (pan by dragging, zoom with the wheel, a pinch or the buttons; hover or tap a node to light
 * its ties), and a card for the chosen node: its kind, name and line, the link to its own page, and its neighbours by kind.
 *
 * The graph is laid out once for each filter value, by the world's `layout` (a worker of its pool), and drawn only when
 * something changes. The document, window and layout come in as parameters.
 * @module
 */

import { layOutGraphInSlices } from './graph-layout.js';
import { nodeRadius } from './knowledge-graph.js';
import { blendGraphCamera, createGraphCamera, drawKnowledgeGraph, frameGraph, nodeAtPoint, zoomGraphAt } from './knowledge-graph-view.js';
import { KNOWLEDGE_GRAPH_CSS } from './knowledge-graph-style.js';

const FLIGHT_MS = 650; // a flight to a chosen node
const DRAG_PIXELS = 5; // a press that moves less than this is a tap
const WHEEL_ZOOM = 0.0016; // the zoom per pixel of wheel
const LAYOUT_UNITS_PER_PIXEL = 1.6; // about how many layout units a pixel of the fitted view spans, per `scaling` unit
const RESULTS = 8;
const VIEW_FOR_FULL_SIZE = 1100; // a view this wide (or 1.6 times this tall) draws nodes at their full radius

const escapeHtml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Makes a knowledge-graph page in `root`.
 *
 * @param {object} options
 * @param {HTMLElement} options.root The element the page fills (its size is the page's).
 * @param {import('./knowledge-graph.js').KnowledgeGraph} options.graph From `createKnowledgeGraph`.
 * @param {Array<{ id: string, name: string, plural?: string, color: string }>} options.kinds Each node kind in the legend's
 *   order, with its name (and plural, for the card's groups) and colour.
 * @param {Array<{ value: number, label: string }>} [options.books] The filter's choices, from the earliest; none: no filter.
 * @param {number} [options.book] The filter's first value (the last choice when left out).
 * @param {string} [options.filterLabel='Read to'] Words before the filter.
 * @param {(input: object) => Promise<{ x: Float32Array, y: Float32Array }>} [options.layout] Lays out `layOutGraph`'s input:
 *   in a worker where the world has one; by default here, a slice a frame (`layOutGraphInSlices`).
 * @param {object} [options.layoutOptions={}] More of `layOutGraph`'s options (`iterations`, `scaling`, `linLog`, …).
 * @param {(path: string) => string} [options.href] A node's page as a link's address (default: the path itself).
 * @param {(path: string, event: Event) => boolean | void} [options.onOpen] Follows a node's page link itself; return false to
 *   leave the link to the browser.
 * @param {(nodeId: string | null) => void} [options.onChoose] Told whenever the chosen node changes.
 * @param {{ placeholder?: string, open?: string, laying?: string, none?: string, firstIn?: string }} [options.words] The
 *   page's words: the search's placeholder, the page link, the wait for a layout, no match, and the line naming a node's book.
 * @param {object} [options.host=globalThis] Exposes `document`, `requestAnimationFrame`, `devicePixelRatio`,
 *   `ResizeObserver` and `performance`.
 * @returns {{ choose: (id: string | null) => void, setBook: (value: number) => void, redraw: () => void, destroy: () => void }}
 */
export function createKnowledgeGraphPage({
  root,
  graph,
  kinds,
  books = null,
  book = books?.at(-1)?.value ?? Infinity,
  filterLabel = 'Read to',
  layout = null,
  layoutOptions = {},
  href = path => path,
  onOpen = null,
  onChoose = () => {},
  words = {},
  host = globalThis,
}) {
  const doc = host.document;
  const say = {
    placeholder: 'Find a person, a place, an event…',
    open: 'Open its page',
    laying: 'Laying out the graph…',
    none: 'Nothing has those words',
    firstIn: 'First in',
    ...words,
  };
  if (!doc.getElementById('kg-style')) {
    const style = doc.createElement('style');
    style.id = 'kg-style';
    style.textContent = KNOWLEDGE_GRAPH_CSS;
    doc.head.append(style);
  }
  const colors = Object.fromEntries(kinds.map(k => [k.id, k.color]));
  const kindOf = Object.fromEntries(kinds.map(k => [k.id, k]));
  const kindOrder = kinds.map(k => k.id);
  const radius = new Float32Array(graph.nodes.map(node => nodeRadius(node.degree)));
  const viewRadius = new Float32Array(radius); // the radii drawn: smaller on a small view, so its nodes stand apart

  root.classList.add('kg');
  root.innerHTML =
    `<div class="kg-bar"><div class="kg-find"><input type="search" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(say.placeholder)}" placeholder="${escapeHtml(say.placeholder)}" /><ul class="kg-results" hidden></ul></div>` +
    (books
      ? `<label class="kg-filter">${escapeHtml(filterLabel)} <select>${books.map(b => `<option value="${b.value}">${escapeHtml(b.label)}</option>`).join('')}</select></label>`
      : '') +
    `<div class="kg-legend" role="group" aria-label="Kinds shown"></div></div>` +
    `<div class="kg-stage"><canvas aria-label="The knowledge graph"></canvas><p class="kg-status" hidden></p>` +
    `<div class="kg-zoom"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button><button data-zoom="fit" aria-label="Show it all">⤢</button></div>` +
    `<aside class="kg-card" hidden></aside></div>`;
  const $ = selector => root.querySelector(selector);
  const input = $('.kg-find input'),
    results = $('.kg-results'),
    select = $('.kg-filter select'),
    legend = $('.kg-legend'),
    stage = $('.kg-stage'),
    canvas = $('canvas'),
    status = $('.kg-status'),
    card = $('.kg-card');
  const context = canvas.getContext('2d');

  const camera = createGraphCamera(),
    flightFrom = createGraphCamera(),
    flightTo = createGraphCamera();
  const kindsOff = new Set(); // kinds the legend has switched off
  let width = 0,
    height = 0,
    shown = graph.shown({ book }),
    positions = null, // { x, y } for every node of the graph, NaN where not laid out
    layouts = new Map(), // by filter value: kept for the visit (one per choice)
    laying = 0,
    chosen = -1,
    hovered = -1,
    lit = null,
    flight = null,
    frame = 0,
    framed = false,
    picked = 0; // the highlighted search result

  const drawn = { x: null, y: null, radius: viewRadius, shown: shown.nodes };
  if (select) select.value = String(book);

  function style() {
    const read = name => host.getComputedStyle?.(root).getPropertyValue(name).trim();
    return {
      edge: read('--kg-edge') || 'rgba(160, 200, 190, 0.16)',
      rim: read('--kg-rim') || 'rgba(6, 12, 14, 0.85)',
      label: read('--kg-text') || '#e9e2d0',
      labelDim: read('--kg-dim') || 'rgba(159, 176, 171, 0.6)',
      halo: read('--kg-halo') || 'rgba(7, 13, 16, 0.9)',
      ring: read('--kg-ring') || '#e9e2d0',
      font: `12px ${read('--kg-font') || 'system-ui, sans-serif'}`,
    };
  }
  let look = null;

  // ── drawing, only when something changed ──
  function redraw() {
    if (!frame) frame = host.requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (flight) {
      const t = (now - flight.start) / FLIGHT_MS;
      blendGraphCamera(camera, flightFrom, flightTo, t);
      if (t >= 1) flight = null;
      else redraw();
    }
    if (!positions || !width || !height) return;
    look ??= style();
    const focus = hovered >= 0 ? hovered : chosen;
    lit = focus >= 0 ? litAround(focus) : null;
    drawKnowledgeGraph(context, {
      width,
      height,
      camera,
      nodes: graph.nodes,
      edges: graph.edges,
      drawn,
      edgesShown: shown.edges,
      colors,
      focus,
      chosen,
      lit,
      style: look,
    });
  }
  function litAround(index) {
    const marks = new Uint8Array(graph.nodes.length);
    marks[index] = 1;
    for (const e of graph.around[index]) {
      if (!shown.edges[e]) continue;
      const edge = graph.edges[e];
      marks[edge.from === index ? edge.to : edge.from] = 1;
    }
    return marks;
  }

  function resize() {
    const box = stage.getBoundingClientRect();
    const ratio = Math.min(host.devicePixelRatio || 1, 3);
    if (!box.width || !box.height) return;
    const was = width;
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sizeFactor = Math.min(1.25, Math.max(0.55, Math.min(width, height * 1.6) / VIEW_FOR_FULL_SIZE));
    for (let i = 0; i < radius.length; i++) viewRadius[i] = radius[i] * sizeFactor;
    if (positions && (!framed || !was)) fit(false);
    redraw();
  }
  const watcher = host.ResizeObserver ? new host.ResizeObserver(resize) : null;
  watcher?.observe(stage);

  // ── layout, once a filter value ──
  async function lay() {
    const key = select ? Number(select.value) : book;
    const ticket = ++laying;
    let laid = layouts.get(key);
    if (!laid) {
      status.textContent = say.laying;
      status.hidden = false;
      const whole = graph.shown({ book: key });
      const input = graph.layoutInput(whole, node => radius[node.index]);
      const scaling = layoutOptions.scaling ?? 10;
      const unitsPerPixel = (LAYOUT_UNITS_PER_PIXEL * scaling * Math.sqrt(Math.max(input.count, 1))) / 400;
      for (let i = 0; i < input.size.length; i++) input.size[i] *= unitsPerPixel;
      const lay = layout ?? (input => layOutGraphInSlices(input, { host }));
      const { x, y } = await lay({
        count: input.count,
        from: input.from,
        to: input.to,
        weight: input.weight,
        size: input.size,
        iterations: 320,
        spread: 60,
        ...layoutOptions,
      });
      laid = { x: new Float32Array(graph.nodes.length).fill(NaN), y: new Float32Array(graph.nodes.length).fill(NaN) };
      input.members.forEach((member, i) => {
        laid.x[member] = x[i];
        laid.y[member] = y[i];
      });
      layouts.set(key, laid);
    }
    if (ticket !== laying) return;
    status.hidden = true;
    positions = laid;
    drawn.x = laid.x;
    drawn.y = laid.y;
    framed = false;
    fit(false);
    if (chosen >= 0 && !shown.nodes[chosen]) choose(null);
    else if (chosen >= 0) flyTo(chosen);
    redraw();
  }

  function shownIndices() {
    const list = [];
    for (let i = 0; i < graph.nodes.length; i++) if (shown.nodes[i]) list.push(i);
    return list;
  }

  function fit(animate = true) {
    if (!positions || !width) return;
    const target = animate ? flightTo : camera;
    frameGraph(target, positions.x, positions.y, shownIndices(), width - cardRoom(), height, { margin: 28, keep: 0.99 });
    target.x += cardRoom() / 2 / target.scale;
    camera.fitScale = flightTo.fitScale = target.scale;
    framed = true;
    if (animate) startFlight();
    else redraw();
  }
  const cardRoom = () => (card.hidden || width < 560 ? 0 : card.getBoundingClientRect().width + 12);

  function startFlight() {
    Object.assign(flightFrom, camera);
    flight = { start: host.performance.now() };
    redraw();
  }

  function flyTo(index) {
    if (!positions || !Number.isFinite(positions.x[index])) return;
    const around = [index];
    for (const e of graph.around[index]) {
      if (!shown.edges[e]) continue;
      const edge = graph.edges[e];
      around.push(edge.from === index ? edge.to : edge.from);
    }
    const room = cardRoom();
    flightTo.fitScale = camera.fitScale;
    frameGraph(flightTo, positions.x, positions.y, around, width - room, height, { margin: 50 });
    flightTo.scale = Math.min(camera.fitScale * 10, Math.max(camera.fitScale * 1.6, flightTo.scale));
    // the node itself at the middle of the room the card leaves
    flightTo.x = positions.x[index] + room / 2 / flightTo.scale;
    flightTo.y = positions.y[index];
    startFlight();
  }

  // ── the legend and the filter ──
  function renderLegend() {
    const counts = new Map();
    graph.nodes.forEach(node => {
      if (node.book <= currentBook()) counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
    });
    legend.innerHTML = kinds
      .filter(k => counts.get(k.id))
      .map(
        k =>
          `<button type="button" data-kind="${escapeHtml(k.id)}" aria-pressed="${!kindsOff.has(k.id)}"><i class="kg-dot" style="background:${k.color}"></i>${escapeHtml(k.plural ?? k.name)} <small>${counts.get(k.id)}</small></button>`,
      )
      .join('');
  }
  const currentBook = () => (select ? Number(select.value) : book);
  function reshow() {
    shown = graph.shown({ book: currentBook(), kindsOff });
    drawn.shown = shown.nodes;
    if (chosen >= 0 && !shown.nodes[chosen]) choose(null);
    else if (chosen >= 0) renderCard();
    hovered = -1;
    redraw();
  }
  legend.addEventListener('click', e => {
    const button = e.target.closest('button[data-kind]');
    if (!button) return;
    const kind = button.dataset.kind;
    if (kindsOff.has(kind)) kindsOff.delete(kind);
    else kindsOff.add(kind);
    button.setAttribute('aria-pressed', String(!kindsOff.has(kind)));
    reshow();
  });
  select?.addEventListener('change', () => {
    reshow();
    renderLegend();
    search();
    lay();
  });

  // ── choosing a node, and its card ──
  function choose(id) {
    const index = id === null ? -1 : (graph.indexOf.get(id) ?? -1);
    chosen = index >= 0 && shown.nodes[index] ? index : -1;
    renderCard();
    if (chosen >= 0) flyTo(chosen);
    onChoose(chosen >= 0 ? graph.nodes[chosen].id : null);
    redraw();
  }
  function renderCard() {
    if (chosen < 0) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }
    const node = graph.nodes[chosen];
    const kind = kindOf[node.kind] ?? { name: node.kind, color: '#999' };
    const bookName = books?.find(b => b.value === node.book)?.label;
    const groups = graph.neighbours(chosen, { shown, kindOrder });
    const ties = groups
      .flatMap(g => g.items)
      .filter(item => item.edge.label)
      .map(({ node: other, edge }) => {
        const [a, b] = edge.from === chosen ? [node, other] : [other, node];
        return `<li><b>${escapeHtml(a.label)}</b> ${escapeHtml(edge.label)} <b>${escapeHtml(b.label)}</b></li>`;
      });
    card.innerHTML =
      `<button class="kg-x" type="button" aria-label="Close">×</button>` +
      `<div class="kg-kind"><i class="kg-dot" style="background:${kind.color}"></i>${escapeHtml(kind.name)}${bookName ? ` · ${escapeHtml(say.firstIn)} ${escapeHtml(bookName)}` : ''}</div>` +
      `<h3>${escapeHtml(node.label)}</h3>` +
      (node.text ? `<p>${escapeHtml(node.text)}</p>` : '') +
      (node.path
        ? `<a class="kg-open" href="${escapeHtml(href(node.path))}" data-path="${escapeHtml(node.path)}">${escapeHtml(say.open)} →</a>`
        : '') +
      (ties.length ? `<ul class="kg-ties">${ties.join('')}</ul>` : '') +
      groups
        .map(
          g =>
            `<h4>${escapeHtml(kindOf[g.kind]?.plural ?? g.kind)} · ${g.items.length}</h4><div class="kg-chips">` +
            g.items
              .map(
                ({ node: other }) =>
                  `<button type="button" data-node="${escapeHtml(other.id)}"><i class="kg-dot" style="background:${colors[other.kind] ?? '#999'}"></i><span>${escapeHtml(other.label)}</span></button>`,
              )
              .join('') +
            `</div>`,
        )
        .join('');
    card.hidden = false;
    card.scrollTop = 0;
  }
  card.addEventListener('click', e => {
    if (e.target.closest('.kg-x')) return choose(null);
    const chip = e.target.closest('button[data-node]');
    if (chip) return choose(chip.dataset.node);
    const link = e.target.closest('a[data-path]');
    if (link && onOpen && !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      if (onOpen(link.dataset.path, e) !== false) e.preventDefault();
    }
  });

  // ── search ──
  let found = [];
  function search() {
    const query = input.value.trim();
    found = query ? graph.find(query, { nodes: shown.nodes, limit: RESULTS }) : [];
    picked = 0;
    if (!query || doc.activeElement !== input) {
      results.hidden = true;
      return;
    }
    results.innerHTML = found.length
      ? found
          .map(
            ({ node }, i) =>
              `<li><button type="button" data-node="${escapeHtml(node.id)}" class="${i === picked ? 'on' : ''}"><i class="kg-dot" style="background:${colors[node.kind] ?? '#999'}"></i><b>${escapeHtml(node.label)}</b><small>${escapeHtml(kindOf[node.kind]?.name ?? node.kind)}</small></button></li>`,
          )
          .join('')
      : `<li class="none">${escapeHtml(say.none)}</li>`;
    results.hidden = false;
  }
  function mark(next) {
    if (!found.length) return;
    picked = (next + found.length) % found.length;
    results.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === picked));
  }
  input.addEventListener('input', search);
  input.addEventListener('focus', search);
  input.addEventListener('blur', () => setTimeout(() => (results.hidden = true), 150));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      mark(picked + (e.key === 'ArrowDown' ? 1 : -1));
      e.preventDefault();
    } else if (e.key === 'Enter' && found.length) {
      choose(found[picked].node.id);
      results.hidden = true;
      input.blur();
    } else if (e.key === 'Escape' && input.value) {
      input.value = '';
      search();
    } else if (e.key === 'Escape') return; // left to the world: it may close the page
    e.stopPropagation(); // typing is not the world's keys
  });
  results.addEventListener('pointerdown', e => e.preventDefault()); // keeps the field focused until the choice is made
  results.addEventListener('click', e => {
    const button = e.target.closest('button[data-node]');
    if (!button) return;
    choose(button.dataset.node);
    results.hidden = true;
    input.blur();
  });

  // ── pointer: drag to pan, wheel or pinch to zoom, tap to choose, hover to light ──
  const pointers = new Map();
  let press = null,
    pinch = null;
  const localPoint = e => {
    const box = stage.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, localPoint(e));
    flight = null;
    if (pointers.size === 1) press = { at: localPoint(e), camera: { ...camera }, moved: false };
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a[0] - b[0], a[1] - b[1]), scale: camera.scale };
      press = null;
    }
  });
  canvas.addEventListener('pointermove', e => {
    const [px, py] = localPoint(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [px, py]);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const factor = (pinch.scale * (distance / pinch.distance)) / camera.scale;
      zoomGraphAt(camera, factor, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, width, height);
      redraw();
      return;
    }
    if (press) {
      const moveX = px - press.at[0],
        moveY = py - press.at[1];
      if (!press.moved && Math.hypot(moveX, moveY) > DRAG_PIXELS) {
        press.moved = true;
        stage.classList.add('dragging');
      }
      if (press.moved) {
        camera.x = press.camera.x - moveX / camera.scale;
        camera.y = press.camera.y - moveY / camera.scale;
        redraw();
      }
      return;
    }
    if (e.pointerType !== 'mouse' || !positions) return;
    const over = nodeAtPoint(drawn, camera, px, py, width, height);
    if (over !== hovered) {
      hovered = over;
      stage.classList.toggle('over', over >= 0);
      redraw();
    }
  });
  const release = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    stage.classList.remove('dragging');
    if (press && !press.moved && e.type === 'pointerup' && positions) {
      const [px, py] = localPoint(e);
      const at = nodeAtPoint(drawn, camera, px, py, width, height, e.pointerType === 'mouse' ? 6 : 14);
      choose(at >= 0 ? graph.nodes[at].id : null);
    }
    press = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => {
    if (hovered >= 0 && !press) {
      hovered = -1;
      stage.classList.remove('over');
      redraw();
    }
  });
  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      flight = null;
      const [px, py] = localPoint(e);
      zoomGraphAt(camera, Math.exp(-e.deltaY * WHEEL_ZOOM * (e.deltaMode === 1 ? 16 : 1)), px, py, width, height);
      redraw();
    },
    { passive: false },
  );
  $('.kg-zoom').addEventListener('click', e => {
    const how = e.target.closest('button')?.dataset.zoom;
    if (!how) return;
    if (how === 'fit') return fit(true);
    Object.assign(flightTo, camera);
    zoomGraphAt(flightTo, how === 'in' ? 1.8 : 1 / 1.8, width / 2, height / 2, width, height);
    startFlight();
  });

  renderLegend();
  resize();
  lay();

  return {
    choose,
    setBook(value) {
      if (!select) return;
      select.value = String(value);
      select.dispatchEvent(new host.Event('change'));
    },
    redraw() {
      look = null;
      resize();
    },
    destroy() {
      watcher?.disconnect();
      layouts = new Map();
      root.innerHTML = '';
      root.classList.remove('kg');
    },
  };
}
