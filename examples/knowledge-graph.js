import { mulberry32 } from 'roamwright/math/random.js';
import { createKnowledgeGraph } from 'roamwright/runtime/knowledge-graph.js';
import { createKnowledgeGraphPage } from 'roamwright/runtime/knowledge-graph-page.js';

// A seeded, invented world's knowledge: its people, peoples, places, events, faiths, orders and lore, tied as a chronicle would
// tie them, across three ages. Each seed tells another world.
const raw = new URL(location.href).searchParams.get('seed');
const seed = raw !== null && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) | 0 : 42;
document.querySelector('#seed').value = String(seed);
const random = mulberry32(seed);
const pick = list => list[Math.floor(random() * list.length)];
const between = (least, most) => least + Math.floor(random() * (most - least + 1));

const STARTS = ['Al', 'Bel', 'Cor', 'Dra', 'El', 'Fen', 'Gar', 'Hal', 'Ir', 'Jor', 'Kel', 'Lun', 'Mor', 'Nes', 'Or', 'Per'];
const MIDDLES = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'or', 'en', 'il'];
const ENDS = ['dan', 'ric', 'wen', 'thas', 'mir', 'lis', 'gar', 'oth', 'ven', 'ra', 'nor', 'sel', 'th', 'win'];
const used = new Set();
function name() {
  for (;;) {
    const word = pick(STARTS) + (random() < 0.6 ? pick(MIDDLES) : '') + pick(ENDS);
    if (!used.has(word)) {
      used.add(word);
      return word;
    }
  }
}

const AGES = [
  { value: 1, label: 'The First Age' },
  { value: 2, label: 'The Second Age' },
  { value: 3, label: 'The Third Age' },
];
const age = () => (random() < 0.5 ? 1 : random() < 0.6 ? 2 : 3);
const nodes = [],
  edges = [];
const add = (kind, label, text, book = age()) => {
  const node = { id: kind + ':' + nodes.length, kind, label, text, book };
  nodes.push(node);
  return node;
};
const tie = (a, b, kind, label) => edges.push({ from: a.id, to: b.id, kind, label });

const peoples = Array.from({ length: 6 }, () => add('people', name() + 'i', 'A people of the old lands.', 1));
const faiths = Array.from({ length: 7 }, () => add('faith', 'The ' + name(), 'A power the faithful pray to.', between(1, 2)));
const orders = Array.from({ length: 7 }, () =>
  add('order', pick(['Order', 'Guild', 'Circle', 'Company']) + ' of ' + name(), 'Sworn to one another.'),
);
const lore = Array.from({ length: 12 }, () =>
  add('lore', pick(['The ', '']) + name() + pick([' Stone', ' Rite', ' Pact', ' Road', ' Gate', ' Words']), 'A thing the wise speak of.'),
);
const regions = Array.from({ length: 6 }, () => add('place', name() + pick([' Vale', ' Coast', ' Wastes', ' March']), 'A region.', 1));
const places = regions.slice();
for (let i = 0; i < 48; i++) {
  const place = add('place', name() + pick(['', ' Hold', ' Ford', ' Keep', 'mouth', ' Hill']), 'A place of the land.');
  tie(place, pick(regions), 'in');
  places.push(place);
}
for (const faith of faiths) tie(faith, pick(places), 'temple');
const people = [];
for (let i = 0; i < 96; i++) {
  const person = add('person', name() + ' ' + name(), pick(['A soldier', 'A scholar', 'A thief', 'A priest', 'A ruler', 'A sailor']) + '.');
  tie(person, pick(peoples), 'people');
  if (random() < 0.7) tie(person, pick(orders), 'order');
  if (random() < 0.5) tie(person, pick(places), 'home');
  if (random() < 0.3) tie(person, pick(faiths), 'faith');
  if (random() < 0.3) tie(person, pick(lore), 'lore');
  people.push(person);
}
for (let i = 0; i < 40; i++) {
  const a = pick(people),
    b = pick(people);
  if (a !== b) tie(a, b, 'tie', pick(['serves', 'loves', 'rivals', 'teaches', 'betrays', 'follows']));
}
for (let i = 0; i < 40; i++) {
  const event = add(
    'event',
    pick(['The fall of ', 'The siege of ', 'A meeting at ', 'The burning of ', 'Flight from ']) + pick(places).label,
    'A moment the chronicle remembers.',
  );
  tie(event, pick(places), 'where');
  for (let n = between(2, 6); n > 0; n--) tie(event, pick(people), 'cast');
  if (random() < 0.4) tie(event, pick(lore), 'lore');
}

const kinds = [
  { id: 'event', name: 'Event', plural: 'Events', color: '#f2a65a' },
  { id: 'person', name: 'Person', plural: 'People', color: '#8db8e2' },
  { id: 'place', name: 'Place', plural: 'Places', color: '#74c99a' },
  { id: 'people', name: 'People', plural: 'Peoples', color: '#e7a3c4' },
  { id: 'faith', name: 'Faith', plural: 'Faiths', color: '#ecd06f' },
  { id: 'order', name: 'Order', plural: 'Orders', color: '#c9a2f0' },
  { id: 'lore', name: 'Lore', plural: 'Lore', color: '#e07c6c' },
];
const graph = createKnowledgeGraph({
  nodes,
  edges,
  edgeWeights: { people: 0.25, order: 0.5 },
  kindNames: Object.fromEntries(kinds.map(k => [k.id, k.name])),
});
const page = createKnowledgeGraphPage({ root: document.querySelector('#graph'), graph, kinds, books: AGES, filterLabel: 'Up to' });

// The views: the whole graph, the most connected person chosen, and a misspelt search.
const hero = graph.nodes.filter(n => n.kind === 'person').sort((a, b) => b.degree - a.degree)[0];
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('[data-view]')) other.setAttribute('aria-pressed', String(other === button));
    const input = document.querySelector('.kg-find input');
    input.value = '';
    input.blur();
    if (button.dataset.view === 'whole') {
      page.choose(null);
      document.querySelector('[data-zoom="fit"]').click();
    } else if (button.dataset.view === 'hero') page.choose(hero.id);
    else {
      page.choose(null);
      input.value = hero.label.slice(0, 3) + hero.label.slice(4, 7); // a letter dropped
      input.focus();
      input.dispatchEvent(new window.Event('input'));
    }
  });
}
