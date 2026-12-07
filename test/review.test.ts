import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { defaultReviewState, mayAskForReview, recordReviewAsk, REVIEW_POLICY } from '../src/game/review.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe('in-app review policy', () => {
  it('asks the first time a chapter has just been fired', () => {
    assert.equal(mayAskForReview(defaultReviewState(), { chapterJustFired: true, adShown: false }, NOW), true);
  });

  it('never asks without a freshly fired chapter', () => {
    assert.equal(mayAskForReview(defaultReviewState(), { chapterJustFired: false, adShown: false }, NOW), false);
  });

  it('never asks on the same return to the menu as an ad', () => {
    assert.equal(mayAskForReview(defaultReviewState(), { chapterJustFired: true, adShown: true }, NOW), false);
  });

  it('waits the cool-down between asks', () => {
    const asked = recordReviewAsk(defaultReviewState(), NOW);
    const moment = { chapterJustFired: true, adShown: false };
    assert.equal(mayAskForReview(asked, moment, NOW + (REVIEW_POLICY.daysBetweenAsks - 1) * DAY), false);
    assert.equal(mayAskForReview(asked, moment, NOW + REVIEW_POLICY.daysBetweenAsks * DAY), true);
  });

  it('stops after the lifetime limit', () => {
    let state = defaultReviewState();
    for (let i = 0; i < REVIEW_POLICY.maxAsks; i++) state = recordReviewAsk(state, NOW + i * 400 * DAY);
    const later = NOW + REVIEW_POLICY.maxAsks * 400 * DAY;
    assert.equal(mayAskForReview(state, { chapterJustFired: true, adShown: false }, later), false);
  });
});
