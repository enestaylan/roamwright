/**
 * The text of an article: its sections and paragraphs, the `[[links]]` in it, and the same as plain words. What a wiki does with it is in
 * runtime/wiki/.
 *
 * ```js
 * const [{ paras }] = parseArticle('It stands on [[The Downs|the downs]].');
 * console.log(plainArticleParagraph(paras[0])); // 'It stands on the downs.'
 * ```
 *
 * @level page
 * @need short articles written as plain text, with links and headings
 * @module
 */

/** Matches inline wiki links written as `[[Target]]` or `[[Target|Shown words]]`. */
export const ARTICLE_LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

/**
 * The encyclopedia's address for a place's article: the place's own page (`location/<name>`, an address a world travels to)
 * under `wiki/`, which a world opens as a page to read. A world names no glossary section `location`.
 *
 * @param {string} placePath The place's page, `location/<name>`.
 * @returns {string} `wiki/location/<name>`.
 */
export function placeArticlePath(placePath) {
  return 'wiki/' + placePath;
}

/**
 * Splits plain-text article markup into sections of paragraphs.
 *
 * Lines starting with `## ` begin titled sections; paragraphs are separated by blank lines and
 * internal whitespace is collapsed to single spaces. Any text preceding the first heading is
 * returned as a section with `title: null`.
 *
 * @param {string} text Raw article markup.
 * @returns {Array<{ title: string | null, paras: string[] }>}
 */
export function parseArticle(text) {
  const sections = [];
  for (const chunk of text.trim().split(/^## /m)) {
    if (!chunk.trim()) continue;
    const titled = sections.length || text.trimStart().startsWith('## ');
    const [first, ...rest] = chunk.split('\n');
    const body = titled ? rest.join('\n') : chunk;
    sections.push({
      title: titled ? first.trim() : null,
      paras: body
        .split(/\n\s*\n/)
        .map(p => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    });
  }
  return sections;
}

/**
 * Strips `[[Target]]` / `[[Target|Shown]]` link syntax from a paragraph, keeping the displayed words.
 *
 * @param {string} para Paragraph text possibly containing wiki links.
 * @returns {string}
 */
export function plainArticleParagraph(para) {
  return para.replace(ARTICLE_LINK, (_m, name, shown) => shown ?? name);
}

/**
 * A parsed article as plain text in its sections, the lede first, for a page written without the reader's markup.
 *
 * @param {{ lede?: string, sections: Array<{ title: string | null, paras: string[] }> }} entry
 * @returns {Array<{ title: string | null, paras: string[] }>}
 */
export function plainArticleSections(entry) {
  const plain = entry.sections.map(({ title, paras }) => ({ title, paras: paras.map(plainArticleParagraph) }));
  return entry.lede ? [{ title: null, paras: [plainArticleParagraph(entry.lede)] }, ...plain] : plain;
}
