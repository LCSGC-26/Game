import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isChristmasSeason, listedInShop } from '../src/game/season.ts';

const FEB = new Date(2027, 1, 14, 12, 0);
const DEC = new Date(2026, 11, 10, 12, 0);

describe('Christmas season', () => {
  it('starts at midnight on 1 December, local time', () => {
    assert.equal(isChristmasSeason(new Date(2026, 10, 30, 23, 59)), false);
    assert.equal(isChristmasSeason(new Date(2026, 11, 1, 0, 0)), true);
  });

  it('runs to the last minute of 31 December', () => {
    assert.equal(isChristmasSeason(new Date(2026, 11, 31, 23, 59)), true);
    assert.equal(isChristmasSeason(new Date(2027, 0, 1, 0, 0)), false);
  });

  it('always lists items that are not seasonal', () => {
    assert.equal(listedInShop({}, false, FEB), true);
  });

  it('lists an unowned seasonal item only in December', () => {
    assert.equal(listedInShop({ season: 'christmas' }, false, DEC), true);
    assert.equal(listedInShop({ season: 'christmas' }, false, FEB), false);
  });

  it('keeps a bought seasonal item listed all year', () => {
    assert.equal(listedInShop({ season: 'christmas' }, true, FEB), true);
  });
});
