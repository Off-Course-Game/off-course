
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import { requireCsrfProtection } from "./middleware/csrfMiddleware.js";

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

// Health check.
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Off Course server is running"
    });
});

export default app;
