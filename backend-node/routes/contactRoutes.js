import { Router } from "express";
import Contact from "../models/Contact.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

/** GET /api/contacts — return all contacts for authenticated user */
router.get("/", verifyToken, async (req, res) => {
  try {
    res.json(await Contact.find({ userId: req.userId }).sort({ priority: 1 }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/contacts — add a new emergency contact */
router.post("/", verifyToken, async (req, res) => {
  try {
    const { name, phone, priority } = req.body;
    if (!name || !phone) return res.status(400).json({ error: "name and phone required." });
    const contact = await Contact.create({ userId: req.userId, name, phone, priority: priority || 1 });
    res.status(201).json(contact);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/** DELETE /api/contacts/:id */
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const result = await Contact.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!result) return res.status(404).json({ error: "Contact not found." });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
