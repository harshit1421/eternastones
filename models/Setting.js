const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema(
  {
    banner: { type: String, default: "/images/hero-banner-3.jpg" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Setting", settingSchema);
