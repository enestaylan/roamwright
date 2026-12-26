// The ready tools that check a world's own pages as a visitor uses them: the graph, the wiki, the search. A line of the table is told of in
// tool-table.cjs.
'use strict';
const { num, option } = require('./tool-words.cjs');

const flag = (words, name) => words.includes(`--${name}`) || undefined;
/** What follows `--<name>=`, as its parts between commas. */
const list = (words, name) =>
  option(words, name)
    ?.split(',')
    .map(part => part.trim())
    .filter(Boolean);

/** @type {Record<string, import('./tool-table.cjs').ToolLine>} */
module.exports = {
  'graph-check': {
    about:
      'the page of the graph: nothing of it before it opens, a card that says where its ties are told, and the frames while it is laid out and moved',
    use: "[--phone] [--prefix=desk] ['--find=<name>'] ['--cite=<what its card says>'] ['--next=<neighbour>'] [--article=<address of a person's page>]",
    from: 'graph-check.cjs',
    run: 'runGraphCheck',
    long: 600,
    take: words => ({
      phone: flag(words, 'phone'),
      prefix: option(words, 'prefix'),
      find: option(words, 'find'),
      cite: option(words, 'cite'),
      next: option(words, 'next'),
      article: option(words, 'article'),
    }),
    passed: Boolean,
  },
  'wiki-check': {
    about:
      'the articles and the search of the wiki: titles, width, no land raised, and the address bar right in the frame an article is drawn',
    use:
      "[--phone | --width=1440] [--prefix=desk] [--stills] [--pages=a,b] ['--label=<over their titles>'] [--returning=a,b '--heading=<text>'] [--search=a,b] " +
      "[--search-stills=a] [--places=<the world's words>] [--place-stills=3] [--travel=<a place's article>] ['--graph=<a place's name>']",
    kind: 'look',
    from: 'wiki-check.cjs',
    run: 'runWikiCheck',
    long: 600,
    // `placePages`, the world's: the addresses of its places' articles, by the words of --places
    take: words => ({
      phone: flag(words, 'phone'),
      width: num(option(words, 'width')),
      prefix: option(words, 'prefix'),
      stills: flag(words, 'stills'),
      pages: list(words, 'pages'),
      label: option(words, 'label'),
      returning: list(words, 'returning'),
      heading: option(words, 'heading'),
      search: list(words, 'search'),
      searchStills: list(words, 'search-stills'),
      places: list(words, 'places'),
      placeStills: num(option(words, 'place-stills')),
      travel: option(words, 'travel'),
      graph: option(words, 'graph'),
    }),
    passed: Boolean,
  },
  'search-check': {
    about: 'the search of the world, on a desk and a phone: its button, box, keys and what is heard of it, then the arrivals',
    use: "[address] ['--go=<name>,<name>']",
    kind: 'look',
    from: 'search-check.cjs',
    run: 'runSearchCheck',
    long: 900,
    // `finds`, `goes` and `standsThere`, the world's: what is typed half wrong, where it goes, and who must stand there
    take: words => ({ address: words.find(word => !word.startsWith('--')), goes: list(words, 'go')?.map(seek => ({ seek })) }),
    passed: Boolean,
  },
  'search-finds': {
    about: 'whether whoever the search leads to stands there and can be seen',
    use:
      '<space,space | all> [--each=<spots of a name>] [--pages=2] [--scene] [--take=<at most>] [--seed=<n>] [--still=<every n-th>] ' +
      '[--targets=actor,crowd] [--who=<ref,ref>]',
    kind: 'look',
    long: 3600,
    from: 'search-finds.cjs',
    run: 'runSearchFinds',
    // `routes`, the world's: the address each of its lands is opened at
    take: argv => ({ argv }),
    passed: Boolean,
  },
};
