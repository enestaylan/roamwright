/**
 * The first words of an article for a small space: the sign a visitor reads on coming into a room, a card on a map. One or two whole sentences, that name what they are of.
 *
 * ```js
 * import { openingWords } from 'roamwright/runtime/wiki/opening-words.js';
 *
 * openingWords('Inside the Mill', ['# History\n\nThe [[mill|Mill]] grinds the corn of four farms. It burned down once; the wheel is new.']);
 * // 'The Mill grinds the corn of four farms. It burned down once; the wheel is new.'
 * ```
 *
 * @level page
 * @need a line or two from an article beside a thing or on a door
 * @module
 */

/** How long they may be, in letters. */
export const OPENING_LETTERS = Object.freeze({
  least: 90, // after fewer, the next sentence or paragraph is read too, however long
  enough: 130, // after which no further sentence is taken
  most: 330, // what two sentences come to at the most
  long: 200, // a sentence longer than this ends at its first colon or semicolon, where a list begins
});

/**
 * An article's text without its links' brackets, in single spaces.
 *
 * @param {string} text With links as `[[address|words]]`.
 * @returns {string}
 */
export const withoutLinks = text =>
  text
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** The first paragraphs that tell of the thing, not of the page. */
function firstParagraphs(article, least) {
  let told = '';
  for (const line of (article ?? '').split('\n').map(withoutLinks)) {
    if (told.length >= least) break;
    if (line && !line.startsWith('#') && !/^This page\b/.test(line)) told += (told && ' ') + line;
  }
  return told;
}

/** One or two sentences of it. */
function brief(text, { least, enough, most, long }) {
  const shorter = sentence => (sentence.length > long ? sentence.replace(/^(.{60,}?)[:;] .*$/, '$1.') : sentence);
  let said = '';
  for (const sentence of (text.match(/[^.!?]+(?:[.!?]+(?=\s|$)["”’]?|$|[.!?])+/g) ?? [text]).map(shorter)) {
    if (said.length > enough || (said.length >= least && said.length + sentence.length > most)) break;
    said += sentence;
  }
  return said.trim();
}

/** The words name the place: its title stands before those that tell only what is in it. */
function named(title, text) {
  const place = title.replace(/^Inside (the )?/, (_, the) => (the ? 'The ' : '')),
    names = (place.match(/\p{Lu}[\p{L}’']{3,}/gu) ?? []).map(name => name.replace(/[’']s$/, ''));
  return names.some(name => text.includes(name)) ? text : `${place}. ${text}`;
}

/**
 * The words.
 *
 * @param {string} title What they are of; `Inside the …` is taken off a room's.
 * @param {Array<string | undefined>} articles Where they are looked for, in turn: the thing's own article first, and what it stands in after it, which is read too where the first
 *   says little.
 * @param {string} [otherwise=''] What is said where no article says anything.
 * @param {Partial<typeof OPENING_LETTERS>} [letters]
 * @returns {string}
 */
export function openingWords(title, articles, otherwise = '', letters) {
  const room = { ...OPENING_LETTERS, ...letters };
  let text = '';
  for (const [i, article] of articles.entries()) {
    if (i && text.length >= room.least) break;
    text = i ? `${text} ${firstParagraphs(article, room.least)}` : firstParagraphs(article, room.least);
  }
  return named(title, brief(text.trim() || otherwise, room));
}
