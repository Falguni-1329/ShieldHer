import { Router } from "express";
import User from "../models/User.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

/** GET /api/users/:id */
router.get("/:id", verifyToken, async (req, res) => {
  try {
    if (req.userId !== req.params.id) return res.status(403).json({ error: "Access denied." });
    const user = await User.findById(req.params.id).select("-passwordHash");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** PATCH /api/users/:id — update FCM token or preferences */
router.patch("/:id", verifyToken, async (req, res) => {
  try {
    if (req.userId !== req.params.id) return res.status(403).json({ error: "Access denied." });
    const allowed = ["name", "bloodGroup", "fcmToken", "preferences", "aiSensitivity"];
    const update  = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    const user    = await User.findByIdAndUpdate(req.params.id, update, { new: true }).select("-passwordHash");
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
