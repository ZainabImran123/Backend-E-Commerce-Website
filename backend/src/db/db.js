import mongoose from "mongoose";

export default async function connectDB() {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!mongoUri) {
        throw new Error("MONGODB_URI is missing. Add your MongoDB connection string to backend/.env.");
    }

    await mongoose.connect(mongoUri);
    console.log("Database connected successfully");
}
