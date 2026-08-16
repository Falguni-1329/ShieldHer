/**
 * Centralized Web permission requests — replaces Android's runtime
 * permission model (RECORD_AUDIO, ACCESS_FINE_LOCATION, SEND_SMS, CALL_PHONE).
 * Note: web has no SEND_SMS/CALL_PHONE permission equivalent - those actions
 * always route through native app handoff (tel:/sms:) requiring a user tap.
 */
export async function requestMicPermission() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

export async function requestLocationPermission() {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false));
  });
}

export async function requestNotificationPermission() {
  if (!("Notification" in window)) return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}
