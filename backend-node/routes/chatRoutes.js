import express from "express";

const router = express.Router();

let chatStore = {
  "Sneha Patel": [
    { id: 1, sender: "Sneha Patel (Victim)", text: "🚶 Requesting nearby volunteer escort near Metro exit!", time: "10:45 AM", isVictim: true, deleted: false },
    { id: 2, sender: "Sneha Patel (Victim)", text: "Hello", time: "10:46 AM", isVictim: true, deleted: false },
    { id: 3, sender: "Sneha Patel (Victim)", text: "Helo", time: "11:00 AM", isVictim: true, deleted: false },
    { id: 4, sender: "Sneha Patel (Victim)", text: "Wrong input", time: "11:06 AM", isVictim: true, deleted: true },
    { id: 5, sender: "✓ Priya (Volunteer Guardian)", text: "⚡ I am 2 mins away in a red scooter!", time: "11:19 AM", isVictim: false, deleted: false },
    { id: 6, sender: "✓ Priya (Volunteer Guardian)", text: "Hello", time: "11:19 AM", isVictim: false, deleted: false }
  ],
  "Meera Joshi": [
    { id: 1, sender: "Meera Joshi (Victim)", text: "Cab driver changed route to an unlit shortcut. Please monitor my route!", time: "10:30 AM", isVictim: true, deleted: false },
    { id: 2, sender: "✓ Priya (Volunteer Guardian)", text: "⚡ I have alerted nearby patrol and monitoring your live GPS.", time: "10:32 AM", isVictim: false, deleted: false }
  ]
};

// GET /api/chat/messages
router.get("/messages", (req, res) => {
  const victimName = req.query.victimName;
  if (!victimName) {
    return res.json({ full_store: chatStore });
  }
  return res.json({
    victimName,
    messages: chatStore[victimName] || [],
    full_store: chatStore
  });
});

// POST /api/chat/send
router.post("/send", (req, res) => {
  const { victimName, sender, text, isVictim } = req.body;
  if (!victimName || !text) {
    return res.status(400).json({ error: "victimName and text are required" });
  }

  if (!chatStore[victimName]) {
    chatStore[victimName] = [];
  }

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const newMsg = {
    id: Date.now(),
    sender: sender || (isVictim ? `${victimName} (Victim)` : "✓ Priya (Volunteer Guardian)"),
    text,
    time: timeStr,
    isVictim: !!isVictim,
    deleted: false
  };

  chatStore[victimName].push(newMsg);

  return res.json({
    success: true,
    message: newMsg,
    full_store: chatStore
  });
});

// POST /api/chat/delete
router.post("/delete", (req, res) => {
  const { victimName, msgId } = req.body;
  if (!victimName || !msgId) {
    return res.status(400).json({ error: "victimName and msgId are required" });
  }

  const messages = chatStore[victimName];
  if (messages) {
    const target = messages.find(m => m.id === Number(msgId));
    if (target) {
      target.deleted = true;
    }
  }

  return res.json({
    success: true,
    full_store: chatStore
  });
});

export default router;
