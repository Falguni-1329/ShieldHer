import React, { useState, useRef, useCallback } from "react";
import { startScreamDetection } from "../detection/screamDetection.js";

// ─── Inline styles (no external CSS dep) ─────────────────────────────────────
const S = {
  page: {
    minHeight: "100vh",
    background: "#0d0d12",
    color: "#f5f5f7",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "28px 16px 40px",
    fontFamily: "system-ui, sans-serif",
    gap: 20,
  },
  title: { fontSize: 22, fontWeight: 700, color: "#e0225a", margin: 0 },
  sub:   { fontSize: 13, color: "#888", margin: 0, textAlign: "center" },

  card: {
    width: "100%",
    maxWidth: 420,
    background: "#14141c",
    border: "1px solid #2a2a3a",
    borderRadius: 14,
    padding: "20px 20px",
  },
  cardTitle: { fontSize: 13, fontWeight: 600, color: "#888", textTransform: "uppercase", letterSpacing: 1, marginBottom: 14 },

  statusDot: (active) => ({
    display: "inline-block",
    width: 10, height: 10, borderRadius: "50%",
    marginRight: 8,
    background: active ? "#22c55e" : "#3a3a4a",
    boxShadow: active ? "0 0 8px #22c55e" : "none",
  }),
  statusText: (active) => ({ color: active ? "#22c55e" : "#888", fontWeight: 600, fontSize: 14 }),

  btn: (variant) => ({
    width: "100%",
    padding: "14px 0",
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 15,
    letterSpacing: 0.5,
    background: variant === "start" ? "#e0225a" : variant === "stop" ? "#1e293b" : "#1e293b",
    color: variant === "stop" ? "#e0225a" : "#fff",
    border: variant === "stop" ? "1px solid #e0225a" : "none",
    transition: "opacity .15s",
  }),

  meter: {
    height: 10,
    borderRadius: 6,
    background: "#1e1e2e",
    overflow: "hidden",
    marginTop: 8,
  },
  meterFill: (prob) => ({
    height: "100%",
    width: `${Math.round(prob * 100)}%`,
    background: prob >= 0.3 ? "#e0225a" : "#3b82f6",
    borderRadius: 6,
    transition: "width .3s ease",
  }),
  probLabel: { fontSize: 13, color: "#888", marginTop: 4, display: "flex", justifyContent: "space-between" },

  logBox: {
    maxHeight: 180,
    overflowY: "auto",
    background: "#0d0d12",
    borderRadius: 8,
    padding: "10px 12px",
    fontSize: 12,
    fontFamily: "monospace",
    color: "#aaa",
    lineHeight: 1.6,
  },
  logEntry: (type) => ({
    color: type === "alert" ? "#e0225a" : type === "info" ? "#3b82f6" : type === "warn" ? "#f59e0b" : "#aaa",
    margin: 0,
  }),

  badge: (on) => ({
    display: "inline-block",
    padding: "2px 10px",
    borderRadius: 12,
    fontSize: 11,
    fontWeight: 700,
    background: on ? "#22c55e22" : "#3a3a4a",
    color: on ? "#22c55e" : "#888",
    border: `1px solid ${on ? "#22c55e55" : "#2a2a3a"}`,
  }),
  badgeRow: { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 },

  alertFlash: (show) => ({
    width: "100%",
    maxWidth: 420,
    padding: "16px 20px",
    borderRadius: 14,
    background: "#e0225a22",
    border: "2px solid #e0225a",
    textAlign: "center",
    fontSize: 18,
    fontWeight: 700,
    color: "#e0225a",
    display: show ? "block" : "none",
  }),
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const [running,    setRunning]    = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [prob,       setProb]       = useState(0);
  const [alertCount, setAlertCount] = useState(0);
  const [showAlert,  setShowAlert]  = useState(false);
  const [logs,       setLogs]       = useState([]);
  const [caps,       setCaps]       = useState({ wakeLock: false, notif: false, sw: false });
  const stopRef  = useRef(null);
  const logRef   = useRef(null);
  const alertRef = useRef(null);

  // ── capability detect on mount ──────────────────────────────────────────────
  React.useEffect(() => {
    setCaps({
      wakeLock: "wakeLock" in navigator,
      notif:    "Notification" in window,
      sw:       "serviceWorker" in navigator,
    });
  }, []);

  // ── log helper ───────────────────────────────────────────────────────────────
  const log = useCallback((msg, type = "normal") => {
    const ts = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-80), { ts, msg, type }]);
    setTimeout(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, 30);
  }, []);

  // ── flash alert overlay ──────────────────────────────────────────────────────
  const flashAlert = useCallback(() => {
    setShowAlert(true);
    setAlertCount((c) => c + 1);
    clearTimeout(alertRef.current);
    alertRef.current = setTimeout(() => setShowAlert(false), 3000);
  }, []);

  // ── START ────────────────────────────────────────────────────────────────────
  const handleStart = useCallback(async () => {
    setLoading(true);
    log("Requesting mic + loading model…", "info");
    try {
      const stop = await startScreamDetection((p) => {
        setProb(p);
        log(`🔴 SCREAM DETECTED  prob=${(p * 100).toFixed(1)}%`, "alert");
        flashAlert();
      });

      // patch: also expose raw prob for the meter via a wrapper
      // We monkey-patch by intercepting the worklet message in audio-capture —
      // instead, we use a simpler periodic prob poll from window event.
      stopRef.current = stop;
      setRunning(true);
      log("Detection active. Speak normally, then scream to test.", "info");

      // Register a global listener so predict.js can surface raw prob
      window.__sheildherProbCallback = (p) => setProb(p);
    } catch (err) {
      log(`Error: ${err.message}`, "warn");
    } finally {
      setLoading(false);
    }
  }, [log, flashAlert]);

  // ── STOP ─────────────────────────────────────────────────────────────────────
  const handleStop = useCallback(async () => {
    if (stopRef.current) {
      await stopRef.current();
      stopRef.current = null;
    }
    window.__sheildherProbCallback = null;
    setRunning(false);
    setProb(0);
    log("Detection stopped.", "warn");
  }, [log]);

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      <p style={S.title}>🛡 SheildHer</p>
      <p style={S.sub}>Audio Detection Test Panel</p>

      {/* Alert flash */}
      <div style={S.alertFlash(showAlert)}>
        ⚠️ SCREAM DETECTED ({alertCount} total)
      </div>

      {/* Status card */}
      <div style={S.card}>
        <div style={S.cardTitle}>Detection Status</div>
        <div style={{ marginBottom: 14 }}>
          <span style={S.statusDot(running)} />
          <span style={S.statusText(running)}>
            {loading ? "Initialising…" : running ? "Listening" : "Stopped"}
          </span>
        </div>

        {running
          ? <button style={S.btn("stop")}  onClick={handleStop}>■ Stop Detection</button>
          : <button style={S.btn("start")} onClick={handleStart} disabled={loading}>
              {loading ? "Loading model…" : "▶ Start Detection"}
            </button>
        }
      </div>

      {/* Probability meter */}
      <div style={S.card}>
        <div style={S.cardTitle}>Live Scream Probability</div>
        <div style={S.meter}>
          <div style={S.meterFill(prob)} />
        </div>
        <div style={S.probLabel}>
          <span>{(prob * 100).toFixed(1)}%</span>
          <span style={{ color: prob >= 0.3 ? "#e0225a" : "#888" }}>
            threshold 30%
          </span>
        </div>
      </div>

      {/* Capabilities */}
      <div style={S.card}>
        <div style={S.cardTitle}>Browser Capabilities</div>
        <div style={S.badgeRow}>
          <span style={S.badge(caps.wakeLock)}>Wake Lock {caps.wakeLock ? "✓" : "✗"}</span>
          <span style={S.badge(caps.notif)}>Notifications {caps.notif ? "✓" : "✗"}</span>
          <span style={S.badge(caps.sw)}>Service Worker {caps.sw ? "✓" : "✗"}</span>
          <span style={S.badge(running)}>Mic Active {running ? "✓" : "✗"}</span>
        </div>
      </div>

      {/* Event log */}
      <div style={S.card}>
        <div style={S.cardTitle}>Event Log</div>
        <div style={S.logBox} ref={logRef}>
          {logs.length === 0 && <p style={{ color: "#555" }}>No events yet. Press Start.</p>}
          {logs.map((l, i) => (
            <p key={i} style={S.logEntry(l.type)}>[{l.ts}] {l.msg}</p>
          ))}
        </div>
      </div>

      {/* Instruction */}
      <div style={{ ...S.card, fontSize: 13, color: "#888", lineHeight: 1.7 }}>
        <div style={S.cardTitle}>How to test background mode</div>
        <ol style={{ paddingLeft: 18, margin: 0 }}>
          <li>Press <strong style={{ color: "#e0225a" }}>Start Detection</strong> — grant mic + notification.</li>
          <li>Switch to another app or lock screen — detection continues.</li>
          <li>Scream loudly — alert fires &amp; count increments when you return.</li>
          <li>Open Chrome DevTools → Application → Service Workers to verify SW.</li>
        </ol>
      </div>
    </div>
  );
}
