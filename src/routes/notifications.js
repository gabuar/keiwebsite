const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  if (req.role === "admin") return res.json([]);

  const user = await User.findById(req.userId).select("dismissedNotifications");
  if (!user) return res.status(401).json({ error: "Not signed in" });

  const notifications = await Notification.find({
    _id: { $nin: user.dismissedNotifications },
    visibleAt: { $lte: new Date() },
  }).sort({ createdAt: -1 });
  res.json(notifications);
});

router.post("/:id/dismiss", async (req, res) => {
  if (req.role === "admin") return res.status(403).json({ error: "Viewers only" });
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.sendStatus(400);

  const notificationExists = await Notification.exists({ _id: req.params.id });
  if (!notificationExists) return res.sendStatus(404);

  const user = await User.findByIdAndUpdate(
    req.userId,
    { $addToSet: { dismissedNotifications: req.params.id } },
    { returnDocument: "after" }
  );
  if (!user) return res.status(401).json({ error: "Not signed in" });

  res.json({ message: "Notification dismissed" });
});

module.exports = router;
