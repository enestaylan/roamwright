// One building of `buildings/` by itself on level ground, for whoever makes it: `building.html?name=sa#view=hall`. A file that holds two takes `&which=1`.
// `&hour=` is the hour of its day.
import { createWorld } from 'roamwright';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { BARE_PAGE } from 'roamwright/rendering/world/world-parts.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { peopleOf } from './life/people.js';

const asked = new URLSearchParams(location.search),
  name = asked.get('name') ?? 'sa',
  hour = Number(asked.get('hour') ?? 10.5),
  file = await import(`./buildings/${name}.js`),
  one = value => (Array.isArray(file.default) ? value?.[Number(asked.get('which') ?? 0)] : value),
  // its main door in the middle of the page's land, its ground floor on it, turned as it stands
  around = one(file.around) ?? {},
  plan = { ...one(file.default), at: [0, 0], y: 0, around },
  { areas, flights, grades } = groundAround(plan, around),
  [cos, sin] = [Math.cos(plan.turn ?? 0), Math.sin(plan.turn ?? 0)],
  cellar = groundUnder(plan),
  // a view's height counts from the land, which has a hole down to the cellar's floor under the house
  put = ([x, y, z]) => [x * cos + z * sin, y - (insidePolygon(plan.outline, x, z) ? cellar.y : 0), z * cos - x * sin],
  views = (one(file.views) ?? [{ name: 'front', eye: [30, 1.7, -30], look: [0, 6, 0] }]).map(view => ({
    ...view,
    eye: put(view.eye),
    look: put(view.look),
  })),
  [{ eye, look }] = views;
let premises;

window.world = await createWorld({
  ...BARE_PAGE,
  name: plan.name,
  views,
  start: { x: eye[0], z: eye[2], look: [look[0], look[2]] },
  sky: { hour, dayMinutes: 0 },
  people: peopleOf(name, plan, hour),
  workers: { script: new URL('./life/worker.js', import.meta.url) },
  trees: false,
  land: given =>
    createLaidLand({
      ...given,
      ...{ size: 256, areas, flights, grades, holes: [cellar] },
      heightAt: () => one(file.street) ?? 0,
      base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
    }),
  build(world) {
    premises = standWorldPremises(world, { plans: [plan] });
  },
  onFrame(seconds, { canvas, renderer, people }) {
    premises?.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    if (!premises) return;
    const [{ told }] = premises.buildings;
    Object.assign(canvas.dataset, { ...told, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
  },
});
window.premises = premises;
if (asked.has('bare')) window.world.page.hide();
