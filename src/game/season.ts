/**
 * Seasonal shop items. Christmas items are sold from 1 to 31 December on the
 * device's own clock; anything bought stays owned and usable all year.
 * Plain logic only, so tests can import it.
 */

export type Season = 'christmas';

export function isChristmasSeason(now: Date): boolean {
  return now.getMonth() === 11;
}

/** Whether a shop row shows: always if owned or not seasonal, else only in season. */
export function listedInShop(item: { season?: Season }, owned: boolean, now: Date): boolean {
  if (!item.season || owned) return true;
  return isChristmasSeason(now);
}
