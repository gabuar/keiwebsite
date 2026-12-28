const Notification = require("../models/Notification");
const PushSubscription = require("../models/PushSubscription");
const User = require("../models/User");

const claimTimeoutMs = 10 * 60 * 1000;

function isPushConfigured() {
  return Boolean(
    process.env.PUSH_VAPID_PUBLIC_KEY &&
    process.env.PUSH_VAPID_PRIVATE_KEY &&
    process.env.PUSH_VAPID_SUBJECT
  );
}

async function configureWebPush() {
  if (!isPushConfigured()) {
    throw new Error("Web Push is not configured. Set the PUSH_VAPID_* environment variables.");
  }
  const webpush = await import("web-push");
  webpush.setVapidDetails(
    process.env.PUSH_VAPID_SUBJECT,
    process.env.PUSH_VAPID_PUBLIC_KEY,
    process.env.PUSH_VAPID_PRIVATE_KEY
  );
  return webpush;
}

function sectionPath(section) {
  const paths = {
    home: "/",
    gallery: "/gallery",
    letters: "/letters",
    favorites: "/favorites",
    music: "/music",
    "xtra-special": "/xtra-special",
  };
  return paths[section] || "/";
}

function sectionName(section) {
  const names = {
    home: "Home",
    gallery: "Gallery",
    letters: "Letters",
    favorites: "Favorites",
    music: "Music",
    "xtra-special": "Xtra Special",
  };
  return names[section] || "KeiGlow";
}

async function dispatchPushNotification(notificationId) {
  const webpush = await configureWebPush();
  const now = new Date();
  const staleClaim = new Date(now.getTime() - claimTimeoutMs);
  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      visibleAt: { $lte: now },
      $or: [
        { pushStatus: "pending" },
        { pushStatus: "processing", pushClaimedAt: { $lt: staleClaim } },
      ],
    },
    {
      $set: { pushStatus: "processing", pushClaimedAt: now },
      $inc: { pushAttempts: 1 },
    },
    { returnDocument: "after" }
  );
  if (!notification) return false;

  try {
    const viewerIds = await User.distinct("_id", { role: "viewer" });
    const subscriptions = await PushSubscription.find({ user: { $in: viewerIds } }).lean();
    const payload = JSON.stringify({
      title: "KeiGlow",
      body: `${notification.action === "added" ? "New in" : notification.action === "updated" ? "Updated in" : "Removed from"} ${sectionName(notification.section)}: ${notification.title}`,
      url: sectionPath(notification.section),
      tag: String(notification._id),
    });

    const results = await Promise.all(subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(subscription, payload);
        return null;
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: subscription._id });
          return null;
        }
        console.error("Web Push delivery failed:", error.statusCode || error.message);
        return error;
      }
    }));

    const failedDeliveries = results.filter(Boolean).length;
    if (failedDeliveries) {
      throw new Error(`Web Push failed for ${failedDeliveries} subscription(s).`);
    }

    await Notification.updateOne(
      { _id: notification._id, pushStatus: "processing" },
      {
        $set: { pushStatus: "sent", pushSentAt: new Date() },
        $unset: { pushClaimedAt: "" },
      }
    );
    return true;
  } catch (error) {
    await Notification.updateOne(
      { _id: notification._id, pushStatus: "processing" },
      { $set: { pushStatus: "pending" }, $unset: { pushClaimedAt: "" } }
    );
    throw error;
  }
}

async function dispatchDuePushNotifications() {
  await configureWebPush();
  const now = new Date();
  const staleClaim = new Date(now.getTime() - claimTimeoutMs);
  const dueNotifications = await Notification.find({
    visibleAt: { $lte: now },
    $or: [
      { pushStatus: "pending" },
      { pushStatus: "processing", pushClaimedAt: { $lt: staleClaim } },
    ],
  }).sort({ visibleAt: 1 }).limit(100).select("_id");

  let sent = 0;
  let failed = 0;
  for (const notification of dueNotifications) {
    try {
      if (await dispatchPushNotification(notification._id)) sent += 1;
    } catch (error) {
      failed += 1;
      console.error("Could not dispatch scheduled Web Push notification:", error.message);
    }
  }
  return { checked: dueNotifications.length, sent, failed };
}

module.exports = {
  dispatchDuePushNotifications,
  dispatchPushNotification,
  isPushConfigured,
};
