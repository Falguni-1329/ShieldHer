import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { registerSW } from "virtual:pwa-register";
import "./styles/global.css";

// Registers the Workbox-generated service worker (see vite.config.js).
// This is what makes SOS-critical screens + cached map tiles work offline.
registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
