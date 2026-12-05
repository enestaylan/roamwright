/**
 * Clustered SVG relationship graph renderer with separating-axis oriented bounding box (OBB)
 * collision avoidance for rotated edge labels and an accessible collapsible connection list.
 * Worker-safe: returns pure SVG/HTML markup with zero DOM or Three.js dependencies.
 * @module
 */

/**
 * Tests whether two centred, optionally rotated 2D boxes overlap via the separating-axis theorem.
 *
 * @param {{ x: number, y: number, w: number, h: number, angle?: number }} a First box (`w`, `h` are half-extents).
 * @param {{ x: number, y: number, w: number, h: number, angle?: number }} b Second box (`w`, `h` are half-extents).
 * @returns {boolean} True if the two boxes intersect.
 */
export function boxesOverlapOBB(a, b) {
  const angleA = a.angle ?? 0;
  const angleB = b.angle ?? 0;
  return [angleA, angleA + Math.PI / 2, angleB, angleB + Math.PI / 2].every(axis => {
    const extent = (box, angle) => box.w * Math.abs(Math.cos(axis - angle)) + box.h * Math.abs(Math.sin(axis - angle));
    const distance = (a.x - b.x) * Math.cos(axis) + (a.y - b.y) * Math.sin(axis);
    return Math.abs(distance) < extent(a, angleA) + extent(b, angleB);
  });
}

/**
 * Computes clipped arrow endpoints (clear of node circles and captions below them) and places an
 * edge label parallel to the arrow without overlapping existing obstacle boxes. Appends the
 * chosen label box to `obstacles`.
 *
 * @param {{ x: number, y: number, nameWidth: number, cluster: number }} from
 * @param {{ x: number, y: number, nameWidth: number, cluster: number }} to
 * @param {string} verb Short label text drawn along the arrow.
 * @param {Array<{ x: number, y: number, w: number, h: number, angle?: number }>} obstacles Existing obstacle boxes (mutated in place).
 * @param {object} [options]
 * @param {number} [options.radius=23] Node avatar radius in SVG units.
 * @param {number} [options.labelHeight=21] Caption height below each node in SVG units.
 * @returns {{ x1: number, y1: number, x2: number, y2: number, angle: number, label: { x: number, y: number, w: number, h: number, angle: number } }}
 */
export function placeLinkLabel(from, to, verb, obstacles, { radius = 23, labelHeight = 21 } = {}) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const nameDepth = node => Math.min((radius + labelHeight) / Math.abs(uy), node.nameWidth / Math.abs(ux));
  const start = dy > 0 && radius * Math.abs(ux / uy) < from.nameWidth ? nameDepth(from) : radius;
  const end = dy < 0 && radius * Math.abs(ux / uy) < to.nameWidth ? nameDepth(to) : radius;
  const x1 = from.x + ux * start;
  const y1 = from.y + uy * start;
  const x2 = to.x - ux * end;
  const y2 = to.y - uy * end;
  const angle = Math.atan2(dy * Math.sign(dx || 1), Math.abs(dx));
  const w = verb.length * 3.25 + 3;
  const h = 8;
  const center = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, w, h, angle };
  const candidates = [];
  for (const offset of [0, -10, 10, -17, 17, -24, 24]) {
    for (const t of [0, -0.12, 0.12, -0.24, 0.24]) {
      candidates.push({
        x: center.x + (x2 - x1) * t - offset * Math.sin(angle),
        y: center.y + (y2 - y1) * t + offset * Math.cos(angle),
        w,
        h,
        angle,
      });
    }
  }
  const label = candidates.find(candidate => !obstacles.some(box => boxesOverlapOBB(candidate, box))) ?? center;
  obstacles.push(label);
  return { x1, y1, x2, y2, angle, label };
}

/**
 * Renders a clustered relationship graph as an SVG diagram followed by a collapsible HTML list
 * of all connections.
 *
 * @param {object} options
 * @param {ReadonlyArray<{ title: string, people: ReadonlyArray<string> }>} options.clusters Node groups.
 * @param {ReadonlyArray<{ title: string, rows: ReadonlyArray<[string, string, string, string?]> }>} options.links Plotted relationship groups.
 * @param {ReadonlyArray<{ title: string, rows: ReadonlyArray<[string, string, string]> }>} [options.listOnly=[]] Extra connections shown only in the text list.
 * @param {ReadonlyArray<{ color: string, box: [number, number, number, number], titleOffset?: number, spots: ReadonlyArray<[number, number]> }>} options.layout Fixed cluster frames and node coordinates.
 * @param {(id: string) => string} options.getName Resolves a node id to its display name.
 * @param {(id: string, name: string, small: boolean) => string} options.renderAvatar Renders node avatar HTML.
 * @param {number} [options.radius=23]
 * @param {number} [options.labelHeight=21]
 * @param {readonly [number, number]} [options.viewBox=[1000, 603]]
 * @param {string} [options.ariaLabel='Character relationships']
 * @param {string} [options.listSummary='Read the connections']
 * @returns {string} SVG diagram + `<details>` connection list markup.
 */
export function renderRelationGraph({
  clusters,
  links,
  listOnly = [],
  layout,
  getName,
  renderAvatar,
  radius = 23,
  labelHeight = 21,
  viewBox = [1000, 603],
  ariaLabel = 'Character relationships',
  listSummary = 'Read the connections',
}) {
  const nodes = new Map();
  const obstacles = [];
  const clusterSvg = clusters.map((cluster, index) => {
    const spec = layout[index];
    cluster.people.forEach((id, i) => {
      const [x, y] = spec.spots[i];
      const nameWidth = getName(id).length * 3.8 + 4;
      nodes.set(id, { x, y, nameWidth, cluster: index });
      obstacles.push({ x, y, w: radius, h: radius }, { x, y: y + radius + 8, w: nameWidth, h: 9 });
    });
    const [x, y, width, height] = spec.box;
    const titleOffset = spec.titleOffset ?? 25;
    return `<g style="--cluster:${spec.color}">
    <rect class="pweb-cluster" x="${x}" y="${y}" width="${width}" height="${height}" rx="16"/>
    <text class="pweb-title" x="${x + 17}" y="${y + titleOffset}">${cluster.title}</text>
    <marker id="pweb-arrow-${index}" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0 0L8 4L0 8L2 4Z" fill="${spec.color}"/>
    </marker>
  </g>`;
  });

  const linkParts = links.flatMap(({ rows }) =>
    rows.map(([fromId, verb, toId, short]) => {
      const from = nodes.get(fromId);
      const to = nodes.get(toId);
      const placed = placeLinkLabel(from, to, short || verb, obstacles, { radius, labelHeight });
      const description = `${getName(fromId)} ${verb} ${getName(toId)}`;
      return {
        line: `<path d="M${placed.x1} ${placed.y1}L${placed.x2} ${placed.y2}" stroke="${layout[from.cluster].color}" marker-end="url(#pweb-arrow-${from.cluster})" role="img" aria-label="${description}"/>`,
        label: `<text transform="translate(${placed.label.x} ${placed.label.y}) rotate(${(placed.angle * 180) / Math.PI})" dominant-baseline="central">${short || verb}</text>`,
      };
    }),
  );

  const peopleSvg = Array.from(
    nodes,
    ([id, node]) => `<foreignObject x="${node.x - 65}" y="${node.y - radius}" width="130" height="66">
    <button class="pweb-person" data-actor="${id}">${renderAvatar(id, getName(id), true)}<b>${getName(id)}</b></button>
  </foreignObject>`,
  );

  const listHtml = [...links, ...listOnly]
    .map(
      ({ title, rows }) =>
        `<h4>${title}</h4><ul>${rows
          .map(
            ([from, verb, to]) =>
              `<li><button data-actor="${from}">${getName(from)}</button> ${verb} <button data-actor="${to}">${getName(to)}</button></li>`,
          )
          .join('')}</ul>`,
    )
    .join('');

  return `<svg class="pweb" viewBox="0 0 ${viewBox[0]} ${viewBox[1]}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${ariaLabel}">
    <g aria-hidden="true">${clusterSvg.join('')}</g>
    <g class="pweb-lines">${linkParts.map(link => link.line).join('')}</g>
    <g class="pweb-labels" aria-hidden="true">${linkParts.map(link => link.label).join('')}</g>
    ${peopleSvg.join('')}
  </svg><details class="pweb-list"><summary>${listSummary}</summary>${listHtml}</details>`;
}
