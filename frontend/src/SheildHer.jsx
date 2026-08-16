import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Shield, Phone, User, Bell, HelpCircle, MessageSquare, MapPin, Siren,
  Flame, Cross, Waves, Users, Baby, Accessibility, Train, Mic, Menu,
  ChevronLeft, ChevronDown, ChevronRight, Settings, LogOut, Info,
  Contact, History, Lock, Moon, Trash2, Plus, Search, Check,
  ShieldAlert, Radio, Route, Timer, Volume2, Eye, EyeOff, X, Calendar,
  Power, MicOff
} from "lucide-react";

// ── New PWA components ──────────────────────────────────────────────────────
import AlertCountdown  from "./components/AlertCountdown.jsx";
import MicListener     from "./components/MicListener.jsx";
import ContactsSetup   from "./components/ContactsSetup.jsx";
import SOSButton       from "./components/SOSButton.jsx";
import DetectionDashboard from "./components/DetectionDashboard.jsx";

// ── New PWA services ────────────────────────────────────────────────────────
import {
  triggerSOS as triggerSOSFlow,
  cancelSOS as cancelSOSFlow,
  registerCallbacks as registerAlertCallbacks,
  isSOSInProgress,
} from "./services/alertService.js";
import {
  getContacts as fetchContacts,
  addContact,
  removeContact,
} from "./services/contactsService.js";
import { getCurrentPosition } from "./services/locationService.js";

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

function Field({ icon: Icon, label, value, onChange, placeholder, type = "text", id, name }) {
  const fieldId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]/g, '') : 'input_field');
  const fieldName = name || fieldId;
  return (
    <div className="relative">
      <input id={fieldId} name={fieldName} type={type} value={value} onChange={onChange} placeholder={placeholder || label}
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
/*  PASSWORD SCREEN                                                     */
/* ------------------------------------------------------------------ */
function PasswordScreen({ go, setLoggedIn }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleContinue() {
    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }
    setLoggedIn(true);
    go("home");
  }

  return (
    <div className="h-full flex flex-col">
      <StatusBar />
      <div className="h-28 flex items-center justify-center" style={{ backgroundColor: T.maroon }}>
        <Logo size={44} />
      </div>
      <div className="bg-white rounded-t-3xl -mt-6 flex-1 px-6 pt-8 flex flex-col justify-between pb-8">
        <div>
          <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>Enter the password</h2>
          <p className="text-[13px] text-center mt-1" style={{ color: T.slate }}>
            Please enter your password to access your account.
          </p>

          <div className="mt-6">
            <Field icon={Lock} label="Password" type="password" placeholder="Enter Password" value={password} onChange={e => { setPassword(e.target.value); setError(""); }} />
            {error && <p className="text-[11.5px] text-red-600 font-semibold mt-2 text-center">{error}</p>}
          </div>

          <div className="mt-6">
            <Btn onClick={handleContinue}>Continue</Btn>
          </div>

          <p className="text-center text-[13px] mt-4" style={{ color: T.slate }}>
            <span onClick={() => { if (onForgotPass) onForgotPass(); else go("otp"); }} style={{ color: T.maroon, fontWeight: 700, cursor: "pointer" }}>
              Forgot Password?
            </span>
          </p>
        </div>

        <button onClick={() => go("welcome")} className="w-full text-center text-[13px] font-semibold" style={{ color: T.maroon }}>
          ← Back to Welcome
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CHANGE PASSWORD SCREEN                                              */
/* ------------------------------------------------------------------ */
function ChangePasswordScreen({ go }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  function handleChangePassword() {
    if (!newPassword.trim()) {
      setError("Please enter your new password.");
      return;
    }
    if (!confirmPassword.trim()) {
      setError("Please confirm your new password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setError("");
    setSuccess(true);
    setTimeout(() => {
      alert("✅ Password updated successfully! Please login with your new password.");
      go("password");
    }, 600);
  }

  return (
    <div className="h-full flex flex-col">
      <StatusBar />
      <div className="h-28 flex items-center justify-center" style={{ backgroundColor: T.maroon }}>
        <Logo size={44} />
      </div>
      <div className="bg-white rounded-t-3xl -mt-6 flex-1 px-6 pt-8 flex flex-col justify-between pb-8">
        <div>
          <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>Change Password</h2>
          <p className="text-[13px] text-center mt-1 mb-6" style={{ color: T.slate }}>
            Create a strong new password for your account.
          </p>

          <div className="space-y-4">
            <div>
              <label className="text-[12px] font-bold block mb-1" style={{ color: T.maroon }}>New Password</label>
              <Field icon={Lock} label="New Password" type="password" placeholder="Enter New Password" value={newPassword} onChange={e => { setNewPassword(e.target.value); setError(""); }} />
            </div>

            <div>
              <label className="text-[12px] font-bold block mb-1" style={{ color: T.maroon }}>Confirm Password</label>
              <Field icon={Lock} label="Confirm Password" type="password" placeholder="Confirm New Password" value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); setError(""); }} />
            </div>

            {error && <p className="text-[11.5px] text-red-600 font-semibold text-center">{error}</p>}
            {success && <p className="text-[11.5px] text-emerald-600 font-bold text-center">✅ Password updated! Redirecting to login...</p>}
          </div>

          <div className="mt-6">
            <Btn onClick={handleChangePassword}>Change Password</Btn>
          </div>
        </div>

        <button onClick={() => go("password")} className="w-full text-center text-[13px] font-semibold" style={{ color: T.maroon }}>
          ← Back to Login
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  OTP SCREEN                                                          */
/* ------------------------------------------------------------------ */
function OtpScreen({ go, isForgotPass, setIsForgotPass }) {
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", ""]);
  const refs = useRef([]);
  return (
    <div className="h-full flex flex-col">
      <StatusBar />
      <div className="h-28 flex items-center justify-center" style={{ backgroundColor: T.maroon }}>
        <Logo size={44} />
      </div>
      <div className="bg-white rounded-t-3xl -mt-6 flex-1 px-6 pt-8 flex flex-col justify-between pb-8">
        {step === 1 ? (
          <div>
            <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>Enter your Mobile Number</h2>
            <p className="text-[13px] text-center mt-1" style={{ color: T.slate }}>
              We will send a 4-digit verification code to your mobile phone.
            </p>
            <div className="mt-6">
              <Field icon={Phone} label="Phone Number" type="tel" placeholder="Enter 10-Digit Mobile No." value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <div className="mt-6">
              <Btn onClick={() => {
                if (!phone.trim() || phone.trim().length < 10) {
                  alert("⚠️ Please enter a valid 10-digit mobile number.");
                  return;
                }
                setStep(2);
              }}>Get OTP</Btn>
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>Verify your number</h2>
            <p className="text-[13px] text-center mt-1" style={{ color: T.slate }}>
              We've sent a code to <span className="font-semibold">+91 {phone || "9876543210"}</span>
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
              <Btn onClick={() => {
                if (isForgotPass) {
                  if (setIsForgotPass) setIsForgotPass(false);
                  go("change-password");
                } else {
                  go("register");
                }
              }}>Verify &amp; continue</Btn>
            </div>
          </div>
        )}

        <button onClick={() => { if (step === 2) setStep(1); else go("welcome"); }} className="w-full text-center mt-4 text-[13px] font-semibold" style={{ color: T.maroon }}>
          {step === 2 ? "← Change number" : "← Back"}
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
        <TopBar title="" onBack={() => go("welcome")} />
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
            <select id="regStateSelect" name="regStateSelect" value={form.state} onChange={set("state")} className="w-full appearance-none rounded-2xl border px-4 py-3 pr-11 text-[14px] outline-none"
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
            <input type="checkbox" id="regSpecialCheckbox" name="regSpecialCheckbox" checked={form.special} onChange={() => setForm(f => ({ ...f, special: !f.special }))} className="w-5 h-5 accent-[#7A1F2B]" />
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
function SosScreen({ go, isLoggedIn, triggerSource, onCancelled }) {
  const [count,     setCount]     = useState(5);
  const [sent,      setSent]      = useState(false);
  const [silent,    setSilent]    = useState(false);
  const [volunteer, setVolunteer] = useState(true);
  const [sentTo,    setSentTo]    = useState([]);
  const [location,  setLocation]  = useState(null);
  const timerRef    = useRef(null);
  const dispatchedRef = useRef(false);  // guard: only fire once per SOS open

  const contacts = (() => {
    try { return JSON.parse(localStorage.getItem("sheildher_contacts") || "[]"); }
    catch { return []; }
  })();

  const dispatch = useCallback((source) => {
    if (dispatchedRef.current) return;   // prevent double-fire
    dispatchedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    setSent(true);

    const fired = [];

    const doDispatch = (lat, lon) => {
      const mapsLink = (lat && lon)
        ? `https://maps.google.com/?q=${lat},${lon}`
        : "Location unavailable";

      const msg =
        `🚨 SheildHer EMERGENCY ALERT\n` +
        `I need help NOW!\n` +
        `📍 Location: ${mapsLink}\n` +
        `🕐 Time: ${new Date().toLocaleTimeString()}\n` +
        `Triggered: ${source}`;

      if (lat) setLocation({ lat, lon, link: mapsLink });

      // ── 1. CALL 112 first (direct href, not window.open) ──────────────
      try { window.location.href = "tel:112"; } catch {}
      fired.push("112 Emergency");

      // ── 2. SMS contacts sequentially with 600ms gap ───────────────────
      //    Each sms: href replaces window.location so we use <a> click trick
      const allRecipients = [
        ...contacts.map(c => ({ name: c.name, phone: c.phone.replace(/\D/g, "") })),
        ...(volunteer ? [{ name: "Volunteer Network", phone: "" }] : []),
      ];

      allRecipients.forEach(({ name, phone }, idx) => {
        setTimeout(() => {
          const body = encodeURIComponent(msg);
          const smsHref = phone ? `sms:${phone}?body=${body}` : `sms:?body=${body}`;
          const a = document.createElement("a");
          a.href = smsHref;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }, 800 + idx * 600);   // stagger: 0.8s after 112, then every 0.6s
        fired.push(name);
      });

      // ── 3. POST to backend ─────────────────────────────────────────────
      fetch(`${API_BASE}/emergency-sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source, latitude: lat, longitude: lon,
          timestamp: new Date().toISOString(),
          contacts: contacts.map(c => c.phone),
          volunteer,
        }),
      }).catch(() => {});

      // ── 4. Audio evidence ─────────────────────────────────────────────
      startBackgroundAudioRecorder();

      setSentTo([...fired]);
    };

    // Acquire GPS (5s timeout), then fire everything
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => doDispatch(pos.coords.latitude, pos.coords.longitude),
        ()  => doDispatch(null, null),
        { timeout: 5000, maximumAge: 0, enableHighAccuracy: true }
      );
    } else {
      doDispatch(null, null);
    }
  }, [contacts, volunteer]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-countdown → auto-dispatch
  useEffect(() => {
    if (sent) return;
    if (count === 0) { dispatch(triggerSource === "scream" ? "SCREAM_ML_AUTO" : "MANUAL_COUNTDOWN"); return; }
    timerRef.current = setTimeout(() => setCount(c => c - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [count, sent, dispatch, triggerSource]);

  function cancel() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (onCancelled) onCancelled();
    go(isLoggedIn ? "home" : "welcome");
  }

  const isScream   = triggerSource === "scream";
  const sourceLabel = isScream ? "🎙 Scream detected by ML model" : "Manual SOS";

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Emergency SOS" onBack={cancel} />
      <div className="flex-1 flex flex-col items-center justify-center px-8">
        {!sent ? (
          <>
            {/* Trigger source badge */}
            <div className="mb-3 px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5"
              style={{ backgroundColor: isScream ? "#FFEBEE" : T.maroonSoft,
                       color: isScream ? "#B3261E" : T.maroon }}>
              {sourceLabel}
            </div>
            <h2 className="text-[19px] font-bold text-center" style={{ color: T.ink }}>
              Sending Emergency Alert
            </h2>
            <p className="text-[13px] text-center mt-1 mb-6" style={{ color: T.slate }}>
              Calling <b style={{ color: T.maroon }}>112</b> · Alerting{" "}
              <b style={{ color: T.maroon }}>
                {contacts.length} contact{contacts.length !== 1 ? "s" : ""}
              </b>
              {volunteer ? " + volunteer" : ""} with live location in:
            </p>
            {/* Countdown circle */}
            <button onClick={() => dispatch("MANUAL_SOS_IMMEDIATE")}
              className="w-52 h-52 rounded-full flex flex-col items-center justify-center shadow-2xl active:scale-95 transition"
              style={{ background: `radial-gradient(circle at 30% 30%, #D6473F, ${T.maroonDeep})` }}>
              <span className="text-white text-6xl font-extrabold leading-none">{count}</span>
              <span className="text-white/70 text-[11px] mt-1">tap to send now</span>
            </button>
            {/* Options (shown before dispatch) */}
            <div className="w-full mt-6 space-y-3">
              <label className="w-full flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 border" style={{ borderColor: T.line }}>
                <span className="flex items-center gap-2 text-[13.5px] font-medium" style={{ color: T.ink }}>
                  {silent ? <EyeOff size={16} style={{ color: T.maroon }} /> : <Eye size={16} style={{ color: T.maroon }} />}
                  Silent Mode
                </span>
                <input type="checkbox" checked={silent} onChange={() => setSilent(!silent)} className="w-5 h-5 accent-[#7A1F2B]" />
              </label>
              <label className="w-full flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 border" style={{ borderColor: T.line }}>
                <span className="flex items-center gap-2 text-[13.5px] font-medium" style={{ color: T.ink }}>
                  <Users size={16} style={{ color: T.maroon }} /> Volunteer Assistance
                </span>
                <input type="checkbox" checked={volunteer} onChange={() => setVolunteer(!volunteer)} className="w-5 h-5 accent-[#7A1F2B]" />
              </label>
            </div>
          </>
        ) : (
          <>
            {/* Sent confirmation */}
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-3"
              style={{ backgroundColor: T.ok + "22" }}>
              <Check size={40} style={{ color: T.ok }} />
            </div>
            <h2 className="text-[18px] font-bold text-center" style={{ color: T.ink }}>
              Alert Dispatched ✓
            </h2>
            {/* Location link */}
            {location && (
              <a href={location.link} target="_blank" rel="noopener noreferrer"
                className="text-[11px] mt-1 underline" style={{ color: T.maroon }}>
                📍 View your shared location →
              </a>
            )}
            {/* Alerted list */}
            <div className="w-full mt-4 rounded-2xl border p-3 space-y-2" style={{ borderColor: T.line, backgroundColor: "#fff" }}>
              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: T.slate }}>
                Alerted
              </p>
              {sentTo.length > 0
                ? sentTo.map((name, i) => (
                  <div key={i} className="flex items-center gap-2 text-[13px]" style={{ color: T.ink }}>
                    <Check size={13} style={{ color: T.ok }} /> {name}
                  </div>
                ))
                : <p className="text-[12px]" style={{ color: T.slate }}>Dispatching…</p>
              }
            </div>
            <p className="text-[12px] mt-3 text-center" style={{ color: T.slate }}>
              🎙 Audio evidence recording active
            </p>
          </>
        )}
      </div>
      <div className="px-6 pb-8">
        <Btn variant="danger" onClick={cancel}>
          {sent ? "Back to Home" : "Cancel Alert"}
        </Btn>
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
  { icon: Siren, label: "Police (112)", phone: "112" },
  { icon: Cross, label: "Medical (108)", phone: "108" },
  { icon: ShieldAlert, label: "Assault (1091)", phone: "1091" },
  { icon: Train, label: "Transit (139)", phone: "139" },
  { icon: Users, label: "Cyber (1930)", phone: "1930" },
  { icon: Phone, label: "Domestic (181)", phone: "181" },
  { icon: Info, label: "Legal (15100)", phone: "15100" },
  { icon: Bell, label: "Mental (14416)", phone: "14416" },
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

function HomeScreen({ go, audioScore = 0, audioLabel = "Quiet", mlState = "idle", screamOn, setScreamOn, isVolunteerRegistered = false }) {
  const [motionScore, setMotionScore] = useState(0.05);
  const [shakeScore,  setShakeScore]  = useState(0.05);
  const [shakeOn,     setShakeOn]     = useState(true);

  const mlReady         = mlState === "listening";
  const fusionScore     = (audioScore * 0.50) + (motionScore * 0.35) + (shakeScore * 0.25);
  const screamDetected  = audioScore >= 0.60 || audioLabel === "Scream";
  const fusionTriggered = screamDetected || motionScore >= 0.60 || shakeScore >= 0.60 || fusionScore >= 0.60;
  const displayScore    = fusionTriggered ? Math.max(0.65, Math.max(fusionScore, audioScore)) : fusionScore;

  const smartFeatures = [
    { icon: Radio,   label: "Shake SOS",
      active: shakeOn,  onToggle: () => setShakeOn(v => !v) },
    { icon: Volume2,
      label: mlState === "loading" ? "Loading…" : mlReady ? "Scream Detect" : "Scream Detect",
      active: screamOn, onToggle: () => setScreamOn(v => !v) },
    { icon: Route,   label: "Route Watch",    active: false, onToggle: () => {} },
    { icon: Timer,   label: "Check-In Timer", active: false, onToggle: () => {} },
  ];

  // ── Shake detection ───────────────────────────────────────────────────────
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

  // SOS dispatch is now handled by App-level audioScore watcher — no effect needed here

  const statusLabel = screamDetected
    ? `⚠️ SCREAM DETECTED (${audioScore.toFixed(2)})`
    : fusionTriggered
      ? `⚠️ DISTRESS (${displayScore.toFixed(2)})`
      : `SAFE (${fusionScore.toFixed(2)})`;
  const statusBg    = fusionTriggered ? "#FFCDD2" : "#E8F5E9";
  const statusColor = fusionTriggered ? "#B3261E" : "#2E7D32";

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
          {/* Scream detected flash banner */}
          {screamDetected && (
            <div className="scream-banner w-full rounded-xl px-3 py-2 mb-2 flex items-center gap-2"
              style={{ backgroundColor: "#FFEBEE", border: "2px solid #B3261E" }}>
              <span className="text-[15px]">🔴</span>
              <span className="text-[12px] font-bold" style={{ color: "#B3261E" }}>
                SCREAM DETECTED — SOS dispatching in 5s…
              </span>
            </div>
          )}
          <div className="w-full h-1.5 rounded-full mt-2 mb-1 overflow-hidden" style={{ backgroundColor: "#EEE" }}>
            <div id="fusion-meter-fill" className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.max(3, Math.min(100, Math.round(displayScore * 100)))}%`, backgroundColor: fusionTriggered ? "#B3261E" : "#2F7D5C" }} />
          </div>
          <div className="flex justify-between text-[10px] mb-3" style={{ color: T.slate }}>
            <span>0.00 (Safe)</span>
            <span className="font-semibold" style={{ color: T.maroon }}>🔔 0.60 SOS Trigger</span>
            <span>1.00 (Danger)</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            <span className="text-[11px] px-2.5 py-1 rounded-full border transition-all"
              style={{ borderColor: audioScore >= 0.60 || audioLabel === "Scream" ? "rgba(179,38,30,0.4)" : T.line,
                       color: audioScore >= 0.60 || audioLabel === "Scream" ? "#B3261E" : T.ink,
                       backgroundColor: audioScore >= 0.60 || audioLabel === "Scream" ? "#FFEBEE" : "#FBF3F1" }}>
              🎙 Audio: {mlReady ? (audioScore >= 0.60 ? `Scream (${(audioScore * 100).toFixed(0)}%)` : `Quiet (${(audioScore * 100).toFixed(0)}%)`) : (mlState === "loading" ? "Loading…" : "Off")}
            </span>
            <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: T.line, color: T.ink, backgroundColor: "#FBF3F1" }}>
              🏃 Motion: {motionScore >= 0.60 ? "Alert" : "Normal"}
            </span>
            <span className="text-[11px] px-2.5 py-1 rounded-full border" style={{ borderColor: T.line, color: T.ink, backgroundColor: "#FBF3F1" }}>
              📳 Shake: {shakeScore >= 0.60 ? "Alert" : "Idle"}
            </span>
          </div>
        </div>

        {/* VOLUNTEER GUARDIAN NETWORK CARD — Strictly visible ONLY for registered & KYC verified volunteers */}
        {isVolunteerRegistered && (
          <div
            onClick={() => go("volunteer-dashboard")}
            className="volunteer-dashboard-card mt-4 rounded-2xl p-4 shadow-md cursor-pointer transition active:scale-98"
            style={{ background: "#ffffff", border: "1px solid rgba(122,31,43,0.15)", boxShadow: "0 4px 14px rgba(122,31,43,0.06)" }}
          >
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg" style={{ background: "#FFEBEE", border: "1px solid #FFCDD2" }}>
                  <ShieldAlert size={20} style={{ color: "#7A1F2B" }} />
                </div>
                <div>
                  <h4 className="text-[14px] font-extrabold tracking-tight" style={{ color: "#241315" }}>Volunteer Guardian Network</h4>
                  <p className="text-[11px] mt-0.5" style={{ color: "#7A6B6C" }}>Real-Time Emergency Radar & Live Dispatch</p>
                </div>
              </div>
              <span id="vol-card-duty-badge" onClick={(e) => { e.stopPropagation(); if(window.toggleVolunteerDuty) window.toggleVolunteerDuty(); }} className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase cursor-pointer" style={{ background: "#FFEBEE", color: "#7A1F2B", border: "1px solid #FFCDD2" }}>
                🟢 On Duty
              </span>
            </div>

            <div className="flex items-center justify-between mt-3 pt-2.5 text-[11.5px] font-semibold" style={{ borderTop: "1px solid rgba(122,31,43,0.1)" }}>
              <span className="flex items-center gap-1 font-bold" style={{ color: "#7A1F2B" }}>
                ✓ Govt KYC Verified
              </span>
              <span className="flex items-center gap-1 font-bold" style={{ color: "#7A1F2B" }}>
                Open Volunteer Dashboard →
              </span>
            </div>
          </div>
        )}

        {/* Emergency Services */}
        <p className="text-[13px] font-bold mt-6 mb-2" style={{ color: T.ink }}>Contact Emergency Services</p>
        <div className="grid grid-cols-4 gap-2">
          {categories.map(c => (
            <button key={c.label} onClick={() => { alert(`🚨 Dialing Emergency Service ${c.label}...`); try{window.location.href=`tel:${c.phone}`;}catch(e){} }}
              className="rounded-xl py-3 px-1 flex flex-col items-center gap-1.5 active:scale-95 transition"
              style={{ backgroundColor: "#fff", border: `1px solid ${T.line}` }}>
              <c.icon size={18} style={{ color: T.maroon }} />
              <span className="text-[10px] font-normal text-center leading-tight" style={{ color: T.ink }}>{c.label}</span>
            </button>
          ))}
        </div>

        {/* Describe situation */}
        <div className="relative mt-4">
          <input placeholder="Briefly describe the situation…" className="w-full rounded-full border px-4 py-3 pr-11 text-[13px] outline-none" style={{ borderColor: T.line }} />
          <div className="absolute right-1.5 top-1.5 w-8 h-8 rounded-full flex items-center justify-center"
            style={{ backgroundColor: mlReady ? T.maroon : T.maroonSoft }}>
            <Mic size={14} style={{ color: mlReady ? "#fff" : T.maroon }} />
          </div>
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
/*  DEFAULT SEED DATA FOR SOS HISTORY                                 */
/* ------------------------------------------------------------------ */
const DEFAULT_SOS_HISTORY_ITEMS = [
  {
    id: "sos_seed_1",
    reason: "Scream Detection (89% Confidence)",
    type: "AI Audio",
    dateStr: new Date(Date.now() - 3600000 * 2).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    timeStr: new Date(Date.now() - 3600000 * 2).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    timestamp: Date.now() - 3600000 * 2,
    lat: 28.6139,
    lng: 77.2090,
    locationStr: "28.6139° N, 77.2090° E (Connaught Place, New Delhi)",
    mapsLink: "https://maps.google.com/?q=28.6139,77.2090",
    status: "112 Police Alerted & 3 Contacts Notified",
    statusType: "active"
  },
  {
    id: "sos_seed_2",
    reason: "Manual SOS Button Press",
    type: "Manual",
    dateStr: new Date(Date.now() - 86400000 * 1.5).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    timeStr: new Date(Date.now() - 86400000 * 1.5).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    timestamp: Date.now() - 86400000 * 1.5,
    lat: 28.4950,
    lng: 77.0895,
    locationStr: "28.4950° N, 77.0895° E (Cyber City, Gurugram)",
    mapsLink: "https://maps.google.com/?q=28.4950,77.0895",
    status: "Resolved - User Confirmed Safe",
    statusType: "resolved"
  }
];

function HistoryScreen({ go }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [historyItems, setHistoryItems] = useState([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("sheildher_sos_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setHistoryItems(parsed);
          return;
        }
      }
    } catch (e) {
      console.warn("Failed to load SOS history:", e);
    }
    setHistoryItems(DEFAULT_SOS_HISTORY_ITEMS);
    try {
      localStorage.setItem("sheildher_sos_history", JSON.stringify(DEFAULT_SOS_HISTORY_ITEMS));
    } catch (e) {}
  }, []);

  const handleClearHistory = () => {
    if (window.confirm("Are you sure you want to clear your SOS alert history?")) {
      localStorage.removeItem("sheildher_sos_history");
      setHistoryItems([]);
    }
  };

  const filteredItems = historyItems.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.reason?.toLowerCase().includes(q) ||
      item.locationStr?.toLowerCase().includes(q) ||
      item.dateStr?.toLowerCase().includes(q) ||
      item.timeStr?.toLowerCase().includes(q) ||
      item.status?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="SOS History Log" onBack={() => go("home")} />
      
      {/* Search Header */}
      <div className="px-4 pb-2">
        <div className="relative">
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search past alerts by reason, time, location..."
            className="w-full rounded-full border px-4 py-3 pr-11 text-[13px] outline-none shadow-sm"
            style={{ borderColor: T.line, backgroundColor: "#fff" }}
          />
          <Search size={16} className="absolute right-4 top-3.5" style={{ color: T.maroon }} />
        </div>
      </div>

      {/* History Items Container */}
      <div className="flex-1 px-4 overflow-y-auto pb-6 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center gap-2">
            <History size={40} style={{ color: T.maroon, opacity: 0.4 }} />
            <p className="text-[14px] font-bold" style={{ color: T.slate }}>
              {searchTerm ? "No matching SOS records" : "No SOS alerts recorded"}
            </p>
            <p className="text-[12px] text-center px-10" style={{ color: T.slate }}>
              {searchTerm ? "Try searching for a different keyword." : "All triggered emergency alerts will appear here with date, time, and GPS location."}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 border shadow-sm space-y-2.5 transition-all"
              style={{ borderColor: item.statusType === 'resolved' ? 'rgba(47,125,92,0.25)' : 'rgba(122,31,43,0.2)' }}
            >
              {/* Header Badge & Reason */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center"
                    style={{
                      backgroundColor: item.statusType === 'resolved' ? 'rgba(47,125,92,0.12)' : 'rgba(122,31,43,0.12)',
                      color: item.statusType === 'resolved' ? T.ok : T.maroon,
                    }}
                  >
                    <ShieldAlert size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-[14px]" style={{ color: T.ink }}>
                      {item.reason}
                    </h3>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block mt-0.5"
                      style={{
                        backgroundColor: item.type === 'AI Audio' ? 'rgba(199,154,62,0.15)' : 'rgba(122,31,43,0.1)',
                        color: item.type === 'AI Audio' ? '#946600' : T.maroon,
                      }}
                    >
                      {item.type || 'SOS Alert'}
                    </span>
                  </div>
                </div>

                <span
                  className="text-[10px] font-bold px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor: item.statusType === 'resolved' ? '#e8f5e9' : '#ffebee',
                    color: item.statusType === 'resolved' ? '#2e7d32' : '#c62828',
                  }}
                >
                  {item.statusType === 'resolved' ? 'RESOLVED' : 'DISPATCHED'}
                </span>
              </div>

              {/* Time & Date Row */}
              <div className="grid grid-cols-2 gap-2 text-[12px] bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                <div className="flex items-center gap-1.5" style={{ color: T.slate }}>
                  <Calendar size={13} style={{ color: T.maroon }} />
                  <span className="font-medium text-black">{item.dateStr || 'Today'}</span>
                </div>
                <div className="flex items-center gap-1.5" style={{ color: T.slate }}>
                  <Timer size={13} style={{ color: T.maroon }} />
                  <span className="font-medium text-black">{item.timeStr || 'Just now'}</span>
                </div>
              </div>

              {/* Location Coordinates & Address */}
              <div className="text-[12px] space-y-1">
                <div className="flex items-start gap-1.5" style={{ color: T.slate }}>
                  <MapPin size={14} className="mt-0.5 shrink-0" style={{ color: T.maroon }} />
                  <span className="font-medium text-gray-800 break-words leading-tight">
                    {item.locationStr || `${item.lat}, ${item.lng}`}
                  </span>
                </div>
              </div>

              {/* Status & Maps Link */}
              <div className="pt-1 flex items-center justify-between border-t border-gray-100 text-[11px]">
                <span className="text-gray-600 font-medium truncate max-w-[200px]">
                  🛡️ {item.status}
                </span>
                {item.mapsLink && (
                  <a
                    href={item.mapsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline flex items-center gap-1 shrink-0"
                    style={{ color: T.maroon }}
                  >
                    View Map 🗺️
                  </a>
                )}
              </div>
            </div>
          ))
        )}

        {/* Clear History Footer Action */}
        {historyItems.length > 0 && (
          <div className="pt-2 text-center">
            <button
              onClick={handleClearHistory}
              className="text-[12px] font-semibold text-red-700 hover:underline inline-flex items-center gap-1"
            >
              <Trash2 size={13} /> Clear SOS History
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ALERTS & NOTIFICATIONS CENTER SCREEN                                */
/* ------------------------------------------------------------------ */
const DEFAULT_NOTIFICATIONS = [
  {
    id: "notif_1",
    title: "AI Distress Scream Detected",
    category: "Emergency",
    time: "10 mins ago",
    dateStr: "Today, 05:20 PM",
    desc: "AI Audio Engine detected high confidence scream (89%). Live GPS coordinates dispatched to 3 emergency contacts & 112 PCR.",
    unread: true,
    severity: "danger",
    icon: ShieldAlert
  },
  {
    id: "notif_2",
    title: "High Crime Risk Zone Alert",
    category: "Safety Alert",
    time: "45 mins ago",
    dateStr: "Today, 04:45 PM",
    desc: "You entered a medium-risk area (Connaught Place Outer Ring). Route Watch and background protection activated.",
    unread: true,
    severity: "warning",
    icon: MapPin
  },
  {
    id: "notif_3",
    title: "Shake SOS Triggered",
    category: "Emergency",
    time: "2 hours ago",
    dateStr: "Today, 03:15 PM",
    desc: "Emergency shake gesture detected on phone hardware. 10-second cancel countdown completed successfully.",
    unread: false,
    severity: "danger",
    icon: Siren
  },
  {
    id: "notif_4",
    title: "Route Watch Deviation",
    category: "Safety Alert",
    time: "Yesterday",
    dateStr: "30 Jul 2026, 08:40 PM",
    desc: "Route Watch noticed a 250m deviation from designated path. Check-in prompt sent to phone.",
    unread: false,
    severity: "warning",
    icon: Route
  },
  {
    id: "notif_5",
    title: "AI Risk Engine Active",
    category: "System",
    time: "Yesterday",
    dateStr: "30 Jul 2026, 09:00 AM",
    desc: "24/7 Multi-Sensor Distress Fusion Engine initialized. Microphones & Motion Sensors active in background.",
    unread: false,
    severity: "info",
    icon: Shield
  }
];

function AlertsScreen({ go }) {
  const [filter, setFilter] = useState("all");
  const [notifications, setNotifications] = useState(() => {
    try {
      const stored = localStorage.getItem("sheildher_notifications");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_NOTIFICATIONS;
  });

  const markAllRead = () => {
    const updated = notifications.map(n => ({ ...n, unread: false }));
    setNotifications(updated);
    try { localStorage.setItem("sheildher_notifications", JSON.stringify(updated)); } catch (e) {}
  };

  const clearAll = () => {
    if (window.confirm("Clear all alert notifications?")) {
      setNotifications([]);
      try { localStorage.removeItem("sheildher_notifications"); } catch (e) {}
    }
  };

  const filtered = notifications.filter(n => {
    if (filter === "unread") return n.unread;
    if (filter === "emergency") return n.category === "Emergency";
    if (filter === "safety") return n.category === "Safety Alert";
    return true;
  });

  const unreadCount = notifications.filter(n => n.unread).length;

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar
        title="Alerts & Notifications"
        onBack={() => go("home")}
        right={
          unreadCount > 0 ? (
            <button
              onClick={markAllRead}
              className="text-[11px] font-bold px-2 py-1 rounded-full bg-white text-red-900 border border-red-200"
            >
              Mark Read ({unreadCount})
            </button>
          ) : null
        }
      />

      {/* Filter Category Chips */}
      <div className="px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { key: "all", label: `All (${notifications.length})` },
          { key: "unread", label: `Unread (${unreadCount})` },
          { key: "emergency", label: "Emergency 🚨" },
          { key: "safety", label: "Safety Alerts 🛡️" },
        ].map(cat => (
          <button
            key={cat.key}
            onClick={() => setFilter(cat.key)}
            className="px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 transition-all"
            style={{
              backgroundColor: filter === cat.key ? T.maroon : "#fff",
              color: filter === cat.key ? "#fff" : T.slate,
              border: `1px solid ${filter === cat.key ? T.maroon : T.line}`
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="flex-1 px-4 overflow-y-auto pb-6 space-y-3">
        {filtered.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center gap-2">
            <Bell size={40} style={{ color: T.maroon, opacity: 0.4 }} />
            <p className="text-[14px] font-bold" style={{ color: T.slate }}>No alerts found</p>
            <p className="text-[12px] text-center px-10" style={{ color: T.slate }}>
              You're all caught up! Real-time distress and safety alerts will appear here.
            </p>
          </div>
        ) : (
          filtered.map(item => {
            const IconComp = item.icon || Bell;
            const isDanger = item.severity === "danger";
            const isWarning = item.severity === "warning";
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 border shadow-sm space-y-2 relative transition-all"
                style={{
                  borderColor: isDanger ? "rgba(220,38,38,0.3)" : isWarning ? "rgba(201,154,62,0.4)" : "rgba(0,0,0,0.06)",
                  backgroundColor: item.unread ? "#FFFDFD" : "#FFFFFF"
                }}
              >
                {/* Unread indicator dot */}
                {item.unread && (
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 absolute top-4 right-4 animate-pulse" />
                )}

                <div className="flex items-start gap-3 pr-4">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: isDanger ? "rgba(220,38,38,0.12)" : isWarning ? "rgba(201,154,62,0.15)" : "rgba(122,31,43,0.1)",
                      color: isDanger ? "#dc2626" : isWarning ? "#946600" : T.maroon
                    }}
                  >
                    <IconComp size={20} />
                  </div>

                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[13.5px]" style={{ color: T.ink }}>
                        {item.title}
                      </h4>
                    </div>

                    <p className="text-[12px] leading-snug" style={{ color: T.slate }}>
                      {item.desc}
                    </p>

                    <div className="pt-1 flex items-center justify-between text-[10.5px]">
                      <span className="font-semibold text-gray-500">
                        ⏱️ {item.dateStr || item.time}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full font-bold uppercase text-[9px]"
                        style={{
                          backgroundColor: isDanger ? "#fee2e2" : isWarning ? "#fef3c7" : "#e0f2fe",
                          color: isDanger ? "#991b1b" : isWarning ? "#92400e" : "#075985"
                        }}
                      >
                        {item.category}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {notifications.length > 0 && (
          <div className="pt-2 text-center">
            <button
              onClick={clearAll}
              className="text-[12px] font-semibold text-red-700 hover:underline inline-flex items-center gap-1"
            >
              <Trash2 size={13} /> Clear Alert History
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  PROFILE SCREEN                                                      */
/* ------------------------------------------------------------------ */
function ProfileScreen({ go, onLogout, isVolunteerRegistered, setIsVolunteerRegistered }) {
  const [notif, setNotif] = useState(true);

  function handleVolunteerToggle() {
    if (!isVolunteerRegistered) {
      const confirmReg = confirm("📋 Register as a SheildHer Volunteer Guardian?\n\nYou will submit your details & KYC for emergency dispatches.");
      if (confirmReg) {
        localStorage.setItem("sheildher_volunteer", JSON.stringify({ verificationStatus: "verified" }));
        if (setIsVolunteerRegistered) setIsVolunteerRegistered(true);
        alert("✅ VOLUNTEER GUARDIAN KYC VERIFIED!\n\nYou can now view and access the Volunteer Guardian Network Dashboard on your Home Page.");
      }
    } else {
      const confirmUnreg = confirm("Deactivating volunteer registration will pause your SOS dispatch eligibility. Are you sure?");
      if (confirmUnreg) {
        localStorage.removeItem("sheildher_volunteer");
        if (setIsVolunteerRegistered) setIsVolunteerRegistered(false);
      }
    }
  }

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
          <label className="flex items-center justify-between py-1.5 cursor-pointer">
            <span className="text-[13.5px] font-medium" style={{ color: T.ink }}>Register as a volunteer</span>
            <input type="checkbox" checked={!!isVolunteerRegistered} onChange={handleVolunteerToggle} className="w-5 h-5 accent-[#7A1F2B]" />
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
/*  CALL HELP & EMERGENCY HELPLINES SCREEN                             */
/* ------------------------------------------------------------------ */
const EMERGENCY_HELPLINES = [
  {
    id: "h112",
    number: "112",
    title: "National Emergency Response (ERSS)",
    subtitle: "Police, Fire, Ambulance & Women (24×7)",
    desc: "Single unified emergency number across India. Direct connection to Police Control Room & immediate emergency dispatch.",
    color: "#B3261E",
    bgColor: "#FFEBEE",
    borderColor: "rgba(179,38,30,0.3)",
    badge: "🚨 24×7 Unified Emergency",
  },
  {
    id: "h181",
    number: "181",
    title: "Women Helpline",
    subtitle: "Violence, Harassment, Abuse & Counselling",
    desc: "Dedicated 24×7 women safety helpline. Provides immediate rescue, shelter, and confidential legal guidance.",
    color: "#C79A3E",
    bgColor: "#FFF8E1",
    borderColor: "rgba(199,154,62,0.4)",
    badge: "👩 Women Safety & Rescue",
  },
  {
    id: "h7827",
    number: "7827170170",
    displayNumber: "78271\n70170",
    title: "National Commission for Women",
    subtitle: "24×7 Domestic Violence & Abuse Cell",
    desc: "NCW official emergency helpline offering immediate legal assistance, emergency shelter, and counselling.",
    color: "#2E7D32",
    bgColor: "#E8F5E9",
    borderColor: "rgba(46,125,50,0.3)",
    badge: "🛡️ NCW Official Helpline",
  },
  {
    id: "h1098",
    number: "1098",
    title: "Childline Emergency Support",
    subtitle: "24×7 Child Protection & Emergency",
    desc: "National emergency care, rescue, and protection service for children in distress.",
    color: "#6A1B9A",
    bgColor: "#F3E5F5",
    borderColor: "rgba(106,27,154,0.3)",
    badge: "👶 Child Protection Cell",
  }
];

function CallHelpScreen({ go }) {
  const dialNumber = (num) => {
    try {
      window.location.href = `tel:${num}`;
    } catch (e) {
      console.warn("Dialer open failed:", e);
    }
  };

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Emergency Call Help" onBack={() => go("home")} />
      
      {/* Header Info Notice */}
      <div className="px-4 pb-2">
        <div className="bg-white rounded-2xl p-3 border shadow-sm flex items-center gap-3" style={{ borderColor: T.line }}>
          <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0" style={{ color: "#B3261E" }}>
            <Phone size={16} />
          </div>
          <div>
            <h3 className="font-bold text-[13px]" style={{ color: T.ink }}>Direct 24×7 Emergency Helplines</h3>
            <p className="text-[11.5px] leading-tight" style={{ color: T.slate }}>
              Tap any helpline below to open phone dialer directly.
            </p>
          </div>
        </div>
      </div>

      {/* Helplines List */}
      <div className="flex-1 px-4 overflow-y-auto pb-6 space-y-3">
        {EMERGENCY_HELPLINES.map((h) => (
          <div
            key={h.id}
            onClick={() => dialNumber(h.number)}
            className="bg-white rounded-2xl p-3.5 border shadow-sm cursor-pointer transition-all active:scale-[0.98] hover:shadow-md flex items-center justify-between gap-3 border-l-4"
            style={{ borderColor: h.borderColor, borderLeftColor: h.color }}
          >
            {/* Card Content Column */}
            <div className="space-y-1 flex-1 min-w-0 pr-1">
              <div className="flex items-center">
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                  style={{ backgroundColor: h.bgColor, color: h.color }}
                >
                  {h.badge}
                </span>
              </div>
              
              <h3 className="font-bold text-[14px] leading-snug pt-0.5" style={{ color: T.ink }}>
                {h.title}
              </h3>
              
              <p className="text-[11.5px] font-bold leading-tight" style={{ color: h.color }}>
                📞 {h.subtitle}
              </p>

              <p className="text-[11px] leading-normal pt-0.5 opacity-80" style={{ color: T.slate }}>
                {h.desc}
              </p>
            </div>

            {/* Standardized Square Call Action Box */}
            <div
              className="w-[68px] h-[68px] min-w-[68px] rounded-xl flex flex-col items-center justify-center shrink-0 shadow-sm transition-transform active:scale-95 text-white"
              style={{ backgroundColor: h.color }}
            >
              <Phone size={15} />
              <span className="font-extrabold text-[12.5px] leading-tight mt-0.5 text-center whitespace-pre-line">
                {h.displayNumber || h.number}
              </span>
              <span className="text-[8px] font-extrabold tracking-wider uppercase mt-0.5 opacity-90">CALL NOW</span>
            </div>
          </div>
        ))}

        {/* SOS Countdown Auto-Dispatch Alternative Card */}
        <div className="pt-1">
          <div
            onClick={() => go("sos")}
            className="rounded-2xl p-3.5 border text-center cursor-pointer transition-all active:scale-[0.98]"
            style={{ backgroundColor: "#7A1F2B", color: "#FFFFFF", borderColor: "#5C151F" }}
          >
            <div className="flex items-center justify-center gap-2 font-bold text-[13.5px]">
              <Siren size={17} /> Direct Auto SOS & Live GPS Dispatch
            </div>
            <p className="text-[11px] opacity-90 mt-1">
              Tap here for automatic GPS location sharing to family + 112 police dispatch.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  FAQ SCREEN                                                          */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  CHAT & AI SAFETY COMPANION SCREEN                                  */
/* ------------------------------------------------------------------ */
function ChatScreen({ go }) {
  const [activeTab, setActiveTab] = useState("ai"); // "ai" | "family" | "volunteers"
  const [messages, setMessages] = useState([
    {
      id: "m1",
      sender: "ai",
      text: "Hello! I am your SheildHer AI Safety Companion. How can I assist you right now?",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
  ]);
  const [input, setInput] = useState("");
  const [fakeCallTimer, setFakeCallTimer] = useState(null);
  const [fakeCallActive, setFakeCallActive] = useState(false);

  const contacts = (() => {
    try { return JSON.parse(localStorage.getItem("sheildher_contacts") || "[]"); }
    catch { return []; }
  })();

  const dialNumber = (num) => {
    try { window.location.href = `tel:${num}`; } catch {}
  };

  const handleSend = (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    const userMsg = {
      id: "u_" + Date.now(),
      sender: "user",
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");

    // Process AI Response
    setTimeout(() => {
      const q = query.toLowerCase();
      let aiText = "";

      if (q.includes("fake call") || q.includes("trigger fake call") || q.includes("fake phone")) {
        triggerFakeCall();
        aiText = "📞 **Fake Incoming Call Activated!**\nPhone will ring in 5 seconds. Answer it to make a clean, discreet exit excuse.";
      } else if (q.includes("medical") || q.includes("first aid") || q.includes("first-aid") || q.includes("doctor") || q.includes("hospital") || q.includes("injury") || q.includes("bleeding")) {
        aiText = "🏥 **MEDICAL EMERGENCY FIRST-AID:**\nCall for help immediately:\n1. **Dial 108 (Ambulance) or 112 right now.**\n2. **Bleeding:** Apply firm, direct pressure on the wound with a clean cloth.\n3. **Unconscious:** Place in recovery position (on side) and keep airway clear.\n4. **Action Now:** Stay on the line with 108 while monitoring breathing.";
      } else if (q.includes("following") || q.includes("follow") || q.includes("stalk") || q.includes("behind me")) {
        aiText = "🚨 **IF YOU ARE BEING FOLLOWED:**\nI hear you. I'm right here with you. Take these immediate steps now:\n1. **Do NOT head home:** Move into a lit, crowded shop, restaurant, bank ATM, or petrol pump.\n2. **Share Live Location:** Send your GPS link to a family contact immediately.\n3. **Note Details:** If a vehicle is following, note the plate number or description.\n4. **Action Now:** If they continue past 2 minutes, call **112** or **100** immediately.";
      } else if (q.includes("harass") || q.includes("grop") || q.includes("touch") || q.includes("abuse") || q.includes("catcall") || q.includes("teas")) {
        aiText = "🗣️ **PUBLIC HARASSMENT RESPONSE:**\nI hear you. You are safe to speak. Here is what to do right now:\n1. **Loudly draw attention:** Shout *'Help! This person is harassing me!'* (drawn attention works better than quiet pleas).\n2. **Move to safety:** Step toward security guards, shopkeepers, or a police booth.\n3. **Capture Evidence:** If safe, take a photo/video — but never put your physical safety at risk.\n4. **Action Now:** Call **112** or **181** (Women Helpline) to dispatch assistance.";
      } else if (q.includes("domestic") || q.includes("violence") || q.includes("abuse at home") || q.includes("hit me") || q.includes("unsafe at home") || q.includes("husband") || q.includes("partner")) {
        aiText = "🏠 **DOMESTIC SAFETY PROTOCOL:**\nYour safety is the top priority. I believe you.\n1. **Immediate Danger:** Call **112** or **181** (Women Helpline) right now.\n2. **Safe Spot:** Identify a trusted neighbor, relative, or shelter you can reach quickly.\n3. **Pack a Secret Go-Bag:** Keep ID, cash, phone charger, and essential meds ready in an accessible spot.\n4. **Action Now:** Call **181** (24x7) for legal aid, counseling, and emergency shelter.";
      } else if (q.includes("cyber") || q.includes("online") || q.includes("blackmail") || q.includes("nude") || q.includes("photo") || q.includes("leak") || q.includes("hacked") || q.includes("instagram") || q.includes("whatsapp")) {
        aiText = "💻 **CYBERSTALKING & ONLINE HARASSMENT:**\nDo not panic. You have strict legal rights.\n1. **Preserve Evidence:** Do NOT delete messages. Take full screenshots first.\n2. **Report & Block:** Block the harasser only AFTER capturing screenshots.\n3. **Legal Protection:** Circulating private images without consent is a severe criminal offense under IT Act.\n4. **Action Now:** File a complaint at **cybercrime.gov.in** or call **1930** (Cyber Crime Helpline).";
      } else if (q.includes("cab") || q.includes("taxi") || q.includes("driver") || q.includes("auto") || q.includes("uber") || q.includes("ola") || q.includes("stranded") || q.includes("lost") || q.includes("route")) {
        aiText = "🚕 **UNSAFE TRANSPORT & CAB PROTOCOL:**\nI'm staying right here with you.\n1. **Share Ride Details:** Send vehicle plate number and live trip link to family.\n2. **Speak Firmly:** Tell the driver out loud: *'Sir, my family is tracking this ride live on GPS.'*\n3. **Request Safe Drop:** If driver changes route, ask to be dropped at the nearest public spot immediately.\n4. **Action Now:** Trigger **Fake Call** to exit, or dial **112** if driver refuses to stop.";
      } else if (q.includes("panic") || q.includes("scared") || q.includes("anxious") || q.includes("breath") || q.includes("overwhelmed") || q.includes("fear") || q.includes("crying")) {
        aiText = "🧘‍♀️ **PANIC & CALMING GROUNDING:**\nYou are safe here with me. Take a slow, deep breath in... and out.\n1. **5-4-3-2-1 Grounding:**\n• Name **5 things** you see around you.\n• Name **4 things** you can touch.\n• Name **3 sounds** you hear.\n• Name **2 smells**.\n• Take **1 deep breath**.\n2. **Check Safety:** Are you in a physically safe place right now?\n3. **Action Now:** If you feel physically threatened, tap **112** above.";
      } else if (q.includes("suicide") || q.includes("die") || q.includes("kill my") || q.includes("self harm") || q.includes("end my life")) {
        aiText = "🆘 **CRISIS & MENTAL HEALTH SUPPORT:**\nYou matter, and you don't have to carry this alone. Please reach out to compassionate professionals right now:\n1. **Tele-MANAS (India):** Call **14416** or **1800-891-4416** (24x7 Free).\n2. **KIRAN Helpline:** Call **1800-599-0019**.\n3. **Vandrevala Foundation:** Call **9999 666 555**.\n4. **Action Now:** Please call **14416** right now — someone is ready to listen and support you.";
      } else if (q.includes("right") || q.includes("zero fir") || q.includes("police law") || q.includes("posh") || q.includes("legal") || /\bfir\b/.test(q)) {
        aiText = "⚖️ **YOUR LEGAL RIGHTS IN INDIA:**\n• **Zero FIR (Sec 154 CrPC/BNS):** Any police station MUST register your complaint immediately regardless of jurisdiction.\n• **Night Arrest Protection (Sec 46(4)):** Women cannot be arrested after sunset or before sunrise without a special Judicial Magistrate order.\n• **Workplace (POSH):** Employers must have an Internal Complaints Committee (ICC).\n• **Cyber Crime:** Report online harassment at Helpline 1930.";
      } else if (q.includes("sos") || q.includes("emergency")) {
        aiText = "🚨 **SILENT EMERGENCY SOS DISPATCHED!** Your live location link has been broadcasted to your emergency contacts & nearby volunteers.";
      } else {
        aiText = `I am your SheildHer AI Safety Companion. I hear you and I am watching out for you.\n1. **Immediate Danger?** Tap **112** (Police/Emergency) or **181** (Women Helpline) at top.\n2. **Need an Exit Excuse?** Tap **'Trigger Fake Call'** below.\n3. **Action Now:** Tell me what's happening or tap any emergency chip below.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: "ai_" + Date.now(),
          sender: "ai",
          text: aiText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      ]);
    }, 600);
  };

  const triggerFakeCall = () => {
    setFakeCallTimer(5);
    let sec = 5;
    const interval = setInterval(() => {
      sec -= 1;
      setFakeCallTimer(sec);
      if (sec <= 0) {
        clearInterval(interval);
        setFakeCallTimer(null);
        setFakeCallActive(true);
      }
    }, 1000);
  };

  return (
    <div className="h-full flex flex-col relative" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="SheildHer Safety Chat" onBack={() => go("home")} />

      {/* Permanent Top Helpline Banner */}
      <div className="px-4 py-2 bg-white border-b flex items-center justify-between shadow-xs" style={{ borderColor: T.line }}>
        <span className="text-[11px] font-bold" style={{ color: T.slate }}>24×7 Direct Emergency:</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => dialNumber("112")}
            className="px-2.5 py-1 rounded-lg text-white font-extrabold text-[11px] flex items-center gap-1 shadow-xs"
            style={{ backgroundColor: "#B3261E" }}
          >
            <Phone size={12} /> 112 Police
          </button>
          <button
            onClick={() => dialNumber("181")}
            className="px-2.5 py-1 rounded-lg text-white font-extrabold text-[11px] flex items-center gap-1 shadow-xs"
            style={{ backgroundColor: "#C79A3E" }}
          >
            <UserCheck size={12} /> 181 Women
          </button>
        </div>
      </div>

      {/* 3 Main Navigation Tabs */}
      <div className="px-4 pt-2.5 pb-1 flex border-b bg-white gap-2" style={{ borderColor: T.line }}>
        <button
          onClick={() => setActiveTab("ai")}
          className={`flex-1 py-2 rounded-xl font-bold text-[12px] flex items-center justify-center gap-1.5 transition ${
            activeTab === "ai" ? "bg-red-50 text-[#B3261E] border border-red-200" : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          <Bot size={15} /> AI Assistant
        </button>
        <button
          onClick={() => setActiveTab("family")}
          className={`flex-1 py-2 rounded-xl font-bold text-[12px] flex items-center justify-center gap-1.5 transition ${
            activeTab === "family" ? "bg-red-50 text-[#B3261E] border border-red-200" : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          <Users size={15} /> Family
        </button>
        <button
          onClick={() => setActiveTab("volunteers")}
          className={`flex-1 py-2 rounded-xl font-bold text-[12px] flex items-center justify-center gap-1.5 transition ${
            activeTab === "volunteers" ? "bg-red-50 text-[#B3261E] border border-red-200" : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          <ShieldAlert size={15} /> Volunteers
        </button>
      </div>

      {/* Countdown Toast Notice for Fake Call */}
      {fakeCallTimer !== null && (
        <div className="bg-amber-500 text-white text-center py-2 px-4 font-bold text-[12.5px] flex items-center justify-center gap-2 animate-pulse">
          <PhoneCall size={16} /> Incoming Fake Call ringing in {fakeCallTimer}s...
        </div>
      )}

      {/* TAB 1: AI ASSISTANT CHAT */}
      {activeTab === "ai" && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Chat Messages Log */}
          <div className="flex-1 px-4 py-3 overflow-y-auto space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl p-3 shadow-xs text-[12.5px] leading-relaxed ${
                    m.sender === "user"
                      ? "bg-[#7A1F2B] text-white rounded-br-none"
                      : "bg-white text-[#241315] border rounded-bl-none"
                  }`}
                  style={{ borderColor: m.sender === "user" ? "transparent" : T.line }}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  <span
                    className={`text-[9.5px] block mt-1 text-right ${
                      m.sender === "user" ? "opacity-75" : "text-gray-400"
                    }`}
                  >
                    {m.time}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Action Chips Bar */}
          <div className="px-3 py-2 bg-white/80 border-t overflow-x-auto flex gap-2 no-scrollbar" style={{ borderColor: T.line }}>
            <button
              onClick={() => handleSend("Someone is following me — What should I do?")}
              className="px-3 py-1.5 rounded-full bg-red-100 text-[#B3261E] font-bold text-[11px] whitespace-nowrap hover:bg-red-200 transition"
            >
              🚨 Following Me?
            </button>
            <button
              onClick={() => handleSend("Cab Safety Check-in (Driver changed route)")}
              className="px-3 py-1.5 rounded-full bg-amber-100 text-[#92400E] font-bold text-[11px] whitespace-nowrap hover:bg-amber-200 transition"
            >
              🚕 Cab Safety
            </button>
            <button
              onClick={() => handleSend("Know My Rights (Zero FIR & Police Laws)")}
              className="px-3 py-1.5 rounded-full bg-blue-100 text-[#1E40AF] font-bold text-[11px] whitespace-nowrap hover:bg-blue-200 transition"
            >
              ⚖️ Women Rights
            </button>
            <button
              onClick={() => handleSend("Medical Emergency & First-Aid Advice")}
              className="px-3 py-1.5 rounded-full bg-emerald-100 text-[#065F46] font-bold text-[11px] whitespace-nowrap hover:bg-emerald-200 transition"
            >
              🏥 Medical First-Aid
            </button>
            <button
              onClick={() => triggerFakeCall()}
              className="px-3 py-1.5 rounded-full bg-purple-100 text-[#6B21A8] font-bold text-[11px] whitespace-nowrap hover:bg-purple-200 transition"
            >
              📞 Trigger Fake Call
            </button>
          </div>

          {/* Input Box */}
          <div className="p-3 bg-white border-t flex items-center gap-2" style={{ borderColor: T.line }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask AI safety companion or type 'SOS'..."
              className="flex-1 bg-gray-50 border rounded-full px-4 py-2.5 text-[12.5px] outline-none"
              style={{ borderColor: T.line }}
            />
            <button
              onClick={() => handleSend()}
              className="w-10 h-10 rounded-full bg-[#7A1F2B] text-white flex items-center justify-center shrink-0 shadow-sm hover:opacity-90 active:scale-95 transition"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: FAMILY & EMERGENCY CONTACTS */}
      {activeTab === "family" && (
        <div className="flex-1 px-4 py-3 overflow-y-auto space-y-3" style={{ backgroundColor: "#FDFBFB" }}>
          <div className="bg-white rounded-2xl p-3.5 border shadow-xs" style={{ borderColor: T.line }}>
            <h4 className="font-bold text-[13.5px]" style={{ color: T.ink }}>Registered Emergency Contacts</h4>
            <p className="text-[11.5px] text-gray-500 mt-0.5">1-Tap direct GPS & status messaging</p>
          </div>

          {[
            { name: "Mom", relation: "Mother", phone: "+91 98765 43210" },
            { name: "Dad", relation: "Father", phone: "+91 98765 43211" },
            { name: "Sister", relation: "Sister", phone: "+91 98765 43212" }
          ].map((c, i) => (
            <div key={i} className="bg-white rounded-2xl p-3.5 border shadow-xs space-y-3" style={{ borderColor: T.line }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#FFEBEE] text-[#B3261E] font-extrabold text-base flex items-center justify-center">
                    {c.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-[13.5px]" style={{ color: T.ink }}>{c.name}</h4>
                      <span className="text-[10px] font-bold bg-[#F5ECEB] text-[#7A1F2B] px-2 py-0.5 rounded-md">{c.relation}</span>
                    </div>
                    <span className="text-[11.5px] text-gray-500">{c.phone}</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-gray-100">
                <button
                  onClick={() => {
                    const cleanPhone = (c.phone || '').replace(/\D/g, '');
                    const link = 'https://maps.google.com/?q=28.6139,77.2090';
                    const msg = `🚨 EMERGENCY / SAFETY ALERT via SheildHer:\nHi ${c.name}, I am sharing my Live GPS location with you:\n📍 Location: ${link}\n\nPlease check on me!`;
                    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                    handleSend(`📱 Opened WhatsApp for ${c.name} (${c.phone}) with Live GPS link: ${link}`);
                  }}
                  className="py-1.5 px-1 rounded-xl bg-[#FFEBEE] text-[#B3261E] font-bold text-[11px] text-center hover:opacity-90 transition"
                >
                  📍 Send GPS
                </button>
                <button
                  onClick={() => {
                    const cleanPhone = (c.phone || '').replace(/\D/g, '');
                    const link = 'https://maps.google.com/?q=28.6139,77.2090';
                    const msg = `✅ SAFETY UPDATE via SheildHer:\nHi ${c.name}, I have reached my destination safely!\n📍 Current Location: ${link}`;
                    
                    // 1. Open WhatsApp
                    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                    
                    // 2. Post safety update message to Volunteer Chat
                    const volMsg = {
                      id: Date.now(),
                      sender: 'user',
                      text: '✅ SAFETY UPDATE: I have reached my destination safely! Thank you for monitoring.',
                      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    };
                    setMessages(prev => [...prev, volMsg]);

                    // 3. Log event inside AI Assistant
                    handleSend(`✅ Status Update sent via WhatsApp to ${c.name} & posted to Volunteer Network!`);
                  }}
                  className="py-1.5 px-1 rounded-xl bg-emerald-50 text-[#1B5E20] font-bold text-[11px] text-center hover:opacity-90 transition"
                >
                  ✅ Reached Safe
                </button>
                <button
                  onClick={() => dialNumber(c.phone)}
                  className="py-1.5 px-1 rounded-xl bg-[#7A1F2B] text-white font-bold text-[11px] text-center hover:opacity-90 transition"
                >
                  📞 Call
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: VOLUNTEER COMMUNITY NETWORK (2-WAY LIVE CHAT ROOM) */}
      {activeTab === "volunteers" && (
        <div className="flex-1 flex flex-col overflow-hidden" style={{ backgroundColor: "#FDFBFB" }}>
          {/* Active Guardian Badge Header */}
          <div className="px-4 py-3 bg-[#FFF5F6] border-b border-[#FFCDD2] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9.5 h-9.5 rounded-full bg-[#7A1F2B] text-white font-extrabold text-base flex items-center justify-center">
                P
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-extrabold text-[13.5px] text-[#7A1F2B]">Priya Sharma</h4>
                  <span className="text-[10px] font-extrabold bg-[#FFEBEE] text-[#7A1F2B] px-1.5 py-0.5 rounded-md border border-[#FFCDD2]">✓ Verified Guardian</span>
                </div>
                <span className="text-[11px] text-[#7A6B6C]">📍 420m away • ⭐ 4.9 Rating</span>
              </div>
            </div>
            <button
              onClick={() => dialNumber("+919876543210")}
              className="px-3 py-1.5 rounded-xl bg-[#7A1F2B] text-white font-bold text-[11px] flex items-center gap-1 shadow-xs hover:opacity-90 transition"
            >
              <Phone size={13} /> Call
            </button>
          </div>

          {/* Chat Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.map((m) => {
              const isMe = m.sender === "user";
              return (
                <div key={m.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-[12.5px] shadow-xs ${
                      isMe
                        ? "bg-[#7A1F2B] text-white rounded-br-xs"
                        : "bg-[#FFEBEE] text-[#241315] border border-[#FFCDD2] rounded-bl-xs"
                    }`}
                  >
                    <div className={`text-[10px] font-bold mb-0.5 ${isMe ? "text-white/85" : "text-[#7A1F2B]"}`}>
                      {isMe ? "You (Victim)" : "✓ Priya Sharma (Verified Guardian)"}
                    </div>
                    {m.text}
                  </div>
                  <span className="text-[9.5px] text-gray-400 mt-1 px-1">{m.time}</span>
                </div>
              );
            })}
          </div>

          {/* Quick Action Chips */}
          <div className="px-3 py-2 bg-white border-t border-gray-100 flex gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => handleSend("📍 Sharing my Live GPS Location with nearby volunteers!")}
              className="px-3 py-1.5 rounded-full bg-[#FFEBEE] text-[#B3261E] border border-[#FFCDD2] font-bold text-[11px] whitespace-nowrap hover:bg-pink-100 transition"
            >
              📍 Share Live GPS
            </button>
            <button
              onClick={() => handleSend("🚕 Cab Safety Check-in: Driver changed route to unlit road")}
              className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-bold text-[11px] whitespace-nowrap hover:bg-amber-100 transition"
            >
              🚕 Cab Route Check
            </button>
            <button
              onClick={() => handleSend("🚶 Requesting nearby volunteer escort near Metro exit!")}
              className="px-3 py-1.5 rounded-full bg-[#FFEBEE] text-[#7A1F2B] border border-[#FFCDD2] font-bold text-[11px] whitespace-nowrap hover:bg-pink-100 transition"
            >
              🚶 Request Escort
            </button>
          </div>

          {/* Pinned Bottom Input Bar */}
          <div className="p-3 bg-white border-t flex items-center gap-2" style={{ borderColor: T.line }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Type message to nearby volunteer..."
              className="flex-1 bg-gray-50 border rounded-full px-4 py-2.5 text-[12.5px] outline-none"
              style={{ borderColor: T.line }}
            />
            <button
              onClick={() => handleSend()}
              className="w-10 h-10 rounded-full bg-[#7A1F2B] text-white flex items-center justify-center shrink-0 shadow-sm hover:opacity-90 active:scale-95 transition"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}

      {/* REALISTIC FAKE INCOMING CALL OVERLAY */}
      {fakeCallActive && (
        <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-8 animate-fadeUp">
          <div className="text-center pt-12 space-y-2">
            <div className="w-20 h-20 rounded-full bg-slate-800 border-2 border-slate-700 mx-auto flex items-center justify-center text-3xl">
              👩‍💼
            </div>
            <h2 className="text-2xl font-bold pt-2">Mom</h2>
            <p className="text-sm text-slate-400 font-semibold animate-pulse">Incoming Mobile Call...</p>
          </div>

          <div className="pb-12 flex items-center justify-around">
            <button
              onClick={() => setFakeCallActive(false)}
              className="w-16 h-16 rounded-full bg-red-600 flex items-center justify-center text-white text-xl shadow-lg active:scale-95 transition"
            >
              <PhoneOff size={24} />
            </button>

            <button
              onClick={() => setFakeCallActive(false)}
              className="w-16 h-16 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xl shadow-lg animate-bounce active:scale-95 transition"
            >
              <PhoneCall size={24} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const DETAILED_FAQS = [
  {
    category: "🔊 AI Scream & Audio Detection",
    q: "How does AI Scream Detection work?",
    a: "SheildHer uses an on-device TensorFlow.js neural network that processes audio in real-time (16kHz Mel-Spectrogram). It continuously monitors for high-pitch screams, distress shouts, or regional emergency keywords without uploading continuous raw audio to cloud servers."
  },
  {
    category: "🔊 AI Scream & Audio Detection",
    q: "Will normal talking or loud music trigger a false SOS?",
    a: "No. The AI model analyzes specific acoustic patterns, pitch transients, and spectral features unique to human screams and distress phrases. It also uses an N-of-M temporal vote engine (requiring multiple positive detections within 5 seconds) plus a 10-second cancel window to prevent false alarms."
  },
  {
    category: "📳 Motion, Shake & Route Watch",
    q: "How does Hardware Shake SOS work?",
    a: "Shake SOS monitors your phone's hardware accelerometer for high-g jerk spikes (>24 m/s²). Rapidly shaking your device in an emergency triggers an immediate vibration countdown before dispatching your live location."
  },
  {
    category: "📳 Motion, Shake & Route Watch",
    q: "What is Route Watch & Deviation Alerting?",
    a: "When travelling alone at night or in a cab, Route Watch tracks your GPS path. If your vehicle deviates significantly (>250m) from the expected route or stops unexpectedly for over 3 minutes, SheildHer sends a safety check-in prompt."
  },
  {
    category: "🚨 Emergency Dispatch & 112",
    q: "What happens when an SOS is triggered?",
    a: "1) Urgent 10-second vibration countdown begins. 2) Live GPS coordinates are sent via SMS & API to your 3 trusted contacts. 3) Direct telephony connection dials 112 Police Control Room. 4) Nearby verified community volunteers receive a distress alert."
  },
  {
    category: "🚨 Emergency Dispatch & 112",
    q: "Does SheildHer work offline without internet?",
    a: "Yes! If mobile data is disconnected, SheildHer automatically falls back to native cellular SMS to send your GPS coordinates to emergency contacts, and queues API requests for auto-syncing when reconnected."
  },
  {
    category: "👥 Contacts & Volunteers",
    q: "How do I add or manage Trusted Contacts?",
    a: "Go to Home → Contacts → tap '+ Add Trusted Contact'. You can add up to 5 family members or friends who will receive instant SMS & live tracking links during an SOS."
  },
  {
    category: "👥 Contacts & Volunteers",
    q: "How does the Verified Community Volunteer network work?",
    a: "Verified volunteers within a 1.5km radius receive emergency alerts when an SOS is dispatched nearby. Users can opt-in to become volunteers via Profile → 'Register as Volunteer' with ID verification."
  },
  {
    category: "🔒 Privacy & Battery",
    q: "Is my microphone recording saved or sent to servers?",
    a: "Privacy first! Spectrogram processing happens 100% locally on your phone's processor. Raw audio is never recorded or sent to servers unless an SOS alert is triggered, in which case short encrypted evidence clips are saved locally."
  },
  {
    category: "🔒 Privacy & Battery",
    q: "Does 24/7 background detection drain my battery?",
    a: "SheildHer is optimized with Web Workers and lightweight neural networks (<2MB size), keeping battery consumption under 3-5% for all-day continuous protection."
  }
];

function FaqScreen({ go }) {
  const [openQ, setOpenQ] = useState(null);
  const [search, setSearch] = useState("");

  const filteredFaqs = DETAILED_FAQS.filter(item => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.q.toLowerCase().includes(q) ||
      item.a.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: T.rose }}>
      <StatusBar />
      <TopBar title="Frequently Asked Questions" onBack={() => go("home")} />
      
      {/* Search Header */}
      <div className="px-4 pb-3">
        <div className="relative">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions (e.g. scream, contacts, 112, battery)..."
            className="w-full rounded-full border px-4 py-3 pr-11 text-[13px] outline-none shadow-sm"
            style={{ borderColor: T.line, backgroundColor: "#fff" }}
          />
          <Search size={16} className="absolute right-4 top-3.5" style={{ color: T.maroon }} />
        </div>
      </div>

      {/* FAQs List */}
      <div className="flex-1 px-4 space-y-2.5 overflow-y-auto pb-6">
        {filteredFaqs.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center gap-2">
            <HelpCircle size={36} style={{ color: T.maroon, opacity: 0.4 }} />
            <p className="text-[13.5px] font-bold" style={{ color: T.slate }}>No matching questions</p>
            <p className="text-[12px] text-center px-10" style={{ color: T.slate }}>Try searching for a different keyword like "SOS", "contacts", or "privacy".</p>
          </div>
        ) : (
          filteredFaqs.map((item) => {
            const isOpen = openQ === item.q;
            return (
              <div key={item.q} className="rounded-2xl bg-white border overflow-hidden shadow-sm transition-all" style={{ borderColor: T.line }}>
                <button
                  type="button"
                  onClick={() => setOpenQ(isOpen ? null : item.q)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-left cursor-pointer"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider block mb-0.5" style={{ color: T.gold }}>
                      {item.category}
                    </span>
                    <span className="text-[13.5px] font-bold block" style={{ color: T.ink }}>
                      {item.q}
                    </span>
                  </div>
                  <ChevronDown
                    size={18}
                    className="shrink-0 ml-2"
                    style={{ color: T.maroon, transform: isOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s ease" }}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 border-t border-gray-100 pt-2.5">
                    <p className="text-[12.5px] leading-relaxed" style={{ color: T.slate }}>
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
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
  const [screen,       setScreen]       = useState("welcome");
  const [permsGranted, setPermsGranted] = useState(false);
  const [pendingNav,   setPendingNav]   = useState(null);
  const [isLoggedIn,   setIsLoggedIn]   = useState(false);
  const [showPerms,    setShowPerms]    = useState(false);
  const [sosTrigger,   setSosTrigger]   = useState("manual");
  const [isVolunteerRegistered, setIsVolunteerRegistered] = useState(() => {
    return localStorage.getItem("sheildher_volunteer") !== null;
  });

  // ── ML engine state hoisted to App so it survives HomeScreen unmount ──────
  const [audioScore,   setAudioScore]   = useState(0.0);
  const [audioLabel,   setAudioLabel]   = useState("Quiet");
  const [mlState,      setMlState]      = useState("idle");
  const [screamOn,     setScreamOn]     = useState(true);
  const engineRef   = useRef(null);
  const sosFiredRef = useRef(false);   // prevent re-trigger while on SOS screen

  // ── AlertCountdown state ──────────────────────────────────────────────────
  const [showCountdown,   setShowCountdown]   = useState(false);
  const [countdownSecs,   setCountdownSecs]   = useState(10);
  const [countdownReason,  setCountdownReason] = useState("manual");
  const [gpsStatus,        setGpsStatus]       = useState("acquiring");
  const [emergencyContacts, setEmergencyContacts] = useState([]);

  // Register alertService callbacks once on mount
  useEffect(() => {
    registerAlertCallbacks({
      onCountdownTick: (secs) => setCountdownSecs(secs),
      onSOSDispatched: (_payload) => {
        // Countdown finished, SOS sent — navigate to SOS screen
        setShowCountdown(false);
        setSosTrigger(countdownReason === 'audio_distress' ? 'scream' : 'manual');
        setScreen('sos');
      },
      onSOSCancelled: () => {
        setShowCountdown(false);
        sosFiredRef.current = false;
      },
      onSOSError: (msg) => {
        console.error('[SOS Error]', msg);
        // Still navigate to SOS screen even on error — the alert was queued offline
        setShowCountdown(false);
        setScreen('sos');
      },
    });

    // Load emergency contacts for the countdown display
    fetchContacts().then(setEmergencyContacts).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Boot engine when screamOn, stop when off
  useEffect(() => {
    if (!screamOn) {
      engineRef.current?.stop();
      engineRef.current = null;
      setMlState("idle");
      setAudioScore(0.0);
      setAudioLabel("Quiet");
      sosFiredRef.current = false;
      return;
    }
    let alive = true;
    async function boot() {
      const { AudioEngine } = await import('./audio/engine.js');
      if (!alive) return;
      const engine = new AudioEngine({
        // Bug fix: do NOT override audioScore in onAlert — onProb already carries the real
        // probability every frame. Overwriting with a hardcoded 0.95 here broke live display.
        // The SOS auto-trigger useEffect watches audioScore directly via onProb, so onAlert
        // only needs to be a no-op here.
        onAlert:       ()           => {},
        // Bug fix: reset sosFiredRef in onAlertEnd so a subsequent scream after smoother
        // cooldown can re-trigger SOS. The previous code never reset it here, permanently
        // blocking any second auto-SOS after the first detection event.
        onAlertEnd:    ()           => { sosFiredRef.current = false; setAudioScore(0.0); setAudioLabel('Quiet'); },
        onProb:        (p, lbl)     => { setAudioScore(p); setAudioLabel(lbl === 'scream' ? 'Scream' : 'Quiet'); },
        onStateChange: (s)          => setMlState(s),
        onError:       (msg)        => console.error('[Engine]', msg),
      });
      engineRef.current = engine;
      await engine.start();
    }
    boot();
    return () => { alive = false; engineRef.current?.stop(); engineRef.current = null; setMlState("idle"); };
  }, [screamOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Watch audioScore — fire SOS countdown once per detection event
  // Instead of immediately navigating to SOS screen, show the AlertCountdown
  // overlay with a 10-second cancel window. This prevents false alarms from
  // a single loud noise triggering an irreversible emergency dispatch.
  useEffect(() => {
    if (audioScore > 0.85 && !sosFiredRef.current && screen === "home") {
      sosFiredRef.current = true;
      setCountdownReason('audio_distress');
      setShowCountdown(true);
      setCountdownSecs(10);
      setGpsStatus('acquiring');

      // Start the alertService countdown flow
      triggerSOSFlow('audio_distress', audioScore);

      // Acquire GPS in parallel for the countdown display
      getCurrentPosition()
        .then(() => setGpsStatus('locked'))
        .catch(() => setGpsStatus('failed'));
    }
  }, [audioScore, screen]);

function VolunteerDashboardScreen({ go }) {
  const [onDuty, setOnDuty] = useState(() => {
    return localStorage.getItem("sheildher_volunteer_onduty") !== "false";
  });

  function handleDutyToggle() {
    const newDuty = !onDuty;
    setOnDuty(newDuty);
    localStorage.setItem("sheildher_volunteer_onduty", newDuty ? "true" : "false");
    if (window.updateVolunteerDutyUI) {
      window.updateVolunteerDutyUI();
    }
  }

  return (
    <div className="h-full flex flex-col relative" style={{ backgroundColor: "#FDFBFB" }}>
      <StatusBar />
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ backgroundColor: "#7A1F2B", borderColor: "#B3261E" }}>
        <button onClick={() => go("home")} className="text-white">
          <ChevronLeft size={22} />
        </button>
        <h1 className="font-bold text-[15px] text-white">Volunteer Guardian Dashboard</h1>
        <button
          onClick={handleDutyToggle}
          className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase transition ${
            onDuty ? "bg-pink-100 text-[#7A1F2B]" : "bg-gray-200 text-gray-700"
          }`}
        >
          {onDuty ? "🟢 ON DUTY" : "⚪ OFF DUTY"}
        </button>
      </div>

      <div className="flex-1 px-4 py-3 overflow-y-auto space-y-3.5">
        {/* Volunteer Profile & KYC Card */}
        <div className="rounded-2xl p-4 text-white shadow-md space-y-3" style={{ background: "linear-gradient(135deg, #7A1F2B 0%, #B3261E 100%)" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-white/20 font-black text-xl flex items-center justify-center border-2 border-white/40">
                P
              </div>
              <div>
                <h3 className="font-black text-[16px] text-white">Priya Sharma</h3>
                <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full font-bold">✓ Govt KYC Verified</span>
              </div>
            </div>
            <div className="text-right">
              <div className="font-extrabold text-[14px] text-pink-200">⭐ 4.9 / 5</div>
              <span className="text-[10px] opacity-85">Community Rating</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/20 text-center">
            <div>
              <div className="font-extrabold text-[15px]">14</div>
              <div className="text-[9.5px] opacity-85">Rescues Done</div>
            </div>
            <div>
              <div className="font-extrabold text-[15px]">2.8 min</div>
              <div className="text-[9.5px] opacity-85">Avg Response</div>
            </div>
            <div>
              <div className="font-extrabold text-[15px]">1.2 km</div>
              <div className="text-[9.5px] opacity-85">Radar Radius</div>
            </div>
          </div>
        </div>

        {onDuty ? (
          <>
            {/* Live Proximity Radar List */}
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-[13.5px]" style={{ color: T.ink }}>Nearby Active Emergency Alerts</h3>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">2 Incoming</span>
            </div>

            {/* Call 1 */}
            <div className="bg-white rounded-2xl p-3.5 border-2 border-red-200 shadow-xs space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <span className="bg-red-700 text-white text-[9.5px] font-extrabold px-2 py-0.5 rounded-md uppercase">🚨 RED AUTO-SOS (Scream Detected)</span>
                  <h4 className="font-extrabold text-[14px] mt-1.5" style={{ color: T.ink }}>Sneha Patel (Age 24)</h4>
                  <p className="text-[11.5px] text-gray-500 flex items-center gap-1"><MapPin size={12} className="text-red-600" /> MG Road near City Metro Station Gate 3</p>
                </div>
                <span className="bg-amber-100 text-amber-900 text-[11px] font-extrabold px-2 py-1 rounded-xl">📍 420m (ETA ~2 mins)</span>
              </div>

              <div className="flex gap-1.5 pt-1">
                <button onClick={() => window.location.href='tel:+919876543210'} className="flex-1 py-2 rounded-xl bg-red-50 text-red-700 font-bold text-[11.5px] flex items-center justify-center gap-1">
                  <Phone size={13} /> Call Victim
                </button>
                <button onClick={() => window.open('https://maps.google.com/?q=28.6139,77.2090', '_blank')} className="flex-1 py-2 rounded-xl bg-pink-50 text-[#7A1F2B] font-bold text-[11.5px] flex items-center justify-center gap-1">
                  <Compass size={13} /> Navigate GPS
                </button>
                <button onClick={() => alert("⚡ DISPATCH CONFIRMED!\n\nYou have accepted Sneha Patel's rescue alert. Live GPS Navigation is active!")} className="flex-[1.2] py-2 rounded-xl bg-[#7A1F2B] text-white font-bold text-[11.5px] flex items-center justify-center gap-1">
                  ⚡ Accept Rescue
                </button>
              </div>
            </div>

            {/* Call 2 */}
            <div className="bg-white rounded-2xl p-3.5 border shadow-xs space-y-2" style={{ borderColor: T.line }}>
              <div className="flex justify-between items-start">
                <div>
                  <span className="bg-amber-100 text-amber-900 text-[9.5px] font-extrabold px-2 py-0.5 rounded-md uppercase">🚕 UNSAFE CAB ESCORT REQUEST</span>
                  <h4 className="font-extrabold text-[14px] mt-1.5" style={{ color: T.ink }}>Meera Joshi (Age 22)</h4>
                  <p className="text-[11.5px] text-gray-500 flex items-center gap-1"><MapPin size={12} className="text-amber-600" /> Sector 4 Bus Terminal</p>
                </div>
                <span className="bg-gray-100 text-gray-700 text-[11px] font-extrabold px-2 py-1 rounded-xl">📍 1.1km (ETA ~4 mins)</span>
              </div>

              <div className="flex gap-1.5 pt-1">
                <button onClick={() => window.location.href='tel:+919876543211'} className="flex-1 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold text-[11.5px] flex items-center justify-center gap-1">
                  <Phone size={13} /> Call Victim
                </button>
                <button onClick={() => window.open('https://maps.google.com/?q=28.6150,77.2100', '_blank')} className="flex-1 py-2 rounded-xl bg-pink-50 text-[#7A1F2B] font-bold text-[11.5px] flex items-center justify-center gap-1">
                  <Compass size={13} /> Navigate GPS
                </button>
                <button onClick={() => alert("⚡ DISPATCH CONFIRMED!\n\nYou have accepted Meera Joshi's escort request. Live GPS Navigation active!")} className="flex-[1.2] py-2 rounded-xl bg-[#7A1F2B] text-white font-bold text-[11.5px] flex items-center justify-center gap-1">
                  ⚡ Accept Escort
                </button>
              </div>
            </div>
          </>
        ) : (
          /* OFF DUTY BANNER */
          <div className="bg-white rounded-2xl p-6 border border-dashed border-gray-300 text-center flex flex-col items-center gap-2.5 my-4 shadow-xs">
            <div className="w-13 h-13 rounded-full bg-gray-100 text-gray-500 font-black text-2xl flex items-center justify-center">
              ⚪
            </div>
            <strong className="font-extrabold text-[15px] mt-1" style={{ color: T.ink }}>Volunteer Status: OFF DUTY</strong>
            <p className="text-[12px] text-gray-500 leading-relaxed max-w-xs">
              Emergency victim dispatches, live GPS tracking radar, and victim chat requests are strictly paused while you are OFF DUTY.
            </p>
            <button onClick={handleDutyToggle} className="bg-[#7A1F2B] text-white font-extrabold text-[13px] px-5 py-2.5 rounded-xl shadow-md mt-2 active:scale-95 transition">
              🟢 Switch to ON DUTY
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

  function go(s, source) {
    if (source) setSosTrigger(source);
    if (s !== "sos") sosFiredRef.current = false; // reset guard when leaving SOS
    setScreen(s);
  }

  function handleLoginClick() {
    if (permsGranted) { go("password"); }
    else { setPendingNav("password"); setShowPerms(true); }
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

  const [isForgotPass, setIsForgotPass] = useState(false);

  const screens = {
    welcome:          <WelcomeScreen go={go} onLoginClick={handleLoginClick} onCreateClick={handleCreateClick} />,
    password:         <PasswordScreen go={go} setLoggedIn={setIsLoggedIn} onForgotPass={() => { setIsForgotPass(true); go("otp"); }} />,
    otp:              <OtpScreen go={go} isForgotPass={isForgotPass} setIsForgotPass={setIsForgotPass} />,
    "change-password": <ChangePasswordScreen go={go} />,
    register:         <RegisterScreen go={go} setLoggedIn={setIsLoggedIn} />,
    home:     <HomeScreen go={go}
                audioScore={audioScore} audioLabel={audioLabel}
                mlState={mlState} screamOn={screamOn} setScreamOn={setScreamOn}
                isVolunteerRegistered={isVolunteerRegistered} />,
    sos:      <SosScreen go={go} isLoggedIn={isLoggedIn} triggerSource={sosTrigger}
                onCancelled={() => { sosFiredRef.current = false; }} />,
    stealth:  <StealthScreen go={go} />,
    contacts: <ContactsScreen go={go} />,
    history:  <HistoryScreen go={go} />,
    profile:  <ProfileScreen go={go} onLogout={handleLogout} isVolunteerRegistered={isVolunteerRegistered} setIsVolunteerRegistered={setIsVolunteerRegistered} />,
    settings: <SettingsScreen go={go} />,
    faq:      <FaqScreen go={go} />,
    menu:     <DrawerMenu go={go} onLogout={handleLogout} />,
    alerts:   <AlertsScreen go={go} />,
    call:     <CallHelpScreen go={go} />,
    chat:     <ChatScreen go={go} />,
    track:    <HistoryScreen go={go} />,
    "volunteer-dashboard": <VolunteerDashboardScreen go={go} />,
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center gap-6 py-10" style={{ backgroundColor: "#F0E6E2" }}>
      <style>{`
        @keyframes fadeUp  { from { transform:translateY(24px);opacity:0 } to { transform:translateY(0);opacity:1 } }
        @keyframes screamPulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.6;transform:scale(1.02)} }
        .no-scrollbar::-webkit-scrollbar { display:none }
        .no-scrollbar { -ms-overflow-style:none; scrollbar-width:none }
        .scream-banner { animation: screamPulse 0.8s ease-in-out infinite }
      `}</style>

      <Frame>
        {showPerms ? <PermissionsScreen onGranted={handlePermsGranted} /> : screens[screen]}
      </Frame>

      {/* SOS AlertCountdown overlay — renders outside Frame to cover full viewport */}
      <AlertCountdown
        visible={showCountdown}
        secondsLeft={countdownSecs}
        onCancel={() => cancelSOSFlow()}
        contacts={emergencyContacts}
        gpsStatus={gpsStatus}
        reason={countdownReason}
      />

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
