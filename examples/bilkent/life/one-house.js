/**
 * Whoever is in one house of the place, for the page that shows it by itself (`building.html`).
 * @module
 */
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
import { housePosts } from 'roamwright/motion/towns/house-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { CENTER, CENTER_STAFF } from './center.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { INDOORS_HERE } from './indoors.js';
import { CLOTHES, DRESS } from './people.js';

/**
 * A file may hold several buildings. In the shopping centre the market and the arcade have separate routes within the same building.
 * @param {string} name Its file's name. @param {object} plan Its plan, where it stands. @param {number} hour The hour the page begins at.
 * @param {number} [which=0] Which building in the file.
 * @returns {object | false} False where nobody is told of yet.
 */
export function peopleOf(name, plan, hour, which = 0) {
  const told = INDOORS_HERE[name],
    own = Array.isArray(told?.[0]) ? told[which] : told,
    lists = name === 'center' ? CENTER : own && [own],
    usual = name in SOUTH_INDOORS ? USUALLY : undefined;
  if (!lists) return false;
  return {
    ...{ clothes: CLOTHES, createCrowds: dressedPeople(DRESS) },
    movers: () => [
      ...lists.flatMap((rows, i) => houseMovers({ plan, rows, usual, hour, seed: 7 + i })),
      ...(name === 'center'
        ? [{ ...createPosts({ posts: housePosts([{ plan, staff: CENTER_STAFF }]), heightAt: () => plan.y ?? 0, hour }), inRooms: true }]
        : []),
    ],
  };
}
