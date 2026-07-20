const express = require("express");
const User = require("../models/User");

const router = express.Router();

router.get("/login", (req, res) => {
  if (req.session.user) return res.redirect("/admin");
  res.render("admin/login", { title: "Sign in — Admin", error: null });
});

router.post("/login", async (req, res, next) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";
    const user = await User.findOne({ email });
    if (!user || !(await user.verifyPassword(password))) {
      return res.status(401).render("admin/login", {
        title: "Sign in — Admin",
        error: "Invalid email or password.",
      });
    }
    req.session.user = user.toSession();
    res.redirect(user.role === "admin" ? "/admin" : "/");
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.redirect("/login");
  });
});

module.exports = router;
