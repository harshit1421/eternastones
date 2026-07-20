const Product = require("../models/Product");
const Setting = require("../models/Setting");
const Image = require("../models/Image");

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function uniqueSlug(base) {
  let slug = base || "product";
  let n = 2;
  while (await Product.exists({ slug })) slug = `${base}-${n++}`;
  return slug;
}

async function removeImages(urls) {
  const ids = (urls || [])
    .filter((u) => typeof u === "string" && u.startsWith("/img/"))
    .map((u) => u.slice(5));
  if (ids.length) await Image.deleteMany({ _id: { $in: ids } });
}

function getProducts() {
  return Product.find().sort({ createdAt: 1 }).lean();
}

function getProduct(slug) {
  return Product.findOne({ slug }).lean();
}

async function addProduct(data) {
  data.slug = await uniqueSlug(slugify(data.slug || data.name));
  const doc = await Product.create(data);
  return doc.toObject();
}

async function updateProduct(slug, updates) {
  const existing = await Product.findOne({ slug }).lean();
  if (!existing) return null;
  const removed = (existing.images || []).filter((u) => !(updates.images || []).includes(u));
  const doc = await Product.findOneAndUpdate({ slug }, { $set: updates }, { new: true }).lean();
  await removeImages(removed);
  return doc;
}

async function deleteProduct(slug) {
  const doc = await Product.findOneAndDelete({ slug });
  if (!doc) return false;
  await removeImages(doc.images);
  return true;
}

async function getSettings() {
  const settings = await Setting.findOne().lean();
  return settings || { banner: "/images/hero-banner-3.jpg" };
}

function saveSettings(updates) {
  return Setting.findOneAndUpdate({}, { $set: updates }, { new: true, upsert: true }).lean();
}

module.exports = {
  getProducts,
  getProduct,
  addProduct,
  updateProduct,
  deleteProduct,
  getSettings,
  saveSettings,
};
