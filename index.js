require("dotenv").config();

const express = require("express");
const path = require("path");
const multer = require("multer");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;

const store = require("./data/store");
const connectDB = require("./data/db");
const Image = require("./models/Image");
const { seedAdmin, seedProducts, seedSettings } = require("./data/seed");
const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const { loadUser, requireAuth, requireRole } = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;
const SESSION_SECRET = process.env.SESSION_SECRET || "insecure-dev-secret";
const DEFAULT_PALETTE = ["#7A4A2B", "#6B3E22", "#835333"];

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: MONGODB_URI }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);
app.use(loadUser);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

function toNum(v, d = 0) {
  const n = parseFloat(v);
  return Number.isNaN(n) ? d : n;
}

function parseProductBody(body) {
  const highlights = (body.highlights || "")
    .split("\n").map((s) => s.trim()).filter(Boolean);

  const specs = (body.specs || "")
    .split("\n").map((l) => l.trim()).filter(Boolean)
    .map((l) => {
      const i = l.indexOf("|");
      return i === -1 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    });

  return {
    name: (body.name || "").trim(),
    cat: (body.cat || "stones").trim(),
    purpose: (body.purpose || "").trim(),
    price: toNum(body.price),
    mrp: toNum(body.mrp),
    rating: toNum(body.rating, 5),
    reviews: Math.round(toNum(body.reviews)),
    tag: (body.tag || "").trim(),
    type: (body.type || "band").trim(),
    link: (body.link || "").trim(),
    desc: (body.desc || "").trim(),
    highlights,
    specs,
  };
}

async function saveUpload(file) {
  const img = await Image.create({ data: file.buffer, contentType: file.mimetype });
  return `/img/${img._id}`;
}

async function collectImages(req) {
  let kept = req.body.keepImages || [];
  if (!Array.isArray(kept)) kept = [kept];
  const uploaded = [];
  for (const file of req.files || []) {
    uploaded.push(await saveUpload(file));
  }
  return [...kept, ...uploaded].slice(0, 5);
}

app.get("/", async (req, res) => {
  const [products, settings] = await Promise.all([store.getProducts(), store.getSettings()]);
  res.render("index", { title: "EternaStones", products, banner: settings.banner });
});

app.get("/product/:slug", async (req, res) => {
  const product = await store.getProduct(req.params.slug);
  if (!product) return res.status(404).render("404", { title: "Not found" });
  res.render("product", { title: `${product.name} — SATTVA`, product });
});

app.get("/img/:id", async (req, res) => {
  let img = null;
  try {
    img = await Image.findById(req.params.id);
  } catch {
    img = null;
  }
  if (!img) return res.status(404).render("404", { title: "Not found" });
  res.set("Content-Type", img.contentType);
  res.set("Cache-Control", "public, max-age=31536000, immutable");
  res.send(img.data);
});

app.use("/", authRoutes);

app.use("/admin", requireAuth, requireRole("admin"));

app.get("/admin", async (req, res) => {
  const [products, settings] = await Promise.all([store.getProducts(), store.getSettings()]);
  res.render("admin/dashboard", {
    title: "Admin — SATTVA",
    products,
    settings,
    saved: req.query.saved,
  });
});

app.use("/admin/users", usersRoutes);

app.get("/admin/products/new", (req, res) => {
  res.render("admin/form", { title: "New product — Admin", product: null, error: null });
});

app.post("/admin/products", upload.array("images", 5), async (req, res) => {
  const product = parseProductBody(req.body);
  product.palette = DEFAULT_PALETTE;
  product.images = await collectImages(req);
  if (!product.name || product.images.length === 0) {
    return res.status(400).render("admin/form", {
      title: "New product — Admin",
      product: { ...product, slug: "" },
      error: "A name and at least one image are required.",
    });
  }
  const saved = await store.addProduct(product);
  res.redirect(`/admin?saved=${encodeURIComponent(saved.name)}`);
});

app.get("/admin/products/:slug/edit", async (req, res) => {
  const product = await store.getProduct(req.params.slug);
  if (!product) return res.status(404).render("404", { title: "Not found" });
  res.render("admin/form", { title: `Edit ${product.name} — Admin`, product, error: null });
});

app.post("/admin/products/:slug", upload.array("images", 5), async (req, res) => {
  const existing = await store.getProduct(req.params.slug);
  if (!existing) return res.status(404).render("404", { title: "Not found" });
  const updates = parseProductBody(req.body);
  updates.images = await collectImages(req);
  if (!updates.name || updates.images.length === 0) {
    return res.status(400).render("admin/form", {
      title: `Edit ${existing.name} — Admin`,
      product: { ...existing, ...updates },
      error: "A name and at least one image are required.",
    });
  }
  await store.updateProduct(req.params.slug, updates);
  res.redirect(`/admin?saved=${encodeURIComponent(updates.name)}`);
});

app.post("/admin/products/:slug/delete", async (req, res) => {
  await store.deleteProduct(req.params.slug);
  res.redirect("/admin");
});

app.post("/admin/banner", upload.single("banner"), async (req, res) => {
  if (req.file) await store.saveSettings({ banner: await saveUpload(req.file) });
  res.redirect("/admin?saved=banner");
});

app.use((req, res) => {
  res.status(404).render("404", { title: "Not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Something went wrong.");
});

async function start() {
  if (!MONGODB_URI) {
    console.error("MONGODB_URI is not set. Add it to your .env file.");
    process.exit(1);
  }
  await connectDB(MONGODB_URI);
  await seedAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  await seedProducts();
  await seedSettings();
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Admin panel at http://localhost:${PORT}/admin`);
  });
}

start().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});
