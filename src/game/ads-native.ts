/**
 * AdMob-backed ad provider for the Android build.
 *
 * The game's advertising *policy* lives in ads.ts and is enforced there; this
 * file only knows how to put an ad on screen once that policy has already
 * said yes. Swapping ad networks should never require touching the policy.
 *
 * Two things here are legal requirements rather than preferences:
 *
 * - **Consent.** In the EEA and UK, Google's User Messaging Platform has to
 *   run *before* any ad request. `canRequestAds` is the gate; if it is false
 *   we simply never show an ad rather than showing one anyway.
 * - **Content rating.** The game is rated for 13+, so ads are capped at the
 *   Teen rating. It is not child-directed, so the COPPA and under-age-of-
 *   consent flags are deliberately left off - setting them would cut revenue
 *   for an audience the app does not target.
 */

import { AdMob, AdmobConsentStatus, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';

import type { AdProvider, RewardOutcome } from './ads.ts';
import { adUnits, useTestAds } from './ad-units.ts';

let ready = false;
let mayRequestAds = false;

/**
 * Runs the consent flow and starts the SDK. Safe to call more than once and
 * safe to call on the web, where it does nothing.
 */
export async function initialiseAds(): Promise<void> {
  if (ready || !Capacitor.isNativePlatform()) return;

  // Consent and start-up are kept apart on purpose. In 1.3.2 they shared one
  // try block, so when the consent check failed (no privacy message set up
  // in AdMob) the SDK was never started and no ad could show for anyone.
  try {
    const consent = await AdMob.requestConsentInfo();

    if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
      const result = await AdMob.showConsentForm();
      mayRequestAds = result.canRequestAds;
    } else {
      mayRequestAds = consent.canRequestAds;
    }
  } catch (error) {
    // The consent service could not be reached or is misconfigured. Ads are
    // still requested; the SDK then applies its own defaults for regions
    // that need consent (no personalised ads without a consent record).
    console.warn('consent check failed; requesting ads with SDK defaults', error);
    mayRequestAds = true;
  }

  try {
    await AdMob.initialize({
      initializeForTesting: useTestAds(),
      maxAdContentRating: MaxAdContentRating.Teen,
    });
    ready = true;
  } catch (error) {
    // A failed start-up must never block play. The game simply runs without
    // ads until the next launch.
    console.warn('AdMob unavailable; continuing without ads', error);
    ready = false;
  }
}

export const admobProvider: AdProvider = {
  async showInterstitial(): Promise<void> {
    if (!ready || !mayRequestAds) return;
    try {
      await AdMob.prepareInterstitial({ adId: adUnits().interstitial, isTesting: useTestAds() });
      await AdMob.showInterstitial();
    } catch (error) {
      // A missed ad is not worth interrupting anyone over.
      console.warn('interstitial failed', error);
    }
  },

  async showRewarded(): Promise<RewardOutcome> {
    if (!ready || !mayRequestAds) return 'unavailable';
    try {
      await AdMob.prepareRewardVideoAd({ adId: adUnits().rewarded, isTesting: useTestAds() });
    } catch (error) {
      console.warn('rewarded ad failed to load', error);
      return 'unavailable';
    }

    // showRewardVideoAd only resolves when the reward is earned: closing the
    // ad early leaves it pending for ever (that froze the streak button). So
    // the outcome is read from the Rewarded and Dismissed events instead.
    let earned = false;
    const handles: PluginListenerHandle[] = [];
    try {
      return await new Promise<RewardOutcome>((resolve) => {
        const finish = (outcome: RewardOutcome) => resolve(outcome);
        void (async () => {
          handles.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true; }));
          handles.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
            // The reward callback can land just after the dismissal; give it a beat.
            window.setTimeout(() => finish(earned ? 'watched' : 'skipped'), 300);
          }));
          handles.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish('unavailable')));
          AdMob.showRewardVideoAd().then(
            () => { earned = true; },
            (error) => {
              console.warn('rewarded ad failed to show', error);
              finish('unavailable');
            },
          );
        })();
      });
    } finally {
      for (const handle of handles) void handle.remove();
    }
  },
};

/** True when the native ad provider should be used instead of the stub. */
export function adsAvailable(): boolean {
  return Capacitor.isNativePlatform();
}
