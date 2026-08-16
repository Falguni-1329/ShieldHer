import React, { useState, useEffect, useCallback, useRef } from "react";
import { X, MapPin, Phone, AlertTriangle, Shield } from "lucide-react";

/**
 * AlertCountdown — Full-screen SOS countdown/cancel overlay
 *
 * Shows a 10-second countdown timer with:
 *   - Pulsing red animation with urgency
 *   - Large CANCEL button to stop false triggers
 *   - GPS acquisition status
 *   - Emergency contact list being notified
 *   - Auto-dispatches SOS when countdown reaches 0
 *
 * Props:
 *   visible          — whether the overlay is shown
 *   secondsLeft      — current countdown value (10 → 0)
 *   onCancel         — callback when user taps CANCEL
 *   contacts         — array of { name, phone } being notified
 *   gpsStatus        — 'acquiring' | 'locked' | 'failed'
 *   reason           — trigger reason ('audio_distress', 'manual', etc.)
 */

// Design tokens (matching SheildHer.jsx)
const T = {
  maroon: "#7A1F2B",
  maroonDeep: "#5C1620",
  ink: "#241315",
  gold: "#C99A3E",
};

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #1a0005 0%, #3d0011 30%, #7A1F2B 60%, #5C1620 100%)",
    color: "#fff",
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    padding: "24px",
    textAlign: "center",
    animation: "alertPulse 1.5s ease-in-out infinite",
  },

  header: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginBottom: "8px",
    fontSize: "14px",
    fontWeight: 600,
    letterSpacing: "2px",
    textTransform: "uppercase",
    color: "#ff6b6b",
    opacity: 0.9,
  },

  timerRing: {
    position: "relative",
    width: "200px",
    height: "200px",
    margin: "20px 0",
  },

  timerSvg: {
    width: "200px",
    height: "200px",
    transform: "rotate(-90deg)",
  },

  timerText: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },

  timerNumber: {
    fontSize: "72px",
    fontWeight: 800,
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums",
    textShadow: "0 0 30px rgba(255,100,100,0.5)",
  },

  timerLabel: {
    fontSize: "12px",
    letterSpacing: "2px",
    textTransform: "uppercase",
    opacity: 0.7,
    marginTop: "4px",
  },

  message: {
    fontSize: "18px",
    fontWeight: 600,
    margin: "16px 0 8px",
    lineHeight: 1.4,
  },

  subMessage: {
    fontSize: "13px",
    opacity: 0.7,
    maxWidth: "300px",
    lineHeight: 1.5,
  },

  cancelButton: {
    marginTop: "28px",
    padding: "18px 60px",
    border: "3px solid rgba(255,255,255,0.8)",
    borderRadius: "50px",
    background: "rgba(255,255,255,0.1)",
    backdropFilter: "blur(10px)",
    color: "#fff",
    fontSize: "18px",
    fontWeight: 700,
    letterSpacing: "3px",
    textTransform: "uppercase",
    cursor: "pointer",
    transition: "all 0.2s ease",
    outline: "none",
  },

  statusSection: {
    marginTop: "24px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    fontSize: "13px",
    opacity: 0.8,
  },

  statusRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    justifyContent: "center",
  },

  statusDot: (color) => ({
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: color,
    flexShrink: 0,
  }),

  contactChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "4px 10px",
    borderRadius: "12px",
    background: "rgba(255,255,255,0.12)",
    fontSize: "12px",
    margin: "2px",
  },
};

// CSS keyframes injected once
const KEYFRAMES_ID = "sheildher-alert-keyframes";
function injectKeyframes() {
  if (document.getElementById(KEYFRAMES_ID)) return;
  const style = document.createElement("style");
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes alertPulse {
      0%, 100% { box-shadow: inset 0 0 60px rgba(200,20,20,0.15); }
      50%      { box-shadow: inset 0 0 120px rgba(200,20,20,0.3); }
    }
    @keyframes ringPulse {
      0%, 100% { opacity: 1; }
      50%      { opacity: 0.6; }
    }
    @keyframes fadeSlideIn {
      from { opacity: 0; transform: translateY(20px) scale(0.95); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
  `;
  document.head.appendChild(style);
}

export default function AlertCountdown({
  visible = false,
  secondsLeft = 10,
  onCancel,
  contacts = [],
  gpsStatus = "acquiring",
  reason = "audio_distress",
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    injectKeyframes();
  }, []);

  // Focus cancel button when visible (accessibility)
  useEffect(() => {
    if (visible && cancelBtnRef.current) {
      cancelBtnRef.current.focus();
    }
  }, [visible]);

  // Prevent body scroll while overlay is visible
  useEffect(() => {
    if (visible) {
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = ""; };
    }
  }, [visible]);

  if (!visible) return null;

  // Timer ring progress (10 → 0 maps to full circle → empty)
  const maxSeconds = 10;
  const progress = secondsLeft / maxSeconds;
  const circumference = 2 * Math.PI * 85; // radius 85
  const dashOffset = circumference * (1 - progress);

  const gpsColor =
    gpsStatus === "locked" ? "#4ade80" :
    gpsStatus === "failed" ? "#f87171" :
    "#fbbf24";

  const gpsLabel =
    gpsStatus === "locked" ? "GPS locked" :
    gpsStatus === "failed" ? "GPS unavailable" :
    "Acquiring GPS...";

  const reasonLabel =
    reason === "audio_distress" ? "🎤 Distress Audio Detected" :
    reason === "manual" ? "🔴 Manual SOS Triggered" :
    reason === "shake" ? "📳 Shake Detected" :
    "⚠️ Emergency Detected";

  return (
    <div style={{ ...styles.overlay, animation: "alertPulse 1.5s ease-in-out infinite, fadeSlideIn 0.3s ease-out" }}>
      {/* Header */}
      <div style={styles.header}>
        <AlertTriangle size={16} />
        <span>SOS ALERT</span>
      </div>

      {/* Trigger reason */}
      <div style={{ fontSize: "15px", opacity: 0.8, marginBottom: "4px" }}>
        {reasonLabel}
      </div>

      {/* Countdown Ring */}
      <div style={styles.timerRing}>
        <svg style={styles.timerSvg} viewBox="0 0 200 200">
          {/* Background ring */}
          <circle
            cx="100" cy="100" r="85"
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="8"
          />
          {/* Progress ring */}
          <circle
            cx="100" cy="100" r="85"
            fill="none"
            stroke={secondsLeft <= 3 ? "#ff4444" : "#ff8888"}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: "stroke-dashoffset 1s linear, stroke 0.3s ease",
              animation: secondsLeft <= 3 ? "ringPulse 0.5s ease-in-out infinite" : "none",
            }}
          />
        </svg>

        {/* Timer number overlay */}
        <div style={styles.timerText}>
          <div style={{
            ...styles.timerNumber,
            color: secondsLeft <= 3 ? "#ff4444" : "#fff",
          }}>
            {secondsLeft}
          </div>
          <div style={styles.timerLabel}>seconds</div>
        </div>
      </div>

      {/* Message */}
      <div style={styles.message}>
        {secondsLeft > 0
          ? "Sending SOS to emergency contacts..."
          : "🚨 SOS DISPATCHED"}
      </div>
      <div style={styles.subMessage}>
        {secondsLeft > 0
          ? "Tap CANCEL below if this was a false alarm. Your location and alert will be sent to your emergency contacts."
          : "Your emergency contacts have been notified with your location."}
      </div>

      {/* CANCEL Button */}
      {secondsLeft > 0 && (
        <button
          ref={cancelBtnRef}
          style={styles.cancelButton}
          onClick={onCancel}
          onMouseOver={(e) => {
            e.currentTarget.style.background = "rgba(255,255,255,0.25)";
            e.currentTarget.style.transform = "scale(1.05)";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.background = "rgba(255,255,255,0.1)";
            e.currentTarget.style.transform = "scale(1)";
          }}
          aria-label="Cancel SOS alert"
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "center" }}>
            <X size={20} />
            CANCEL
          </span>
        </button>
      )}

      {/* Status indicators */}
      <div style={styles.statusSection}>
        {/* GPS Status */}
        <div style={styles.statusRow}>
          <div style={styles.statusDot(gpsColor)} />
          <MapPin size={14} />
          <span>{gpsLabel}</span>
        </div>

        {/* Contacts being notified */}
        {contacts.length > 0 && (
          <div style={{ ...styles.statusRow, flexWrap: "wrap", justifyContent: "center" }}>
            <Phone size={14} />
            <span>Notifying:</span>
            {contacts.slice(0, 3).map((c, i) => (
              <span key={i} style={styles.contactChip}>
                {c.name}
              </span>
            ))}
            {contacts.length > 3 && (
              <span style={styles.contactChip}>+{contacts.length - 3} more</span>
            )}
          </div>
        )}

        {contacts.length === 0 && (
          <div style={{ ...styles.statusRow, color: "#fbbf24" }}>
            <AlertTriangle size={14} />
            <span>No emergency contacts set — add contacts in Settings</span>
          </div>
        )}
      </div>

      {/* Shield branding */}
      <div style={{
        position: "absolute", bottom: "20px",
        display: "flex", alignItems: "center", gap: "6px",
        opacity: 0.4, fontSize: "11px",
      }}>
        <Shield size={14} />
        <span>SheildHer — Your Safety, Always Within Reach</span>
      </div>
    </div>
  );
}
