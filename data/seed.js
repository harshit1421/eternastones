const fs = require("fs");
const path = require("path");
const User = require("../models/User");
const Product = require("../models/Product");
const Setting = require("../models/Setting");

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, file), "utf8"));
  } catch {
    return fallback;
  }
}

async function seedAdmin(email, password) {
  if (!email || !password) return;
  const normalized = email.toLowerCase().trim();
  if (await User.findOne({ email: normalized })) return;
  const user = new User({ email: normalized, name: "Administrator", role: "admin" });
  await user.setPassword(password);
  await user.save();
  console.log("Seeded admin user:", normalized);
}

async function seedProducts() {
  if ((await Product.estimatedDocumentCount()) > 0) return;
  const products = readJSON("products.json", []);
  if (Array.isArray(products) && products.length) {
    await Product.insertMany(products);
    console.log("Seeded products:", products.length);
  }
}

async function seedSettings() {
  if (await Setting.findOne()) return;
  const settings = readJSON("settings.json", { banner: "/images/hero-banner-3.jpg" });
  await Setting.create(settings);
  console.log("Seeded settings");
}

module.exports = { seedAdmin, seedProducts, seedSettings };
