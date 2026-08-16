/**
 * Sends Web Push notifications to nearby verified helpers when SOS triggers,
 * via the firebase/functions/onSosTriggered.js Cloud Function (server-side,
 * so it works even if the victim's device goes offline right after dispatch).
 */
import { httpsCallable } from "firebase/functions";
import { functions } from "../services/firebaseClient.js";

export async function notifyHelpers({ sosEventId, helperIds }) {
  const notify = httpsCallable(functions, "notifyNearbyHelpers");
  return notify({ sosEventId, helperIds });
}
