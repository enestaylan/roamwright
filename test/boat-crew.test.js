import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { AFLOAT, boatCrew } from '../rendering/people/boat-crew.js';
import { createMooredFleet } from '../rendering/ships/moored-fleet.js';

const look = { h: 1, w: 1, skin: 0xc99a7b, hair: 0x211914, wears: [{ cut: 'hose', colour: 0x30394d }, { cut: 'shirt', colour: 0xddd6c6 }] }, // prettier-ignore
  boxOf = ({ position }) => new THREE.Box3().setFromArray(position);

test('those aboard sit on the thwarts they are told, within the boat, and look the way they are told', () => {
  const ship = SHIP_PRESETS.waterSkiff,
    rail = ship.waist + ship.rail,
    [aft, ahead] = [true, false].map(looksAft => boxOf(boatCrew({ ship, people: [{ thwart: 1, does: 'rowing', look, looksAft }] }).near)),
    z = ship.thwarts[1] * ship.L;
  assert.ok(aft.max.z - z > z - aft.min.z, 'his hands and feet are towards the stern');
  assert.ok(ahead.max.z - z < z - ahead.min.z);
  assert.ok(aft.min.y > ship.waist - 0.45 && aft.max.y > rail + 0.4 && aft.max.y < rail + 1.6, `${aft.min.y} to ${aft.max.y}`);
  const [one, three] = [1, 3].map(count => boatCrew({ ship, people: Array.from({ length: count }, (_, thwart) => ({ thwart, look })) }));
  assert.ok(three.near.position.length > one.near.position.length * 2.5);
  assert.ok(three.far.position.length < three.near.position.length / 20);
  for (const does of Object.keys(AFLOAT)) assert.ok(boatCrew({ ship: SHIP_PRESETS.rowingBoat, people: [{ thwart: 0, does, look }] }).near);
  assert.throws(() => boatCrew({ ship, people: [{ thwart: 0, does: 'swimming', look }] }), /nobody can be "swimming"/);
});

test('a fleet carries them on every boat of the kind they are given for, near and from afar', async () => {
  const parts = () => ({ wood: { position: new Float32Array(9), index: new Uint32Array([0, 1, 2]) }, rope: null, furl: null, glass: null }),
    [boat, barge] = [{ hull: 0x808080 }, { hull: 0x707070 }],
    berths = [{ x: 0, y: 0, z: 0, k: 1 }, { x: 9, y: 0, z: 0, k: 1 }], // prettier-ignore
    parent = new THREE.Group(),
    aboard = { near: { position: new Float32Array(18), normal: new Float32Array(18), color: new Float32Array(18) }, far: { position: new Float32Array(9), normal: new Float32Array(9), color: new Float32Array(9) } }, // prettier-ignore
    fleet = createMooredFleet({
      kit: { fleetShipParts: parts },
      moorings: { moored: new Map([['boat', { spec: boat, berths }], ['barge', { spec: barge, berths: [{ x: 40, y: 0, z: 0, k: 1 }] }]]) }, // prettier-ignore
      materials: { wood: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial() },
      aboard: spec => (spec === boat ? Promise.resolve(aboard) : null),
    });
  await fleet.raise(parent, () => 0.5);
  const crews = parent.children.filter(
    ({ geometry }) => [18, 9].includes(geometry.attributes.position.array.length) && geometry.attributes.color,
  );
  assert.equal(crews.length, 2, 'one mesh near and one far, for the boat alone');
  const hull = parent.children.find(mesh => mesh.instanceMatrix === crews[0].instanceMatrix && mesh !== crews[0]);
  assert.ok(hull, 'they ride with their boat');
});
