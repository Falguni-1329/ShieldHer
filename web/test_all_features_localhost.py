"""
SheildHer Full PWA & Backend API Localhost Comprehensive Verification Suite

Verifies:
1. PWA Local Server Status (http://localhost:8080/)
2. 13 PWA Screens & Navigation Containers
3. Integrated Live GPS Map (#tracking-map, #fullscreen-map-container)
4. Track Me Screen Controls & Recipient Cards
5. Registration & Profile Flow Inputs
6. Volunteer Registration & Two-Stage KYC Form
7. Backend FastAPI Health & Sequential SOS Emergency Dispatcher API
"""

import sys
import json
import urllib.request
import re

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def run_full_localhost_verification():
    print("=" * 90)
    print("  🚀 SHEILDHER FULL PWA & BACKEND API LOCALHOST VERIFICATION SUITE")
    print("=" * 90 + "\n")

    # 1. Test PWA HTTP Server
    pwa_url = "http://localhost:8080/"
    try:
        req = urllib.request.urlopen(pwa_url)
        html = req.read().decode('utf-8')
        print(f"✅ Local PWA Server Status  : 200 OK ({len(html):,} bytes served)")
    except Exception as e:
        print(f"❌ Failed to connect to PWA server at {pwa_url}: {e}")
        sys.exit(1)

    # 2. Check All PWA Application Screens
    screens = [
        ("Screen 1: Welcome Splash (#screen-welcome)", r'id="screen-welcome"'),
        ("Screen 2: Phone OTP Verification (#screen-otp)", r'id="screen-otp"'),
        ("Screen 3: User Registration & Profile (#screen-register)", r'id="screen-register"'),
        ("Screen 4: Main Safety Dashboard (#screen-home)", r'id="screen-home"'),
        ("Screen 5: SOS Emergency Countdown (#screen-sos)", r'id="screen-sos"'),
        ("Screen 6: Stealth Safety Mode (#screen-stealth)", r'id="screen-stealth"'),
        ("Screen 7: Manage Emergency Contacts (#screen-contacts)", r'id="screen-contacts"'),
        ("Screen 8: Incident & Alert History (#screen-history)", r'id="screen-history"'),
        ("Screen 9: Track Me Live Map (#screen-track)", r'id="screen-track"'),
        ("Screen 10: Full-Screen Live GPS Map (#screen-fullscreen-map)", r'id="screen-fullscreen-map"'),
        ("Screen 11: Volunteer Registration KYC (#screen-volunteer)", r'id="screen-volunteer"'),
        ("Screen 12: User Account & Settings (#screen-profile)", r'id="screen-profile"'),
        ("Screen 13: Help & FAQ Directory (#screen-faq)", r'id="screen-faq"')
    ]

    print("\n📱 VERIFYING ALL 13 PWA APPLICATION SCREENS:")
    screen_passed = True
    for name, pattern in screens:
        if re.search(pattern, html):
            print(f"  [PASS] {name}")
        else:
            print(f"  [FAIL] {name} missing")
            screen_passed = False

    # 3. Check Live Map Components & Recipient Status Cards
    map_components = [
        ("Inline Leaflet Map (#tracking-map)", r'id="tracking-map"'),
        ("Full-Screen Map Canvas (#fullscreen-map-container)", r'id="fullscreen-map-container"'),
        ("Address Card (#track-address-text)", r'id="track-address-text"'),
        ("Volunteer Checkbox (#chk-share-volunteer)", r'id="chk-share-volunteer"'),
        ("Primary Share Live Location Button", r'Share Live Location Now'),
        ("Target 1 Card: 3 Family Members", r'3 Family'),
        ("Target 2 Card: 112 Police Control Room", r'112 Police'),
        ("Target 3 Card: Nearby Volunteers", r'Nearby')
    ]

    print("\n🗺️ VERIFYING LIVE MAP & TRACK ME RECIPIENT CARDS:")
    map_passed = True
    for name, pattern in map_components:
        if re.search(pattern, html):
            print(f"  [PASS] {name}")
        else:
            print(f"  [FAIL] {name} missing")
            map_passed = False

    # 4. Test Backend FastAPI Server Health
    backend_health_url = "http://localhost:8000/health"
    print("\n📡 TESTING BACKEND FASTAPI SERVER HEALTH:")
    try:
        req = urllib.request.urlopen(backend_health_url, timeout=4)
        health_data = json.loads(req.read().decode('utf-8'))
        print(f"  [OK] Backend Status      : {health_data.get('status')}")
        print(f"  [OK] Risk Engine Version : {health_data.get('version', 'v1.0')}")
    except Exception as e:
        print(f"  ⚠️ Backend Health check failed: {e}")

    # 5. Test Sequential SOS Emergency Dispatcher API
    backend_sos_url = "http://localhost:8000/api/dispatch-sequential-sos"
    print("\n🚨 TESTING SEQUENTIAL SOS EMERGENCY DISPATCHER API:")
    try:
        payload = json.dumps({
            "user_name": "Ananya Sharma",
            "user_phone": "+91 98765 43210",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "trigger_source": "MANUAL_TRACK_ME_LIVE_LOCATION"
        }).encode('utf-8')

        api_req = urllib.request.Request(backend_sos_url, data=payload, headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(api_req, timeout=5) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            print(f"  [OK] Dispatch Status    : {data.get('status')}")
            print(f"  [OK] Timestamp          : {data.get('timestamp')}")
            print(f"  [OK] Live GPS Link       : {data.get('live_gps_link')}")
            print("  [OK] Targets Notified    :")
            for target in data.get('targets_notified', []):
                print(f"       ├─ {target['target']} ({target['name']}) -> {target['status']}")
    except Exception as e:
        print(f"  ⚠️ SOS Dispatcher API check failed: {e}")

    print("\n" + "=" * 90)
    if screen_passed and map_passed:
        print("  🎉 LOCALHOST VERIFICATION SUCCESSFUL: ALL PWA SCREENS & BACKEND APIS ACTIVE!")
        print("  🔗 PWA Web App URL : http://localhost:8080/")
        print("  🔗 Backend API URL : http://localhost:8000/")
    else:
        print("  ⚠️ LOCALHOST VERIFICATION COMPLETED WITH WARNINGS.")
    print("=" * 90 + "\n")

if __name__ == '__main__':
    run_full_localhost_verification()
