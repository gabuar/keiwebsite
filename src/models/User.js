const mongoose = require("mongoose");

module.exports = mongoose.model("User", new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["admin", "viewer"], default: "viewer" },
  dismissedNotifications: [{ type: mongoose.Schema.Types.ObjectId, ref: "Notification" }],
}, { timestamps: true }));