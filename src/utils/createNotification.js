const Notification = require("../models/Notification");
const { dispatchPushNotification, isPushConfigured } = require("./pushNotifications");

module.exports = async function createNotification(section, action, title, visibleAt) {
  const notification = await Notification.create({
    section,
    action,
    title: title || "Untitled update",
    visibleAt,
  });

  if (isPushConfigured() && notification.visibleAt <= new Date()) {
    dispatchPushNotification(notification._id).catch((error) => {
      console.error("Could not dispatch Web Push notification:", error.message);
    });
  }
  return notification;
};
