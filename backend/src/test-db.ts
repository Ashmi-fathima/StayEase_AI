
import dotenv from "dotenv";
import pool from "./db";

dotenv.config();

async function testDatabase() {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");

    console.log("SUCCESS: Connected to Neon PostgreSQL!");
    console.log("Database time:", result.rows[0].current_time);
  } catch (error) {
    console.error("Database connection failed:", error);
  } finally {
    await pool.end();
  }
}

testDatabase();
