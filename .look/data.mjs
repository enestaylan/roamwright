import { worldData } from '../rendering/world/world-data.js';
import { dressedPeople } from '../rendering/world/dressed-people.js';
import { LOOKS, STANDING } from '../examples/istanbul-1580/people.js';
import { VIEWS, PLACES } from '../examples/istanbul-1580/place.js';
const d = worldData({ name: 'a', views: VIEWS, places: PLACES, people: { list: STANDING, createCrowds: dressedPeople({ looks: LOOKS }) } });
console.log(Object.keys(d).length);
