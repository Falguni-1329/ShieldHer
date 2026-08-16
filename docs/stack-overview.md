# SheildHer — Stack Overview

| Layer | Tech | Responsibility |
|---|---|---|
| Frontend | HTML/CSS/JS + React (Vite) | UI, SOS button, dashboard, risk map |
| Backend (ML) | Python Flask | /risk-score, /scream-check, /motion-check |
| Backend (App data) | Node.js + Express | Users, contacts, SOS event CRUD -> MongoDB |
| Database | MongoDB (Mongoose) | Persistent app data |
| Realtime sync | Firebase Firestore | Live SOS location broadcast to dashboard |
| Push/relay | Firebase Cloud Functions | Server-side SMS/push relay on SOS trigger |

Flow: React -> Flask (ML) + Node/Express (CRUD -> MongoDB) -> Node writes live location to Firestore -> Cloud Function fires SMS/push -> dashboard listens to Firestore realtime.
