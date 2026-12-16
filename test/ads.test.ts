import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  AD_POLICY,
  adDueAfterWin,
  coinAdsLeft,
  recordCoinAd,
  rewardPays,
  type AdState,
} from '../src/game/ads.ts';

/** Plays levels first..last in order, as a new player would, and lists where ads fall. */
function adsWhilePlaying(first: number, last: number, chapterEnds: number[] = []): number[] {
  const state: AdState = { adsRemoved: false, levelsSinceLastAd: 0 };
  const shown: number[] = [];
  for (let id = first; id <= last; id++) {
    state.levelsSinceLastAd++;
    if (adDueAfterWin(state, { levelId: id, chapterFinished: chapterEnds.includes(id) })) {
      shown.push(id);
      state.levelsSinceLastAd = 0;
    }
  }
  return shown;
}

test('first four levels are ad-free, then one ad every three levels', () => {
  assert.deepEqual(adsWhilePlaying(1, 16), [4, 7, 10, 13, 16]);
});

test('finishing a chapter plays an ad and restarts the count', () => {
  // 19 is an every-third ad; 20 ends the chapter but must not be a second ad in a row.
  assert.deepEqual(adsWhilePlaying(1, 26, [20]), [4, 7, 10, 13, 16, 19, 22, 25]);
  // 18 ends a chapter one level after an ad at 16: it still plays, and the count restarts.
  assert.deepEqual(adsWhilePlaying(1, 24, [18]), [4, 7, 10, 13, 16, 18, 21, 24]);
});

test('no ad before level 4, even at a chapter end, and never with ads removed', () => {
  assert.equal(adDueAfterWin({ adsRemoved: false, levelsSinceLastAd: 9 }, { levelId: 3, chapterFinished: true }), false);
  assert.equal(adDueAfterWin({ adsRemoved: true, levelsSinceLastAd: 9 }, { levelId: 40, chapterFinished: true }), false);
});

test('coin ads are capped per day and reset the next day', () => {
  let state = { day: null as number | null, count: 0 };
  assert.equal(coinAdsLeft(state, 100), AD_POLICY.coinAdsPerDay);
  for (let i = 0; i < AD_POLICY.coinAdsPerDay; i++) state = recordCoinAd(state, 100);
  assert.equal(coinAdsLeft(state, 100), 0);
  assert.equal(coinAdsLeft(state, 101), AD_POLICY.coinAdsPerDay);
  assert.deepEqual(recordCoinAd(state, 101), { day: 101, count: 1 });
});

test('coin rewards pay only for a finished ad; the streak keep is generous', () => {
  assert.equal(rewardPays('watched', 'coins'), true);
  assert.equal(rewardPays('skipped', 'coins'), false);
  assert.equal(rewardPays('unavailable', 'coins'), false);
  assert.equal(rewardPays('watched', 'streak'), true);
  assert.equal(rewardPays('unavailable', 'streak'), true);
  assert.equal(rewardPays('skipped', 'streak'), false);
});
