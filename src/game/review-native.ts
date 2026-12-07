/**
 * Google Play's in-app review card, via @capawesome/capacitor-app-review.
 *
 * review.ts decides *when*; this only asks Play. Play may show nothing (it
 * applies its own quota, and never shows the card on sideloaded or debug
 * installs), and it never says whether the player rated, so nothing here
 * waits on or reacts to the result.
 */

import { AppReview } from '@capawesome/capacitor-app-review';
import { Capacitor } from '@capacitor/core';

export async function requestReview(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await AppReview.requestReview();
  } catch (error) {
    // A missed review prompt is not worth interrupting anyone over.
    console.warn('review prompt failed', error);
  }
}
