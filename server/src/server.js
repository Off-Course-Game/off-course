import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json());

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Off Course server is running"
    });
});

async function startServer() {
    if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
        console.error("Invalid server port");
        process.exit(1);
    }

    try {
        await connectDB();
    } catch (error) {
        if (!process.env.MONGODB_URI) {
            console.error("MONGODB_URI is not configured");
        } else {
            console.error(
                "MongoDB connection failed:",
                error.name
            );
        }

        process.exit(1);
    }

    const server = app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });

    server.on("error", (error) => {
        console.error(
            "HTTP server startup failed:",
            error.code || error.name
        );

        process.exit(1);
    });
}

startServer();
