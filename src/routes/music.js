const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const cloudinary = require("../config/cloudinary");
const Music = require("../models/Music");
const getLinkedSource = require("../utils/musicSource");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const createNotification = require("../utils/createNotification");

const router = express.Router();
const maxAudioSize = 30 * 1024 * 1024;
const allowedAudioTypes = new Set([
  "audio/aac",
  "audio/flac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-flac",
  "audio/x-m4a",
  "audio/x-wav",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxAudioSize },
  fileFilter: (req, file, callback) => {
    if (!allowedAudioTypes.has(file.mimetype)) {
      return callback(new Error("Choose an MP3, M4A, AAC, OGG, WAV, WebM, or FLAC audio file."));
    }
    callback(null, true);
  },
});

function parseAudio(req, res, next) {
  upload.single("audio")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Audio files must be 30 MB or smaller." });
    }
    res.status(400).json({ error: error.message });
  });
}

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "keiwebsite/music", resource_type: "video" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(file.buffer);
  });
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  res.json(await Music.find().sort({ createdAt: -1 }));
});

router.post("/", requireAdmin, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const artist = String(req.body.artist || "").trim();
  const description = String(req.body.description || "").trim();
  const sourceUrl = String(req.body.sourceUrl || "").trim();
  if (!title || !artist || !sourceUrl) {
    return res.status(400).json({ error: "Song title, artist, and music link are required." });
  }

  let source;
  try {
    source = getLinkedSource(sourceUrl);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  const track = await Music.create({ title, artist, description, sourceUrl, ...source });
  await createNotification("music", "added", track.title);
  res.status(201).json(track);
});

router.post("/upload", requireAdmin, parseAudio, async (req, res, next) => {
  const title = String(req.body.title || "").trim();
  const artist = String(req.body.artist || "").trim();
  const description = String(req.body.description || "").trim();
  if (!title || !artist) {
    return res.status(400).json({ error: "Song title and artist are required." });
  }
  if (!req.file) {
    return res.status(400).json({ error: "Choose an audio file to upload." });
  }

  let uploaded;
  let track;
  try {
    uploaded = await uploadToCloudinary(req.file);
    track = await Music.create({
      title,
      artist,
      description,
      sourceType: "upload",
      audioUrl: uploaded.secure_url,
      publicId: uploaded.public_id,
    });
  } catch (error) {
    if (uploaded && uploaded.public_id) {
      try {
        await cloudinary.uploader.destroy(uploaded.public_id, { resource_type: "video" });
      } catch (cleanupError) {
        return next(new AggregateError([error, cleanupError], "Could not save the track or clean up its uploaded audio."));
      }
    }
    return next(error);
  }

  await createNotification("music", "added", track.title);
  res.status(201).json(track);
});

router.put("/:id", requireAdmin, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.sendStatus(400);

  const track = await Music.findByIdAndUpdate(req.params.id, {
    title: req.body.title,
    artist: req.body.artist,
    description: req.body.description,
  }, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!track) return res.sendStatus(404);
  await createNotification("music", "updated", track.title);
  res.json(track);
});

router.delete("/:id", requireAdmin, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.sendStatus(400);

  const track = await Music.findById(req.params.id);
  if (!track) return res.sendStatus(404);

  if (track.publicId) {
    const result = await cloudinary.uploader.destroy(track.publicId, { resource_type: "video" });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Could not delete the audio file from storage.");
    }
  }

  await track.deleteOne();
  await createNotification("music", "removed", track.title);
  res.json({ message: "Deleted" });
});

module.exports = router;
