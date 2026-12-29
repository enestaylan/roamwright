/**
 * Whoever is in one house of the place, for the page that shows it by itself (`building.html`).
 * @module
 */
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { housePosts, standHousePeople } from 'roamwright/motion/towns/house-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { CENTER, CENTER_STAFF } from './center.js';
import { INDOORS_HERE } from './indoors.js';
import { CLOTHES, DRESS } from './people.js';

// Those of a house in one list, or in several who keep to ways of their own; and who works there.
const LISTS = { ...Object.fromEntries(Object.entries(INDOORS_HERE).map(([name, rows]) => [name, [rows]])), center: CENTER },
  STAFF = { center: CENTER_STAFF };

/**
 * Whoever is in one house, for the same.
 *
 * @param {string} name Its file's name. @param {object} plan Its plan, where it stands. @param {number} hour The hour the page begins at.
 * @returns {object | false} False where nobody is told of yet.
 */
export const peopleOf = (name, plan, hour) =>
  !!LISTS[name] && {
    ...{ clothes: CLOTHES, createCrowds: dressedPeople(DRESS) },
    movers: () => [
      ...LISTS[name].flatMap((rows, i) => standHousePeople(plan, rows, { hour, seed: 7 + i })),
      ...(STAFF[name] ? [createPosts({ posts: housePosts([{ plan, staff: STAFF[name] }]), heightAt: () => plan.y ?? 0, hour })] : []),
    ],
  };
