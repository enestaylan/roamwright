/**
 * The row seen in dorms/86, 91–95 and 149. Each house has its own residents and rooms behind
 * the same outline. We use the triple rooms of 78 for the materials inside.
 * @module
 */
import { openShell } from 'roamwright/geometry/premises/residence-floor.js';
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { BASEMENT, BED_FLOOR, ENTRANCE, MEZZANINE, STAIRS, STREET_DOOR, WITH_OFFICE } from '../../data/stepped-rooms.js';
import { rowHouses } from '../row.js';
import { BEDROOMS, LOOKS, residenceStyle } from './finishes.js';

const STYLE = residenceStyle({ floor: 0xd4cbbb, curtain: 0xbf747f, door: 0xe4d9c0, frame: 0x775a37, skirting: 0x5a4034 });
const ROOMS = { ...BEDROOMS, most: 3, wood: 0xd4c9b6 };

// The wide window on the right in dorms/92, 93 and 150 ends before the hall partition.
// The upper bays each have one narrow bedroom window clear of the wall of the study.
function streetBay(front) {
  const {
      near: [x, z],
      windows,
      storeys,
      piers,
    } = front,
    right = x < STREET_DOOR.at[0];
  if (z !== -15) return front;
  if (right && piers) return { ...front, piers: { ...piers, from: 1 } };
  if (!windows) return front;
  if (right && storeys[0] === 1) return { ...front, windows: { ...windows, at: [2.5], width: 2.46, panes: [3, 1], sill: 1, head: 2.3 } };
  return { ...front, windows: { ...windows, at: [right ? 2.55 : 1.55] } };
}

/** Dormitories in uphill order, each with its own triple rooms and a basement for games. */
export const stepped = rowHouses.map((shell, i) => {
  const floors = [shell.name === '73. Yurt' ? WITH_OFFICE : ENTRANCE, MEZZANINE, ...Array(6).fill(BED_FLOOR)];
  // The gables of adjacent houses meet. Only the two outer gables have windows.
  const fronts = shell.fronts.filter(({ near: [x] }) => (i === 0 || x !== 0) && (i === 3 || x !== 22.8)).map(streetBay);
  const house = residenceHouse(
    { ...shell, fronts },
    { floors, stairs: STAIRS, bedrooms: ROOMS, seed: 71 + i, looks: LOOKS, more: { style: STYLE } },
  );
  return openShell(house, { '-1': { rooms: BASEMENT, stairs: STAIRS } });
});

/** Views from the doors, from the mezzanine and from one of the triple rooms. */
export const steppedViews = [
  { name: 'front', eye: [12.3, 2.8, -21.7], look: [11.4, 2.35, -13.7] },
  { name: 'hall', eye: [11.4, 1.65, -12.4], look: [10.5, 1.3, -6] },
  { name: 'kitchen', eye: [6, 4.95, -9.5], look: [1, 4.2, -13] },
  { name: 'room', eye: [5.4, 7.6, -8.95], look: [5.4, 7, -15] },
];
