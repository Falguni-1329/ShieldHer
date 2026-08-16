import React, { useState, useEffect } from "react";
import { Radio, Clock, ShieldAlert, Activity, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";

/**
 * DetectionDashboard — Detection History & Statistics Dashboard
 *
 * Shows:
 *   - Recent detection events with timestamps and confidence
 *   - Detection statistics (total events, scream count, false alarm rate)
 *   - Alert log history with expandable details
 *
 * Props:
 *   events     — array of detection events: { type, probability, timestamp, lat, lng }
 *   stats      — { totalEvents, screamCount, normalCount, averageConfidence }
 *   onRefresh  — callback to refresh data
 *   loading    — whether data is loading
 */

const T = {
  maroon: "#7A1F2B",
  maroonDeep: "#5C1620",
  maroonSoft: "#F7E9EA",
  ink: "#241315",
  slate: "#7A6B6C",
  line: "#EEDCDC",
  gold: "#C99A3E",
  ok: "#2F7D5C",
};

function formatTimestamp(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatCard({ icon: Icon, label, value, color, subtext }) {
  return (
    <div style={{
      flex: 1,
      padding: "14px 12px",
      borderRadius: "12px",
      background: `${color}08`,
      border: `1px solid ${color}20`,
      textAlign: "center",
    }}>
      <Icon size={18} style={{ color, marginBottom: "6px" }} />
      <div style={{
        fontSize: "22px",
        fontWeight: 800,
        color: T.ink,
        lineHeight: 1,
        fontVariantNumeric: "tabular-nums",
      }}>
        {value}
      </div>
      <div style={{ fontSize: "11px", color: T.slate, marginTop: "4px", fontWeight: 500 }}>
        {label}
      </div>
      {subtext && (
        <div style={{ fontSize: "10px", color, marginTop: "2px", fontWeight: 600 }}>
          {subtext}
        </div>
      )}
    </div>
  );
}

export default function DetectionDashboard({
  events = [],
  stats = null,
  onRefresh,
  loading = false,
}) {
  const [expanded, setExpanded] = useState(null); // event index
  const [showAll, setShowAll] = useState(false);

  // Compute stats from events if not provided
  const computed = stats || {
    totalEvents: events.length,
    screamCount: events.filter(e => e.type === "audio_distress" || e.type === "scream").length,
    normalCount: events.filter(e => e.type !== "audio_distress" && e.type !== "scream").length,
    averageConfidence: events.length > 0
      ? events.reduce((sum, e) => sum + (e.probability || 0), 0) / events.length
      : 0,
  };

  const displayEvents = showAll ? events : events.slice(0, 5);

  return (
    <div style={{
      background: "#fff",
      borderRadius: "16px",
      padding: "20px",
      boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: "16px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "40px",
            height: "40px",
            borderRadius: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: `linear-gradient(135deg, ${T.gold}, #a37b2c)`,
            color: "#fff",
          }}>
            <Activity size={20} />
          </div>
          <div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: T.ink }}>
              Detection Dashboard
            </div>
            <div style={{ fontSize: "12px", color: T.slate }}>
              AI audio detection activity log
            </div>
          </div>
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={loading}
            style={{
              padding: "6px 12px",
              borderRadius: "8px",
              border: `1px solid ${T.line}`,
              background: "#fff",
              color: T.slate,
              fontSize: "12px",
              cursor: loading ? "wait" : "pointer",
            }}
          >
            {loading ? "..." : "Refresh"}
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <StatCard
          icon={Radio}
          label="Total Events"
          value={computed.totalEvents}
          color={T.maroon}
        />
        <StatCard
          icon={ShieldAlert}
          label="Distress"
          value={computed.screamCount}
          color="#dc2626"
          subtext={computed.totalEvents > 0
            ? `${((computed.screamCount / computed.totalEvents) * 100).toFixed(0)}%`
            : null}
        />
        <StatCard
          icon={Activity}
          label="Avg Conf."
          value={`${(computed.averageConfidence * 100).toFixed(0)}%`}
          color={T.ok}
        />
      </div>

      {/* Events List */}
      {events.length === 0 ? (
        <div style={{
          textAlign: "center",
          padding: "24px 16px",
          color: T.slate,
          fontSize: "13px",
        }}>
          <Radio size={24} style={{ opacity: 0.3, marginBottom: "8px" }} />
          <div style={{ fontWeight: 600, color: T.ink, marginBottom: "4px" }}>
            No detection events yet
          </div>
          <div>
            Events will appear here when the AI detection engine
            is active and processes audio.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <div style={{
            fontSize: "12px",
            fontWeight: 600,
            color: T.slate,
            marginBottom: "4px",
            textTransform: "uppercase",
            letterSpacing: "1px",
          }}>
            Recent Activity
          </div>

          {displayEvents.map((event, idx) => {
            const isScream = event.type === "audio_distress" || event.type === "scream";
            const isExpanded = expanded === idx;

            return (
              <div key={idx}>
                <button
                  onClick={() => setExpanded(isExpanded ? null : idx)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "none",
                    background: isScream ? "#fef2f2" : "#f9fafb",
                    cursor: "pointer",
                    fontFamily: "inherit",
                    fontSize: "13px",
                    textAlign: "left",
                    transition: "background 0.2s",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    {isScream ? (
                      <AlertTriangle size={14} style={{ color: "#dc2626" }} />
                    ) : (
                      <Radio size={14} style={{ color: T.ok }} />
                    )}
                    <span style={{
                      fontWeight: 600,
                      color: isScream ? "#dc2626" : T.ink,
                    }}>
                      {isScream ? "Distress Detected" : "Normal Audio"}
                    </span>
                    {event.probability != null && (
                      <span style={{
                        fontSize: "11px",
                        padding: "1px 6px",
                        borderRadius: "6px",
                        background: isScream ? "#fee2e2" : "#f0fdf4",
                        color: isScream ? "#dc2626" : T.ok,
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}>
                        {(event.probability * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "4px", color: T.slate }}>
                    <Clock size={12} />
                    <span style={{ fontSize: "11px" }}>
                      {formatTimestamp(event.timestamp)}
                    </span>
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </div>
                </button>

                {/* Expanded details */}
                {isExpanded && (
                  <div style={{
                    padding: "8px 10px 8px 32px",
                    fontSize: "11px",
                    color: T.slate,
                    lineHeight: 1.6,
                  }}>
                    <div><strong>Type:</strong> {event.type}</div>
                    <div><strong>Confidence:</strong> {((event.probability || 0) * 100).toFixed(1)}%</div>
                    <div><strong>Time:</strong> {new Date(event.timestamp).toLocaleString()}</div>
                    {event.lat && event.lng && (
                      <div>
                        <strong>Location:</strong>{" "}
                        <a
                          href={`https://maps.google.com/maps?q=${event.lat},${event.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: T.maroon }}
                        >
                          {event.lat.toFixed(4)}, {event.lng.toFixed(4)}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Show more toggle */}
          {events.length > 5 && (
            <button
              onClick={() => setShowAll(!showAll)}
              style={{
                padding: "8px",
                borderRadius: "8px",
                border: `1px solid ${T.line}`,
                background: "transparent",
                color: T.maroon,
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                marginTop: "4px",
              }}
            >
              {showAll ? `Show Less` : `Show All ${events.length} Events`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
