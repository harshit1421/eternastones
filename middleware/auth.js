function loadUser(req, res, next) {
  res.locals.currentUser = req.session.user || null;
  next();
}

function requireAuth(req, res, next) {
  if (req.session.user) return next();
  return res.redirect("/login");
}

function requireRole(...roles) {
  return (req, res, next) => {
    const user = req.session.user;
    if (!user) return res.redirect("/login");
    if (!roles.includes(user.role)) {
      return res.status(403).render("403", { title: "Forbidden" });
    }
    return next();
  };
}

module.exports = { loadUser, requireAuth, requireRole };
