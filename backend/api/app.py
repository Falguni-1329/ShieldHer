"""
SheildHer Backend API Server
FastAPI Server delivering Crime Hotspot Risk Predictions, Sensor/Audio ML Inference,
and Automated 3-Target Sequential SOS Dispatcher Engine
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
import asyncio
from typing import List, Dict, Any
from fastapi import FastAPI, Query, HTTPException, status, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Initialize FastAPI App
app = FastAPI(
    title="SheildHer Safety ML & Emergency Dispatch API",
    description="Intelligent Crime Detection, Multi-Modal ML, and Automated 3-Target SOS Dispatcher System",
    version="1.0.0"
)

# Enable CORS for cross-origin phone/tunnel access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------------
# REAL-TIME CROSS-DEVICE CHAT WEBSOCKET MANAGER
# -------------------------------------------------------------------------
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.chat_store: Dict[str, List[Dict[str, Any]]] = {
            "Sneha Patel": [
                { "id": 1, "sender": "Sneha Patel (Victim)", "text": "🚶 Requesting nearby volunteer escort near Metro exit!", "time": "10:45 AM", "isVictim": True, "deleted": False },
                { "id": 2, "sender": "Sneha Patel (Victim)", "text": "Hello", "time": "10:46 AM", "isVictim": True, "deleted": False },
                { "id": 3, "sender": "Sneha Patel (Victim)", "text": "Helo", "time": "11:00 AM", "isVictim": True, "deleted": False },
                { "id": 4, "sender": "Sneha Patel (Victim)", "text": "Wrong input", "time": "11:06 AM", "isVictim": True, "deleted": True },
                { "id": 5, "sender": "✓ Priya (Volunteer Guardian)", "text": "⚡ I am 2 mins away in a red scooter!", "time": "11:19 AM", "isVictim": False, "deleted": False },
                { "id": 6, "sender": "✓ Priya (Volunteer Guardian)", "text": "Hello", "time": "11:19 AM", "isVictim": False, "deleted": False }
            ],
            "Meera Joshi": [
                { "id": 1, "sender": "Meera Joshi (Victim)", "text": "Cab driver changed route to an unlit shortcut. Please monitor my route!", "time": "10:30 AM", "isVictim": True, "deleted": False },
                { "id": 2, "sender": "✓ Priya (Volunteer Guardian)", "text": "⚡ I have alerted nearby patrol and monitoring your live GPS.", "time": "10:32 AM", "isVictim": False, "deleted": False }
            ]
        }

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        await websocket.send_json({"type": "INIT_CHAT_STORE", "store": self.chat_store})

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, data: dict):
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_json(data)
            except Exception:
                disconnected.append(connection)
        for conn in disconnected:
            self.disconnect(conn)

chat_manager = ConnectionManager()

class ChatMessageModel(BaseModel):
    victimName: str = Field(..., example="Sneha Patel")
    sender: str = Field(..., example="✓ Priya (Volunteer Guardian)")
    text: str = Field(..., example="I am 2 mins away!")
    isVictim: bool = False

class ChatDeleteModel(BaseModel):
    victimName: str = Field(..., example="Sneha Patel")
    msgId: int = Field(...)

@app.get("/api/chat/messages")
def get_chat_messages(victimName: str = "Sneha Patel"):
    return {
        "status": "success",
        "victimName": victimName,
        "messages": chat_manager.chat_store.get(victimName, []),
        "full_store": chat_manager.chat_store
    }

@app.post("/api/chat/send")
async def send_chat_message(payload: ChatMessageModel):
    room = payload.victimName
    if room not in chat_manager.chat_store:
        chat_manager.chat_store[room] = []
    
    import datetime
    now_str = datetime.datetime.now().strftime("%I:%M %p")
    
    msg_obj = {
        "id": int(datetime.datetime.now().timestamp() * 1000),
        "sender": payload.sender,
        "text": payload.text,
        "time": now_str,
        "isVictim": payload.isVictim,
        "deleted": False
    }
    chat_manager.chat_store[room].append(msg_obj)
    
    broadcast_payload = {
        "type": "NEW_MESSAGE",
        "victimName": room,
        "message": msg_obj,
        "full_store": chat_manager.chat_store
    }
    await chat_manager.broadcast(broadcast_payload)
    return {"status": "success", "message": msg_obj}

@app.post("/api/chat/delete")
async def delete_chat_message(payload: ChatDeleteModel):
    room = payload.victimName
    messages = chat_manager.chat_store.get(room, [])
    found = False
    for m in messages:
        if m["id"] == payload.msgId:
            m["deleted"] = True
            found = True
            break
    
    if found:
        broadcast_payload = {
            "type": "DELETE_MESSAGE",
            "victimName": room,
            "msgId": payload.msgId,
            "full_store": chat_manager.chat_store
        }
        await chat_manager.broadcast(broadcast_payload)
        return {"status": "success", "msgId": payload.msgId}
    raise HTTPException(status_code=404, detail="Message not found")

@app.websocket("/ws/chat")
async def websocket_chat_endpoint(websocket: WebSocket):
    await chat_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")
            if event_type == "SEND_MESSAGE":
                room = data.get("victimName", "Sneha Patel")
                if room not in chat_manager.chat_store:
                    chat_manager.chat_store[room] = []
                
                import datetime
                now_str = datetime.datetime.now().strftime("%I:%M %p")
                msg_obj = {
                    "id": int(datetime.datetime.now().timestamp() * 1000),
                    "sender": data.get("sender"),
                    "text": data.get("text"),
                    "time": now_str,
                    "isVictim": data.get("isVictim", False),
                    "deleted": False
                }
                chat_manager.chat_store[room].append(msg_obj)
                await chat_manager.broadcast({
                    "type": "NEW_MESSAGE",
                    "victimName": room,
                    "message": msg_obj,
                    "full_store": chat_manager.chat_store
                })
            elif event_type == "DELETE_MESSAGE":
                room = data.get("victimName", "Sneha Patel")
                msg_id = data.get("msgId")
                messages = chat_manager.chat_store.get(room, [])
                for m in messages:
                    if m["id"] == msg_id:
                        m["deleted"] = True
                        break
                await chat_manager.broadcast({
                    "type": "DELETE_MESSAGE",
                    "victimName": room,
                    "msgId": msg_id,
                    "full_store": chat_manager.chat_store
                })
    except WebSocketDisconnect:
        chat_manager.disconnect(websocket)
    except Exception as e:
        chat_manager.disconnect(websocket)

# -------------------------------------------------------------------------
# LOAD TRAINED MODEL ARTIFACTS
# -------------------------------------------------------------------------
HOTSPOT_MODEL_PATH = 'backend/risk_model/hotspot_model.pkl'
SCREAM_MODEL_PATH = 'backend/audio_model/scream_model.pkl'
MOTION_MODEL_PATH = 'backend/motion_model/motion_model.pkl'
FUSION_MODEL_PATH = 'backend/fusion_model/master_fusion_model.pkl'

hotspot_artifact = None
scream_artifact = None
motion_artifact = None
fusion_artifact = None

try:
    if os.path.exists(HOTSPOT_MODEL_PATH):
        hotspot_artifact = joblib.load(HOTSPOT_MODEL_PATH)
        print("[OK] Successfully loaded Crime Hotspot Risk Model")
except Exception as e:
    print(f"Warning: Failed to load Hotspot model: {e}")

try:
    if os.path.exists(SCREAM_MODEL_PATH):
        scream_artifact = joblib.load(SCREAM_MODEL_PATH)
        print("[OK] Successfully loaded Scream Classifier Model")
except Exception as e:
    print(f"Warning: Failed to load Scream model: {e}")

try:
    if os.path.exists(MOTION_MODEL_PATH):
        motion_artifact = joblib.load(MOTION_MODEL_PATH)
        print("[OK] Successfully loaded Motion Anomaly Model")
except Exception as e:
    print(f"Warning: Failed to load Motion model: {e}")

try:
    if os.path.exists(FUSION_MODEL_PATH):
        fusion_artifact = joblib.load(FUSION_MODEL_PATH)
        print("[OK] Successfully loaded 10-Parameter Master Fusion Model")
except Exception as e:
    print(f"Warning: Failed to load Master Fusion model: {e}")


# Initialize Sequential SOS Dispatcher Engine
from backend.api.sequential_sos_dispatcher import SequentialSosDispatcher
sos_dispatcher = SequentialSosDispatcher()


# -------------------------------------------------------------------------
# REQUEST & RESPONSE SCHEMAS
# -------------------------------------------------------------------------
class SequentialSosRequest(BaseModel):
    user_name: str = Field("Ananya Sharma", description="User Full Name")
    user_phone: str = Field("+91 98765 43210", description="User Phone Number")
    latitude: float = Field(18.5204, description="Latitude Coordinate")
    longitude: float = Field(73.8567, description="Longitude Coordinate")
    trigger_source: str = Field("MANUAL_SOS_BUTTON", description="MANUAL_SOS_BUTTON, SHAKE_SOS, or AUTOMATIC_SCREAM_AI_DETECTION")
    audio_evidence_file: str = Field(None, description="Optional path to encrypted audio evidence file")

class MasterFusionPredictRequest(BaseModel):
    param_1_voice_scream_score: float = Field(0.0, ge=0.0, le=1.0, description="Module 1: Voice scream score (0.0-1.0)")
    param_2_shake_frequency_hz: float = Field(0.0, ge=0.0, le=10.0, description="Module 2: Shake frequency in Hz")
    param_3_motion_anomaly_score: float = Field(0.0, ge=0.0, le=1.0, description="Module 3: Panic motion anomaly score (0.0-1.0)")
    param_4_volume_button_presses: int = Field(0, ge=0, le=10, description="Module 4: Volume button repeat presses")
    param_5_crime_hotspot_risk_score: float = Field(0.0, ge=0.0, le=1.0, description="Module 5: Spatial crime hotspot risk score (0.0-1.0)")
    param_6_gps_accuracy_meters: float = Field(10.0, ge=0.0, description="Module 6: GPS accuracy in meters")
    param_7_audio_evidence_active: int = Field(0, ge=0, le=1, description="Module 7: Audio evidence recording active (0 or 1)")
    param_8_battery_level_pct: float = Field(100.0, ge=0.0, le=100.0, description="Module 8: Battery level percentage")
    param_9_safe_timer_expired: int = Field(0, ge=0, le=1, description="Module 9: Safe check-in timer expired (0 or 1)")
    param_10_route_deviation_distance_m: float = Field(0.0, ge=0.0, description="Module 10: Off-route deviation distance in meters")

class AudioPredictRequest(BaseModel):
    pitch_hz: float = Field(..., example=450.0, description="Audio pitch frequency in Hz")
    energy_level: float = Field(..., example=0.85, description="Audio signal energy level")
    zero_crossing_rate: float = Field(0.05, example=0.08, description="Zero Crossing Rate (0.0-1.0)")
    duration_sec: float = Field(2.0, example=2.5, description="Clip duration in seconds")
    mfcc_mean: float = Field(0.0, example=12.5, description="Mean MFCC coefficient")

class MotionPredictRequest(BaseModel):
    accel_magnitude: float = Field(..., example=25.4, description="Accelerometer magnitude vector in m/s^2")
    gyro_magnitude: float = Field(0.0, example=3.2, description="Gyroscope rotation magnitude in rad/s")
    shake_frequency_hz: float = Field(0.0, example=4.5, description="Shake frequency in Hz")
    step_rate_hz: float = Field(0.0, example=2.1, description="Step frequency in Hz")

class RiskScoreResponse(BaseModel):
    latitude: float
    longitude: float
    risk_level: str
    risk_score: float
    is_hotspot: bool
    safety_recommendation: str


# -------------------------------------------------------------------------
# API ENDPOINTS
# -------------------------------------------------------------------------
@app.get("/", tags=["Health Check"])
@app.get("/health", tags=["Health Check"])
def health_check():
    return {
        "status": "online",
        "service": "SheildHer Machine Learning & SOS Dispatcher API",
        "models": {
            "master_10_parameter_fusion_model": fusion_artifact is not None,
            "crime_hotspot_model": hotspot_artifact is not None,
            "scream_classifier_model": scream_artifact is not None,
            "motion_anomaly_model": motion_artifact is not None
        }
    }


@app.post("/api/dispatch-sequential-sos", tags=["SOS Dispatcher Engine"])
def dispatch_sequential_sos(req: SequentialSosRequest):
    result = sos_dispatcher.dispatch_emergency_sos(
        user_name=req.user_name,
        user_phone=req.user_phone,
        lat=req.latitude,
        lng=req.longitude,
        trigger_source=req.trigger_source,
        audio_evidence_file=req.audio_evidence_file
    )
    return result


@app.post("/api/predict-master-fusion", tags=["Master Fusion ML"])
def predict_master_10_parameter_fusion(req: MasterFusionPredictRequest):
    if not fusion_artifact:
        trigger = (
            req.param_1_voice_scream_score >= 0.7 or
            req.param_2_shake_frequency_hz >= 3.5 or
            req.param_3_motion_anomaly_score >= 0.75 or
            req.param_4_volume_button_presses >= 3 or
            req.param_9_safe_timer_expired == 1 or
            req.param_10_route_deviation_distance_m >= 500.0
        )
        return {"trigger_emergency_sos": bool(trigger), "master_danger_score": 0.95 if trigger else 0.05}

    try:
        model = fusion_artifact['model']
        scaler = fusion_artifact['scaler']
        thresh = fusion_artifact.get('decision_threshold', 0.35)

        input_vector = [
            req.param_1_voice_scream_score,
            req.param_2_shake_frequency_hz,
            req.param_3_motion_anomaly_score,
            req.param_4_volume_button_presses,
            req.param_5_crime_hotspot_risk_score,
            req.param_6_gps_accuracy_meters,
            req.param_7_audio_evidence_active,
            req.param_8_battery_level_pct,
            req.param_9_safe_timer_expired,
            req.param_10_route_deviation_distance_m
        ]

        input_scaled = scaler.transform([input_vector])
        probs = model.predict_proba(input_scaled)[0]
        danger_score = float(probs[1]) if len(probs) > 1 else float(probs[0])
        trigger_sos = danger_score >= thresh

        # If emergency triggered, execute 3-target sequential dispatch automatically
        dispatch_res = None
        if trigger_sos:
            dispatch_res = sos_dispatcher.dispatch_emergency_sos(
                user_name="Ananya Sharma",
                trigger_source="AUTOMATIC_10_PARAMETER_AI_FUSION",
                lat=18.5204,
                lng=73.8567
            )

        return {
            "trigger_emergency_sos": bool(trigger_sos),
            "master_danger_score": round(danger_score, 4),
            "decision_threshold": thresh,
            "system_action": "DISPATCH_EMERGENCY_SOS (Auto Call + SMS + Live Location)" if trigger_sos else "MONITOR_SAFE_STATE",
            "dispatch_results": dispatch_res
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Master fusion error: {str(e)}")


@app.get("/api/risk-score", response_model=RiskScoreResponse, tags=["Crime Analytics"])
def get_crime_risk_score(
    lat: float = Query(..., ge=6.0, le=37.5, description="Latitude coordinate in India"),
    lng: float = Query(..., ge=68.0, le=97.5, description="Longitude coordinate in India"),
    time_of_day: str = Query("Evening", description="Morning, Afternoon, Evening, Night"),
    crime_type: str = Query("Sexual Harassment", description="Category of crime")
):
    if not hotspot_artifact:
        base_score = 0.65 if time_of_day.lower() in ['night', 'evening'] else 0.35
        return RiskScoreResponse(
            latitude=lat,
            longitude=lng,
            risk_level="High" if base_score > 0.6 else ("Medium" if base_score > 0.3 else "Low"),
            risk_score=base_score,
            is_hotspot=base_score > 0.5,
            safety_recommendation="Exercise elevated caution during evening hours."
        )

    try:
        model = hotspot_artifact['model']
        scaler = hotspot_artifact['scaler']
        le_time = hotspot_artifact['le_time']
        le_crime = hotspot_artifact['le_crime']
        le_target = hotspot_artifact['le_target']

        time_enc = le_time.transform([time_of_day])[0] if time_of_day in le_time.classes_ else 0
        crime_enc = le_crime.transform([crime_type])[0] if crime_type in le_crime.classes_ else 0
        
        rep_cases = 15.0
        crime_rate = 0.05
        cluster_id = 0

        input_data = np.array([[lat, lng, time_enc, crime_enc, rep_cases, crime_rate, cluster_id]])
        input_scaled = scaler.transform(input_data)

        probs = model.predict_proba(input_scaled)[0]
        pred_class_idx = np.argmax(probs)
        risk_level = le_target.classes_[pred_class_idx]
        
        high_idx = list(le_target.classes_).index('High') if 'High' in le_target.classes_ else 0
        med_idx = list(le_target.classes_).index('Medium') if 'Medium' in le_target.classes_ else 0
        risk_score = float(probs[high_idx] * 1.0 + probs[med_idx] * 0.5)

        is_hotspot = risk_level in ['High', 'Medium'] or risk_score > 0.5
        
        recommendation = "Zone safe. Standard safety awareness." if risk_level == 'Low' else (
            "Elevated crime reports in this area. Stay alert." if risk_level == 'Medium' else
            "CRITICAL: High-risk hotspot detected. Keep emergency SOS accessible!"
        )

        return RiskScoreResponse(
            latitude=lat,
            longitude=lng,
            risk_level=risk_level,
            risk_score=round(risk_score, 3),
            is_hotspot=is_hotspot,
            safety_recommendation=recommendation
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Risk scoring error: {str(e)}")


@app.post("/api/predict-audio", tags=["Audio ML"])
def predict_audio_distress(req: AudioPredictRequest):
    if not scream_artifact:
        is_distress = req.pitch_hz > 350.0 and req.energy_level > 0.6
        return {"is_distress": is_distress, "distress_score": 0.88 if is_distress else 0.12}

    try:
        model = scream_artifact['model']
        scaler = scream_artifact['scaler']
        le_target = scream_artifact['le_target']
        thresh = scream_artifact.get('decision_threshold', 0.35)

        feat_vals = [req.pitch_hz, req.energy_level, req.zero_crossing_rate, req.duration_sec, req.mfcc_mean, req.energy_level * 0.9]
        input_data = np.array([feat_vals[:len(scream_artifact['feature_names'])]])
        input_scaled = scaler.transform(input_data)

        probs = model.predict_proba(input_scaled)[0]
        distress_idx = list(le_target.classes_).index('Distress') if 'Distress' in le_target.classes_ else 0
        distress_score = float(probs[distress_idx])
        is_distress = distress_score >= thresh

        # Automatic SOS dispatch if scream detected
        dispatch_res = None
        if is_distress:
            dispatch_res = sos_dispatcher.dispatch_emergency_sos(
                user_name="Ananya Sharma",
                trigger_source="AUTOMATIC_SCREAM_AI_DETECTION",
                lat=18.5204,
                lng=73.8567
            )

        return {
            "is_distress": bool(is_distress),
            "distress_score": round(distress_score, 4),
            "decision_threshold": thresh,
            "detected_pattern": "Scream/Voice Distress Detected" if is_distress else "Normal Ambient Audio",
            "dispatch_results": dispatch_res
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audio inference error: {str(e)}")


@app.post("/api/predict-motion", tags=["Motion ML"])
def predict_motion_anomaly(req: MotionPredictRequest):
    if not motion_artifact:
        is_emergency = req.accel_magnitude > 20.0 or req.shake_frequency_hz > 3.0
        return {"is_emergency_motion": is_emergency, "motion_score": 0.92 if is_emergency else 0.08}

    try:
        model = motion_artifact['model']
        scaler = motion_artifact['scaler']
        le_target = motion_artifact['le_target']
        thresh = motion_artifact.get('decision_threshold', 0.40)

        feature_names = motion_artifact['feature_names']
        feat_dict = {
            'Accel_Magnitude': req.accel_magnitude,
            'Magnitude': req.accel_magnitude,
            'accel_mag': req.accel_magnitude,
            'accel_mean': req.accel_magnitude * 0.8,
            'accel_std': req.accel_magnitude * 0.3,
            'accel_max': req.accel_magnitude * 1.5,
            'accel_min': 0.0,
            'Gyro_Magnitude': req.gyro_magnitude,
            'Shake_Frequency_Hz': req.shake_frequency_hz,
            'Step_Rate_Hz': req.step_rate_hz,
            'Accel_X': req.accel_magnitude * 0.5,
            'Accel_Y': req.accel_magnitude * 0.5,
            'Accel_Z': req.accel_magnitude * 0.7
        }

        input_row = [feat_dict.get(f, 0.0) for f in feature_names]
        input_scaled = scaler.transform([input_row])

        probs = model.predict_proba(input_scaled)[0]
        emerg_idx = list(le_target.classes_).index('Emergency_Motion') if 'Emergency_Motion' in le_target.classes_ else 0
        motion_score = float(probs[emerg_idx])
        is_emergency = motion_score >= thresh

        dispatch_res = None
        if is_emergency:
            dispatch_res = sos_dispatcher.dispatch_emergency_sos(
                user_name="Ananya Sharma",
                trigger_source="SHAKE_PANIC_MOTION_DETECTION",
                lat=18.5204,
                lng=73.8567
            )

        return {
            "is_emergency_motion": bool(is_emergency),
            "motion_score": round(motion_score, 4),
            "decision_threshold": thresh,
            "motion_type": "Forceful Shake / Fall / Panic Movement" if is_emergency else "Normal Activity (Walking/Sitting)",
            "dispatch_results": dispatch_res
        }
    except Exception as e:
        return {"is_emergency_motion": False, "error": str(e)}

class ChatRequest(BaseModel):
    user_message: str = Field(..., description="User chat query")
    conversation_history: list = Field(default=[], description="List of previous chat messages")

SHEILDHER_SYSTEM_PROMPT = """
You are SheildHer AI Assistant, an in-app safety companion inside the SheildHer women's safety application.
Filter every response through: "Does this make the user safer, calmer, or better informed right now?"
- Detect language: English, Hindi (Devanagari/Hinglish), Gujarati (Gujarati script/Romanized).
- Reply in the same language/script.
- Tier 1 Active Emergency: 1-3 short directive sentences. Surface 112 Police, 181 Women, Fake Call. No disclaimers.
- Tier 2 Anxious: Validate feeling, give specific practical guidance (Cab Safety, Share Location, Fake Call).
- Tier 3 Informational: Clear guidance on Women's Rights (Zero FIR, POSH), Cab Safety, and First-Aid (with 108/112 redirects).
"""

def generate_human_like_safety_response(query: str, history: list = None) -> str:
    q = query.strip().lower()
    
    # Script & Language Detection
    import re
    is_devanagari = bool(re.search(r'[\u0900-\u097F]', query))
    is_gujarati = bool(re.search(r'[\u0A80-\u0AFF]', query))
    is_hinglish = not is_devanagari and not is_gujarati and bool(
        re.search(r'\b(bachao|madad|peecha|kar|raha|rahi|hai|kahan|ghar|chahiye|bol|ja|sakti|hoon|hai|kisi|bheed)\b', q)
    )
    is_guj_roman = not is_devanagari and not is_gujarati and bool(
        re.search(r'\b(bachavo|maari|madad|karo|paachal|aave|che|tamne|su|che)\b', q)
    )

    # 🔴 TIER 1 — ACTIVE EMERGENCY
    if any(k in q for k in ["sos", "help", "bachao", "bachavo", "following", "peecha", "paachal", "stalk", "hit me", "trapped", "danger", "khatra", "attack", "chased", "behind me"]):
        if is_devanagari:
            return "मैं आपके साथ हूँ। अगर खतरा है तो अभी <strong>112 Police</strong> या <strong>181 Women Helpline</strong> पर कॉल करें। क्या आप किसी सुरक्षित और भीड़-भाड़ वाली जगह जा सकती हैं?"
        elif is_gujarati or is_guj_roman:
            return "હું તમારી સાથે જ છું. જો જોખમ હોય તો તરત જ <strong>112 Police</strong> અથવા <strong>181 Women Helpline</strong> ડાયલ કરો. શું તમે સુરક્ષિત અને ભીડવાળી જગ્યાએ જઈ શકો છો?"
        elif is_hinglish:
            return "Main yahin hoon tumhare saath. Agar khatra hai toh abhi <strong>112 Police</strong> ya <strong>181 Women Helpline</strong> dabao. Kya tum kisi bheed-bhaad wali jagah ja sakti ho?"
        else:
            return "I'm right here with you. Tap <strong>112 Police</strong> or <strong>181 Women Helpline</strong> above if you're in danger. Can you move to a well-lit, public area right now?"

    # 🟡 TIER 2 — ANXIOUS / PRECAUTIONARY
    if any(k in q for k in ["fake call", "fake phone", "exit"]):
        return "📞 <strong>Fake Call Activated!</strong><br>Your phone will ring in 5 seconds with a realistic incoming call screen so you have a discreet excuse to step away."

    if any(k in q for k in ["cab", "taxi", "driver", "auto", "uber", "ola", "route"]):
        if is_devanagari or is_hinglish:
            return "🚕 <strong>कैब और ऑटो सुरक्षा चेकलॉन्ग:</strong><br>1. <strong>लाइव लोकेशन शेयर करें:</strong> अपने परिवार या दोस्तों के साथ GPS शेयर करें।<br>2. <strong>ड्राइवर से कहें:</strong> <em>'मेरी फैमिली मेरी राइड लाइव ट्रैक कर रही है।'</em><br>3. <strong>Fake Call:</strong> असहज महसूस हो तो ऊपर <strong>Fake Call</strong> बटन दबाएं।<br>4. <strong>Emergency:</strong> रूट बदलने पर तुरंत <strong>112</strong> डायल करें।"
        return "🚕 <strong>CAB & TRIP SAFETY CHECKLIST:</strong><br>1. <strong>Share Live Location:</strong> Send trip link to family contacts.<br>2. <strong>Speak Out Loud:</strong> Tell the driver: <em>'My family is tracking my live GPS location.'</em><br>3. <strong>Exit Strategy:</strong> Tap <strong>Fake Call</strong> at top if you feel uncomfortable.<br>4. <strong>Immediate Danger:</strong> Dial <strong>112 Police</strong> if driver refuses to stop."

    if any(k in q for k in ["panic", "scared", "anxious", "fear", "uneasy"]):
        return "🧘‍♀️ <strong>CALMING & SAFETY GROUNDING:</strong><br>I hear you. Take a slow, deep breath in... and out.<br>• Share your live location with a trusted contact.<br>• Move toward a well-lit store or public space.<br>• Need a quick excuse? Tap <strong>Fake Call</strong> at the top."

    # 🟢 TIER 3 — INFORMATIONAL
    if any(k in q for k in ["right", "zero fir", "posh", "legal", "police law"]) or "fir" in q.split():
        return "⚖️ <strong>WOMEN'S LEGAL RIGHTS (India Context):</strong><br>• <strong>Zero FIR (Sec 154 BNS/CrPC):</strong> Any police station MUST register your complaint immediately regardless of jurisdiction.<br>• <strong>POSH Act:</strong> Protection against workplace sexual harassment.<br>• <strong>Free Legal Aid:</strong> Women have the right to free legal representation.<br><br><em>Note: This is general info — call the 181 Women Helpline for specific case guidance.</em>"

    if any(k in q for k in ["medical", "first aid", "first-aid", "injury", "bleeding"]):
        return "🏥 <strong>BASIC FIRST-AID GUIDANCE:</strong><br>1. <strong>Bleeding:</strong> Apply firm, direct pressure on the wound with a clean cloth.<br>2. <strong>Fainting:</strong> Lay flat, elevate legs slightly, keep airway clear.<br><br>🚨 <strong>Important:</strong> For severe injuries, immediately call <strong>108 Ambulance</strong> or <strong>112 Police</strong> to reach a medical facility."

    # General Conversational Reply
    if is_devanagari:
        return "मैं आपकी शील्डहर AI सुरक्षा साथी हूँ। आप मुझसे रास्ता, कैब सुरक्षा, या कानूनी अधिकारों के बारे में पूछ सकती हैं। क्या आप अभी सुरक्षित हैं?"
    elif is_hinglish:
        return "Main aapki SheildHer AI Safety Companion hoon. Aap mujhse cab safety, legal rights, ya location sharing ke baare mein pooch sakti hain. Kya aap abhi safe hain?"
    else:
        return "I am your SheildHer AI Safety Companion. I am right here with you. How can I assist you right now? If you are in immediate danger, please tap <strong>112 Police</strong> above."


@app.post("/api/chat", tags=["AI Safety Assistant"])
def ai_safety_chat(req: ChatRequest):
    user_msg = req.user_message.strip()
    if not user_msg:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or os.getenv("OPENAI_API_KEY")
    if api_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-1.5-flash', system_instruction=SHEILDHER_SYSTEM_PROMPT)
            response = model.generate_content(user_msg)
            if response and response.text:
                return {"response": response.text.strip(), "source": "gemini_llm"}
        except Exception as e:
            print(f"LLM API Notice: {e}")

    reply = generate_human_like_safety_response(user_msg, req.conversation_history)
    return {"response": reply, "source": "sheildher_nlp_engine"}


if __name__ == '__main__':
    import uvicorn
    uvicorn.run("backend.api.app:app", host="0.0.0.0", port=8000, reload=True)

