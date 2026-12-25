/**
 * A family tree, or an organisation, as text: a box for each with a line to whoever stands under them. For a page of one's own or one made at
 * a build; `tree.js` puts it in an element.
 *
 * ```js
 * import { treeHtml } from 'roamwright/runtime/graph/tree-markup.js';
 *
 * document.body.innerHTML = treeHtml({
 *   nodes: [{ id: 'guild', name: 'The guild' }, { id: 'north', name: 'North yard' }, { id: 'south', name: 'South yard' }],
 *   links: [{ from: 'guild', says: 'runs', to: 'north' }, { from: 'guild', says: 'runs', to: 'south' }],
 * });
 * ```
 *
 * @module
 * @level page
 * @need a family tree as text a build can write
 */

import { escapeHtml } from '../pages/html-text.js';
import { legendHtml, reachPath } from '../pages/page-drawing-markup.js';
import { colorAt } from '../pages/page-theme.js';
import { createCalendar } from './calendar.js';
import { GRAPH_WORDS } from './graph-words.js';
import { layOutTree } from './tree-layout.js';

const LETTER = 7.4; // how wide a letter of a name is, about
const NARROW = 560; // a page as wide as a phone's: smaller boxes

/**
 * @typedef {object} TreeLook How everybody is drawn and reached.
 * @property {(node: object) => string} [face] A node's picture, as HTML 30 px across (none when left out).
 * @property {(node: object) => string} [reach] The attributes of the link to its page (`href` to its `path` when left out; '' for none).
 * @property {(node: object) => string} [line] The small words under its name (when it was, by its `at` and `until`, when left out).
 * @property {import('./calendar.js').Calendar} [calendar] Writes those dates.
 */

/**
 * The drawing.
 *
 * @param {TreeLook & {
 *   nodes: import('./graph-data.js').GraphNode[],
 *   links: import('./tree-layout.js').TreeLink[],
 *   kinds?: import('./graph-data.js').GraphKind[],
 *   chosen?: string,
 *   direction?: 'down' | 'across',
 *   width?: number,
 *   box?: { width: number, height: number },
 *   layout?: typeof layOutTree,
 *   words?: Partial<typeof GRAPH_WORDS>,
 * }} options Who there is, and who stands under whom (`from` over `to`, or under it where `isUnder`) or beside (`isBeside`). Only those with a link are drawn, or all when
 *   there is none. `kinds`: colours them, where there are several. `chosen`: the one it is about, marked. `direction`: which way it grows; left
 *   out, the way that fits `width` (1000). `box`: the size of each. `layout`: places them some other way.
 * @returns {string} HTML. What is wider than the page scrolls.
 */
export function treeHtml({
  nodes,
  links,
  kinds = [],
  chosen,
  direction,
  width = 1000,
  calendar = createCalendar(),
  face = () => '',
  reach = reachPath,
  line = node => calendar.span(node),
  box,
  layout = layOutTree,
  words = {},
}) {
  const linked = new Set(links.flatMap(({ from, to }) => [from, to])),
    drawn = linked.size ? nodes.filter(({ id }) => linked.has(id)) : nodes,
    looks = drawn.map(node => ({ node, picture: face(node), small: line(node) })),
    size = box ?? boxFor(looks, width < NARROW),
    {
      width: across,
      height,
      places,
      lines,
    } = waysOf(direction, width, way =>
      layout({
        nodes: drawn,
        links,
        direction: way,
        within: width,
        box: size,
        gap: { rows: way === 'across' && width < NARROW ? 26 : 44 },
      }),
    );
  const colors = new Map(kinds.map(({ id, color }, i) => [id, color ?? colorAt(i)])),
    used = kinds.filter(({ id }) => drawn.some(({ kind }) => kind === id)),
    indexes = new Map(drawn.map(({ id }, i) => [id, i])),
    endsOf = line => [...new Set(line.links.flatMap(({ from, to }) => [indexes.get(from), indexes.get(to)]))].join(' ');
  const strokes = lines.map(
    line =>
      `<path d="M${line.points.map(([x, y]) => `${tenth(x)} ${tenth(y)}`).join('L')}"${line.isBeside ? ' class="is-beside"' : ''} data-ends="${endsOf(line)}"/>`,
  );
  const boxes = looks
    .map(look => ({ ...look, ...places.get(look.node.id) }))
    .toSorted((a, b) => a.y - b.y || a.x - b.x) // read from the top
    .map(({ node, picture, small, x, y }) => {
      const to = reach(node),
        tag = to ? 'a' : 'div',
        color = used.length > 1 ? `;--c:${escapeHtml(colors.get(node.kind) ?? '')}` : '';
      return (
        `<${tag} class="rwf-one${node.id === chosen ? ' is-chosen' : ''}${color ? ' has-kind' : ''}" data-one="${indexes.get(node.id)}"${node.id === chosen ? ' aria-current="true"' : ''} ` +
        `style="left:${tenth(x - size.width / 2)}px;top:${tenth(y - size.height / 2)}px;width:${size.width}px;height:${size.height}px${color}" ${to}>` +
        `${picture}<span><b>${escapeHtml(node.name ?? node.id)}</b>${small ? `<small>${escapeHtml(small)}</small>` : ''}</span></${tag}>`
      );
    });
  const legend = used.map(({ id, name, plural }) => ({ id, name: plural ?? name ?? id, color: colors.get(id) }));
  return (
    legendHtml(legend) +
    `<div class="rw-scroll" role="group" aria-label="${escapeHtml(words.tree ?? GRAPH_WORDS.tree)}"${across > width ? ' tabindex="0"' : ''}>` +
    `<div class="rwf-tree" style="width:${Math.ceil(across)}px;height:${Math.ceil(height)}px">` +
    `<svg viewBox="0 0 ${Math.ceil(across)} ${Math.ceil(height)}" aria-hidden="true">${strokes.join('')}</svg>${boxes.join('')}</div></div>`
  );
}

const tenth = value => Math.round(value * 10) / 10;

// Large enough for the longest name in two lines, and no larger
function boxFor(looks, isNarrow) {
  const lettersOf = ({ node }) => {
      const name = node.name ?? node.id;
      return Math.max(name.length / 1.7, ...name.split(/\s+/).map(word => word.length));
    },
    picture = looks.some(look => look.picture) ? 36 : 0,
    most = isNarrow ? 122 : 176,
    least = isNarrow ? 78 : 92,
    letters = Math.max(0, ...looks.map(lettersOf), ...looks.map(({ small }) => small.length * 0.82));
  return {
    width: Math.round(Math.min(most, Math.max(least, letters * LETTER + 28 + picture))),
    height: looks.some(({ small }) => small) ? 58 : 44,
  };
}

// The way it was asked for, or the one that fits; the less wide of the two where neither does
function waysOf(direction, width, lay) {
  if (direction) return lay(direction);
  const down = lay('down');
  if (down.width <= width) return down;
  const across = lay('across');
  return across.width <= Math.max(width, down.width) ? across : down;
}
