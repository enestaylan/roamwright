---
title: runtime/wiki
---

# runtime/wiki

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/wiki/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A card, a link or an article of a wiki in a page of my own

`createWikiParts` of `runtime/wiki/wiki-markup.js` ([A page](page.md)). The parts a wiki's page is drawn from, each a function that gives HTML: a face, a chip, a link, a card, a row under an article, an article. They are made of each other, so a world that gives one of its own has it everywhere, and what it does not name stays as it is:

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { createWikiParts } from 'roamwright/runtime/wiki/wiki-markup.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'ship', name: 'Ship', faces: true }],
  articles: [{ name: 'Far Lantern', kind: 'ship', lede: 'Left the ring in 61.4.' }],
});
const part = createWikiParts({ catalog, parts: { face: (ship, { small }) => `<i class="hull" data-small="${small}"></i>` } });
part.card(catalog.of('Far Lantern')); // a card with that hull on it
```

## A drawing of my own in a wiki, in an article or as a page of a tab

`figureOf` of `runtime/wiki/wiki-figure.js` ([A page](page.md)). A drawing as a part of a wiki: living in the world's page, and as text in a page a build writes. It takes the names, the addresses and the faces from the wiki's own articles, so that a world writes only the links: `...treeFigure({ links })` in a list of a tab, or in a row under an article. The engine's own are made with it (`treeFigure`, `timelineFigure`, `tiesFigure`, `journeyFigure`, `chartFigure`).

```js
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
import { figureOf } from 'roamwright/runtime/wiki/wiki-figure.js';

const namesFigure = figureOf({ html: ({ nodes }) => `<p>${nodes.map(({ name }) => name).join(' · ')}</p>` }); // a drawing of one's own

createWiki({
  kinds: [{ id: 'shop', name: 'Shop', plural: 'Shops', lists: [{ id: 'row', name: 'In a row', ...namesFigure() }] }],
  articles: [{ name: 'Mill', kind: 'shop' }, { name: 'Corner Bakery', kind: 'shop' }],
}).open();
```

**Gives back:** Takes the drawing's options, or what makes them of the wiki's articles once it is drawn.

## A line or two from an article beside a thing or on a door

`openingWords` of `runtime/wiki/opening-words.js` ([A page](page.md)). The first words of an article for a small space: the sign a visitor reads on coming into a room, a card on a map. One or two whole sentences, that name what they are of.

```js
import { openingWords } from 'roamwright/runtime/wiki/opening-words.js';

openingWords('Inside the Mill', ['# History\n\nThe [[mill|Mill]] grinds the corn of four farms. It burned down once; the wheel is new.']);
// 'The Mill grinds the corn of four farms. It burned down once; the wheel is new.'
```

## A link that opens an article of my world's wiki

`createWikiAddress` of `runtime/wiki/wiki-address.js` ([A page](page.md)). The address of what a wiki shows, for a page that has no router of its own: `#wiki/shop/corner-bakery` behind the page's address, so that a link leads to an article, the browser's back button to the one before, and no server has to know of it. With `base` the addresses are plain ones (`/town/wiki/shop/corner-bakery/`), for a site that has a file at each (scripts/wiki-pages.mjs writes them).

```js
import { createWikiAddress } from 'roamwright/runtime/wiki/wiki-address.js';

const address = createWikiAddress({ onMove() {}, owns: () => true });
```

**Gives back:** `current` is the wiki's address that the page is at now.

## A page of its own for every place, scene and person of a world

`createSitePages` of `runtime/wiki/site-pages.js` ([A page](page.md)). Site page catalog, slugification, inter-page link graph, fast tab-title lookup, and path-to-land resolution for explorable worlds and their static-site generator.

```js
import { createSitePages } from 'roamwright/runtime/wiki/site-pages.js';

const site = createSitePages({
  site: 'Haven',
  siteTitle: 'Haven, a shore to walk',
  siteDesc: 'Ten houses and a quay.',
  getEvents: () => [],
  getCharacters: () => ({}),
  getLocations: () => [{ id: 'mill', name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
  lands: ['world'],
  defaultLand: 'world',
});
console.log(site.pageTitle('location/the-old-mill')); // 'The Old Mill · Haven'
```

## A plain page for each article, for search engines and without WebGL

`wikiPages` of `runtime/wiki/wiki-pages.js` ([A page](page.md)). A wiki as plain pages, one for each article and list: for search engines, and for whoever has no WebGL or no script. The same parts draw them as in the world, so an article reads the same in both.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { wikiPages } from 'roamwright/runtime/wiki/wiki-pages.js';

const catalog = createWikiCatalog({ kinds: [{ id: 'shop', name: 'Shop' }], articles: [{ name: 'Corner Bakery', kind: 'shop', lede: 'Bread.' }] });
wikiPages({ catalog, site: 'Millbrook', base: '/town/' }).map(({ path }) => path); // ['wiki', 'wiki/shop/corner-bakery']
```

**Gives back:** `path` has no slash at either end; `canonical` is the path of the page to be found, its own or that of the one it repeats; `html` is a whole document.

## A wiki in another language

`WIKI_WORDS` of `runtime/wiki/wiki-words.js` ([A page](page.md)). The words a wiki's page says of itself, in English. A world in another language, or with other names for things, gives its own.

```js
import { WIKI_WORDS } from 'roamwright/runtime/wiki/wiki-words.js';

const words = { ...WIKI_WORDS, close: 'Schließen' };
```

**In `WIKI_WORDS`:** `title`, `close`, `kinds`, `lists`, `search`, `found`, `searched`, `nothing`, `empty`, `opening`, `failed`, `missing`, `unwritten`, `back`, `also`, `more`, `links`, `backlinks`, `sources`, `travel`, `onMap`.

## A wiki of a world, whose articles know their places

`createWorldWiki` of `runtime/wiki/world-wiki.js` ([A page](page.md)). A world's wiki, joined to the world: its articles know where they are by the names of the world's places and people, lead there and are found by the world's search, and the wiki itself is fetched only when somebody opens it. What it shows and how is `createWiki`'s (`runtime/wiki/wiki.js`).

```js
import { createWorldWiki } from 'roamwright/runtime/wiki/world-wiki.js';

const wiki = createWorldWiki({
  kinds: [{ id: 'place', name: 'Place', plural: 'Places' }],
  articles: [{ name: 'The Old Mill', kind: 'place', lede: 'It grinds for the whole valley.' }],
  places: [{ name: 'The Old Mill', x: 60, z: -40 }],
  travel: to => console.log(to.x, to.z),
});
wiki.has('The Old Mill'); // true, before anything is fetched
wiki.open('The Old Mill');
```

**Gives back:** `open` shows an article by its name, or the lists; `openAddress` shows what the page's address names, where it names an article. **Ends:** `dispose()`. **Costs:** Nothing until it is opened: its page and its style are fetched then.

## A wiki of a world: its people, places and things, linked both ways

`createWiki` of `runtime/wiki/wiki.js` ([A page](page.md)). A wiki for a world, in one call: articles of the world's own kinds with links between them, lists, a search by near spelling, an address for each article, and a way from an article to its place. It lies over the world until it is shut.

```js
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';

const wiki = createWiki({
  kinds: [{ id: 'person', name: 'Person', plural: 'People', faces: true }, { id: 'place', name: 'Place', plural: 'Places' }],
  articles: [
    { name: 'Ada Moss', kind: 'person', lede: 'Keeps the [[Mill]] turning.', facts: { Born: '1961' } },
    { name: 'Mill', kind: 'place', lede: 'By the weir.', text: 'Bought by [[Ada Moss]] in 1990.', place: { x: 40, z: -12 } },
  ],
  travel: article => console.log('to', article.place), // sets the visitor down there
});
wiki.open(); // the first list; `wiki.open('wiki/person/ada-moss')` opens an article, as the page's address `#wiki/person/ada-moss` does
```

**Shown by:** [small-world.js](../../examples/small-world.js).

## The look of a world's wiki, to write it into a page

`WIKI_CSS` of `runtime/wiki/wiki-style.js` ([A page](page.md)). The look of a wiki's page: its frame, tabs, search, cards and articles, on the properties of runtime/pages/page-theme.js. It fits itself to the room it is given, not to the window: a tall phone, a phone on its side, a panel, a whole screen.

```js
import { WIKI_CSS } from 'roamwright/runtime/wiki/wiki-style.js';

const style = document.createElement('style');
style.textContent = WIKI_CSS;
```

## What is written of a name, what links to it and which links are dead

`createWikiCatalog` of `runtime/wiki/wiki-catalog.js` ([A page](page.md)). What a wiki knows, apart from how it is drawn: its articles by kind, the links between them both ways, their search and a check that names every dead link. It works without a document: in Node, in a worker, for the static pages, for a graph.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'street', name: 'Street', plural: 'Streets' }, { id: 'shop', name: 'Shop', plural: 'Shops' }],
  articles: [
    { name: 'Mill Lane', kind: 'street', lede: 'Runs down to the river.', text: 'It ends at the [[Corner Bakery|bakery]].' },
    { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.', also: ['The Bakery'], facts: { Opens: '6:00' } },
  ],
});
catalog.links(catalog.find('wiki/street/mill-lane')); // the bakery
catalog.search('bakry'); // the bakery, by near spelling
catalog.check(); // [], or a line for each dead link
```

## Inner parts that several share

- `runtime/wiki/wiki-lists.js`: What a tab of a wiki shows: its lists, each of groups of articles.
