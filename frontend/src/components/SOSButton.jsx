import React, { useState, useRef, useCallback, useEffect } from "react";
import { ShieldAlert } from "lucide-react";

/**
 * SOSButton — Long-press SOS trigger button
 *
 * Requires 3-second long press to activate, preventing accidental triggers.
 * Shows a filling circle animation during the press with haptic feedback.
 *
 * Props:
 *   onTrigger    — callback when 3-second press completes
 *   disabled     — disable the button (e.g., SOS already active)
 *   size         — button diameter in pixels (default: 120)
 */

const HOLD_DURATION_MS = 3000; // 3 seconds to activate
const TICK_INTERVAL_MS = 50;   // progress update interval

// Inject keyframes once
const KEYFRAMES_ID = "sheildher-sos-keyframes";
function injectKeyframes() {
  if (document.getElementById(KEYFRAMES_ID)) return;
  const style = document.createElement("style");
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes sosPulseIdle {
      0%, 100% { box-shadow: 0 0 0 0 rgba(122, 31, 43, 0.3); }
      50%      { box-shadow: 0 0 0 14px rgba(122, 31, 43, 0); }
    }
    @keyframes sosActivated {
      0%   { transform: scale(1); }
      25%  { transform: scale(0.92); }
      50%  { transform: scale(1.05); }
      100% { transform: scale(1); }
    }
    @keyframes sosFillRing {
      from { stroke-dashoffset: var(--circumference); }
      to   { stroke-dashoffset: 0; }
    }
  `;
  document.head.appendChild(style);
}

export default function SOSButton({
  onTrigger,
  disabled = false,
  size = 120,
}) {
  const [progress, setProgress] = useState(0);   // 0 to 1
  const [pressing, setPressing] = useState(false);
  const [activated, setActivated] = useState(false);

  const timerRef = useRef(null);
  const startRef = useRef(0);

  useEffect(() => {
    injectKeyframes();
  }, []);

  const startPress = useCallback(() => {
    if (disabled || activated) return;

    setPressing(true);
    setProgress(0);
    startRef.current = Date.now();

    // Haptic on start
    if ("vibrate" in navigator) {
      navigator.vibrate(30);
    }

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const p = Math.min(elapsed / HOLD_DURATION_MS, 1);
      setProgress(p);

      // Tick haptics at 25%, 50%, 75%
      if ("vibrate" in navigator) {
        if (
          (p >= 0.25 && p < 0.27) ||
          (p >= 0.50 && p < 0.52) ||
          (p >= 0.75 && p < 0.77)
        ) {
          navigator.vibrate(15);
        }
      }

      if (p >= 1) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setActivated(true);
        setPressing(false);

        // Strong haptic on activation
        if ("vibrate" in navigator) {
          navigator.vibrate([100, 50, 100, 50, 200]);
        }

        onTrigger?.();

        // Reset after a short delay
        setTimeout(() => {
          setActivated(false);
          setProgress(0);
        }, 2000);
      }
    }, TICK_INTERVAL_MS);
  }, [disabled, activated, onTrigger]);

  const endPress = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPressing(false);
    setProgress(0);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const buttonColor = activated
    ? "#dc2626"
    : pressing
    ? `rgba(122, 31, 43, ${0.8 + progress * 0.2})`
    : disabled
    ? "#9ca3af"
    : "#7A1F2B";

  return (
    <div
      style={{
        position: "relative",
        width: `${size}px`,
        height: `${size}px`,
        userSelect: "none",
        WebkitUserSelect: "none",
        touchAction: "none",
      }}
    >
      {/* Progress ring (SVG) */}
      <svg
        width={size}
        height={size}
        style={{
          position: "absolute",
          inset: 0,
          transform: "rotate(-90deg)",
          pointerEvents: "none",
        }}
      >
        {/* Background ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(122, 31, 43, 0.15)"
          strokeWidth="6"
        />
        {/* Progress ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={activated ? "#dc2626" : pressing ? "#ef4444" : "transparent"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: pressing ? "none" : "stroke-dashoffset 0.3s ease",
          }}
        />
      </svg>

      {/* Button circle */}
      <button
        disabled={disabled}
        onMouseDown={startPress}
        onMouseUp={endPress}
        onMouseLeave={endPress}
        onTouchStart={(e) => { e.preventDefault(); startPress(); }}
        onTouchEnd={(e) => { e.preventDefault(); endPress(); }}
        onTouchCancel={endPress}
        style={{
          position: "absolute",
          inset: "8px",
          borderRadius: "50%",
          border: "none",
          cursor: disabled ? "not-allowed" : "pointer",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "4px",
          color: "#fff",
          fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
          transition: "transform 0.15s ease, background 0.3s ease",
          transform: pressing ? `scale(${0.92 + progress * 0.03})` : "scale(1)",
          background: activated
            ? "linear-gradient(135deg, #dc2626, #991b1b)"
            : pressing
            ? `linear-gradient(135deg, #991b1b, #5C1620)`
            : disabled
            ? "#9ca3af"
            : "linear-gradient(135deg, #7A1F2B, #5C1620)",
          boxShadow: activated
            ? "0 0 24px rgba(220, 38, 38, 0.6)"
            : pressing
            ? `0 0 ${12 + progress * 20}px rgba(122, 31, 43, ${0.3 + progress * 0.3})`
            : "0 4px 16px rgba(122, 31, 43, 0.3)",
          animation: !pressing && !activated && !disabled
            ? "sosPulseIdle 3s ease infinite"
            : activated
            ? "sosActivated 0.5s ease"
            : "none",
        }}
        aria-label="Hold for 3 seconds to trigger SOS"
      >
        <ShieldAlert size={pressing ? 28 : 24} style={{ transition: "all 0.15s ease" }} />
        <span style={{
          fontSize: pressing ? "13px" : "12px",
          fontWeight: 800,
          letterSpacing: "2px",
          textTransform: "uppercase",
          transition: "all 0.15s ease",
        }}>
          {activated ? "SENT!" : pressing ? `${Math.ceil((1 - progress) * 3)}s` : "SOS"}
        </span>
      </button>

      {/* Instruction text (below button) */}
      {!pressing && !activated && !disabled && (
        <div style={{
          position: "absolute",
          bottom: "-24px",
          left: "50%",
          transform: "translateX(-50%)",
          whiteSpace: "nowrap",
          fontSize: "10px",
          color: "#7A6B6C",
          fontWeight: 500,
          letterSpacing: "0.5px",
        }}>
          Hold 3 sec to trigger
        </div>
      )}
    </div>
  );
}
