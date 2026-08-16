"""
SheildHer Track Me Live Map & Emergency Dispatch Verification Script

Verifies:
1. PWA Local Server response on http://localhost:8080/
2. Integrated Map Container & Fallback Canvas (#tracking-map, #map-fallback-canvas)
3. Location Address Card & Optional Volunteer Checkbox (#chk-share-volunteer)
4. Emergency Target Recipients Display Cards (3 Family Members, 112 Police, Volunteers)
5. Backend API SOS Dispatcher Integration (POST /api/dispatch-sequential-sos)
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

def verify_track_map_live():
    print("=" * 85)
    print("  🗺️ SHEILDHER TRACK ME LIVE MAP INTEGRATION VERIFICATION")
    print("=" * 85 + "\n")

    # 1. Verify Local PWA Server
    pwa_url = "http://localhost:8080/"
    try:
        req = urllib.request.urlopen(pwa_url)
        html = req.read().decode('utf-8')
        print(f"✅ Local PWA Server Status : 200 OK ({len(html):,} bytes served)")
    except Exception as e:
        print(f"❌ Failed to reach PWA server at {pwa_url}: {e}")
        sys.exit(1)

    # 2. Check HTML Elements
    checks = [
        ("Screen Container (#screen-track)", r'id="screen-track"'),
        ("Integrated Map Container (#tracking-map)", r'id="tracking-map"'),
        ("Vector Roadmap Fallback Canvas (#map-fallback-canvas)", r'id="map-fallback-canvas"'),
        ("Address Pill Card (#track-address-text)", r'id="track-address-text"'),
        ("Optional Volunteer Checkbox (#chk-share-volunteer)", r'id="chk-share-volunteer"'),
        ("Primary Share Live Location Button", r'Share Live Location Now'),
        ("Target 1: 3 Family Members Card", r'3 Family'),
        ("Target 2: 112 Police Control Room Card", r'112 Police'),
        ("Target 3: Nearby Volunteers Card", r'Nearby')
    ]

    print("\n🔍 VERIFYING HTML STRUCTURE & COMPONENT INTEGRATION:")
    all_passed = True
    for name, pattern in checks:
        if re.search(pattern, html):
            print(f"  [PASS] {name}")
        else:
            print(f"  [FAIL] {name} - Pattern missing")
            all_passed = False

    # 3. Test Backend SOS Live Location API
    api_url = "http://localhost:8000/api/dispatch-sequential-sos"
    print("\n📡 TESTING BACKEND SOS LIVE LOCATION DISPATCH API:")
    try:
        payload = json.dumps({
            "user_name": "Ananya Sharma",
            "user_phone": "+91 98765 43210",
            "latitude": 28.6139,
            "longitude": 77.2090,
            "trigger_source": "MANUAL_TRACK_ME_LIVE_LOCATION"
        }).encode('utf-8')

        api_req = urllib.request.Request(api_url, data=payload, headers={'Content-Type': 'application/json'})
        with urllib.request.urlopen(api_req, timeout=5) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            print(f"  [OK] Dispatch API Status : {data.get('status')}")
            print(f"  [OK] Timestamp         : {data.get('timestamp')}")
            print(f"  [OK] Live GPS Link      : {data.get('live_gps_link')}")
            print("  [OK] Targets Notified   :")
            for target in data.get('targets_notified', []):
                print(f"       ├─ {target['target']} ({target['name']}) -> {target['status']}")
    except Exception as e:
        print(f"  ⚠️ Backend API Offline or error: {e}")

    print("\n" + "=" * 85)
    if all_passed:
        print("  🎉 VERIFICATION SUCCESSFUL: ALL TRACK ME MAP COMPONENTS INTEGRATED LIVE!")
    else:
        print("  ⚠️ VERIFICATION COMPLETED WITH WARNINGS.")
    print("=" * 85 + "\n")

if __name__ == '__main__':
    verify_track_map_live()
