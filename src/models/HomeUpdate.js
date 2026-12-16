const mongoose = require("mongoose");

module.exports = mongoose.model("HomeUpdate", new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true, trim: true },
}, { timestamps: true }));
