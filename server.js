const path = require("path");
const compression = require("compression");
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const morgan = require("morgan");
const connectDB = require("./src/config/db");
const { loginRateLimiter } = require("./src/middleware/auth");

const pageMap = {
  "/": "index.html",
  "/tours": "tours.html",
  "/community": "community.html",
  "/blogs": "blogs.html",
  "/dashboard": "dashboard.html",
  "/admin": "admin.html",
  "/settings": "settings.html"
};

dotenv.config();

const buildCorsOptions = () => {
  const allowedOrigins = String(process.env.CORS_ORIGIN || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!allowedOrigins.length) {
    return {
      origin: true,
      credentials: true
    };
  }

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error("Origin not allowed by CORS.");
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true
  };
};

const createApp = () => {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : 0);

  app.use(cors(buildCorsOptions()));
  app.use(compression());
  app.use(express.json({ limit: "8mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan("dev"));
  app.use(
    express.static(path.join(__dirname, "public"), {
      extensions: ["html"],
      maxAge: process.env.NODE_ENV === "production" ? "1d" : 0
    })
  );

  app.use("/api/auth/login", loginRateLimiter);
  app.use("/api/auth", require("./src/routes/auth"));
  app.use("/api/tours", require("./src/routes/tours"));
  app.use("/api/blogs", require("./src/routes/blogs"));
  app.use("/api/bookings", require("./src/routes/bookings"));
  app.use("/api/posts", require("./src/routes/posts"));
  app.use("/api/users", require("./src/routes/users"));
  app.use("/api/admin", require("./src/routes/admin"));
  app.use("/api/chat", require("./src/routes/chat"));
  app.use("/api/notifications", require("./src/routes/notifications"));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "travel-glow-platform" });
  });

  app.use("/api", (req, res) => {
    res.status(404).json({ message: "API route not found." });
  });

  app.get(Object.keys(pageMap), (req, res) => {
    res.sendFile(path.join(__dirname, "public", pageMap[req.path]));
  });

  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
  });

  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || "Internal server error";

    res.status(statusCode).json({
      message,
      stack: process.env.NODE_ENV === "production" ? undefined : err.stack
    });
  });

  return app;
};

const startServer = async ({ port = process.env.PORT || 5000 } = {}) => {
  await connectDB();
  const app = createApp();

  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`Server running on port ${port}`);
      resolve({ app, server });
    });
  });
};

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };
