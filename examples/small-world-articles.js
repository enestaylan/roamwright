/**
 * What the small world's wiki tells: ten articles of its people, its places and its boats, that link to each other, and what is known
 * beside them. `small-world-wiki.js` says what they look like. `place` is a spot in the world, in metres, and the camera's distance from it.
 * @module
 */

/** The articles, each under its name. */
export const articles = [
  {
    name: 'Orla Venn',
    kind: 'person',
    at: 12,
    line: 'Harbour master',
    lede: 'She keeps the tide book and the keys to the quay.',
    facts: { Born: 'Year 12', Keeps: '[[The Quay]]' },
    text: 'Orla learned the tides from her mother, [[Maud Venn]], who had them from the sea itself.\n\n## The long winter\n\nWhen the ice closed the bay she had the lamps on [[The Quay]] lit day and night, so that the [[Grey Heron]] could find the way in.',
  },
  {
    name: 'Maud Venn',
    kind: 'person',
    at: 0,
    line: 'Net maker',
    lede: 'The oldest voice in the town.',
    facts: { Born: 'Year 0' },
    text: 'She came over the hills with one goat and a spindle. Half of the nets on [[The Quay]] are hers.',
  },
  {
    name: 'Tam Venn',
    kind: 'person',
    at: 14,
    line: 'Skipper',
    lede: 'He sails the [[Grey Heron]], and talks to it.',
    facts: { Born: 'Year 14' },
    text: 'Brother of [[Orla Venn]]. He is home on market days and nobody can say how.',
  },
  {
    name: 'Isa Reed',
    kind: 'person',
    at: 15,
    line: 'Baker',
    lede: 'First up in the valley, and first sold out.',
    facts: { Born: 'Year 15' },
    text: 'She married [[Tam Venn|the skipper]] on a flat calm, so that he could not leave.',
  },
  {
    name: 'Wren Venn',
    kind: 'person',
    at: 38,
    line: 'Apprentice',
    lede: 'Daughter of [[Isa Reed]] and [[Tam Venn]]; counts gulls.',
    facts: { Born: 'Year 38' },
    text: 'She wants to be harbour master like [[Orla Venn|her aunt]], and practises on [[The Pasture|the horses]].',
  },
  {
    name: 'The Quay',
    kind: 'place',
    at: 9,
    also: ['The Harbour'],
    lede: 'Two stone arms round deep water.',
    facts: { Built: 'Year 9' },
    place: { x: 0, z: 26, away: 60 },
    text: 'Everything the valley cannot grow comes in here. [[Orla Venn]] writes down each boat.',
  },
  {
    name: 'Market Square',
    kind: 'place',
    lede: 'Four stalls and all the news.',
    facts: { Open: 'sunrise to dusk' },
    place: { x: 0, z: -18, away: 24 },
    text: '[[Isa Reed]] has the stall by the well. The lamps are lit when she has gone home.',
  },
  {
    name: 'The Pasture',
    kind: 'place',
    lede: 'Good grass over the river.',
    place: { x: 86, z: -16, away: 30 },
    text: 'The horses are the town’s, and know it.',
  },
  {
    name: 'The Town Wall',
    kind: 'place',
    at: 21,
    lede: 'Built against the sea more than against anyone.',
    facts: { Built: 'Year 21' },
    place: { x: -40, z: 10, away: 45 },
    text: 'Three gates, one of them great. The great one opens on [[Market Square]].',
  },
  {
    name: 'Grey Heron',
    kind: 'boat',
    at: 11,
    lede: 'A two-master, older than her skipper.',
    facts: { Launched: 'Year 11', Skipper: '[[Tam Venn]]' },
    place: { x: 30, z: 60, away: 40 },
    text: 'She was lost for nine days in the long winter, and came in by the lamps of [[The Harbour]].',
  },
];

/** Who is whose, by the names of the articles. */
export const family = [
  { from: 'Maud Venn', says: 'is the mother of', to: 'Orla Venn' },
  { from: 'Maud Venn', says: 'is the mother of', to: 'Tam Venn' },
  { from: 'Isa Reed', says: 'is married to', to: 'Tam Venn', isBeside: true },
  { from: 'Tam Venn', says: 'is the father of', to: 'Wren Venn' },
  { from: 'Isa Reed', says: 'is the mother of', to: 'Wren Venn' },
];

/** The boats that came in, by year. */
export const tideBook = { 24: 61, 26: 74, 28: 70, 30: 88, 32: 41, 34: 83, 36: 97, 38: 112 };

/** The way of a catch from the boat to the market. */
export const catchWay = [
  { from: 'Grey Heron', says: 'on the tide', to: 'The Quay' },
  { from: 'The Quay', says: 'by barrow', to: 'Market Square' },
];
