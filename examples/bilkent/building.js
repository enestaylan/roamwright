// One building of `buildings/` by itself on level ground, for whoever makes it: `building.html?name=sa#view=hall`. A file that holds two takes `&which=1`.
// `&hour=` is the hour of its day.
import { Matrix4 } from 'three';
import { createWorld } from 'roamwright';
import { plantOut } from 'roamwright/geometry/plants/house-green.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { treesInPlan } from 'roamwright/rendering/world/world-trees.js';
import { approach } from './approach.js';
import { LABELS } from './data/groceries.js';
import { peopleOf } from './life/one-house.js';

const asked = new URLSearchParams(location.search),
  name = asked.get('name') ?? 'sa',
  hour = Number(asked.get('hour') ?? 10.5),
  file = await import(`./buildings/${name}.js`),
  one = value => (Array.isArray(file.default) ? value?.[Number(asked.get('which') ?? 0)] : value),
  // its main door in the middle of the page's land, or what its file calls its `middle`; its ground floor on it, turned as it stands
  around = approach(one(file.default).around ?? one(file.around) ?? {}),
  { turn = 0 } = one(file.default),
  [cos, sin] = [Math.cos(turn), Math.sin(turn)],
  [mx, mz] = one(file.middle) ?? [0, 0],
  at = [-mx * cos - mz * sin, mx * sin - mz * cos],
  plan = { ...one(file.default), at, y: 0, around },
  { areas, flights, grades, holes } = groundAround(plan, around),
  cellar = groundUnder(plan),
  land = one(file.grounds)?.({ onMap: (x, z) => [x, z], FLOOR: 0 }) ?? { areas: [], grades: [], greens: [] }, // what a house brings with it of the land round it
  put = ([x, y, z]) => [at[0] + x * cos + z * sin, y, at[1] + z * cos - x * sin],
  street = one(file.street) ?? 0,
  // the campus falls round some houses and this page's land does not: who looks from a lower street stands on the lawn here
  overLawn = ([x, y, z]) => [x, insidePolygon(plan.outline, x, z) ? y : Math.max(y, street + 1.7), z],
  views = (one(file.views) ?? [{ name: 'front', eye: [30, 1.7, -30], look: [0, 6, 0] }]).map(view => ({
    ...view,
    eye: put(overLawn(view.eye)),
    look: put(view.look),
    level: 0, // its ground floor's, for a cellar lies in a pit of the land
    fly: false,
  })),
  [{ eye, look }] = views;
let premises,
  ball,
  garden,
  clock = 0;
const stock = createGoodsStock({ labels: file.labels ?? LABELS }); // a house with shops of its own brings its own

window.world = await createWorld({
  tells: true,
  name: plan.name,
  views,
  start: { x: eye[0], z: eye[2], look: [look[0], look[2]] },
  sky: { hour, dayMinutes: 0 },
  people: peopleOf(name, plan, hour, Number(asked.get('which') ?? 0)),
  workers: { script: new URL('./worker.js', import.meta.url) },
  trees: file.trees ? { ...treesInPlan(file.trees, put), growth: file.growth } : false,
  context: { near: 0.18 },
  map: { sheet: { floor: () => premises?.floor() ?? null } }, // in the house, the rooms of the storey one stands on
  land: given =>
    createLaidLand({
      ...given,
      ...{
        size: file.middle ? 384 : 256,
        areas: [...land.areas, ...areas],
        flights,
        grades: [...land.grades, ...grades],
        holes: [...holes, cellar],
      },
      heightAt: () => street,
      base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
    }),
  build(world) {
    premises = standWorldPremises(world, { plans: [plan], kit: { stock } });
    const glows = glowsOutside(plan);
    if (glows.length) lightStreets(premises.kit.uniforms, { items: [], more: glows });
    garden = createWorldGarden({ parent: world.worldGroup, frame: new Matrix4(), wind: world.sky?.wind });
    addHouses(world.spaces, plantOut(garden.plant, land.greens, { ground: () => street }), { room: 0.2 });
    garden.stand();
    ball = createGameBall(world.worldGroup, premises.kit.inside.cloth);
  },
  onFrame(seconds, { canvas, renderer, people }) {
    premises?.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    if (!premises) return;
    ball.follow(people?.movers, seconds);
    garden.update((clock += seconds));
    const [{ told }] = premises.buildings;
    Object.assign(canvas.dataset, { ...told, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
  },
});
window.premises = premises;
if (asked.has('bare')) window.world.page.hide();
