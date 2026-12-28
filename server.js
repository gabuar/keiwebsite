require("dotenv").config();
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const connectDB = require("./src/config/db");
const crud = require("./src/routes/content");
const { pageAuth, pageAdmin } = require("./src/middleware/auth");
const Photo = require("./src/models/Photo");
const Letter = require("./src/models/Letter");
const Favorite = require("./src/models/Favorite");
const HomeUpdate = require("./src/models/HomeUpdate");
const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);


const app = express();
app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      mediaSrc: ["'self'", "https:"],
      manifestSrc: ["'self'"],
      workerSrc: ["'self'"],
      frameSrc: ["'self'", "https://open.spotify.com", "https://www.youtube-nocookie.com"],
      upgradeInsecureRequests: null,
    },
  },
}));
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", require("./src/routes/auth"));
app.use("/api/push", require("./src/routes/push"));

app.use("/api/photos/upload", require("./src/routes/upload"));
app.use("/api/photos", crud(Photo, { section: "gallery" }));
app.use("/api/xtra-special", require("./src/routes/xtraSpecial"));
app.use("/api/music", require("./src/routes/music"));
app.use("/api/favorites", crud(Favorite, {
  sort: { category: 1, name: 1 },
  section: "favorites",
}));
app.use("/api/letters", crud(Letter, {
  sort: { publishAt: -1 },
  filter: (req) => (req.role === "admin" ? {} : { publishAt: { $lte: new Date() } }),
  section: "letters",
}));
app.use("/api/home-updates", crud(HomeUpdate, { section: "home" }));
app.use("/api/notifications", require("./src/routes/notifications"));

// Private pages
const page = (file) => (req, res) => res.sendFile(path.join(__dirname, "views", file));
app.get("/", pageAuth, page("home.html"));
app.get("/gallery", pageAuth, page("gallery.html"));
app.get("/letters", pageAuth, page("letters.html"));
app.get("/favorites", pageAuth, page("favorites.html"));
app.get("/music", pageAuth, page("music.html"));
app.get("/xtra-special", pageAuth, page("xtra-special.html"));
app.get("/admin", pageAdmin, page("admin.html"));

// Public files
app.use(express.static(path.join(__dirname, "public")));

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

const PORT = process.env.PORT || 3000;
connectDB()
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error("DB connection failed:", err.message);
    process.exit(1);
  });