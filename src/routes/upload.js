const express = require("express");
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const Photo = require("../models/Photo");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const createNotification = require("../utils/createNotification");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, and WebP images are allowed"));
    }

    cb(null, true);
  }
});

router.post(
  "/",
  requireAuth,
  requireAdmin,
  upload.single("image"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image uploaded" });
      }

      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "keiwebsite/photos" },
          (error, result) => {
            if (error) return reject(error);
            resolve(result);
          }
        );

        stream.end(req.file.buffer);
      });

      const photo = await Photo.create({
        title: req.body.title,
        caption: req.body.caption,
        imageUrl: result.secure_url,
        publicId: result.public_id
      });
      await createNotification("gallery", "added", photo.title);

      res.status(201).json({
        message: "Photo uploaded successfully",
        photo
      });

    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
