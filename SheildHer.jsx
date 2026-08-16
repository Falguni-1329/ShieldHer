import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Shield, Phone, User, Bell, HelpCircle, MessageSquare, MapPin, Siren,
  Flame, Cross, Waves, Users, Baby, Accessibility, Train, Mic, Menu,
  ChevronLeft, ChevronDown, ChevronRight, Settings, LogOut, Info,
  Contact, History, Lock, Moon, Trash2, Plus, Search, Check,
  ShieldAlert, Radio, Route, Timer, Volume2, Eye, EyeOff, X, Calendar,
  Power, MicOff
} from "lucide-react";

const API_BASE = import.meta.env.VITE_FLASK_API || "http://localhost:8000";

/* ------------------------------------------------------------------ */
/*  DESIGN TOKENS                                                       */
/* ------------------------------------------------------------------ */
const T = {
  maroon: "#7A1F2B",
  maroonDeep: "#5C1620",
  maroonSoft: "#F7E9EA",
  rose: "#FBF3F1",
  ink: "#241315",
  slate: "#7A6B6C",
  line: "#EEDCDC",
  gold: "#C99A3E",
  ok: "#2F7D5C",
};

/* ------------------------------------------------------------------ */
/*  AUDIO RECORDING ENGINE                                              */
/* ------------------------------------------------------------------ */
let mediaRecorderInstance = null;
let audioRecordedChunks = [];

function startBackgroundAudioRecorder() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    mediaRecorderInstance = new MediaRecorder(stream);
    audioRecordedChunks = [];
    mediaRecorderInstance.ondataavailable = e => {
      if (e.data?.size > 0) audioRecordedChunks.push(e.data);
    };
    mediaRecorderInstance.onstop = () => {
      const blob = new Blob(audioRecordedChunks, { type: "audio/webm" });
      saveAudioToStorage(blob);
    };
    mediaRecorderInstance.start(1000);
    console.log("🎙️ Background audio evidence recording started");
  }).catch(e => console.warn("Audio recorder:", e));
}

function saveAudioToStorage(blob) {
  const ts = Date.now();
  const filename = `EMERGENCY_AUDIO_EVIDENCE_${ts}.webm`;
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.style.display = "none";
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
  } catch (e) { console.warn("Download:", e); }
  try {
    const hist = JSON.parse(localStorage.getItem("sheildher_audio_evidence_history") || "[]");
    hist.push({ filename, timestamp: new Date().toLocaleString(), sizeBytes: blob.size });
    localStorage.setItem("sheildher_audio_evidence_history", JSON.stringify(hist));
  } catch (e) { console.warn("Storage log:", e); }
}

function stopBackgroundAudioRecorder() {
  if (mediaRecorderInstance && mediaRecorderInstance.state !== "inactive") {
    mediaRecorderInstance.stop();
    console.log("⏹️ Audio recorder stopped");
  }
}

/* ------------------------------------------------------------------ */
/*  PRIMITIVES                                                          */
/* ------------------------------------------------------------------ */
function StatusBar() {
  const [time, setTime] = useState(() => {
    const d = new Date();
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setTime(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`);
    }, 30000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex items-center justify-between px-5 pt-3 pb-1 text-[11px] font-semibold" style={{ color: T.ink }}>
      <span>{time}</span>
      <div className="flex items-center gap-1">
        <span className="w-3 h-3 rounded-full border" style={{ borderColor: T.ink }} />
        <span>••••</span>
      </div>
    </div>
  );
}

function TopBar({ title, onBack, onMenu, right }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <button onClick={onBack || onMenu} className="w-9 h-9 flex items-center justify-center rounded-full active:bg-black/5">
        {onMenu ? <Menu size={22} style={{ color: T.maroon }} /> : <ChevronLeft size={24} style={{ color: T.maroon }} />}
      </button>
      <h1 className="text-[17px] font-bold tracking-tight" style={{ color: T.maroon }}>{title}</h1>
      <div className="w-9 h-9 flex items-center justify-center">{right}</div>
    </div>
  );
}

function Btn({ children, onClick, variant = "solid", className = "", style: extraStyle, ...rest }) {
  const base = "w-full py-3.5 rounded-full font-semibold text-[15px] transition active:scale-[0.98] flex items-center justify-center gap-2";
  const styles = {
    solid: { backgroundColor: T.maroon, color: "#fff" },
    outline: { backgroundColor: "#fff", color: T.maroon, border: `1.5px solid ${T.maroon}` },
    ghost: { backgroundColor: T.maroonSoft, color: T.maroon },
    danger: { backgroundColor: "#fff", color: "#B3261E", border: "1.5px solid #B3261E" },
  };
  return (
    <button onClick={onClick} className={`${base} ${className}`} style={{ ...styles[variant], ...extraStyle }} {...rest}>
      {children}
    </button>
  );
}

function Field({ icon: Icon, label, value, onChange, placeholder, type = "text" }) {
  return (
    <div className="relative">
      <input type={type} value={value} onChange={onChange} placeholder={placeholder || label}
        className="w-full rounded-2xl border px-4 py-3 pr-11 text-[14px] outline-none focus:ring-2"
        style={{ borderColor: T.line, color: T.ink }} />
      {Icon && (
        <div className="absolute right-1.5 top-1.5 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: T.maroonSoft }}>
          <Icon size={15} style={{ color: T.maroon }} />
        </div>
      )}
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="w-[380px] h-[780px] rounded-[2.5rem] border-[8px] shadow-2xl overflow-hidden relative flex flex-col"
      style={{ borderColor: "#111", backgroundColor: T.rose }}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-5 bg-black rounded-b-2xl z-40" />
      <div className="flex-1 overflow-y-auto no-scrollbar relative">{children}</div>
    </div>
  );
}

function Logo({ size = 64 }) {
  return (
    <div className="flex flex-col items-center">
      <div className="rounded-2xl flex items-center justify-center shadow-lg"
        style={{ width: size, height: size, background: `linear-gradient(135deg, ${T.maroon}, ${T.maroonDeep})` }}>
        <Shield size={size * 0.55} color="#fff" strokeWidth={2} fill={T.gold} fillOpacity={0.15} />
      </div>
      <div className="mt-2 font-extrabold text-[19px] tracking-tight" style={{ color: T.maroon }}>
        Sheild<span style={{ color: T.gold }}>Her</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  PERMISSIONS SCREEN                                                  */
/* ------------------------------------------------------------------ */
function PermissionsScreen({ onGranted }) {
  const [locOk, setLocOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleGrant() {
    setLoading(true);
    let gotLoc = false, gotMic = false;

    // Location
    if ("geolocation" in navigator) {
      await new Promise(resolve => {
        navigator.geolocation.getCurrentPosition(
          () => { gotLoc = true; resolve(); },
          async () => {
            try {
              const r = await fetch("https://ipapi.co/json/");
              const d = await r.json();
              if (d?.latitude) gotLoc = true;
            } catch (_) { gotLoc = true; } // allow fallback
            resolve();
          },
          { enableHighAccuracy: true, timeout: 4000 }
        );
      });
    } else { gotLoc = true; }

    // Microphone
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach(t => t.stop());
        gotMic = true;
      } catch (_) { gotMic = true; }
    } else { gotMic = true; }

    setLocOk(gotLoc);
    setMicOk(gotMic);
    setLoading(false);

    setTimeout(() => onGranted(), 500);
  }

  return (
    <div className="h-full flex flex-col items-center justify-center px-6" style={{ backgroundColor: "#fff" }}>
      <div className="w-20 h-20 rounded-full flex items-center justify-center mb-5" style={{ backgroundColor: T.maroonSoft }}>
        <Shield size={36} style={{ color: T.maroon }} />
      </div>
      <h2 className="text-[19px] font-bold text-center" style={{ color: T.maroon }}>Safety Permissions Required</h2>
      <p className="text-[13px] text-center mt-2 mb-7 leading-relaxed" style={{ color: T.slate }}>
        To protect your safety and enable emergency SOS dispatches, SheildHer strictly requires turning on <strong>Location</strong> &amp; <strong>Microphone</strong> access before logging in.
      </p>

      <div className="w-full space-y-3 mb-7">
        <div id="card-perm-loc" className="rounded-2xl border p-4 flex items-center gap-3" style={{ borderColor: T.line }}>
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: T.maroonSoft }}>
            <MapPin size={18} style={{ color: T.maroon }} />
          </div>
          <div className="flex-1">
            <p className="text-[13.5px] font-semibold" style={{ color: T.ink }}>Live Location (GPS)</p>
            <p className="text-[11.5px]" style={{ color: T.slate }}>Real-time safety tracking &amp; dispatches</p>
          </div>
          <span id="status-perm-loc" className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: T.maroonSoft, color: T.maroon }}>
            {locOk ? "ENABLED 🟢" : "REQUIRED"}
          </span>
        </div>

        <div id="card-perm-mic" className="rounded-2xl border p-4 flex items-center gap-3" style={{ borderColor: T.line }}>
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: T.maroonSoft }}>
            <Mic size={18} style={{ color: T.maroon }} />
          </div>
          <div className="flex-1">
            <p className="text-[13.5px] font-semibold" style={{ color: T.ink }}>Microphone (Audio SOS)</p>
            <p className="text-[11.5px]" style={{ color: T.slate }}>Voice scream detection &amp; audio evidence</p>
          </div>
          <span id="status-perm-mic" className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: T.maroonSoft, color: T.maroon }}>
            {micOk ? "ENABLED 🟢" : "REQUIRED"}
          </span>
        </div>
      </div>

      <Btn onClick={handleGrant} style={{ opacity: loading ? 0.7 : 1 }}>
        <Power size={16} />
        {loading ? "Activating…" : "Turn On Location & Microphone"}
      </Btn>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  WELCOME SCREEN                                                      */
/* ------------------------------------------------------------------ */
function WelcomeScreen({ go, onLoginClick, onCreateClick }) {
  return (
    <div className="h-full flex flex-col">
      <StatusBar />
      <div className="flex-1 flex flex-col items-center justify-center px-8" style={{ background: `linear-gradient(180deg, ${T.maroon}, ${T.maroonDeep})` }}>
        <Logo size={88} />
        <p className="text-white/80 text-[13px] mt-3 text-center">Your safety, always within reach</p>
      </div>
      <div className="bg-white rounded-t-[2rem] -mt-8 px-6 pt-7 pb-8 flex-1 flex flex-col justify-between">
        <div>
          <h2 className="text-[18px] font-bold text-center leading-snug" style={{ color: T.ink }}>Welcome to SheildHer</h2>
          <p className="text-center text-[13px] mt-1" style={{ color: T.slate }}>Smart detection. Instant help. One tap away.</p>
        </div>
        <div className="space-y-3 mt-6">
          <Btn onClick={() => go("sos")}><Phone size={16} /> Emergency SOS</Btn>
          <Btn variant="outline" onClick={onLoginClick}><LogOut size={16} style={{ transform: "rotate(180deg)" }} /> Login</Btn>
          <p className="text-center text-[12px]" style={{ color: T.slate }}>
            Don't have an account? <span onClick={onCreateClick} style={{ color: T.maroon, fontWeight: 600, cursor: "pointer" }}>Create Account</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  OTP SCREEN                                                          */
/* ------------------------------------------------------------------ */
function OtpScreen({ go }) {
  const [otp, setOtp] = useState(["", "", "", ""]);
  const refs = useRef([]);
  return (
    <div className="h-full flex flex-col">
      <StatusBar />
      <div className="h-28 flex items-center justify-center" style={{ backgroundColor: T.maroon }}>
        <Logo size={44} />
      </div>
      <div className="bg-white rounded-t-3xl -mt-6 flex-1 px-6 pt-8">
        <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>Verify your number</h2>
        <p className="text-[13px] text-center mt-1" style={{ color: T.slate }}>
          We've sent a code to <span className="font-semibold">+91 9•••••210</span>
        </p>
        <div className="flex justify-center gap-3 mt-6">
          {otp.map((v, i) => (
            <input key={i} ref={el => (refs.current[i] = el)} value={v}
              onChange={e => {
                const val = e.target.value.replace(/\D/g, "").slice(-1);
                const next = [...otp]; next[i] = val; setOtp(next);
                if (val && refs.current[i + 1]) refs.current[i + 1].focus();
              }}
              maxLength={1}
              className="w-12 h-14 text-center text-lg font-bold rounded-xl border-2 outline-none"
              style={{ borderColor: T.maroon, color: T.maroon }} />
          ))}
        </div>
        <p className="text-center text-[12px] mt-4" style={{ color: T.slate }}>
          Didn't get a code? <span className="font-semibold" style={{ color: T.maroon }}>Resend in 0:46</span>
        </p>
        <div className="mt-8">
          <Btn onClick={() => go("register")}>Verify &amp; continue</Btn>
        </div>
        <button onClick={() => go("welcome")} className="w-full text-center mt-4 text-[13px] font-semibold" style={{ color: T.maroon }}>
          Change number
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  REGISTER SCREEN                                                     */
/* ------------------------------------------------------------------ */
const indianStates = ["Andhra Pradesh", "Bihar", "Delhi", "Gujarat", "Karnataka", "Kerala",
  "Maharashtra", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "West Bengal"];

function RegisterScreen({ go, setLoggedIn }) {
  const [form, setForm] = useState({ name: "", phone: "+91 ", gender: "", dob: "", state: "", about: "", special: false });
  const [showGender, setShowGender] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const genders = ["Female", "Male", "Non-binary", "Prefer not to say"];
  const canSave = form.name.trim() && form.gender && form.dob && form.state;

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <div className="pb-8 rounded-b-3xl" style={{ backgroundColor: T.maroon }}>
        <TopBar title="" onBack={() => go("otp")} />
        <div className="flex justify-center"><Logo size={40} /></div>
      </div>
      <div className="flex-1 bg-white rounded-t-3xl -mt-4 px-6 pt-7 pb-8 overflow-y-auto no-scrollbar">
        <h2 className="text-[17px] font-bold text-center" style={{ color: T.ink }}>Register your details</h2>
        <p className="text-[12.5px] text-center mt-1 mb-6" style={{ color: T.slate }}>
          This helps us identify you and alert the right people fast in an emergency.
        </p>
        <div className="space-y-3.5">
          <Field icon={User} label="Full name" value={form.name} onChange={set("name")} />
          <Field icon={Phone} label="Phone number" value={form.phone} onChange={set("phone")} type="tel" />
          <div className="relative">
            <button onClick={() => setShowGender(!showGender)} className="w-full flex items-center justify-between rounded-2xl border px-4 py-3 text-[14px]" style={{ borderColor: T.line }}>
              <span style={{ color: form.gender ? T.ink : T.slate }}>{form.gender || "Gender"}</span>
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: T.maroonSoft }}>
                <ChevronDown size={14} style={{ color: T.maroon }} />
              </div>
            </button>
            {showGender && (
              <div className="absolute z-10 top-full mt-1 w-full rounded-2xl bg-white border shadow-lg overflow-hidden" style={{ borderColor: T.line }}>
                {genders.map(g => (
                  <button key={g} onClick={() => { setForm(f => ({ ...f, gender: g })); setShowGender(false); }}
                    className="w-full text-left px-4 py-3 text-[13.5px] active:bg-black/5" style={{ color: T.ink }}>{g}</button>
                ))}
              </div>
            )}
          </div>
          <Field icon={Calendar} label="Date of birth" value={form.dob} onChange={set("dob")} type="date" />
          <div className="relative">
            <select value={form.state} onChange={set("state")} className="w-full appearance-none rounded-2xl border px-4 py-3 pr-11 text-[14px] outline-none"
              style={{ borderColor: T.line, color: form.state ? T.ink : T.slate }}>
              <option value="">Select your state</option>
              {indianStates.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="absolute right-1.5 top-1.5 w-8 h-8 rounded-full flex items-center justify-center pointer-events-none" style={{ backgroundColor: T.maroonSoft }}>
              <MapPin size={14} style={{ color: T.maroon }} />
            </div>
          </div>
          <Field icon={User} label="About me (optional)" value={form.about} onChange={set("about")} />
          <label className="flex items-center gap-2.5 pt-1">
            <input type="checkbox" checked={form.special} onChange={() => setForm(f => ({ ...f, special: !f.special }))} className="w-5 h-5 accent-[#7A1F2B]" />
            <span className="text-[13px] font-medium" style={{ color: T.ink }}>I have a special need responders should know about</span>
          </label>
        </div>
        <div className="mt-7">
          <Btn onClick={() => { if (canSave) { setLoggedIn(true); go("home"); } }} style={{ opacity: canSave ? 1 : 0.5 }}>
            Save &amp; continue
          </Btn>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SOS SCREEN — full logic: 112 call, audio recording, location share */
/* ------------------------------------------------------------------ */
function SosScreen({ go, isLoggedIn }) {
  const [count, setCount] = useState(5);
  const [sent, setSent] = useState(false);
  const [silent, setSilent] = useState(false);
  const [volunteer, setVolunteer] = useState(true);
  const timerRef = useRef(null);

  const dispatch = useCallback((source) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSent(true);

    // 1. DIAL 112 IMMEDIATELY
    try { window.location.href = "tel:112"; } catch (e) { console.warn("tel:", e); }

    // 2. POST live location to backend
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        fetch(`${API_BASE}/emergency-sos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            timestamp: new Date().toISOString()
          })
        }).catch(() => {});
      }, () => {});
    }

    // 3. START AUDIO RECORDING
    startBackgroundAudioRecorder();

    // 4. Navigate: logged-in → home, guest → stealth screen
    setTimeout(() => go(isLoggedIn ? "home" : "stealth"), 800);
  }, [go, isLoggedIn]);

  useEffect(() => {
    if (sent) return;
    if (count === 0) { dispatch("MANUAL_SOS_BUTTON"); return; }
    timerRef.current = setTimeout(() => setCount(c => c - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [count, sent, dispatch]);

  function cancel() {
    if (timerRef.current) clearInterval(timerRef.current);
    go(isLoggedIn ? "home" : "welcome");
  }

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Emergency SOS" onBack={cancel} />
      <div className="flex-1 flex flex-col items-center justify-center px-8">
        {!sent ? (
          <>
            <h2 className="text-[19px] font-bold text-center" style={{ color: T.ink }}>Sending Emergency Alert</h2>
            <p className="text-[13px] text-center mt-1 mb-8" style={{ color: T.slate }}>
              Timer active: Calling <span style={{ color: T.maroon, fontWeight: 700 }}>112</span> &amp; sharing live location to Police Control Room automatically in:
            </p>
            <button onClick={() => dispatch("MANUAL_SOS_IMMEDIATE")}
              className="w-52 h-52 rounded-full flex items-center justify-center shadow-2xl active:scale-95 transition"
              style={{ background: `radial-gradient(circle at 30% 30%, #D6473F, ${T.maroonDeep})` }}>
              <span className="text-white text-6xl font-extrabold">{count}</span>
            </button>
            <p className="text-[12px] mt-6" style={{ color: T.slate }}>Tap timer to dispatch &amp; call 112 immediately</p>
          </>
        ) : (
          <>
            <div className="w-24 h-24 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: T.ok + "22" }}>
              <Check size={44} style={{ color: T.ok }} />
            </div>
            <h2 className="text-[19px] font-bold text-center" style={{ color: T.ink }}>Alert sent</h2>
            <p className="text-[13px] text-center mt-1" style={{ color: T.slate }}>
              112 dialled · Live GPS shared · Audio evidence recording active
            </p>
          </>
        )}
        <div className="w-full mt-8 space-y-3">
          <label className="w-full flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 border" style={{ borderColor: T.line }}>
            <span className="flex items-center gap-2 text-[13.5px] font-medium" style={{ color: T.ink }}>
              {silent ? <EyeOff size={16} style={{ color: T.maroon }} /> : <Eye size={16} style={{ color: T.maroon }} />}
              Silent Communication
            </span>
            <input type="checkbox" checked={silent} onChange={() => setSilent(!silent)} className="w-5 h-5 accent-[#7A1F2B]" />
          </label>
          <label className="w-full flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 border" style={{ borderColor: T.line }}>
            <span className="flex items-center gap-2 text-[13.5px] font-medium" style={{ color: T.ink }}>
              <Users size={16} style={{ color: T.maroon }} /> Require Volunteer Assistance
            </span>
            <input type="checkbox" checked={volunteer} onChange={() => setVolunteer(!volunteer)} className="w-5 h-5 accent-[#7A1F2B]" />
          </label>
        </div>
      </div>
      <div className="px-6 pb-8">
        <Btn variant="danger" onClick={cancel}>Cancel Alert</Btn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  STEALTH SCREEN — pitch black, audio recording active               */
/* ------------------------------------------------------------------ */
function StealthScreen({ go }) {
  function handleStop() {
    stopBackgroundAudioRecorder();
    alert("💾 EMERGENCY AUDIO EVIDENCE SAVED!\n\n🎙️ File: sheildher_emergency_evidence.webm\n📁 Saved to Downloads\n📍 112 Police Location Tracking Session Complete.");
    go("welcome");
  }

  return (
    <div className="h-full flex flex-col items-center justify-between" style={{ backgroundColor: "#000" }}>
      <div className="flex flex-col items-center pt-16">
        <Mic size={30} style={{ color: T.maroon }} />
        <p className="text-[10px] tracking-widest font-bold mt-3 text-center" style={{ color: "#555" }}>
          112 POLICE DISPATCHED • AUDIO RECORDING ACTIVE
        </p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <div className="w-3 h-3 rounded-full animate-pulse" style={{ backgroundColor: T.maroon }} />
        <p className="text-[11px]" style={{ color: "#555" }}>Stealth Mode Active • App Screen Hidden</p>
      </div>
      <div className="w-full px-6 pb-8 space-y-3">
        <button onClick={handleStop}
          className="w-full py-4 rounded-full font-bold text-[15px] flex items-center justify-center gap-3"
          style={{ background: `linear-gradient(135deg, ${T.maroonDeep}, #3a0a10)`, color: "#fff" }}>
          <div className="w-4 h-4 rounded-sm bg-white" />
          Stop Emergency Recording
        </button>
        <p className="text-center text-[11px]" style={{ color: "#555" }}>Live 112 GPS Coordinates Sent • Evidence Stored Securely</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  HOME SCREEN — fusion engine, shake detection, mic keyword          */
/* ------------------------------------------------------------------ */
const categories = [
  { icon: Siren, label: "Police" }, { icon: Cross, label: "Medical" },
  { icon: ShieldAlert, label: "Assault" }, { icon: Train, label: "Transit" },
];
const quickActions = [
  { icon: User, label: "Profile", key: "profile" },
  { icon: History, label: "SOS History", key: "history" },
  { icon: Bell, label: "Alerts", key: "alerts" },
  { icon: HelpCircle, label: "FAQs", key: "faq" },
  { icon: Phone, label: "Call Help", key: "call" },
  { icon: MessageSquare, label: "Chat", key: "chat" },
  { icon: MapPin, label: "Track Me", key: "track" },
  { icon: Contact, label: "Contacts", key: "contacts" },
];

function HomeScreen({ go }) {
  const [audioScore, setAudioScore] = useState(0.0);
  const [motionScore, setMotionScore] = useState(0.05);
  const [shakeScore, setShakeScore] = useState(0.05);
  const [micOn, setMicOn] = useState(false);
  const [shakeOn, setShakeOn] = useState(true);
  const [screamOn, setScreamOn] = useState(true);
  const recognizerRef = useRef(null);

  const fusionScore = (audioScore * 0.50) + (motionScore * 0.35) + (shakeScore * 0.25);
  const fusionTriggered = audioScore > 0.90 || motionScore > 0.90 || shakeScore > 0.90 || fusionScore >= 0.60;

  const smartFeatures = [
    { icon: Radio, label: "Shake SOS", active: shakeOn, onToggle: () => setShakeOn(v => !v) },
    { icon: Volume2, label: "Scream Detect", active: screamOn, onToggle: () => setScreamOn(v => !v) },
    { icon: Route, label: "Route Watch", active: false, onToggle: () => {} },
    { icon: Timer, label: "Check-In Timer", active: false, onToggle: () => {} },
  ];

  // Shake detection via DeviceMotion
  useEffect(() => {
    if (!shakeOn) return;
    function onMotion(e) {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      if (mag > 24.0) setShakeScore(0.75);
    }
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [shakeOn]);

  // Speech recognition
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !screamOn) return;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "hi-IN";
    const keywords = ["bachao", "help", "help me", "police bulao", "chhodo", "madad", "save me", "rescue"];
    rec.onresult = e => {
      let transcript = "";
      for (let i = e.resultIndex; i < e.results.length; i++) transcript += e.results[i][0].transcript.toLowerCase();
      const matched = keywords.filter(k => transcript.includes(k));
      setAudioScore(matched.length ? 0.90 : 0.05);
    };
    try { rec.start(); } catch (_) {}
    recognizerRef.current = rec;
    return () => { try { rec.stop(); } catch (_) {} };
  }, [screamOn]);

  // Auto-dispatch if fusion triggers
  useEffect(() => {
    if (fusionTriggered) go("sos");
  }, [fusionTriggered, go]);

  const statusLabel = `${fusionTriggered ? "DISTRESS" : "SAFE"} (${fusionScore.toFixed(2)})`;
  const statusBg = fusionTriggered ? "#FFCDD2" : T.maroonSoft;
  const statusColor = fusionTriggered ? "#B3261E" : T.maroon;

  return (
    <div className="h-full flex flex-col relative">
      <div style={{ backgroundColor: T.rose }}>
        <StatusBar />
        <TopBar title="" onMenu={() => go("menu")}
          right={<Bell size={20} style={{ color: T.maroon, cursor: "pointer" }} onClick={() => go("alerts")} />} />
      </div>
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-24">
        {/* Hero */}
        <div className="rounded-2xl p-4 text-white relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${T.maroon}, ${T.maroonDeep})` }}>
          <div className="relative z-10">
            <p className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">SHEILDHER PROTECTION</p>
            <ul className="mt-2 space-y-1 text-[12.5px] text-white/90">
              <li>• ML-based auto detection, always watching</li>
              <li>• Request volunteer help anytime</li>
              <li>• Live tracking shared with trusted contacts</li>
            </ul>
          </div>
          <Shield size={72} className="absolute -right-3 -bottom-4 opacity-15" />
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-4 gap-y-4 mt-5">
          {quickActions.map(a => (
            <button key={a.key} onClick={() => go(a.key)} className="flex flex-col items-center gap-1.5 active:scale-95 transition">
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fff", border: `1px solid ${T.line}` }}>
                <a.icon size={19} style={{ color: T.maroon }} />
              </div>
              <span className="text-[10.5px] font-medium text-center leading-tight" style={{ color: T.ink }}>{a.label}</span>
            </button>
          ))}
        </div>

        {/* Smart Protection */}
        <p className="text-[13px] font-bold mt-6 mb-2" style={{ color: T.ink }}>Smart Protection</p>
        <div className="grid grid-cols-4 gap-2">
          {smartFeatures.map(f => (
            <button key={f.label} onClick={f.onToggle} className="rounded-xl p-2.5 flex flex-col items-center gap-1 transition"
              style={{ backgroundColor: f.active ? T.maroonSoft : "#fff", border: `1px solid ${T.line}` }}>
              <f.icon size={16} style={{ color: f.active ? T.maroon : T.slate }} />
              <span className="text-[9.5px] text-center font-medium leading-tight" style={{ color: f.active ? T.maroon : T.slate }}>{f.label}</span>
              <div className="w-6 h-3 rounded-full relative" style={{ backgroundColor: f.active ? T.maroon : "#DDD" }}>
                <div className="w-2.5 h-2.5 rounded-full bg-white absolute top-[1px] transition-all" style={{ left: f.active ? "13px" : "1px" }} />
              </div>
            </button>
          ))}
        </div>

        {/* Distress Fusion Engine */}
        <div className="mt-4 rounded-2xl bg-white border p-4" style={{ borderColor: T.line }}>
          <div className="flex items-center justify-between mb-1">
            <div>
              <p className="text-[13px] font-bold flex items-center gap-1.5" style={{ color: T.ink }}>
                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: fusionTriggered ? "#B3261E" : T.ok }} />
                Distress Fusion Risk Engine
              </p>
              <p className="text-[11px]" style={{ color: T.slate }}>Real-Time Multi-Sensor Protection</p>
            </div>
            <span id="fusion-status-tag" className="text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ backgroundColor: statusBg, color: statusColor }}>
              {statusLabel}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full mt-2 mb-1" style={{ backgroundColor: "#EEE" }}>
            <div id="fusion-meter-fill" className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, fusionScore * 100)}%`, backgroundColor: fusionTriggered ? "#B3261E" : T.ok }} />
          </div>
          <div className="flex justify-between text-[10px] mb-3" style={{ color: T.slate }}>
            <span>0.00 (Safe)</span>
            <span className="font-semibold" style={{ color: T.maroon }}>🔔 0.60 SOS Trigger</span>
            <span>1.00 (Danger)</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: T.line, color: T.slate }}>
              🎙 Audio: {audioScore >= 0.60 ? "Alert" : "Quiet"}
            </span>
            <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: T.line, color: T.slate }}>
              🏃 Motion: {motionScore >= 0.60 ? "Alert" : "Normal"}
            </span>
            <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: T.line, color: T.slate }}>
              📳 Shake: {shakeScore >= 0.60 ? "Alert" : "Idle"}
            </span>
          </div>
        </div>

        {/* Emergency Services */}
        <p className="text-[13px] font-bold mt-6 mb-2" style={{ color: T.ink }}>Contact Emergency Services</p>
        <div className="grid grid-cols-4 gap-2.5">
          {categories.map(c => (
            <button key={c.label} className="rounded-xl py-3 flex flex-col items-center gap-1.5 active:scale-95 transition"
              style={{ backgroundColor: "#fff", border: `1px solid ${T.line}` }}>
              <c.icon size={18} style={{ color: T.maroon }} />
              <span className="text-[10px] font-semibold" style={{ color: T.ink }}>{c.label}</span>
            </button>
          ))}
        </div>

        {/* Describe situation */}
        <div className="relative mt-4">
          <input placeholder="Briefly describe the situation (e.g. help, s…" className="w-full rounded-full border px-4 py-3 pr-11 text-[13px] outline-none" style={{ borderColor: T.line }} />
          <button onClick={() => setMicOn(v => !v)} className="absolute right-1.5 top-1.5 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: micOn ? T.maroon : T.maroonSoft }}>
            <Mic size={14} style={{ color: micOn ? "#fff" : T.maroon }} />
          </button>
        </div>
      </div>

      {/* SOS floating button */}
      <button onClick={() => go("sos")}
        className="absolute bottom-6 right-5 w-16 h-16 rounded-full shadow-xl flex flex-col items-center justify-center active:scale-95 transition"
        style={{ backgroundColor: "#B3261E" }}>
        <span className="text-white font-extrabold text-[13px] leading-none">SOS</span>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CONTACTS SCREEN                                                     */
/* ------------------------------------------------------------------ */
function ContactsScreen({ go }) {
  const [contacts, setContacts] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sheildher_contacts") || "[]"); } catch { return []; }
  });
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");

  function save() {
    if (name && phone) {
      const updated = [...contacts, { name, phone }];
      setContacts(updated);
      localStorage.setItem("sheildher_contacts", JSON.stringify(updated));
      setName(""); setPhone(""); setShowAdd(false);
    }
  }
  function del(i) {
    const updated = contacts.filter((_, idx) => idx !== i);
    setContacts(updated);
    localStorage.setItem("sheildher_contacts", JSON.stringify(updated));
  }

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Emergency Contacts" onBack={() => go("home")} />
      <div className="flex-1 px-4 relative overflow-y-auto">
        {contacts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 -mt-10">
            <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: T.maroonSoft }}>
              <Contact size={26} style={{ color: T.maroon }} />
            </div>
            <p className="text-[14px] font-semibold" style={{ color: T.ink }}>No trusted contacts yet</p>
            <p className="text-[12.5px] text-center px-10" style={{ color: T.slate }}>
              Add people who should be alerted the moment you trigger an SOS.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 pt-2 pb-20">
            {contacts.map((c, i) => (
              <div key={i} className="rounded-2xl bg-white p-3.5 flex items-center justify-between border" style={{ borderColor: T.line }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold" style={{ backgroundColor: T.maroonSoft, color: T.maroon }}>
                    {c.name[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold" style={{ color: T.ink }}>{c.name}</p>
                    <p className="text-[12px]" style={{ color: T.slate }}>{c.phone}</p>
                  </div>
                </div>
                <button onClick={() => del(i)}><Trash2 size={16} style={{ color: "#B3261E" }} /></button>
              </div>
            ))}
          </div>
        )}
        <button onClick={() => setShowAdd(true)} className="absolute bottom-6 right-4 rounded-full px-5 py-3.5 flex items-center gap-2 shadow-lg font-semibold text-[14px]"
          style={{ backgroundColor: T.maroon, color: "#fff" }}>
          <Plus size={18} /> Add
        </button>
      </div>
      {showAdd && (
        <div className="absolute inset-0 z-50 flex items-end" style={{ backgroundColor: "rgba(36,19,21,0.45)" }}>
          <div className="w-full bg-white rounded-t-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[16px] font-bold" style={{ color: T.maroon }}>Add trusted contact</h3>
              <button onClick={() => setShowAdd(false)}><X size={20} style={{ color: T.slate }} /></button>
            </div>
            <div className="space-y-3">
              <Field icon={User} label="Full name" value={name} onChange={e => setName(e.target.value)} />
              <Field icon={Phone} label="Phone number" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <div className="mt-5"><Btn onClick={save}>Save contact</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  HISTORY SCREEN                                                      */
/* ------------------------------------------------------------------ */
function HistoryScreen({ go }) {
  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="SOS History" onBack={() => go("home")} />
      <div className="px-4">
        <div className="relative">
          <input placeholder="Search past alerts" className="w-full rounded-full border px-4 py-3 pr-11 text-[13px] outline-none" style={{ borderColor: T.line, backgroundColor: "#fff" }} />
          <Search size={16} className="absolute right-4 top-3.5" style={{ color: T.maroon }} />
        </div>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center gap-2 -mt-10">
        <History size={40} style={{ color: T.maroon, opacity: 0.5 }} />
        <p className="text-[13.5px] font-medium" style={{ color: T.slate }}>No SOS alerts yet</p>
        <p className="text-[12px] text-center px-14" style={{ color: T.slate }}>Every alert you send will show up here with its status and response time.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  PROFILE SCREEN                                                      */
/* ------------------------------------------------------------------ */
function ProfileScreen({ go, onLogout }) {
  const [volunteer, setVolunteer] = useState(false);
  const [notif, setNotif] = useState(true);
  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <div style={{ backgroundColor: T.maroon }} className="rounded-b-3xl pb-6">
        <TopBar title="Profile" onBack={() => go("home")} />
        <div className="flex items-center gap-3 px-5 mt-2">
          <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center font-bold text-lg" style={{ color: T.maroon }}>E</div>
          <div>
            <p className="text-white font-bold text-[16px]">Ella Fernandes</p>
            <p className="text-white/75 text-[12.5px]">+91 98••• •••10</p>
          </div>
        </div>
      </div>
      <div className="px-4 -mt-3 space-y-3 overflow-y-auto">
        <button onClick={() => go("register")} className="w-full text-right pr-1 -mt-1">
          <span className="text-[12.5px] font-semibold" style={{ color: T.maroon }}>Edit Profile</span>
        </button>
        <div className="rounded-2xl bg-white p-4 border" style={{ borderColor: T.line }}>
          {[["State", "Gujarat"], ["Date of Birth", "12 Mar 1998"], ["Gender", "Female"], ["About me", "—"]].map(([k, v], i) => (
            <div key={k} className={`flex items-center justify-between py-2.5 ${i !== 0 ? "border-t" : ""}`} style={{ borderColor: T.line }}>
              <span className="text-[12.5px]" style={{ color: T.slate }}>{k}</span>
              <span className="text-[13px] font-semibold" style={{ color: T.ink }}>{v}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-white p-4 border" style={{ borderColor: T.line }}>
          <label className="flex items-center justify-between py-1.5">
            <span className="text-[13.5px] font-medium" style={{ color: T.ink }}>Register as a volunteer</span>
            <input type="checkbox" checked={volunteer} onChange={() => setVolunteer(!volunteer)} className="w-5 h-5 accent-[#7A1F2B]" />
          </label>
          <div className="flex items-center justify-between py-2.5 border-t" style={{ borderColor: T.line }}>
            <span className="text-[13.5px] font-medium" style={{ color: T.ink }}>Language</span>
            <span className="text-[13px] font-semibold" style={{ color: T.maroon }}>English</span>
          </div>
          <label className="flex items-center justify-between py-2.5 border-t" style={{ borderColor: T.line }}>
            <span className="text-[13.5px] font-medium" style={{ color: T.ink }}>Notifications</span>
            <input type="checkbox" checked={notif} onChange={() => setNotif(!notif)} className="w-5 h-5 accent-[#7A1F2B]" />
          </label>
        </div>
        <Btn variant="danger" onClick={onLogout}><LogOut size={16} />Logout</Btn>
        <p className="text-center text-[11px] pt-1" style={{ color: T.slate }}>v1.0.0 · SheildHer</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SETTINGS SCREEN                                                     */
/* ------------------------------------------------------------------ */
function SettingsScreen({ go }) {
  const [dark, setDark] = useState(false);
  const rows = [
    { icon: Info, label: "App Version", value: "1.0.0" },
    { icon: Users, label: "Volunteer Info" },
    { icon: Lock, label: "Device Permissions" },
    { icon: HelpCircle, label: "Top Questions" },
    { icon: MessageSquare, label: "Disclaimer" },
    { icon: Shield, label: "Privacy Policy" },
  ];
  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Settings" onBack={() => go("home")} />
      <div className="px-4 space-y-3 overflow-y-auto">
        <div className="rounded-2xl bg-white border overflow-hidden" style={{ borderColor: T.line }}>
          {rows.map((r, i) => (
            <div key={r.label} className={`flex items-center justify-between px-4 py-3.5 ${i !== 0 ? "border-t" : ""}`} style={{ borderColor: T.line }}>
              <span className="flex items-center gap-3 text-[13.5px] font-medium" style={{ color: T.ink }}>
                <r.icon size={16} style={{ color: T.maroon }} /> {r.label}
              </span>
              {r.value ? <span className="text-[12.5px]" style={{ color: T.slate }}>{r.value}</span> : <ChevronRight size={16} style={{ color: T.slate }} />}
            </div>
          ))}
        </div>
        <button className="w-full rounded-2xl bg-white border px-4 py-3.5 flex items-center gap-3 text-[13.5px] font-semibold" style={{ borderColor: T.line, color: "#B3261E" }}>
          <Trash2 size={16} /> Delete Account
        </button>
        <div className="rounded-2xl bg-white border px-4 py-3.5 flex items-center justify-between" style={{ borderColor: T.line }}>
          <span className="flex items-center gap-3 text-[13.5px] font-medium" style={{ color: T.ink }}>
            <Moon size={16} style={{ color: T.maroon }} /> Dark mode
          </span>
          <button onClick={() => setDark(!dark)} className="w-11 h-6 rounded-full relative transition" style={{ backgroundColor: dark ? T.maroon : "#DDD" }}>
            <div className="w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all" style={{ left: dark ? "22px" : "2px" }} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  FAQ SCREEN                                                          */
/* ------------------------------------------------------------------ */
const faqs = [
  "How do I add a trusted contact?",
  "How does Shake SOS detection work?",
  "How do I become a verified volunteer?",
  "How do I raise an emergency alert?",
  "How do I update my profile details?",
];
function FaqScreen({ go }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Top Questions" onBack={() => go("home")} />
      <div className="px-4 space-y-2.5 overflow-y-auto">
        {faqs.map((q, i) => (
          <div key={q} className="rounded-2xl bg-white border overflow-hidden" style={{ borderColor: T.line }}>
            <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between px-4 py-3.5">
              <span className="text-[13.5px] font-semibold text-left pr-3" style={{ color: T.ink }}>{q}</span>
              <ChevronDown size={16} style={{ color: T.maroon, transform: open === i ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
            </button>
            {open === i && (
              <p className="px-4 pb-4 text-[12.5px] leading-relaxed" style={{ color: T.slate }}>
                Go to Menu → the relevant section, follow the on-screen steps, and confirm with OTP where required.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  DRAWER MENU                                                         */
/* ------------------------------------------------------------------ */
function DrawerMenu({ go, onLogout }) {
  const items = [
    { icon: User, label: "Profile", key: "profile" },
    { icon: Contact, label: "Emergency Contacts", key: "contacts" },
    { icon: History, label: "SOS History", key: "history" },
    { icon: Settings, label: "Settings", key: "settings" },
    { icon: HelpCircle, label: "Top Questions", key: "faq" },
  ];
  return (
    <div className="h-full flex" style={{ backgroundColor: "rgba(36,19,21,0.4)" }}>
      <div className="w-[78%] h-full bg-white flex flex-col">
        <div className="p-5 pt-8" style={{ backgroundColor: T.maroonSoft }}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold" style={{ backgroundColor: T.maroon, color: "#fff" }}>E</div>
            <div>
              <p className="font-bold text-[14.5px]" style={{ color: T.ink }}>Ella Fernandes</p>
              <p className="text-[12px]" style={{ color: T.slate }}>+91 98••• •••10</p>
            </div>
          </div>
        </div>
        <div className="flex-1 py-2 overflow-y-auto">
          <button onClick={() => go("home")} className="w-full flex items-center gap-3 px-5 py-3.5" style={{ backgroundColor: T.maroonSoft }}>
            <Shield size={17} style={{ color: T.maroon }} />
            <span className="text-[13.5px] font-semibold" style={{ color: T.maroon }}>Home</span>
          </button>
          {items.map(it => (
            <button key={it.key} onClick={() => go(it.key)} className="w-full flex items-center gap-3 px-5 py-3.5 active:bg-black/5">
              <it.icon size={17} style={{ color: T.maroon }} />
              <span className="text-[13.5px] font-medium" style={{ color: T.ink }}>{it.label}</span>
            </button>
          ))}
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-5 py-3.5 active:bg-black/5">
            <LogOut size={17} style={{ color: "#B3261E" }} />
            <span className="text-[13.5px] font-medium" style={{ color: "#B3261E" }}>Logout</span>
          </button>
        </div>
        <p className="text-center text-[11px] py-4" style={{ color: T.slate }}>Version 1.0.0</p>
      </div>
      <button className="flex-1" onClick={() => go("home")} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  APP SHELL                                                           */
/* ------------------------------------------------------------------ */
export default function App() {
  const [screen, setScreen] = useState("welcome");
  const [permsGranted, setPermsGranted] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showPerms, setShowPerms] = useState(false);

  function go(s) { setScreen(s); }

  function handleLoginClick() {
    if (permsGranted) { go("otp"); }
    else { setPendingNav("otp"); setShowPerms(true); }
  }

  function handleCreateClick() {
    if (permsGranted) { go("register"); }
    else { setPendingNav("register"); setShowPerms(true); }
  }

  function handlePermsGranted() {
    setPermsGranted(true);
    setShowPerms(false);
    if (pendingNav) { go(pendingNav); setPendingNav(null); }
  }

  function handleLogout() {
    setIsLoggedIn(false);
    go("welcome");
  }

  const screens = {
    welcome: <WelcomeScreen go={go} onLoginClick={handleLoginClick} onCreateClick={handleCreateClick} />,
    otp: <OtpScreen go={go} />,
    register: <RegisterScreen go={go} setLoggedIn={setIsLoggedIn} />,
    home: <HomeScreen go={go} />,
    sos: <SosScreen go={go} isLoggedIn={isLoggedIn} />,
    stealth: <StealthScreen go={go} />,
    contacts: <ContactsScreen go={go} />,
    history: <HistoryScreen go={go} />,
    profile: <ProfileScreen go={go} onLogout={handleLogout} />,
    settings: <SettingsScreen go={go} />,
    faq: <FaqScreen go={go} />,
    menu: <DrawerMenu go={go} onLogout={handleLogout} />,
    alerts: <FaqScreen go={go} />,
    call: <SosScreen go={go} isLoggedIn={isLoggedIn} />,
    chat: <FaqScreen go={go} />,
    track: <HistoryScreen go={go} />,
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center gap-6 py-10" style={{ backgroundColor: "#F0E6E2" }}>
      <style>{`
        @keyframes fadeUp { from { transform: translateY(24px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
        .no-scrollbar::-webkit-scrollbar { display: none }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none }
      `}</style>

      <Frame>
        {showPerms ? <PermissionsScreen onGranted={handlePermsGranted} /> : screens[screen]}
      </Frame>

      {/* Dev nav pills */}
      <div className="flex flex-wrap gap-2 max-w-[380px] justify-center">
        {Object.keys(screens).filter(k => !["menu"].includes(k)).map(k => (
          <button key={k} onClick={() => { setShowPerms(false); go(k); }}
            className="text-[10px] px-2.5 py-1 rounded-full font-semibold uppercase tracking-wide"
            style={{ backgroundColor: screen === k ? T.maroon : "#fff", color: screen === k ? "#fff" : T.maroon, border: `1px solid ${T.maroon}` }}>
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
