
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/authRoutes.js";

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL || false,
    credentials: true
}));

app.use(express.json());

// Parse authentication cookies before protected routes.
app.use(cookieParser());

// Authentication routes.
app.use("/api/auth", authRoutes);

// Health check.
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Off Course server is running"
    });
});

export default app;
