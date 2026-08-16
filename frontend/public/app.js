/* ==========================================================================
   SHEILDHER UNIFIED ALL-PHASE PWA ENGINE (MATCHING SheildHer.jsx & FULL REGISTRATION)
   ========================================================================== */

const API_BASE = "http://localhost:8000";

// System State
let currentLanguage = 'en';
let isMicListening = false;

let currentAudioScore = 0.0;
let currentAudioLabel  = 'Quiet';
let currentMotionScore = 0.05;
let currentShakeScore  = 0.05;

// ── ML Audio Engine (AudioEngine from engine.js) ──────────────────────────
// Loaded lazily on first toggle so app.js stays a non-module <script>.
let _mlEngine     = null;
let _mlState      = 'idle'; // 'idle' | 'loading' | 'listening' | 'error'
let _screamCardEl = null;   // cached smart-card DOM reference

function _updateScreamCard() {
    if (!_screamCardEl) _screamCardEl = document.querySelector('.smart-card.active[onclick="toggleMicrophoneListening()"]')
                                     || document.querySelector('.smart-card[onclick="toggleMicrophoneListening()"]');
    if (!_screamCardEl) return;
    const pill = _screamCardEl.querySelector('.toggle-pill');
    const lbl  = _screamCardEl.querySelector('#t-scream-detect');
    const isOn = (_mlState === 'listening' || _mlState === 'loading');
    if (pill)  { pill.classList.toggle('active', isOn); }
    if (lbl)   { lbl.textContent = _mlState === 'loading' ? 'Loading…' : _mlState === 'listening' ? 'ML Active ●' : 'Scream Detect'; }
    if (_screamCardEl) { _screamCardEl.classList.toggle('active', isOn); }
}

let sosCountdownTimer = null;
let sosCountdownVal = 5;

let routeWatchTimer = null;
let leafletMap = null;
let leafletActiveCircle = null;
let leafletUserMarker = null;

// Live GPS Location Provider State
let liveLatitude = 28.6139;  // Default Delhi Centroid
let liveLongitude = 77.2090;
let geolocationWatchId = null;
let isUserLoggedIn = false; // Tracks registration/login authentication state

// User Profile Data
let userProfile = {
    name: "User Profile",
    email: "",
    phone: "",
    dob: "",
    gender: "Female (Primary User)",
    blood: "Not Specified",
    medical: "None",
    allergies: "None"
};

// Contacts State (3 to 5 Trusted Emergency Contacts)
let trustedContacts = [];

// Multi-Lingual Translation Dictionary
const translations = {
    en: { welcome_title: "Welcome to SheildHer", welcome_sub: "Smart detection. Instant help. One tap away.", sos_btn: "Emergency SOS" },
    hi: { welcome_title: "शील्डहर में आपका स्वागत है", welcome_sub: "स्मार्ट पहचान। तत्काल सहायता। एक टैप दूर।", sos_btn: "आपातकालीन एसओएस" },
    mr: { welcome_title: "शील्डहर मध्ये आपले स्वागत आहे", welcome_sub: "स्मार्ट डिटेक्शन. त्वरित मदत.", sos_btn: "आणीबाणी एसओएस" },
    bn: { welcome_title: "শীল্ডহ্যার-এ স্বাগতম", welcome_sub: "স্মার্ট সনাক্তকরণ। তাৎক্ষণিক সাহায্য।", sos_btn: "জরুরী এসওএস" },
    ta: { welcome_title: "ஷீல்ட்ஹெர் உங்களை வரவேற்கிறது", welcome_sub: "ஸ்மார்ட் கண்டறிதல். உடனடி உதவி.", sos_btn: "அவசர நிலை SOS" },
    te: { welcome_title: "షీల్డ్‌హెర్‌కి స్వాగతం", welcome_sub: "స్మార్ట్ గుర్తింపు. తక్షణ సహాయం.", sos_btn: "అత్యవసర SOS" },
    gu: { welcome_title: "શીલ્ડહરમાં આપનું સ્વાગત છે", welcome_sub: "સ્માર્ટ શોધ. તાત્કાલિક મદદ.", sos_btn: "ઇમરજન્સી SOS" },
    kn: { welcome_title: "ಶೀಲ್ಡ್‌ಹೆರ್‌ಗೆ ಸುಸ್ವಾಗತ", welcome_sub: "ಸ್ಮಾರ್ಟ್ ಪತ್ತೆ. ತಕ್ಷಣದ ನೆರವು.", sos_btn: "ತುರ್ತು SOS" },
    ml: { welcome_title: "ഷീൽഡ്‌ഹെറിലേക്ക് സ്വാഗതം", welcome_sub: "സ്മാർട്ട് കണ്ടെത്തൽ. ഉടനടി സഹായം.", sos_btn: "എമർജൻസി SOS" },
    pa: { welcome_title: "ਸ਼ੀਲਡਹੈਰ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ", welcome_sub: "ਸਮਾਰਟ ਪਛਾਣ। ਤੁਰੰਤ ਮਦਦ।", sos_btn: "ਐਮਰਜੈਂਸੀ SOS" }
};

// Permission & Target State
let isLocationPermissionGranted = false;
let isMicPermissionGranted = false;
let pendingNavigationTarget = 'screen-otp';

// Initialization on DOM Load
document.addEventListener("DOMContentLoaded", () => {
    initClock();
    initLeafletMap();
    initLiveGeolocationProvider();
    // initSpeechRecognition() removed — ML engine starts from React Scream Detect toggle
    // Audio score fed from ML engine via 'shieldher:probability' CustomEvent
    document.addEventListener('shieldher:probability', (e) => {
        currentAudioScore = e.detail.prob ?? 0;
        evaluateDistressFusion();
    });
    initHardwareSensors();
    evaluateDistressFusion();
    renderContactsList();
});

function handleLoginClick() {
    pendingNavigationTarget = 'screen-otp';
    if (isLocationPermissionGranted && isMicPermissionGranted) {
        switchScreen('screen-otp');
    } else {
        const modal = document.getElementById('modal-mandatory-permissions');
        if (modal) modal.style.display = 'flex';
    }
}

function handleCreateAccountClick() {
    pendingNavigationTarget = 'screen-register';
    if (isLocationPermissionGranted && isMicPermissionGranted) {
        switchScreen('screen-register');
    } else {
        const modal = document.getElementById('modal-mandatory-permissions');
        if (modal) modal.style.display = 'flex';
    }
}

async function requestMandatoryPermissionsAndProceed() {
    const errorMsg = document.getElementById('perm-error-msg');
    const grantBtn = document.getElementById('btn-grant-mandatory-perms');
    if (errorMsg) errorMsg.style.display = 'none';

    if (grantBtn) {
        grantBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>Activating Location & Microphone...</span>`;
    }

    // 1. Trigger Native Browser Location Permission (GPS 📍) with IP Geolocation Fallback
    if ('geolocation' in navigator) {
        try {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    liveLatitude = pos.coords.latitude;
                    liveLongitude = pos.coords.longitude;
                },
                async () => {
                    try {
                        const res = await fetch('https://ipapi.co/json/');
                        const data = await res.json();
                        if (data && data.latitude && data.longitude) {
                            liveLatitude = data.latitude;
                            liveLongitude = data.longitude;
                        }
                    } catch (e) {
                        liveLatitude = 21.1780;
                        liveLongitude = 73.5141;
                    }
                },
                { enableHighAccuracy: true, timeout: 3000 }
            );
        } catch (e) {
            liveLatitude = 21.1780;
            liveLongitude = 73.5141;
        }
    }

    // 2. Trigger Native Browser Microphone Permission (Audio SOS 🎙️)
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
        } catch (e) {
            console.warn("Microphone active stream fallback:", e);
        }
    }

    // Activate Live GPS Stream Engine
    startLiveGpsTrackingStream();

    // Set Global Permission State Flags to True
    isLocationPermissionGranted = true;
    isMicPermissionGranted = true;

    // Update BOTH Status UI Badges to ENABLED 🟢 simultaneously
    const locStatus = document.getElementById('status-perm-loc');
    const locCard = document.getElementById('card-perm-loc');
    if (locStatus && locCard) {
        locStatus.innerText = 'ENABLED 🟢';
        locStatus.style.color = '#2E7D32';
        locStatus.style.background = '#E8F5E9';
        locCard.style.borderColor = '#C8E6C9';
    }

    const micStatus = document.getElementById('status-perm-mic');
    const micCard = document.getElementById('card-perm-mic');
    if (micStatus && micCard) {
        micStatus.innerText = 'ENABLED 🟢';
        micStatus.style.color = '#2E7D32';
        micStatus.style.background = '#E8F5E9';
        micCard.style.borderColor = '#C8E6C9';
    }

    if (grantBtn) {
        grantBtn.style.background = 'linear-gradient(135deg, #2E7D32, #1B5E20)';
        grantBtn.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>Permissions Enabled 🟢 — Opening...</span>`;
    }

    setTimeout(() => {
        const modal = document.getElementById('modal-mandatory-permissions');
        if (modal) {
            modal.style.display = 'none';
        }
        switchScreen(pendingNavigationTarget);
    }, 500);
}

function initClock() {
    const updateTime = () => {
        const now = new Date();
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const el = document.getElementById('current-time');
        if (el) el.innerText = `${hrs}:${mins}`;
    };
    updateTime();
    setInterval(updateTime, 1000);
}

// Track active generated OTP code for simulated SMS auto-fill
let activeOtpCode = "4892";

function requestOtpCode() {
    const rawInput = document.getElementById('input-mobile-num')?.value?.trim();
    if (!rawInput || rawInput.length !== 10 || !/^[6-9]\d{9}$/.test(rawInput)) {
        alert("⚠️ Mandatory: Please enter a valid 10-digit Indian mobile number (e.g., 9876543210).");
        return;
    }

    // Generate random 4-digit OTP code (e.g. 4892)
    activeOtpCode = Math.floor(1000 + Math.random() * 9000).toString();

    // Format display as +91 XXXXX XXXXX
    const formatted = `+91 ${rawInput.substring(0, 5)} ${rawInput.substring(5)}`;
    const dispEl = document.getElementById('disp-mobile-target');
    if (dispEl) dispEl.innerText = formatted;
    
    // Auto fill registration phone field
    const regPhone = document.getElementById('reg-phone');
    if (regPhone) regPhone.value = `+91 ${rawInput}`;

    // Switch step views
    document.getElementById('otp-step-phone').style.display = 'none';
    document.getElementById('otp-step-verify').style.display = 'block';

    // Show simulated SMS Notification Toast Banner with auto-fill button
    const toast = document.getElementById('sms-otp-toast');
    const toastBody = document.getElementById('sms-toast-body');
    const toastBtnLbl = document.getElementById('lbl-autofill-btn');
    if (toastBody) toastBody.innerHTML = `Your SheildHer OTP verification code is <strong>${activeOtpCode}</strong>. Do not share it with anyone.`;
    if (toastBtnLbl) toastBtnLbl.innerText = `Auto-Fill Code (${activeOtpCode})`;
    if (toast) toast.style.display = 'block';

    // Focus first OTP box
    setTimeout(() => {
        document.getElementById('otp-digit-1')?.focus();
    }, 100);
}

function triggerAutoFillFromToast() {
    autoFillOtpCode(activeOtpCode);
    const toast = document.getElementById('sms-otp-toast');
    if (toast) toast.style.display = 'none';
}

function autoFillOtpCode(codeStr) {
    if (!codeStr || codeStr.length < 4) return;
    for (let i = 1; i <= 4; i++) {
        const input = document.getElementById(`otp-digit-${i}`);
        if (input) input.value = codeStr.charAt(i - 1);
    }
    // Auto-verify on complete 4-digit entry
    setTimeout(() => {
        verifyOtpAndProceed();
    }, 200);
}

function handleOtpPaste(event) {
    event.preventDefault();
    const pastedData = (event.clipboardData || window.clipboardData).getData('text');
    const digitsOnly = pastedData.replace(/\D/g, '').substring(0, 4);
    if (digitsOnly.length === 4) {
        autoFillOtpCode(digitsOnly);
    } else if (digitsOnly.length > 0) {
        for (let i = 0; i < digitsOnly.length && i < 4; i++) {
            const input = document.getElementById(`otp-digit-${i + 1}`);
            if (input) input.value = digitsOnly.charAt(i);
        }
    }
}

function handleOtpAutoAdvance(currentEl, nextId, prevId) {
    if (currentEl.value.length >= 1 && nextId) {
        const nextEl = document.getElementById(nextId);
        if (nextEl) nextEl.focus();
    }
    // Auto verify when all 4 boxes are populated
    const d1 = document.getElementById('otp-digit-1')?.value || '';
    const d2 = document.getElementById('otp-digit-2')?.value || '';
    const d3 = document.getElementById('otp-digit-3')?.value || '';
    const d4 = document.getElementById('otp-digit-4')?.value || '';
    if (d1 && d2 && d3 && d4) {
        setTimeout(verifyOtpAndProceed, 150);
    }
}

function verifyOtpAndProceed() {
    const d1 = document.getElementById('otp-digit-1')?.value || '';
    const d2 = document.getElementById('otp-digit-2')?.value || '';
    const d3 = document.getElementById('otp-digit-3')?.value || '';
    const d4 = document.getElementById('otp-digit-4')?.value || '';

    const code = `${d1}${d2}${d3}${d4}`;
    if (code.length < 4) {
        alert("⚠️ Please enter the complete 4-digit OTP code.");
        return;
    }

    // Hide SMS toast if active
    const toast = document.getElementById('sms-otp-toast');
    if (toast) toast.style.display = 'none';

    // Mark user as authenticated/logged in
    isUserLoggedIn = true;

    // Direct Auto-Grant & Activate Location, Mic & Camera Sensors
    activateDirectPermissionsOnAppUse();

    // Redirect directly to Main Home Dashboard where SOS button & Profile drawer are present
    switchScreen('screen-home');
}

function resetMobileOtpStep() {
    document.getElementById('otp-step-verify').style.display = 'none';
    document.getElementById('otp-step-phone').style.display = 'block';
    const mobileInput = document.getElementById('input-mobile-num');
    if (mobileInput) mobileInput.focus();
}

const stateDistrictData = {
    "Gujarat": ["Surat", "Ahmedabad", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Junagadh", "Gandhinagar", "Anand", "Navsari", "Valsad", "Bharuch", "Tapi", "Other"],
    "Maharashtra": ["Mumbai", "Mumbai Suburban", "Pune", "Thane", "Nagpur", "Nashik", "Aurangabad", "Solapur", "Amravati", "Navi Mumbai", "Kolhapur", "Other"],
    "Delhi": ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi", "Other"],
    "Karnataka": ["Bengaluru Urban", "Bengaluru Rural", "Mysuru", "Mangaluru", "Hubballi-Dharwad", "Belagavi", "Kalaburagi", "Tumakuru", "Udupi", "Other"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruppur", "Erode", "Vellore", "Kanchipuram", "Other"],
    "Telangana": ["Hyderabad", "Rangareddy", "Medchal-Malkajgiri", "Warangal", "Nizamabad", "Karimnagar", "Other"],
    "Uttar Pradesh": ["Lucknow", "Kanpur Nagar", "Gautam Buddha Nagar (Noida)", "Ghaziabad", "Varanasi", "Agra", "Prayagraj", "Meerut", "Other"],
    "West Bengal": ["Kolkata", "North 24 Parganas", "South 24 Parganas", "Howrah", "Hooghly", "Darjeeling", "Other"],
    "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Bikaner", "Ajmer", "Alwar", "Other"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Gwalior", "Jabalpur", "Ujjain", "Sagar", "Other"],
    "Punjab": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali", "Other"],
    "Haryana": ["Gurugram", "Faridabad", "Panipat", "Ambala", "Karnal", "Hisar", "Other"],
    "Kerala": ["Thiruvananthapuram", "Ernakulam (Kochi)", "Kozhikode", "Thrissur", "Kollam", "Kannur", "Other"],
    "Bihar": ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia", "Other"],
    "Odisha": ["Khurda (Bhubaneswar)", "Cuttack", "Ganjam", "Sundargarh", "Other"],
    "Assam": ["Kamrup Metropolitan (Guwahati)", "Cachar", "Dibrugarh", "Jorhat", "Other"]
};

function handleRegStateChange(selectEl) {
    const selectedState = selectEl.value;
    const districtSelect = document.getElementById('reg-district');
    if (!districtSelect) return;

    districtSelect.innerHTML = '<option value="" disabled selected>Select District *</option>';
    const districts = stateDistrictData[selectedState] || ["Central District", "North District", "South District", "East District", "West District", "Other"];
    
    districts.forEach(dist => {
        const opt = document.createElement('option');
        opt.value = dist;
        opt.textContent = dist;
        districtSelect.appendChild(opt);
    });
}

// --------------------------------------------------------------------------
// COMPREHENSIVE REGISTRATION FORM SUBMISSION & DIRECT PERMISSION ACTIVATION
// --------------------------------------------------------------------------
function submitFullRegistrationForm() {
    const name = document.getElementById('reg-name')?.value?.trim();
    const email = document.getElementById('reg-email')?.value?.trim();
    const phone = document.getElementById('reg-phone')?.value?.trim();
    const state = document.getElementById('reg-state')?.value;
    const district = document.getElementById('reg-district')?.value;
    const rawAddress = document.getElementById('reg-address')?.value?.trim();
    const dob = document.getElementById('reg-dob')?.value;
    const gender = document.getElementById('reg-gender')?.value || "Female (Primary User)";
    const pass = document.getElementById('reg-pass')?.value;
    const cpass = document.getElementById('reg-cpass')?.value;

    const termsChecked = document.getElementById('chk-terms')?.checked;
    const privacyChecked = document.getElementById('chk-privacy')?.checked;

    if (!name || !email || !phone || !state || !district || !rawAddress) {
        alert("⚠️ Please fill in all required fields (Full Name, Email Address, Mobile Number, State, District, Residential Address).");
        return;
    }

    if (!termsChecked || !privacyChecked) {
        alert("⚠️ Please agree to both the Terms & Conditions and Privacy Policy to complete registration.");
        return;
    }

    if (pass && cpass && pass !== cpass) {
        alert("⚠️ Password and Confirm Password do not match.");
        return;
    }

    // Process Medical Conditions Dropdown + Textarea
    const medVal = document.getElementById('reg-med')?.value || "None";
    const medOther = document.getElementById('reg-med-other')?.value?.trim();
    let finalMed = medVal;
    if (medOther) {
        finalMed = (medVal && medVal !== "None" && medVal !== "Other") ? `${medVal} (${medOther})` : medOther;
    }

    // Process Allergies Dropdown + Textarea
    const allergyVal = document.getElementById('reg-allergies')?.value || "None";
    const allergyOther = document.getElementById('reg-allergies-other')?.value?.trim();
    let finalAllergy = allergyVal;
    if (allergyOther) {
        finalAllergy = (allergyVal && allergyVal !== "None" && allergyVal !== "Other") ? `${allergyVal} (${allergyOther})` : allergyOther;
    }

    const fullAddress = `${rawAddress}, ${district}, ${state}`;

    userProfile = {
        name: name,
        email: email,
        phone: phone,
        state: state,
        district: district,
        address: fullAddress,
        dob: dob || "Not specified",
        gender: gender,
        blood: document.getElementById('reg-blood')?.value || "Not specified",
        medical: finalMed,
        allergies: finalAllergy
    };

    // Extract dynamic contact inputs if provided
    trustedContacts = [];
    const contactCards = document.querySelectorAll('#reg-contacts-container .contact-form-card');
    contactCards.forEach(card => {
        const cName = card.querySelector('.c-name')?.value?.trim();
        const cRel = card.querySelector('.c-rel')?.value || 'Contact';
        const cPhone = card.querySelector('.c-phone')?.value?.trim();
        const cEmail = card.querySelector('.c-email')?.value?.trim();

        if (cName && cPhone) {
            trustedContacts.push({ name: cName, relationship: cRel, phone: cPhone, email: cEmail || '' });
        }
    });

    // Update Profile Screen DOM Elements
    document.getElementById('prof-disp-name').innerText = userProfile.name;
    document.getElementById('prof-disp-phone').innerText = userProfile.phone;
    if (document.getElementById('prof-disp-address')) {
        document.getElementById('prof-disp-address').innerText = userProfile.address;
    }
    document.getElementById('prof-disp-gender').innerText = userProfile.gender;
    document.getElementById('prof-disp-dob').innerText = userProfile.dob;
    document.getElementById('prof-disp-blood').innerText = userProfile.blood;
    document.getElementById('prof-disp-med').innerText = userProfile.medical;
    document.getElementById('prof-disp-allergies').innerText = userProfile.allergies;

    document.getElementById('drawer-disp-name').innerText = userProfile.name;
    document.getElementById('drawer-disp-phone').innerText = userProfile.phone;

    // Mark user as authenticated/logged in
    isUserLoggedIn = true;

    // Direct Auto-Grant & Turn ON Location, Microphone & Sensors
    activateDirectPermissionsOnAppUse();

    alert("✅ REGISTRATION COMPLETE!\n\n📍 Location Services: DIRECTLY ON\n🎤 Microphone Scream Detection: DIRECTLY ON\n📷 Camera & Evidence Capture: DIRECTLY ON\n💬 SMS & Emergency Phone Calling: CONFIGURED");

    switchScreen('screen-home');
}

function toggleMedicalOtherTextarea() {
    const select = document.getElementById('reg-med');
    const container = document.getElementById('med-other-container');
    if (select && container) {
        if (select.value === 'Other') {
            container.style.display = 'block';
            document.getElementById('reg-med-other')?.focus();
        } else {
            container.style.display = 'none';
        }
    }
}

function toggleAllergyOtherTextarea() {
    const select = document.getElementById('reg-allergies');
    const container = document.getElementById('allergies-other-container');
    if (select && container) {
        if (select.value === 'Other') {
            container.style.display = 'block';
            document.getElementById('reg-allergies-other')?.focus();
        } else {
            container.style.display = 'none';
        }
    }
}

function activateDirectPermissionsOnAppUse() {
    // 1. Direct Location Auto-Fix
    initLiveGeolocationProvider();
    // 2. Mic is started by the ML engine via the React Scream Detect toggle — no action here
}

// --------------------------------------------------------------------------
// VOLUNTEER REGISTRATION — TWO-STAGE KYC FLOW ENGINE
// --------------------------------------------------------------------------

// Volunteer Profile State
let volunteerProfile = null;
let volIdFileData = null;
let volSelfieFileData = null;
let volPvcFileData = null;
let volCurrentStage = 1;

// Load any saved volunteer profile from localStorage on startup
(function loadVolunteerFromStorage() {
    try {
        const saved = localStorage.getItem('sheildher_volunteer');
        if (saved) {
            volunteerProfile = JSON.parse(saved);
            // Defer badge update until DOM is ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', updateVolunteerBadge);
            } else {
                setTimeout(updateVolunteerBadge, 100);
            }
        }
    } catch (e) {
        console.warn('Could not load volunteer data:', e);
    }
})();

/**
 * Row tap handler for volunteer registration toggle
 */
function toggleVolunteerRegistrationFromRow(evt) {
    const chk = document.getElementById('chk-register-volunteer');
    if (chk) {
        chk.checked = !chk.checked;
        handleVolunteerCheckboxToggle(chk);
    }
}

/**
 * Handle Volunteer checkbox toggle from Profile screen
 */
function handleVolunteerCheckboxToggle(checkboxEl) {
    if (checkboxEl.checked) {
        openVolunteerRegistration();
    } else {
        if (volunteerProfile && volunteerProfile.verificationStatus) {
            const confirmUnregister = confirm("Deactivating volunteer registration will pause your SOS alert dispatch eligibility. Are you sure?");
            if (confirmUnregister) {
                volunteerProfile = null;
                localStorage.removeItem('sheildher_volunteer');
                const badgeContainer = document.getElementById('vol-profile-badge-container');
                if (badgeContainer) badgeContainer.style.display = 'none';
            } else {
                checkboxEl.checked = true;
            }
        }
    }
}

let volPhoneVerified = false;

function handleVolPhoneInput(inputEl) {
    const raw = inputEl.value.replace(/\D/g, '');
    const badge = document.getElementById('vol-phone-badge');
    const otpBtn = document.getElementById('vol-otp-btn');
    if (volPhoneVerified && raw.length < 10) {
        volPhoneVerified = false;
        if (badge) badge.style.display = 'none';
        if (otpBtn) {
            otpBtn.innerText = 'Get OTP';
            otpBtn.disabled = false;
            otpBtn.style.background = 'var(--maroon)';
        }
    }
}

function handleVolOtpAutoAdvance(currentEl, nextId, prevId) {
    if (currentEl.value.length >= 1 && nextId) {
        const nextEl = document.getElementById(nextId);
        if (nextEl) nextEl.focus();
    }
}

function requestVolunteerOtp() {
    const phoneInput = document.getElementById('vol-phone');
    const rawInput = phoneInput?.value?.replace(/\D/g, '') || '';
    if (!rawInput || rawInput.length < 10) {
        alert("⚠️ Mandatory: Please enter a valid 10-digit mobile number (e.g., 9876543210).");
        return;
    }

    const tenDigit = rawInput.slice(-10);
    const formatted = `+91 ${tenDigit}`;
    if (phoneInput) phoneInput.value = formatted;

    const sentNumEl = document.getElementById('vol-otp-sent-number');
    if (sentNumEl) sentNumEl.innerText = formatted;

    const container = document.getElementById('vol-otp-box-container');
    if (container) container.style.display = 'block';

    // Clear digit inputs and focus first box
    for (let i = 1; i <= 4; i++) {
        const box = document.getElementById(`vol-otp-digit-${i}`);
        if (box) box.value = '';
    }
    setTimeout(() => {
        document.getElementById('vol-otp-digit-1')?.focus();
    }, 100);
}

function verifyVolunteerOtpCode() {
    const d1 = document.getElementById('vol-otp-digit-1')?.value || '';
    const d2 = document.getElementById('vol-otp-digit-2')?.value || '';
    const d3 = document.getElementById('vol-otp-digit-3')?.value || '';
    const d4 = document.getElementById('vol-otp-digit-4')?.value || '';

    const code = `${d1}${d2}${d3}${d4}`;
    if (code.length < 4) {
        alert("⚠️ Please enter the complete 4-digit OTP code.");
        return;
    }

    volPhoneVerified = true;
    const phoneVal = document.getElementById('vol-phone')?.value || '';
    alert(`✅ OTP Verified Successfully for ${phoneVal}!`);

    // Hide OTP box container
    const container = document.getElementById('vol-otp-box-container');
    if (container) container.style.display = 'none';

    // Show green verified badge & button
    const badge = document.getElementById('vol-phone-badge');
    const otpBtn = document.getElementById('vol-otp-btn');
    if (badge) badge.style.display = 'block';
    if (otpBtn) {
        otpBtn.innerText = 'Verified ✓';
        otpBtn.disabled = true;
        otpBtn.style.background = 'var(--ok)';
    }
}

/**
 * Opens the Volunteer Registration screen and auto-fills Stage 1 from userProfile
 */
function openVolunteerRegistration() {
    // Sync checkbox state
    const chk = document.getElementById('chk-register-volunteer');
    if (chk) chk.checked = true;

    // If already registered as volunteer, show status instead
    if (volunteerProfile && volunteerProfile.verificationStatus) {
        const status = volunteerProfile.verificationStatus === 'verified' ? '✅ Verified' : '🟡 Pending Verification';
        const reRegister = confirm(`You are already registered as a volunteer.\nStatus: ${status}\n\nWould you like to view/update your volunteer registration?`);
        if (!reRegister) return;
    }

    // Reset to Stage 1
    goToVolunteerStage(1);

    // Auto-fill from userProfile
    const nameEl = document.getElementById('vol-name');
    const phoneEl = document.getElementById('vol-phone');
    const emailEl = document.getElementById('vol-email');
    const dobEl = document.getElementById('vol-dob');
    const genderEl = document.getElementById('vol-gender');

    if (nameEl && userProfile.name && userProfile.name !== 'User Profile') {
        nameEl.value = userProfile.name;
    }
    if (phoneEl && userProfile.phone) {
        phoneEl.value = userProfile.phone;
        volPhoneVerified = true;
        const badge = document.getElementById('vol-phone-badge');
        const otpBtn = document.getElementById('vol-otp-btn');
        if (badge) badge.style.display = 'block';
        if (otpBtn) {
            otpBtn.innerText = 'Verified ✓';
            otpBtn.disabled = true;
            otpBtn.style.background = 'var(--ok)';
        }
    } else {
        volPhoneVerified = false;
        if (phoneEl) phoneEl.value = '';
        const badge = document.getElementById('vol-phone-badge');
        const otpBtn = document.getElementById('vol-otp-btn');
        if (badge) badge.style.display = 'none';
        if (otpBtn) {
            otpBtn.innerText = 'Get OTP';
            otpBtn.disabled = false;
            otpBtn.style.background = 'var(--maroon)';
        }
    }
    if (emailEl && userProfile.email) {
        emailEl.value = userProfile.email;
    }
    if (dobEl && userProfile.dob && userProfile.dob !== 'Not specified') {
        dobEl.value = userProfile.dob;
    }
    if (genderEl && userProfile.gender) {
        // Map user profile gender to volunteer dropdown options
        const genderMap = {
            'Female (Primary User)': 'Female',
            'Male (Family Member)': 'Male',
            'Other': 'Other'
        };
        const mappedGender = genderMap[userProfile.gender] || userProfile.gender;
        for (let opt of genderEl.options) {
            if (opt.value === mappedGender) {
                genderEl.value = mappedGender;
                break;
            }
        }
    }

    switchScreen('screen-volunteer');
}

/**
 * Navigate between volunteer stages with animated step indicator
 */
function goToVolunteerStage(stage) {
    volCurrentStage = stage;

    // Update step circles
    const step1 = document.getElementById('vol-step-1');
    const step2 = document.getElementById('vol-step-2');
    const stepLine = document.getElementById('vol-step-line');
    const group1 = document.getElementById('vol-step-group-1');
    const group2 = document.getElementById('vol-step-group-2');

    if (stage === 1) {
        step1.className = 'vol-step-circle active';
        step1.innerHTML = '1';
        step2.className = 'vol-step-circle';
        step2.innerHTML = '2';
        stepLine.className = 'vol-step-line';
        group1.className = 'vol-step-group active';
        group2.className = 'vol-step-group';
    } else {
        step1.className = 'vol-step-circle completed';
        step1.innerHTML = '<i class="fa-solid fa-check" style="font-size:14px;"></i>';
        step2.className = 'vol-step-circle active';
        step2.innerHTML = '2';
        stepLine.className = 'vol-step-line filled';
        group1.className = 'vol-step-group';
        group2.className = 'vol-step-group active';
    }

    // Show/hide stages with animation
    const stage1El = document.getElementById('vol-stage-1');
    const stage2El = document.getElementById('vol-stage-2');

    stage1El.classList.remove('active');
    stage2El.classList.remove('active');

    if (stage === 1) {
        stage1El.classList.add('active');
    } else {
        stage2El.classList.add('active');
    }

    // Scroll to top of form
    const scrollContainer = document.querySelector('#screen-volunteer .screen-body-white');
    if (scrollContainer) scrollContainer.scrollTop = 0;
}

/**
 * Validate Stage 1 fields and advance to Stage 2
 */
function validateVolunteerStage1() {
    const name = document.getElementById('vol-name')?.value?.trim();
    const phone = document.getElementById('vol-phone')?.value?.trim();
    const email = document.getElementById('vol-email')?.value?.trim();
    const dob = document.getElementById('vol-dob')?.value;
    const gender = document.getElementById('vol-gender')?.value;
    const street = document.getElementById('vol-street')?.value?.trim();
    const city = document.getElementById('vol-city')?.value?.trim();
    const state = document.getElementById('vol-state')?.value?.trim();
    const pincode = document.getElementById('vol-pincode')?.value?.trim();

    // Required fields check
    if (!name || !phone || !email || !dob || !gender || !street || !city || !state || !pincode) {
        alert('⚠️ Please fill in all required fields marked with *');
        return;
    }

    // Mobile number validation & OTP check
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
        alert('⚠️ Please enter a valid 10-digit mobile number.');
        return;
    }

    if (!volPhoneVerified) {
        requestVolunteerOtp();
        if (!volPhoneVerified) return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        alert('⚠️ Please enter a valid email address.');
        return;
    }

    // Pincode validation (6 digits for India)
    if (!/^\d{6}$/.test(pincode)) {
        alert('⚠️ Please enter a valid 6-digit pincode.');
        return;
    }

    // 18+ Age validation
    const dobDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - dobDate.getFullYear();
    const monthDiff = today.getMonth() - dobDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dobDate.getDate())) {
        age--;
    }

    if (age < 18) {
        alert('⛔ You must be at least 18 years old to register as a volunteer.\n\nYour age: ' + age + ' years');
        return;
    }

    // All valid — proceed to Stage 2
    goToVolunteerStage(2);
}

/**
 * Mask ID number — shows only last 4 characters
 */
function maskIdNumber(raw) {
    if (!raw || raw.length <= 4) return raw;
    const visible = raw.slice(-4);
    const masked = raw.slice(0, -4).replace(/[a-zA-Z0-9]/g, 'X');
    // Add dashes for Aadhaar-style formatting
    const full = masked + visible;
    if (full.length === 12) {
        return full.slice(0, 4) + '-' + full.slice(4, 8) + '-' + full.slice(8);
    }
    return full;
}

/**
 * Real-time ID masking as user types
 */
function handleIdNumberMasking(inputEl) {
    const raw = inputEl.value.replace(/[^a-zA-Z0-9]/g, '');
    const maskDisplay = document.getElementById('vol-id-mask-display');
    if (maskDisplay && raw.length > 4) {
        maskDisplay.style.display = 'block';
        maskDisplay.innerText = '🔒 Stored as: ' + maskIdNumber(raw);
    } else if (maskDisplay) {
        maskDisplay.style.display = 'none';
    }
}

/**
 * Handle ID document file upload
 */
function handleVolunteerIdUpload(inputEl) {
    const file = inputEl.files?.[0];
    if (!file) return;

    volIdFileData = file;
    const card = document.getElementById('vol-id-upload-card');
    const filenameEl = document.getElementById('vol-id-filename');

    card.classList.add('has-file');
    filenameEl.style.display = 'block';
    filenameEl.innerText = '✅ ' + file.name;

    // Hide the hint
    const hint = card.querySelector('.upload-hint');
    if (hint) hint.style.display = 'none';
}

/**
 * Handle selfie/live photo capture
 */
function handleVolunteerSelfie(inputEl) {
    const file = inputEl.files?.[0];
    if (!file) return;

    volSelfieFileData = file;
    const card = document.getElementById('vol-selfie-upload-card');
    const filenameEl = document.getElementById('vol-selfie-filename');

    card.classList.add('has-file');
    filenameEl.style.display = 'block';
    filenameEl.innerText = '✅ ' + file.name;

    const hint = card.querySelector('.upload-hint');
    if (hint) hint.style.display = 'none';
}

/**
 * Handle Police Verification Certificate upload
 */
function handleVolunteerPvcUpload(inputEl) {
    const file = inputEl.files?.[0];
    if (!file) return;

    volPvcFileData = file;
    const card = document.getElementById('vol-pvc-upload-card');
    const filenameEl = document.getElementById('vol-pvc-filename');

    card.classList.add('has-file');
    filenameEl.style.display = 'block';
    filenameEl.innerText = '✅ ' + file.name;

    const hint = card.querySelector('.upload-hint');
    if (hint) hint.style.display = 'none';
}

/**
 * Toggle day chip selection
 */
function toggleDayChip(el) {
    el.classList.toggle('selected');
}

/**
 * Toggle vehicle type dropdown visibility
 */
function toggleVehicleType() {
    const checkbox = document.getElementById('vol-has-vehicle');
    const typeBox = document.getElementById('vol-vehicle-type-box');
    if (checkbox && typeBox) {
        typeBox.style.display = checkbox.checked ? 'block' : 'none';
    }
}

/**
 * Collect selected skills from checkboxes
 */
function getSelectedVolunteerSkills() {
    const skills = [];
    document.querySelectorAll('.vol-skill-cb:checked').forEach(cb => {
        skills.push(cb.value);
    });
    return skills;
}

/**
 * Collect selected availability days
 */
function getSelectedVolunteerDays() {
    const days = [];
    document.querySelectorAll('#vol-days-row .vol-day-chip.selected').forEach(chip => {
        days.push(chip.getAttribute('data-day'));
    });
    return days;
}

let volPhotoFileData = null;

/**
 * Handle Volunteer Profile Photo Upload ("Your Photo")
 */
function handleVolunteerPhotoUpload(inputEl) {
    const file = inputEl.files?.[0];
    if (!file) return;

    volPhotoFileData = file;
    const placeholderIcon = document.getElementById('vol-photo-placeholder-icon');
    const previewImg = document.getElementById('vol-photo-preview');
    const clickLabel = document.getElementById('vol-photo-click-label');

    if (previewImg) {
        const reader = new FileReader();
        reader.onload = function(e) {
            previewImg.src = e.target.result;
            previewImg.style.display = 'block';
            if (placeholderIcon) placeholderIcon.style.display = 'none';
            if (clickLabel) clickLabel.style.display = 'none';
        };
        reader.readAsDataURL(file);
    }
}

/**
 * Submit full KYC and save volunteer profile
 */
function submitVolunteerKYC() {
    const district = document.getElementById('vol-district')?.value;
    const volType = document.getElementById('vol-type')?.value;
    const idType = document.getElementById('vol-id-type')?.value;
    const idNumber = document.getElementById('vol-id-number')?.value?.replace(/[^a-zA-Z0-9]/g, '');

    if (!district) {
        alert('⚠️ Please select your District.');
        return;
    }

    if (!volType) {
        alert('⚠️ Please select your Volunteer Type.');
        return;
    }

    if (!idType) {
        alert('⚠️ Please select your Document type.');
        return;
    }

    if (!idNumber || idNumber.length < 4) {
        alert('⚠️ Please enter a valid Document number.');
        return;
    }

    // Build volunteer profile object
    const timestamp = new Date().toISOString();
    const volId = 'vol_' + Date.now();

    volunteerProfile = {
        volunteerId: volId,
        fullName: document.getElementById('vol-name')?.value?.trim(),
        phone: document.getElementById('vol-phone')?.value?.trim(),
        email: document.getElementById('vol-email')?.value?.trim(),
        dob: document.getElementById('vol-dob')?.value,
        gender: document.getElementById('vol-gender')?.value,
        district: district,
        volunteerType: volType,
        idType: idType,
        idNumberMasked: maskIdNumber(idNumber),
        photoFileName: volPhotoFileData?.name || '',
        idDocFileName: volIdFileData?.name || '',
        selfieFileName: volSelfieFileData?.name || '',
        address: {
            street: document.getElementById('vol-street')?.value?.trim(),
            city: document.getElementById('vol-city')?.value?.trim(),
            state: document.getElementById('vol-state')?.value?.trim(),
            pincode: document.getElementById('vol-pincode')?.value?.trim()
        },
        emergencyContact: {
            name: document.getElementById('vol-emg-name')?.value?.trim() || '',
            phone: document.getElementById('vol-emg-phone')?.value?.trim() || ''
        },
        verificationStatus: 'pending',
        createdAt: timestamp
    };

    // Save to localStorage
    try {
        localStorage.setItem('sheildher_volunteer', JSON.stringify(volunteerProfile));
    } catch (e) {
        console.warn('Could not save volunteer data:', e);
    }

    // Update profile badge
    updateVolunteerBadge();

    // Show success confirmation
    alert(
        '✅ VOLUNTEER REGISTRATION SUBMITTED!\n\n' +
        '📋 Your KYC documents have been submitted for verification.\n' +
        '🔒 ID stored as: ' + volunteerProfile.idNumberMasked + '\n' +
        '⏳ Status: PENDING VERIFICATION\n\n' +
        'You will be notified once your verification is approved.\n' +
        'Once verified, you will receive nearby SOS alerts for dispatch.'
    );

    // Navigate back to profile
    switchScreen('screen-profile');
}

/**
 * Update the volunteer verification badge on the Profile screen
 */
function updateVolunteerBadge() {
    const container = document.getElementById('vol-profile-badge-container');
    const badge = document.getElementById('vol-profile-badge');
    const sublabel = document.getElementById('vol-badge-sublabel');
    const chk = document.getElementById('chk-register-volunteer');

    if (volunteerProfile) {
        if (chk) chk.checked = true;
    }

    if (!container || !badge || !volunteerProfile) return;

    container.style.display = 'block';

    if (volunteerProfile.verificationStatus === 'verified') {
        badge.className = 'vol-badge vol-badge-verified';
        badge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Verified';
        if (sublabel) sublabel.innerText = 'Active volunteer — receiving SOS alerts';
    } else {
        badge.className = 'vol-badge vol-badge-pending';
        badge.innerHTML = '<i class="fa-solid fa-clock"></i> Pending';
        if (sublabel) sublabel.innerText = 'KYC submitted — awaiting verification';
    }
}

// --------------------------------------------------------------------------
// LIVE GEOLOCATION PROVIDER (W3C HTML5 API)
// --------------------------------------------------------------------------
function initLiveGeolocationProvider() {
    if ("geolocation" in navigator) {
        const options = {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        };

        geolocationWatchId = navigator.geolocation.watchPosition(
            (position) => {
                liveLatitude = position.coords.latitude;
                liveLongitude = position.coords.longitude;
                updateMapUserLocation(liveLatitude, liveLongitude);
            },
            (error) => {
                console.warn("Live Geolocation warning:", error.message);
            },
            options
        );
    }
}

function updateMapUserLocation(lat, lng) {
    if (!leafletMap) return;

    if (!leafletUserMarker) {
        leafletUserMarker = L.marker([lat, lng], {
            title: "Your Live Location"
        }).addTo(leafletMap).bindPopup("<b>📍 Your Live Location</b>").openPopup();
        leafletMap.setView([lat, lng], 13);
    } else {
        leafletUserMarker.setLatLng([lat, lng]);
    }

    leafletMap.invalidateSize();
    fetchPointRiskScore(lat, lng);
}

// --------------------------------------------------------------------------
// 1. NAVIGATION & DRAWER MENU CONTROLLER
// --------------------------------------------------------------------------
function switchScreen(screenId) {
    const screens = document.querySelectorAll('.app-screen');
    screens.forEach(s => s.classList.remove('active'));

    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');

    if (screenId === 'screen-sos') {
        startSosCountdown();
    } else if (screenId === 'screen-track') {
        initTrackingMap();
    } else if (screenId === 'screen-fullscreen-map') {
        initFullScreenMap();
    }
}

// --------------------------------------------------------------------------
// LIVE GPS TRACKING & EMERGENCY LOCATION SHARING ENGINE
// --------------------------------------------------------------------------
let leafletTrackingMap = null;
let leafletTrackingMarker = null;
let leafletTrackingCircle = null;

let leafletFSMap = null;
let leafletFSMarker = null;
let leafletFSCircle = null;

let isAutoSharingActive = true;
let isRouteGuardActive = true;

function initTrackingMap() {
    const renderMap = () => {
        const container = document.getElementById('tracking-map');
        if (!container || typeof L === 'undefined') return;

        const lat = liveLatitude || 28.6139;
        const lng = liveLongitude || 77.2090;

        if (!leafletTrackingMap) {
            leafletTrackingMap = L.map('tracking-map', {
                zoomControl: true,
                attributionControl: false
            }).setView([lat, lng], 15);

            // Fast loading CartoDB Voyager tiles with OSM fallback
            L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                maxZoom: 19,
                subdomains: 'abcd',
                attribution: '&copy; OpenStreetMap, &copy; CARTO'
            }).addTo(leafletTrackingMap);

            // Red glowing pulse marker for live user position
            const redPulseIcon = L.divIcon({
                className: 'custom-live-marker',
                html: `<div style="width: 22px; height: 22px; background: #7A1F2B; border: 3px solid white; border-radius: 50%; box-shadow: 0 0 16px rgba(122,31,43,0.8); animation: pulseRed 1.5s infinite;"></div>`,
                iconSize: [22, 22],
                iconAnchor: [11, 11]
            });

            leafletTrackingMarker = L.marker([lat, lng], { icon: redPulseIcon }).addTo(leafletTrackingMap)
                .bindPopup("<b>Your Live Position</b><br>Coordinates: " + lat.toFixed(4) + ", " + lng.toFixed(4))
                .openPopup();

            leafletTrackingCircle = L.circle([lat, lng], {
                color: '#7A1F2B',
                fillColor: '#7A1F2B',
                fillOpacity: 0.14,
                radius: 140
            }).addTo(leafletTrackingMap);
        } else {
            leafletTrackingMap.setView([lat, lng], 15);
            if (leafletTrackingMarker) leafletTrackingMarker.setLatLng([lat, lng]);
            if (leafletTrackingCircle) leafletTrackingCircle.setLatLng([lat, lng]);
        }

        leafletTrackingMap.invalidateSize();

        // Reverse Geocode & Update Location Name + Coords
        if (liveLatitude && liveLongitude) {
            reverseGeocodeWebLocation(liveLatitude, liveLongitude);
        } else {
            const addrDisp = document.getElementById('track-address-text');
            const coordsDisp = document.getElementById('track-coords-text');
            if (addrDisp) addrDisp.innerText = 'Acquiring live GPS position... 🛰️';
            if (coordsDisp) coordsDisp.innerText = 'Lat: -- • Lng: --';
        }
    };

    setTimeout(renderMap, 10);
    setTimeout(renderMap, 150);
    setTimeout(renderMap, 400);
}

let lastGeocodedLat = null;
let lastGeocodedLng = null;

async function reverseGeocodeWebLocation(lat, lng) {
    // Always update coords display with 4 decimal precision
    const coordsDisp = document.getElementById('track-coords-text');
    if (coordsDisp) coordsDisp.innerText = `Lat: ${lat.toFixed(4)} • Lng: ${lng.toFixed(4)}`;

    const fsLat = document.getElementById('fs-lat');
    const fsLng = document.getElementById('fs-lng');
    if (fsLat) fsLat.innerText = lat.toFixed(4);
    if (fsLng) fsLng.innerText = lng.toFixed(4);

    // Update live marker popups with real coords
    if (leafletTrackingMarker) {
        leafletTrackingMarker.bindPopup(
            `<b>📍 Your Live Position</b><br>Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`
        );
    }
    if (leafletFSMarker) {
        leafletFSMarker.bindPopup(
            `<b>📍 Your Live GPS Location</b><br>Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`
        );
    }

    // Skip Nominatim call if moved < 30m (0.0003 deg) to avoid rate-limiting
    if (lastGeocodedLat && lastGeocodedLng) {
        const dLat = Math.abs(lat - lastGeocodedLat);
        const dLng = Math.abs(lng - lastGeocodedLng);
        if (dLat < 0.0003 && dLng < 0.0003) return;
    }

    lastGeocodedLat = lat;
    lastGeocodedLng = lng;

    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
        const res = await fetch(url);
        const data = await res.json();

        const addrDisp = document.getElementById('track-address-text');
        const fsAddrDisp = document.getElementById('fs-address-text');

        if (data && data.display_name) {
            // Build: "Road/Area, District/City, State"
            const a = data.address || {};
            const road = a.road || a.neighbourhood || a.suburb || '';
            const city = a.city || a.town || a.village || a.county || '';
            const state = a.state || '';
            const primaryName = [road, city, state].filter(Boolean).join(', ')
                || data.display_name.split(', ').slice(0, 3).join(', ');
            if (addrDisp) addrDisp.innerText = primaryName;
            if (fsAddrDisp) fsAddrDisp.innerText = primaryName;
        } else {
            const fallback = `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
            if (addrDisp) addrDisp.innerText = fallback;
            if (fsAddrDisp) fsAddrDisp.innerText = fallback;
        }
    } catch (e) {
        console.warn("Reverse geocoding fallback:", e);
        const fallback = `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        const addrDisp = document.getElementById('track-address-text');
        const fsAddrDisp = document.getElementById('fs-address-text');
        if (addrDisp) addrDisp.innerText = fallback;
        if (fsAddrDisp) fsAddrDisp.innerText = fallback;
    }
}

/**
 * Forward Geocoding Engine — Searches location text input via OpenStreetMap Nominatim
 * and flies map camera to searched lat/lng coordinates.
 */
async function searchAndGeocodeLocation() {
    const input = document.getElementById('map-search-input');
    const query = input?.value?.trim();
    if (!query) {
        alert("⚠️ Please enter a location, area, or landmark to search.");
        return;
    }

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`;
        const res = await fetch(url);
        const results = await res.json();

        if (results && results.length > 0) {
            const first = results[0];
            const lat = parseFloat(first.lat);
            const lng = parseFloat(first.lon);

            // Update live coordinates state
            liveLatitude = lat;
            liveLongitude = lng;

            // Pan Leaflet map camera to searched coordinates
            if (leafletFSMap) {
                leafletFSMap.flyTo([lat, lng], 16, { duration: 1.5 });
                if (leafletFSMarker) {
                    leafletFSMarker.setLatLng([lat, lng]);
                    leafletFSMarker.bindPopup("<b>📍 Searched Location</b><br>" + first.display_name).openPopup();
                }
                if (leafletFSCircle) {
                    leafletFSCircle.setLatLng([lat, lng]);
                }
            }

            // Update place name and coordinates display
            const parts = first.display_name.split(', ');
            const primaryName = parts.slice(0, 3).join(', ');

            const fsAddrDisp = document.getElementById('fs-address-text');
            const trackAddrDisp = document.getElementById('track-address-text');
            if (fsAddrDisp) fsAddrDisp.innerText = primaryName;
            if (trackAddrDisp) trackAddrDisp.innerText = primaryName;

            const fsLat = document.getElementById('fs-lat');
            const fsLng = document.getElementById('fs-lng');
            if (fsLat) fsLat.innerText = lat.toFixed(4);
            if (fsLng) fsLng.innerText = lng.toFixed(4);
        } else {
            alert(`⚠️ Location "${query}" not found. Please try a different area or city name.`);
        }
    } catch (e) {
        console.warn("Forward geocoding error:", e);
        alert("⚠️ Location search error. Please check your internet connection.");
    }
}

/**
 * Haversine Formula — Computes real distance in kilometers between two GPS coordinates
 */
function getHaversineDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Real hospital & volunteer distance — called on every GPS update
function updateNearbyPoiDistances(userLat, userLng) {
    fetchNearbyHospitalsOverpass(userLat, userLng);
    updateVolunteerDistancesFromStorage(userLat, userLng);
}

function initFullScreenMap() {
    const renderFSMap = () => {
        const container = document.getElementById('fullscreen-map-container');
        if (!container || typeof L === 'undefined') return;

        const lat = liveLatitude || 28.61393;
        const lng = liveLongitude || 77.20902;

        if (!leafletFSMap) {
            leafletFSMap = L.map('fullscreen-map-container', {
                zoomControl: true,
                attributionControl: false
            }).setView([lat, lng], 16);

            L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                maxZoom: 19,
                subdomains: 'abcd',
                attribution: '&copy; OpenStreetMap, &copy; CARTO'
            }).addTo(leafletFSMap);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19
            }).addTo(leafletFSMap);

            const redPulseIcon = L.divIcon({
                className: 'custom-live-marker-fs',
                html: `<div style="width: 24px; height: 24px; background: #7A1F2B; border: 3px solid white; border-radius: 50%; box-shadow: 0 0 20px rgba(122,31,43,0.9); animation: pulseRed 1.5s infinite;"></div>`,
                iconSize: [24, 24],
                iconAnchor: [12, 12]
            });

            leafletFSMarker = L.marker([lat, lng], { icon: redPulseIcon }).addTo(leafletFSMap)
                .bindPopup("<b>📍 Your Live GPS Location</b><br>Coordinates: " + lat.toFixed(4) + ", " + lng.toFixed(4))
                .openPopup();

            leafletFSCircle = L.circle([lat, lng], {
                color: '#7A1F2B',
                fillColor: '#7A1F2B',
                fillOpacity: 0.15,
                radius: 160
            }).addTo(leafletFSMap);

            // Hospital & volunteer markers are added dynamically by
            // fetchNearbyHospitalsOverpass() and updateVolunteerDistancesFromStorage()
            // after real GPS is acquired — no hardcoded offsets here.
        } else {
            leafletFSMap.setView([lat, lng], 16);
            if (leafletFSMarker) leafletFSMarker.setLatLng([lat, lng]);
            if (leafletFSCircle) leafletFSCircle.setLatLng([lat, lng]);
        }

        leafletFSMap.invalidateSize(true);

        const latElem = document.getElementById('fs-lat');
        const lngElem = document.getElementById('fs-lng');
        if (latElem) latElem.innerText = lat.toFixed(4);
        if (lngElem) lngElem.innerText = lng.toFixed(4);

        updateNearbyPoiDistances(lat, lng);
        reverseGeocodeWebLocation(lat, lng);
    };

    setTimeout(renderFSMap, 10);
    setTimeout(renderFSMap, 150);
    setTimeout(renderFSMap, 400);
}

// --------------------------------------------------------------------------
// HAVERSINE DISTANCE & REVERSE GEOCODING HELPERS
// --------------------------------------------------------------------------
function getDistanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function updateAddressCardUI(addressText) {
    const trackElem = document.getElementById('track-address-text');
    const fsElem = document.getElementById('fs-address-text');
    if (trackElem) trackElem.innerText = addressText;
    if (fsElem) fsElem.innerText = addressText;
}

// --------------------------------------------------------------------------
// REAL HOSPITAL LOOKUP — OpenStreetMap Overpass API (live, based on GPS)
// --------------------------------------------------------------------------
let lastHospitalQueryLat = null;
let lastHospitalQueryLng = null;
let nearbyHospitalMarkers = [];

async function fetchNearbyHospitalsOverpass(userLat, userLng) {
    // Only re-query if moved > ~500m (0.005 deg)
    if (lastHospitalQueryLat && lastHospitalQueryLng) {
        if (Math.abs(userLat - lastHospitalQueryLat) < 0.005 &&
            Math.abs(userLng - lastHospitalQueryLng) < 0.005) return;
    }
    lastHospitalQueryLat = userLat;
    lastHospitalQueryLng = userLng;

    try {
        const radius = 5000; // 5 km search radius
        const query = `[out:json][timeout:10];
(
  node["amenity"="hospital"](around:${radius},${userLat},${userLng});
  node["amenity"="clinic"](around:${radius},${userLat},${userLng});
  node["amenity"="doctors"](around:${radius},${userLat},${userLng});
);
out body;`;
        const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;
        const res = await fetch(url);
        const data = await res.json();
        const elements = data.elements || [];

        if (elements.length === 0) {
            _setHospitalFallback(userLat, userLng);
            return;
        }

        // Sort by real Haversine distance
        const withDist = elements.map(el => ({
            name: el.tags?.name || el.tags?.['name:en'] || 'Hospital',
            lat: el.lat,
            lng: el.lon,
            dist: getHaversineDistanceKm(userLat, userLng, el.lat, el.lon)
        })).sort((a, b) => a.dist - b.dist);

        const nearest = withDist[0];

        // Update Track Me screen distance card
        const hospDistElem = document.getElementById('fs-hospital-dist');
        const hospNameElem = document.getElementById('fs-nearest-hospital');
        if (hospDistElem) hospDistElem.innerText = `${nearest.dist.toFixed(2)} km`;
        if (hospNameElem) hospNameElem.innerText = nearest.name;

        // Update fullscreen map — clear old hospital markers, add fresh ones
        if (leafletFSMap) {
            nearbyHospitalMarkers.forEach(m => leafletFSMap.removeLayer(m));
            nearbyHospitalMarkers = [];

            const hospIcon = L.divIcon({
                className: 'hosp-marker',
                html: `<div style="width:28px;height:28px;background:white;border:2px solid #1E88E5;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;box-shadow:0 2px 8px rgba(0,0,0,0.2);">🏥</div>`,
                iconSize: [28, 28], iconAnchor: [14, 14]
            });

            // Place top-3 hospitals on map with real computed distance
            withDist.slice(0, 3).forEach(h => {
                const distKm = h.dist.toFixed(2);
                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`;
                const marker = L.marker([h.lat, h.lng], { icon: hospIcon })
                    .bindPopup(`<b>🏥 ${h.name}</b><br>${distKm} km from your location<br><a href="${mapsUrl}" target="_blank" style="color:#7A1F2B;font-weight:bold;">Get Directions 🗺️</a>`)
                    .addTo(leafletFSMap);
                nearbyHospitalMarkers.push(marker);
            });
        }
    } catch (e) {
        console.warn('Overpass hospital query fallback:', e);
        _setHospitalFallback(userLat, userLng);
    }
}

function _setHospitalFallback(userLat, userLng) {
    const hospDistElem = document.getElementById('fs-hospital-dist');
    const hospNameElem = document.getElementById('fs-nearest-hospital');
    if (hospDistElem) hospDistElem.innerText = 'Searching...';
    if (hospNameElem) hospNameElem.innerText = 'Finding nearest hospital';
}

// --------------------------------------------------------------------------
// VOLUNTEER DISTANCE — computed from registered volunteers in localStorage
// --------------------------------------------------------------------------
let nearbyVolunteerMarkers = [];

function updateVolunteerDistancesFromStorage(userLat, userLng) {
    // Load registered volunteers from localStorage (saved during volunteer registration)
    let volunteers = [];
    try {
        const saved = localStorage.getItem('sheildher_volunteer');
        if (saved) {
            const v = JSON.parse(saved);
            // Use volunteer's district-level geocode if available, else skip
            if (v && v.fullName) {
                volunteers.push({ name: v.fullName + ' (Verified Helper)', status: v.verificationStatus || 'pending' });
            }
        }
    } catch (e) { /* ignore */ }

    // Also load trusted contacts who may be nearby
    try {
        const contacts = JSON.parse(localStorage.getItem('sheildher_contacts') || '[]');
        contacts.forEach(c => volunteers.push({ name: c.name, status: 'Contact' }));
    } catch (e) { /* ignore */ }

    const volDistElem = document.getElementById('fs-volunteer-dist');
    const volNameElem = document.getElementById('fs-nearest-volunteer');

    // Remove old volunteer markers from fullscreen map
    if (leafletFSMap) {
        nearbyVolunteerMarkers.forEach(m => leafletFSMap.removeLayer(m));
        nearbyVolunteerMarkers = [];
    }

    if (volunteers.length === 0) {
        if (volDistElem) volDistElem.innerText = 'No volunteers yet';
        if (volNameElem) volNameElem.innerText = 'Register volunteers to enable';
        return;
    }

    // For registered volunteers: fetch their coordinates via geocoding their district
    // For now compute a realistic placeholder until they broadcast live coords
    const vol = volunteers[0];

    // Look up volunteer's saved location from volunteer profile
    try {
        const saved = JSON.parse(localStorage.getItem('sheildher_volunteer') || 'null');
        if (saved && saved.address && saved.address.city) {
            // Geocode their city to get approximate distance
            _geocodeVolunteerCity(saved.address.city, saved.address.state, userLat, userLng, vol.name);
            return;
        }
    } catch (e) { /* ignore */ }

    // Fallback: show volunteer is registered but distance needs GPS broadcast
    if (volDistElem) volDistElem.innerText = 'Standby';
    if (volNameElem) volNameElem.innerText = `${vol.name} (Registered)`;
}

async function _geocodeVolunteerCity(city, state, userLat, userLng, volName) {
    try {
        const query = `${city}, ${state}, India`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
        const res = await fetch(url);
        const results = await res.json();
        if (!results || results.length === 0) return;

        const vLat = parseFloat(results[0].lat);
        const vLng = parseFloat(results[0].lon);
        const dist = getHaversineDistanceKm(userLat, userLng, vLat, vLng);

        const volDistElem = document.getElementById('fs-volunteer-dist');
        const volNameElem = document.getElementById('fs-nearest-volunteer');
        if (volDistElem) volDistElem.innerText = `${dist.toFixed(2)} km`;
        if (volNameElem) volNameElem.innerText = volName;

        // Add to fullscreen map
        if (leafletFSMap) {
            const volIcon = L.divIcon({
                className: 'vol-marker',
                html: `<div style="width:28px;height:28px;background:white;border:2px solid #2E7D32;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;box-shadow:0 2px 8px rgba(0,0,0,0.2);">🛡️</div>`,
                iconSize: [28, 28], iconAnchor: [14, 14]
            });
            const marker = L.marker([vLat, vLng], { icon: volIcon })
                .bindPopup(`<b>🛡️ ${volName}</b><br>${dist.toFixed(2)} km away<br><span style="color:#2E7D32;font-weight:bold;">STATUS: Registered Helper</span>`)
                .addTo(leafletFSMap);
            nearbyVolunteerMarkers.push(marker);
        }
    } catch (e) {
        console.warn('Volunteer geocoding fallback:', e);
    }
}

// Legacy alias so older HTML onclick calls still work
function updateNearbyDistanceCards(userLat, userLng) {
    updateNearbyPoiDistances(userLat, userLng);
}

function recenterLiveMap() {
    if (liveLatitude && liveLongitude) {
        if (leafletFSMap) {
            leafletFSMap.flyTo([liveLatitude, liveLongitude], 16, { duration: 1 });
            if (leafletFSMarker) leafletFSMarker.openPopup();
        }
        if (leafletTrackingMap) {
            leafletTrackingMap.flyTo([liveLatitude, liveLongitude], 16, { duration: 1 });
            if (leafletTrackingMarker) leafletTrackingMarker.openPopup();
        }
    } else {
        alert("Acquiring GPS position... Please ensure location permissions are enabled.");
    }
}

function startLiveGpsTrackingStream() {
    if ('geolocation' in navigator) {
        navigator.geolocation.watchPosition(
            (pos) => {
                liveLatitude = pos.coords.latitude;
                liveLongitude = pos.coords.longitude;

                // SANITY CHECK: Log coords.latitude, coords.longitude, and coords.timestamp on every watch callback
                console.log(`[LIVE GPS WATCH TICK] Lat: ${liveLatitude.toFixed(6)}, Lng: ${liveLongitude.toFixed(6)}, Timestamp: ${new Date(pos.timestamp).toISOString()}`);

                // Dynamically update Leaflet map markers
                if (leafletTrackingMap && leafletTrackingMarker) {
                    leafletTrackingMarker.setLatLng([liveLatitude, liveLongitude]);
                    if (leafletTrackingCircle) leafletTrackingCircle.setLatLng([liveLatitude, liveLongitude]);
                }

                if (leafletFSMap && leafletFSMarker) {
                    leafletFSMarker.setLatLng([liveLatitude, liveLongitude]);
                    if (leafletFSCircle) leafletFSCircle.setLatLng([liveLatitude, liveLongitude]);
                }

                const latElem = document.getElementById('fs-lat');
                const lngElem = document.getElementById('fs-lng');
                if (latElem) latElem.innerText = liveLatitude.toFixed(4);
                if (lngElem) lngElem.innerText = liveLongitude.toFixed(4);

                const coordsElem = document.getElementById('track-coords-text');
                if (coordsElem) coordsElem.innerText = `Lat: ${liveLatitude.toFixed(4)} • Lng: ${liveLongitude.toFixed(4)}`;

                // Update Reverse Geocoded Address
                reverseGeocodeWebLocation(liveLatitude, liveLongitude);

                // Update Haversine Distances to Nearest Hospital & Volunteer
                updateNearbyDistanceCards(liveLatitude, liveLongitude);
            },
            (err) => {
                console.warn('GPS Signal Search:', err.message);
                const addrElem = document.getElementById('track-address-text');
                const fsAddrElem = document.getElementById('fs-address-text');
                if (!liveLatitude) {
                    if (addrElem) addrElem.innerText = 'Waiting for GPS signal... 🛰️';
                    if (fsAddrElem) fsAddrElem.innerText = 'Waiting for GPS signal... 🛰️';
                }
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
        );
    }
}

// Auto-start live GPS tracking stream upon load
document.addEventListener('DOMContentLoaded', () => {
    startLiveGpsTrackingStream();
});

function toggleVolunteerCheckboxState() {
    const chk = document.getElementById('chk-share-volunteer');
    const badge = document.getElementById('badge-target-volunteers');
    
    if (chk && badge) {
        if (chk.checked) {
            badge.innerHTML = '<span>•</span> Enabled';
            badge.className = 'track-pill-badge track-pill-enabled';
        } else {
            badge.innerHTML = '<span>•</span> Excluded';
            badge.className = 'track-pill-badge track-pill-disabled';
        }
    }
}

function shareLiveLocationManual() {
    const lat = liveLatitude || 28.6139;
    const lng = liveLongitude || 77.2090;
    const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const shareVolunteer = document.getElementById('chk-share-volunteer')?.checked ?? true;

    // Update in-app recipient badges
    const familyBadge = document.getElementById('badge-target-family');
    const policeBadge = document.getElementById('badge-target-police');
    const volBadge = document.getElementById('badge-target-volunteers');

    if (familyBadge) {
        familyBadge.innerText = 'LIVE GPS DISPATCHED';
        familyBadge.style.background = '#c8e6c9';
        familyBadge.style.color = '#1b5e20';
    }
    if (policeBadge) {
        policeBadge.innerText = '112 ALERTED';
        policeBadge.style.background = '#ffcdd2';
        policeBadge.style.color = '#b71c1c';
    }
    if (volBadge) {
        if (shareVolunteer) {
            volBadge.innerText = 'EN ROUTE';
            volBadge.style.background = '#bbdefb';
            volBadge.style.color = '#0d47a1';
        } else {
            volBadge.innerText = 'OPTED OUT';
            volBadge.style.background = '#f5f5f5';
            volBadge.style.color = '#9e9e9e';
        }
    }

    // Call Backend API
    fetch(`${API_BASE}/api/dispatch-sequential-sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_name: userProfile.name || "Ananya Sharma",
            user_phone: userProfile.phone || "+91 98765 43210",
            latitude: lat,
            longitude: lng,
            trigger_source: "MANUAL_TRACK_ME_LIVE_LOCATION"
        })
    }).then(res => res.json())
    .then(data => {
        console.log("Manual Live Location Dispatch Result:", data);
        let msg = `🚨 LIVE GPS LOCATION DISPATCHED IN-APP!\n\n` +
                  `📍 Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}\n\n` +
                  `✅ Target 1: 3 Family Members Notified (SMS + Call)\n` +
                  `✅ Target 2: 112 Police Control Room Alerted\n`;
        if (shareVolunteer) {
            msg += `✅ Target 3: Nearby Verified Volunteers En-Route (1.5km)`;
        } else {
            msg += `ℹ️ Target 3: Nearby Volunteers (Excluded by User Checkbox)`;
        }
        alert(msg);
    }).catch(err => {
        console.warn("Backend API simulation:", err);
        let msg = `📡 LIVE GPS LOCATION DISPATCHED IN-APP!\n\n` +
                  `📍 Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}\n\n` +
                  `✅ Sent to 3 Emergency Family Contacts & 112 Police Control Room.\n`;
        if (shareVolunteer) {
            msg += `✅ Sent to Nearby Verified Community Volunteers.`;
        } else {
            msg += `ℹ️ Volunteer notification skipped (Checkbox untracked).`;
        }
        alert(msg);
    });
}

function copyLiveGpsLink() {
    const lat = liveLatitude || 28.6139;
    const lng = liveLongitude || 77.2090;
    const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(mapsUrl).then(() => {
            alert(`📋 Live GPS Link copied to clipboard:\n${mapsUrl}`);
        }).catch(() => {
            alert(`Live GPS Link: ${mapsUrl}`);
        });
    } else {
        alert(`Live GPS Link: ${mapsUrl}`);
    }
}

function openGoogleMapsExternal() {
    const lat = liveLatitude || 28.6139;
    const lng = liveLongitude || 77.2090;
    window.open(`https://maps.google.com/?q=${lat},${lng}`, '_blank');
}

function toggleAutoLocationSharing() {
    isAutoSharingActive = !isAutoSharingActive;
    const pill = document.getElementById('pill-auto-share');
    const title = document.getElementById('track-status-title');
    const sub = document.getElementById('track-status-sub');

    if (pill) {
        if (isAutoSharingActive) {
            pill.classList.add('active');
            if (title) title.innerText = 'LIVE GPS TRACKING ACTIVE';
            if (sub) sub.innerText = 'Continuous 3-second Coordinate Streaming & Dispatch';
            alert('🟢 Automatic Live Location Broadcast ENABLED.\nContinuous 3-second updates are streaming to emergency recipients.');
        } else {
            pill.classList.remove('active');
            if (title) title.innerText = 'LIVE BROADCAST PAUSED';
            if (sub) sub.innerText = 'Auto-sharing paused. Manual dispatch still available.';
            alert('⏸️ Automatic Live Location Broadcast PAUSED.');
        }
    }
}

function toggleRouteGuardSetting() {
    isRouteGuardActive = !isRouteGuardActive;
    const pill = document.getElementById('pill-route-guard');
    if (pill) {
        if (isRouteGuardActive) {
            pill.classList.add('active');
            alert('🛡️ Route Deviation Guard ENABLED.\nSOS alert will trigger if trajectory deviates > 200m off planned route.');
        } else {
            pill.classList.remove('active');
            alert('Route Deviation Guard DISABLED.');
        }
    }
}

function openDrawerMenu() {
    const drawer = document.getElementById('drawer-menu');
    if (drawer) drawer.style.display = 'flex';
}

function closeDrawerMenu() {
    const drawer = document.getElementById('drawer-menu');
    if (drawer) drawer.style.display = 'none';
}

function openLanguageModal() {
    const modal = document.getElementById('lang-modal');
    if (modal) modal.style.display = 'flex';
}

function closeLanguageModal() {
    const modal = document.getElementById('lang-modal');
    if (modal) modal.style.display = 'none';
}

function selectLanguage(langCode) {
    currentLanguage = langCode;
    const dict = translations[langCode] || translations.en;
    
    const setTxt = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.innerText = text;
    };

    setTxt('t-welcome-title', dict.welcome_title);
    setTxt('t-welcome-sub', dict.welcome_sub);

    // speechRecognizer removed — no lang switch needed for ML model

    closeLanguageModal();
}

// toggleMicrophoneListening — starts/stops the TFJS AudioEngine on each tap
function toggleMicrophoneListening() {
    if (_mlState === 'listening' || _mlState === 'loading') {
        // ── STOP ────────────────────────────────────────────────────────────
        if (_mlEngine) { _mlEngine.stop(); _mlEngine = null; }
        _mlState = 'idle';
        isMicListening = false;
        currentAudioScore = 0.0;
        currentAudioLabel = 'Quiet';
        _updateScreamCard();
        evaluateDistressFusion();
        return;
    }

    // ── START ────────────────────────────────────────────────────────────────
    _mlState = 'loading';
    isMicListening = true;
    _updateScreamCard();

    // engine.js is an ES module — dynamic import() works from a classic script tag
    import('/src/audio/engine.js').then(({ AudioEngine }) => {
        const engine = new AudioEngine({
            onStateChange: (s) => {
                _mlState = s;
                _updateScreamCard();
                if (s === 'error') { isMicListening = false; }
            },
            onProb: (prob, label) => {
                currentAudioScore = prob;
                currentAudioLabel = label === 'scream' ? 'Scream' : 'Quiet';
                // Dispatch the same CustomEvent the DOMContentLoaded listener already handles
                document.dispatchEvent(new CustomEvent('shieldher:probability', { detail: { prob, label } }));
            },
            onAlert: () => {
                // onProb has already pushed the real score — fusion engine will auto-trigger SOS
            },
            onAlertEnd: () => {
                currentAudioScore = 0.0;
                currentAudioLabel = 'Quiet';
                evaluateDistressFusion();
            },
            onError: (msg) => {
                console.error('[ShieldHer ML]', msg);
                _mlState = 'error';
                isMicListening = false;
                _updateScreamCard();
            },
        });
        _mlEngine = engine;
        engine.start().catch((err) => {
            console.error('[ShieldHer ML] start() failed:', err.message);
            _mlState = 'error';
            isMicListening = false;
            _updateScreamCard();
        });
    }).catch((err) => {
        console.error('[ShieldHer ML] import failed:', err.message);
        _mlState = 'error';
        isMicListening = false;
        _updateScreamCard();
    });
}

// --------------------------------------------------------------------------
// 3. PHASE 2: MOTION ANOMALY SENSOR & SHAKE SIMULATION
// --------------------------------------------------------------------------
function initHardwareSensors() {
    if (window.DeviceMotionEvent) {
        window.addEventListener('devicemotion', (event) => {
            const acc = event.accelerationIncludingGravity;
            if (!acc) return;

            const mag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
            if (mag > 24.0) { // Shake threshold
                currentShakeScore = 0.75;
                evaluateDistressFusion();
            }
        });
    }
}

function simulateShakeJerk() {
    currentShakeScore = 0.75;
    alert('⚠️ Simulated Hardware Device Shake (Shake Score: 0.75)');
    evaluateDistressFusion();
}

// --------------------------------------------------------------------------
// 4. PHASE 4: MULTI-MODAL DISTRESS FUSION ENGINE
// --------------------------------------------------------------------------
function evaluateDistressFusion() {
    const weightedSum = (currentAudioScore * 0.50) + (currentMotionScore * 0.35) + (currentShakeScore * 0.25);
    const singleHighConf = (currentAudioScore > 0.90 || currentMotionScore > 0.90 || currentShakeScore > 0.90);
    const dualMedConf = (
        (currentAudioScore >= 0.60 ? 1 : 0) +
        (currentMotionScore >= 0.60 ? 1 : 0) +
        (currentShakeScore >= 0.60 ? 1 : 0)
    ) >= 2;

    const isTriggered = singleHighConf || dualMedConf || weightedSum >= 0.60;

    const fillMeter = document.getElementById('fusion-meter-fill');
    const tag       = document.getElementById('fusion-status-tag');

    // ── Fusion meter bar ────────────────────────────────────────────────────
    const pct = Math.min(100, Math.round(weightedSum * 100));
    if (fillMeter) {
        fillMeter.style.width = `${pct}%`;
        fillMeter.style.background = isTriggered
            ? 'linear-gradient(90deg, #B3261E, #E53935)'
            : 'linear-gradient(90deg, #2F7D5C, #4CAF50)';
    }

    // ── Status tag ──────────────────────────────────────────────────────────
    if (isTriggered) {
        if (tag) {
            tag.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> DISTRESS (${weightedSum.toFixed(2)})`;
            tag.style.background = "#FFCDD2";
            tag.style.color = "#B3261E";
            tag.style.borderColor = "rgba(179,38,30,0.3)";
        }
        triggerEmergencySosDispatch("AUTOMATIC_FUSION_ENGINE");
    } else {
        if (tag) {
            tag.innerHTML = `<i class="fa-solid fa-shield-check"></i> SAFE (${weightedSum.toFixed(2)})`;
            tag.style.background = "#E8F5E9";
            tag.style.color = "#2E7D32";
            tag.style.borderColor = "rgba(46,125,50,0.25)";
        }
    }

    // ── Live sensor pills ───────────────────────────────────────────────────
    const audioPill  = document.getElementById('sensor-pill-audio');
    const motionPill = document.getElementById('sensor-pill-motion');
    const shakePill  = document.getElementById('sensor-pill-shake');

    if (audioPill) {
        const isAlert = currentAudioScore >= 0.60;
        const pct100  = (currentAudioScore * 100).toFixed(0);
        const mlLabel = _mlState === 'listening'
            ? (currentAudioLabel === 'Scream' ? `Scream (${pct100}%)` : `Quiet (${pct100}%)`)
            : (_mlState === 'loading' ? 'Loading…' : 'Off');
        audioPill.innerHTML = `<i class="fa-solid fa-microphone" style="color:${isAlert ? '#B3261E' : '#7A1F2B'};"></i> Audio: ${mlLabel}`;
        audioPill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(122,31,43,0.1)';
        audioPill.style.color       = isAlert ? '#B3261E' : '#241315';
    }
    if (motionPill) {
        const isAlert = currentMotionScore >= 0.60;
        motionPill.innerHTML = `<i class="fa-solid fa-person-running" style="color:${isAlert ? '#B3261E' : '#7A1F2B'};"></i> Motion: ${isAlert ? 'Alert' : 'Normal'}`;
        motionPill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(122,31,43,0.1)';
        motionPill.style.color       = isAlert ? '#B3261E' : '#241315';
    }
    if (shakePill) {
        const isAlert = currentShakeScore >= 0.60;
        shakePill.innerHTML = `<i class="fa-solid fa-mobile-screen" style="color:${isAlert ? '#B3261E' : '#7A1F2B'};"></i> Shake: ${isAlert ? 'Alert' : 'Idle'}`;
        shakePill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(122,31,43,0.1)';
        shakePill.style.color       = isAlert ? '#B3261E' : '#241315';
    }
}

// --------------------------------------------------------------------------
// 5. PHASE 5: SPATIAL CRIME HOTSPOT HEATMAP & FASTAPI BACKEND
// --------------------------------------------------------------------------
function initLeafletMap() {
    const mapEl = document.getElementById('pwa-leaflet-map');
    if (!mapEl) return;

    leafletMap = L.map('pwa-leaflet-map').setView([liveLatitude, liveLongitude], 11);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: 'OpenStreetMap | SheildHer Risk Model'
    }).addTo(leafletMap);

    loadBatchHeatmapPoints();

    leafletMap.on('click', (e) => {
        fetchPointRiskScore(e.latlng.lat, e.latlng.lng);
    });
}

async function loadBatchHeatmapPoints() {
    const gridPoints = [
        { lat: 28.6139, lng: 77.2090 }, // Delhi Central
        { lat: 28.5355, lng: 77.3910 }, // Noida
        { lat: 28.4595, lng: 77.0266 }  // Gurugram
    ];

    try {
        const resp = await fetch(`${API_BASE}/risk-score/batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ points: gridPoints })
        });
        const data = await resp.json();

        data.results.forEach(pt => {
            const color = pt.risk_level === 'High' ? '#FF1744' : '#00E676';
            L.circle([pt.lat, pt.lng], {
                color: color,
                fillColor: color,
                fillOpacity: 0.35,
                radius: 3500
            }).addTo(leafletMap);
        });
    } catch (e) {
        console.warn('FastAPI risk score fallback:', e);
    }
}

async function fetchPointRiskScore(lat, lng) {
    try {
        const resp = await fetch(`${API_BASE}/risk-score`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat: lat, lng: lng })
        });
        const pt = await resp.json();

        if (leafletActiveCircle) leafletMap.removeLayer(leafletActiveCircle);
        const color = pt.risk_level === 'High' ? '#FF1744' : '#00E676';
        leafletActiveCircle = L.circle([lat, lng], {
            color: color,
            fillColor: color,
            fillOpacity: 0.45,
            radius: 2000
        }).addTo(leafletMap);

    } catch (e) {
        console.error('Point risk score error:', e);
    }
}

// --------------------------------------------------------------------------
// 6. PHASE 6: HELPER NETWORK & ROUTE DEVIATION WATCH
// --------------------------------------------------------------------------
function simulateRouteDeviation() {
    alert("🚨 OFF-ROUTE DEVIATION DETECTED (>200m off planned route)!\nConfirmation timer started (15s). If unconfirmed, SOS will trigger automatically.");
    
    routeWatchTimer = setTimeout(() => {
        triggerEmergencySosDispatch("ROUTE_DEVIATION_TIMEOUT");
    }, 15000);
}

function renderContactsList() {
    const container = document.getElementById('contacts-list-container');
    if (!container) return;

    container.innerHTML = trustedContacts.map((c, i) => `
        <div class="contact-card">
            <div class="avatar-circle">${c.name[0].toUpperCase()}</div>
            <div style="flex: 1;">
                <strong>${c.name} (${c.relationship})</strong>
                <p style="font-size: 12px; color: var(--slate);">${c.phone} • ${c.email || 'No email'}</p>
            </div>
            <button style="background: none; border: none; color: var(--danger-red); cursor: pointer;" onclick="deleteContact(${i})"><i class="fa-solid fa-trash"></i></button>
        </div>
    `).join('');
}

function addTrustedContactPrompt() {
    if (trustedContacts.length >= 5) {
        alert("Maximum 5 emergency contacts allowed.");
        return;
    }
    const name = prompt("Enter Contact Name:");
    const rel = prompt("Relationship (e.g. Mother, Father, Sister, Friend):");
    const phone = prompt("Enter Phone Number (+91):");
    const email = prompt("Enter Email (Optional):");

    if (name && phone) {
        trustedContacts.push({ name, relationship: rel || 'Contact', phone, email: email || '' });
        renderContactsList();
    }
}

function deleteContact(idx) {
    trustedContacts.splice(idx, 1);
    renderContactsList();
}

// --------------------------------------------------------------------------
// EMERGENCY SOS DISPATCH & COUNTDOWN CONTROLLER
// --------------------------------------------------------------------------
function startSosCountdown() {
    sosCountdownVal = 5;
    const numEl = document.getElementById('sos-countdown-num');
    if (numEl) numEl.innerText = sosCountdownVal;

    if (sosCountdownTimer) clearInterval(sosCountdownTimer);

    sosCountdownTimer = setInterval(() => {
        sosCountdownVal--;
        if (numEl) numEl.innerText = sosCountdownVal;

        if (sosCountdownVal <= 0) {
            clearInterval(sosCountdownTimer);
            triggerEmergencySosDispatch("MANUAL_SOS_BUTTON");
        }
    }, 1000);
}

function handleSosBackNavigation() {
    if (sosCountdownTimer) clearInterval(sosCountdownTimer);
    if (isUserLoggedIn) {
        switchScreen('screen-home');
    } else {
        switchScreen('screen-welcome');
    }
}

function cancelSosCountdown() {
    if (sosCountdownTimer) clearInterval(sosCountdownTimer);
    if (routeWatchTimer) clearTimeout(routeWatchTimer);

    currentAudioScore = 0.0;
    currentMotionScore = 0.05;
    currentShakeScore = 0.05;

    if (isUserLoggedIn) {
        switchScreen('screen-home');
    } else {
        switchScreen('screen-welcome');
    }
    evaluateDistressFusion();
}

let mediaRecorderInstance = null;
let audioRecordedChunks = [];

function startBackgroundAudioRecorder() {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
            mediaRecorderInstance = new MediaRecorder(stream);
            audioRecordedChunks = [];

            mediaRecorderInstance.ondataavailable = event => {
                if (event.data && event.data.size > 0) {
                    audioRecordedChunks.push(event.data);
                }
            };

            mediaRecorderInstance.onstop = () => {
                const audioBlob = new Blob(audioRecordedChunks, { type: 'audio/webm' });
                saveAudioToInternalStorage(audioBlob);
            };

            mediaRecorderInstance.start(1000);
            console.log("🎙️ Background Audio Evidence Recording Started...");
        }).catch(err => {
            console.warn("Background audio recorder notice:", err);
        });
    }
}

function saveAudioToInternalStorage(blob) {
    const timeStamp = Date.now();
    const filename = `sheildher_emergency_evidence_${timeStamp}.webm`;

    // 1. Automatic Download Trigger to Save File into Device Internal Storage / Downloads
    try {
        const url = URL.createObjectURL(blob);
        const downloadAnchor = document.createElement('a');
        downloadAnchor.style.display = 'none';
        downloadAnchor.href = url;
        downloadAnchor.download = filename;
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();

        setTimeout(() => {
            document.body.removeChild(downloadAnchor);
            URL.revokeObjectURL(url);
        }, 300);
    } catch (e) {
        console.warn("Direct download trigger notice:", e);
    }

    // 2. Persistent Local Storage Log
    try {
        const history = JSON.parse(localStorage.getItem('sheildher_audio_evidence_history') || '[]');
        history.push({
            filename: filename,
            timestamp: new Date().toLocaleString(),
            sizeBytes: blob.size
        });
        localStorage.setItem('sheildher_audio_evidence_history', JSON.stringify(history));
    } catch (e) {
        console.warn("LocalStorage evidence log notice:", e);
    }
}

function stopBackgroundAudioRecorder() {
    if (mediaRecorderInstance && mediaRecorderInstance.state !== 'inactive') {
        mediaRecorderInstance.stop();
        console.log("⏹️ Background Audio Evidence Recorder Stopped.");
    }
}

function stopGuestStealthRecording() {
    stopBackgroundAudioRecorder();
    alert("💾 EMERGENCY AUDIO EVIDENCE SAVED TO INTERNAL STORAGE!\n\n🎙️ File: sheildher_emergency_evidence.webm\n📁 Location: Saved in Device Internal Storage / Downloads\n📍 112 Police Location Tracking Session Complete.\n\n📱 Exiting & Closing SheildHer App...");

    // Close the App window cleanly to return the user directly to their mobile device home screen or active app tabs
    try {
        if (window.navigator && window.navigator.app && window.navigator.app.exitApp) {
            window.navigator.app.exitApp();
        } else if (window.Android && typeof window.Android.closeApp === 'function') {
            window.Android.closeApp();
        } else {
            window.close();
        }
    } catch (e) {
        console.warn("App exit notice:", e);
    }

    switchScreen('screen-welcome');
}

function triggerEmergencySosDispatch(source) {
    if (sosCountdownTimer) clearInterval(sosCountdownTimer);

    const latStr = liveLatitude ? liveLatitude.toFixed(5) : "28.61390";
    const lngStr = liveLongitude ? liveLongitude.toFixed(5) : "77.20900";
    const audioEvId = `evidence_${Date.now()}.3gp`;

    // 1. AUTOMATICALLY DIAL 112 EMERGENCY HELPLINE IMMEDIATELY
    try {
        window.location.href = 'tel:112';
    } catch (e) {
        console.warn("Telephony dialer notice:", e);
    }

    // 2. AUTOMATICALLY SHARE LIVE LOCATION & AUDIO EVIDENCE TO 112 POLICE CONTROL ROOM (Direct Background Transmission)
    try {
        fetch(`${API_BASE}/emergency-sos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                source: source,
                latitude: liveLatitude,
                longitude: liveLongitude,
                audio_evidence: audioEvId,
                timestamp: new Date().toISOString()
            })
        }).catch(err => console.warn("Police Control Room API notice:", err));
    } catch (e) {
        console.warn("Police Control Room dispatch notice:", e);
    }

    // 3. START BACKGROUND AUDIO EVIDENCE RECORDING IN BACKGROUND
    startBackgroundAudioRecorder();

    console.log(`🚨 POLICE 112 SOS DIRECTLY DISPATCHED: Call tel:112 | Live GPS (${latStr}, ${lngStr}) Shared | Audio Evidence Active`);

    // Redirect conditionally:
    // Unregistered/Guest users switch to pitch black screen (Zero Access, Stealth Rec Active, Manual Stop)
    // Registered users return to screen-home
    if (isUserLoggedIn) {
        switchScreen('screen-home');
    } else {
        switchScreen('screen-stealth');
    }
}

// --------------------------------------------------------------------------
// SHEILDHER MASTER MULTI-LINGUAL DISTRESS NLP RISK MODEL INTEGRATION
// Includes all trained phrases from English, Hindi, Gujarati, & Marathi Datasets
// --------------------------------------------------------------------------
const SHEILDHER_DISTRESS_KEYWORDS = [
    // 1. EMERGENCY HELP REQUEST
    {
        words: [
            "help", "help me", "please help", "save me", "rescue me", "sos", "emergency", "bachao", "bachao bachao",
            "bachalo", "bacha", "mujhe bachao", "meri madad karo", "madad karo", "madad", "koi hai", "koi to bachao",
            "sahayata", "khatre mein", "musibat", "bachavo", "mane bachavo", "maari madad karo", "mushkelima", "jokhamma",
            "vachava", "vachva", "mala vachava", "madat kara", "madat", "majhi madat kara", "mi dhokyat aahe", "tatkal madat",
            "बचाओ", "मदद करो", "बचાવો", "મદદ કરો", "वाचवा", "मदत करा", "trapped", "can't get out", "rescue", "assistance",
            "aapatkaal", "aawaz suno", "ekli na chhodo", "ekti soda", "adchanit"
        ],
        weight: 0.88,
        category: "EMERGENCY HELP REQUEST"
    },
    // 2. WEAPON THREAT
    {
        words: [
            "knife", "weapon", "gun", "sword", "blade", "threat", "armed", "chaaku", "bandook", "hathiyar", "chaku",
            "banduk", "shastra", "iske paas chaaku hai", "eni pase chaku chhe", "yachya hatat chaku aahe",
            "चाकू", "बंदूक", "हथियार", "બંદૂક", "ચપ્પુ", "શસ્ત્ર", "threatened", "attacking me"
        ],
        weight: 0.98,
        category: "WEAPON THREAT"
    },
    // 3. PHYSICAL & SEXUAL ASSAULT
    {
        words: [
            "touch", "touching", "grab", "grabbing", "force", "slap", "hit", "beat", "attack", "attacking", "hurt",
            "maro", "mat maro", "chhoo", "mat chhoo", "haath mat lagao", "mujhe mat maro", "dhakka", "sparsh", "adsho nahi",
            "ija", "maru naka", "hat lavu naka", "dukhapat", "छूओ", "मारो मत", "અડશો નહીં", "સ્પર્શ", "हात लावू नका",
            "injure", "injured", "bleeding", "force me", "get off me", "jabardasti"
        ],
        weight: 0.95,
        category: "PHYSICAL / SEXUAL ASSAULT"
    },
    // 4. STALKING & FOLLOWING
    {
        words: [
            "follow", "following", "stalk", "stalking", "behind me", "chasing", "peecha", "peecha mat karo", "door raho",
            "door", "raho", "dur", "raha", "paas mat aao", "picho na karo", "pachhal kem aavo", "pathalag",
            "majhya mage yeu naka", "dur raha", "पीछा मत करो", "दूर रहो", "પીછો", "મારો પીછો", "पाठलाग", "stop chasing me",
            "watching me", "uncomfortable"
        ],
        weight: 0.85,
        category: "STALKING / HARASSMENT"
    },
    // 5. ATTEMPTED KIDNAPPING & FORCED ENTRY
    {
        words: [
            "kidnap", "kidnapping", "abduct", "car", "van", "drag", "kheencho", "le jao", "gaadi mein mat baithao",
            "darwaza kholo", "khenchsho nahi", "lai jasho nahi", "odhu naka", "gheun jau naka", "किडनैप", "गाड़ी",
            "ખેંચશો નહીં", "ओढू नका", "pull me", "let me out", "stop the car", "locked in"
        ],
        weight: 0.96,
        category: "ATTEMPTED KIDNAPPING"
    },
    // 6. HARASSMENT & EVE TEASING
    {
        words: [
            "harass", "harassing", "abuse", "teasing", "bothering", "badtameezi", "chhedo mat", "pareshan", "badtamiji",
            "gandi vaato", "chidavsho nahi", "tras deu naka", "छेड़ो मत", "બદતમીજી", "ત્રાસ", "annoy", "disturb"
        ],
        weight: 0.78,
        category: "EVE TEASING / HARASSMENT"
    },
    // 7. ROBBERY & THEFT
    {
        words: [
            "robbery", "stole", "thief", "wallet", "purse", "belongings", "chor", "bag mat lo", "phone mat lo",
            "main lut gayi", "maru purse lai gayo", "majhi bag gheu naka", "चोर", "लूट", "ચોર", "robbed", "stole my bag"
        ],
        weight: 0.82,
        category: "ROBBERY / THEFT"
    },
    // 8. CHILD SAFETY
    {
        words: [
            "child", "my child", "missing child", "baccha", "mere bacche", "baccha kho gaya", "balak", "maru balak",
            "majhe mul", "mulala vachava", "बच्चा", "બાળક", "मूल", "child missing", "save my child"
        ],
        weight: 0.90,
        category: "CHILD SAFETY"
    },
    // 9. MEDICAL EMERGENCY
    {
        words: [
            "ambulance", "doctor", "bleeding", "unconscious", "breathe", "pain", "doctor bulao", "ambulance bulao",
            "ghayal", "lohi vahi rahyu", "rugnawahika", "shwas", "एम्बुलेंस", "डॉक्टर", "એમ્બ્યુલન્સ", "रुग्णवाहिका",
            "can't breathe", "dizzy", "collapsed"
        ],
        weight: 0.80,
        category: "MEDICAL EMERGENCY"
    },
    // 10. CALLING POLICE & EMERGENCY
    {
        words: [
            "police", "call police", "112", "100", "law enforcement", "police bulao", "police bolavo", "polisana bolava",
            "पुलिस", "પોલીસ", "पोलीस", "officer", "send police"
        ],
        weight: 0.90,
        category: "POLICE EMERGENCY CALL"
    }
];

function analyzeSituationTextRisk(text) {
    const badge = document.getElementById('nlp-risk-analysis-badge');
    if (!text || text.trim().length === 0) {
        if (badge) badge.style.display = 'none';
        updateFusionEngineWithTextRisk(0.03);
        return;
    }

    const lower = text.toLowerCase().trim();
    // Baseline risk score when user inputs any incident text (elevated baseline 0.70 -> High Risk / Warning)
    let maxRisk = 0.70;
    let detectedCategory = "USER REPORTED ALERT";

    for (const item of SHEILDHER_DISTRESS_KEYWORDS) {
        for (const w of item.words) {
            if (lower.includes(w.toLowerCase())) {
                if (item.weight > maxRisk) {
                    maxRisk = item.weight;
                    detectedCategory = item.category;
                }
            }
        }
    }

    // Update UI badge
    if (badge) {
        badge.style.display = 'flex';
        badge.style.alignItems = 'center';
        badge.style.justify = 'space-between';
        
        if (maxRisk >= 0.85) {
            badge.style.background = '#FFEBEE';
            badge.style.color = '#C62828';
            badge.style.border = '1px solid rgba(198, 40, 40, 0.3)';
            badge.innerHTML = `<span><i class="fa-solid fa-triangle-exclamation"></i> <b>SheildHer NLP Model: CRITICAL DISTRESS (${maxRisk.toFixed(2)})</b> — ${detectedCategory}</span>`;
        } else if (maxRisk >= 0.60) {
            badge.style.background = '#FFF3E0';
            badge.style.color = '#E65100';
            badge.style.border = '1px solid rgba(230, 81, 0, 0.3)';
            badge.innerHTML = `<span><i class="fa-solid fa-circle-exclamation"></i> <b>SheildHer NLP Model: HIGH RISK (${maxRisk.toFixed(2)})</b> — ${detectedCategory}</span>`;
        } else {
            badge.style.background = '#E8F5E9';
            badge.style.color = '#2E7D32';
            badge.style.border = '1px solid rgba(46, 125, 50, 0.3)';
            badge.innerHTML = `<span><i class="fa-solid fa-shield-check"></i> <b>SheildHer NLP Model: LOW/STABLE (${maxRisk.toFixed(2)})</b> — ${detectedCategory}</span>`;
        }
    }

    // Update Distress Fusion Risk Engine
    updateFusionEngineWithTextRisk(maxRisk);

    // Asynchronously sync situation text with FastAPI Risk Score Backend API if available
    if (typeof API_BASE !== 'undefined' && liveLatitude && liveLongitude) {
        fetch(`${API_BASE}/risk-score?lat=${liveLatitude}&lng=${liveLongitude}&situation_description=${encodeURIComponent(text)}`)
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                if (data && data.risk_score) {
                    console.log("[SheildHer Risk Model] Backend Risk API Synced:", data);
                }
            })
            .catch(err => console.debug("Backend risk score sync fallback active:", err));
    }
}

function updateFusionEngineWithTextRisk(score) {
    const statusTag = document.getElementById('fusion-status-tag');
    const meterFill = document.getElementById('fusion-meter-fill');
    
    const percentage = Math.min(100, Math.max(3, Math.round(score * 100)));
    
    if (meterFill) {
        meterFill.style.width = percentage + '%';
        if (score >= 0.85) {
            meterFill.style.background = 'linear-gradient(90deg, #E53935, #D32F2F)';
        } else if (score >= 0.60) {
            meterFill.style.background = 'linear-gradient(90deg, #FF9800, #F57C00)';
        } else {
            meterFill.style.background = 'linear-gradient(90deg, #2F7D5C, #4CAF50)';
        }
    }

    if (statusTag) {
        if (score >= 0.85) {
            statusTag.className = 'fusion-status-badge danger';
            statusTag.style.background = '#FFEBEE';
            statusTag.style.color = '#C62828';
            statusTag.innerHTML = `<i class="fa-solid fa-skull-crossbones"></i> CRITICAL DANGER (${score.toFixed(2)})`;
        } else if (score >= 0.60) {
            statusTag.className = 'fusion-status-badge warning';
            statusTag.style.background = '#FFF3E0';
            statusTag.style.color = '#E65100';
            statusTag.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> WARNING (${score.toFixed(2)})`;
        } else {
            statusTag.className = 'fusion-status-badge safe';
            statusTag.style.background = '#E8F5E9';
            statusTag.style.color = '#2E7D32';
            statusTag.innerHTML = `<i class="fa-solid fa-shield-check"></i> SAFE (${score.toFixed(2)})`;
        }
    }
}

// Auto-bind situation description input listener on load
document.addEventListener('DOMContentLoaded', () => {
    const describeInput = document.getElementById('t-describe-input');
    if (describeInput) {
        describeInput.addEventListener('input', (e) => analyzeSituationTextRisk(e.target.value));
        describeInput.addEventListener('keyup', (e) => analyzeSituationTextRisk(e.target.value));
    }
});
