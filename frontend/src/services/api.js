// frontend/src/services/api.js
// ─────────────────────────────────────────────────────────────────────────────
//  SheildHer PWA — Centralised API Client
//  Wraps every backend endpoint with authentication and error handling.
// ─────────────────────────────────────────────────────────────────────────────

const BASE = import.meta.env.VITE_FLASK_API || "http://localhost:4000";
const FLASK = import.meta.env.VITE_FLASK_ML_API || "http://localhost:5000";

// ── Token management ──────────────────────────────────────────────────────────
function getToken()           { return localStorage.getItem("sheildher_token"); }
function setToken(token)      { localStorage.setItem("sheildher_token", token); }
function clearToken()         { localStorage.removeItem("sheildher_token"); }
function getUserId()          { return localStorage.getItem("sheildher_user_id"); }
function setUserId(id)        { localStorage.setItem("sheildher_user_id", id); }

// ── Core fetch wrapper ────────────────────────────────────────────────────────
async function api(path, options = {}, baseUrl = BASE) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  if (res.status === 401) { clearToken(); throw new Error("Session expired. Please log in."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Auth
// ─────────────────────────────────────────────────────────────────────────────
export const auth = {
  register: (body) => api("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login:    async (body) => {
    const res = await api("/api/auth/login", { method: "POST", body: JSON.stringify(body) });
    if (res.token)  { setToken(res.token); }
    if (res.userId) { setUserId(res.userId); }
    return res;
  },
  me:       () => api("/api/auth/me"),
  logout:   ()  => { clearToken(); },
};

// ─────────────────────────────────────────────────────────────────────────────
//  SOS Events
// ─────────────────────────────────────────────────────────────────────────────
export const sos = {
  /** Dispatch a new SOS event with GPS coordinates and optional contact FCM tokens. */
  dispatch: (reason, lat, lng, contactTokens = []) =>
    api("/api/sos", {
      method: "POST",
      body: JSON.stringify({ reason, lat, lng, contactTokens }),
    }),

  /** Fetch SOS history for current user. */
  history: (userId) => api(`/api/sos/${userId}`),

  /** Cancel an active SOS event. */
  cancel: (eventId) => api(`/api/sos/${eventId}/cancel`, { method: "PATCH" }),
};

// ─────────────────────────────────────────────────────────────────────────────
//  Emergency Contacts
// ─────────────────────────────────────────────────────────────────────────────
export const contacts = {
  list:   ()               => api("/api/contacts"),
  add:    (name, phone)    => api("/api/contacts", { method: "POST", body: JSON.stringify({ name, phone }) }),
  remove: (id)             => api(`/api/contacts/${id}`, { method: "DELETE" }),
};

// ─────────────────────────────────────────────────────────────────────────────
//  User Profile
// ─────────────────────────────────────────────────────────────────────────────
export const user = {
  get:    (id)    => api(`/api/users/${id}`),
  update: (id, b) => api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(b) }),
};

// ─────────────────────────────────────────────────────────────────────────────
//  Live Location
// ─────────────────────────────────────────────────────────────────────────────
export const location = {
  update:  (lat, lng, accuracy, eventId) =>
    api("/api/location/update", { method: "POST", body: JSON.stringify({ lat, lng, accuracy, eventId }) }),
  get:     (userId) => api(`/api/location/${userId}`),
  clear:   ()       => api("/api/location", { method: "DELETE" }),
};

// ─────────────────────────────────────────────────────────────────────────────
//  AI Detection Logs
// ─────────────────────────────────────────────────────────────────────────────
export const detection = {
  /** Upload a batch of AI inference logs to the backend. */
  uploadLogs: (logs) =>
    api("/api/detection/log", { method: "POST", body: JSON.stringify(logs) }),
  getLogs:    (limit = 50) => api(`/api/detection/logs?limit=${limit}`),
  getStats:   ()           => api("/api/detection/stats"),
};

// ─────────────────────────────────────────────────────────────────────────────
//  Flask ML Risk Map
// ─────────────────────────────────────────────────────────────────────────────
export const riskMap = {
  /** Single-point risk score. */
  getScore: (lat, lng, hour = new Date().getHours(), dow = new Date().getDay()) =>
    api(`/api/risk-score?lat=${lat}&lng=${lng}&hour=${hour}&dow=${dow}`, {}, FLASK),

  /** Batch risk scores for heatmap rendering. */
  getBatch: (points) =>
    api("/api/risk-score/batch", { method: "POST", body: JSON.stringify({ points }) }, FLASK),

  /** Server-side fusion score validation. */
  validateFusion: (audioScore, motionScore, shakeScore) =>
    api("/api/detect", {
      method: "POST",
      body: JSON.stringify({ audioScore, motionScore, shakeScore }),
    }, FLASK),
};

// ─────────────────────────────────────────────────────────────────────────────
//  WebSocket helpers
// ─────────────────────────────────────────────────────────────────────────────
let _socket = null;

export function getSocket() {
  return _socket;
}

/**
 * Connect to Socket.IO server and join the user's private room.
 * Requires `socket.io-client` package: npm install socket.io-client
 */
export async function connectWebSocket(userId) {
  if (typeof window === "undefined") return null;
  if (_socket?.connected) return _socket;

  // Dynamic import so this doesn't break non-ws environments
  const { io } = await import("socket.io-client");
  _socket = io(BASE, { auth: { token: getToken() } });

  _socket.on("connect", () => {
    console.log("[WS] Connected:", _socket.id);
    _socket.emit("join", { userId });
  });

  _socket.on("sos:new",       (data) => document.dispatchEvent(new CustomEvent("sheildher:sos-new",       { detail: data })));
  _socket.on("sos:cancelled", (data) => document.dispatchEvent(new CustomEvent("sheildher:sos-cancelled", { detail: data })));
  _socket.on(`location:${userId}`, (data) => document.dispatchEvent(new CustomEvent("sheildher:location", { detail: data })));

  _socket.on("disconnect", () => console.log("[WS] Disconnected."));
  _socket.on("error",      (e) => console.error("[WS] Error:", e));

  return _socket;
}

export function disconnectWebSocket() {
  _socket?.disconnect();
  _socket = null;
}
