/**
 * When the game may ask for a Play Store rating.
 *
 * Google's in-app review card is only ever shown at a natural break: here,
 * back on the menu after a chapter's pot has just been fired, which is a
 * moment the player feels good about. Never during a puzzle, never on the
 * same return to the menu as an ad, and only a few times in the life of the
 * install. Play also applies its own quota and may silently show nothing, so
 * the game never says "rate us" itself or waits on the result.
 */

export interface ReviewState {
  asks: number;
  lastAskedMs: number;
}

export interface ReviewMoment {
  /** The level just cleared fired its chapter's pot for the first time. */
  chapterJustFired: boolean;
  /** An interstitial is showing on this same return to the menu. */
  adShown: boolean;
}

export const REVIEW_POLICY = {
  maxAsks: 3,
  daysBetweenAsks: 60,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function defaultReviewState(): ReviewState {
  return { asks: 0, lastAskedMs: 0 };
}

export function mayAskForReview(state: ReviewState, moment: ReviewMoment, nowMs: number): boolean {
  if (!moment.chapterJustFired || moment.adShown) return false;
  if (state.asks >= REVIEW_POLICY.maxAsks) return false;
  if (state.asks > 0 && nowMs - state.lastAskedMs < REVIEW_POLICY.daysBetweenAsks * DAY_MS) return false;
  return true;
}

export function recordReviewAsk(state: ReviewState, nowMs: number): ReviewState {
  return { asks: state.asks + 1, lastAskedMs: nowMs };
}
