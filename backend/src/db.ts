
import dotenv from "dotenv";
import { Pool } from "pg";
import { MongoClient } from "mongodb";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from .env");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: true,
  },
});

export default pool;


const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  throw new Error("MONGODB_URI is missing from .env");
}

export const mongoClient = new MongoClient(mongoUri);

export const mongoDb = mongoClient.db("stayease");

export async function connectMongoDB() {
  try {
    await mongoClient.connect();
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    throw error;
  }
}