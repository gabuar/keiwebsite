const mongoose = require("mongoose");

module.exports = mongoose.model("Notification", new mongoose.Schema({
  section: {
    type: String,
    enum: ["home", "gallery", "letters", "favorites", "music"],
    required: true,
  },
  action: {
    type: String,
    enum: ["added", "updated", "removed"],
    required: true,
  },
  title: { type: String, required: true, trim: true },
  visibleAt: { type: Date, default: Date.now },
}, { timestamps: true }));
