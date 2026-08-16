# ShieldHer: Intelligent Women’s Safety and Emergency Alert System using Machine Learning

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-brightgreen.svg)](web/index.html)

ShieldHer is an intelligent, multi-layered women’s safety and emergency alert system powered by real-time machine learning inference, automated distress audio/keyword detection, live motion analysis, risk score computation, and instant SOS dispatching.

---

## 🌟 Key Features

- **PWA & Web Application**: Progressive Web App interface with offline capabilities, background SOS trigger, live location tracking, and real-time dashboard.
- **AI Audio & Distress Detection**: Real-time microphone stream analysis using TF.js in-browser & Python backend models to detect screams, keywords ("help", "save me"), and distress acoustics.
- **Live Motion Detection**: Accelerometer & gyroscope sensor fusion model for identifying sudden falls, violent shaking, or physical distress patterns.
- **Dynamic Geo-Risk & Hotspot Analysis**: Machine Learning model (DBSCAN + Random Forest) evaluating location risk based on historical spatial-temporal dataset and surroundings.
- **Multimodal Master Fusion Model**: Integrates audio, motion, and geospatial risk scores into a unified emergency probability index.
- **Instant Emergency SOS Dispatch**: Automatic SMS/WhatsApp alerts, emergency contact notifications, real-time location sharing, and emergency hotline integration.
- **Offline & Low Connectivity Support**: Local ML model execution on client PWA for zero-latency offline detection.

---

## 🛠️ System Architecture & Stack

### Frontend / Web PWA
- **Technologies**: HTML5, CSS3, Modern JavaScript (ES6+), Web APIs (Geolocation, Web Audio API, Web Workers, DeviceMotion)
- **Client ML**: TensorFlow.js (in-browser TFJS models for audio/keyword classification)

### Backend Services
- **Python ML Services (Flask & FastAPI)**: Audio scream classifier, distress keyword NLP model, motion classifier, geo-hotspot DBSCAN model, master fusion engine.
- **Node.js Gateway**: Real-time emergency WebSocket signaling, notification service, user management, and MongoDB integration.

### Machine Learning Stack
- **Frameworks**: Scikit-Learn, TensorFlow / Keras, NumPy, Pandas, Joblib
- **Model Storage**: Trained `.pkl` and `.json` / `.bin` model artifacts included for immediate inference.

---

## 🚀 Getting Started & Setup

### Prerequisites
- **Node.js** (v18 or higher)
- **Python** (v3.9 or higher)
- **MongoDB** (Local instance or MongoDB Atlas)

### 1. Repository Setup
```bash
git clone https://github.com/<your-username>/ShieldHer.git
cd ShieldHer
```

### 2. PWA / Web Frontend Setup
```bash
# Run using any static HTTP server or Vite
npx serve web
# Or open web/index.html directly in a modern web browser supporting PWA features.
```

### 3. Python ML & Analytics Backend Setup
```bash
# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r backend/config/requirements.txt

# Run Python Backend API
python backend/api/app.py
```

### 4. Node.js Emergency Gateway Setup
```bash
cd backend-node
npm install
npm start
```

---

## ⚠️ Important Note

> **Academic & Research Implementation Notice**:
> ShieldHer is developed as an academic and research prototype showcasing machine learning application in personal safety systems. Emergency services integration should be configured with test recipient numbers or verified gateways prior to field deployment.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
