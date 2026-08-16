import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import rateLimit from "express-rate-limit";

// Routes
import sosRoutes      from "./routes/sosRoutes.js";
import contactRoutes  from "./routes/contactRoutes.js";
import userRoutes     from "./routes/userRoutes.js";
import authRoutes     from "./routes/authRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import detectionRoutes from "./routes/detectionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";

dotenv.config();

const app        = express();
const httpServer = createServer(app);

// ── WebSocket (Socket.IO) — real-time live location + SOS events ──────────────
export const io = new SocketIOServer(httpServer, {
  cors: { origin: process.env.CORS_ORIGIN || "*", methods: ["GET", "POST"] },
  pingTimeout: 60000,
});

io.on("connection", (socket) => {
  console.log(`[WS] Client connected: ${socket.id}`);

  // Client joins their personal room so server can push targeted events
  socket.on("join", ({ userId }) => {
    if (userId) {
      socket.join(`user:${userId}`);
      console.log(`[WS] ${socket.id} joined room user:${userId}`);
    }
  });

  socket.on("disconnect", () => {
    console.log(`[WS] Client disconnected: ${socket.id}`);
  });
});

// ── Middleware ────────────────────────────────────────────────────────────────
const corsOrigin = process.env.CORS_ORIGIN || "*";
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: "5mb" }));

// Rate limiting: 100 req/15min per IP globally; 10 req/5min on auth routes
const globalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
const authLimiter   = rateLimit({ windowMs:  5 * 60 * 1000, max: 10, message: { error: "Too many requests" } });
app.use(globalLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth",      authLimiter,   authRoutes);
app.use("/api/sos",                      sosRoutes);
app.use("/api/contacts",                 contactRoutes);
app.use("/api/users",                    userRoutes);
app.use("/api/location",                 locationRoutes);
app.use("/api/detection",               detectionRoutes);
app.use("/api/chat",                    chatRoutes);

app.get("/health", (_req, res) => res.json({
  status: "ok",
  database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  uptime: process.uptime()
}));

// 404 fallback
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));

// ── Database ──────────────────────────────────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/sheildher";

mongoose.connect(MONGODB_URI)
  .then(() => console.log(`✅ MongoDB Connected → ${MONGODB_URI}`))
  .catch((err) => {
    console.error("❌ MongoDB Connection Error:", err.message);
    process.exit(1);
  });

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => console.log(`🚀 SheildHer API + WebSocket running on http://localhost:${PORT}`));
