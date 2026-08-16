/**
 * SOS Trigger Service — the core orchestrator (briefing modules #4, #6, #9).
 *
 * IMPORTANT PWA LIMITATION (vs. native Android):
 * Browsers cannot silently place a phone call or send an SMS without the
 * user tapping through a native dialer/messaging app confirmation
 * (no equivalent of Android's SmsManager / ACTION_CALL for silent dispatch).
 * We use tel:/sms: URI schemes, which open the native app pre-filled -
 * this still requires ONE tap from the user (or, if installed as a TWA/
 * Trusted Web Activity wrapping this PWA, native Android APIs become
 * available again - see docs/pwa-vs-native-notes.md).
 */
import { startCancelCountdown } from "./cancelCountdown.js";
import { playSiren, stopSiren } from "./siren.js";
import { dispatchAutoCall } from "./autoCall.js";
import { dispatchAutoSms } from "./autoSms.js";
import { broadcastLiveLocation } from "../location/liveLocationBroadcaster.js";
import { logSosEvent } from "../data/sosEventModel.js";

const CANCEL_WINDOW_SECONDS = 8; // "5-10 sec cancel window" golden rule

export async function triggerSos({ reason, contacts, silent = false }) {
  await logSosEvent({ status: "pending", reason, startedAt: Date.now() });

  if (!silent) playSiren();

  const confirmed = await startCancelCountdown(CANCEL_WINDOW_SECONDS);
  if (!confirmed) {
    stopSiren();
    await logSosEvent({ status: "cancelled", reason });
    return { dispatched: false };
  }

  stopSiren();
  await broadcastLiveLocation({ active: true });
  await dispatchAutoSms(contacts);
  await dispatchAutoCall(contacts[0]);
  await logSosEvent({ status: "dispatched", reason, dispatchedAt: Date.now() });

  return { dispatched: true };
}
