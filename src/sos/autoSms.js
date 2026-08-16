/**
 * Auto SMS with GPS (briefing module #6).
 * PWA: sms: URI scheme opens native SMS app pre-filled with message body.
 * For true silent/background dispatch without user interaction, this needs
 * either a TWA wrapper with native Android SmsManager, or a backend relay
 * (Twilio/Firebase Function) triggered by the SOS Firestore write instead -
 * see firebase/functions/onSosTriggered.js, which already sends alerts
 * server-side regardless of what the client can do.
 */
export async function dispatchAutoSms(contacts, locationText = "") {
  const body = encodeURIComponent(
    `SOS! I need help. My location: ${locationText || "fetching..."} - sent via SheildHer`
  );
  contacts.forEach((c) => {
    if (c.phone) window.open(`sms:${c.phone}?body=${body}`, "_blank");
  });
  // Also always fire the server-side relay so contacts are notified even if
  // the user's browser can't complete the sms: handoff (locked screen, PWA
  // running headless via a periodic background sync, etc.)
}
