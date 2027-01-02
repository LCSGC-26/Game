/**
 * The advertising contract.
 *
 * These constants are the product, not an implementation detail. The
 * complaints this game is answering are about ads that interrupt play or
 * cover the moment you win, so the policy is written down in one place,
 * shown to the player verbatim on the Promises screen, and enforced by a
 * single gate that every interstitial has to pass through.
 *
 * Revised 16 December 2026 (owner's decision): the old gate only ran when a
 * player left a level for the menu, so a player tapping Next never saw an ad
 * and AdMob recorded no requests at all.
 */

export const AD_POLICY = {
  /** No ad ever interrupts a puzzle in progress. */
  neverDuringPlay: true,
  /** The win card is never covered: a due ad waits until the player taps on. */
  winCardUntouched: true,
  /** Levels at the start that never show an ad (the first ad follows this level). */
  firstAdAfterLevel: 4,
  /** Levels played between two interstitials. */
  levelsBetweenAds: 3,
  /** Finishing a chapter for the first time plays an ad, but never two in a row. */
  adAtChapterEnd: true,
  /** Rewarded ads are always opt-in, and declining costs nothing. */
  rewardedAlwaysOptIn: true,
  /** Coins paid for one rewarded ad from a coin counter. */
  coinAdReward: 25,
  /** How many of those a player may watch per day. */
  coinAdsPerDay: 5,
  /**
   * No booster, hint or undo is ever cash-only. Hints and undo are free and
   * unlimited; ads only ever buy cosmetics.
   */
  everyHelpFreeOfCharge: true,
} as const;

/**
 * Plain-language version of the above, rendered on the Promises screen.
 * Every line must be true of the shipped build.
 */
export const AD_PROMISES: string[] = [
  'No ad will ever interrupt a puzzle you are solving.',
  'No ad will ever cover your win. An ad waits until you tap to move on.',
  'Your first four levels have no ads. After that, one ad every three levels, and one when you finish a chapter.',
  'Every other ad is your choice: extra coins from the coin counter, doubling your daily gift or Daily Kiln coins, or keeping your gift streak after a missed day. Saying no costs nothing.',
  'Hints, undo and restart are free, unlimited, and never cost coins.',
  'Coins buy themes, friends, glazes and effects. They are never required to finish a level.',
];

export interface AdState {
  adsRemoved: boolean;
  /** Levels finished since the last interstitial, including the one just won. */
  levelsSinceLastAd: number;
}

export interface WinContext {
  /** The player's level: the level just won, or their progress for a Daily Kiln clear. */
  levelId: number;
  /** True when this win finished a chapter for the first time. */
  chapterFinished: boolean;
}

/**
 * The single gate, asked once per win. A true answer means an ad plays when
 * the player leaves the win card, never before.
 */
export function adDueAfterWin(state: AdState, win: WinContext): boolean {
  if (state.adsRemoved) return false;
  if (win.levelId < AD_POLICY.firstAdAfterLevel) return false;
  // A chapter end plays an ad unless the level before it just did.
  if (AD_POLICY.adAtChapterEnd && win.chapterFinished && state.levelsSinceLastAd >= 2) return true;
  return state.levelsSinceLastAd >= AD_POLICY.levelsBetweenAds;
}

export interface CoinAdState {
  day: number | null;
  count: number;
}

/** Coin ads still available today. */
export function coinAdsLeft(state: CoinAdState, day: number): number {
  const used = state.day === day ? state.count : 0;
  return Math.max(0, AD_POLICY.coinAdsPerDay - used);
}

/** Records one coin ad watched today. */
export function recordCoinAd(state: CoinAdState, day: number): CoinAdState {
  return { day, count: (state.day === day ? state.count : 0) + 1 };
}

/** How a rewarded ad ended. */
export type RewardOutcome = 'watched' | 'skipped' | 'unavailable';

/**
 * Whether a rewarded ad's outcome pays. Coins need a finished ad, or every
 * failed load would hand them out; keeping a streak is generous because the
 * player opted in and should not lose their place to our plumbing.
 */
export function rewardPays(outcome: RewardOutcome, kind: 'coins' | 'streak'): boolean {
  if (outcome === 'watched') return true;
  return kind === 'streak' && outcome === 'unavailable';
}

export interface AdProvider {
  showInterstitial(): Promise<void>;
  showRewarded(): Promise<RewardOutcome>;
}

/** Stand-in used on the web build and in tests: there is nothing to watch. */
export const noopAdProvider: AdProvider = {
  async showInterstitial() {
    /* no ad network on the web build */
  },
  async showRewarded() {
    return 'unavailable';
  },
};

/**
 * Development stand-in, so `npm run dev` can exercise every rewarded flow:
 * each "ad" counts as watched after a short pause.
 */
export const devAdProvider: AdProvider = {
  async showInterstitial() {
    console.info('[ads] interstitial would play here');
  },
  async showRewarded() {
    console.info('[ads] rewarded ad would play here');
    await new Promise((resolve) => setTimeout(resolve, 400));
    return 'watched';
  },
};
