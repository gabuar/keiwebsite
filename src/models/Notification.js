const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  section: {
    type: String,
    enum: ["home", "gallery", "letters", "favorites", "music", "xtra-special"],
    required: true,
  },
  action: {
    type: String,
    enum: ["added", "updated", "removed"],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  visibleAt: { type: Date, default: Date.now },
  pushStatus: {
    type: String,
    enum: ["pending", "processing", "sent"],
    default: "pending",
  },
  pushClaimedAt: Date,
  pushSentAt: Date,
  pushAttempts: { type: Number, default: 0 },
}, { timestamps: true });

notificationSchema.index({ pushStatus: 1, visibleAt: 1, pushClaimedAt: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
