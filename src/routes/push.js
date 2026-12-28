const crypto = require("node:crypto");
const express = require("express");
const PushSubscription = require("../models/PushSubscription");
const { requireAuth } = require("../middleware/auth");
const {
  dispatchDuePushNotifications,
  isPushConfigured,
} = require("../utils/pushNotifications");

const router = express.Router();

function requireCronSecret(req, res, next) {
  const expected = process.env.PUSH_CRON_SECRET;
  const supplied = req.get("authorization") || "";
  const expectedHeader = expected ? `Bearer ${expected}` : "";
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expectedHeader);

  if (!expected || suppliedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    return res.sendStatus(401);
  }
  next();
}

router.post("/check-scheduled", requireCronSecret, async (req, res) => {
  if (!isPushConfigured()) {
    return res.status(503).json({ error: "Web Push is not configured." });
  }
  const result = await dispatchDuePushNotifications();
  res.status(result.failed ? 502 : 200).json(result);
});

router.use(requireAuth);

router.get("/public-key", (req, res) => {
  if (req.role !== "viewer") return res.status(403).json({ error: "Viewers only" });
  if (!isPushConfigured()) {
    return res.status(503).json({ error: "Web Push is not configured." });
  }
  res.json({ publicKey: process.env.PUSH_VAPID_PUBLIC_KEY });
});

router.post("/subscriptions", async (req, res) => {
  if (req.role !== "viewer") return res.status(403).json({ error: "Viewers only" });
  const { endpoint, keys, expirationTime } = req.body || {};
  if (typeof endpoint !== "string" || endpoint.length > 4096 ||
      !keys || typeof keys.p256dh !== "string" || typeof keys.auth !== "string") {
    return res.status(400).json({ error: "The push subscription is invalid." });
  }

  let parsedEndpoint;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    return res.status(400).json({ error: "A valid push endpoint is required." });
  }
  const allowedPushHost = parsedEndpoint.hostname === "fcm.googleapis.com" ||
    parsedEndpoint.hostname === "web.push.apple.com" ||
    parsedEndpoint.hostname.endsWith(".push.services.mozilla.com");
  if (parsedEndpoint.protocol !== "https:" || !allowedPushHost ||
      parsedEndpoint.username || parsedEndpoint.password) {
    return res.status(400).json({ error: "The push subscription is invalid." });
  }

  await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      $set: {
        user: req.userId,
        endpoint,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        expirationTime: Number.isFinite(expirationTime) ? expirationTime : null,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  res.status(201).json({ message: "Push notifications enabled" });
});

router.delete("/subscriptions", async (req, res) => {
  if (req.role !== "viewer") return res.status(403).json({ error: "Viewers only" });
  const { endpoint } = req.body || {};
  if (typeof endpoint !== "string") {
    return res.status(400).json({ error: "A push endpoint is required." });
  }
  await PushSubscription.deleteOne({ user: req.userId, endpoint });
  res.json({ message: "Push notifications disabled" });
});

module.exports = router;
