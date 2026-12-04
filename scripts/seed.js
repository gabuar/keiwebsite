require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

(async () => {
  const [email, password, role = "viewer"] = process.argv.slice(2);
  if (!email || !password) {
    console.log("Usage: node scripts/seed.js <email> <password> [admin|viewer]");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  await User.create({ email, passwordHash: await bcrypt.hash(password, 12), role });
  console.log(`Created ${role}: ${email}`);
  process.exit(0);
})();