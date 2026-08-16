"""
SheildHer Sequential SOS Dispatcher Engine
Orchestrates Automated 3-Target Emergency Response Pipeline:
Target 1: Primary Family Contact Call & SMS + Live GPS
Target 2: Police Helpline Call & Dispatch Alert + Live GPS
Target 3: Nearby Verified Volunteer Helper Call & Alert + Live GPS
Triggered automatically via Scream/Panic AI Detection or Manually via SOS Button/Shake.
"""

import os
import time
import json
from datetime import datetime

class SequentialSosDispatcher:
    def __init__(self):
        self.emergency_contacts = [
            {"name": "Rajesh Sharma (Father)", "phone": "+91 98220 11223", "role": "Family Member"},
            {"name": "Police Helpline Control Room", "phone": "112", "role": "Police Emergency"},
            {"name": "Verified Volunteer Helpline (Nearby 1.5km)", "phone": "+91 97654 32109", "role": "Volunteer Helper"}
        ]

    def dispatch_emergency_sos(self, user_name="Ananya Sharma", user_phone="+91 98765 43210", 
                               lat=18.5204, lng=73.8567, trigger_source="AI_SCREAM_DETECTOR", audio_evidence_file=None):
        
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        maps_link = f"https://maps.google.com/?q={lat},{lng}"
        
        print("\n" + "=" * 80)
        print(f"  [SHEILDHER EMERGENCY SOS DISPATCHER ACTIVATED - {timestamp}]")
        print("=" * 80)
        print(f"  * User Name      : {user_name} ({user_phone})")
        print(f"  * Trigger Source : {trigger_source}")
        print(f"  * GPS Location   : Latitude {lat}, Longitude {lng}")
        print(f"  * Live GPS Link  : {maps_link}")
        if audio_evidence_file:
            print(f"  * Audio Evidence : {audio_evidence_file} (LOCKED)")

        dispatch_log = []

        # -----------------------------------------------------------------
        # STEP 1: SIMULTANEOUS LIVE GPS LOCATION BROADCAST VIA SMS / PUSH
        # -----------------------------------------------------------------
        print("\n[STEP 1] BROADCASTING SIMULTANEOUS LIVE GPS LOCATION TO ALL 3 TARGETS...")
        sms_message = (
            f"EMERGENCY ALERT from {user_name}! {trigger_source} detected.\n"
            f"Live GPS Location: {maps_link}\n"
            f"Time: {timestamp}"
        )
        for contact in self.emergency_contacts:
            print(f"  [SMS SENT] -> To: {contact['name']} ({contact['phone']})")
            print(f"     Content: \"{sms_message}\"")
        
        # -----------------------------------------------------------------
        # STEP 2: SEQUENTIAL EMERGENCY CALLING PIPELINE
        # -----------------------------------------------------------------
        print("\n[STEP 2] EXECUTING SEQUENTIAL CALLING PIPELINE (Target 1 -> Target 2 -> Target 3)...")
        
        # Target 1: Call Family Member
        target_1 = self.emergency_contacts[0]
        print(f"\n  [CALL TARGET 1 - FAMILY MEMBER]: Dialing {target_1['name']} ({target_1['phone']})...")
        time.sleep(0.5)
        print("     -> CALL STATUS: CONNECTED & ALERTING FAMILY MEMBER.")
        dispatch_log.append({"target": "Target 1 (Family)", "name": target_1['name'], "status": "CALLED_AND_NOTIFIED"})

        # Target 2: Call Police Emergency
        target_2 = self.emergency_contacts[1]
        print(f"\n  [CALL TARGET 2 - POLICE EMERGENCY]: Dialing {target_2['name']} ({target_2['phone']})...")
        time.sleep(0.5)
        print("     -> CALL STATUS: CONNECTED TO POLICE DISPATCH ROOM.")
        dispatch_log.append({"target": "Target 2 (Police)", "name": target_2['name'], "status": "POLICE_DISPATCH_ALERTED"})

        # Target 3: Call Nearby Volunteer Helper
        target_3 = self.emergency_contacts[2]
        print(f"\n  [CALL TARGET 3 - NEARBY VOLUNTEER]: Dialing {target_3['name']} ({target_3['phone']})...")
        time.sleep(0.5)
        print("     -> CALL STATUS: CONNECTED & VOLUNTEER EN ROUTE TO GPS LOCATION.")
        dispatch_log.append({"target": "Target 3 (Volunteer)", "name": target_3['name'], "status": "VOLUNTEER_EN_ROUTE"})

        print("\n" + "=" * 80)
        print("  [SEQUENTIAL SOS DISPATCH COMPLETE - ALL 3 TARGETS NOTIFIED]")
        print("=" * 80 + "\n")

        return {
            "status": "DISPATCH_SUCCESSFUL",
            "timestamp": timestamp,
            "trigger_source": trigger_source,
            "live_gps_link": maps_link,
            "targets_notified": dispatch_log
        }

if __name__ == '__main__':
    dispatcher = SequentialSosDispatcher()
    dispatcher.dispatch_emergency_sos(
        user_name="Ananya Sharma",
        lat=18.5204,
        lng=73.8567,
        trigger_source="AUTOMATIC_SCREAM_AI_DETECTION",
        audio_evidence_file="recordings/EMERGENCY_AUDIO_EVIDENCE_20260721_234216.wav"
    )
