const mongoose = require("mongoose");

module.exports = mongoose.model("Music", new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  artist: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: "" },
  sourceType: {
    type: String,
    enum: ["upload", "audio", "embed"],
    default: "upload",
    required: true,
  },
  audioUrl: {
    type: String,
    required: function () { return this.sourceType !== "embed"; },
  },
  embedUrl: {
    type: String,
    required: function () { return this.sourceType === "embed"; },
  },
  sourceUrl: { type: String },
  publicId: {
    type: String,
    required: function () { return this.sourceType === "upload"; },
  },
}, { timestamps: true }));
