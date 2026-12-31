const { randomUUID } = require("node:crypto");
const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const cloudinary = require("../config/cloudinary");
const XtraSpecial = require("../models/XtraSpecial");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const createNotification = require("../utils/createNotification");

const router = express.Router();
const maxFileSize = 25 * 1024 * 1024;
const allowedTypes = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize, files: 11 },
  fileFilter: (req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new Error("Choose JPG, PNG, WebP, or GIF images, or MP4, MOV, or WebM videos."));
    }
    if (file.fieldname === "drawing" && !file.mimetype.startsWith("image/")) {
      return callback(new Error("The drawing must be an image."));
    }
    callback(null, true);
  },
});

function parseUploads(req, res, next) {
  upload.fields([
    { name: "media", maxCount: 10 },
    { name: "drawing", maxCount: 1 },
  ])(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Each image or video must be 25 MB or smaller." });
    }
    res.status(400).json({ error: error.message });
  });
}

function uploadToCloudinary(file) {
  const type = file.mimetype.startsWith("video/") ? "video" : "image";
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "keiwebsite/xtra-special", resource_type: type },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          type,
        });
      }
    );
    stream.end(file.buffer);
  });
}

async function removeAssets(assets) {
  for (const asset of assets) {
    const result = await cloudinary.uploader.destroy(asset.publicId, {
      resource_type: asset.type,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Could not remove an old Xtra Special media file from storage.");
    }
  }
}

function validAsset(asset, allowVideo = true) {
  return asset &&
    typeof asset.url === "string" &&
    asset.url.startsWith("https://res.cloudinary.com/") &&
    typeof asset.publicId === "string" &&
    asset.publicId.length > 0 &&
    (asset.type === "image" || (allowVideo && asset.type === "video"));
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  const visibilityFilter = req.role === "admin"
    ? {}
    : {
      $or: [
        { visibleAt: { $lte: new Date() } },
        { visibleAt: { $exists: false } },
      ],
    };
  const letters = await XtraSpecial.find(visibilityFilter).sort({ createdAt: -1 }).lean();
  res.json(letters);
});

router.post("/upload", requireAdmin, parseUploads, async (req, res, next) => {
  const mediaFiles = (req.files.media || []);
  const drawingFile = (req.files.drawing || [])[0];
  if (!mediaFiles.length && !drawingFile) {
    return res.status(400).json({ error: "Choose an image, video, or drawing to upload." });
  }

  const uploaded = [];
  try {
    for (const file of mediaFiles) uploaded.push(await uploadToCloudinary(file));
    const drawing = drawingFile ? await uploadToCloudinary(drawingFile) : null;
    res.status(201).json({
      media: uploaded,
      drawing: drawing && { ...drawing, type: "image" },
    });
  } catch (error) {
    try {
      await removeAssets(uploaded);
    } catch (cleanupError) {
      return next(new AggregateError([error, cleanupError], "Upload failed and uploaded files could not be cleaned up."));
    }
    next(error);
  }
});

function validateLetter(req, res, next) {
  const { title, body, media, drawing, visibleAt } = req.body || {};
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
    return res.status(400).json({ error: "Enter a title of 1 to 120 characters." });
  }
  if (typeof body !== "string" || body.length > 20000) {
    return res.status(400).json({ error: "The letter must be 20,000 characters or fewer." });
  }
  if (!Array.isArray(media) || media.length > 10 || !media.every((asset) => validAsset(asset))) {
    return res.status(400).json({ error: "The letter can contain up to 10 valid uploaded media files." });
  }
  if (drawing !== null && !validAsset(drawing, false)) {
    return res.status(400).json({ error: "The drawing must be a valid uploaded image." });
  }

  let scheduledAt = new Date();
  if (visibleAt !== undefined && visibleAt !== null && visibleAt !== "") {
    if (typeof visibleAt !== "string" || Number.isNaN(Date.parse(visibleAt))) {
      return res.status(400).json({ error: "Choose a valid date and time for the letter." });
    }
    scheduledAt = new Date(visibleAt);
  }

  req.letterInput = {
    title: title.trim(),
    body,
    media,
    drawing,
    visibleAt: scheduledAt,
  };
  next();
}

async function notifySavedLetter(page, action) {
  await createNotification("xtra-special", action, page.title, page.visibleAt);
}

router.post("/", requireAdmin, validateLetter, async (req, res) => {
  const page = await XtraSpecial.create({
    ...req.letterInput,
    key: randomUUID(),
  });
  await notifySavedLetter(page, "added");
  res.status(201).json(page);
});

router.put("/", requireAdmin, validateLetter, async (req, res) => {
  const page = await XtraSpecial.findOneAndUpdate(
    { key: "main" },
    { $set: req.letterInput },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await notifySavedLetter(page, "updated");
  res.json(page);
});

router.put("/:id", requireAdmin, validateLetter, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
  const page = await XtraSpecial.findByIdAndUpdate(
    req.params.id,
    { $set: req.letterInput },
    { new: true, runValidators: true }
  );
  if (!page) return res.sendStatus(404);
  await notifySavedLetter(page, "updated");
  res.json(page);
});

module.exports = router;
