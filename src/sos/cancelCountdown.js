/**
 * Cancel-countdown dialog logic (golden rule: 5-10 sec window before
 * auto-dispatch, to avoid false-positive emergencies).
 * UI rendering lives in components/CancelCountdownDialog.jsx; this module
 * just resolves true/false based on user input or timeout.
 */
export function startCancelCountdown(seconds) {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent("sheildher:show-cancel-dialog", {
      detail: {
        seconds,
        onTimeout: () => resolve(true),   // no response -> auto-dispatch
        onCancel: () => resolve(false)    // user tapped "I'm safe"
      }
    }));
  });
}
