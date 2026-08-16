import React, { useState, useEffect, useRef, useCallback } from "react";
import { Mic, MicOff, Radio, ShieldAlert, Waves, Power, Loader } from "lucide-react";

/**
 * MicListener — Audio Detection Status UI Component
 *
 * Shows the real-time state of the SheildHer audio detection engine:
 *   - Idle → Loading → Listening → Alert states
 *   - Real-time probability bar visualization
 *   - Wake Lock status indicator
 *   - Toggle button to start/stop detection
 *
 * Integrates with the existing AudioEngine from engine.js.
 *
 * Props:
 *   engineState  — 'idle' | 'loading' | 'listening' | 'error'
 *   probability  — current inference probability (0-1)
 *   label        — 'scream' | 'normal'
 *   wakeLockOn   — whether Wake Lock is held
 *   onToggle     — callback to start/stop the engine
 *   compact      — show compact mode (for header integration)
 */

const T = {
  maroon: "#7A1F2B",
  maroonDeep: "#5C1620",
  maroonSoft: "#F7E9EA",
  ink: "#241315",
  slate: "#7A6B6C",
  gold: "#C99A3E",
  ok: "#2F7D5C",
};

const PROB_HISTORY_SIZE = 30; // number of bars in the waveform display

// Inject keyframes once
const KEYFRAMES_ID = "sheildher-mic-keyframes";
function injectKeyframes() {
  if (document.getElementById(KEYFRAMES_ID)) return;
  const style = document.createElement("style");
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes micPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(47, 125, 92, 0.4); }
      50%      { box-shadow: 0 0 0 12px rgba(47, 125, 92, 0); }
    }
    @keyframes micAlert {
      0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.5); }
      50%      { box-shadow: 0 0 0 16px rgba(220, 38, 38, 0); }
    }
    @keyframes spinLoader {
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

export default function MicListener({
  engineState = "idle",
  probability = 0,
  label = "normal",
  wakeLockOn = false,
  onToggle,
  compact = false,
}) {
  const [probHistory, setProbHistory] = useState([]);
  const historyRef = useRef([]);

  useEffect(() => {
    injectKeyframes();
  }, []);

  // Track probability history for waveform display
  useEffect(() => {
    if (engineState !== "listening") return;

    const next = [...historyRef.current, probability].slice(-PROB_HISTORY_SIZE);
    historyRef.current = next;
    setProbHistory(next);
  }, [probability, engineState]);

  // Reset history when engine stops
  useEffect(() => {
    if (engineState === "idle") {
      historyRef.current = [];
      setProbHistory([]);
    }
  }, [engineState]);

  const isListening = engineState === "listening";
  const isLoading   = engineState === "loading";
  const isError     = engineState === "error";
  const isAlert     = isListening && label === "scream";

  // ─── Compact Mode (header badge) ────────────────────────────────────
  if (compact) {
    return (
      <button
        onClick={onToggle}
        title={isListening ? "AI Detection: Active" : "AI Detection: Off"}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "5px 10px",
          borderRadius: "16px",
          border: "none",
          cursor: "pointer",
          fontSize: "11px",
          fontWeight: 600,
          transition: "all 0.3s ease",
          background: isAlert ? "rgba(220,38,38,0.15)" :
                      isListening ? "rgba(47,125,92,0.12)" :
                      "rgba(0,0,0,0.05)",
          color: isAlert ? "#dc2626" :
                 isListening ? T.ok :
                 T.slate,
          animation: isAlert ? "micAlert 1s ease infinite" :
                     isListening ? "micPulse 2s ease infinite" :
                     "none",
        }}
      >
        {isLoading ? (
          <Loader size={14} style={{ animation: "spinLoader 1s linear infinite" }} />
        ) : isListening ? (
          <Radio size={14} />
        ) : (
          <MicOff size={14} />
        )}
        <span>
          {isLoading ? "Loading..." :
           isAlert ? `ALERT ${(probability * 100).toFixed(0)}%` :
           isListening ? "Listening" :
           "AI Off"}
        </span>
      </button>
    );
  }

  // ─── Full Mode (detection card) ─────────────────────────────────────
  return (
    <div style={{
      background: "#fff",
      borderRadius: "16px",
      padding: "20px",
      boxShadow: isAlert
        ? "0 0 0 2px rgba(220,38,38,0.3), 0 4px 16px rgba(0,0,0,0.08)"
        : "0 2px 12px rgba(0,0,0,0.06)",
      transition: "box-shadow 0.3s ease",
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Header row */}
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
            background: isAlert ? "linear-gradient(135deg, #dc2626, #991b1b)" :
                        isListening ? "linear-gradient(135deg, #2F7D5C, #166534)" :
                        "linear-gradient(135deg, #9ca3af, #6b7280)",
            color: "#fff",
            animation: isAlert ? "micAlert 1s ease infinite" :
                       isListening ? "micPulse 2s ease infinite" :
                       "none",
          }}>
            {isLoading ? (
              <Loader size={20} style={{ animation: "spinLoader 1s linear infinite" }} />
            ) : isAlert ? (
              <ShieldAlert size={20} />
            ) : isListening ? (
              <Mic size={20} />
            ) : (
              <MicOff size={20} />
            )}
          </div>

          <div>
            <div style={{
              fontSize: "15px",
              fontWeight: 700,
              color: isAlert ? "#dc2626" : T.ink,
            }}>
              {isLoading ? "Loading Model..." :
               isAlert ? "⚠️ DISTRESS DETECTED" :
               isListening ? "AI Detection Active" :
               isError ? "Detection Error" :
               "AI Detection Off"}
            </div>
            <div style={{ fontSize: "12px", color: T.slate }}>
              {isListening && !isAlert ? "Monitoring audio for distress signals" :
               isAlert ? `Confidence: ${(probability * 100).toFixed(1)}%` :
               isLoading ? "Loading TensorFlow.js model..." :
               isError ? "Check browser permissions" :
               "Tap to enable continuous protection"}
            </div>
          </div>
        </div>

        {/* Toggle button */}
        <button
          onClick={onToggle}
          disabled={isLoading}
          style={{
            width: "52px",
            height: "28px",
            borderRadius: "14px",
            border: "none",
            cursor: isLoading ? "wait" : "pointer",
            position: "relative",
            transition: "background 0.3s ease",
            background: isListening
              ? "linear-gradient(135deg, #2F7D5C, #166534)"
              : "#d1d5db",
          }}
          aria-label={isListening ? "Stop detection" : "Start detection"}
        >
          <div style={{
            width: "22px",
            height: "22px",
            borderRadius: "50%",
            background: "#fff",
            position: "absolute",
            top: "3px",
            left: isListening ? "27px" : "3px",
            transition: "left 0.3s ease",
            boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
          }} />
        </button>
      </div>

      {/* Waveform / Probability Bars */}
      {isListening && (
        <div style={{
          display: "flex",
          alignItems: "flex-end",
          gap: "2px",
          height: "48px",
          padding: "4px 0",
          borderTop: `1px solid ${isAlert ? "rgba(220,38,38,0.15)" : "#f3f4f6"}`,
          paddingTop: "12px",
        }}>
          {Array.from({ length: PROB_HISTORY_SIZE }, (_, i) => {
            const p = probHistory[i] ?? 0;
            const barHeight = Math.max(2, p * 44);
            const isHot = p >= 0.3;
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${barHeight}px`,
                  borderRadius: "2px",
                  background: isHot
                    ? `linear-gradient(to top, #dc2626, #ef4444)`
                    : `linear-gradient(to top, ${T.ok}80, ${T.ok}40)`,
                  transition: "height 0.15s ease, background 0.3s ease",
                  opacity: i < probHistory.length ? 1 : 0.15,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Status bar */}
      {isListening && (
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "10px",
          fontSize: "11px",
          color: T.slate,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: isAlert ? "#dc2626" : T.ok,
              animation: "micPulse 2s ease infinite",
            }} />
            <span>{label === "scream" ? "SCREAM" : "NORMAL"}</span>
            <span style={{ opacity: 0.5 }}>•</span>
            <span>{(probability * 100).toFixed(1)}%</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {/* Wake Lock status */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "3px",
              padding: "2px 6px",
              borderRadius: "8px",
              background: wakeLockOn ? "rgba(47,125,92,0.1)" : "rgba(0,0,0,0.05)",
              color: wakeLockOn ? T.ok : T.slate,
            }}>
              <Power size={10} />
              <span>{wakeLockOn ? "Wake Lock" : "No Lock"}</span>
            </div>
          </div>
        </div>
      )}

      {/* Browser limitation notice */}
      {isListening && (
        <div style={{
          marginTop: "10px",
          padding: "8px 10px",
          borderRadius: "8px",
          background: "#fffbeb",
          border: "1px solid #fef3c7",
          fontSize: "11px",
          color: "#92400e",
          lineHeight: 1.4,
        }}>
          {/* BROWSER LIMITATION:
              PWAs have limited true background execution.
              Detection may pause when the app is minimized on iOS.
              On Android Chrome, Wake Lock + guard notification helps keep it alive. */}
          ⚡ Detection works best when the app is in the foreground.
          {!wakeLockOn && " Enable Wake Lock for better background support."}
        </div>
      )}
    </div>
  );
}
