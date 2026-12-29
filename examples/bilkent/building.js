// One building of `buildings/` by itself on level ground, for whoever makes it: `building.html?name=sa#view=hall`. A file that holds two takes `&which=1`.
// `&hour=` is the hour of its day.
import { createWorld } from 'roamwright';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { peopleOf } from './life/one-house.js';

const asked = new URLSearchParams(location.search),
  name = asked.get('name') ?? 'sa',
  hour = Number(asked.get('hour') ?? 10.5),
  file = await import(`./buildings/${name}.js`),
  one = value => (Array.isArray(file.default) ? value?.[Number(asked.get('which') ?? 0)] : value),
  // its main door in the middle of the page's land, or what its file calls its `middle`; its ground floor on it, turned as it stands
  around = one(file.around) ?? {},
  { turn = 0 } = one(file.default),
  [cos, sin] = [Math.cos(turn), Math.sin(turn)],
  [mx, mz] = one(file.middle) ?? [0, 0],
  at = [-mx * cos - mz * sin, mx * sin - mz * cos],
  plan = { ...one(file.default), at, y: 0, around },
  { areas, flights, grades } = groundAround(plan, around),
  cellar = groundUnder(plan),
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
let premises, ball;
const stock = file.labels && createGoodsStock({ labels: file.labels }); // of a house with shops

window.world = await createWorld({
  tells: true,
  name: plan.name,
  views,
  start: { x: eye[0], z: eye[2], look: [look[0], look[2]] },
  sky: { hour, dayMinutes: 0 },
  people: peopleOf(name, plan, hour, Number(asked.get('which') ?? 0)),
  workers: { script: new URL('./worker.js', import.meta.url) },
  trees: false,
  context: { near: 0.18 },
  map: { sheet: { floor: () => premises?.floor() ?? null } }, // in the house, the rooms of the storey one stands on
  land: given =>
    createLaidLand({
      ...given,
      ...{ size: file.middle ? 384 : 256, areas, flights, grades, holes: [cellar] },
      heightAt: () => street,
      base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
    }),
  build(world) {
    premises = standWorldPremises(world, { plans: [plan], ...(stock && { kit: { stock } }) });
    const glows = glowsOutside(plan);
    if (glows.length) lightStreets(premises.kit.uniforms, { items: [], more: glows });
    ball = createGameBall(world.worldGroup, premises.kit.inside.cloth);
  },
  onFrame(seconds, { canvas, renderer, people }) {
    premises?.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    if (!premises) return;
    ball.follow(people?.movers, seconds);
    const [{ told }] = premises.buildings;
    Object.assign(canvas.dataset, { ...told, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
  },
});
window.premises = premises;
if (asked.has('bare')) window.world.page.hide();
