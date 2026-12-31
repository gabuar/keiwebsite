const mongoose = require("mongoose");

const assetSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  type: { type: String, enum: ["image", "video"], required: true },
}, { _id: false });

const xtraSpecialSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  title: { type: String, default: "A little something for you", maxlength: 120 },
  body: { type: String, default: "", maxlength: 20000 },
  visibleAt: { type: Date, default: Date.now },
  media: { type: [assetSchema], default: [] },
  drawing: { type: assetSchema, default: null },
}, { timestamps: true });

module.exports = mongoose.model("XtraSpecial", xtraSpecialSchema);
