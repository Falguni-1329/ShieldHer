import { Router } from "express";
import SosEvent from "../models/SosEvent.js";
import { verifyToken } from "../middleware/auth.js";
import { io } from "../server.js";
import admin from "firebase-admin";

const router = Router();

/**
 * POST /api/sos
 * Creates a new SOS event. Broadcasts real-time via WebSocket to all contacts.
 * Sends FCM push notification to registered contact devices.
 */
router.post("/", verifyToken, async (req, res) => {
  try {
    const { reason, lat, lng, audioUrl, contactTokens } = req.body;
    const event = await SosEvent.create({
      userId: req.userId,
      reason: reason || "manual",
      status: "dispatched",
      lat, lng,
      audioUrl: audioUrl || null,
    });

    // ── WebSocket real-time push to user's own room ─────────────────────────
    io.to(`user:${req.userId}`).emit("sos:new", {
      eventId: event._id,
      reason, lat, lng,
      timestamp: event.createdAt,
    });

    // ── FCM push notification to contact devices ──────────────────────────────
    if (contactTokens && Array.isArray(contactTokens) && contactTokens.length > 0) {
      const message = {
        notification: {
          title: "🚨 SheildHer EMERGENCY",
          body: `Emergency alert triggered. Live location shared. Reason: ${reason}`,
        },
        data: { eventId: String(event._id), lat: String(lat), lng: String(lng), type: "SOS" },
        tokens: contactTokens,
      };
      try {
        const fcmRes = await admin.messaging().sendEachForMulticast(message);
        console.log(`FCM sent: ${fcmRes.successCount} success, ${fcmRes.failureCount} failed`);
      } catch (fcmErr) {
        console.warn("FCM send error:", fcmErr.message);
      }
    }

    res.status(201).json(event);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/sos/:userId — fetch SOS event history for a user
 */
router.get("/:userId", verifyToken, async (req, res) => {
  try {
    if (req.userId !== req.params.userId) {
      return res.status(403).json({ error: "Access denied." });
    }
    const events = await SosEvent.find({ userId: req.params.userId })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * PATCH /api/sos/:eventId/cancel
 */
router.patch("/:eventId/cancel", verifyToken, async (req, res) => {
  try {
    const event = await SosEvent.findOneAndUpdate(
      { _id: req.params.eventId, userId: req.userId },
      { status: "cancelled" },
      { new: true }
    );
    if (!event) return res.status(404).json({ error: "Event not found." });

    io.to(`user:${req.userId}`).emit("sos:cancelled", { eventId: event._id });
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
