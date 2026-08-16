"""
SheildHer PWA Registration Page Verification Script

Verifies:
1. Local HTTP server response on http://localhost:3000/
2. HTML structure of #screen-register
3. Input field IDs, dropdowns, contact cards, permission switches, and terms checkboxes.
"""

import sys
import urllib.request
import re

if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

def verify_registration_page():
    print("=" * 80)
    print("  📋 SHEILDHER PWA REGISTRATION PAGE VERIFICATION")
    print("=" * 80 + "\n")

    url = "http://localhost:3000/"
    try:
        response = urllib.request.urlopen(url)
        html = response.read().decode('utf-8')
        print(f"✅ Local PWA Server Status: 200 OK ({len(html):,} bytes loaded)\n")
    except Exception as e:
        print(f"❌ Failed to connect to local PWA server: {e}")
        sys.exit(1)

    required_fields = [
        ('Full Name Field (#reg-name)', r'id="reg-name"'),
        ('Email Address Field (#reg-email)', r'id="reg-email"'),
        ('Mobile Phone Field (#reg-phone)', r'id="reg-phone"'),
        ('Residential Address Field (#reg-address)', r'id="reg-address"'),
        ('Date of Birth Picker (#reg-dob)', r'id="reg-dob"'),
        ('Gender Dropdown (#reg-gender)', r'id="reg-gender"'),
        ('Password Input (#reg-pass)', r'id="reg-pass"'),
        ('Confirm Password Input (#reg-cpass)', r'id="reg-cpass"'),
        ('Blood Group Dropdown (#reg-blood)', r'id="reg-blood"'),
        ('Medical Conditions Dropdown (#reg-med)', r'id="reg-med"'),
        ('Medical Conditions Other Area (#reg-med-other)', r'id="reg-med-other"'),
        ('Allergies Dropdown (#reg-allergies)', r'id="reg-allergies"'),
        ('Allergies Other Area (#reg-allergies-other)', r'id="reg-allergies-other"'),
        ('Emergency Contact 1 Card', r'Emergency Contact 1'),
        ('Emergency Contact 2 Card', r'Emergency Contact 2'),
        ('Emergency Contact 3 Card', r'Emergency Contact 3'),
        ('Location Permission [Auto-ON]', r'id="perm-loc"'),
        ('Microphone Permission [Auto-ON]', r'id="perm-mic"'),
        ('Camera Permission [Auto-ON]', r'id="perm-cam"'),
        ('Terms & Conditions Checkbox', r'id="chk-terms"'),
        ('Privacy Policy Checkbox', r'id="chk-privacy"'),
        ('Form Submit Function', r'submitFullRegistrationForm\(\)')
    ]

    all_passed = True
    for label, pattern in required_fields:
        match = re.search(pattern, html)
        if match:
            print(f"   ✅ {label:<40} : PRESENT")
        else:
            print(f"   ❌ {label:<40} : MISSING")
            all_passed = False

    print("\n" + "=" * 80)
    if all_passed:
        print("  🎉 ALL REGISTRATION PAGE COMPONENTS & PERMISSIONS VERIFIED SUCCESSFULLY!")
    else:
        print("  ⚠️ REGISTRATION PAGE VERIFICATION ISSUES DETECTED")
    print("=" * 80 + "\n")

if __name__ == '__main__':
    verify_registration_page()
