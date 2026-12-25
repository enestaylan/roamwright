/**
 * Who knows whom, as a drawing (SVG) and as a list: people in their groups with a line for each tie, what one is to the other written along
 * it. Text only, for a page of one's own or one made at a build; `ties.js` puts it in an element and lays it out for the width it has.
 *
 * ```js
 * import { tiesHtml, tieListHtml } from 'roamwright/runtime/graph/ties-markup.js';
 *
 * const crew = {
 *   kinds: [{ id: 'crew', name: 'The crew', color: '#dfa98e' }],
 *   nodes: [{ id: 'orla', kind: 'crew', name: 'Orla Venn' }, { id: 'tam', kind: 'crew', name: 'Tam Venn' }],
 *   links: [{ from: 'orla', says: 'taught the trade to', short: 'taught', to: 'tam', source: 'Chapter 3' }],
 * };
 * document.body.innerHTML = tiesHtml(crew) + tieListHtml(crew);
 * ```
 *
 * @module
 * @level page
 * @need who knows whom, as text a build can write
 */

import { escapeHtml } from '../pages/html-text.js';
import { reachPath } from '../pages/page-drawing-markup.js';
import { colorAt } from '../pages/page-theme.js';
import { GRAPH_WORDS } from './graph-words.js';
import { areCrossed, layOutTies, lengthOf, wordsOn } from './ties-layout.js';

const RADIUS = 23; // of a face
const NAME_HEIGHT = 21; // of the name under it
const ASIDE = [0, -10, 10, -17, 17, -24, 24]; // where words may stand: so far off their line,
const ALONG = [0, -0.12, 0.12, -0.24, 0.24]; // and so far along it from its middle
const HIDDEN = 100; // words over words or a face, against
const STRUCK = 4; // words across another line

/**
 * @typedef {object} TiesLook How everybody is drawn and reached.
 * @property {(node: object) => string} [face] A node's picture, as HTML 42 px across (its first letter when left out).
 * @property {(node: object) => string} [reach] The attributes of the link to its page (`href` to its `path` when left out; '' for none).
 */

/**
 * @typedef {import('./graph-data.js').GraphLink & { short?: string }} Tie A link, with fewer words for its line where `says` is long.
 */

const firstLetter = ({ name, id }) => `<i>${escapeHtml((name ?? id).slice(0, 1))}</i>`;

/**
 * The drawing.
 *
 * @param {TiesLook & {
 *   kinds: import('./graph-data.js').GraphKind[],
 *   nodes: import('./graph-data.js').GraphNode[],
 *   links: Tie[],
 *   width?: number,
 *   layout?: typeof layOutTies,
 *   words?: Partial<typeof GRAPH_WORDS>,
 * }} options The groups (`kinds`), who is in them and their ties: what `createGraph` takes too. A tie is drawn where both its ends are in a
 *   group, and one for a pair. `width`: how wide it is shown, in pixels (1000). `layout`: places them some other way.
 * @returns {string} An `<svg>`.
 */
export function tiesHtml({ kinds, nodes, links, width = 1000, face = firstLetter, reach = reachPath, layout = layOutTies, words = {} }) {
  const drawn = oneForAPair(links),
    { height, boxes, places } = layout({ kinds, nodes, links: drawn, width }),
    colors = new Map(kinds.map(({ id, color }, i) => [id, color ?? colorAt(i)])),
    people = new Map(
      nodes.filter(({ id }) => places.has(id)).map(node => [node.id, { node, ...places.get(node.id), half: halfName(node) }]),
    ),
    ties = drawn
      .filter(({ from, to }) => people.has(from) && people.has(to))
      .map(link => ({ link, ...lineBetween(people.get(link.from), people.get(link.to)) })),
    nameOf = id => people.get(id).node.name ?? id,
    colorOf = id => escapeHtml(colors.get(people.get(id).node.kind));
  placeWords(ties, takenBy(people, boxes));

  const groups = boxes.map(
    ({ kind, x, y, width: across, height: down }) =>
      `<g style="--c:${escapeHtml(colors.get(kind.id))}"><rect x="${tenth(x)}" y="${tenth(y)}" width="${tenth(across)}" height="${tenth(down)}" rx="14"/>` +
      `<text x="${tenth(x + 15)}" y="${tenth(y + 23)}">${escapeHtml(kind.name ?? kind.id)}</text></g>`,
  );
  const lines = ties.map(
    ({ link, x1, y1, x2, y2 }) =>
      `<path d="${arrow(x1, y1, x2, y2)}" style="--c:${colorOf(link.from)}" role="img" aria-label="${escapeHtml(`${nameOf(link.from)} ${link.says ?? ''} ${nameOf(link.to)}`)}"/>`,
  );
  const said = ties
    .filter(({ words: at }) => at)
    .map(
      ({ link, words: { x, y, angle } }) =>
        `<text transform="translate(${tenth(x)} ${tenth(y)}) rotate(${tenth((angle * 180) / Math.PI)})" dominant-baseline="central">${escapeHtml(wordsOn(link))}</text>`,
    );
  const faces = Array.from(people.values(), ({ node, x, y }) => {
    const to = reach(node),
      tag = to ? 'a' : 'span';
    return (
      `<foreignObject x="${tenth(x - 75)}" y="${tenth(y - RADIUS)}" width="150" height="68">` +
      `<${tag} class="rwt-one" style="--c:${escapeHtml(colors.get(node.kind))}" ${to}>${face(node)}<b>${escapeHtml(node.name ?? node.id)}</b></${tag}></foreignObject>`
    );
  });
  return (
    `<svg class="rwt" viewBox="0 0 ${tenth(width)} ${tenth(height)}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${escapeHtml(words.ties ?? GRAPH_WORDS.ties)}">` +
    `<g class="rwt-groups" aria-hidden="true">${groups.join('')}</g><g class="rwt-lines">${lines.join('')}</g>` +
    `<g class="rwt-words" aria-hidden="true">${said.join('')}</g>${faces.join('')}</svg>`
  );
}

/**
 * The ties in words, each with where it is told: those the drawing has no room for among them.
 *
 * @param {TiesLook & { nodes: import('./graph-data.js').GraphNode[], links: Tie[] }} options The ties, under the heading their `kind` says, in
 *   the order the headings first come.
 * @returns {string} Headings and lists.
 */
export function tieListHtml({ nodes, links, reach = reachPath }) {
  const byId = new Map(nodes.map(node => [node.id, node])),
    named = id => {
      const node = byId.get(id) ?? { id },
        to = reach(node),
        name = escapeHtml(node.name ?? id);
      return to ? `<a ${to}>${name}</a>` : `<b>${name}</b>`;
    },
    row = ({ from, says = '', to, source }) =>
      `<li>${named(from)} ${escapeHtml(says)} ${named(to)}${source ? ` <small>${escapeHtml(source)}</small>` : ''}</li>`;
  return Array.from(
    Map.groupBy(links, ({ kind }) => kind ?? ''),
    ([heading, rows]) => `${heading ? `<h4>${escapeHtml(heading)}</h4>` : ''}<ul>${rows.map(row).join('')}</ul>`,
  ).join('');
}

const tenth = value => Math.round(value * 10) / 10;
const halfName = ({ name, id }) => (name ?? id).length * 3.8 + 4;

function oneForAPair(links) {
  const met = new Set();
  return links.filter(({ from, to }) => {
    const pair = JSON.stringify([from, to].sort());
    return from !== to && !met.has(pair) && met.add(pair);
  });
}

// A line with its head: from (x1, y1) to a point at (x2, y2)
function arrow(x1, y1, x2, y2) {
  const long = Math.hypot(x2 - x1, y2 - y1) || 1,
    ux = (x2 - x1) / long,
    uy = (y2 - y1) / long,
    barb = turn => `${tenth(x2 - 8 * ux - turn * 3.6 * uy)} ${tenth(y2 - 8 * uy + turn * 3.6 * ux)}`;
  return `M${tenth(x1)} ${tenth(y1)}L${tenth(x2)} ${tenth(y2)}M${barb(1)}L${tenth(x2)} ${tenth(y2)}L${barb(-1)}`;
}

// From one face to the other, clear of both and of the names under them
function lineBetween(from, to) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    length = Math.hypot(dx, dy) || 1,
    ux = dx / length,
    uy = dy / length,
    // how far the line runs under a face before it is past the name
    leaving = (one, isDown) =>
      isDown && RADIUS * Math.abs(ux / uy) < one.half
        ? Math.min((RADIUS + NAME_HEIGHT) / Math.abs(uy), one.half / Math.abs(ux || 1e-9))
        : RADIUS + 2,
    start = leaving(from, dy > 0),
    end = leaving(to, dy < 0) + 2;
  return { x1: from.x + ux * start, y1: from.y + uy * start, x2: to.x - ux * end, y2: to.y - uy * end };
}

// What words may not stand over: faces, names and the groups' titles. A box is its middle and half its size.
const takenBy = (people, boxes) => [
  ...Array.from(people.values()).flatMap(({ x, y, half }) => [
    { x, y, w: RADIUS, h: RADIUS },
    { x, y: y + RADIUS + 9, w: half, h: 9 },
  ]),
  ...boxes.map(({ kind, x, y }) => {
    const half = (kind.name ?? kind.id).length * 4.6;
    return { x: x + 15 + half, y: y + 19, w: half, h: 9 };
  }),
];

// Gives each line's words the clearest place along it
function placeWords(ties, taken) {
  for (const tie of ties) {
    const text = wordsOn(tie.link);
    if (!text) continue;
    const { x1, y1, x2, y2 } = tie,
      dx = x2 - x1,
      dy = y2 - y1,
      angle = Math.atan2(dy * Math.sign(dx || 1), Math.abs(dx)), // never upside down
      w = lengthOf(text) / 2 + 3;
    let best = null;
    for (const aside of ASIDE)
      for (const along of ALONG) {
        const box = {
          x: (x1 + x2) / 2 + dx * along - aside * Math.sin(angle),
          y: (y1 + y2) / 2 + dy * along + aside * Math.cos(angle),
          ...{ w, h: 8, angle },
        };
        const cost =
          Math.abs(aside) / 20 +
          Math.abs(along) * 2 +
          HIDDEN * taken.filter(other => boxesOverlap(box, other)).length +
          STRUCK * ties.filter(other => other !== tie && isAcross(box, other)).length;
        if (!best || cost < best.cost) best = { cost, box };
      }
    tie.words = best.box;
    taken.push(best.box);
  }
}

// Whether a line runs through words: across the line through their middle
function isAcross({ x, y, w, angle }, { x1, y1, x2, y2 }) {
  const ax = w * Math.cos(angle),
    ay = w * Math.sin(angle);
  return areCrossed({ x: x - ax, y: y - ay }, { x: x + ax, y: y + ay }, { x: x1, y: y1 }, { x: x2, y: y2 });
}

/**
 * Whether two boxes, each turned or not, lie over each other.
 *
 * @param {{ x: number, y: number, w: number, h: number, angle?: number }} a One: its middle, half its width and height, and its turn.
 * @param {{ x: number, y: number, w: number, h: number, angle?: number }} b The other.
 * @returns {boolean}
 */
export function boxesOverlap(a, b) {
  const first = a.angle ?? 0,
    second = b.angle ?? 0,
    reachAlong = (box, turn) => box.w * Math.abs(Math.cos(turn)) + box.h * Math.abs(Math.sin(turn));
  // apart along any of their four sides is apart
  return [first, first + Math.PI / 2, second, second + Math.PI / 2].every(
    axis =>
      Math.abs((a.x - b.x) * Math.cos(axis) + (a.y - b.y) * Math.sin(axis)) < reachAlong(a, axis - first) + reachAlong(b, axis - second),
  );
}
