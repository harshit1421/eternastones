const express = require("express");
const User = require("../models/User");

const router = express.Router();

function listView(res, extra) {
  return User.find().sort({ createdAt: 1 }).lean().then((users) =>
    res.render("admin/users", Object.assign({ title: "Users — Admin", users, error: null, saved: null }, extra))
  );
}

router.get("/", async (req, res, next) => {
  try {
    await listView(res, { saved: req.query.saved || null });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const name = (req.body.name || "").trim();
    const role = req.body.role === "admin" ? "admin" : "user";
    const password = req.body.password || "";

    if (!email || password.length < 6) {
      res.status(400);
      return listView(res, { error: "Email and a password of at least 6 characters are required." });
    }
    if (await User.findOne({ email })) {
      res.status(400);
      return listView(res, { error: "A user with that email already exists." });
    }

    const user = new User({ email, name, role });
    await user.setPassword(password);
    await user.save();
    res.redirect("/admin/users?saved=" + encodeURIComponent(email));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/delete", async (req, res, next) => {
  try {
    if (req.session.user && req.session.user.id === req.params.id) {
      return res.redirect("/admin/users");
    }
    await User.deleteOne({ _id: req.params.id });
    res.redirect("/admin/users");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
