const mongoose = require("mongoose");

module.exports = mongoose.model("Letter", new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  publishAt: { type: Date, default: Date.now },
}, { timestamps: true }));