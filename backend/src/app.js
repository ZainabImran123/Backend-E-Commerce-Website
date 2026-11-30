import express from "express";
import cookieParser from "cookie-parser";
import session from "express-session";
import cors from "cors";
import mongoose from "mongoose";
import passport from "passport";
import "./config/passport.js";
import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import cartRoutes from "./routes/cart.routes.js";

const app = express();
app.disable("x-powered-by");

app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "same-origin");
    next();
});

const allowedOrigins = [
    process.env.FRONTEND_ORIGIN,
    "http://localhost:5173",
    "http://localhost:5174",
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            if (!origin) return callback(null, true);
            if (
                allowedOrigins.indexOf(origin) !== -1 ||
                process.env.NODE_ENV !== "production"
            ) {
                callback(null, true);
            } else {
                callback(new Error("Not allowed by CORS"));
            }
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    })
);

app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
app.use(
    session({
        secret: process.env.OAUTH_SESSION_SECRET || "asupersecretkey12345",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 24 * 60 * 60 * 1000,
        },
    })
);
app.use(passport.initialize());
app.use(passport.session());

app.get("/api/health", (_req, res) => {
    const databaseConfigured = Boolean(
        process.env.MONGODB_URI || process.env.MONGO_URI
    );
    const databaseConnected = mongoose.connection.readyState === 1;
    return res.status(databaseConnected ? 200 : 503).json({
        status: databaseConnected ? "ok" : "unavailable",
        databaseConfigured,
        databaseConnected,
    });
});

app.use("/api", (req, res, next) => {
    if (
        req.path === "/health" ||
        (req.path === "/auth/logout" && req.method === "POST") ||
        (req.path === "/auth/google" && req.method === "GET") ||
        (req.path === "/auth/google/callback" && req.method === "GET") ||
        mongoose.connection.readyState === 1
    ) {
        return next();
    }
    res.status(503).json({ message: "Database is not configured or connected." });
});

app.use("/api/auth", authRoutes);
app.use("/api/product", productRoutes);
app.use("/api/cart", cartRoutes);

app.use((err, req, res, _next) => {
    const status =
        Number(err.status) || (err.name === "ValidationError" ? 400 : 500);

    if (status >= 500) {
        console.error(`[SERVER ERROR] ${req.method} ${req.originalUrl}`);
        console.error(err.stack || err?.name || "Error");
    }

    res.status(status).json({
        message: status >= 500 ? "Something went wrong." : err.message,
    });
});

export default app; 