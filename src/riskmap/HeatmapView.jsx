/**
 * Heatmap UI — web port of app/riskmap/ using Leaflet instead of the
 * Android Maps SDK. Renders DBSCAN crime clusters color-coded by risk level.
 */
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { getRiskHeatmapTiles } from "./riskApiClient.js";

const RISK_COLORS = { low: "#3bb54a", medium: "#f2a900", high: "#e0225a" };

export default function HeatmapView({ center = [28.6139, 77.2090] /* Delhi default */ }) {
  const [clusters, setClusters] = useState([]);

  useEffect(() => {
    getRiskHeatmapTiles({ bbox: [center[1] - 0.1, center[0] - 0.1, center[1] + 0.1, center[0] + 0.1] })
      .then((geojson) => setClusters(geojson.features))
      .catch(console.error);
  }, [center]);

  return (
    <MapContainer center={center} zoom={11} style={{ height: "100%", width: "100%" }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {clusters.map((f, i) => (
        <CircleMarker
          key={i}
          center={[f.geometry.coordinates[1], f.geometry.coordinates[0]]}
          radius={8}
          pathOptions={{ color: RISK_COLORS[f.properties.riskLevel] || "#888" }}
        >
          <Popup>Risk: {f.properties.riskLevel} ({f.properties.incidentCount} incidents)</Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
