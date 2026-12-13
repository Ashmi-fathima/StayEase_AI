
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./db";
import { connectMongoDB, mongoDb } from "./db";
import { connectRabbitMQ } from "./rabbitmq";
import { startOutboxPublisher } from "./outboxPublisher";
import { startEventConsumer } from "./eventConsumer";
import { responseCache } from "./cache";
import { alerts, recordRequest, startMonitor, windowStats } from "./monitor";

dotenv.config();

const app = express();
const httpServer = createServer(app);

export const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PATCH"],
  },
});

const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

// STAYEASE_MONITORING
// Basic in-memory request monitoring
const monitoring = {
  totalRequests: 0,
  serverErrors: 0,
  totalResponseTimeMs: 0,
};

app.use((req, res, next) => {
  const startedAt = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startedAt;

    recordRequest(res.statusCode, duration);
    monitoring.totalRequests += 1;
    monitoring.totalResponseTimeMs += duration;

    if (res.statusCode >= 500) {
      monitoring.serverErrors += 1;
    }

    console.log(
      `[API] ${req.method} ${req.path} | ${res.statusCode} | ${duration}ms`
    );
  });

  next();
});

// =========================
// IN-MEMORY RESPONSE CACHE
// =========================


const CACHE_TTL = 10 * 1000; // 10 seconds

app.use((req, res, next) => {
  const cacheKey = req.originalUrl;

  // Cache GET API responses only
  if (req.method === "GET" && req.path.startsWith("/api/") && !["/api/health", "/api/metrics"].includes(req.path)) {
    const cached = responseCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached.data);
    }

    if (cached) {
      responseCache.delete(cacheKey);
    }

    const originalJson = res.json.bind(res);

    (res as any).json = (body: any) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        responseCache.set(cacheKey, {
          data: body,
          expiresAt: Date.now() + CACHE_TTL,
        });
      }

      res.setHeader("X-Cache", "MISS");
      return originalJson(body);
    };
  }

  // Clear cached GET responses after successful changes
  if (req.method === "POST" || req.method === "PATCH") {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        responseCache.clear();
      }
    });
  }

  next();
});

type RoomStatus = "Ready" | "Occupied" | "Cleaning";

interface Room {
  room: string;
  type: string;
  status: RoomStatus;
  guest: string;
  priority: number;
}

// Convert PostgreSQL room records into frontend format
function formatRoom(row: any): Room {
  return {
    room: String(row.room_number),
    type: row.room_type,
    status: row.status,
    guest: row.guest_name || "",
    priority: Number(row.priority) || 0,
  };
}

// Root endpoint
app.get("/", (_req, res) => {
  return res.json({
    success: true,
    message: "StayEase AI BFF is running!",
  });
});

// Health check
app.get("/api/health", async (_req, res) => {
  const checks = await Promise.allSettled([
    pool.query("SELECT 1"),
    mongoDb.command({ ping: 1 }),
  ]);

  const postgres = checks[0].status === "fulfilled" ? "connected" : "disconnected";
  const mongodb = checks[1].status === "fulfilled" ? "connected" : "disconnected";
  const healthy = postgres === "connected" && mongodb === "connected";

  if (!healthy) {
    console.error("Health check failed:", {
      postgres,
      mongodb,
      errors: checks
        .filter((check) => check.status === "rejected")
        .map((check) => check.reason),
    });
  }

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: "StayEase AI BFF",
    status: healthy ? "healthy" : "unhealthy",
    databases: {
      postgres,
      mongodb,
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/dashboard", (_req, res) =>
  res.type("html").send(`<meta http-equiv="refresh" content="3"><h1>StayEase monitoring</h1><pre>${JSON.stringify({ metrics: windowStats(), alerts }, null, 2)}</pre>`)
);

// Basic application metrics for the demo
app.get("/api/metrics", (_req, res) => {
  return res.json({
    service: "StayEase AI BFF",
    uptimeSeconds: Math.floor(process.uptime()),
    totalRequests: monitoring.totalRequests,
    serverErrors: monitoring.serverErrors,
    averageResponseTimeMs:
      monitoring.totalRequests > 0
        ? Number(
            (monitoring.totalResponseTimeMs / monitoring.totalRequests).toFixed(2)
          )
        : 0,
    memoryUsageMB: Number(
      (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)
    ),
    timestamp: new Date().toISOString(),
  });
});

/* =========================
   BOOKINGS API
========================= */

// Get all bookings
app.get("/api/bookings", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM bookings ORDER BY created_at DESC"
    );

    return res.json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings",
    });
  }
});

// Create a booking
app.post("/api/bookings", async (req, res) => {
  try {
    const { guestName, roomNumber, checkIn, checkOut } = req.body;

    if (
      typeof guestName !== "string" ||
      !guestName.trim() ||
      guestName.trim().length > 150 ||
      roomNumber === undefined ||
      roomNumber === null ||
      !String(roomNumber).trim() ||
      typeof checkIn !== "string" ||
      typeof checkOut !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Guest name, room number, check-in and check-out dates are required",
      });
    }

    // Require valid YYYY-MM-DD dates
    const validDate = (date: string) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date;

    if (!validDate(checkIn) || !validDate(checkOut)) {
      return res.status(400).json({
        success: false,
        message: "Dates must be valid and use YYYY-MM-DD format",
      });
    }

    if (checkOut <= checkIn) {
      return res.status(400).json({
        success: false,
        message: "Check-out date must be after check-in date",
      });
    }

    const room = String(roomNumber).trim();

    // Confirm room exists
    const roomResult = await pool.query(
      "SELECT room_number, status FROM rooms WHERE room_number = $1",
      [room]
    );

    if (roomResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room does not exist",
      });
    }

    if (roomResult.rows[0].status !== "Ready") {
      return res.status(409).json({
        success: false,
        message: "Room is not currently ready for reservation",
      });
    }

    // Prevent overlapping confirmed reservations
    const conflict = await pool.query(
      `SELECT 1
       FROM bookings
       WHERE room_number = $1
         AND status = 'Confirmed'
         AND check_in < $3::date
         AND check_out > $2::date
       LIMIT 1`,
      [room, checkIn, checkOut]
    );

    if (conflict.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This room already has a booking during those dates",
      });
    }

    // Generate booking reference
    const bookingReference =
      "STAY-" + Date.now().toString(36).toUpperCase();

    
    const client = await pool.connect();

    let result;

    try {
      await client.query("BEGIN");

      result = await client.query(
        `INSERT INTO bookings
           (booking_reference, guest_name, room_number, check_in, check_out, status)
         VALUES ($1, $2, $3, $4, $5, 'Confirmed')
         RETURNING *`,
        [
          bookingReference,
          guestName.trim(),
          room,
          checkIn,
          checkOut,
        ]
      );

      await client.query(
        `INSERT INTO outbox_events (event_type, payload)
         VALUES ($1, $2::jsonb)`,
        [
          "booking:created",
          JSON.stringify({ booking: result.rows[0] }),
        ]
      );

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: result.rows[0],
    });

  } catch (error) {
    console.error("Create booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create booking",
    });
  }
});

// Find booking using booking reference and guest name
app.get("/api/bookings/:reference", async (req, res) => {
  try {
    const guestName = req.query.name;

    if (typeof guestName !== "string" || !guestName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Guest name is required",
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM bookings
       WHERE UPPER(booking_reference) = UPPER($1)
         AND LOWER(TRIM(guest_name)) = LOWER(TRIM($2))
         AND status = 'Confirmed'
       LIMIT 1`,
      [req.params.reference.trim(), guestName]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found. Check your reference and guest name.",
      });
    }

    return res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Booking lookup error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to find booking",
    });
  }
});

// Get all rooms
app.get("/api/rooms", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM rooms ORDER BY room_number"
    );

    const rooms = result.rows.map(formatRoom);

    return res.json({
      success: true,
      count: rooms.length,
      data: rooms,
    });
  } catch (error) {
    console.error("Get rooms error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch rooms",
    });
  }
});

// Get room by room number
app.get("/api/rooms/:roomNumber", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM rooms WHERE room_number = $1",
      [req.params.roomNumber]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    return res.json({
      success: true,
      data: formatRoom(result.rows[0]),
    });
  } catch (error) {
    console.error("Get room error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch room",
    });
  }
});

// Update room status and guest name
app.patch("/api/rooms/:roomNumber/status", async (req, res) => {
  try {
    const { status, guest } = req.body as {
      status?: RoomStatus;
      guest?: string;
    };

    const validStatuses: RoomStatus[] = [
      "Ready",
      "Occupied",
      "Cleaning",
    ];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Ready, Occupied, or Cleaning",
      });
    }

    if (
      guest !== undefined &&
      (typeof guest !== "string" || guest.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Guest name must be a valid string of at most 150 characters",
      });
    }

    // Clear guest name when room becomes Ready.
    // Preserve existing guest name if no new name is supplied.
    const guestName =
      status === "Ready"
        ? ""
        : guest !== undefined
          ? guest.trim()
          : null;

    const result = await pool.query(
      `UPDATE rooms
       SET
         status = $1,
         guest_name = COALESCE($2::varchar, guest_name),
         updated_at = NOW()
       WHERE room_number = $3
       RETURNING *`,
      [status, guestName, req.params.roomNumber]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    const room = formatRoom(result.rows[0]);


    return res.json({
      success: true,
      message: `Room ${room.room} updated successfully`,
      data: room,
    });
  } catch (error) {
    console.error("Update room error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update room",
    });
  }
});

// Housekeeping priority list
app.get("/api/housekeeping/priority", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM rooms
       WHERE status = 'Cleaning'
       ORDER BY priority DESC, room_number ASC`
    );

    const priorityRooms = result.rows.map(formatRoom);

    return res.json({
      success: true,
      count: priorityRooms.length,
      data: priorityRooms,
    });
  } catch (error) {
    console.error("Housekeeping priority error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch housekeeping priorities",
    });
  }
});

// MongoDB: Save guest activity
app.post("/api/activity", async (req, res) => {
  try {
    const { guestName, action, details } = req.body;

    if (!guestName || !action) {
      return res.status(400).json({
        message: "guestName and action are required",
      });
    }

    const result = await mongoDb.collection("guest_activity").insertOne({
      guestName,
      action,
      details: details || {},
      createdAt: new Date(),
    });

    return res.status(201).json({
      message: "Guest activity saved in MongoDB",
      id: result.insertedId,
    });
  } catch (error) {
    console.error("MongoDB activity error:", error);
    return res.status(500).json({
      message: "Failed to save activity",
    });
  }
});

// MongoDB: Get recent guest activity
app.get("/api/activity", async (_req, res) => {
  try {
    const activities = await mongoDb
      .collection("guest_activity")
      .find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();

    return res.json(activities);
  } catch (error) {
    console.error("MongoDB activity error:", error);
    return res.status(500).json({
      message: "Failed to fetch activity",
    });
  }
});

// Start server
async function startServer() {
  try {
    await connectMongoDB();
    await connectRabbitMQ();

    await startEventConsumer(io);
    startOutboxPublisher();
    startMonitor(io, {
      postgres: () => pool.query("SELECT 1"),
      mongodb: () => mongoDb.command({ ping: 1 }),
    });

    httpServer.listen(PORT, "0.0.0.0", () => {
      console.log(`StayEase BFF running on port ${PORT}`);
      console.log("Socket.IO real-time server is active");
      console.log("RabbitMQ event streaming is active");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();