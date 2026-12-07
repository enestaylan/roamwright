/**
 * The knowledge-graph page's markup (runtime/knowledge-graph-page.js): its frame, the legend, the search's results and the
 * chosen node's card, each an HTML string built from plain data, every word escaped.
 * @module
 */

/**
 * Escapes text for HTML, in an element or an attribute.
 * @param {unknown} text
 * @returns {string}
 */
export const escapeGraphHtml = text =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapeHtml = escapeGraphHtml;
const dot = color => `<i class="kg-dot" style="background:${escapeHtml(color ?? '#999')}"></i>`;

/**
 * The page's frame: the bar (search, filter, legend), the stage (canvas, status line, zoom buttons) and the empty card.
 * @param {{ placeholder: string }} say The page's words.
 * @param {Array<{ value: number, label: string }> | null} books The filter's choices; none: no filter.
 * @param {string} filterLabel Words before the filter.
 * @returns {string}
 */
export function graphPageHtml(say, books, filterLabel) {
  return (
    `<div class="kg-bar"><div class="kg-find"><input type="search" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(say.placeholder)}" placeholder="${escapeHtml(say.placeholder)}" /><ul class="kg-results" hidden></ul></div>` +
    (books
      ? `<label class="kg-filter">${escapeHtml(filterLabel)} <select>${books.map(b => `<option value="${b.value}">${escapeHtml(b.label)}</option>`).join('')}</select></label>`
      : '') +
    `<div class="kg-legend" role="group" aria-label="Kinds shown"></div></div>` +
    `<div class="kg-stage"><canvas aria-label="The knowledge graph"></canvas><p class="kg-status" hidden></p>` +
    `<div class="kg-zoom"><button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="out" aria-label="Zoom out">−</button><button data-zoom="fit" aria-label="Show it all">⤢</button></div>` +
    `<aside class="kg-card" hidden></aside></div>`
  );
}

/**
 * The legend's buttons: one a kind that has nodes, in the kinds' order, pressed while the kind is shown.
 * @param {Array<{ id: string, name: string, plural?: string, color: string }>} kinds
 * @param {Map<string, number>} counts Nodes of each kind.
 * @param {Set<string>} kindsOff Kinds switched off.
 * @returns {string}
 */
export function graphLegendHtml(kinds, counts, kindsOff) {
  return kinds
    .filter(k => counts.get(k.id))
    .map(
      k =>
        `<button type="button" data-kind="${escapeHtml(k.id)}" aria-pressed="${!kindsOff.has(k.id)}">${dot(k.color)}${escapeHtml(k.plural ?? k.name)} <small>${counts.get(k.id)}</small></button>`,
    )
    .join('');
}

/**
 * The search's results: each found node with its colour and kind, the picked one marked; or the words for no match.
 * @param {Array<{ node: { id: string, label: string, kind: string } }>} found From `KnowledgeGraph.find`.
 * @param {number} picked The marked result.
 * @param {Record<string, { name: string, color: string }>} kindOf The kinds by id.
 * @param {string} none Words for no match.
 * @returns {string}
 */
export function graphResultsHtml(found, picked, kindOf, none) {
  if (!found.length) return `<li class="none">${escapeHtml(none)}</li>`;
  return found
    .map(
      ({ node }, i) =>
        `<li><button type="button" data-node="${escapeHtml(node.id)}" class="${i === picked ? 'on' : ''}">${dot(kindOf[node.kind]?.color)}<b>${escapeHtml(node.label)}</b><small>${escapeHtml(kindOf[node.kind]?.name ?? node.kind)}</small></button></li>`,
    )
    .join('');
}

// The link to a node's page, or one to each of its pages named by its kind ("Open its page · God").
function pagesHtml(node, kindOf, href, say) {
  const pages = node.pages?.length ? node.pages : node.path ? [{ kind: node.kind, path: node.path }] : [];
  const link = (page, words) =>
    `<a class="kg-open" href="${escapeHtml(href(page.path))}" data-path="${escapeHtml(page.path)}">${escapeHtml(words)} →</a>`;
  if (pages.length < 2) return pages.map(page => link(page, say.open)).join('');
  return `<div class="kg-opens">${pages.map(page => link(page, `${say.open} · ${kindOf[page.kind]?.name ?? page.kind}`)).join('')}</div>`;
}

/**
 * The chosen node's card: its kind and first book, name, line, the link to its page (to each, named by its kind, when it has
 * several: `pages`), the ties that have words ("A serves B") and its neighbours grouped by kind, each a button that chooses it.
 * @param {object} options
 * @param {number} options.index The node's index.
 * @param {{ label: string, kind: string, text?: string, path?: string | null, pages?: Array<{ kind: string, path: string }>, book: number }} options.node
 * @param {Array<{ kind: string, items: Array<{ node: object, edge: object }> }>} options.groups From `KnowledgeGraph.neighbours`.
 * @param {Record<string, { name: string, plural?: string, color: string }>} options.kindOf The kinds by id.
 * @param {Array<{ value: number, label: string }> | null} options.books The filter's choices, to name the node's book.
 * @param {(path: string) => string} options.href A page path as a link's address.
 * @param {{ open: string, firstIn: string }} options.say The page's words.
 * @returns {string}
 */
export function graphCardHtml({ index, node, groups, kindOf, books, href, say }) {
  const kind = kindOf[node.kind] ?? { name: node.kind, color: '#999' };
  const bookName = books?.find(b => b.value === node.book)?.label;
  const ties = groups
    .flatMap(g => g.items)
    .filter(item => item.edge.label)
    .map(({ node: other, edge }) => {
      const [a, b] = edge.from === index ? [node, other] : [other, node];
      return `<li><b>${escapeHtml(a.label)}</b> ${escapeHtml(edge.label)} <b>${escapeHtml(b.label)}</b></li>`;
    });
  return (
    `<button class="kg-x" type="button" aria-label="Close">×</button>` +
    `<div class="kg-kind">${dot(kind.color)}${escapeHtml(kind.name)}${bookName ? ` · ${escapeHtml(say.firstIn)} ${escapeHtml(bookName)}` : ''}</div>` +
    `<h3>${escapeHtml(node.label)}</h3>` +
    (node.text ? `<p>${escapeHtml(node.text)}</p>` : '') +
    pagesHtml(node, kindOf, href, say) +
    (ties.length ? `<ul class="kg-ties">${ties.join('')}</ul>` : '') +
    groups
      .map(
        g =>
          `<h4>${escapeHtml(kindOf[g.kind]?.plural ?? g.kind)} · ${g.items.length}</h4><div class="kg-chips">` +
          g.items
            .map(
              ({ node: other }) =>
                `<button type="button" data-node="${escapeHtml(other.id)}">${dot(kindOf[other.kind]?.color)}<span>${escapeHtml(other.label)}</span></button>`,
            )
            .join('') +
          `</div>`,
      )
      .join('')
  );
}
