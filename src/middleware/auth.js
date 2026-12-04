const jwt = require("jsonwebtoken");

function readToken(req) {
  try { return jwt.verify(req.cookies.token, process.env.JWT_SECRET); }
  catch { return null; }
}

exports.requireAuth = (req, res, next) => {
  const data = readToken(req);
  if (!data) return res.status(401).json({ error: "Not signed in" });
  req.userId = data.id;
  req.role = data.role;
  next();
};

exports.pageAuth = (req, res, next) => {
  if (!readToken(req)) return res.redirect("/login.html");
  next();
};

exports.requireAdmin = (req, res, next) => {
  if (req.role !== "admin") return res.status(403).json({ error: "Admins only" });
  next();
};
// For pages: only admins get in, everyone else is sent away
exports.pageAdmin = (req, res, next) => {
  const data = readToken(req);
  if (!data) return res.redirect("/login.html");
  if (data.role !== "admin") return res.redirect("/");
  next();
};