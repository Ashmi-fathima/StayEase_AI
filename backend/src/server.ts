
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./db";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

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
    priority: Number(row.priority) || 0
  };
}

// Root endpoint
app.get("/", (_req, res) => {
  return res.json({
    success: true,
    message: "StayEase AI BFF is running!"
  });
});

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");

    return res.json({
      success: true,
      service: "StayEase AI BFF",
      status: "healthy",
      database: "connected",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Health check failed:", error);

    return res.status(500).json({
      success: false,
      service: "StayEase AI BFF",
      status: "unhealthy",
      database: "disconnected"
    });
  }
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
      data: result.rows
    });
  } catch (error) {
    console.error("Get bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings"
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
          "Guest name, room number, check-in and check-out dates are required"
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
        message: "Dates must be valid and use YYYY-MM-DD format"
      });
    }

    if (checkOut <= checkIn) {
      return res.status(400).json({
        success: false,
        message: "Check-out date must be after check-in date"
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
        message: "Room does not exist"
      });
    }

    if (roomResult.rows[0].status !== "Ready") {
      return res.status(409).json({
        success: false,
        message: "Room is not currently ready for reservation"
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
        message: "This room already has a booking during those dates"
      });
    }

    // Generate booking reference
    const bookingReference =
      "STAY-" + Date.now().toString(36).toUpperCase();

    const result = await pool.query(
      `INSERT INTO bookings
         (booking_reference, guest_name, room_number, check_in, check_out, status)
       VALUES ($1, $2, $3, $4, $5, 'Confirmed')
       RETURNING *`,
      [
        bookingReference,
        guestName.trim(),
        room,
        checkIn,
        checkOut
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Create booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create booking"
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
        message: "Guest name is required"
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
        message: "Booking not found. Check your reference and guest name."
      });
    }

    return res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Booking lookup error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to find booking"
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
      data: rooms
    });
  } catch (error) {
    console.error("Get rooms error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch rooms"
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
        message: "Room not found"
      });
    }

    return res.json({
      success: true,
      data: formatRoom(result.rows[0])
    });
  } catch (error) {
    console.error("Get room error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch room"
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
      "Cleaning"
    ];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Ready, Occupied, or Cleaning"
      });
    }

    if (
      guest !== undefined &&
      (typeof guest !== "string" || guest.trim().length > 150)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Guest name must be a valid string of at most 150 characters"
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
        message: "Room not found"
      });
    }

    const room = formatRoom(result.rows[0]);

    return res.json({
      success: true,
      message: `Room ${room.room} updated successfully`,
      data: room
    });
  } catch (error) {
    console.error("Update room error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update room"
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
      data: priorityRooms
    });
  } catch (error) {
    console.error("Housekeeping priority error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch housekeeping priorities"
    });
  }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`StayEase BFF running on port ${PORT}`);
});
