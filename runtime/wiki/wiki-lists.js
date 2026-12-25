/**
 * What a tab of a wiki shows: its lists, each of groups of articles. A kind that says nothing has one list of all its articles; a world may
 * give a kind several (who is who, who stands where, a drawing of its own), each a page of the tab.
 * @module
 * @level page
 */

/**
 * @typedef {object} WikiList One page of a tab.
 * @property {string} id Its id.
 * @property {string} name What its button says.
 * @property {string} [note] A line over it, set apart.
 * @property {WikiGroup[] | (() => WikiGroup[])} [groups] Its articles in groups (all of the tab's, when it draws nothing else either).
 * @property {import('./wiki-figure.js').WikiFigure['draw']} [draw] Draws it instead of the groups, as markup: a list may be a figure
 *   (`...treeFigure({ links })`).
 * @property {import('./wiki-figure.js').WikiFigure['mount']} [mount] Puts something living there instead of the groups, such as
 *   `createGraphView`; what it returns is destroyed when the reader goes on.
 * @property {import('./wiki-figure.js').WikiFigure['styles']} [styles] The stylesheets of what it draws.
 */

/**
 * @typedef {object} WikiGroup Articles under one heading.
 * @property {string} [name] The heading.
 * @property {string} [note] A line under it.
 * @property {'cards' | 'stories' | 'chips'} [as='cards'] How each is shown: a card, a face beside a longer text, or its name alone.
 * @property {(string | import('./wiki-catalog.js').WikiArticle | WikiItem)[]} items The articles, by id, by name or themselves.
 */

/**
 * @typedef {object} WikiItem An article shown in other words than its own.
 * @property {string} article Its id or name.
 * @property {string} [name] What it is called here.
 * @property {string} [line] The small line under that.
 * @property {string} [text] What is said of it here.
 */

/**
 * The lists of a tab.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The articles.
 * @param {string} tab The tab's kind.
 * @param {WikiList[] | (() => WikiList[])} [lists] Its lists, for a page that has others than its catalog's kind says.
 * @returns {WikiList[]} At least one.
 */
export function listsOf(catalog, tab, lists = catalog.kind(tab).lists) {
  const { name } = catalog.kind(tab),
    given = typeof lists === 'function' ? lists() : lists,
    all = () => [{ items: catalog.ofKind(tab) }];
  return (given?.length ? given : [{ id: 'all', name }]).map(list =>
    list.groups || list.draw || list.mount ? list : { ...list, groups: all() },
  );
}

/**
 * The address of a tab's list: the first tab's is the wiki's own.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The articles.
 * @param {string} tab The tab's kind.
 * @returns {string} `wiki`, or `wiki/<kind>`.
 */
export const listPath = (catalog, tab) => (tab === tabsOf(catalog)[0].id ? 'wiki' : 'wiki/' + tab);

/**
 * The kinds that have a tab, in order.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The articles.
 * @returns {import('./wiki-catalog.js').WikiKind[]}
 */
export const tabsOf = catalog => catalog.kinds.filter(kind => kind.tab === kind.id);

/**
 * The articles of a group, each with the words it is shown in.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The articles.
 * @param {WikiGroup} group The group.
 * @returns {{ article: import('./wiki-catalog.js').WikiArticle, item: Partial<WikiItem> }[]} Without those there is no article of.
 */
export function itemsOf(catalog, group) {
  return group.items
    .map(item => {
      const words = typeof item === 'object' && !catalog.isArticle(item) ? item : {};
      return { article: catalog.of(words.article ?? item), item: words };
    })
    .filter(({ article }) => article);
}

/**
 * What a search found, in groups by tab, in the tabs' order.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The articles.
 * @param {import('./wiki-catalog.js').WikiArticle[]} found What it found, the best first.
 * @returns {WikiGroup[]}
 */
export function groupsByTab(catalog, found) {
  return tabsOf(catalog)
    .map(kind => ({ name: kind.plural, items: found.filter(article => catalog.tabOf(article) === kind.id) }))
    .filter(group => group.items.length);
}
