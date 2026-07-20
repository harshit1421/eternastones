const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    cat: { type: String, default: "stones" },
    purpose: { type: String, default: "" },
    price: { type: Number, default: 0 },
    mrp: { type: Number, default: 0 },
    rating: { type: Number, default: 5 },
    reviews: { type: Number, default: 0 },
    tag: { type: String, default: "" },
    type: { type: String, default: "band" },
    texture: { type: String, default: "" },
    link: { type: String, default: "" },
    desc: { type: String, default: "" },
    palette: { type: [String], default: [] },
    highlights: { type: [String], default: [] },
    specs: { type: [mongoose.Schema.Types.Mixed], default: [] },
    images: { type: [String], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
