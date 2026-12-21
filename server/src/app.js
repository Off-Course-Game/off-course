import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import authRoutes from "./routes/authRoutes.js";
import { requireCsrfProtection } from "./middleware/csrfMiddleware.js";
import { errorHandler } from "./middleware/errorMiddleware.js";
import userRoutes from "./routes/userRoutes.js";
import gameRoutes from "./routes/gameRoutes.js";

const app = express();

app.use(cors({
    origin: (requestOrigin, callback) => {
        const allowedOrigin = process.env.CLIENT_URL;

        if (
            requestOrigin &&
            allowedOrigin &&
            requestOrigin === allowedOrigin
        ) {
            return callback(null, true);
        }

        return callback(null, false);
    },
    credentials: true
}));

app.use("/api", requireCsrfProtection);

app.use(express.json());

// Parse authentication cookies before protected routes.
app.use(cookieParser());

// Authentication routes.
app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);

// Health check.
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Off Course server is running"
    });
});

app.use("/api/game", gameRoutes);

// Centralized error handling must be registered last.
app.use(errorHandler);

export default app;