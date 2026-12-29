// One building of `buildings/` by itself on level ground, for whoever makes it: `building.html?name=sa#view=hall`. A file that holds two takes `&which=1`.
// `&hour=` is the hour of its day.
import { createWorld } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { BARE_PAGE } from 'roamwright/rendering/world/world-parts.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';
import { Mesh } from 'three';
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
  put = ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin],
  views = (one(file.views) ?? [{ name: 'front', eye: [30, 1.7, -30], look: [0, 6, 0] }]).map(view => ({
    ...view,
    eye: put(view.eye),
    look: put(view.look),
    level: 0, // its ground floor's, for a cellar lies in a pit of the land
    fly: false,
  })),
  [{ eye, look }] = views;
let premises, ball;

window.world = await createWorld({
  ...BARE_PAGE,
  name: plan.name,
  views,
  start: { x: eye[0], z: eye[2], look: [look[0], look[2]] },
  sky: { hour, dayMinutes: 0 },
  people: peopleOf(name, plan, hour, Number(asked.get('which') ?? 0)),
  workers: { script: new URL('./worker.js', import.meta.url) },
  trees: false,
  map: { sheet: { floor: () => premises?.floor() ?? null } }, // in the house, the rooms of the storey one stands on
  land: given =>
    createLaidLand({
      ...given,
      ...{ size: 256, areas, flights, grades, holes: [cellar] },
      heightAt: () => one(file.street) ?? 0,
      base: { surface: 'grass', colour: 0x66803a, wear: 0.4 },
    }),
  build(world) {
    premises = standWorldPremises(world, { plans: [plan] });
    // the ball of whoever plays, its middle in the mesh's own
    const leather = new GeometryBuilder();
    buildThing(leather, 'playBall');
    ball = new Mesh(leather.build().translate(0, -0.12, 0), premises.kit.inside.cloth);
    ball.castShadow = true;
    ball.visible = false;
    world.worldGroup.add(ball);
  },
  onFrame(seconds, { canvas, renderer, people }) {
    premises?.update(
      seconds,
      people?.movers.flatMap(({ bodies }) => bodies),
    );
    if (!premises) return;
    const game = people?.movers.find(mover => mover.ball)?.ball;
    ball.visible = Boolean(game?.on);
    if (game) {
      ball.position.set(game.x, game.y, game.z);
      ball.rotation.x += seconds * 5;
    }
    const [{ told }] = premises.buildings;
    Object.assign(canvas.dataset, { ...told, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
  },
});
window.premises = premises;
if (asked.has('bare')) window.world.page.hide();
