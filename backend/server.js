
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const cloudinary = require("cloudinary").v2;
const { rateLimit } = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 5000;

if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
}

// Firebase Admin SDK
initializeApp({
  credential: applicationDefault(),
});

// Cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Authorized administrators
const ADMIN_UIDS = (process.env.ADMIN_UIDS || "")
  .split(",")
  .map((uid) => uid.trim())
  .filter(Boolean);

// Allowed website origins
const allowedOrigins = [
  "http://localhost:3000",
  "https://lixor-9fdbc.web.app",
  "https://lixor-9fdbc.firebaseapp.com",
  "https://lixorhawai.com",
  "https://www.lixorhawai.com",
];

app.use(cors({
  origin: allowedOrigins,
}));

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api", limiter);

// Verify administrator
async function verifyAdmin(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const token = authorization.split(" ")[1];

    const decodedToken =
      await getAuth().verifyIdToken(token, true);

    if (
      decodedToken.email_verified !== true ||
      !ADMIN_UIDS.includes(decodedToken.uid)
    ) {
      return res.status(403).json({
        error: "Admin access required",
      });
    }

    req.user = decodedToken;
    next();

  } catch (error) {
    return res.status(401).json({
      error: "Invalid or expired authentication",
    });
  }
}

// Backend health check
app.get("/", (req, res) => {
  res.json({
    status: "online",
    message: "LIXOR Backend is running",
  });
});

// Generate secure Cloudinary upload signature
app.post("/api/upload-signature", verifyAdmin, (req, res) => {
  const timestamp = Math.floor(Date.now() / 1000);

  const params = {
    timestamp,
    folder: "lixor-products",
  };

  const signature = cloudinary.utils.api_sign_request(
    params,
    process.env.CLOUDINARY_API_SECRET
  );

  res.json({
    ...params,
    signature,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  });
});

// Read-only catalogue snapshot
async function catalogueSnapshot() {
  const db = getFirestore();

  const [products, settings] = await Promise.all([
    db.collection("products").get(),
    db.collection("settings").get(),
  ]);

  return {
    products: products.docs.map((d) => ({
      id: d.id,
      data: d.data(),
    })),
    settings: settings.docs.map((d) => ({
      id: d.id,
      data: d.data(),
    })),
  };
}

// Catalogue backup
app.get("/api/catalogue-backup", verifyAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      ...(await catalogueSnapshot()),
    });
  } catch (error) {
    res.status(500).json({
      error: "Backup failed",
    });
  }
});

// Read-only Cloudinary cleanup report
// Never delete assets based on a snapshot.
app.get("/api/cleanup-report", verifyAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    const snapshot = await catalogueSnapshot();
    const strings = JSON.stringify(snapshot);

    let cursor;
    const candidates = [];
    let scanned = 0;

    do {
      const page = await cloudinary.api.resources({
        type: "upload",
        resource_type: "image",
        prefix: "lixor-products/",
        max_results: 100,
        ...(cursor ? { next_cursor: cursor } : {}),
      });

      for (const asset of page.resources) {
        scanned++;

        if (
          !strings.includes(asset.public_id) &&
          !strings.includes(encodeURIComponent(asset.public_id)) &&
          !strings.includes(asset.secure_url) &&
          Date.parse(asset.created_at) < Date.now() - 30 * 86400000
        ) {
          candidates.push({
            public_id: asset.public_id,
            url: asset.secure_url,
            created_at: asset.created_at,
          });
        }
      }

      cursor = page.next_cursor;

    } while (cursor && scanned < 10000);

    res.json({
      scanned,
      complete: !cursor,
      candidates,
      warning:
        "Review only. Local drafts, external references and concurrent changes are not covered. No deletion performed.",
    });

  } catch (error) {
    res.status(500).json({
      error: "Report failed",
    });
  }
});

// Customer directory
// Return only explicitly allowed account fields.
async function customerList() {
  const users = [];
  let token;

  do {
    const page = await getAuth().listUsers(1000, token);

    users.push(...page.users);
    token = page.pageToken;

  } while (token);

  let presence = null;

  if (process.env.PRESENCE_DATABASE_URL) {
    try {
      const { getDatabaseWithUrl } = require("firebase-admin/database");

      presence =
        (
          await getDatabaseWithUrl(
            process.env.PRESENCE_DATABASE_URL
          )
            .ref("presence")
            .once("value")
        ).val() || {};

    } catch (error) {
      console.warn("Presence read failed", error.code);
    }
  }

  return users
    .filter((user) => !ADMIN_UIDS.includes(user.uid))
    .map((user) => {
      const entry = presence?.[user.uid];
      const now = Date.now();

      const beats = Object.values(
        entry?.sessions || {}
      ).filter(Number.isFinite);

      const latest = Math.max(
        0,
        ...beats,
        Number(entry?.lastActive) || 0
      );

      // A session is considered active for three minutes
      // after its most recent heartbeat.
      const online = beats.some(
        (timestamp) =>
          timestamp <= now &&
          now - timestamp < 180000
      );

      const method =
        [
          ...new Set(
            user.providerData.map((provider) =>
              provider.providerId === "google.com"
                ? "Google"
                : provider.providerId === "password"
                ? "Email"
                : provider.providerId
            )
          ),
        ].join(", ") || "Other";

      return {
        uid: user.uid,
        name: user.displayName || "",
        email: user.email || "",
        photo: user.photoURL || "",
        created: user.metadata.creationTime || "",
        lastSignIn: user.metadata.lastSignInTime || "",
        method,
        verified: user.emailVerified,
        status:
          !presence || !entry
            ? "Unknown"
            : online
            ? "Online"
            : "Offline",
        lastActive: latest
          ? new Date(latest).toISOString()
          : "",
      };
    });
}

// Admin-only customer directory
app.get("/api/customers", verifyAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    res.json({
      customers: await customerList(),
    });
  } catch (error) {
    res.status(500).json({
      error: "Customer directory unavailable",
    });
  }
});

// Admin-only customer export
app.get("/api/customers/export", verifyAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    const format = req.query.format;

    if (!["csv", "xlsx"].includes(format)) {
      return res.status(400).json({
        error: "Invalid format",
      });
    }

    const keys = [
      "name",
      "email",
      "created",
      "lastSignIn",
      "method",
      "verified",
      "status",
      "lastActive",
    ];

    const headers = [
      "Name",
      "Email",
      "Registered",
      "Last sign-in",
      "Sign-in method",
      "Verified",
      "Status",
      "Last active",
    ];

    const rows = (await customerList()).map((user) =>
      keys.map((key) => String(user[key] ?? ""))
    );

    // CSV export with spreadsheet formula injection protection
    if (format === "csv") {
      const cell = (value) => {
        const safeValue =
          /^[\s]*[=+@-]|^[\t\r\n]/.test(value)
            ? "'" + value
            : value;

        return '"' + safeValue.replace(/"/g, '""') + '"';
      };

      const csv =
        "\uFEFF" +
        [headers, ...rows]
          .map((row) => row.map(cell).join(","))
          .join("\r\n");

      res.attachment("LIXOR-Customers.csv");

      return res.type("text/csv").send(csv);
    }

    // Excel export using write-excel-file
    const { default: writeXlsxFile } = await import(
      "write-excel-file/node"
    );

    const data = [
      headers.map((value) => ({
        value,
        type: String,
        fontWeight: "bold",
      })),

      ...rows.map((row) =>
        row.map((value) => ({
          value: String(value ?? ""),
          type: String,
        }))
      ),
    ];

    const file = await writeXlsxFile(data, {
      columns: headers.map(() => ({
        width: 26,
      })),
      sheet: "Customers",
    }).toBuffer();

    res.attachment("LIXOR-Customers.xlsx");

    res.type(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    return res.send(Buffer.from(file));

  } catch (error) {
    console.error(
      "Customer export failed:",
      error.code || error.name
    );

    return res.status(500).json({
      error: "Export failed",
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`LIXOR Backend running on port ${PORT}`);
});
