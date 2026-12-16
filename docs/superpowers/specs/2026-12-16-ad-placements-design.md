# Ad placements (short design)

Approved by Luan on 16 December 2026.

## Why

AdMob showed 0 requests from Glazeway: the only interstitial check ran when a
player left a level for the menu, and nearly everyone taps Next. The owner
wants real ad income while keeping the core promise: no ad during a puzzle.

## What

**Interstitials** (one gate, `mayShowInterstitial` in `src/game/ads.ts`):

- Never during a puzzle, never over the win card. An ad that is due plays when
  the player taps away from the win card (Next, Play again, Levels, Menu).
- Levels 1 to 4 are ad-free; the first ad plays leaving level 4, then every
  3 levels played (7, 10, 13 ... for a new player). Replays and Daily Kiln
  clears count as levels played.
- Finishing a chapter's last level for the first time always plays one, unless
  the level before it just did (no two ads in a row). It restarts the count.
- The 3-minute gap is dropped. Leaving a level mid-puzzle never shows an ad.

**Rewarded ads** (always opt-in; declining costs nothing):

- Tap any coin counter (level screen badge, shop, map, Daily Kiln, Ledger):
  a card offers +25 coins for an ad, at most 5 a day.
- Daily gift: after opening a coin gift, "Double it" for an ad.
- Daily Kiln: on the first clear of the day, "Double your 15 coins" for an ad.
- Keeping the gift streak after a missed day stays as it is.
- Coin rewards pay only when the ad actually finishes. The streak keep stays
  generous when no ad can load.

## Approaches

1. Count levels since the last ad, gate at leaving the win card (chosen):
   one counter already in the save, works for replays and Daily Kiln.
2. Show ads by level number (4, 7, 10): misses replays and Daily Kiln, and a
   player replaying old levels would never see one.
3. Show the ad on the win card itself: rejected, it taxes the win moment.

## Also changes

- Promises screen (`AD_PROMISES`), `store/LISTING.md`, `docs/DESIGN.md`,
  `store/PRIVACY.md` (mentions optional rewarded ads), CLAUDE.md parked ideas.
- Fix: a rewarded ad closed early never resolved its promise, so the button
  stayed disabled. The native provider now listens for Dismissed.

## Left to the builder

Card wording and styling (reuse the existing card and button classes).
