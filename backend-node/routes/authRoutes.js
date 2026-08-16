import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "sheildher_dev_secret_change_in_prod";
const JWT_EXPIRES = "7d";

/**
 * POST /api/auth/register
 * Creates a new user account with hashed password.
 */
router.post("/register", async (req, res) => {
  try {
    const { name, phone, email, password, bloodGroup } = req.body;
    if (!phone || !password) {
      return res.status(400).json({ error: "Phone and password are required." });
    }

    const existing = await User.findOne({ phone });
    if (existing) return res.status(409).json({ error: "Phone already registered." });

    const hashedPwd = await bcrypt.hash(password, 12);
    const user = await User.create({
      name, phone, email, bloodGroup,
      passwordHash: hashedPwd,
    });

    const token = jwt.sign({ userId: user._id, phone: user.phone }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
    res.status(201).json({ token, userId: user._id, name: user.name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/auth/login
 * Returns a signed JWT on valid credentials.
 */
router.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;
    const user = await User.findOne({ phone }).select("+passwordHash");
    if (!user) return res.status(401).json({ error: "Invalid credentials." });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "Invalid credentials." });

    const token = jwt.sign({ userId: user._id, phone: user.phone }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
    res.json({ token, userId: user._id, name: user.name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/auth/me — returns authenticated user profile
 */
router.get("/me", verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-passwordHash");
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
