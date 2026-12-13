
import express from "express";
import cors from "cors";

import authRoutes from "./routes/authRoutes.js";

const app = express();

// Allow requests from the configured frontend.
app.use(cors({
    origin: process.env.CLIENT_URL || false,
    credentials: true
}));

// Parse incoming JSON requests.
app.use(express.json());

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
