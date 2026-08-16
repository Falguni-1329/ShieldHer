import { Router } from "express";
import Location from "../models/Location.js";
import { verifyToken } from "../middleware/auth.js";
import { io } from "../server.js";

const router = Router();

/**
 * POST /api/location/update
 * Updates the user's live GPS position.
 * Broadcasts to all subscribers via WebSocket.
 */
router.post("/update", verifyToken, async (req, res) => {
  try {
    const { lat, lng, accuracy, eventId } = req.body;
    if (!lat || !lng) return res.status(400).json({ error: "lat and lng required." });

    const loc = await Location.findOneAndUpdate(
      { userId: req.userId },
      { userId: req.userId, lat, lng, accuracy: accuracy || 0, eventId: eventId || null, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    // Broadcast live location to all watchers
    io.emit(`location:${req.userId}`, { lat, lng, accuracy, eventId, timestamp: loc.updatedAt });

    res.json({ ok: true, lat, lng });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/location/:userId — get current live location for a user
 */
router.get("/:userId", verifyToken, async (req, res) => {
  try {
    const loc = await Location.findOne({ userId: req.params.userId });
    if (!loc) return res.status(404).json({ error: "No location on record." });
    res.json(loc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/location — clears user's live location when SOS ends
 */
router.delete("/", verifyToken, async (req, res) => {
  try {
    await Location.deleteOne({ userId: req.userId });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
