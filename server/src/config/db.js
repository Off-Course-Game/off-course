import mongoose from "mongoose";

export async function connectDB() {
    const uri = process.env.MONGODB_URI;

    if (!uri || !uri.trim()) {
        throw new Error("MONGODB_URI is not configured");
    }

    await mongoose.connect(uri);

    console.log("MongoDB connected successfully");
}