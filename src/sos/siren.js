/**
 * Siren — loud audio + max-brightness flash to deter attacker / attract help.
 */
let audioEl = null;

export function playSiren() {
  audioEl = new Audio("/sounds/siren.mp3");
  audioEl.loop = true;
  audioEl.volume = 1.0;
  audioEl.play().catch(() => { /* autoplay may require prior user gesture */ });
}

export function stopSiren() {
  if (audioEl) { audioEl.pause(); audioEl = null; }
}
