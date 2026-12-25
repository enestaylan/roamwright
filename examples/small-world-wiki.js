/**
 * The small world's wiki, all but its texts (`small-world-articles.js`): its kinds, a family tree, a timeline, a chart and small maps. The world
 * gives it to `createWiki`, and `scripts/wiki-pages.mjs` writes the same as plain pages.
 * @module
 */

import { placeMapFigure } from 'roamwright/rendering/maps/place-map.js';
import { createCalendar } from 'roamwright/runtime/graph/calendar.js';
import { chartFigure } from 'roamwright/runtime/graph/chart.js';
import { timelineFigure } from 'roamwright/runtime/graph/timeline.js';
import { treeFigure } from 'roamwright/runtime/graph/tree.js';
import { articles, catchWay, family, tideBook } from './small-world-articles.js';

const calendar = createCalendar({ write: ([year]) => `Year ${year}` });

const isKin = name => family.some(({ from, to }) => from === name || to === name);
const boats = Object.entries(tideBook).map(([year, value]) => ({ id: year, at: Number(year), value }));
/**
 * What the wiki holds and how it looks.
 * @param {object} [land] The land of its maps, as `makeMapLand` takes it; the plain pages need none.
 * @returns {object} What `createWiki` takes.
 */
export const wikiOf = land => ({
  site: 'Saltmouth',
  articles,
  kinds: [
    {
      ...{ id: 'person', name: 'Person', plural: 'People', color: '#8fb9e3', faces: true, intro: 'Three generations of the harbour.' },
      lists: [
        { id: 'all', name: 'Everyone' },
        { id: 'family', name: 'The Venns', ...treeFigure({ links: family, calendar }) },
        { id: 'years', name: 'Year by year', ...timelineFigure({ calendar }) },
      ],
    },
    { id: 'place', name: 'Place', plural: 'Places', color: '#6fcf97', intro: 'What stands in the valley. Each can be visited.' },
    { id: 'boat', name: 'Boat', plural: 'Boats', color: '#f0a457', intro: 'What sails from it.' },
  ],
  rows: ({ name, kind }) => [
    kind === 'place' && { name: 'Where it is', ...placeMapFigure({ land, chosen: name }) },
    kind === 'boat' && { name: 'Where the catch goes', ...placeMapFigure({ land, links: catchWay }) },
    name === 'The Quay' && {
      name: 'Boats in the tide book',
      ...chartFigure({ as: 'lines', nodes: boats, calendar, say: n => `${n} boats` }),
    },
    isKin(name) && { name: 'Family', ...treeFigure({ links: family, calendar, chosen: name }) },
  ],
});
/** The same without a land, for the plain pages. */
export const wiki = wikiOf();
