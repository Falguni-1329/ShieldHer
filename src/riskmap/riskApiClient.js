/**
 * Client for the backend /risk-score API (backend/api/, FastAPI).
 * The crime-risk model itself runs server-side (dataset too large for
 * on-device inference) — this just fetches predictions for map rendering.
 */
const API_BASE = import.meta.env.VITE_RISK_API_BASE || "https://api.sheildher.app";

export async function getRiskScore({ lat, lng }) {
  const res = await fetch(`${API_BASE}/risk-score?lat=${lat}&lng=${lng}`);
  if (!res.ok) throw new Error(`risk-score API error: ${res.status}`);
  return res.json(); // { riskLevel: "low"|"medium"|"high", confidence: number, clusterId: string }
}

export async function getRiskHeatmapTiles({ bbox }) {
  const res = await fetch(`${API_BASE}/risk-heatmap?bbox=${bbox.join(",")}`);
  if (!res.ok) throw new Error(`risk-heatmap API error: ${res.status}`);
  return res.json(); // GeoJSON FeatureCollection of DBSCAN clusters + risk labels
}
