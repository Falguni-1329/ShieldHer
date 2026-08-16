/**
 * Auto Call (briefing module #6, partial — see PWA limitation note in
 * sosTriggerService.js). Opens the native dialer pre-filled; one tap to place.
 */
export function dispatchAutoCall(contact) {
  if (!contact?.phone) return;
  window.location.href = `tel:${contact.phone}`;
}
