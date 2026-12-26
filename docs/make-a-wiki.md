# Make a wiki

A wiki is a list of articles that link to each other: the people of a world, its streets, its ships, whatever it has. You write the articles as plain data. One call gives you the page over your world: lists, links both ways, a search that forgives a slip, an address for each article, and a way from an article to its place.

## In one call

This is a whole page. The world behind it is yours; here a line of text stands for it.

```html
<!doctype html>
<meta charset="utf-8" />
<title>Millbrook</title>
<script type="importmap">
  { "imports": { "roamwright/": "./node_modules/roamwright/" } }
</script>
<p id="world">Millbrook, on a quiet afternoon.</p>
<button id="open">Look something up</button>
<script type="module">
  import { createWiki } from 'roamwright/runtime/wiki/wiki.js';

  const wiki = createWiki({
    kinds: [
      { id: 'person', name: 'Person', plural: 'People', faces: true },
      { id: 'shop', name: 'Shop', plural: 'Shops', color: '#f0a457' },
      { id: 'line', name: 'Bus line', plural: 'Bus lines' },
    ],
    articles: [
      { name: 'Ada Moss', kind: 'person', line: 'Baker', lede: 'Opens [[Corner Bakery|the bakery]] at five.' },
      { name: 'Corner Bakery', kind: 'shop', lede: 'Bread and gossip.', facts: { Opened: '1961', Keeper: '[[Ada Moss]]' }, place: { x: 40, z: -12 } },
      { name: 'Line 4', kind: 'line', lede: 'Stops at [[Corner Bakery]] every ten minutes.', text: 'It once ran at night.\n\n## The storm\n\nOne bus kept going.' },
    ],
    travel: ({ name }) => (document.querySelector('#world').textContent = `You stand before ${name}.`),
  });
  document.querySelector('#open').addEventListener('click', () => wiki.open());
</script>
```

Open it, press **Look something up**, and follow a link. The address behind the page changes to `#wiki/shop/corner-bakery`, so a link leads to an article and the browser's back button goes to the one before. Articles with a `place` have **Go there**, which shuts the wiki and calls your `travel` with the article. What `place` holds is between you and your `travel`.

In a world made by `createWorld` this is an option: [`wiki: { kinds, articles }`](make-a-world.md#4-change-the-page) brings the button, the way to places and the search with it.

## What an article holds

Only `name` and `kind` are needed.

| Field                           | What it is                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `lede`                          | What it is, in a sentence. Cards and the search show it.                                                       |
| `text`                          | The rest. An empty line parts paragraphs, `## ` begins a section, `[[Name]]` or `[[Name\|other words]]` links. |
| `facts`                         | A small table, `{ Opened: '1961' }`. Links work here too.                                                      |
| `line`, `tag`, `kicker`         | The small line under the name, a badge on the card, the line over the name.                                    |
| `also`                          | Other names that links and the search find it by.                                                              |
| `portrait`, `color`             | A picture's address and a colour. Without a picture a kind with `faces` shows the first letter.                |
| `place`                         | Where it is, for `travel`, `showOnMap` and a [small map](draw-a-graph.md#a-small-map): `{ x, z }` in metres.   |
| `at`, `until`, `value`          | When it was and how much it is, for a [timeline or a chart](draw-a-graph.md).                                  |
| `people`, `sources`, `keywords` | Articles shown on its card, where it is told, more words for the search.                                       |
| `id`, `path`                    | Your own id (the name as an address writes it when left out), and an address of your own.                      |

A field that the engine does not know stays on the article, and your own functions can read it.

## Who reads it, and in which language

Every word the page says of itself can be yours, and so can the look. The names of colours are those of [`runtime/pages/page-theme.js`](../runtime/pages/page-theme.js), which every page of the engine shares, so you may also set them once in your stylesheet as `--rw-accent` and the like.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { createWikiParts } from 'roamwright/runtime/wiki/wiki-markup.js';

const fleet = {
  kinds: [{ id: 'schiff', name: 'Schiff', plural: 'Schiffe', faces: true }],
  articles: [
    { name: 'Öland', kind: 'schiff', lede: 'Lief 61.4 aus dem Ring.' },
    { name: 'Заря', kind: 'schiff', lede: 'Schwester der [[Öland]].' },
  ],
  words: { title: 'Logbuch', search: 'Nachschlagen…', links: 'Hier genannt', backlinks: 'Genannt bei', back: list => `Zurück zu ${list}` },
  language: 'de',
  theme: { accent: '#ffb25a', paper: '#14110d', display: 'Georgia, serif' },
}; // createWiki(fleet)

const part = createWikiParts({ ...fleet, catalog: createWikiCatalog(fleet) });
console.assert(part.article(createWikiCatalog(fleet).of('Öland')).includes('Zurück zu Schiffe'));
```

All the words there are stand in [`runtime/wiki/wiki-words.js`](../runtime/wiki/wiki-words.js).

## Choose what is shown

- `actions` puts more buttons on an article: `{ name: 'Call', when: article => article.phone, run: article => … }`. With `onCard` the card has it too.
- `rows` puts more under an article: chips of other articles, ties told as sentences, plain lines, or a drawing: `{ name: 'Family', ...treeFigure({ links }) }`, `{ name: 'Where it is', ...placeMapFigure({ land, chosen: article.name }) }`. A row that is `false` is left out, so write `article.place && { … }`.
- `show` leaves out what you do not want: `{ facts: false, backlinks: article => article.kind === 'shop' }`.
- `lists` gives a tab several pages: `{ person: [{ id: 'trade', name: 'By trade', groups: [{ name: 'Bakers', items: ['Ada Moss'] }] }] }`. A list may be a drawing too: [a family tree, a timeline, a chart, a map, who knows whom](draw-a-graph.md#in-a-wiki). `draw` in place of groups gives HTML of its own, `mount` puts something living there.
- `targets` names what else a link may lead to, such as a scene or a page of your site; `follow` is called when one is pressed.
- `parts` puts one of your own in place of the engine's: `face`, `link`, `chip`, `card`, `story`, `group`, `facts`, `row`, `actions` or `article`. The parts are made of each other, so a face of your own is on the cards, the chips and the page.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { createWikiParts } from 'roamwright/runtime/wiki/wiki-markup.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'person', name: 'Person' }],
  articles: [
    { name: 'Ada Moss', kind: 'person', lede: 'Baker.', phone: '12' },
    { name: 'Tom Reed', kind: 'person', lede: 'Drives the bus.' },
  ],
});
const part = createWikiParts({
  catalog,
  actions: [{ name: 'Call', when: person => person.phone, run: person => console.log('ringing', person.phone) }],
  rows: person => [{ name: 'Ties', sentences: [{ from: 'Tom Reed', says: 'buys bread of', to: 'Ada Moss' }] }],
  show: { backlinks: false },
  parts: { face: ({ name }) => `<i class="badge">${name[0]}</i>` },
});
console.assert(part.article(catalog.of('Ada Moss')).includes('buys bread of'));
```

## When there is a lot to read

Lists and the search need the names and the ledes. The texts can wait until the first article is opened: leave `text` out and give `load`, which fetches them all once, as a table by article id.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'shop', name: 'Shop' }],
  articles: [{ name: 'Corner Bakery', kind: 'shop', lede: 'Bread and gossip.' }],
  load: async () => ({ 'corner-bakery': 'The oven is older than the street.' }), // or import('./texts.js')
});
await catalog.load();
console.assert(catalog.sections(catalog.of('Corner Bakery'))[0].paras[0].startsWith('The oven'));
```

## No dead links, and a page for each article

`check()` names what is wrong: a link that leads nowhere, two articles at one address, an unknown kind, an article with nothing in it. Call it in a test.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { wikiPages } from 'roamwright/runtime/wiki/wiki-pages.js';

const town = {
  site: 'Millbrook',
  kinds: [{ id: 'shop', name: 'Shop', plural: 'Shops' }],
  articles: [{ name: 'Corner Bakery', kind: 'shop', lede: 'Next to [[The Mill]].' }],
};
const catalog = createWikiCatalog(town);
console.assert(catalog.check()[0].problem === "a dead link to 'The Mill'");
const pages = wikiPages({ ...town, catalog, base: '/town/' }); // [{ path: 'wiki', html, … }, { path: 'wiki/shop/corner-bakery', … }]
```

Those pages are whole documents for search engines and for whoever has no WebGL. Each has a title that no other has, a description and, with your `origin`, one address. Two articles that tell the very same name the first of them as the one to be found. `titleOf` writes titles of your own. With the wiki in a module that exports it as `wiki`, one line writes them and refuses a wiki with a dead link. With an `origin` it writes a sitemap too:

```sh
node node_modules/roamwright/scripts/wiki-pages.mjs wiki.js build --check   # looks only
node node_modules/roamwright/scripts/wiki-pages.mjs wiki.js build           # writes build/wiki/…/index.html
```

Then give `createWiki` the same `base`, and its addresses are those of the files.

## In a page of your own

- `root` is an element of yours that the wiki fills, in place of its own sheet; `openPanel` opens the panel that holds it, and `closePanel` shuts it when the reader presses ×.
- `address` is a router of yours, with `href`, `shown` and `back` as [`runtime/wiki/wiki-address.js`](../runtime/wiki/wiki-address.js) tells. `address: false` lets the address bar be.
- `onWait`, `onFail` and `onDraw` tell you when something is fetched, when that failed, and when a page was drawn.
- Each layer can be had alone: the catalog knows the articles, the parts give HTML, the page puts them on the screen.

[`examples/small-world-wiki.js`](../examples/small-world-wiki.js) is the small world's wiki in less than 60 lines: a family tree, a timeline, a chart, a map under each place and the way of a journey. Its ten articles stand beside it in [`small-world-articles.js`](../examples/small-world-articles.js).
