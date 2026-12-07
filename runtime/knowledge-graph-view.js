/**
 * Draws a laid-out knowledge graph (`knowledge-graph.js`, `graph-layout.js`) on a 2D canvas: quiet edges, nodes coloured by
 * kind and sized by their ties, and labels placed by importance so that none overlaps another. A node in focus (hovered or
 * chosen) lights itself, its edges and its neighbours and dims the rest. Also the camera (pan, zoom about a point, fit to a set
 * of nodes, an eased flight between two views) and the hit test that finds the node under a point.
 *
 * Nothing here touches the document: the canvas's 2D context comes in as a parameter, so Node tests can pass a recording one.
 * @module
 */

const LABEL_CELL = 24; // the label grid's cell, in CSS pixels: a label is checked only against those in the cells it covers
const LABEL_GAP = 4; // pixels kept clear round each label
const NEAR_PIXELS = 6; // a pointer this close to a node's rim is on it

/**
 * A camera over the graph's plane: the point at the view's centre and the pixels a layout unit takes.
 *
 * @returns {{ x: number, y: number, scale: number, fitScale: number }}
 */
export function createGraphCamera() {
  return { x: 0, y: 0, scale: 1, fitScale: 1 };
}

/**
 * Frames a set of points in a view: the camera's centre on their box and its scale to fit them with a margin.
 *
 * @param {{ x: number, y: number, scale: number }} camera The camera, changed in place.
 * @param {ArrayLike<number>} xs The points' x.
 * @param {ArrayLike<number>} ys The points' y.
 * @param {Iterable<number>} indices Which points.
 * @param {number} width The view's width, in CSS pixels.
 * @param {number} height Its height.
 * @param {{ margin?: number, most?: number, keep?: number }} [options] `margin`: pixels kept clear at each edge; `most`: the
 *   largest scale (one or two points are not blown up to fill the view); `keep`: the share of the points framed on each axis,
 *   the farthest on either side left out (below 1, a few strays at the end of long ties do not shrink the whole to a corner).
 * @returns {typeof camera}
 */
export function frameGraph(camera, xs, ys, indices, width, height, { margin = 40, most = Infinity, keep = 1 } = {}) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const list = [...indices];
  const left = keep < 1 ? Math.floor((list.length * (1 - keep)) / 2) : 0;
  if (left > 0) {
    const sortedX = list.map(i => xs[i]).sort((a, b) => a - b),
      sortedY = list.map(i => ys[i]).sort((a, b) => a - b);
    [minX, maxX] = [sortedX[left], sortedX[list.length - 1 - left]];
    [minY, maxY] = [sortedY[left], sortedY[list.length - 1 - left]];
  } else
    for (const i of list) {
      if (xs[i] < minX) minX = xs[i];
      if (xs[i] > maxX) maxX = xs[i];
      if (ys[i] < minY) minY = ys[i];
      if (ys[i] > maxY) maxY = ys[i];
    }
  if (!(minX <= maxX)) return camera;
  camera.x = (minX + maxX) / 2;
  camera.y = (minY + maxY) / 2;
  const spanX = Math.max(maxX - minX, 1e-6),
    spanY = Math.max(maxY - minY, 1e-6);
  camera.scale = Math.min(most, Math.max(1e-6, (width - 2 * margin) / spanX), Math.max(1e-6, (height - 2 * margin) / spanY));
  return camera;
}

/**
 * Zooms the camera by `factor` about a point of the view, which stays where it is on screen.
 *
 * @param {{ x: number, y: number, scale: number, fitScale: number }} camera Changed in place.
 * @param {number} factor Above 1 zooms in.
 * @param {number} px The point's x in the view, in CSS pixels from its left.
 * @param {number} py Its y, from the top.
 * @param {number} width The view's width.
 * @param {number} height Its height.
 * @param {{ least?: number, most?: number }} [options] The zoom kept between `least` and `most` times the fitted scale.
 */
export function zoomGraphAt(camera, factor, px, py, width, height, { least = 0.5, most = 24 } = {}) {
  const scale = Math.min(camera.fitScale * most, Math.max(camera.fitScale * least, camera.scale * factor));
  const wx = camera.x + (px - width / 2) / camera.scale,
    wy = camera.y + (py - height / 2) / camera.scale;
  camera.scale = scale;
  camera.x = wx - (px - width / 2) / scale;
  camera.y = wy - (py - height / 2) / scale;
}

/**
 * The camera between two views at `t` (0 to 1), eased in and out, its scale moved evenly in proportion (a zoom reads as steady).
 *
 * @param {{ x: number, y: number, scale: number }} out Written in place.
 * @param {{ x: number, y: number, scale: number }} from
 * @param {{ x: number, y: number, scale: number }} to
 * @param {number} t
 */
export function blendGraphCamera(out, from, to, t) {
  const s = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  out.x = from.x + (to.x - from.x) * s;
  out.y = from.y + (to.y - from.y) * s;
  out.scale = from.scale * Math.pow(to.scale / from.scale, s);
}

/**
 * A node's radius on screen: its own radius grows with the zoom, more slowly than the plane, so a close view parts the nodes.
 *
 * @param {number} radius The node's radius at the fitted view, in CSS pixels.
 * @param {{ scale: number, fitScale: number }} camera
 * @returns {number}
 */
export function screenRadius(radius, camera) {
  return Math.max(1.5, radius * Math.sqrt(camera.scale / camera.fitScale));
}

/**
 * The node under a point of the view: the nearest whose disc, widened by a few pixels for a finger, holds it.
 *
 * @param {{ x: ArrayLike<number>, y: ArrayLike<number>, radius: ArrayLike<number>, shown: ArrayLike<number> }} drawn The nodes'
 *   positions, radii at the fitted view and which are shown (1).
 * @param {{ x: number, y: number, scale: number, fitScale: number }} camera
 * @param {number} px The point, in CSS pixels from the view's left.
 * @param {number} py From its top.
 * @param {number} width The view's width.
 * @param {number} height Its height.
 * @param {number} [reach=NEAR_PIXELS] Extra pixels round each disc.
 * @returns {number} The node's index, or -1.
 */
export function nodeAtPoint(drawn, camera, px, py, width, height, reach = NEAR_PIXELS) {
  const wx = camera.x + (px - width / 2) / camera.scale,
    wy = camera.y + (py - height / 2) / camera.scale;
  let best = -1,
    bestGap = Infinity;
  for (let i = 0; i < drawn.x.length; i++) {
    if (!drawn.shown[i]) continue;
    const distance = Math.hypot(drawn.x[i] - wx, drawn.y[i] - wy) * camera.scale;
    const gap = distance - screenRadius(drawn.radius[i], camera);
    if (gap < reach && gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Places labels in order of importance, each beside its node, keeping only those that overlap no label placed before.
 *
 * @param {Array<{ index: number, x: number, y: number, r: number, width: number, height: number, always?: boolean }>} wanted
 *   Candidates, most important first: the node's screen centre and radius, and the label's measured size. `always`: placed even
 *   over others (the node in focus).
 * @param {number} width The view's width.
 * @param {number} height Its height.
 * @returns {Array<{ index: number, left: number, top: number, width: number, height: number }>} The labels kept.
 */
export function placeGraphLabels(wanted, width, height) {
  const grid = new Map();
  const kept = [];
  const cells = (box, visit) => {
    const x0 = Math.floor(box.left / LABEL_CELL),
      x1 = Math.floor((box.left + box.width) / LABEL_CELL),
      y0 = Math.floor(box.top / LABEL_CELL),
      y1 = Math.floor((box.top + box.height) / LABEL_CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) if (visit(cx + ',' + cy) === false) return false;
    return true;
  };
  const clear = box =>
    cells(box, key =>
      (grid.get(key) ?? []).every(
        other =>
          box.left + box.width + LABEL_GAP <= other.left ||
          other.left + other.width + LABEL_GAP <= box.left ||
          box.top + box.height + LABEL_GAP <= other.top ||
          other.top + other.height + LABEL_GAP <= box.top,
      ),
    );
  for (const label of wanted) {
    // beside the node on the right, else on its left, else under it
    const spots = [
      { left: label.x + label.r + 4, top: label.y - label.height / 2 },
      { left: label.x - label.r - 4 - label.width, top: label.y - label.height / 2 },
      { left: label.x - label.width / 2, top: label.y + label.r + 2 },
    ];
    for (const spot of spots) {
      const box = { index: label.index, left: spot.left, top: spot.top, width: label.width, height: label.height };
      if (box.left < 0 || box.top < 0 || box.left + box.width > width || box.top + box.height > height) continue;
      if (!label.always && !clear(box)) continue;
      kept.push(box);
      cells(box, key => {
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(box);
      });
      break;
    }
  }
  return kept;
}

/**
 * Draws the graph as the camera sees it.
 *
 * @param {CanvasRenderingContext2D} context The canvas's 2D context, its transform set to CSS pixels.
 * @param {object} view
 * @param {number} view.width The view's size, in CSS pixels.
 * @param {number} view.height
 * @param {{ x: number, y: number, scale: number, fitScale: number }} view.camera
 * @param {Array<{ label: string, kind: string, degree: number }>} view.nodes The graph's nodes.
 * @param {Array<{ from: number, to: number }>} view.edges The graph's edges.
 * @param {{ x: Float32Array, y: Float32Array, radius: Float32Array, shown: Uint8Array }} view.drawn Positions, radii at the
 *   fitted view, and which nodes are shown.
 * @param {Uint8Array} view.edgesShown Which edges are shown.
 * @param {Record<string, string>} view.colors Each kind's colour.
 * @param {number} view.focus The node in focus, or -1.
 * @param {number} view.chosen The chosen node, or -1.
 * @param {Uint8Array | null} view.lit With a focus: 1 for it and its neighbours.
 * @param {{ edge: string, rim: string, label: string, labelDim: string, halo: string, ring: string, font: string }} view.style
 * @param {number} [view.labelsFrom=5] Smallest node radius on screen, in pixels, that is labelled outside a focus.
 * @returns {number} The number of labels drawn.
 */
export function drawKnowledgeGraph(context, view) {
  const { width, height, camera, nodes, edges, drawn, edgesShown, colors, focus, chosen, lit, style } = view;
  const labelsFrom = view.labelsFrom ?? 5;
  const halfW = width / 2,
    halfH = height / 2;
  const sx = i => (drawn.x[i] - camera.x) * camera.scale + halfW;
  const sy = i => (drawn.y[i] - camera.y) * camera.scale + halfH;
  const outside = (ax, ay, bx, by) =>
    (ax < 0 && bx < 0) || (ay < 0 && by < 0) || (ax > width && bx > width) || (ay > height && by > height);
  context.clearRect(0, 0, width, height);

  // Edges: all of them faint, or with a focus the rest fainter still and the focus's own in its colour.
  context.lineWidth = 0.75;
  context.strokeStyle = style.edge;
  context.globalAlpha = lit ? 0.25 : 1;
  context.beginPath();
  const own = [];
  for (let e = 0; e < edges.length; e++) {
    if (!edgesShown[e]) continue;
    const { from, to } = edges[e];
    if (lit && (from === focus || to === focus)) {
      own.push(e);
      continue;
    }
    const ax = sx(from),
      ay = sy(from),
      bx = sx(to),
      by = sy(to);
    if (outside(ax, ay, bx, by)) continue;
    context.moveTo(ax, ay);
    context.lineTo(bx, by);
  }
  context.stroke();
  context.globalAlpha = 1;
  if (own.length) {
    context.lineWidth = 1.4;
    context.strokeStyle = colors[nodes[focus].kind] ?? style.ring;
    context.globalAlpha = 0.85;
    context.beginPath();
    for (const e of own) {
      context.moveTo(sx(edges[e].from), sy(edges[e].from));
      context.lineTo(sx(edges[e].to), sy(edges[e].to));
    }
    context.stroke();
    context.globalAlpha = 1;
  }

  // Nodes, one path a kind, the faded ones first so the lit stand over them.
  const byKind = new Map();
  for (let i = 0; i < nodes.length; i++) {
    if (!drawn.shown[i]) continue;
    const r = screenRadius(drawn.radius[i], camera),
      x = sx(i),
      y = sy(i);
    if (x + r < 0 || y + r < 0 || x - r > width || y - r > height) continue;
    const key = (lit && !lit[i] ? '0' : '1') + nodes[i].kind;
    if (!byKind.has(key)) byKind.set(key, []);
    byKind.get(key).push(i);
  }
  context.lineWidth = 1;
  context.strokeStyle = style.rim;
  for (const faded of [true, false]) {
    for (const [key, members] of byKind) {
      if ((key[0] === '0') !== faded) continue;
      context.globalAlpha = faded ? 0.22 : 1;
      context.fillStyle = colors[key.slice(1)] ?? style.label;
      context.beginPath();
      for (const i of members) {
        const r = screenRadius(drawn.radius[i], camera);
        context.moveTo(sx(i) + r, sy(i));
        context.arc(sx(i), sy(i), r, 0, Math.PI * 2);
      }
      context.fill();
      context.stroke();
    }
  }
  context.globalAlpha = 1;
  if (chosen >= 0 && drawn.shown[chosen]) {
    context.lineWidth = 2;
    context.strokeStyle = style.ring;
    context.beginPath();
    context.arc(sx(chosen), sy(chosen), screenRadius(drawn.radius[chosen], camera) + 3.5, 0, Math.PI * 2);
    context.stroke();
  }

  // Labels: the focus and its neighbours first, then the most connected, each only where it overlaps none before it.
  context.font = style.font;
  context.textBaseline = 'middle';
  const lineHeight = parseFloat(style.font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '12') + 2;
  const order = [];
  for (let i = 0; i < nodes.length; i++) {
    if (!drawn.shown[i]) continue;
    const inFocus = !!lit?.[i];
    if (!inFocus && screenRadius(drawn.radius[i], camera) < labelsFrom) continue;
    const x = sx(i),
      y = sy(i);
    if (x < -200 || y < -20 || x > width + 200 || y > height + 20) continue;
    order.push(i);
  }
  const rank = i => (i === focus || i === chosen ? 2e9 : lit?.[i] ? 1e9 : 0) + nodes[i].degree;
  order.sort((a, b) => rank(b) - rank(a));
  const wanted = order.map(i => ({
    index: i,
    x: sx(i),
    y: sy(i),
    r: screenRadius(drawn.radius[i], camera),
    width: measured(context, nodes[i].label),
    height: lineHeight,
    always: i === focus || i === chosen,
  }));
  const placed = placeGraphLabels(wanted, width, height);
  context.lineJoin = 'round';
  context.lineWidth = 3;
  context.strokeStyle = style.halo;
  for (const box of placed) {
    const i = box.index;
    context.fillStyle = !lit || lit[i] ? style.label : style.labelDim;
    context.strokeText(nodes[i].label, box.left, box.top + box.height / 2);
    context.fillText(nodes[i].label, box.left, box.top + box.height / 2);
  }
  return placed.length;
}

// A label's width in the context's font, measured once per label and font.
const widths = new Map();
function measured(context, text) {
  const key = context.font + '\u0000' + text;
  let width = widths.get(key);
  if (width === undefined) {
    width = context.measureText(text).width;
    if (widths.size > 20000) widths.clear(); // a bound: a world's labels in a font or two
    widths.set(key, width);
  }
  return width;
}
