const mongoose = require("mongoose");

module.exports = mongoose.model("Favorite", new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, trim: true },
  price: { type: Number, required: true, min: 0 },
  priceUpdatedAt: { type: Date, default: Date.now },
  imageUrl: { type: String },
  shopeeUrl: { type: String, required: true },
  note: { type: String, trim: true },
}, { timestamps: true }));