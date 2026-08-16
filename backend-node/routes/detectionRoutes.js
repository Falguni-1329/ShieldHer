import { Router } from "express";
import DetectionLog from "../models/DetectionLog.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

/**
 * POST /api/detection/log
 * Accepts AI inference log from Android app (batch or single).
 * Stored for false-positive analysis and model improvement.
 */
router.post("/log", verifyToken, async (req, res) => {
  try {
    const logs = Array.isArray(req.body) ? req.body : [req.body];
    const docs = logs.map(l => ({
      userId:         req.userId,
      source:         l.source || "unknown",
      screamScore:    l.screamScore   ?? 0,
      motionScore:    l.motionScore   ?? 0,
      shakeScore:     l.shakeScore    ?? 0,
      weightedScore:  l.weightedScore ?? 0,
      triggered:      l.triggered     ?? false,
      decisionReason: l.decisionReason || "",
      timestampMs:    l.timestampMs   || Date.now(),
    }));
    await DetectionLog.insertMany(docs);
    res.status(201).json({ saved: docs.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /api/detection/logs?limit=50
 * Returns AI detection log history for the authenticated user.
 */
router.get("/logs", verifyToken, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 200);
    const logs  = await DetectionLog.find({ userId: req.userId })
      .sort({ timestampMs: -1 })
      .limit(limit);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/detection/stats
 * Returns aggregate false-positive/true-positive statistics.
 */
router.get("/stats", verifyToken, async (req, res) => {
  try {
    const total     = await DetectionLog.countDocuments({ userId: req.userId });
    const triggered = await DetectionLog.countDocuments({ userId: req.userId, triggered: true });
    const bySource  = await DetectionLog.aggregate([
      { $match: { userId: req.userId } },
      { $group: { _id: "$source", count: { $sum: 1 }, triggered: { $sum: { $cond: ["$triggered", 1, 0] } } } }
    ]);
    res.json({ total, triggered, falseAlarmRate: total > 0 ? (triggered / total).toFixed(3) : 0, bySource });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
