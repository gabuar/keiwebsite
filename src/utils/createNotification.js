const Notification = require("../models/Notification");

module.exports = function createNotification(section, action, title, visibleAt) {
  return Notification.create({
    section,
    action,
    title: title || "Untitled update",
    visibleAt,
  });
};
