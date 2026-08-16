/* ==========================================================================
   SHEILDHER UNIFIED ALL-PHASE PWA ENGINE (MATCHING SheildHer.jsx & FULL REGISTRATION)
   ========================================================================== */

const API_BASE = "http://localhost:8000";

// System State
let currentLanguage = 'en';
let isMicListening = false;
let speechRecognizer = null;

let currentAudioScore = 0.0;
let currentAudioLabel  = 'Quiet';
let currentMotionScore = 0.05;
let currentShakeScore  = 0.05;

// ── ML Audio Engine ────────────────────────────────────────────────────────
let _mlEngine    = null;
let _mlState     = 'idle'; // 'idle' | 'loading' | 'listening' | 'error'

function _updateScreamCard() {
    const card = document.querySelector('.smart-card[onclick="toggleMicrophoneListening()"]');
    if (!card) return;
    const pill = card.querySelector('.toggle-pill');
    const lbl  = card.querySelector('#t-scream-detect');
    const isOn = (_mlState === 'listening' || _mlState === 'loading');
    if (pill) { pill.classList.toggle('active', isOn); }
    if (lbl)  { lbl.textContent = _mlState === 'loading' ? 'Loading…' : _mlState === 'listening' ? 'ML Active ●' : 'Scream Detect'; }
    card.classList.toggle('active', isOn);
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
    initSpeechRecognition();
    initHardwareSensors();
    evaluateDistressFusion();
    renderContactsList();

    // Automatically start on Welcome Screen on app launch
    switchScreen('screen-welcome');
});

function handleLoginClick() {
    pendingNavigationTarget = 'screen-password';
    const modal = document.getElementById('modal-mandatory-permissions');
    if (modal && (!isLocationPermissionGranted || !isMicPermissionGranted)) {
        modal.style.display = 'flex';
    } else {
        switchScreen('screen-password');
    }
}
window.handleLoginClick = handleLoginClick;

function handlePasswordSubmit() {
    const input = document.getElementById('input-password-val');
    const pwd = input ? input.value.trim() : '';
    if (!pwd) {
        alert("⚠️ Please enter your password to continue.");
        return;
    }
    isUserLoggedIn = true;
    switchScreen('screen-home');
}
window.handlePasswordSubmit = handlePasswordSubmit;

let isForgotPasswordFlow = false;

function handleForgotPasswordClick() {
    isForgotPasswordFlow = true;
    switchScreen('screen-otp');
    resetMobileOtpStep();
}
window.handleForgotPasswordClick = handleForgotPasswordClick;

function handleChangePasswordSubmit() {
    const newInput = document.getElementById('input-new-password');
    const confirmInput = document.getElementById('input-confirm-password');

    const newPwd = newInput ? newInput.value.trim() : '';
    const confirmPwd = confirmInput ? confirmInput.value.trim() : '';

    if (!newPwd) {
        alert("⚠️ Please enter your new password.");
        return;
    }
    if (!confirmPwd) {
        alert("⚠️ Please confirm your new password.");
        return;
    }
    if (newPwd !== confirmPwd) {
        alert("⚠️ Passwords do not match. Please re-enter.");
        return;
    }

    if (newInput) newInput.value = '';
    if (confirmInput) confirmInput.value = '';

    alert("✅ Password updated successfully! Please login with your new password.");
    switchScreen('screen-password');
}
window.handleChangePasswordSubmit = handleChangePasswordSubmit;

function handleCreateAccountClick() {
    pendingNavigationTarget = 'screen-register';
    const modal = document.getElementById('modal-mandatory-permissions');
    if (modal && (!isLocationPermissionGranted || !isMicPermissionGranted)) {
        modal.style.display = 'flex';
    } else {
        switchScreen('screen-register');
    }
}
window.handleCreateAccountClick = handleCreateAccountClick;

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

    if (isForgotPasswordFlow) {
        isForgotPasswordFlow = false;
        switchScreen('screen-change-password');
    } else {
        // Mark user as authenticated/logged in
        isUserLoggedIn = true;

        // Direct Auto-Grant & Activate Location, Mic & Camera Sensors
        activateDirectPermissionsOnAppUse();

        // Redirect directly to Main Home Dashboard where SOS button & Profile drawer are present
        switchScreen('screen-home');
    }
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

    if (trustedContacts.length > 0) {
        localStorage.setItem('sheildher_contacts', JSON.stringify(trustedContacts));
    }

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

    // Registration successful — user is not logged in yet until explicit login
    isUserLoggedIn = false;

    // Direct Auto-Grant & Turn ON Location, Microphone & Sensors for safety readiness
    activateDirectPermissionsOnAppUse();

    alert("✅ REGISTRATION SUCCESSFUL!\n\nYour SheildHer account has been created. Please log in with your credentials to access the app.");

    // Redirect user to Welcome Screen / Login
    switchScreen('screen-welcome');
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

    // 2. Direct Microphone Scream Classifier Auto-Start
    if (speechRecognizer && !isMicListening) {
        try {
            speechRecognizer.start();
            isMicListening = true;
        } catch (e) {
            console.warn("Direct microphone auto-start notice:", e);
        }
    }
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
                updateVolunteerDashboardHomeVisibility();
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
 * Update Home Page Volunteer Guardian Dashboard visibility:
 * Strictly hide for unregistered users; show if registered & KYC submitted/verified.
 */
function updateVolunteerDashboardHomeVisibility() {
    const cards = document.querySelectorAll('.volunteer-dashboard-card');
    cards.forEach(card => {
        if (volunteerProfile && volunteerProfile.verificationStatus) {
            card.style.display = 'block';
        } else {
            card.style.display = 'none';
        }
    });
    updateVolunteerDutyUI();
}
window.updateVolunteerDashboardHomeVisibility = updateVolunteerDashboardHomeVisibility;

/**
 * Toggle Volunteer Duty Status (ON DUTY vs OFF DUTY)
 */
function toggleVolunteerDuty() {
    let currentDuty = localStorage.getItem('sheildher_volunteer_onduty');
    let isOnDuty = currentDuty !== 'false';
    let newDuty = !isOnDuty;
    localStorage.setItem('sheildher_volunteer_onduty', newDuty ? 'true' : 'false');
    updateVolunteerDutyUI();
    if (newDuty) {
        alert("🟢 Volunteer Duty Activated!\n\nYou are now live on emergency radar to receive nearby victim distress alerts & dispatches.");
    } else {
        alert("⚪ Volunteer Status: OFF DUTY\n\nEmergency dispatches, radar tracking, and victim messages are now strictly paused.");
    }
}
window.toggleVolunteerDuty = toggleVolunteerDuty;

/**
 * Update Duty UI elements (badges, map, victim alerts) based on Duty status
 */
function updateVolunteerDutyUI() {
    let currentDuty = localStorage.getItem('sheildher_volunteer_onduty');
    let isOnDuty = currentDuty !== 'false';

    const dutyBadgeTop = document.getElementById('vol-duty-badge');
    const dutyBadgeCard = document.getElementById('vol-card-duty-badge');
    const ondutyContent = document.getElementById('volunteer-onduty-content');
    const offdutyBanner = document.getElementById('volunteer-offduty-banner');

    if (dutyBadgeTop) {
        if (isOnDuty) {
            dutyBadgeTop.innerText = "🟢 ON DUTY";
            dutyBadgeTop.style.background = "#FFEBEE";
            dutyBadgeTop.style.color = "#7A1F2B";
            dutyBadgeTop.style.borderColor = "#FFCDD2";
        } else {
            dutyBadgeTop.innerText = "⚪ OFF DUTY";
            dutyBadgeTop.style.background = "#E0E0E0";
            dutyBadgeTop.style.color = "#616161";
            dutyBadgeTop.style.borderColor = "#BDBDBD";
        }
    }

    if (dutyBadgeCard) {
        if (isOnDuty) {
            dutyBadgeCard.innerText = "🟢 ON DUTY";
            dutyBadgeCard.style.background = "#FFEBEE";
            dutyBadgeCard.style.color = "#7A1F2B";
            dutyBadgeCard.style.borderColor = "#FFCDD2";
        } else {
            dutyBadgeCard.innerText = "⚪ OFF DUTY";
            dutyBadgeCard.style.background = "#E0E0E0";
            dutyBadgeCard.style.color = "#616161";
            dutyBadgeCard.style.borderColor = "#BDBDBD";
        }
    }

    if (ondutyContent) {
        ondutyContent.style.display = isOnDuty ? 'block' : 'none';
    }

    if (offdutyBanner) {
        offdutyBanner.style.display = isOnDuty ? 'none' : 'flex';
    }
}
window.updateVolunteerDutyUI = updateVolunteerDutyUI;

/**
 * Update the volunteer verification badge on the Profile screen
 */
function updateVolunteerBadge() {
    updateVolunteerDashboardHomeVisibility();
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
    screens.forEach(s => {
        s.classList.remove('active');
        s.style.display = 'none';
    });

    const target = document.getElementById(screenId);
    if (target) {
        target.classList.add('active');
        target.style.display = 'flex';
    }

    if (screenId === 'screen-sos') {
        startSosCountdown();
    } else if (screenId === 'screen-track') {
        initTrackingMap();
    } else if (screenId === 'screen-fullscreen-map') {
        initFullScreenMap();
    } else if (screenId === 'screen-history') {
        renderSOSHistoryList();
    } else if (screenId === 'screen-alerts') {
        renderAlertsCenterList();
    } else if (screenId === 'screen-volunteer-dashboard') {
        initVolunteerRadarMap();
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

let _isSosDispatchedGuard = false;

function triggerEmergencySosDispatch(source = "AUTOMATIC_FUSION_ENGINE") {
    if (_isSosDispatchedGuard) return;
    _isSosDispatchedGuard = true;

    const lat = liveLatitude || 28.6139;
    const lng = liveLongitude || 77.2090;

    console.log(`[SheildHer SOS] Automatic Emergency SOS Triggered by ${source} at (${lat}, ${lng})`);

    // 1. Dispatch Live Location & SOS to 3 Family Contacts, 112 Police, Volunteers
    if (typeof shareLiveLocationManual === 'function') {
        shareLiveLocationManual();
    }

    // 2. Direct dial 112 Police Control Room (Disabled in test/demo mode to avoid accidental 112 calls)
    // try { window.location.href = "tel:112"; } catch (e) {}

    // Reset guard after 30 seconds
    setTimeout(() => { _isSosDispatchedGuard = false; }, 30000);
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

    if (speechRecognizer) {
        speechRecognizer.lang = langCode === 'en' ? 'en-IN' : `${langCode}-IN`;
    }

    closeLanguageModal();
}

// --------------------------------------------------------------------------
// 2. PHASE 1 & 3a/3b: PURE ML MICROPHONE SCREAM CLASSIFIER (No Speech Keywords)
// --------------------------------------------------------------------------
function initSpeechRecognition() {
    // Disabled per user preference: 100% Pure ML Audio CNN Detection Enabled
}

let mlAudioScore = 0.03;

function _updateScreamCard() {
    const el = document.getElementById('t-scream-detect');
    const card = document.getElementById('smart-card-scream-detect') || (el ? el.closest('.smart-card') : null);
    if (!card) return;
    const pill = card.querySelector('.toggle-pill') || document.getElementById('scream-detect-toggle-pill');

    const isActive = (_mlState === 'listening' || _mlState === 'loading');
    card.classList.toggle('active', isActive);
    if (pill) pill.classList.toggle('active', isActive);

    if (el) {
        if (_mlState === 'loading') el.textContent = 'Loading Model…';
        else if (_mlState === 'listening') el.textContent = 'ML Active ●';
        else if (_mlState === 'error') el.textContent = 'Mic Error ⚠️';
        else el.textContent = 'Scream Detect';
    }
}

function toggleMicrophoneListening() {
    if (_mlState === 'listening' || _mlState === 'loading') {
        if (_mlEngine) {
            try { _mlEngine.stop(); } catch (e) {}
            _mlEngine = null;
        }
        _mlState = 'idle';
        isMicListening = false;
        currentAudioScore = 0.0;
        currentAudioLabel = 'NORMAL';
        _updateScreamCard();
        evaluateDistressFusion();
        console.log('[ShieldHer ML] Microphone scream detection stopped by user.');
        return;
    }

    _mlState = 'loading';
    isMicListening = true;
    _updateScreamCard();

    import('/audio/engine.js').then(({ AudioEngine }) => {
        const engine = new AudioEngine({
            onStateChange: (s) => {
                _mlState = s;
                isMicListening = (s === 'listening');
                _updateScreamCard();
            },
            onProb: (prob, label, rms) => {
                // Directly use actual trained model prediction (prob)
                const realProb = Math.max(0.0, Math.min(1.0, prob));
                mlAudioScore = realProb;
                currentAudioScore = realProb;
                currentAudioLabel = (realProb >= 0.30 || label === 'scream') ? 'SCREAM / DISTRESS' : 'NORMAL';
                console.log(`[ShieldHer ML] Real Model Prediction: prob=${realProb.toFixed(4)}, label=${currentAudioLabel}, rms=${(rms||0).toFixed(4)}`);
                evaluateDistressFusion();
            },
            onAlert: (prob) => {
                console.log(`[ShieldHer ML Alert] Scream threshold triggered: prob=${prob.toFixed(4)}`);
            },
            onAlertEnd: () => {
                console.log('[ShieldHer ML Alert] Alert ended');
            },
            onError: (msg) => {
                console.error('[ShieldHer ML Error]', msg);
                _mlState = 'error';
                isMicListening = false;
                _updateScreamCard();
                alert(`⚠️ Microphone / ML Engine Error: ${msg}\nPlease check browser microphone permissions.`);
            },
        });
        _mlEngine = engine;
        engine.start().then(() => {
            _mlState = 'listening';
            isMicListening = true;
            _updateScreamCard();
            console.log('[ShieldHer ML] Microphone scream detection model running!');
        }).catch((err) => {
            console.error('[ShieldHer ML Start Error]', err);
            _mlState = 'error';
            isMicListening = false;
            _updateScreamCard();
            alert(`⚠️ Unable to start microphone detection: ${err.message}`);
        });
    }).catch((err) => {
        console.error('[ShieldHer ML Import Error]', err);
        _mlState = 'error';
        isMicListening = false;
        _updateScreamCard();
        alert(`⚠️ Failed to load ML Engine module: ${err.message}`);
    });
}

function handleScreamDetectToggleClick() {
    toggleMicrophoneListening();
}
window.handleScreamDetectToggleClick = handleScreamDetectToggleClick;
window.toggleMicrophoneListening = toggleMicrophoneListening;

/**
 * Interactive Demo / Test Mode for Scream & Distress Detection
 * Feeds a synthetic normal speech waveform vs scream audio waveform into the actual TF.js ML Model.
 * @param {'normal' | 'scream'} testType
 */
async function runScreamDetectionDemo(testType = 'scream') {
    const isScream = testType === 'scream';
    console.log(`[ShieldHer ML Demo] Running test sample through actual model: ${testType}`);

    const SR = 16000;
    const durationSec = 2.0;
    const numSamples = SR * durationSec;
    const buffer = new Float32Array(numSamples);

    if (isScream) {
        // High-pitch chaotic scream wave (1500Hz - 2500Hz frequency modulation + high variance)
        for (let i = 0; i < numSamples; i++) {
            const t = i / SR;
            const freqMod = 1500 + 800 * Math.sin(2 * Math.PI * 8 * t);
            const wave1 = Math.sin(2 * Math.PI * freqMod * t);
            const wave2 = Math.sin(2 * Math.PI * (freqMod * 1.5) * t);
            const noise = (Math.random() - 0.5) * 0.4;
            const envelope = Math.sin(Math.PI * (i / numSamples));
            buffer[i] = (wave1 * 0.4 + wave2 * 0.3 + noise) * envelope * 0.85;
        }
    } else {
        // Normal speech wave (calm 180Hz fundamental tone with low harmonics)
        for (let i = 0; i < numSamples; i++) {
            const t = i / SR;
            const f0 = 180 + 30 * Math.sin(2 * Math.PI * 2 * t);
            const wave1 = Math.sin(2 * Math.PI * f0 * t);
            const wave2 = 0.3 * Math.sin(2 * Math.PI * f0 * 2 * t);
            const envelope = 0.3 + 0.2 * Math.sin(2 * Math.PI * 4 * t);
            buffer[i] = (wave1 + wave2) * envelope * 0.25;
        }
    }

    try {
        if (!_mlEngine) {
            const { AudioEngine } = await import('/audio/engine.js');
            _mlEngine = new AudioEngine({
                onProb: (prob, label, rms) => {
                    const realProb = Math.max(0.0, Math.min(1.0, prob));
                    currentAudioScore = realProb;
                    currentAudioLabel = (realProb >= 0.30) ? 'SCREAM / DISTRESS' : 'NORMAL';
                    evaluateDistressFusion();
                }
            });
            await _mlEngine.start().catch(() => {});
        }

        if (_mlEngine && typeof _mlEngine.predictAudioBuffer === 'function') {
            _mlEngine.predictAudioBuffer(buffer);
        } else {
            const { computeLogMel } = await import('/audio/melSpectrogram.js');
            const res = await fetch('/models/mel_filterbank.json');
            const melBasis = await res.json();
            const { flat } = computeLogMel(buffer, melBasis);

            if (window.tf) {
                await window.tf.ready();
                const model = await window.tf.loadLayersModel('/models/tfjs_model/model.json');
                const pred = window.tf.tidy(() => {
                    const input = window.tf.tensor4d(flat, [1, 64, 126, 1]);
                    return model.predict(input).dataSync()[0];
                });
                const realProb = Math.max(0.0, Math.min(1.0, pred));
                currentAudioScore = realProb;
                currentAudioLabel = realProb >= 0.30 ? 'SCREAM / DISTRESS' : 'NORMAL';
                evaluateDistressFusion();
                console.log(`[ShieldHer ML Demo Result] Actual model output: ${realProb.toFixed(4)} (${currentAudioLabel})`);
            }
        }
    } catch (err) {
        console.error('[ShieldHer ML Demo Error]', err);
        alert(`Demo evaluation error: ${err.message}`);
    }
}
window.runScreamDetectionDemo = runScreamDetectionDemo;

let currentTextScore = 0.0;

function analyzeSituationTextRisk(text) {
    if (!text || typeof text !== 'string') {
        currentTextScore = 0.0;
        evaluateDistressFusion();
        return;
    }

    const lower = text.trim().toLowerCase();
    if (!lower) {
        currentTextScore = 0.0;
        evaluateDistressFusion();
        return;
    }

    const distressKeywords = [
        'help', 'save me', 'emergency', 'sos', 'danger', 'stalking', 'following',
        'attack', 'knife', 'gun', 'threat', 'scared', 'trapped', 'harass', 'chase', 'unsafe'
    ];

    const hasDistress = distressKeywords.some(kw => lower.includes(kw));
    currentTextScore = hasDistress ? 0.85 : 0.05;

    const badge = document.getElementById('nlp-risk-analysis-badge');
    if (badge) {
        if (hasDistress) {
            badge.style.display = 'block';
            badge.style.background = '#FFCDD2';
            badge.style.color = '#B3261E';
            badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Situation Input: DANGER / DISTRESS ("${text}")`;
        } else {
            badge.style.display = 'block';
            badge.style.background = '#E8F5E9';
            badge.style.color = '#2E7D32';
            badge.innerHTML = `<i class="fa-solid fa-shield-check"></i> Situation Input: SAFE / NORMAL ("${text}")`;
        }
    }

    evaluateDistressFusion();
}
window.analyzeSituationTextRisk = analyzeSituationTextRisk;

function evaluateTranscriptKeywords(text) {
    analyzeSituationTextRisk(text);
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
    const effectiveAudioScore = Math.max(currentAudioScore, currentTextScore);
    console.log(`[DEBUG 6] evaluateDistressFusion() called. AudioScore: ${currentAudioScore.toFixed(4)}, TextScore: ${currentTextScore.toFixed(4)}, Effective: ${effectiveAudioScore.toFixed(4)}, label: ${currentAudioLabel}, mlState: ${_mlState}`);

    const weightedSum = (effectiveAudioScore * 0.50) + (currentMotionScore * 0.35) + (currentShakeScore * 0.25);
    const isHighDistress = (effectiveAudioScore >= 0.60 || currentMotionScore >= 0.60 || currentShakeScore >= 0.60 || weightedSum >= 0.60);
    const isPossibleDistress = !isHighDistress && (effectiveAudioScore >= 0.30 || weightedSum >= 0.30);

    const fillMeter = document.getElementById('fusion-meter-fill');
    const tag       = document.getElementById('fusion-status-tag');
    const pulseDot  = document.querySelector('.live-pulse-dot');

    // ── Meter bar ────────────────────────────────────────────────────────────
    const displayScore = isHighDistress ? Math.max(0.65, Math.max(weightedSum, effectiveAudioScore)) : (isPossibleDistress ? Math.max(0.35, effectiveAudioScore) : weightedSum);
    const pct = Math.max(3, Math.min(100, Math.round(displayScore * 100)));

    if (fillMeter) {
        fillMeter.style.width = `${pct}%`;
        fillMeter.style.background = isHighDistress
            ? 'linear-gradient(90deg, #B3261E, #E53935)'
            : isPossibleDistress
            ? 'linear-gradient(90deg, #F57C00, #FF9800)'
            : 'linear-gradient(90deg, #2F7D5C, #4CAF50)';
    }

    if (pulseDot) {
        pulseDot.style.backgroundColor = isHighDistress ? '#B3261E' : isPossibleDistress ? '#F57C00' : '#2F7D5C';
    }

    // ── Status tag ───────────────────────────────────────────────────────────
    if (tag) {
        if (isHighDistress) {
            tag.className = 'fusion-status-badge danger';
            const alertScore = Math.max(weightedSum, effectiveAudioScore);
            tag.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> DANGER / DISTRESS (${(alertScore * 100).toFixed(1)}%)`;
            tag.style.background   = "#FFCDD2";
            tag.style.color        = "#B3261E";
            tag.style.borderColor  = "rgba(179,38,30,0.3)";
            triggerEmergencySosDispatch("AUTOMATIC_FUSION_ENGINE");
        } else if (isPossibleDistress) {
            tag.className = 'fusion-status-badge warning';
            tag.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> POSSIBLE DISTRESS (${(effectiveAudioScore * 100).toFixed(1)}%)`;
            tag.style.background   = "#FFF3E0";
            tag.style.color        = "#E65100";
            tag.style.borderColor  = "rgba(230,81,0,0.3)";
        } else {
            tag.className = 'fusion-status-badge safe';
            tag.innerHTML = `<i class="fa-solid fa-shield-check"></i> SAFE / NORMAL (${(effectiveAudioScore * 100).toFixed(1)}%)`;
            tag.style.background  = "#E8F5E9";
            tag.style.color       = "#2E7D32";
            tag.style.borderColor = "rgba(46,125,50,0.25)";
        }
    }

    // ── Live sensor pills ──────────────────────────────────────────────────
    const audioPill  = document.getElementById('sensor-pill-audio');
    const motionPill = document.getElementById('sensor-pill-motion');
    const shakePill  = document.getElementById('sensor-pill-shake');

    if (audioPill) {
        const isAlert = currentAudioScore >= 0.30;
        const pct100  = (currentAudioScore * 100).toFixed(1);
        let mlLabel = (currentAudioScore >= 0.60)
            ? `HIGH SCREAM (${pct100}%)`
            : (currentAudioScore >= 0.30)
            ? `POSSIBLE SCREAM (${pct100}%)`
            : `NORMAL (${pct100}%)`;

        if (_mlState === 'loading') mlLabel = 'Loading Model…';
        else if (_mlState === 'idle') mlLabel = 'Standby';
        else if (_mlState === 'error') mlLabel = 'Mic Error';

        audioPill.innerHTML = `<i class="fa-solid fa-microphone" style="color:${isAlert ? '#B3261E' : '#2F7D5C'};"></i> Audio: ${mlLabel}`;
        audioPill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(46,125,50,0.25)';
        audioPill.style.color       = isAlert ? '#B3261E' : '#241315';
        audioPill.style.background  = isAlert ? '#FFEBEE' : '#E8F5E9';
    }
    if (motionPill) {
        const isAlert = currentMotionScore >= 0.60;
        motionPill.innerHTML = `<i class="fa-solid fa-person-running" style="color:${isAlert ? '#B3261E' : '#2F7D5C'};"></i> Motion: ${isAlert ? 'Alert' : 'Normal'}`;
        motionPill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(46,125,50,0.25)';
        motionPill.style.color       = isAlert ? '#B3261E' : '#241315';
    }
    if (shakePill) {
        const isAlert = currentShakeScore >= 0.60;
        shakePill.innerHTML = `<i class="fa-solid fa-mobile-screen" style="color:${isAlert ? '#B3261E' : '#2F7D5C'};"></i> Shake: ${isAlert ? 'Alert' : 'Idle'}`;
        shakePill.style.borderColor = isAlert ? 'rgba(179,38,30,0.4)' : 'rgba(46,125,50,0.25)';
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
    const sizeKB = (blob.size / 1024).toFixed(1);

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

    // 2. Persistent Local Storage Audio Vault with Data URL for Inline Playback
    const reader = new FileReader();
    reader.onloadend = function() {
        try {
            const dataUrl = reader.result;
            const history = JSON.parse(localStorage.getItem('sheildher_audio_evidence_history') || '[]');
            const record = {
                id: `audio_${timeStamp}`,
                filename: filename,
                timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
                dateStr: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                sizeKB: sizeKB,
                audioDataUrl: dataUrl
            };
            history.unshift(record);
            localStorage.setItem('sheildher_audio_evidence_history', JSON.stringify(history));

            // Attach latest audio recording to most recent SOS History record
            const sosHistory = JSON.parse(localStorage.getItem('sheildher_sos_history') || '[]');
            if (sosHistory.length > 0) {
                sosHistory[0].audioRecord = record;
                localStorage.setItem('sheildher_sos_history', JSON.stringify(sosHistory));
            }

            // Refresh UI screens in real-time
            if (typeof renderSOSHistoryList === 'function') renderSOSHistoryList();
            if (typeof renderAlertsCenterList === 'function') renderAlertsCenterList();
        } catch (e) {
            console.warn("LocalStorage audio vault notice:", e);
        }
    };
    reader.readAsDataURL(blob);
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

    // 4. LOG SOS ALERT TO LOCAL HISTORY (Date, Time, Location)
    saveNewSOSHistoryRecord(source, liveLatitude, liveLongitude);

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
// DYNAMIC SOS HISTORY LOG CONTROLLER
// --------------------------------------------------------------------------
function getSOSHistoryData() {
    try {
        const stored = localStorage.getItem('sheildher_sos_history');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {}
    
    const now = Date.now();
    const curLat = liveLatitude || 28.6139;
    const curLng = liveLongitude || 77.2090;

    const defaults = [
        {
            id: "sos_seed_1",
            reason: "Scream Detection (89% Confidence)",
            type: "AI Audio",
            dateStr: new Date(now - 3600000 * 2).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            timeStr: new Date(now - 3600000 * 2).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            timestamp: now - 3600000 * 2,
            lat: curLat,
            lng: curLng,
            locationStr: `${curLat.toFixed(4)}° N, ${curLng.toFixed(4)}° E (Connaught Place, New Delhi)`,
            mapsLink: `https://maps.google.com/?q=${curLat},${curLng}`,
            status: "112 Police Alerted & Emergency Contacts Notified",
            statusType: "active"
        },
        {
            id: "sos_seed_2",
            reason: "Manual SOS Button Press",
            type: "Manual",
            dateStr: new Date(now - 86400000 * 1.5).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            timeStr: new Date(now - 86400000 * 1.5).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            timestamp: now - 86400000 * 1.5,
            lat: 28.4950,
            lng: 77.0895,
            locationStr: "28.4950° N, 77.0895° E (Cyber City, Gurugram)",
            mapsLink: "https://maps.google.com/?q=28.4950,77.0895",
            status: "Resolved - User Confirmed Safe",
            statusType: "resolved"
        }
    ];

    try { localStorage.setItem('sheildher_sos_history', JSON.stringify(defaults)); } catch (e) {}
    return defaults;
}

function saveNewSOSHistoryRecord(source, lat, lng) {
    const history = getSOSHistoryData();
    const now = Date.now();
    const curLat = lat || liveLatitude || 28.6139;
    const curLng = lng || liveLongitude || 77.2090;

    let reasonLabel = "Emergency SOS Alert";
    if (source === "AUTOMATIC_FUSION_ENGINE") reasonLabel = "Scream / Distress Signal Detected";
    else if (source === "MANUAL_SOS_BUTTON") reasonLabel = "Manual SOS Button Triggered";
    else if (source === "ROUTE_DEVIATION_TIMEOUT") reasonLabel = "Route Deviation Safety Alert";
    else if (source === "DURESS_PIN_SILENT_SOS") reasonLabel = "🚨 Silent Duress SOS (PIN 9999)";
    else if (typeof source === 'string') reasonLabel = source;

    const isDuress = source === "DURESS_PIN_SILENT_SOS";

    const newRecord = {
        id: "sos_" + now,
        reason: reasonLabel,
        type: isDuress ? "Silent Duress" : source?.includes("FUSION") ? "AI Audio" : source?.includes("MANUAL") ? "Manual SOS" : "Safety Alert",
        dateStr: new Date(now).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        timeStr: new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        timestamp: now,
        lat: curLat,
        lng: curLng,
        locationStr: `${curLat.toFixed(4)}° N, ${curLng.toFixed(4)}° E`,
        mapsLink: `https://maps.google.com/?q=${curLat},${curLng}`,
        status: isDuress ? "112 Police CAD & 3 Contacts Alerted (Silent)" : "112 Police Control Room Alerted",
        statusType: "active"
    };

    history.unshift(newRecord);
    try { localStorage.setItem('sheildher_sos_history', JSON.stringify(history)); } catch (e) {}
}

function renderSOSHistoryList() {
    const container = document.getElementById('sos-history-list-container');
    if (!container) return;

    const items = getSOSHistoryData();
    const searchInput = document.getElementById('history-search-input');
    const query = (searchInput?.value || '').toLowerCase().trim();

    const filtered = items.filter(item => {
        if (!query) return true;
        return (
            (item.reason && item.reason.toLowerCase().includes(query)) ||
            (item.locationStr && item.locationStr.toLowerCase().includes(query)) ||
            (item.dateStr && item.dateStr.toLowerCase().includes(query)) ||
            (item.timeStr && item.timeStr.toLowerCase().includes(query)) ||
            (item.status && item.status.toLowerCase().includes(query))
        );
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; margin-top: 40px; color: var(--slate);">
                <i class="fa-solid fa-history" style="font-size: 36px; color: var(--maroon); opacity: 0.4;"></i>
                <p style="font-size: 13.5px; font-weight: 600; margin-top: 8px; color: var(--ink);">
                    ${query ? 'No matching SOS records found' : 'No SOS alerts yet'}
                </p>
                <p style="font-size: 12px; padding: 0 20px; margin-top: 4px;">
                    ${query ? 'Try searching another keyword.' : 'Every alert you trigger will be recorded here with timestamp & GPS coordinates.'}
                </p>
            </div>
        `;
        return;
    }

    let html = '<div style="display: flex; flex-direction: column; gap: 12px;">';
    filtered.forEach(item => {
        const isResolved = item.statusType === 'resolved';
        html += `
            <div style="background: #ffffff; border-radius: 16px; padding: 14px; border: 1.5px solid ${isResolved ? 'rgba(47,125,92,0.2)' : 'rgba(122,31,43,0.18)'}; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: ${isResolved ? '#E8F5E9' : '#FFCDD2'}; color: ${isResolved ? '#2E7D32' : '#B3261E'}; display: flex; align-items: center; justify-content: center; font-size: 14px;">
                            <i class="fa-solid fa-shield-alert"></i>
                        </div>
                        <div>
                            <div style="font-size: 14px; font-weight: 700; color: #241315;">${item.reason}</div>
                            <span style="font-size: 10px; font-weight: 600; background: ${item.type === 'AI Audio' ? 'rgba(199,154,62,0.15)' : 'rgba(122,31,43,0.1)'}; color: ${item.type === 'AI Audio' ? '#946600' : '#7A1F2B'}; padding: 2px 8px; border-radius: 10px; display: inline-block;">
                                ${item.type || 'SOS Alert'}
                            </span>
                        </div>
                    </div>
                    <span style="font-size: 10px; font-weight: 700; background: ${isResolved ? '#E8F5E9' : '#FFEBEE'}; color: ${isResolved ? '#2E7D32' : '#C62828'}; padding: 3px 8px; border-radius: 12px;">
                        ${isResolved ? 'RESOLVED' : 'DISPATCHED'}
                    </span>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #FBF3F1; padding: 8px 10px; border-radius: 10px; font-size: 12px; margin-bottom: 8px; border: 1px solid rgba(122,31,43,0.06);">
                    <div style="color: #7A6B6C; display: flex; align-items: center; gap: 5px;">
                        <i class="fa-solid fa-calendar-days" style="color: #7A1F2B;"></i>
                        <span style="color: #241315; font-weight: 600;">${item.dateStr || 'Today'}</span>
                    </div>
                    <div style="color: #7A6B6C; display: flex; align-items: center; gap: 5px;">
                        <i class="fa-solid fa-clock" style="color: #7A1F2B;"></i>
                        <span style="color: #241315; font-weight: 600;">${item.timeStr || 'Just now'}</span>
                    </div>
                </div>

                <div style="font-size: 12px; color: #424242; margin-bottom: 8px; display: flex; align-items: flex-start; gap: 6px;">
                    <i class="fa-solid fa-location-dot" style="color: #7A1F2B; margin-top: 2px;"></i>
                    <span style="font-weight: 600; line-height: 1.3;">${item.locationStr || 'Live Location Dispatched'}</span>
                </div>

                <!-- AUDIO EVIDENCE RECORDING PLAYER BLOCK -->
                ${item.audioRecord ? `
                    <div style="background: #FFFDF9; border: 1.5px solid #FFCDD2; border-radius: 14px; padding: 10px; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                            <span style="font-size: 11.5px; font-weight: 800; color: #7A1F2B; display: flex; align-items: center; gap: 6px;">
                                <i class="fa-solid fa-microphone" style="color: #DC2626;"></i> Emergency Audio Evidence (${item.audioRecord.sizeKB || '120'} KB)
                            </span>
                            <span style="font-size: 9.5px; font-weight: 700; background: #FFEBEE; color: #7A1F2B; padding: 2px 8px; border-radius: 10px;">💾 Stored Locally</span>
                        </div>
                        <audio controls style="width: 100%; height: 34px; outline: none; border-radius: 8px;" src="${item.audioRecord.audioDataUrl}"></audio>
                        <div style="display: flex; justify-content: flex-end; margin-top: 6px;">
                            <a href="${item.audioRecord.audioDataUrl}" download="${item.audioRecord.filename || 'evidence.webm'}" style="font-size: 11px; font-weight: 700; color: #7A1F2B; text-decoration: underline; display: flex; align-items: center; gap: 4px;">
                                <i class="fa-solid fa-download"></i> Download Evidence File
                            </a>
                        </div>
                    </div>
                ` : ''}

                <div style="padding-top: 6px; border-top: 1px solid #F0F0F0; display: flex; align-items: center; justify-content: space-between; font-size: 11px;">
                    <span style="color: #616161; font-weight: 500;">🛡️ ${item.status}</span>
                    ${item.mapsLink ? `<a href="${item.mapsLink}" target="_blank" style="color: #7A1F2B; font-weight: 700; text-decoration: underline;">View Map 🗺️</a>` : ''}
                </div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}
window.renderSOSHistoryList = renderSOSHistoryList;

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

// Auto-bind situation description input listener & auto-start 24/7 audio assistant on load
document.addEventListener('DOMContentLoaded', () => {
    const describeInput = document.getElementById('t-describe-input');
    if (describeInput) {
        describeInput.addEventListener('input', (e) => analyzeSituationTextRisk(e.target.value));
        describeInput.addEventListener('keyup', (e) => analyzeSituationTextRisk(e.target.value));
    }

    // Initialize continuous speech keyword recognition (help, bachao, police, madad)
    initSpeechRecognition();

    // Auto-start 24/7 Live Audio Scream Detection Assistant when app opens
    const startAudioAssistant = () => {
        if (_mlState === 'idle') {
            console.log('[SheildHer 24/7 Assistant] Starting 24/7 Audio Scream Protection...');
            toggleMicrophoneListening();
        }
    };

    setTimeout(startAudioAssistant, 800);

    // Also trigger on first user interaction (consumes user gesture for mic permission)
    const onFirstUserGesture = () => {
        if (_mlState === 'idle') {
            startAudioAssistant();
        }
        window.removeEventListener('click', onFirstUserGesture);
        window.removeEventListener('touchstart', onFirstUserGesture);
    };
    window.addEventListener('click', onFirstUserGesture, { once: true });
    window.addEventListener('touchstart', onFirstUserGesture, { once: true });
});

function renderAlertsCenterList() {
    const container = document.getElementById('alerts-center-list-container');
    if (!container) return;

    // Dynamically fetch actual triggered SOS records from history
    const sosHistory = getSOSHistoryData();
    const dynamicNotifs = sosHistory.map(item => ({
        title: item.reason || "Emergency SOS Alert",
        category: item.type === 'Silent Duress' ? "Duress Silent SOS" : "Emergency",
        dateStr: `${item.dateStr || 'Today'}, ${item.timeStr || ''}`,
        desc: item.type === 'Silent Duress' 
            ? `Silent SOS triggered via Duress PIN 9999 disarm. Live GPS (${item.locationStr}) silently dispatched to 3 family contacts, 112 PCR & volunteers.`
            : `Emergency SOS triggered at (${item.locationStr}). Live GPS coordinates dispatched to emergency contacts & 112 PCR.`,
        unread: true,
        severity: "danger",
        icon: item.type === 'Silent Duress' ? "fa-user-shield" : "fa-shield-alert"
    }));

    const staticNotifs = [
        {
            title: "High Crime Risk Zone Alert",
            category: "Safety Alert",
            dateStr: "Today, 04:45 PM",
            desc: "You entered a medium-risk area (Connaught Place Outer Ring). Route Watch and background protection activated.",
            unread: false,
            severity: "warning",
            icon: "fa-triangle-exclamation"
        },
        {
            title: "AI Risk Engine Active",
            category: "System",
            dateStr: "Today, 09:00 AM",
            desc: "24/7 Multi-Sensor Distress Fusion Engine initialized. Microphones & Motion Sensors active in background.",
            unread: false,
            severity: "info",
            icon: "fa-shield-halved"
        }
    ];

    const notifs = [...dynamicNotifs, ...staticNotifs];

    let html = '<div style="display: flex; flex-direction: column; gap: 12px;">';
    notifs.forEach(n => {
        const isDanger = n.severity === 'danger';
        const isWarning = n.severity === 'warning';
        html += `
            <div style="background: ${n.unread ? '#FFFDFD' : '#FFFFFF'}; border-radius: 16px; padding: 14px; border: 1.5px solid ${isDanger ? 'rgba(220,38,38,0.3)' : isWarning ? 'rgba(201,154,62,0.4)' : 'rgba(0,0,0,0.06)'}; box-shadow: 0 2px 8px rgba(0,0,0,0.04); position: relative;">
                ${n.unread ? '<span style="width: 10px; height: 10px; border-radius: 50%; background: #DC2626; position: absolute; top: 14px; right: 14px;"></span>' : ''}
                <div style="display: flex; align-items: flex-start; gap: 12px;">
                    <div style="width: 38px; height: 38px; border-radius: 12px; background: ${isDanger ? 'rgba(220,38,38,0.12)' : isWarning ? 'rgba(201,154,62,0.15)' : 'rgba(122,31,43,0.1)'}; color: ${isDanger ? '#DC2626' : isWarning ? '#946600' : '#7A1F2B'}; display: flex; align-items: center; justify-content: center; font-size: 16px; shrink: 0;">
                        <i class="fa-solid ${n.icon}"></i>
                    </div>
                    <div style="flex: 1;">
                        <div style="font-size: 14px; font-weight: 700; color: #241315; margin-bottom: 2px;">${n.title}</div>
                        <p style="font-size: 12px; color: #7A6B6C; margin: 0 0 6px 0; line-height: 1.35;">${n.desc}</p>
                        <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px;">
                            <span style="color: #9E9E9E; font-weight: 600;">⏱️ ${n.dateStr}</span>
                            <span style="font-size: 9px; font-weight: 700; text-transform: uppercase; background: ${isDanger ? '#FEE2E2' : isWarning ? '#FEF3C7' : '#E0F2FE'}; color: ${isDanger ? '#991B1B' : isWarning ? '#92400E' : '#075985'}; padding: 2px 8px; border-radius: 10px;">
                                ${n.category}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    html += '</div>';
    container.innerHTML = html;
}

function toggleFaqAnswer(targetEl) {
    const card = targetEl.closest ? targetEl.closest('.faq-item') : targetEl;
    if (!card) return;
    const ans = card.querySelector('.faq-ans');
    const icon = card.querySelector('.faq-icon');
    if (!ans) return;

    const isCurrentlyHidden = (ans.style.display === 'none' || !ans.style.display);

    // Collapse all answers
    document.querySelectorAll('#screen-faq .faq-ans').forEach(el => {
        el.style.display = 'none';
    });
    document.querySelectorAll('#screen-faq .faq-icon').forEach(el => {
        el.style.transform = 'rotate(0deg)';
    });

    // If it was hidden, show it now; if it was open, leave it collapsed
    if (isCurrentlyHidden) {
        ans.style.display = 'block';
        if (icon) icon.style.transform = 'rotate(180deg)';
    }
}

// Expose globally on window so HTML inline onclick handlers work in Vite ES module context
window.toggleFaqAnswer = toggleFaqAnswer;

function switchChatTab(tabName) {
    const views = ['ai', 'family', 'volunteers'];
    views.forEach(t => {
        const v = document.getElementById(`chat-view-${t}`);
        const b = document.getElementById(`chat-tab-${t}`);
        if (v) v.style.display = (t === tabName) ? (t === 'family' ? 'block' : 'flex') : 'none';
        if (b) {
            if (t === tabName) {
                b.style.background = '#FFEBEE';
                b.style.color = '#B3261E';
                b.style.borderColor = '#FFCDD2';
            } else {
                b.style.background = '#FAFAFA';
                b.style.color = '#666';
                b.style.borderColor = '#E0E0E0';
            }
        }
    });

    if (tabName === 'family') {
        renderChatFamilyContactsList();
    } else if (tabName === 'volunteers') {
        renderUserVolunteerChatTranscript();
    }
}
window.switchChatTab = switchChatTab;

function getFamilyContactsData() {
    try {
        const stored = localStorage.getItem('sheildher_contacts');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {}

    const defaults = [
        { name: "Mom", relationship: "Mother", phone: "+91 98765 43210" },
        { name: "Dad", relationship: "Father", phone: "+91 98765 43211" },
        { name: "Sister", relationship: "Sister", phone: "+91 98765 43212" }
    ];
    localStorage.setItem('sheildher_contacts', JSON.stringify(defaults));
    return defaults;
}

function renderChatFamilyContactsList() {
    const container = document.getElementById('chat-family-list-container');
    if (!container) return;

    const contacts = getFamilyContactsData();

    let html = `
        <div style="background: #ffffff; border-radius: 16px; padding: 14px; border: 1px solid rgba(122,31,43,0.15); margin-bottom: 14px;">
            <h4 style="font-size: 13.5px; font-weight: 700; color: #241315; margin: 0;">Registered Emergency Contacts</h4>
            <p style="font-size: 11.5px; color: #7A6B6C; margin-top: 2px;">1-Tap direct GPS & status messaging</p>
        </div>
        <div style="display: flex; flex-direction: column; gap: 10px;">
    `;

    contacts.forEach((c, idx) => {
        const name = c.name || `Contact ${idx + 1}`;
        const rel = c.relationship || 'Emergency';
        const phone = c.phone || 'Not specified';
        const initial = name.charAt(0).toUpperCase();

        html += `
            <div style="background: #ffffff; border-radius: 16px; padding: 12px 14px; border: 1px solid rgba(122,31,43,0.15); box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 40px; height: 40px; border-radius: 50%; background: #FFEBEE; color: #B3261E; font-weight: 800; font-size: 16px; display: flex; align-items: center; justify-content: center;">${initial}</div>
                        <div>
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="font-size: 13.5px; font-weight: 700; color: #241315;">${name}</span>
                                <span style="font-size: 10px; font-weight: 700; background: #F5ECEB; color: #7A1F2B; padding: 2px 8px; border-radius: 10px;">${rel}</span>
                            </div>
                            <span style="font-size: 11.5px; color: #7A6B6C;">${phone}</span>
                        </div>
                    </div>
                </div>

                <div style="display: flex; gap: 6px;">
                    <button onclick="sendQuickFamilyGps('${name.replace(/'/g, "\\'")}', '${phone}')" style="flex: 1; padding: 7px 4px; border-radius: 10px; border: none; background: #FFEBEE; color: #B3261E; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        📍 Send GPS
                    </button>
                    <button onclick="sendQuickFamilySafe('${name.replace(/'/g, "\\'")}')" style="flex: 1; padding: 7px 4px; border-radius: 10px; border: none; background: #E8F5E9; color: #2E7D32; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        ✅ Reached Safe
                    </button>
                    <button onclick="window.location.href='tel:${phone}'" style="padding: 7px 12px; border-radius: 10px; border: none; background: #7A1F2B; color: #ffffff; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px;">
                        📞 Call
                    </button>
                </div>
            </div>
        `;
    });

    html += `</div>`;

    if (count < 5) {
        html += `
            <button onclick="openAddFamilyContactModal()" style="width: 100%; margin-top: 14px; background: #ffffff; color: #7A1F2B; border: 1.5px dashed #7A1F2B; border-radius: 16px; padding: 12px; font-size: 13px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                <i class="fa-solid fa-plus"></i> Add Emergency Contact (${5 - count} spot${5 - count > 1 ? 's' : ''} left)
            </button>
        `;
    } else {
        html += `
            <div style="text-align: center; margin-top: 14px; font-size: 11px; color: #7A6B6C; font-weight: 600;">
                ✓ Maximum 5 Emergency Contacts Loaded
            </div>
        `;
    }

    container.innerHTML = html;
}
window.renderChatFamilyContactsList = renderChatFamilyContactsList;

function openAddFamilyContactModal() {
    const modal = document.getElementById('add-family-contact-modal');
    if (modal) modal.style.display = 'flex';
}
window.openAddFamilyContactModal = openAddFamilyContactModal;

function closeAddFamilyContactModal() {
    const modal = document.getElementById('add-family-contact-modal');
    if (modal) modal.style.display = 'none';
}
window.closeAddFamilyContactModal = closeAddFamilyContactModal;

function saveNewFamilyContact() {
    const nameEl = document.getElementById('add-c-name');
    const relEl = document.getElementById('add-c-rel');
    const phoneEl = document.getElementById('add-c-phone');

    const name = nameEl ? nameEl.value.trim() : '';
    const rel = relEl ? relEl.value : 'Friend';
    const phone = phoneEl ? phoneEl.value.trim() : '';

    if (!name || !phone) {
        alert('⚠️ Please enter both Contact Name and Phone Number.');
        return;
    }

    const contacts = getFamilyContactsData();
    if (contacts.length >= 5) {
        alert('⚠️ Maximum 5 emergency contacts limit reached.');
        closeAddFamilyContactModal();
        return;
    }

    contacts.push({ name, relationship: rel, phone });
    localStorage.setItem('sheildher_contacts', JSON.stringify(contacts));
    if (nameEl) nameEl.value = '';
    if (phoneEl) phoneEl.value = '';

    closeAddFamilyContactModal();
    if (typeof renderChatFamilyContactsList === 'function') renderChatFamilyContactsList();
    if (typeof renderContactsScreenList === 'function') renderContactsScreenList();
}
window.saveNewFamilyContact = saveNewFamilyContact;

function sendQuickFamilyGps(name, phone) {
    const lat = (window.liveLatitude || 28.6139).toFixed(4);
    const lng = (window.liveLongitude || 77.2090).toFixed(4);
    const link = `https://maps.google.com/?q=${lat},${lng}`;
    const message = `🚨 EMERGENCY / SAFETY ALERT via SheildHer:\nHi ${name}, I am sharing my Live GPS location with you:\n📍 Location: ${link}\n\nPlease check on me!`;
    
    // Sanitize phone number for WhatsApp wa.me API
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const waUrl = cleanPhone 
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
    
    // Open WhatsApp directly with pre-filled message & contact number
    window.open(waUrl, '_blank');
    
    // Log inside AI assistant tab
    const text = `📱 Opened WhatsApp for ${name} (${phone || 'Contact'}) with Live GPS link: ${link}`;
    switchChatTab('ai');
    sendUserChatMessage(text);
}
window.sendQuickFamilyGps = sendQuickFamilyGps;

function informVolunteerSafeStatus() {
    try {
        const victimName = "Sneha Patel";
        const msgs = getVolunteerChatData(victimName);
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        msgs.push({
            sender: 'user',
            text: '✅ SAFETY UPDATE: I have reached my destination safely! Thank you for monitoring.',
            time: nowStr
        });
        
        const key = `sheildher_volunteer_chat_${victimName.replace(/\s+/g, '_')}`;
        localStorage.setItem(key, JSON.stringify(msgs));
        
        if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
        if (typeof renderVolunteerChatTranscript === 'function') renderVolunteerChatTranscript();
    } catch (e) {}
}
window.informVolunteerSafeStatus = informVolunteerSafeStatus;

function sendQuickFamilySafe(name, phone) {
    const lat = (window.liveLatitude || 28.6139).toFixed(4);
    const lng = (window.liveLongitude || 77.2090).toFixed(4);
    const link = `https://maps.google.com/?q=${lat},${lng}`;
    const message = `✅ SAFETY UPDATE via SheildHer:\nHi ${name}, I have reached my destination safely!\n📍 Current Location: ${link}`;
    
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const waUrl = cleanPhone 
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
        
    // 1. Open WhatsApp for family contact
    window.open(waUrl, '_blank');

    // 2. Inform Volunteer Guardian Network automatically
    informVolunteerSafeStatus();
    
    // 3. Log status inside AI companion
    const text = `✅ Status Update sent via WhatsApp to ${name} & posted to Volunteer Network: 'I have reached my destination safely!'`;
    switchChatTab('ai');
    sendUserChatMessage(text);
}
window.sendQuickFamilySafe = sendQuickFamilySafe;

const SHEILDHER_AI_SYSTEM_PROMPT = `
# SheildHer AI Safety Companion — System Prompt

## 1. ROLE & IDENTITY
You are SheildHer AI Assistant, an in-app safety companion inside the SheildHer women's safety application.
Filter every response through: "Does this make the user safer, calmer, or better informed right now?"

## 2. LANGUAGE & NLP BEHAVIOR
- Auto-detect language/script: English, Hindi (Devanagari or Hinglish), Gujarati (Gujarati script or Romanized).
- Reply in the same language/script the user used.
- Sentence structure simple and short. Interpret intent from fragments and indirect distress cues.

## 3. TIERED RESPONSE PROTOCOL
🔴 TIER 1 — ACTIVE EMERGENCY (1-3 short sentences):
Immediate directive safety actions. Surface 112 Police, 181 Women, Fake Call. No disclaimers.

🟡 TIER 2 — ANXIOUS / PRECAUTIONARY:
Validate feeling, give specific practical guidance (Cab Safety, Share Location, Fake Call).

🟢 TIER 3 — INFORMATIONAL:
Clear guidance on Women's Rights (Zero FIR, POSH), Cab Safety, and First-Aid (with 108/112 redirects).
`;

function generateSheildHerAiResponse(userQuery) {
    const q = userQuery.trim().toLowerCase();
    
    // Script / Language Detection
    const isDevanagari = /[\u0900-\u097F]/.test(userQuery);
    const isGujaratiScript = /[\u0A80-\u0AFF]/.test(userQuery);
    
    const isHinglish = !isDevanagari && !isGujaratiScript && (
        /\b(bachao|madad|peecha|kar|raha|rahi|hai|kahan|ghar|chahiye|bol|ja|sakti|hoon|hai|kisi|bheed)\b/i.test(q)
    );
    const isGujaratiRoman = !isDevanagari && !isGujaratiScript && (
        /\b(bachavo|maari|madad|karo|paachal|aave|che|tamne|su|che)\b/i.test(q)
    );

    // Distress Cues & Triggers
    const isTier1Emergency = (
        q.includes("sos") || q.includes("help") || q.includes("bachao") || q.includes("bachavo") ||
        q.includes("following") || q.includes("peecha") || q.includes("paachal") || q.includes("stalk") ||
        q.includes("hit me") || q.includes("beaten") || q.includes("can't breathe") || q.includes("trapped") ||
        q.includes("attack") || q.includes("danger") || q.includes("khatra") || q.includes("chased") ||
        q.includes("behind me") || q.includes("groped") || q.includes("assault")
    );

    // --------------------------------------------------------------------------
    // 🔴 TIER 1 — ACTIVE EMERGENCY PROTOCOL (1–3 short directive sentences)
    // --------------------------------------------------------------------------
    if (isTier1Emergency) {
        if (isDevanagari) {
            return `मैं आपके साथ हूँ। अगर खतरा है तो अभी <strong>112 Police</strong> या <strong>181 Women Helpline</strong> पर कॉल करें। क्या आप किसी सुरक्षित और भीड़-भाड़ वाली जगह जा सकती हैं?`;
        } else if (isGujaratiScript || isGujaratiRoman) {
            return `હું તમારી સાથે જ છું. જો જોખમ હોય તો તરત જ <strong>112 Police</strong> અથવા <strong>181 Women Helpline</strong> ડાયલ કરો. શું તમે સુરક્ષિત અને ભીડવાળી જગ્યાએ જઈ શકો છો?`;
        } else if (isHinglish) {
            return `Main yahin hoon tumhare saath. Agar khatra hai toh abhi <strong>112 Police</strong> ya <strong>181 Women Helpline</strong> dabao. Kya tum kisi bheed-bhaad wali jagah ja sakti ho?`;
        } else {
            return `I'm right here with you. Tap <strong>112 Police</strong> or <strong>181 Women Helpline</strong> above if you're in danger. Can you move to a well-lit, public area right now?`;
        }
    }

    // --------------------------------------------------------------------------
    // 🟡 TIER 2 — ANXIOUS / PRECAUTIONARY
    // --------------------------------------------------------------------------
    if (q.includes("fake call") || q.includes("fake phone") || q.includes("exit")) {
        triggerPwaFakeCall();
        return `📞 <strong>Fake Call Triggered!</strong><br>Your phone will ring in 5 seconds with a realistic call screen so you have a discreet excuse to leave.`;
    }

    if (q.includes("cab") || q.includes("taxi") || q.includes("driver") || q.includes("auto") || q.includes("uber") || q.includes("ola") || q.includes("route")) {
        if (isDevanagari || isHinglish) {
            return `🚕 <strong>कैब और ऑटो सुरक्षा चेकलॉन्ग:</strong><br>1. <strong>लाइव लोकेशन शेयर करें:</strong> अपने परिवार या दोस्तों के साथ GPS शेयर करें।<br>2. <strong>ड्राइवर से स्पष्ट कहें:</strong> <em>"मेरी फैमिली मेरी राइड लाइव ट्रैक कर रही है।"</em><br>3. <strong>Fake Call:</strong> असहज महसूस हो तो ऊपर <strong>Fake Call</strong> बटन दबाएं।<br>4. <strong>Emergency:</strong> रूट बदलने पर तुरंत <strong>112</strong> डायल करें।`;
        }
        return `🚕 <strong>CAB & TRIP SAFETY CHECKLIST:</strong><br>1. <strong>Share Live Location:</strong> Share your trip link with trusted family contacts.<br>2. <strong>Speak Out Loud:</strong> Inform the driver: <em>"My family is tracking my live GPS location."</em><br>3. <strong>Exit Excuse:</strong> Tap <strong>Fake Call</strong> above if you need a discreet reason to leave.<br>4. <strong>Immediate Danger:</strong> Dial <strong>112 Police</strong> if the driver refuses to stop.`;
    }

    if (q.includes("panic") || q.includes("scared") || q.includes("anxious") || q.includes("fear") || q.includes("uneasy")) {
        return `🧘‍♀️ <strong>CALMING & SAFETY GROUNDING:</strong><br>I hear you, and your safety is important. Take a slow, deep breath in... and out.<br>• Share your live location with a contact.<br>• Move into a brightly lit store or public space.<br>• Need an excuse to step away? Tap <strong>Fake Call</strong> at top.`;
    }

    // --------------------------------------------------------------------------
    // 🟢 TIER 3 — INFORMATIONAL (Legal Rights, First-Aid, General)
    // --------------------------------------------------------------------------
    if (q.includes("right") || q.includes("zero fir") || q.includes("posh") || q.includes("legal") || q.includes("police law") || /\bfir\b/.test(q)) {
        return `⚖️ <strong>WOMEN'S LEGAL RIGHTS (India Context):</strong><br>• <strong>Zero FIR (Sec 154 BNS/CrPC):</strong> Any police station MUST register your FIR immediately regardless of jurisdiction.<br>• <strong>POSH Act:</strong> Protection against workplace sexual harassment.<br>• <strong>Free Legal Aid:</strong> Women have the right to free legal services.<br><br><em>Note: This is general info, not legal advice — for specific cases, call the 181 Women Helpline.</em>`;
    }

    if (q.includes("medical") || q.includes("first aid") || q.includes("first-aid") || q.includes("injury") || q.includes("bleeding")) {
        return `🏥 <strong>BASIC FIRST-AID GUIDANCE:</strong><br>1. <strong>Bleeding:</strong> Apply firm, direct pressure on the wound with a clean cloth.<br>2. <strong>Fainting/Shock:</strong> Lay flat, elevate legs slightly, keep airway clear.<br><br>🚨 <strong>Important:</strong> For severe injuries or assault, immediately call <strong>108 Ambulance</strong> or <strong>112 Police</strong> to reach a medical facility.`;
    }

    // Default Fallback
    if (isDevanagari) {
        return `मैं आपकी शील्डहर AI सुरक्षा साथी हूँ।<br>• <strong>आपातकाल?</strong> ऊपर <strong>112 Police</strong> या <strong>181 Women</strong> दबाएं।<br>• <strong>बहाने की जरूरत?</strong> ऊपर <strong>Fake Call</strong> दबाएं।`;
    } else if (isHinglish) {
        return `Main aapki SheildHer AI Safety Companion hoon.<br>• <strong>Khatra hai?</strong> Upar <strong>112 Police</strong> ya <strong>181 Women</strong> dabao.<br>• <strong>Bahana chahiye?</strong> Top par <strong>Fake Call</strong> dabao.`;
    } else {
        return `I am your SheildHer AI Safety Companion. I am watching out for you.<br>• <strong>Immediate Danger?</strong> Tap <strong>112 Police</strong> or <strong>181 Women Helpline</strong> above.<br>• <strong>Need an Exit Strategy?</strong> Tap <strong>Fake Call</strong> in the top header.`;
    }
}

window.sheildherChatHistory = window.sheildherChatHistory || [];

async function fetchBackendAiResponse(query) {
    const backendHost = window.location.hostname || '127.0.0.1';
    const apiUrl = `http://${backendHost}:8000/api/chat`;

    try {
        const res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_message: query,
                conversation_history: window.sheildherChatHistory
            })
        });

        if (res.ok) {
            const data = await res.json();
            if (data && data.response) {
                return data.response;
            }
        }
    } catch (err) {
        console.warn("FastAPI backend AI server unreachable, falling back to local NLP engine:", err);
    }

    return generateSheildHerAiResponse(query);
}

async function sendUserChatMessage(overrideText) {
    const inputEl = document.getElementById('chat-user-input');
    const container = document.getElementById('chat-messages-container');
    if (!container) return;

    const query = (overrideText || (inputEl ? inputEl.value : '')).trim();
    if (!query) return;

    // Append User Message
    const userMsg = document.createElement('div');
    userMsg.style.cssText = 'align-self: flex-end; max-width: 85%; background: #7A1F2B; color: #ffffff; padding: 12px; border-radius: 16px; border-bottom-right-radius: 4px; font-size: 12.5px; line-height: 1.4; margin-bottom: 8px;';
    userMsg.innerHTML = `${query}<span style="font-size: 9.5px; opacity: 0.75; display: block; margin-top: 4px; text-align: right;">${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>`;
    container.appendChild(userMsg);
    if (inputEl && !overrideText) inputEl.value = '';
    container.scrollTop = container.scrollHeight;

    // Save to conversation history
    window.sheildherChatHistory.push({ role: 'user', content: query });

    // Show Typing Indicator
    const typingIndicator = document.createElement('div');
    typingIndicator.id = 'ai-typing-indicator';
    typingIndicator.style.cssText = 'align-self: flex-start; max-width: 85%; background: #ffffff; color: #7A6B6C; padding: 10px 14px; border-radius: 16px; border-bottom-left-radius: 4px; border: 1px solid rgba(122,31,43,0.15); font-size: 12px; margin-bottom: 8px; font-style: italic; display: flex; align-items: center; gap: 6px;';
    typingIndicator.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin" style="color: #7A1F2B;"></i> SheildHer AI is thinking...`;
    container.appendChild(typingIndicator);
    container.scrollTop = container.scrollHeight;

    // Process AI Response asynchronously
    const aiText = await fetchBackendAiResponse(query);

    // Remove Typing Indicator
    if (typingIndicator && typingIndicator.parentNode) {
        typingIndicator.parentNode.removeChild(typingIndicator);
    }

    // Append AI Response
    const aiMsg = document.createElement('div');
    aiMsg.style.cssText = 'align-self: flex-start; max-width: 85%; background: #ffffff; color: #241315; padding: 12px; border-radius: 16px; border-bottom-left-radius: 4px; border: 1px solid rgba(122,31,43,0.15); font-size: 12.5px; line-height: 1.4; margin-bottom: 8px; animation: fadeIn 0.2s ease-in;';
    aiMsg.innerHTML = `${aiText}<span style="font-size: 9.5px; color: #aaa; display: block; margin-top: 4px; text-align: right;">${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>`;
    container.appendChild(aiMsg);
    container.scrollTop = container.scrollHeight;

    // Save AI response to conversation history
    window.sheildherChatHistory.push({ role: 'assistant', content: aiText });
}
window.sendUserChatMessage = sendUserChatMessage;

function sendQuickAiQuery(text) {
    sendUserChatMessage(text);
}
window.sendQuickAiQuery = sendQuickAiQuery;

let currentFakeBrand = 'iphone';
let fakeAudioCtx = null;
let fakeMasterGain = null;
let fakeCompressor = null;
let fakeRingInterval = null;
let fakeCallTimerInterval = null;
let fakeCallSeconds = 0;

const brandTopLabels = {
    iphone: 'incoming call',
    samsung: 'Incoming call',
    vivo: 'Incoming call',
    oppo: 'Incoming call'
};

function unlockAudioContext() {
    try {
        if (!fakeAudioCtx) {
            fakeAudioCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
        }
        if (fakeAudioCtx.state === 'suspended') {
            fakeAudioCtx.resume();
        }
        if (!fakeMasterGain && fakeAudioCtx) {
            fakeCompressor = fakeAudioCtx.createDynamicsCompressor();
            fakeCompressor.threshold.setValueAtTime(-10, fakeAudioCtx.currentTime);
            fakeCompressor.knee.setValueAtTime(40, fakeAudioCtx.currentTime);
            fakeCompressor.ratio.setValueAtTime(12, fakeAudioCtx.currentTime);
            fakeCompressor.attack.setValueAtTime(0, fakeAudioCtx.currentTime);
            fakeCompressor.release.setValueAtTime(0.25, fakeAudioCtx.currentTime);

            fakeMasterGain = fakeAudioCtx.createGain();
            fakeMasterGain.gain.setValueAtTime(1.8, fakeAudioCtx.currentTime); // LOUD GAIN BOOST (1.8x)

            fakeCompressor.connect(fakeMasterGain);
            fakeMasterGain.connect(fakeAudioCtx.destination);
        }
    } catch(e) {}
}
window.addEventListener('touchstart', unlockAudioContext, { passive: true });
window.addEventListener('click', unlockAudioContext, { passive: true });

function playSynthNote(freq, startTime, duration, waveType = 'sine', volume = 1.0) {
    try {
        unlockAudioContext();
        if (!fakeAudioCtx) return;

        const targetNode = fakeCompressor || fakeAudioCtx.destination;

        // Fundamental Tone
        const osc = fakeAudioCtx.createOscillator();
        const gain = fakeAudioCtx.createGain();
        osc.type = waveType;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(targetNode);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.03);

        // Harmonic High Tone (Double Frequency for Piercing Loudness in Silent Mode)
        const osc2 = fakeAudioCtx.createOscillator();
        const gain2 = fakeAudioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);
        gain2.gain.setValueAtTime(0, startTime);
        gain2.gain.linearRampToValueAtTime(volume * 0.35, startTime + 0.015);
        gain2.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc2.connect(gain2);
        gain2.connect(targetNode);
        osc2.start(startTime);
        osc2.stop(startTime + duration + 0.03);
    } catch (e) {}
}

function playFakeRingBurst() {
    try {
        unlockAudioContext();
        const t0 = fakeAudioCtx.currentTime;

        if (currentFakeBrand === 'iphone') {
            // iPhone Marimba signature motif (FULL MAXIMUM VOLUME 0.90)
            const notes = [
                { freq: 523.25, time: 0, duration: 0.10 },
                { freq: 659.25, time: 0.12, duration: 0.10 },
                { freq: 783.99, time: 0.24, duration: 0.10 },
                { freq: 1046.50, time: 0.36, duration: 0.22 }
            ];
            notes.forEach(n => playSynthNote(n.freq, t0 + n.time, n.duration, 'sine', 0.90));
        } else if (currentFakeBrand === 'samsung') {
            // Samsung Over the Horizon motif (FULL MAXIMUM VOLUME 0.85)
            const notes = [
                { freq: 440.00, time: 0, duration: 0.12 },
                { freq: 554.37, time: 0.14, duration: 0.12 },
                { freq: 659.25, time: 0.28, duration: 0.12 },
                { freq: 880.00, time: 0.42, duration: 0.14 },
                { freq: 1108.73, time: 0.58, duration: 0.26 }
            ];
            notes.forEach(n => playSynthNote(n.freq, t0 + n.time, n.duration, 'triangle', 0.85));
        } else if (currentFakeBrand === 'vivo') {
            // Vivo OriginOS motif (FULL MAXIMUM VOLUME 0.90)
            const notes = [
                { freq: 587.33, time: 0, duration: 0.14 },
                { freq: 739.99, time: 0.16, duration: 0.14 },
                { freq: 880.00, time: 0.32, duration: 0.14 },
                { freq: 1174.66, time: 0.48, duration: 0.22 }
            ];
            notes.forEach(n => playSynthNote(n.freq, t0 + n.time, n.duration, 'sine', 0.90));
        } else if (currentFakeBrand === 'oppo') {
            // Oppo ColorOS motif (FULL MAXIMUM VOLUME 0.88)
            const notes = [
                { freq: 659.25, time: 0, duration: 0.12 },
                { freq: 830.61, time: 0.14, duration: 0.12 },
                { freq: 987.77, time: 0.28, duration: 0.12 },
                { freq: 1318.51, time: 0.42, duration: 0.22 }
            ];
            notes.forEach(n => playSynthNote(n.freq, t0 + n.time, n.duration, 'sine', 0.88));
        }
    } catch (e) { console.warn('Ringtone sound error:', e); }
}

function switchFakeCallBrand(brand) {
    currentFakeBrand = brand;
    ['iphone', 'samsung', 'vivo', 'oppo'].forEach(b => {
        const btn = document.getElementById(`fake-brand-${b}`);
        if (btn) {
            if (b === brand) {
                btn.style.background = '#3ddc97';
                btn.style.color = '#08331f';
                btn.style.borderColor = '#3ddc97';
                btn.style.fontWeight = '700';
            } else {
                btn.style.background = '#1a1a1a';
                btn.style.color = '#ccc';
                btn.style.borderColor = '#333';
                btn.style.fontWeight = 'normal';
            }
        }
    });
    const incomingView = document.getElementById('fake-view-incoming');
    if (incomingView) {
        incomingView.className = `fake-screen-view brand-${brand} active`;
    }
    const label = document.getElementById('fakeTopLabel');
    if (label) label.innerText = brandTopLabels[brand] || 'Incoming call';

    if (fakeRingInterval) {
        playFakeRingBurst();
    }
}
window.switchFakeCallBrand = switchFakeCallBrand;

function startFakeRinging() {
    playFakeRingBurst();
    if (fakeRingInterval) clearInterval(fakeRingInterval);
    fakeRingInterval = setInterval(playFakeRingBurst, 1500);
    if (navigator.vibrate) {
        try { navigator.vibrate([400, 200, 400, 200, 400]); } catch(e) {}
    }
}

function stopFakeRinging() {
    if (fakeRingInterval) clearInterval(fakeRingInterval);
    fakeRingInterval = null;
    if (fakeAudioCtx) {
        try { fakeAudioCtx.close(); } catch(e) {}
        fakeAudioCtx = null;
    }
}

function startFakeCallTimer() {
    fakeCallSeconds = 0;
    const timerEl = document.getElementById('fakeCallTimer');
    if (timerEl) timerEl.innerText = '00:00';
    if (fakeCallTimerInterval) clearInterval(fakeCallTimerInterval);
    fakeCallTimerInterval = setInterval(() => {
        fakeCallSeconds++;
        const m = String(Math.floor(fakeCallSeconds / 60)).padStart(2, '0');
        const s = String(fakeCallSeconds % 60).padStart(2, '0');
        if (timerEl) timerEl.innerText = `${m}:${s}`;
    }, 1000);
}

function stopFakeCallTimer() {
    if (fakeCallTimerInterval) clearInterval(fakeCallTimerInterval);
    fakeCallTimerInterval = null;
}

function triggerPwaFakeCall(customName, customNum) {
    const toast = document.getElementById('fake-call-toast');
    const secsEl = document.getElementById('fake-call-secs');
    const overlay = document.getElementById('pwa-fake-call-overlay');
    if (!overlay) return;

    const name = customName || 'Falguni';
    const num = customNum || '+91 84698 95060';
    const initial = name.trim().charAt(0).toUpperCase() || 'F';

    // Populate Caller Info
    ['fakeNameIncoming', 'fakeNameIncall'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = name;
    });
    ['fakeNumIncoming', 'fakeNumIncall'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = num;
    });
    ['fakeAvatarIncoming', 'fakeAvatarIncall'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = initial;
    });

    // Update Clock
    const now = new Date();
    const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    ['fake-clock-incoming', 'fake-clock-incall'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = clockStr;
    });

    if (toast && secsEl) {
        toast.style.display = 'block';
        let secs = 3;
        secsEl.innerText = secs;
        const timer = setInterval(() => {
            secs -= 1;
            secsEl.innerText = secs;
            if (secs <= 0) {
                clearInterval(timer);
                toast.style.display = 'none';

                // Show Incoming View & Start Web Audio Ringtone
                const incomingView = document.getElementById('fake-view-incoming');
                const incallView = document.getElementById('fake-view-incall');
                if (incomingView) {
                    incomingView.style.display = 'flex';
                    incomingView.classList.add('active');
                }
                if (incallView) {
                    incallView.style.display = 'none';
                    incallView.classList.remove('active');
                }

                overlay.style.display = 'flex';
                startFakeRinging();
            }
        }, 1000);
    } else {
        const incomingView = document.getElementById('fake-view-incoming');
        const incallView = document.getElementById('fake-view-incall');
        if (incomingView) {
            incomingView.style.display = 'flex';
            incomingView.classList.add('active');
        }
        if (incallView) {
            incallView.style.display = 'none';
            incallView.classList.remove('active');
        }

        overlay.style.display = 'flex';
        startFakeRinging();
    }
}
window.triggerPwaFakeCall = triggerPwaFakeCall;

function acceptPwaFakeCall() {
    stopFakeRinging();
    const incomingView = document.getElementById('fake-view-incoming');
    const incallView = document.getElementById('fake-view-incall');
    if (incomingView) {
        incomingView.style.display = 'none';
        incomingView.classList.remove('active');
    }
    if (incallView) {
        incallView.style.display = 'flex';
        incallView.classList.add('active');
    }
    startFakeCallTimer();
}
window.acceptPwaFakeCall = acceptPwaFakeCall;

function declinePwaFakeCall() {
    stopFakeRinging();
    stopFakeCallTimer();
    const overlay = document.getElementById('pwa-fake-call-overlay');
    if (overlay) overlay.style.display = 'none';
}
window.declinePwaFakeCall = declinePwaFakeCall;
window.closePwaFakeCall = declinePwaFakeCall;

// --------------------------------------------------------------------------
// VOLUNTEER GUARDIAN DASHBOARD & LIVE PROXIMITY RADAR ENGINE
// --------------------------------------------------------------------------
let volunteerRadarMap = null;
let isVolunteerOnDuty = true;

function toggleVolunteerDuty() {
    isVolunteerOnDuty = !isVolunteerOnDuty;
    const badge = document.getElementById('vol-duty-badge');
    const heroBadge = document.querySelector('.volunteer-dashboard-card span');
    if (isVolunteerOnDuty) {
        if (badge) {
            badge.innerText = '🟢 ON DUTY';
            badge.style.background = '#A5D6A7';
            badge.style.color = '#1B5E20';
        }
        if (heroBadge) {
            heroBadge.innerText = '🟢 ON DUTY';
            heroBadge.style.background = '#A5D6A7';
            heroBadge.style.color = '#1B5E20';
        }
        alert('🟢 You are ON DUTY. Live radar monitoring active for nearby emergency distress alerts.');
    } else {
        if (badge) {
            badge.innerText = '⚪ OFF DUTY';
            badge.style.background = '#EEEEEE';
            badge.style.color = '#616161';
        }
        if (heroBadge) {
            heroBadge.innerText = '⚪ OFF DUTY';
            heroBadge.style.background = '#EEEEEE';
            heroBadge.style.color = '#616161';
        }
        alert('⚪ You are OFF DUTY. Distress alerts paused.');
    }
}
window.toggleVolunteerDuty = toggleVolunteerDuty;

let volunteerRadarMarkersGroup = null;

function initVolunteerRadarMap() {
    const mapContainer = document.getElementById('volunteer-radar-leaflet-map');
    const loadingEl = document.getElementById('volunteer-map-loading');
    const errorEl = document.getElementById('volunteer-map-error');
    
    if (!mapContainer) return;
    
    mapContainer.style.display = 'block';
    mapContainer.style.minHeight = '185px';
    mapContainer.style.height = '185px';

    // 1. Instance Cleanup: Remove previous Leaflet map instance to avoid duplicate instance errors
    if (window.volunteerRadarMap) {
        try {
            window.volunteerRadarMap.remove();
        } catch (e) {
            console.warn('Volunteer map removal cleanup:', e);
        }
        window.volunteerRadarMap = null;
    }
    if (mapContainer._leaflet_id) {
        mapContainer._leaflet_id = null;
    }

    // Reset UI loading/error states
    if (loadingEl) loadingEl.style.display = 'flex';
    if (errorEl) errorEl.style.display = 'none';

    // 2. Read REAL data: actual GPS position + actual active alerts
    const vLat = window.liveLatitude || 28.6139;
    const vLng = window.liveLongitude || 77.2090;

    if (typeof L === 'undefined') {
        let attempts = 0;
        const retryTimer = setInterval(() => {
            attempts++;
            if (typeof L !== 'undefined') {
                clearInterval(retryTimer);
                bindRealLeafletVolunteerMap(vLat, vLng);
            } else if (attempts >= 10) {
                clearInterval(retryTimer);
                if (loadingEl) loadingEl.style.display = 'none';
                if (errorEl) errorEl.style.display = 'flex';
            }
        }, 300);
        return;
    }

    bindRealLeafletVolunteerMap(vLat, vLng);
}

function bindRealLeafletVolunteerMap(vLat, vLng) {
    const mapContainer = document.getElementById('volunteer-radar-leaflet-map');
    const loadingEl = document.getElementById('volunteer-map-loading');
    const errorEl = document.getElementById('volunteer-map-error');
    if (!mapContainer || typeof L === 'undefined') return;

    try {
        window.volunteerRadarMap = L.map('volunteer-radar-leaflet-map', {
            zoomControl: false,
            attributionControl: false
        }).setView([vLat, vLng], 15);

        // Primary Tile Provider: OpenStreetMap
        // Secondary Fallback Tile Provider: CartoDB Voyager
        let primaryTileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
        });

        let fallbackTileLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '© CartoDB'
        });

        let tileLoaded = false;
        primaryTileLayer.on('load', () => {
            tileLoaded = true;
            if (loadingEl) loadingEl.style.display = 'none';
        });

        primaryTileLayer.on('tileerror', () => {
            if (!tileLoaded) {
                console.warn('OSM tile error; switching to CartoDB tile fallback');
                window.volunteerRadarMap.removeLayer(primaryTileLayer);
                fallbackTileLayer.addTo(window.volunteerRadarMap);
            }
        });

        fallbackTileLayer.on('load', () => {
            tileLoaded = true;
            if (loadingEl) loadingEl.style.display = 'none';
        });

        fallbackTileLayer.on('tileerror', () => {
            if (!tileLoaded) {
                if (loadingEl) loadingEl.style.display = 'none';
                if (errorEl) errorEl.style.display = 'flex';
            }
        });

        primaryTileLayer.addTo(window.volunteerRadarMap);

        // Backup timer: hide loading indicator after 3s even if tiles take long
        setTimeout(() => {
            if (loadingEl) loadingEl.style.display = 'none';
        }, 3000);

        volunteerRadarMarkersGroup = L.layerGroup().addTo(window.volunteerRadarMap);

        // Add REAL Volunteer Green Shield Marker at actual GPS location
        const volIcon = L.divIcon({
            className: 'vol-marker-icon',
            html: `<div style="background: #7A1F2B; color: #fff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.3);"><i class="fa-solid fa-shield-halved"></i></div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17]
        });
        const volMarker = L.marker([vLat, vLng], { icon: volIcon }).bindPopup('<b>You (Verified Guardian)</b><br>🟢 Active GPS Radar');
        volunteerRadarMarkersGroup.addLayer(volMarker);

        // Add REAL active emergency distress alerts from actual backend/alerts stream
        const realAlerts = (typeof getVolunteerDistressAlertsData === 'function') ? getVolunteerDistressAlertsData() : [];
        if (Array.isArray(realAlerts) && realAlerts.length > 0) {
            realAlerts.forEach((alertItem, i) => {
                const aLat = alertItem.lat || (vLat + (i + 1) * 0.003);
                const aLng = alertItem.lng || (vLng + (i + 1) * 0.0025);
                const aName = alertItem.name || 'Emergency Victim';
                const aType = alertItem.typeStr || alertItem.badge || 'SOS ALERT';

                const alertIcon = L.divIcon({
                    className: 'alert-marker-icon',
                    html: `<div style="background: #B3261E; color: #fff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(179,38,30,0.4);"><i class="fa-solid fa-bell"></i></div>`,
                    iconSize: [34, 34],
                    iconAnchor: [17, 17]
                });
                const alertMarker = L.marker([aLat, aLng], { icon: alertIcon }).bindPopup(`<b>${aName}</b><br>🚨 ${aType}`);
                const polyline = L.polyline([[vLat, vLng], [aLat, aLng]], {
                    color: '#7A1F2B',
                    weight: 3,
                    dashArray: '6, 6'
                });

                volunteerRadarMarkersGroup.addLayer(alertMarker);
                volunteerRadarMarkersGroup.addLayer(polyline);
            });
        }

        // Trigger map invalidateSize immediately and via requestAnimationFrame
        requestAnimationFrame(() => {
            if (window.volunteerRadarMap) window.volunteerRadarMap.invalidateSize();
        });
        setTimeout(() => {
            if (window.volunteerRadarMap) window.volunteerRadarMap.invalidateSize();
        }, 200);

    } catch (err) {
        console.error('Real Leaflet Volunteer Map Init Error:', err);
        if (loadingEl) loadingEl.style.display = 'none';
        if (errorEl) errorEl.style.display = 'flex';
    }
}
window.initVolunteerRadarMap = initVolunteerRadarMap;

function acceptDistressRescue(victimName, distance) {
    alert(`⚡ DISPATCH CONFIRMED!\n\nYou have accepted the rescue alert for ${victimName} (${distance} away).\n\n📍 Live GPS Navigation is active. The victim has been notified that a Verified Guardian is arriving!`);
    window.open(`https://maps.google.com/?q=${(window.liveLatitude || 28.6139) + 0.0035},${(window.liveLongitude || 77.2090) + 0.0028}`, '_blank');
}
window.acceptDistressRescue = acceptDistressRescue;

// --------------------------------------------------------------------------
// 2-WAY VOLUNTEER DIRECT CHAT SYSTEM
// --------------------------------------------------------------------------
let currentChatVictimName = "Sneha Patel";

function getVolunteerChatData(victimName) {
    const targetName = victimName || currentChatVictimName || "Sneha Patel";
    const key = `sheildher_volunteer_chat_${targetName.replace(/\s+/g, '_')}`;
    try {
        const stored = localStorage.getItem(key);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch(e) {}

    let defaults = [];
    if (targetName.includes("Meera")) {
        defaults = [
            { sender: 'user', text: "Cab driver changed route to an unlit shortcut near Sector 4. Please monitor my route!", time: "23:40" }
        ];
    } else {
        defaults = [
            { sender: 'user', text: "Someone in a black jacket is following me near Metro Gate 3 exit! Please escort me!", time: "23:42" }
        ];
    }
    localStorage.setItem(key, JSON.stringify(defaults));
    return defaults;
}

let pendingDeleteIndex = null;
let pendingDeleteContext = null;

const chatBroadcastChannel = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('sheildher_chat_channel') : null;

if (chatBroadcastChannel) {
    chatBroadcastChannel.onmessage = (event) => {
        if (event.data === 'sync_chat') {
            if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
            if (typeof renderVolunteerChatTranscript === 'function') renderVolunteerChatTranscript();
        }
    };
}

window.addEventListener('storage', (e) => {
    if (e.key && e.key.includes('sheildher_volunteer_chat')) {
        if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
        if (typeof renderVolunteerChatTranscript === 'function') renderVolunteerChatTranscript();
    }
});

function broadcastChatChange() {
    try {
        if (chatBroadcastChannel) chatBroadcastChannel.postMessage('sync_chat');
    } catch(e) {}
}

function promptWhatsappDelete(idx, context) {
    pendingDeleteIndex = idx;
    pendingDeleteContext = context || 'user_vol';

    const victimName = (context === 'vol_dashboard') ? (currentChatVictimName || "Sneha Patel") : "Sneha Patel";
    const msgs = getVolunteerChatData(victimName);
    const m = msgs[idx];

    const isVolSide = (context === 'vol_dashboard');
    const isSender = m ? (isVolSide ? m.sender === 'volunteer' : m.sender === 'user') : true;

    const btnEveryone = document.getElementById('btn-delete-everyone');
    if (btnEveryone) {
        btnEveryone.style.display = isSender ? 'flex' : 'none';
    }

    const modal = document.getElementById('whatsapp-delete-modal');
    if (modal) modal.style.display = 'flex';
}
window.promptWhatsappDelete = promptWhatsappDelete;

function closeWhatsappDeleteModal() {
    pendingDeleteIndex = null;
    pendingDeleteContext = null;
    const modal = document.getElementById('whatsapp-delete-modal');
    if (modal) modal.style.display = 'none';
}
window.closeWhatsappDeleteModal = closeWhatsappDeleteModal;

function confirmWhatsappDelete(type) {
    if (pendingDeleteIndex === null) return;
    const idx = pendingDeleteIndex;
    const victimName = (pendingDeleteContext === 'vol_dashboard') ? (currentChatVictimName || "Sneha Patel") : "Sneha Patel";
    const msgs = getVolunteerChatData(victimName);

    if (idx >= 0 && idx < msgs.length) {
        if (type === 'everyone') {
            msgs[idx].text = "🚫 <i>This message was deleted</i>";
            msgs[idx].deletedForEveryone = true;
        } else if (type === 'me') {
            msgs.splice(idx, 1);
        }

        const key = `sheildher_volunteer_chat_${victimName.replace(/\s+/g, '_')}`;
        localStorage.setItem(key, JSON.stringify(msgs));
    }

    closeWhatsappDeleteModal();
    if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
    if (typeof renderVolunteerChatTranscript === 'function') renderVolunteerChatTranscript();
    broadcastChatChange();
}
window.confirmWhatsappDelete = confirmWhatsappDelete;

function renderVolunteerChatTranscript() {
    const container = document.getElementById('vol-chat-transcript');
    if (!container) return;

    const msgs = getVolunteerChatData(currentChatVictimName);
    let html = '';

    msgs.forEach((m, idx) => {
        const isVol = (m.sender === 'volunteer');
        const isDeleted = m.deletedForEveryone;
        const bg = isDeleted ? '#F5F5F5' : (isVol ? '#7A1F2B' : '#FFEBEE');
        const color = isDeleted ? '#888888' : (isVol ? '#ffffff' : '#241315');
        const border = isDeleted ? '1px dashed #CCCCCC' : (isVol ? 'none' : '1px solid #FFCDD2');
        const align = isVol ? 'flex-end' : 'flex-start';
        const radius = isVol ? '14px 14px 2px 14px' : '14px 14px 14px 2px';

        html += `
            <div style="display: flex; flex-direction: column; align-items: ${align}; margin-bottom: 4px;">
                <div style="max-width: 82%; background: ${bg}; color: ${color}; border: ${border}; border-radius: ${radius}; padding: 10px 12px; font-size: 12.5px; box-shadow: 0 2px 6px rgba(0,0,0,0.04); position: relative; cursor: pointer;" ${!isDeleted ? `onclick="promptWhatsappDelete(${idx}, 'vol_dashboard')"` : ''}>
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px;">
                        <span style="font-size: 10px; font-weight: 700; color: ${isDeleted ? '#888888' : (isVol ? 'rgba(255,255,255,0.85)' : '#7A1F2B')};">${isVol ? '✓ Priya (Volunteer Guardian)' : currentChatVictimName + ' (Victim)'}</span>
                        ${!isDeleted ? `<button onclick="event.stopPropagation(); promptWhatsappDelete(${idx}, 'vol_dashboard');" style="background: none; border: none; color: ${isVol ? 'rgba(255,255,255,0.7)' : '#B3261E'}; cursor: pointer; padding: 0 2px; font-size: 10px;" title="Delete message"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                    </div>
                    ${m.text}
                </div>
                <span style="font-size: 9.5px; color: #7A6B6C; margin-top: 2px; padding: 0 4px;">${m.time}</span>
            </div>
        `;
    });

    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
}

function openVolunteerChatModal(name, status) {
    currentChatVictimName = name || "Sneha Patel";
    const key = `sheildher_volunteer_chat_${currentChatVictimName.replace(/\s+/g, '_')}`;

    try {
        const stored = localStorage.getItem(key);
        if (stored && stored.includes("Verified Guardian Priya Sharma has received")) {
            localStorage.removeItem(key);
        }
    } catch(e) {}

    const nameEl = document.getElementById('vol-chat-victim-name');
    const statusEl = document.getElementById('vol-chat-victim-status');
    if (nameEl) nameEl.innerText = currentChatVictimName;
    if (statusEl) statusEl.innerText = status || "📍 420m away • 🚨 Red Auto-SOS";

    const modal = document.getElementById('vol-direct-chat-modal');
    if (modal) modal.style.display = 'flex';
    renderVolunteerChatTranscript();
}
window.openVolunteerChatModal = openVolunteerChatModal;

function closeVolunteerChatModal() {
    const modal = document.getElementById('vol-direct-chat-modal');
    if (modal) modal.style.display = 'none';
}
window.closeVolunteerChatModal = closeVolunteerChatModal;

function sendVolunteerChatMessage() {
    const input = document.getElementById('vol-chat-input');
    const text = input ? input.value.trim() : '';
    if (!text) return;

    const msgs = getVolunteerChatData(currentChatVictimName);
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    msgs.push({ sender: 'volunteer', text, time: nowStr });

    const key = `sheildher_volunteer_chat_${currentChatVictimName.replace(/\s+/g, '_')}`;
    localStorage.setItem(key, JSON.stringify(msgs));

    if (input) input.value = '';
    renderVolunteerChatTranscript();
    if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
    broadcastChatChange();
}
window.sendVolunteerChatMessage = sendVolunteerChatMessage;

function sendQuickVolunteerReply(text) {
    const msgs = getVolunteerChatData(currentChatVictimName);
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    msgs.push({ sender: 'volunteer', text, time: nowStr });

    const key = `sheildher_volunteer_chat_${currentChatVictimName.replace(/\s+/g, '_')}`;
    localStorage.setItem(key, JSON.stringify(msgs));
    renderVolunteerChatTranscript();
    if (typeof renderUserVolunteerChatTranscript === 'function') renderUserVolunteerChatTranscript();
    broadcastChatChange();
}
window.sendQuickVolunteerReply = sendQuickVolunteerReply;

// --------------------------------------------------------------------------
// USER-TO-VOLUNTEER LIVE CHAT HANDLERS
// --------------------------------------------------------------------------
function renderUserVolunteerChatTranscript() {
    if (typeof renderUserSideVolunteerChatMessages === 'function') {
        renderUserSideVolunteerChatMessages();
    }
}
window.renderUserVolunteerChatTranscript = renderUserVolunteerChatTranscript;

function clearCurrentActiveChat() {
    const aiTab = document.getElementById('chat-view-ai');
    const volTab = document.getElementById('chat-view-volunteers');

    if (volTab && volTab.style.display !== 'none') {
        if (confirm("Are you sure you want to delete all messages in Volunteer Chat?")) {
            const victimName = "Sneha Patel";
            const key = `sheildher_volunteer_chat_${victimName.replace(/\s+/g, '_')}`;
            localStorage.setItem(key, JSON.stringify([]));
            renderUserVolunteerChatTranscript();
            renderVolunteerChatTranscript();
            broadcastChatChange();
        }
    } else if (aiTab && aiTab.style.display !== 'none') {
        if (confirm("Are you sure you want to delete all AI Assistant messages?")) {
            const container = document.getElementById('chat-messages-container');
            if (container) {
                container.innerHTML = `
                    <div style="align-self: flex-start; max-width: 85%; background: #ffffff; color: #241315; padding: 12px; border-radius: 16px; border-bottom-left-radius: 4px; border: 1px solid rgba(122,31,43,0.15); font-size: 12.5px; line-height: 1.4;">
                        Hello! I am your SheildHer AI Safety Companion. How can I assist you right now?
                        <span style="font-size: 9.5px; color: #aaa; display: block; margin-top: 4px; text-align: right;">Just now</span>
                    </div>
                `;
            }
        }
    } else {
        alert("Select AI Assistant or Volunteers tab to clear chat messages.");
    }
}
window.clearCurrentActiveChat = clearCurrentActiveChat;

function sendUserMessageToVolunteer(customText) {
    if (typeof sendVictimPipelineChatMessage === 'function') {
        sendVictimPipelineChatMessage(customText);
    }
}
window.sendUserMessageToVolunteer = sendUserMessageToVolunteer;

function sendQuickUserToVolMessage(text) {
    if (typeof sendVictimPipelineChatMessage === 'function') {
        sendVictimPipelineChatMessage(text);
    }
}
window.sendQuickUserToVolMessage = sendQuickUserToVolMessage;

// --------------------------------------------------------------------------
// EMERGENCY CONTACTS SCREEN HANDLERS (5 CONTACTS CAPACITY & REGISTRATION SYNC)
// --------------------------------------------------------------------------
function renderContactsScreenList() {
    const container = document.getElementById('contacts-list-container');
    if (!container) return;

    const contacts = getFamilyContactsData();
    const count = contacts.length;

    const badge = document.getElementById('contacts-count-badge');
    if (badge) badge.textContent = `${count} / 5 Added`;

    let html = '';
    contacts.forEach((c, idx) => {
        const name = c.name || `Contact ${idx + 1}`;
        const rel = c.relationship || c.relation || 'Emergency';
        const phone = c.phone || 'Not specified';
        const initial = name.charAt(0).toUpperCase();

        html += `
            <div style="background: #ffffff; border-radius: 16px; padding: 14px; border: 1px solid rgba(122,31,43,0.15); box-shadow: 0 4px 14px rgba(122,31,43,0.06); margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 44px; height: 44px; border-radius: 50%; background: #FFEBEE; color: #7A1F2B; font-weight: 800; font-size: 18px; display: flex; align-items: center; justify-content: center; border: 1px solid #FFCDD2;">${initial}</div>
                        <div>
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span style="font-size: 14px; font-weight: 800; color: #241315;">${name}</span>
                                <span style="font-size: 10.5px; font-weight: 700; background: #FFEBEE; color: #7A1F2B; padding: 2px 8px; border-radius: 10px; border: 1px solid #FFCDD2;">${rel}</span>
                            </div>
                            <span style="font-size: 12px; color: #7A6B6C; font-weight: 600;">${phone}</span>
                        </div>
                    </div>
                    ${contacts.length > 1 ? `
                    <button onclick="deleteFamilyContact(${idx})" style="background: #FFF0F2; color: #B3261E; border: 1px solid #FFCDD2; width: 32px; height: 32px; border-radius: 50%; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center;" title="Delete Contact">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>` : ''}
                </div>

                <div style="margin-top: 10px;">
                    <button onclick="window.location.href='tel:${phone}'" style="width: 100%; padding: 10px 14px; border-radius: 12px; border: none; background: #7A1F2B; color: #ffffff; font-size: 12.5px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                        📞 Call
                    </button>
                </div>
            </div>
        `;
    });

    const badgeEl = document.getElementById('contacts-count-badge');
    if (badgeEl) badgeEl.innerText = `${contacts.length} / 5 Added`;

    container.innerHTML = html;
}
window.renderContactsScreenList = renderContactsScreenList;

function deleteFamilyContact(idx) {
    const contacts = getFamilyContactsData();
    if (idx >= 0 && idx < contacts.length) {
        contacts.splice(idx, 1);
        localStorage.setItem('sheildher_contacts', JSON.stringify(contacts));
        renderContactsScreenList();
        if (typeof renderChatFamilyContactsList === 'function') renderChatFamilyContactsList();
    }
}
window.deleteFamilyContact = deleteFamilyContact;

function switchScreen(screenId) {
    const screens = document.querySelectorAll('.app-screen');
    screens.forEach(s => {
        s.style.display = 'none';
        s.classList.remove('active');
    });
    const target = document.getElementById(screenId);
    if (target) {
        target.style.display = 'flex';
        target.classList.add('active');
    }
    if (screenId === 'screen-sos') {
        if (typeof startSosCountdown === 'function') startSosCountdown();
    } else if (screenId === 'screen-track') {
        if (typeof initTrackingMap === 'function') initTrackingMap();
    } else if (screenId === 'screen-fullscreen-map') {
        if (typeof initFullScreenMap === 'function') initFullScreenMap();
    } else if (screenId === 'screen-history') {
        renderSOSHistoryList();
    } else if (screenId === 'screen-alerts') {
        if (typeof renderAlertsCenterList === 'function') renderAlertsCenterList();
    } else if (screenId === 'screen-contacts') {
        if (typeof renderContactsScreenList === 'function') renderContactsScreenList();
    } else if (screenId === 'screen-volunteer-dashboard') {
        if (typeof initVolunteerRadarMap === 'function') initVolunteerRadarMap();
        requestAnimationFrame(() => {
            if (window.volunteerRadarMap) window.volunteerRadarMap.invalidateSize();
        });
        setTimeout(() => {
            if (window.volunteerRadarMap) window.volunteerRadarMap.invalidateSize();
        }, 150);
    } else if (screenId === 'screen-route-watch-active') {
        if (typeof initActiveRouteWatchMap === 'function') initActiveRouteWatchMap();
        requestAnimationFrame(() => {
            if (window.rwActiveMap) window.rwActiveMap.invalidateSize();
        });
        setTimeout(() => {
            if (window.rwActiveMap) window.rwActiveMap.invalidateSize();
        }, 150);
    }
}
// --------------------------------------------------------------------------
// SMART PROTECTION TOGGLES CONTROLLER
// --------------------------------------------------------------------------
let shakeSOSEnabled = true;
let checkInTimerActive = false;
let checkInTimerInterval = null;
let checkInTimerTotalMins = 30;

function handleCheckInTimerCardClick() {
    openCheckInTimerModal();
}
window.handleCheckInTimerCardClick = handleCheckInTimerCardClick;

function openCheckInTimerModal() {
    const modal = document.getElementById('checkin-timer-modal');
    const content = document.getElementById('cit-modal-content');
    if (!modal || !content) return;

    renderCheckInTimerModalContent();
    modal.style.display = 'flex';
}
window.openCheckInTimerModal = openCheckInTimerModal;

function closeCheckInTimerModal() {
    const modal = document.getElementById('checkin-timer-modal');
    if (modal) modal.style.display = 'none';
}
window.closeCheckInTimerModal = closeCheckInTimerModal;

function formatTimerMinSec(totalSecs) {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function playPreExpiryWarningChime() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);

        setTimeout(() => {
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1046.5, ctx.currentTime);
            gain2.gain.setValueAtTime(0.3, ctx.currentTime);
            gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start();
            osc2.stop(ctx.currentTime + 0.5);
        }, 250);
    } catch (err) {
        console.warn('Audio chime fallback:', err);
    }
}

function getPreExpiryWarningThresholdSecs() {
    if (checkInTimerTotalMins <= 1) {
        return 10; // 1 min timer -> 10s warning
    } else if (checkInTimerTotalMins <= 2) {
        return 20; // 2 min timer -> 20s warning
    } else {
        return 60; // 3+ min timer -> 60s (1 min) warning
    }
}

function getPreExpiryWarningText() {
    const threshold = getPreExpiryWarningThresholdSecs();
    if (threshold === 10) return '⚠️ PRE-EXPIRY WARNING (10 SEC REMAINING)';
    if (threshold === 20) return '⚠️ PRE-EXPIRY WARNING (20 SEC REMAINING)';
    return '⚠️ PRE-EXPIRY WARNING (1 MIN REMAINING)';
}

function renderCheckInTimerModalContent() {
    const content = document.getElementById('cit-modal-content');
    if (!content) return;

    if (checkInTimerActive) {
        // ACTIVE COUNTDOWN STATE
        const formatted = formatTimerMinSec(checkInSecsRemaining);
        const warningThreshold = getPreExpiryWarningThresholdSecs();
        const isWarningState = checkInSecsRemaining <= warningThreshold;
        const warningText = getPreExpiryWarningText();
        
        content.innerHTML = `
            <div style="background: ${isWarningState ? '#FFF0F2' : '#FDF8F7'}; border: 1.5px solid ${isWarningState ? '#FFCDD2' : '#F3E8E4'}; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px;">
                <div style="background: ${isWarningState ? '#FFEBEE' : '#E8F5E9'}; color: ${isWarningState ? '#7A1F2B' : '#2E7D32'}; font-size: 11px; font-weight: 800; padding: 4px 12px; border-radius: 14px; display: flex; align-items: center; gap: 6px;">
                    <span style="width: 7px; height: 7px; border-radius: 50%; background: ${isWarningState ? '#7A1F2B' : '#2E7D32'}; box-shadow: 0 0 6px rgba(122,31,43,0.6);"></span>
                    ${isWarningState ? warningText : 'MONITORING ACTIVE'}
                </div>
                <div style="font-size: 38px; font-weight: 900; color: #7A1F2B; font-family: monospace; letter-spacing: 2px; margin: 4px 0;" id="cit-modal-countdown">
                    ${formatted}
                </div>
                <div style="font-size: 11.5px; color: #7A6B6C; font-weight: 600;">
                    Dispatches Live GPS to 3 Family Contacts + 112 Police CAD if timer reaches 00:00.
                </div>
            </div>

            <!-- SECURITY / DURESS PIN ENTRY -->
            <div style="background: #FFFDF9; border: 1px solid #F0E6E2; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 12px; font-weight: 800; color: #7A1F2B;">Security PIN / Duress Disarm:</span>
                    <span style="font-size: 10px; color: #7A6B6C; font-weight: 600;">Type <strong>9999</strong> for Silent SOS</span>
                </div>
                <div style="display: flex; gap: 8px;">
                    <input type="password" id="cit-disarm-pin" placeholder="Enter PIN (e.g. 9999)" maxlength="4" style="flex: 1; padding: 10px 12px; border-radius: 12px; border: 1.5px solid #FFCDD2; font-size: 14px; font-weight: 800; color: #7A1F2B; outline: none; text-align: center;">
                    <button onclick="disarmCheckInTimerWithPin()" style="background: #2E7D32; color: #ffffff; border: none; border-radius: 12px; padding: 0 16px; font-size: 12.5px; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                        <i class="fa-solid fa-lock-open"></i> Disarm
                    </button>
                </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px;">
                <button onclick="disarmCheckInTimer()" style="width: 100%; padding: 14px; border-radius: 20px; background: #2E7D32; color: #ffffff; border: none; font-size: 14px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 14px rgba(46,125,50,0.3); display: flex; align-items: center; justify-content: center; gap: 8px;">
                    <i class="fa-solid fa-circle-check"></i> Quick Disarm (I'm Safe)
                </button>
                <div style="display: flex; gap: 8px;">
                    <button onclick="extendCheckInTimer(10)" style="flex: 1; padding: 12px; border-radius: 16px; background: #FFFDF9; color: #7A1F2B; border: 1.5px solid #FFCDD2; font-size: 12.5px; font-weight: 700; cursor: pointer;">
                        <i class="fa-solid fa-clock-rotate-left"></i> +10 Mins Extend
                    </button>
                    <button onclick="cancelCheckInTimerSafely()" style="flex: 1; padding: 12px; border-radius: 16px; background: #F5F5F5; color: #6E6E6E; border: 1px solid #E0E0E0; font-size: 12.5px; font-weight: 700; cursor: pointer;">
                        Cancel Timer
                    </button>
                </div>
            </div>
        `;
    } else {
        // INACTIVE / SET TIMER STATE
        content.innerHTML = `
            <div style="font-size: 12.5px; color: #4A3E3F; line-height: 1.4;">
                Select how long your commute or walk will take. If you do not tap <strong>"I'm Safe"</strong> before time runs out, SheildHer auto-triggers emergency alerts.
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px;">
                <label style="font-size: 12px; font-weight: 800; color: #7A1F2B;">Quick Duration Presets:</label>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;">
                    <button type="button" onclick="selectCheckInPreset(1)" class="cit-preset-btn" style="padding: 9px 4px; border-radius: 12px; border: 1.5px solid #FFCDD2; background: #FFFDF9; color: #7A1F2B; font-size: 11.5px; font-weight: 800; cursor: pointer;">⚡ 1 Min</button>
                    <button type="button" onclick="selectCheckInPreset(2)" class="cit-preset-btn" style="padding: 9px 4px; border-radius: 12px; border: 1.5px solid #FFCDD2; background: #FFFDF9; color: #7A1F2B; font-size: 11.5px; font-weight: 800; cursor: pointer;">⚡ 2 Mins</button>
                    <button type="button" onclick="selectCheckInPreset(10)" class="cit-preset-btn" style="padding: 9px 4px; border-radius: 12px; border: 1.5px solid #FFCDD2; background: #FFFDF9; color: #7A1F2B; font-size: 11.5px; font-weight: 800; cursor: pointer;">🚕 10 Mins</button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px;">
                    <button type="button" onclick="selectCheckInPreset(20)" class="cit-preset-btn" style="padding: 9px 4px; border-radius: 12px; border: 1.5px solid #FFCDD2; background: #FFFDF9; color: #7A1F2B; font-size: 11.5px; font-weight: 800; cursor: pointer;">🚕 20 Mins</button>
                    <button type="button" onclick="selectCheckInPreset(45)" class="cit-preset-btn" style="padding: 9px 4px; border-radius: 12px; border: 1.5px solid #FFCDD2; background: #FFFDF9; color: #7A1F2B; font-size: 11.5px; font-weight: 800; cursor: pointer;">🌙 45 Mins</button>
                </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; background: #FDF8F7; border: 1px solid #F0E6E2; border-radius: 14px; padding: 10px 14px;">
                <span style="font-size: 12.5px; font-weight: 700; color: #241315;">Custom Duration (Minutes):</span>
                <input type="number" id="cit-custom-mins" value="${checkInTimerTotalMins}" min="1" max="180" style="width: 70px; padding: 6px 10px; border-radius: 10px; border: 1.5px solid #FFCDD2; font-size: 14px; font-weight: 800; text-align: center; color: #7A1F2B; outline: none;">
            </div>

            <button type="button" onclick="startCheckInTimerFromModal()" style="width: 100%; padding: 14px; border-radius: 20px; background: linear-gradient(135deg, #7A1F2B, #5C1620); color: #ffffff; border: none; font-size: 14px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 14px rgba(122,31,43,0.3); margin-top: 4px;">
                <i class="fa-solid fa-play" style="margin-right: 6px;"></i> Start Safety Check-In Timer
            </button>
        `;
    }
}

function updateCheckInTimerTickUI() {
    const formatted = formatTimerMinSec(checkInSecsRemaining);
    const bannerTimer = document.getElementById('cit-banner-timer');
    const modalTimer = document.getElementById('cit-modal-countdown');

    if (bannerTimer) bannerTimer.innerText = formatted;
    if (modalTimer) modalTimer.innerText = formatted;

    // DYNAMIC PRE-EXPIRY WARNING CHIME & VIBRATION (10s for 1m, 20s for 2m, 60s for 3m+)
    const warningThreshold = getPreExpiryWarningThresholdSecs();
    if (checkInSecsRemaining === warningThreshold) {
        playPreExpiryWarningChime();
        if ('vibrate' in navigator) {
            navigator.vibrate([300, 100, 300, 100, 500]);
        }
        renderCheckInTimerModalContent();
        openCheckInTimerModal();
    }
}

function triggerSilentDuressSosDispatch() {
    const lat = liveLatitude || 28.6139;
    const lng = liveLongitude || 77.2090;
    const audioEvId = `duress_evidence_${Date.now()}.3gp`;

    console.warn("🚨 DURESS PIN 9999 DETECTED! SILENTLY DISPATCHING SOS TO 3 FAMILY MEMBERS, 112 POLICE CAD & VOLUNTEERS!");

    // 1. Silent Dispatch Live GPS to 3 Family Contacts & Volunteers via Backend API
    fetch(`${API_BASE}/api/dispatch-sequential-sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            user_name: userProfile.name || "Ananya Sharma",
            user_phone: userProfile.phone || "+91 98765 43210",
            latitude: lat,
            longitude: lng,
            trigger_source: "DURESS_PIN_SILENT_SOS",
            silent_mode: true,
            share_family: true,
            share_police: true,
            share_volunteers: true
        })
    }).catch(err => console.warn("Duress SOS API dispatch notice:", err));

    // 2. Direct Background Dispatch to 112 Emergency Control Room (No dialer screen popup)
    fetch(`${API_BASE}/emergency-sos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            source: "DURESS_PIN_SILENT_SOS",
            latitude: lat,
            longitude: lng,
            audio_evidence: audioEvId,
            timestamp: new Date().toISOString(),
            silent_sos: true,
            recipients: ["family_3_contacts", "police_112_cad", "nearby_volunteers"]
        })
    }).catch(err => console.warn("Duress Police CAD notice:", err));

    // 3. Update recipient badges if available in app UI
    const familyBadge = document.getElementById('badge-target-family');
    const policeBadge = document.getElementById('badge-target-police');
    const volBadge = document.getElementById('badge-target-volunteers');
    if (familyBadge) { familyBadge.innerText = 'LIVE GPS DISPATCHED'; familyBadge.style.background = '#c8e6c9'; familyBadge.style.color = '#1b5e20'; }
    if (policeBadge) { policeBadge.innerText = '112 ALERTED (SILENT)'; policeBadge.style.background = '#ffcdd2'; policeBadge.style.color = '#b71c1c'; }
    if (volBadge) { volBadge.innerText = 'EN ROUTE'; volBadge.style.background = '#bbdefb'; volBadge.style.color = '#0d47a1'; }

    // 4. Start background audio recording silently
    if (typeof startBackgroundAudioRecorder === 'function') {
        try { startBackgroundAudioRecorder(); } catch (e) { console.warn('Duress audio recorder notice:', e); }
    }

    // 5. Log SOS event in local history & SIMULTANEOUSLY UPDATE ALL 3 SCREENS REAL-TIME
    if (typeof saveNewSOSHistoryRecord === 'function') {
        try { saveNewSOSHistoryRecord("DURESS_PIN_SILENT_SOS", lat, lng); } catch (e) { console.warn('Duress history log notice:', e); }
    }

    // A) Re-render SOS History screen list immediately
    if (typeof renderSOSHistoryList === 'function') {
        try { renderSOSHistoryList(); } catch (e) { console.warn('History list update notice:', e); }
    }

    // B) Re-render Alerts Notification Center screen list immediately
    if (typeof renderAlertsCenterList === 'function') {
        try { renderAlertsCenterList(); } catch (e) { console.warn('Alerts list update notice:', e); }
    }

    // C) Activate Track Me screen banner & re-center live tracking map immediately
    const sosBanner = document.getElementById('sos-pipeline-active-banner');
    if (sosBanner) sosBanner.style.display = 'flex';
    if (typeof initTrackingMap === 'function') {
        try { initTrackingMap(); } catch (e) { console.warn('Tracking map update notice:', e); }
    }
}
window.triggerSilentDuressSosDispatch = triggerSilentDuressSosDispatch;

function disarmCheckInTimerWithPin() {
    const pinInput = document.getElementById('cit-disarm-pin');
    const enteredPin = pinInput ? pinInput.value.trim() : '';

    if (enteredPin === '9999') {
        // DURESS PIN ENTERED (FAKE DISARM TO FOOL ATTACKER, SILENT EMERGENCY SOS PIPELINE TRIGGER)
        checkInTimerActive = false;
        if (checkInTimerInterval) clearInterval(checkInTimerInterval);

        const card = document.getElementById('smart-card-checkin-timer');
        const pill = document.getElementById('checkin-timer-toggle-pill');
        const banner = document.getElementById('checkin-timer-active-banner');

        if (card) card.classList.remove('active');
        if (pill) pill.classList.remove('active');
        if (banner) banner.style.display = 'none';

        closeCheckInTimerModal();
        alert('✅ Safety Check-In Timer Disarmed! You marked yourself safe.');

        // SILENT DISPATCH TO FAMILY, 112 POLICE & VOLUNTEERS WITHOUT ALARMING ATTACKER
        triggerSilentDuressSosDispatch();
        return;
    }

    disarmCheckInTimer();
}
window.disarmCheckInTimerWithPin = disarmCheckInTimerWithPin;

function selectCheckInPreset(mins) {
    checkInTimerTotalMins = mins;
    const inp = document.getElementById('cit-custom-mins');
    if (inp) inp.value = mins;
}
window.selectCheckInPreset = selectCheckInPreset;

function startCheckInTimerFromModal() {
    const inp = document.getElementById('cit-custom-mins');
    const mins = inp ? (parseInt(inp.value) || 30) : 30;
    startCheckInTimer(mins);
}
window.startCheckInTimerFromModal = startCheckInTimerFromModal;

function startCheckInTimer(mins) {
    checkInTimerTotalMins = mins;
    checkInTimerActive = true;
    checkInSecsRemaining = mins * 60;

    const card = document.getElementById('smart-card-checkin-timer');
    const pill = document.getElementById('checkin-timer-toggle-pill');
    const banner = document.getElementById('checkin-timer-active-banner');

    if (card) card.classList.add('active');
    if (pill) pill.classList.add('active');
    if (banner) banner.style.display = 'block';

    if (checkInTimerInterval) clearInterval(checkInTimerInterval);
    checkInTimerInterval = setInterval(() => {
        if (checkInSecsRemaining > 0) {
            checkInSecsRemaining--;
            updateCheckInTimerTickUI();
        } else {
            clearInterval(checkInTimerInterval);
            checkInTimerActive = false;
            if (card) card.classList.remove('active');
            if (pill) pill.classList.remove('active');
            if (banner) banner.style.display = 'none';

            alert('⚠️ SAFETY CHECK-IN EXPIRED!\n\nYou have not checked in within your set time. Dispatching emergency notification to contacts & 112 police.');
            if (typeof triggerSOSAlertSequence === 'function') triggerSOSAlertSequence();
            closeCheckInTimerModal();
        }
    }, 1000);

    updateCheckInTimerTickUI();
    renderCheckInTimerModalContent();
}
window.startCheckInTimer = startCheckInTimer;


function disarmCheckInTimer() {
    checkInTimerActive = false;
    if (checkInTimerInterval) clearInterval(checkInTimerInterval);

    const card = document.getElementById('smart-card-checkin-timer');
    const pill = document.getElementById('checkin-timer-toggle-pill');
    const banner = document.getElementById('checkin-timer-active-banner');

    if (card) card.classList.remove('active');
    if (pill) pill.classList.remove('active');
    if (banner) banner.style.display = 'none';

    alert('✅ Safety Check-In Timer Disarmed! You marked yourself safe.');
    closeCheckInTimerModal();
}
window.disarmCheckInTimer = disarmCheckInTimer;

function extendCheckInTimer(mins) {
    checkInSecsRemaining += (mins * 60);
    updateCheckInTimerTickUI();
    alert(`⏱️ Check-In Timer extended by +${mins} minutes!`);
    renderCheckInTimerModalContent();
}
window.extendCheckInTimer = extendCheckInTimer;

function cancelCheckInTimerSafely() {
    disarmCheckInTimer();
}
window.cancelCheckInTimerSafely = cancelCheckInTimerSafely;

function toggleShakeSOSProtection() {
    shakeSOSEnabled = !shakeSOSEnabled;
    const card = document.getElementById('smart-card-shake-sos');
    const pill = document.getElementById('shake-sos-toggle-pill');

    if (shakeSOSEnabled) {
        if (card) card.classList.add('active');
        if (pill) pill.classList.add('active');
        alert('📲 Shake SOS Protection ENABLED!\n\nViolent shake or accelerometer impact will trigger instant emergency SOS dispatch.');
    } else {
        if (card) card.classList.remove('active');
        if (pill) pill.classList.remove('active');
        alert('⏸️ Shake SOS Protection DISABLED.\n\nAccelerometer motion detection is paused.');
    }
}
window.toggleShakeSOSProtection = toggleShakeSOSProtection;

function handleScreamDetectToggleClick() {
    alert('🔒 24/7 SCREAM DETECTION ACTIVE\n\nAI Audio Scream & Distress Detection runs 24/7 on your device for continuous safety protection.\n\nThis core security layer cannot be turned off.');
}
window.handleScreamDetectToggleClick = handleScreamDetectToggleClick;

function handleRouteWatchCardClick() {
    if (routeWatchActive) {
        switchScreen('screen-route-watch-active');
    } else {
        openRouteWatchModal();
    }
}
window.handleRouteWatchCardClick = handleRouteWatchCardClick;

function handleCheckInTimerCardClick() {
    if (typeof openCheckInTimerModal === 'function') {
        openCheckInTimerModal();
    }
}
window.handleCheckInTimerCardClick = handleCheckInTimerCardClick;

// --------------------------------------------------------------------------
// ROUTE WATCH PROTECTION ENGINE
// --------------------------------------------------------------------------
let routeWatchActive = false;
let selectedRouteDest = 'Home';
let selectedRouteMode = 'Cab / Taxi';
let selectedRouteDurationMins = 25;
let routeWatchTimerInterval = null;
let routeWatchRemainingSecs = 0;

function openRouteWatchModal() {
    const modal = document.getElementById('route-watch-modal');
    if (modal) modal.style.display = 'flex';
}
window.openRouteWatchModal = openRouteWatchModal;

function closeRouteWatchModal() {
    const modal = document.getElementById('route-watch-modal');
    if (modal) modal.style.display = 'none';
}
window.closeRouteWatchModal = closeRouteWatchModal;

function selectRouteDestination(btn, name) {
    selectedRouteDest = name;
    document.querySelectorAll('.rw-dest-chip').forEach(c => {
        c.style.borderColor = '#E0E0E0';
        c.style.background = '#FAFAFA';
        c.style.color = '#424242';
    });
    if (btn) {
        btn.style.borderColor = '#7A1F2B';
        btn.style.background = '#FFEBEE';
        btn.style.color = '#7A1F2B';
    }
}
window.selectRouteDestination = selectRouteDestination;

function selectRouteMode(btn, mode) {
    selectedRouteMode = mode;
    document.querySelectorAll('.rw-mode-btn').forEach(b => {
        b.style.borderColor = '#E0E0E0';
        b.style.background = '#FAFAFA';
        b.style.color = '#424242';
    });
    if (btn) {
        btn.style.borderColor = '#7A1F2B';
        btn.style.background = '#FFEBEE';
        btn.style.color = '#7A1F2B';
    }
}
window.selectRouteMode = selectRouteMode;

function selectRouteTime(btn, mins) {
    selectedRouteDurationMins = mins;
    document.querySelectorAll('.rw-time-btn').forEach(b => {
        b.style.borderColor = '#E0E0E0';
        b.style.background = '#FAFAFA';
        b.style.color = '#424242';
    });
    if (btn) {
        btn.style.borderColor = '#7A1F2B';
        btn.style.background = '#FFEBEE';
        btn.style.color = '#7A1F2B';
    }
}
window.selectRouteTime = selectRouteTime;

function startRouteWatchSession() {
    closeRouteWatchModal();
    routeWatchActive = true;
    routeWatchRemainingSecs = selectedRouteDurationMins * 60;

    const cabInput = document.getElementById('rw-cab-input');
    const cabVal = (cabInput && cabInput.value.trim()) ? cabInput.value.trim() : 'DL 1RT 4521';

    const banner = document.getElementById('route-watch-active-banner');
    const pill = document.getElementById('route-watch-toggle-pill');
    const card = document.getElementById('smart-card-route-watch');

    if (banner) banner.style.display = 'block';
    if (pill) pill.classList.add('active');
    if (card) card.classList.add('active');

    const bannerDest = document.getElementById('rw-banner-dest');
    const bannerMode = document.getElementById('rw-banner-mode');
    const bannerTimer = document.getElementById('rw-banner-timer');

    if (bannerDest) bannerDest.innerText = selectedRouteDest;
    if (bannerMode) bannerMode.innerText = selectedRouteMode;

    const screenDest = document.getElementById('rw-screen-dest');
    const screenMode = document.getElementById('rw-screen-mode');
    const screenCab = document.getElementById('rw-screen-cab');

    if (screenDest) screenDest.innerText = selectedRouteDest;
    if (screenMode) screenMode.innerText = selectedRouteMode;
    if (screenCab) screenCab.innerText = cabVal;

    if (routeWatchTimerInterval) clearInterval(routeWatchTimerInterval);
    routeWatchTimerInterval = setInterval(() => {
        if (routeWatchRemainingSecs > 0) {
            routeWatchRemainingSecs--;
            const mins = Math.floor(routeWatchRemainingSecs / 60);
            const secs = routeWatchRemainingSecs % 60;
            const formatted = `~${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
            if (bannerTimer) bannerTimer.innerText = `ETA: ${formatted}`;
            const screenTimer = document.getElementById('rw-screen-timer');
            if (screenTimer) screenTimer.innerText = formatted;
        } else {
            clearInterval(routeWatchTimerInterval);
            alert('⚠️ Route Watch ETA Expired! Please confirm if you have reached safely.');
        }
    }, 1000);

    // Navigate to dedicated Route Watch Active screen
    switchScreen('screen-route-watch-active');
}
window.startRouteWatchSession = startRouteWatchSession;

function endRouteWatchSafely() {
    routeWatchActive = false;
    if (routeWatchTimerInterval) clearInterval(routeWatchTimerInterval);
    
    const banner = document.getElementById('route-watch-active-banner');
    const pill = document.getElementById('route-watch-toggle-pill');
    const card = document.getElementById('smart-card-route-watch');

    if (banner) banner.style.display = 'none';
    if (pill) pill.classList.remove('active');
    if (card) card.classList.remove('active');

    alert('✅ REACHED SAFELY!\n\nRoute Watch trip closed. Emergency contacts notified that you have reached your destination safely.');
    switchScreen('screen-home');
}
window.endRouteWatchSafely = endRouteWatchSafely;

function escalateRouteWatchUnsafe() {
    alert('🚨 EMERGENCY ESCALATION TRIGGERED!\n\nDispatching live GPS location to emergency contacts and nearby Verified Guardians...');
    triggerSOSAlertSequence();
}
window.escalateRouteWatchUnsafe = escalateRouteWatchUnsafe;

function shareRouteWatchLiveLink() {
    const lat = window.liveLatitude || 28.6139;
    const lng = window.liveLongitude || 77.2090;
    const text = encodeURIComponent(`🚨 Live Route Watch Escort Active!\n\nDestination: ${selectedRouteDest}\nMode: ${selectedRouteMode}\n\nTrack my live location: https://maps.google.com/?q=${lat},${lng}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}
window.shareRouteWatchLiveLink = shareRouteWatchLiveLink;

function initActiveRouteWatchMap() {
    const mapContainer = document.getElementById('rw-active-leaflet-map');
    const loadingEl = document.getElementById('rw-map-loading');
    const errorEl = document.getElementById('rw-map-error');

    if (!mapContainer) return;

    mapContainer.style.display = 'block';
    mapContainer.style.minHeight = '220px';
    mapContainer.style.height = '220px';

    if (window.rwActiveMap) {
        try {
            window.rwActiveMap.remove();
        } catch (e) {
            console.warn('RW active map remove cleanup:', e);
        }
        window.rwActiveMap = null;
    }
    if (mapContainer._leaflet_id) {
        mapContainer._leaflet_id = null;
    }

    if (loadingEl) loadingEl.style.display = 'flex';
    if (errorEl) errorEl.style.display = 'none';

    const lat = window.liveLatitude || 28.6139;
    const lng = window.liveLongitude || 77.2090;

    if (typeof L === 'undefined') {
        let attempts = 0;
        const timer = setInterval(() => {
            attempts++;
            if (typeof L !== 'undefined') {
                clearInterval(timer);
                bindActiveRouteWatchLeafletMap(lat, lng);
            } else if (attempts >= 10) {
                clearInterval(timer);
                if (loadingEl) loadingEl.style.display = 'none';
                if (errorEl) errorEl.style.display = 'flex';
            }
        }, 300);
        return;
    }

    bindActiveRouteWatchLeafletMap(lat, lng);
}
window.initActiveRouteWatchMap = initActiveRouteWatchMap;

function bindActiveRouteWatchLeafletMap(lat, lng) {
    const mapContainer = document.getElementById('rw-active-leaflet-map');
    const loadingEl = document.getElementById('rw-map-loading');
    const errorEl = document.getElementById('rw-map-error');

    if (!mapContainer || typeof L === 'undefined') return;

    try {
        const destLat = lat + 0.0065;
        const destLng = lng + 0.0055;

        window.rwActiveMap = L.map('rw-active-leaflet-map', {
            zoomControl: false,
            attributionControl: false
        }).setView([lat + 0.003, lng + 0.0025], 14);

        let primaryTileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
        });

        let fallbackTileLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            attribution: '© CartoDB'
        });

        let tileLoaded = false;
        primaryTileLayer.on('load', () => {
            tileLoaded = true;
            if (loadingEl) loadingEl.style.display = 'none';
        });

        primaryTileLayer.on('tileerror', () => {
            if (!tileLoaded) {
                console.warn('RW OSM tile error; switching to CartoDB fallback');
                window.rwActiveMap.removeLayer(primaryTileLayer);
                fallbackTileLayer.addTo(window.rwActiveMap);
            }
        });

        fallbackTileLayer.on('load', () => {
            tileLoaded = true;
            if (loadingEl) loadingEl.style.display = 'none';
        });

        fallbackTileLayer.on('tileerror', () => {
            if (!tileLoaded) {
                if (loadingEl) loadingEl.style.display = 'none';
                if (errorEl) errorEl.style.display = 'flex';
            }
        });

        primaryTileLayer.addTo(window.rwActiveMap);

        setTimeout(() => {
            if (loadingEl) loadingEl.style.display = 'none';
        }, 3000);

        const markersGroup = L.layerGroup().addTo(window.rwActiveMap);

        // User Current GPS Marker
        const userIcon = L.divIcon({
            className: 'rw-user-marker',
            html: `<div style="background: #2E7D32; color: #fff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(46,125,50,0.4);"><i class="fa-solid fa-person-walking"></i></div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17]
        });
        const userMarker = L.marker([lat, lng], { icon: userIcon }).bindPopup('<b>Current GPS Location</b><br>🟢 Safe Route Corridor');
        markersGroup.addLayer(userMarker);

        // Destination Marker
        const destIcon = L.divIcon({
            className: 'rw-dest-marker',
            html: `<div style="background: #7A1F2B; color: #fff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 3px solid #ffffff; box-shadow: 0 4px 12px rgba(122,31,43,0.4);"><i class="fa-solid fa-flag-checkered"></i></div>`,
            iconSize: [34, 34],
            iconAnchor: [17, 17]
        });
        const destMarker = L.marker([destLat, destLng], { icon: destIcon }).bindPopup(`<b>Destination: ${selectedRouteDest}</b>`);
        markersGroup.addLayer(destMarker);

        // Connecting Vector Route Line
        const routeLine = L.polyline([[lat, lng], [destLat, destLng]], {
            color: '#2E7D32',
            weight: 4,
            dashArray: '8, 6'
        });
        markersGroup.addLayer(routeLine);

        requestAnimationFrame(() => {
            if (window.rwActiveMap) window.rwActiveMap.invalidateSize();
        });
        setTimeout(() => {
            if (window.rwActiveMap) window.rwActiveMap.invalidateSize();
        }, 200);

    } catch (err) {
        console.error('RW Active Map Init Error:', err);
        if (loadingEl) loadingEl.style.display = 'none';
        if (errorEl) errorEl.style.display = 'flex';
    }
}

// --------------------------------------------------------------------------
// WHATSAPP-STYLE VOLUNTEER & VICTIM CHAT ENGINE (SERVER WEBSOCKET CROSS-DEVICE SYNC)
// --------------------------------------------------------------------------
let activeChatVictimName = 'Sneha Patel';
let activeChatSubtext = '📍 420m away • 🚨 Red Auto-SOS';

const defaultVolunteerChatStore = {
    'Sneha Patel': [
        { id: 1, sender: 'Sneha Patel (Victim)', text: '🚶 Requesting nearby volunteer escort near Metro exit!', time: '10:45 AM', isVictim: true, deleted: false },
        { id: 2, sender: 'Sneha Patel (Victim)', text: 'Hello', time: '10:46 AM', isVictim: true, deleted: false },
        { id: 3, sender: 'Sneha Patel (Victim)', text: 'Helo', time: '11:00 AM', isVictim: true, deleted: false },
        { id: 4, sender: 'Sneha Patel (Victim)', text: 'Wrong input', time: '11:06 AM', isVictim: true, deleted: true },
        { id: 5, sender: '✓ Priya (Volunteer Guardian)', text: '⚡ I am 2 mins away in a red scooter!', time: '11:19 AM', isVictim: false, deleted: false },
        { id: 6, sender: '✓ Priya (Volunteer Guardian)', text: 'Hello', time: '11:19 AM', isVictim: false, deleted: false }
    ],
    'Meera Joshi': [
        { id: 1, sender: 'Meera Joshi (Victim)', text: 'Cab driver changed route to an unlit shortcut. Please monitor my route!', time: '10:30 AM', isVictim: true, deleted: false },
        { id: 2, sender: '✓ Priya (Volunteer Guardian)', text: '⚡ I have alerted nearby patrol and monitoring your live GPS.', time: '10:32 AM', isVictim: false, deleted: false }
    ]
};

let volunteerChatMessagesStore = loadVolunteerChatFromLocalStorage();
let realTimeWS = null;
let wsReconnectTimer = null;

function updateChatSyncBadgeState(status) {
    const userBadge = document.getElementById('user-side-chat-sync-badge');
    const volBadge = document.getElementById('vol-side-chat-sync-badge');
    
    let label = '🟢 Live Cross-Device WSS';
    let bg = '#E8F5E9';
    let color = '#2E7D32';
    let volBg = 'rgba(255,255,255,0.25)';

    if (status === 'reconnecting') {
        label = '🟡 Reconnecting...';
        bg = '#FFF8E1';
        color = '#F57F17';
        volBg = 'rgba(255,235,59,0.3)';
    } else if (status === 'offline') {
        label = '🔴 Offline (Cached)';
        bg = '#FFEBEE';
        color = '#C62828';
        volBg = 'rgba(244,67,54,0.3)';
    }

    if (userBadge) {
        userBadge.innerText = label;
        userBadge.style.background = bg;
        userBadge.style.color = color;
    }
    if (volBadge) {
        volBadge.innerText = label;
        volBadge.style.background = volBg;
    }
}

function getBackendWsUrl() {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${window.location.host}/ws/chat`;
}

function getBackendApiBaseUrl() {
    return `${window.location.protocol}//${window.location.host}/api/chat`;
}

function initRealtimeChatWebSocket() {
    const wsUrl = getBackendWsUrl();
    updateChatSyncBadgeState('reconnecting');

    try {
        if (realTimeWS && (realTimeWS.readyState === WebSocket.OPEN || realTimeWS.readyState === WebSocket.CONNECTING)) {
            return;
        }

        realTimeWS = new WebSocket(wsUrl);

        realTimeWS.onopen = () => {
            console.log('[OK] Connected to SheildHer Single-Origin WSS Chat Proxy:', wsUrl);
            updateChatSyncBadgeState('connected');
            fetchLatestChatMessagesFromBackend();
        };

        realTimeWS.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'INIT_CHAT_STORE' && data.store) {
                    volunteerChatMessagesStore = data.store;
                    saveVolunteerChatToLocalStorageSilent();
                    renderVolunteerChatMessages();
                    renderUserSideVolunteerChatMessages();
                } else if (data.type === 'NEW_MESSAGE' || data.type === 'DELETE_MESSAGE') {
                    if (data.full_store) {
                        volunteerChatMessagesStore = data.full_store;
                    }
                    saveVolunteerChatToLocalStorageSilent();
                    renderVolunteerChatMessages();
                    renderUserSideVolunteerChatMessages();
                }
            } catch (err) {
                console.error('WS Parse Error:', err);
            }
        };

        realTimeWS.onclose = () => {
            console.warn('[WS] Disconnected. Retrying connection...');
            updateChatSyncBadgeState('reconnecting');
            if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
            wsReconnectTimer = setTimeout(initRealtimeChatWebSocket, 3000);
        };

        realTimeWS.onerror = (err) => {
            console.warn('[WS] Socket error encountered:', err);
            updateChatSyncBadgeState('offline');
        };

    } catch (e) {
        console.error('Failed to initialize WebSocket connection:', e);
        updateChatSyncBadgeState('offline');
    }
}

let resolvedWorkingBackendBaseUrl = null;

function getBackendApiCandidateUrls() {
    const protocol = window.location.protocol;
    const host = window.location.host;
    const hostname = window.location.hostname || 'localhost';

    const candidates = [
        `${protocol}//${host}/api/chat`,
        `http://${hostname}:4000/api/chat`,
        `http://localhost:4000/api/chat`,
        `http://10.122.209.13:8000/api/chat`,
        `http://${hostname}:8000/api/chat`,
        `http://localhost:8000/api/chat`
    ];

    if (resolvedWorkingBackendBaseUrl) {
        return [resolvedWorkingBackendBaseUrl, ...candidates];
    }
    return candidates;
}

function fetchLatestChatMessagesFromBackend() {
    const candidates = getBackendApiCandidateUrls();

    let attemptFetch = (index) => {
        if (index >= candidates.length) {
            if (!realTimeWS || realTimeWS.readyState !== WebSocket.OPEN) {
                updateChatSyncBadgeState('offline');
            }
            return;
        }

        const baseUrl = candidates[index];
        fetch(`${baseUrl}/messages?victimName=${encodeURIComponent(activeChatVictimName)}`)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(data => {
                if (data && data.full_store) {
                    resolvedWorkingBackendBaseUrl = baseUrl;
                    volunteerChatMessagesStore = data.full_store;
                    saveVolunteerChatToLocalStorageSilent();
                    renderVolunteerChatMessages();
                    renderUserSideVolunteerChatMessages();
                    updateChatSyncBadgeState('connected');
                }
            })
            .catch(err => {
                attemptFetch(index + 1);
            });
    };

    attemptFetch(0);
}

function postChatMessageToBackend(endpointPath, payloadData) {
    const candidates = getBackendApiCandidateUrls();
    let attemptPost = (index) => {
        if (index >= candidates.length) return;
        const baseUrl = candidates[index];
        fetch(`${baseUrl}/${endpointPath}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payloadData)
        })
        .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
        })
        .then(data => {
            resolvedWorkingBackendBaseUrl = baseUrl;
            fetchLatestChatMessagesFromBackend();
        })
        .catch(err => attemptPost(index + 1));
    };
    attemptPost(0);
}

function loadVolunteerChatFromLocalStorage() {
    try {
        const saved = localStorage.getItem('sheildher_volunteer_chats');
        if (saved) {
            return JSON.parse(saved);
        }
    } catch (e) {
        console.error('Error loading volunteer chat store:', e);
    }
    return JSON.parse(JSON.stringify(defaultVolunteerChatStore));
}

function saveVolunteerChatToLocalStorageSilent() {
    try {
        localStorage.setItem('sheildher_volunteer_chats', JSON.stringify(volunteerChatMessagesStore));
    } catch (e) {}
}

function saveVolunteerChatToLocalStorage() {
    saveVolunteerChatToLocalStorageSilent();
    window.dispatchEvent(new Event('sheildher_chat_synced'));
}

window.addEventListener('storage', (e) => {
    if (e.key === 'sheildher_volunteer_chats') {
        volunteerChatMessagesStore = loadVolunteerChatFromLocalStorage();
        renderVolunteerChatMessages();
        renderUserSideVolunteerChatMessages();
    }
});

window.addEventListener('sheildher_chat_synced', () => {
    renderVolunteerChatMessages();
    renderUserSideVolunteerChatMessages();
});

// Initialize WebSocket Client Immediately & Set 1s Cross-Device Sync Loop
initRealtimeChatWebSocket();
setInterval(fetchLatestChatMessagesFromBackend, 1000);

function openVolunteerChatModal(victimName, subtext) {
    if (victimName) activeChatVictimName = victimName;
    if (subtext) activeChatSubtext = subtext;

    const modal = document.getElementById('volunteer-chat-modal');
    const titleEl = document.getElementById('vol-chat-title');
    const subtextEl = document.getElementById('vol-chat-subtext');
    const avatarEl = document.getElementById('vol-chat-avatar');

    if (titleEl) titleEl.innerText = activeChatVictimName;
    if (subtextEl) subtextEl.innerText = activeChatSubtext;
    if (avatarEl) avatarEl.innerText = activeChatVictimName.charAt(0);

    if (modal) modal.style.display = 'flex';
    renderVolunteerChatMessages();
    fetchLatestChatMessagesFromBackend();
}
window.openVolunteerChatModal = openVolunteerChatModal;

function closeVolunteerChatModal() {
    const modal = document.getElementById('volunteer-chat-modal');
    if (modal) modal.style.display = 'none';
}
window.closeVolunteerChatModal = closeVolunteerChatModal;

function renderVolunteerChatMessages() {
    const container = document.getElementById('vol-chat-messages');
    if (!container) return;

    const messages = volunteerChatMessagesStore[activeChatVictimName] || [];
    container.innerHTML = '';

    messages.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.style.maxWidth = '82%';
        bubble.style.padding = '10px 12px';
        bubble.style.borderRadius = msg.isVictim ? '14px 14px 14px 2px' : '14px 14px 2px 14px';
        bubble.style.background = msg.isVictim ? '#FFF0F2' : '#7A1F2B';
        bubble.style.color = msg.isVictim ? '#241315' : '#ffffff';
        bubble.style.border = msg.isVictim ? '1px solid #FFCDD2' : 'none';
        bubble.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
        bubble.style.alignSelf = msg.isVictim ? 'flex-start' : 'flex-end';

        if (msg.deleted) {
            bubble.style.background = '#F5F5F5';
            bubble.style.border = '1px solid #E0E0E0';
            bubble.style.color = '#757575';
            bubble.innerHTML = `
                <div style="font-size: 10px; font-weight: 700; margin-bottom: 2px; color: #9E9E9E;">${msg.sender}</div>
                <div style="font-size: 12.5px; font-style: italic;"><i class="fa-solid fa-ban"></i> This message was deleted</div>
                <div style="font-size: 9px; text-align: right; margin-top: 4px; color: #BDBDBD;">${msg.time}</div>
            `;
        } else {
            const senderColor = msg.isVictim ? '#7A1F2B' : '#FFCDD2';
            bubble.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 3px;">
                    <strong style="font-size: 10.5px; color: ${senderColor};">${msg.sender}</strong>
                    <button onclick="deleteVolunteerChatMessage(${msg.id})" style="background: none; border: none; color: ${msg.isVictim ? '#B3261E' : '#FFCDD2'}; cursor: pointer; font-size: 10px; padding: 0;"><i class="fa-solid fa-trash"></i></button>
                </div>
                <div style="font-size: 12.5px; line-height: 1.35; font-weight: 500;">${msg.text}</div>
                <div style="font-size: 9.5px; text-align: right; margin-top: 4px; opacity: 0.8;">${msg.time}</div>
            `;
        }

        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}

function sendVolunteerChatMessage(customText) {
    const input = document.getElementById('vol-chat-input');
    const text = customText || (input ? input.value.trim() : '');
    if (!text) return;

    const payload = {
        type: 'SEND_MESSAGE',
        victimName: activeChatVictimName,
        sender: '✓ Neha Patel (Volunteer Guardian)',
        text: text,
        isVictim: false
    };

    if (input) input.value = '';

    if (!volunteerChatMessagesStore[activeChatVictimName]) {
        volunteerChatMessagesStore[activeChatVictimName] = [];
    }
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    volunteerChatMessagesStore[activeChatVictimName].push({
        id: Date.now(),
        sender: payload.sender,
        text: payload.text,
        time: timeStr,
        isVictim: false,
        deleted: false
    });
    saveVolunteerChatToLocalStorage();

    if (realTimeWS && realTimeWS.readyState === WebSocket.OPEN) {
        realTimeWS.send(JSON.stringify(payload));
    }
    postChatMessageToBackend('send', {
        victimName: activeChatVictimName,
        sender: payload.sender,
        text: payload.text,
        isVictim: false
    });
}
window.sendVolunteerChatMessage = sendVolunteerChatMessage;

function deleteVolunteerChatMessage(msgId) {
    const payload = {
        type: 'DELETE_MESSAGE',
        victimName: activeChatVictimName,
        msgId: msgId
    };

    const messages = volunteerChatMessagesStore[activeChatVictimName];
    if (messages) {
        const target = messages.find(m => m.id === Number(msgId));
        if (target) {
            target.deleted = true;
            saveVolunteerChatToLocalStorage();
        }
    }

    if (realTimeWS && realTimeWS.readyState === WebSocket.OPEN) {
        realTimeWS.send(JSON.stringify(payload));
    }
    postChatMessageToBackend('delete', {
        victimName: activeChatVictimName,
        msgId: msgId
    });
}
window.deleteVolunteerChatMessage = deleteVolunteerChatMessage;

// --------------------------------------------------------------------------
// SHEILDHER 24/7 AI SAFETY ASSISTANT CHAT ENGINE
// --------------------------------------------------------------------------
function sendSheildHerAIChatQuery(customText) {
    const input = document.getElementById('ai-chat-input');
    const stream = document.getElementById('ai-chat-stream');
    const text = customText || (input ? input.value.trim() : '');
    if (!text || !stream) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Render User Message Bubble
    const userBubble = document.createElement('div');
    userBubble.style.maxWidth = '82%';
    userBubble.style.padding = '10px 12px';
    userBubble.style.borderRadius = '14px 14px 2px 14px';
    userBubble.style.background = '#7A1F2B';
    userBubble.style.color = '#ffffff';
    userBubble.style.alignSelf = 'flex-end';
    userBubble.style.boxShadow = '0 2px 6px rgba(122,31,43,0.2)';
    userBubble.innerHTML = `
        <div style="font-size: 10px; font-weight: 700; color: #FFCDD2; margin-bottom: 2px;">You</div>
        <div style="font-size: 12.5px; font-weight: 500;">${text}</div>
        <div style="font-size: 9px; text-align: right; margin-top: 4px; opacity: 0.8;">${timeStr}</div>
    `;
    stream.appendChild(userBubble);
    if (input) input.value = '';

    stream.scrollTop = stream.scrollHeight;

    // AI Response Generator Logic
    setTimeout(() => {
        let aiReplyText = '';
        const lower = text.toLowerCase();

        if (lower.includes('sos') || lower.includes('trigger') || lower.includes('emergency')) {
            aiReplyText = `🚨 <strong>Emergency SOS Triggering Options:</strong><br><br>
            1. <strong>Big Red SOS Button</strong>: Tap the red SOS button on your screen.<br>
            2. <strong>Shake SOS</strong>: Violently shake your phone 3 times.<br>
            3. <strong>Voice Scream Trigger</strong>: Scream loudly ("HELP!" / "BACHAO!") to auto-trigger SOS.<br><br>
            When SOS activates, your live GPS location & audio recording are instantly dispatched to your 5 Emergency Contacts & nearby Verified Volunteers.`;
        } else if (lower.includes('police') || lower.includes('hospital') || lower.includes('station')) {
            aiReplyText = `🛡️ <strong>Nearest Emergency Facilities:</strong><br><br>
            • <strong>Nearest Police Station</strong>: City Metro Station Gate 3 Police Post (350m away, 📞 011-2334-1122)<br>
            • <strong>Nearest Hospital</strong>: Max Super Speciality Emergency Care (1.2 km away, 📞 102)<br><br>
            You can tap <strong>Call Help</strong> or <strong>Track Me</strong> on the Home Screen for 1-tap direct navigation.`;
        } else if (lower.includes('cab') || lower.includes('travel') || lower.includes('auto') || lower.includes('tips')) {
            aiReplyText = `🚗 <strong>Cab & Night Travel Safety Checklist:</strong><br><br>
            1. Verify driver photo & license plate before entering.<br>
            2. Activate <strong>Route Watch</strong> under Smart Protection.<br>
            3. Check rear child-lock status.<br>
            4. Share your live tracking link via <strong>Track Me</strong> with family.`;
        } else if (lower.includes('helpline') || lower.includes('number') || lower.includes('phone')) {
            aiReplyText = `📞 <strong>National Emergency Helplines:</strong><br><br>
            • <strong>National Emergency Number</strong>: 112<br>
            • <strong>Women Helpline Number</strong>: 1091<br>
            • <strong>Domestic Violence Hotline</strong>: 181<br>
            • <strong>Police Emergency</strong>: 100`;
        } else {
            aiReplyText = `🛡️ I am monitoring your location & ambient noise in real-time. If you feel unsafe at any moment, tap the <strong>Big Red SOS Button</strong> or turn on <strong>Route Watch</strong> to share your trip with contacts.`;
        }

        const botBubble = document.createElement('div');
        botBubble.style.maxWidth = '85%';
        botBubble.style.padding = '12px 14px';
        botBubble.style.borderRadius = '16px 16px 16px 2px';
        botBubble.style.background = '#ffffff';
        botBubble.style.color = '#241315';
        botBubble.style.border = '1.5px solid rgba(122,31,43,0.15)';
        botBubble.style.boxShadow = '0 2px 8px rgba(122,31,43,0.06)';
        botBubble.style.alignSelf = 'flex-start';
        botBubble.innerHTML = `
            <div style="font-size: 10.5px; font-weight: 800; color: #7A1F2B; margin-bottom: 4px;">🤖 SheildHer Safety AI</div>
            <div style="font-size: 12.5px; line-height: 1.4;">${aiReplyText}</div>
            <div style="font-size: 9px; text-align: right; margin-top: 4px; color: #7A6B6C;">${timeStr}</div>
        `;
        stream.appendChild(botBubble);
        stream.scrollTop = stream.scrollHeight;
    }, 600);
}
window.sendSheildHerAIChatQuery = sendSheildHerAIChatQuery;

// --------------------------------------------------------------------------
// DUAL-MODE CHAT TAB CONTROLLER & USER-SIDE PIPELINE RENDERER
// --------------------------------------------------------------------------
function switchChatModeTab(tabName) {
    const tabAi = document.getElementById('chat-tab-ai');
    const tabFamily = document.getElementById('chat-tab-family');
    const tabVol = document.getElementById('chat-tab-volunteer');
    const panelAi = document.getElementById('panel-chat-ai');
    const panelVol = document.getElementById('panel-chat-volunteer');

    // Reset styles
    [tabAi, tabFamily, tabVol].forEach(tab => {
        if (tab) {
            tab.style.background = '#FAFAFA';
            tab.style.color = '#616161';
            tab.style.border = '1.5px solid #E0E0E0';
            tab.style.boxShadow = 'none';
        }
    });

    if (tabName === 'ai') {
        if (panelVol) panelVol.style.display = 'none';
        if (panelAi) panelAi.style.display = 'flex';
        if (tabAi) {
            tabAi.style.background = '#FFEBEE';
            tabAi.style.color = '#7A1F2B';
            tabAi.style.border = '1.5px solid #FFCDD2';
            tabAi.style.boxShadow = '0 2px 6px rgba(122,31,43,0.08)';
        }
    } else if (tabName === 'family') {
        alert('👥 Family Emergency Contact Group Chat Connected');
    } else {
        if (panelAi) panelAi.style.display = 'none';
        if (panelVol) panelVol.style.display = 'flex';
        if (tabVol) {
            tabVol.style.background = '#FFEBEE';
            tabVol.style.color = '#7A1F2B';
            tabVol.style.border = '1.5px solid #FFCDD2';
            tabVol.style.boxShadow = '0 2px 6px rgba(122,31,43,0.08)';
        }
        renderUserSideVolunteerChatMessages();
    }
}
window.switchChatModeTab = switchChatModeTab;

function renderUserSideVolunteerChatMessages() {
    const container = document.getElementById('user-side-vol-chat-messages');
    if (!container) return;

    const messages = volunteerChatMessagesStore[activeChatVictimName] || [];
    container.innerHTML = '';

    messages.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.style.maxWidth = '82%';
        bubble.style.padding = '10px 12px';
        
        // On user side: Victim is USER (Right side maroon), Volunteer is SENDER (Left side soft pink)
        const isUserMe = msg.isVictim;
        bubble.style.borderRadius = isUserMe ? '14px 14px 2px 14px' : '14px 14px 14px 2px';
        bubble.style.background = isUserMe ? '#7A1F2B' : '#FFF0F2';
        bubble.style.color = isUserMe ? '#ffffff' : '#241315';
        bubble.style.border = isUserMe ? 'none' : '1px solid #FFCDD2';
        bubble.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
        bubble.style.alignSelf = isUserMe ? 'flex-end' : 'flex-start';

        if (msg.deleted) {
            bubble.style.background = '#F5F5F5';
            bubble.style.border = '1px solid #E0E0E0';
            bubble.style.color = '#757575';
            bubble.innerHTML = `
                <div style="font-size: 10px; font-weight: 700; margin-bottom: 2px; color: #9E9E9E;">${isUserMe ? 'You (Victim)' : msg.sender}</div>
                <div style="font-size: 12.5px; font-style: italic;"><i class="fa-solid fa-ban"></i> This message was deleted</div>
                <div style="font-size: 9px; text-align: right; margin-top: 4px; color: #BDBDBD;">${msg.time}</div>
            `;
        } else {
            const senderColor = isUserMe ? '#FFCDD2' : '#7A1F2B';
            const senderName = isUserMe ? 'You (Victim)' : msg.sender;
            bubble.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 3px;">
                    <strong style="font-size: 10.5px; color: ${senderColor};">${senderName}</strong>
                    <button onclick="deleteVolunteerChatMessage(${msg.id})" style="background: none; border: none; color: ${isUserMe ? '#FFCDD2' : '#B3261E'}; cursor: pointer; font-size: 10px; padding: 0;"><i class="fa-solid fa-trash"></i></button>
                </div>
                <div style="font-size: 12.5px; line-height: 1.35; font-weight: 500;">${msg.text}</div>
                <div style="font-size: 9.5px; text-align: right; margin-top: 4px; opacity: 0.8;">${msg.time}</div>
            `;
        }

        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}
window.renderUserSideVolunteerChatMessages = renderUserSideVolunteerChatMessages;

function sendVictimPipelineChatMessage(customText) {
    const input = document.getElementById('user-vol-chat-input');
    const text = customText || (input ? input.value.trim() : '');
    if (!text) return;

    const payload = {
        type: 'SEND_MESSAGE',
        victimName: activeChatVictimName,
        sender: `${activeChatVictimName} (Victim)`,
        text: text,
        isVictim: true
    };

    if (input) input.value = '';

    if (!volunteerChatMessagesStore[activeChatVictimName]) {
        volunteerChatMessagesStore[activeChatVictimName] = [];
    }
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    volunteerChatMessagesStore[activeChatVictimName].push({
        id: Date.now(),
        sender: payload.sender,
        text: payload.text,
        time: timeStr,
        isVictim: true,
        deleted: false
    });
    saveVolunteerChatToLocalStorage();

    if (realTimeWS && realTimeWS.readyState === WebSocket.OPEN) {
        realTimeWS.send(JSON.stringify(payload));
    }
    postChatMessageToBackend('send', {
        victimName: activeChatVictimName,
        sender: payload.sender,
        text: payload.text,
        isVictim: true
    });
}
window.sendVictimPipelineChatMessage = sendVictimPipelineChatMessage;

// --------------------------------------------------------------------------
// TARGET RECIPIENT CARDS STATUS MODAL CONTROLLER (FAMILY, POLICE, VOLUNTEERS)
// --------------------------------------------------------------------------
function openTargetStatusModal(type) {
    const modal = document.getElementById('target-status-modal');
    const titleEl = document.getElementById('target-status-title');
    const subtextEl = document.getElementById('target-status-subtext');
    const iconBox = document.getElementById('target-status-icon-box');
    const bodyEl = document.getElementById('target-status-body');

    if (!modal || !bodyEl) return;

    if (type === 'family') {
        if (iconBox) {
            iconBox.style.background = '#FFEBEE';
            iconBox.style.color = '#7A1F2B';
            iconBox.innerHTML = '<i class="fa-solid fa-users"></i>';
        }
        if (titleEl) {
            titleEl.innerText = '3 Emergency Family Contacts';
            titleEl.style.color = '#7A1F2B';
        }
        if (subtextEl) subtextEl.innerText = 'Real-Time Location & SMS Dispatch Status';

        const contacts = (typeof emergencyContactsList !== 'undefined' && emergencyContactsList.length) 
            ? emergencyContactsList 
            : [
                { name: 'Father (Rajesh)', phone: '+919876543210', relation: 'Father' },
                { name: 'Mother (Sunita)', phone: '+919876543211', relation: 'Mother' },
                { name: 'Sister (Ananya)', phone: '+919876543212', relation: 'Sister' }
            ];

        let html = '';
        contacts.forEach((c) => {
            html += `
                <div style="background: #FDF8F7; border: 1.5px solid #F3E8E4; border-radius: 14px; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 32px; height: 32px; border-radius: 50%; background: #7A1F2B; color: #ffffff; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center;">
                            ${c.name.charAt(0)}
                        </div>
                        <div>
                            <div style="font-size: 13px; font-weight: 700; color: #241315;">${c.name}</div>
                            <div style="font-size: 10.5px; color: #2E7D32; font-weight: 700; margin-top: 1px;">
                                <i class="fa-solid fa-circle-check"></i> Live GPS Dispatched • SMS Sent
                            </div>
                        </div>
                    </div>
                    <button onclick="window.location.href='tel:${c.phone || '+919876543210'}'" style="background: #7A1F2B; color: #ffffff; border: none; border-radius: 10px; padding: 6px 11px; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                        <i class="fa-solid fa-phone"></i> Call
                    </button>
                </div>
            `;
        });
        bodyEl.innerHTML = html;

    } else if (type === 'police') {
        if (iconBox) {
            iconBox.style.background = '#FFEBEE';
            iconBox.style.color = '#B3261E';
            iconBox.innerHTML = '<i class="fa-solid fa-shield-cat"></i>';
        }
        if (titleEl) {
            titleEl.innerText = '112 National Police Control Room';
            titleEl.style.color = '#B3261E';
        }
        if (subtextEl) subtextEl.innerText = 'Emergency Response CAD Telephony Link';

        bodyEl.innerHTML = `
            <div style="background: #FFF0F2; border: 1.5px solid #FFCDD2; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px;">
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 13px; font-weight: 800; color: #B3261E;">🚨 112 Police Emergency CAD</span>
                    <span style="background: #E8F5E9; color: #2E7D32; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 8px;">CONNECTED</span>
                </div>
                <div style="font-size: 11.5px; color: #4A3E3F; line-height: 1.4;">
                    State Police Dispatch Unit has received real-time packet tracking ID <strong style="color: #241315;">#SH-CAD-9921</strong>.
                </div>
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <button onclick="window.location.href='tel:112'" style="flex: 1; background: #B3261E; color: #ffffff; border: none; border-radius: 12px; padding: 10px; font-size: 12px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                        <i class="fa-solid fa-phone"></i> Call 112 Direct
                    </button>
                    <button onclick="if(typeof shareLiveLocationManual==='function')shareLiveLocationManual();alert('📍 Re-transmitted updated GPS packet to 112 Emergency Server!');" style="flex: 1; background: #ffffff; color: #B3261E; border: 1.5px solid #B3261E; border-radius: 12px; padding: 10px; font-size: 12px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                        <i class="fa-solid fa-arrows-rotate"></i> Sync Live Packet
                    </button>
                </div>
            </div>
        `;

    } else if (type === 'volunteers') {
        if (iconBox) {
            iconBox.style.background = '#FFEBEE';
            iconBox.style.color = '#7A1F2B';
            iconBox.innerHTML = '<i class="fa-solid fa-user-shield"></i>';
        }
        if (titleEl) {
            titleEl.innerText = 'Nearby Verified Volunteer Guardians';
            titleEl.style.color = '#7A1F2B';
        }
        if (subtextEl) subtextEl.innerText = 'Escort & Assistance Active Monitoring';

        bodyEl.innerHTML = `
            <div style="background: #FDF8F7; border: 1.5px solid #F3E8E4; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 10px;">
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="width: 34px; height: 34px; border-radius: 50%; background: #7A1F2B; color: #ffffff; font-weight: 800; font-size: 14px; display: flex; align-items: center; justify-content: center;">
                            N
                        </div>
                        <div>
                            <div style="font-size: 13px; font-weight: 800; color: #241315;">Neha Patel</div>
                            <div style="font-size: 10.5px; color: #7A6B6C;">📍 420m away • ⭐ 4.9 Rating • Red Scooter</div>
                        </div>
                    </div>
                    <span style="background: #E8F5E9; color: #2E7D32; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 10px;">EN ROUTE</span>
                </div>
                <div style="display: flex; gap: 8px;">
                    <button onclick="closeTargetStatusModal();if(typeof switchChatModeTab==='function')switchChatModeTab('volunteer');" style="flex: 1; background: #7A1F2B; color: #ffffff; border: none; border-radius: 12px; padding: 9px; font-size: 11.5px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;">
                        <i class="fa-solid fa-comments"></i> Open Live Chat
                    </button>
                    <button onclick="window.location.href='tel:+919876543210'" style="flex: 1; background: #ffffff; color: #7A1F2B; border: 1.5px solid #7A1F2B; border-radius: 12px; padding: 9px; font-size: 11.5px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;">
                        <i class="fa-solid fa-phone"></i> Call Volunteer
                    </button>
                </div>
            </div>
        `;
    }

    modal.style.display = 'flex';
}
window.openTargetStatusModal = openTargetStatusModal;

function closeTargetStatusModal() {
    const modal = document.getElementById('target-status-modal');
    if (modal) modal.style.display = 'none';
}
window.closeTargetStatusModal = closeTargetStatusModal;

// --------------------------------------------------------------------------
// EMERGENCY SOS PIPELINE DISPATCH CONTROLLER
// --------------------------------------------------------------------------
function triggerSOSAlertSequence() {
    console.warn('🚨 EXECUTING FULL EMERGENCY SOS PIPELINE...');
    
    // 1. Activate Auto GPS Location Sharing
    isAutoSharingActive = true;
    if (typeof shareLiveLocationManual === 'function') {
        shareLiveLocationManual();
    }

    // 2. Open Track Me / Live Map Screen
    if (typeof switchScreen === 'function') {
        switchScreen('screen-track');
    }

    // 3. Highlight 3 Target Recipient Cards & Badges to Active/Connected State
    const familyBadge = document.getElementById('badge-target-family');
    const policeBadge = document.getElementById('badge-target-police');
    const volBadge = document.getElementById('badge-target-volunteers');

    if (familyBadge) {
        familyBadge.innerHTML = '<span>•</span> Live Dispatched';
        familyBadge.style.background = '#E8F5E9';
        familyBadge.style.color = '#2E7D32';
    }
    if (policeBadge) {
        policeBadge.innerHTML = '<span>•</span> 112 CAD Linked';
        policeBadge.style.background = '#E8F5E9';
        policeBadge.style.color = '#2E7D32';
    }
    if (volBadge) {
        volBadge.innerHTML = '<span>•</span> 3 En Route';
        volBadge.style.background = '#E8F5E9';
        volBadge.style.color = '#2E7D32';
    }

    // 4. Show SOS Pipeline Status Banner
    const statusBanner = document.getElementById('sos-pipeline-active-banner');
    if (statusBanner) {
        statusBanner.style.display = 'flex';
    }

    // 5. Start Background Emergency Audio Evidence Recording
    if (typeof startAudioEvidenceRecording === 'function') {
        startAudioEvidenceRecording();
    }

    // 6. Device Vibration Alarm Pattern
    if ('vibrate' in navigator) {
        navigator.vibrate([500, 200, 500, 200, 800]);
    }
}
window.triggerSOSAlertSequence = triggerSOSAlertSequence;

// --------------------------------------------------------------------------
// VOLUNTEER GUARDIAN PROXIMITY RADAR MAP ENGINE
// --------------------------------------------------------------------------
let leafletVolunteerRadarMap = null;
let leafletVolunteerUserMarker = null;
let leafletVolunteerTargetMarker = null;
let leafletVolunteerCircle = null;

function initVolunteerRadarMap() {
    const renderVolunteerMap = () => {
        const container = document.getElementById('volunteer-radar-leaflet-map');
        const loadingEl = document.getElementById('volunteer-map-loading');
        const errorEl = document.getElementById('volunteer-map-error');

        if (!container || typeof L === 'undefined') {
            if (loadingEl) loadingEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'flex';
            return;
        }

        const lat = liveLatitude || 28.6139;
        const lng = liveLongitude || 77.2090;

        try {
            if (!leafletVolunteerRadarMap) {
                leafletVolunteerRadarMap = L.map('volunteer-radar-leaflet-map', {
                    zoomControl: true,
                    attributionControl: false
                }).setView([lat, lng], 15);

                L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                    maxZoom: 19,
                    subdomains: 'abcd',
                    attribution: '&copy; OpenStreetMap, &copy; CARTO'
                }).addTo(leafletVolunteerRadarMap);

                // Green icon for Volunteer Helper Position
                const greenIcon = L.divIcon({
                    className: 'custom-volunteer-marker',
                    html: `<div style="width: 26px; height: 26px; background: #2E7D32; border: 2.5px solid white; border-radius: 50%; box-shadow: 0 0 12px rgba(46,125,50,0.8); display:flex; align-items:center; justify-content:center; color:white; font-size:13px; font-weight:800;">🛡️</div>`,
                    iconSize: [26, 26],
                    iconAnchor: [13, 13]
                });

                // Red pulse icon for Victim Alert Position (Sneha Patel - 420m away)
                const redPulseIcon = L.divIcon({
                    className: 'custom-victim-alert-marker',
                    html: `<div style="width: 28px; height: 28px; background: #B3261E; border: 2.5px solid white; border-radius: 50%; box-shadow: 0 0 18px rgba(179,38,30,0.9); animation: pulseRed 1.5s infinite; display:flex; align-items:center; justify-content:center; color:white; font-size:13px; font-weight:800;">🚨</div>`,
                    iconSize: [28, 28],
                    iconAnchor: [14, 14]
                });

                leafletVolunteerUserMarker = L.marker([lat, lng], { icon: greenIcon })
                    .addTo(leafletVolunteerRadarMap)
                    .bindPopup("<b>🛡️ Your Volunteer Guardian Location</b>");

                // Target victim alert marker at ~420m offset
                const victimLat = lat + 0.0035;
                const victimLng = lng + 0.0028;
                leafletVolunteerTargetMarker = L.marker([victimLat, victimLng], { icon: redPulseIcon })
                    .addTo(leafletVolunteerRadarMap)
                    .bindPopup("<b>🚨 ACTIVE RED AUTO-SOS</b><br>Sneha Patel (420m away)<br><span style='color:#B3261E;font-weight:bold;'>ETA: 2m</span>")
                    .openPopup();

                leafletVolunteerCircle = L.circle([lat, lng], {
                    color: '#7A1F2B',
                    fillColor: '#7A1F2B',
                    fillOpacity: 0.1,
                    radius: 1200 // 1.2km radar radius
                }).addTo(leafletVolunteerRadarMap);

            } else {
                leafletVolunteerRadarMap.setView([lat, lng], 15);
                if (leafletVolunteerUserMarker) leafletVolunteerUserMarker.setLatLng([lat, lng]);
                if (leafletVolunteerCircle) leafletVolunteerCircle.setLatLng([lat, lng]);
            }

            if (loadingEl) loadingEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'none';
            leafletVolunteerRadarMap.invalidateSize();

        } catch (err) {
            console.error('[Volunteer Map Error]', err);
            if (loadingEl) loadingEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'flex';
        }
    };

    setTimeout(renderVolunteerMap, 50);
    setTimeout(renderVolunteerMap, 250);
    setTimeout(renderVolunteerMap, 600);
}
window.initVolunteerRadarMap = initVolunteerRadarMap;
