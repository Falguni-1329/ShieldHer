/**
 * Local (IndexedDB-backed via localStorage for MVP) user preferences —
 * replaces Android SharedPreferences.
 * @typedef {Object} Preferences
 * @property {boolean} shakeDetectionEnabled
 * @property {boolean} screamDetectionEnabled
 * @property {boolean} motionAnomalyEnabled
 * @property {number} cancelWindowSeconds
 * @property {boolean} recordAudioOnSos
 */
const KEY = "sheildher:preferences";

export function getPreferences() {
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : {
    shakeDetectionEnabled: true,
    screamDetectionEnabled: true,
    motionAnomalyEnabled: true,
    cancelWindowSeconds: 8,
    recordAudioOnSos: true
  };
}

export function setPreferences(prefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
}
