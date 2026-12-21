
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);

// src/app.ts
var import_cors = __toESM(require("cors"), 1);
var import_express4 = __toESM(require("express"), 1);

// src/config/db.ts
var import_pg = require("pg");

// src/config/env.ts
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var env = {
  port: Number(process.env.PORT) || 5e3,
  databaseUrl: process.env.DATABASE_URL || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d"
};

// src/config/db.ts
var pool = new import_pg.Pool({
  connectionString: env.databaseUrl
});
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INTEGER NOT NULL CHECK (total_seats > 0),
      available_seats INTEGER NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      organizer_id INTEGER NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INTEGER NOT NULL REFERENCES users(id),
      tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
      total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

// src/utils/AppError.ts
var AppError = class _AppError extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, _AppError.prototype);
  }
};

// src/middleware/error.middleware.ts
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const body = {
      success: false,
      message: err.message
    };
    if (err.errors && err.errors.length > 0) {
      body.errors = err.errors;
    }
    res.status(err.statusCode).json(body);
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON payload"
    });
    return;
  }
  const pgErr = err;
  if (pgErr.code === "23505") {
    res.status(409).json({
      success: false,
      message: "Resource already exists"
    });
    return;
  }
  if (pgErr.code === "22P02") {
    res.status(400).json({
      success: false,
      message: "Invalid input format"
    });
    return;
  }
  if (pgErr.code === "23514") {
    res.status(400).json({
      success: false,
      message: "Input violates data constraints"
    });
    return;
  }
  console.error("Unexpected error:", err.message);
  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
}

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/modules/auth/auth.service.ts
var import_bcrypt = __toESM(require("bcrypt"), 1);
var import_jsonwebtoken = __toESM(require("jsonwebtoken"), 1);
async function registerUser(name, email, password, role) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [normalizedEmail]
  );
  if (existing.rows.length > 0) {
    throw new AppError(409, "Email is already registered");
  }
  const hashedPassword = await import_bcrypt.default.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name.trim(), normalizedEmail, hashedPassword, role]
  );
  return result.rows[0];
}
async function loginUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await pool.query(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [normalizedEmail]
  );
  if (result.rows.length === 0) {
    throw new AppError(401, "Invalid email or password");
  }
  const user = result.rows[0];
  const isPasswordMatch = await import_bcrypt.default.compare(password, user.password);
  if (!isPasswordMatch) {
    throw new AppError(401, "Invalid email or password");
  }
  const signOptions = {
    expiresIn: env.jwtExpiresIn
  };
  const token = import_jsonwebtoken.default.sign(
    { id: user.id, role: user.role },
    env.jwtSecret,
    signOptions
  );
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
}

// src/modules/auth/auth.controller.ts
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function signup(req, res, next) {
  try {
    const body = req.body ?? {};
    const errors = [];
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawRole = body.role;
    if (!name) {
      errors.push({ field: "name", message: "Name is required" });
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      errors.push({ field: "email", message: "Valid email is required" });
    }
    if (!password || password.length < 6) {
      errors.push({
        field: "password",
        message: "Password must be at least 6 characters"
      });
    }
    let role = "attendee";
    if (rawRole !== void 0) {
      if (rawRole !== "attendee" && rawRole !== "organizer") {
        errors.push({
          field: "role",
          message: "Role must be either 'attendee' or 'organizer'"
        });
      } else {
        role = rawRole;
      }
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }
    const user = await registerUser(name, email, password, role);
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user
    });
  } catch (err) {
    next(err);
  }
}
async function login(req, res, next) {
  try {
    const body = req.body ?? {};
    const errors = [];
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !EMAIL_REGEX.test(email)) {
      errors.push({ field: "email", message: "Valid email is required" });
    }
    if (!password) {
      errors.push({ field: "password", message: "Password is required" });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }
    const result = await loginUser(email, password);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (err) {
    next(err);
  }
}

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", signup);
router.post("/login", login);
var authRoutes = router;

// src/modules/booking/booking.route.ts
var import_express2 = require("express");

// src/middleware/auth.middleware.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"), 1);
function extractToken(authHeader) {
  if (!authHeader) {
    return null;
  }
  const trimmed = authHeader.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.toLowerCase().startsWith("bearer ")) {
    const token = trimmed.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  if (trimmed.includes(" ")) {
    return null;
  }
  return trimmed;
}
function authenticate(req, _res, next) {
  const token = extractToken(req.headers.authorization);
  if (!token) {
    next(new AppError(401, "Authentication token is missing or invalid"));
    return;
  }
  try {
    const decoded = import_jsonwebtoken2.default.verify(token, env.jwtSecret);
    if (typeof decoded.id !== "number" || decoded.role !== "attendee" && decoded.role !== "organizer") {
      next(new AppError(401, "Invalid token payload"));
      return;
    }
    req.user = {
      id: decoded.id,
      role: decoded.role
    };
    next();
  } catch {
    next(new AppError(401, "Invalid or expired token"));
  }
}
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, "Unauthorized"));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, "Forbidden: You do not have permission for this action"));
      return;
    }
    next();
  };
}

// src/utils/parseId.ts
function parsePositiveIntId(rawId, fieldName = "id") {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId.trim())) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }
  const parsed = Number(rawId.trim());
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(400, `Invalid ${fieldName}`);
  }
  return parsed;
}

// src/modules/booking/booking.service.ts
async function createBooking(eventId, attendeeId, ticketsBooked) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `SELECT id, title, date, location, available_seats, price, organizer_id
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );
    if (eventResult.rows.length === 0) {
      throw new AppError(404, "Event not found");
    }
    const event = eventResult.rows[0];
    if (event.organizer_id === attendeeId) {
      throw new AppError(
        403,
        "Forbidden: Organizers cannot book tickets for their own events"
      );
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }
    if (event.available_seats < ticketsBooked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }
    const totalPrice = (Number(event.price) * ticketsBooked).toFixed(2);
    await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1,
           updated_at = NOW()
       WHERE id = $2`,
      [ticketsBooked, eventId]
    );
    const bookingResult = await client.query(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                 status, created_at, updated_at`,
      [eventId, attendeeId, ticketsBooked, totalPrice]
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
async function getUserBookings(userId) {
  const bookingResult = await pool.query(
    `SELECT id, event_id, attendee_id, tickets_booked, total_price,
            status, created_at, updated_at
     FROM bookings
     WHERE attendee_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  if (bookingResult.rows.length === 0) {
    return [];
  }
  const eventIds = Array.from(
    new Set(bookingResult.rows.map((booking) => booking.event_id))
  );
  const eventResult = await pool.query(
    `SELECT id, title, date, location
     FROM events
     WHERE id = ANY($1::int[])`,
    [eventIds]
  );
  const eventMap = /* @__PURE__ */ new Map();
  for (const event of eventResult.rows) {
    eventMap.set(event.id, event);
  }
  return bookingResult.rows.map((booking) => ({
    id: booking.id,
    event: eventMap.get(booking.event_id),
    tickets_booked: booking.tickets_booked,
    total_price: booking.total_price,
    status: booking.status,
    created_at: booking.created_at
  }));
}
async function cancelBookingById(bookingId, userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `SELECT id, event_id, attendee_id, tickets_booked, total_price,
              status, created_at, updated_at
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );
    if (bookingResult.rows.length === 0) {
      throw new AppError(404, "Booking not found");
    }
    const booking = bookingResult.rows[0];
    if (booking.attendee_id !== userId) {
      throw new AppError(403, "Forbidden: You can only cancel your own bookings");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    const eventResult = await client.query(
      `SELECT id, date
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [booking.event_id]
    );
    if (eventResult.rows.length === 0) {
      throw new AppError(404, "Event not found");
    }
    if (new Date(eventResult.rows[0].date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        "Cannot cancel a booking after the event has started"
      );
    }
    const updatedBookingResult = await client.query(
      `UPDATE bookings
       SET status = 'cancelled',
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, event_id, attendee_id, tickets_booked, total_price,
                 status, created_at, updated_at`,
      [bookingId]
    );
    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1,
           updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );
    await client.query("COMMIT");
    return updatedBookingResult.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// src/modules/booking/booking.controller.ts
async function createBookingHandler(req, res, next) {
  try {
    const body = req.body ?? {};
    const errors = [];
    const eventId = body.event_id;
    const ticketsBooked = body.tickets_booked;
    if (typeof eventId !== "number" || !Number.isInteger(eventId) || eventId <= 0) {
      errors.push({
        field: "event_id",
        message: "event_id must be a positive integer"
      });
    }
    if (typeof ticketsBooked !== "number" || !Number.isInteger(ticketsBooked) || ticketsBooked <= 0) {
      errors.push({
        field: "tickets_booked",
        message: "Must be at least 1"
      });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }
    const booking = await createBooking(
      eventId,
      req.user.id,
      ticketsBooked
    );
    res.status(201).json({
      success: true,
      message: "Tickets booked successfully",
      data: booking
    });
  } catch (err) {
    next(err);
  }
}
async function getUserBookingsHandler(req, res, next) {
  try {
    const bookings = await getUserBookings(req.user.id);
    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (err) {
    next(err);
  }
}
async function cancelBookingHandler(req, res, next) {
  try {
    const bookingId = parsePositiveIntId(req.params.id, "booking id");
    const cancelledBooking = await cancelBookingById(bookingId, req.user.id);
    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: cancelledBooking
    });
  } catch (err) {
    next(err);
  }
}

// src/modules/booking/booking.route.ts
var router2 = (0, import_express2.Router)();
router2.post("/", authenticate, createBookingHandler);
router2.get("/", authenticate, getUserBookingsHandler);
router2.patch("/:id/cancel", authenticate, cancelBookingHandler);
var bookingRoutes = router2;

// src/modules/event/event.route.ts
var import_express3 = require("express");

// src/modules/event/event.service.ts
async function createEvent(input, organizerId) {
  const result = await pool.query(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING id, title, description, category, date, location,
               total_seats, available_seats, price, organizer_id,
               created_at, updated_at`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      organizerId
    ]
  );
  return result.rows[0];
}
async function getAllEvents(search) {
  if (search && search.length > 0) {
    const pattern = `%${search}%`;
    const result2 = await pool.query(
      `SELECT id, title, description, category, date, location,
              total_seats, available_seats, price, organizer_id,
              created_at, updated_at
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [pattern]
    );
    return result2.rows;
  }
  const result = await pool.query(
    `SELECT id, title, description, category, date, location,
            total_seats, available_seats, price, organizer_id,
            created_at, updated_at
     FROM events
     ORDER BY created_at DESC`
  );
  return result.rows;
}
async function getEventById(eventId) {
  const eventResult = await pool.query(
    `SELECT id, title, description, category, date, location,
            total_seats, available_seats, price, organizer_id,
            created_at, updated_at
     FROM events
     WHERE id = $1`,
    [eventId]
  );
  if (eventResult.rows.length === 0) {
    throw new AppError(404, "Event not found");
  }
  const event = eventResult.rows[0];
  const organizerResult = await pool.query(
    `SELECT id, name, email
     FROM users
     WHERE id = $1`,
    [event.organizer_id]
  );
  const organizer = organizerResult.rows[0];
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    date: event.date,
    location: event.location,
    total_seats: event.total_seats,
    available_seats: event.available_seats,
    price: event.price,
    organizer_id: event.organizer_id,
    organizer,
    created_at: event.created_at,
    updated_at: event.updated_at
  };
}
async function updateEventById(eventId, userId, input) {
  const existingResult = await pool.query(
    `SELECT id, organizer_id, total_seats, available_seats
     FROM events
     WHERE id = $1`,
    [eventId]
  );
  if (existingResult.rows.length === 0) {
    throw new AppError(404, "Event not found");
  }
  const existing = existingResult.rows[0];
  if (existing.organizer_id !== userId) {
    throw new AppError(403, "Forbidden: You can only update your own events");
  }
  const setClauses = [];
  const values = [];
  if (input.title !== void 0) {
    values.push(input.title);
    setClauses.push(`title = $${values.length}`);
  }
  if (input.description !== void 0) {
    values.push(input.description);
    setClauses.push(`description = $${values.length}`);
  }
  if (input.category !== void 0) {
    values.push(input.category);
    setClauses.push(`category = $${values.length}`);
  }
  if (input.date !== void 0) {
    values.push(input.date);
    setClauses.push(`date = $${values.length}`);
  }
  if (input.location !== void 0) {
    values.push(input.location);
    setClauses.push(`location = $${values.length}`);
  }
  if (input.price !== void 0) {
    values.push(input.price);
    setClauses.push(`price = $${values.length}`);
  }
  if (input.total_seats !== void 0) {
    const soldResult = await pool.query(
      `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId]
    );
    const soldTickets = Number(soldResult.rows[0].sold);
    const newAvailableSeats = input.total_seats - soldTickets;
    if (newAvailableSeats < 0) {
      throw new AppError(
        400,
        "total_seats cannot be less than confirmed tickets already sold"
      );
    }
    values.push(input.total_seats);
    setClauses.push(`total_seats = $${values.length}`);
    values.push(newAvailableSeats);
    setClauses.push(`available_seats = $${values.length}`);
  }
  setClauses.push("updated_at = NOW()");
  values.push(eventId);
  const result = await pool.query(
    `UPDATE events
     SET ${setClauses.join(", ")}
     WHERE id = $${values.length}
     RETURNING id, title, description, category, date, location,
               total_seats, available_seats, price, organizer_id,
               created_at, updated_at`,
    values
  );
  return result.rows[0];
}
async function deleteEventById(eventId, userId) {
  const existingResult = await pool.query(
    `SELECT id, organizer_id
     FROM events
     WHERE id = $1`,
    [eventId]
  );
  if (existingResult.rows.length === 0) {
    throw new AppError(404, "Event not found");
  }
  if (existingResult.rows[0].organizer_id !== userId) {
    throw new AppError(403, "Forbidden: You can only delete your own events");
  }
  const confirmedResult = await pool.query(
    `SELECT COUNT(*) AS count
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  if (Number(confirmedResult.rows[0].count) > 0) {
    throw new AppError(
      400,
      "Cannot delete an event that has confirmed bookings"
    );
  }
  await pool.query("DELETE FROM events WHERE id = $1", [eventId]);
}

// src/modules/event/event.controller.ts
function isValidDateString(value) {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  const timestamp = Date.parse(value);
  return !Number.isNaN(timestamp);
}
async function createEventHandler(req, res, next) {
  try {
    const body = req.body ?? {};
    const errors = [];
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const date = body.date;
    const totalSeats = body.total_seats;
    const price = body.price;
    if (!title) {
      errors.push({ field: "title", message: "Title is required" });
    }
    if (!description) {
      errors.push({ field: "description", message: "Description is required" });
    }
    if (!category) {
      errors.push({ field: "category", message: "Category is required" });
    }
    if (!isValidDateString(date)) {
      errors.push({ field: "date", message: "Valid date is required" });
    }
    if (!location) {
      errors.push({ field: "location", message: "Location is required" });
    }
    if (typeof totalSeats !== "number" || !Number.isInteger(totalSeats) || totalSeats <= 0) {
      errors.push({
        field: "total_seats",
        message: "total_seats must be a positive integer"
      });
    }
    if (typeof price !== "number" || Number.isNaN(price) || price < 0) {
      errors.push({
        field: "price",
        message: "price must be a number greater than or equal to 0"
      });
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }
    const input = {
      title,
      description,
      category,
      date,
      location,
      total_seats: totalSeats,
      price
    };
    const event = await createEvent(input, req.user.id);
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event
    });
  } catch (err) {
    next(err);
  }
}
async function getAllEventsHandler(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : void 0;
    const events = await getAllEvents(search);
    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events
    });
  } catch (err) {
    next(err);
  }
}
async function getEventByIdHandler(req, res, next) {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    const event = await getEventById(eventId);
    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event
    });
  } catch (err) {
    next(err);
  }
}
async function updateEventHandler(req, res, next) {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    const body = req.body ?? {};
    const errors = [];
    const input = {};
    if (body.title !== void 0) {
      if (typeof body.title !== "string" || !body.title.trim()) {
        errors.push({
          field: "title",
          message: "Title must be a non-empty string"
        });
      } else {
        input.title = body.title.trim();
      }
    }
    if (body.description !== void 0) {
      if (typeof body.description !== "string" || !body.description.trim()) {
        errors.push({
          field: "description",
          message: "Description must be a non-empty string"
        });
      } else {
        input.description = body.description.trim();
      }
    }
    if (body.category !== void 0) {
      if (typeof body.category !== "string" || !body.category.trim()) {
        errors.push({
          field: "category",
          message: "Category must be a non-empty string"
        });
      } else {
        input.category = body.category.trim();
      }
    }
    if (body.date !== void 0) {
      if (!isValidDateString(body.date)) {
        errors.push({ field: "date", message: "Valid date is required" });
      } else {
        input.date = body.date;
      }
    }
    if (body.location !== void 0) {
      if (typeof body.location !== "string" || !body.location.trim()) {
        errors.push({
          field: "location",
          message: "Location must be a non-empty string"
        });
      } else {
        input.location = body.location.trim();
      }
    }
    if (body.total_seats !== void 0) {
      if (typeof body.total_seats !== "number" || !Number.isInteger(body.total_seats) || body.total_seats <= 0) {
        errors.push({
          field: "total_seats",
          message: "total_seats must be a positive integer"
        });
      } else {
        input.total_seats = body.total_seats;
      }
    }
    if (body.price !== void 0) {
      if (typeof body.price !== "number" || Number.isNaN(body.price) || body.price < 0) {
        errors.push({
          field: "price",
          message: "price must be a number greater than or equal to 0"
        });
      } else {
        input.price = body.price;
      }
    }
    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }
    if (Object.keys(input).length === 0) {
      throw new AppError(
        400,
        "At least one updatable field is required"
      );
    }
    const updatedEvent = await updateEventById(eventId, req.user.id, input);
    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: updatedEvent
    });
  } catch (err) {
    next(err);
  }
}
async function deleteEventHandler(req, res, next) {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    await deleteEventById(eventId, req.user.id);
    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null
    });
  } catch (err) {
    next(err);
  }
}

// src/modules/event/event.route.ts
var router3 = (0, import_express3.Router)();
router3.get("/", getAllEventsHandler);
router3.get("/:id", getEventByIdHandler);
router3.post("/", authenticate, authorize("organizer"), createEventHandler);
router3.patch("/:id", authenticate, authorize("organizer"), updateEventHandler);
router3.delete("/:id", authenticate, authorize("organizer"), deleteEventHandler);
var eventRoutes = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use((0, import_cors.default)());
app.use(import_express4.default.json());
var dbReadyPromise = null;
app.use(async (_req, _res, next) => {
  try {
    if (!dbReadyPromise) {
      dbReadyPromise = initDb().catch((err) => {
        dbReadyPromise = null;
        throw err;
      });
    }
    await dbReadyPromise;
    next();
  } catch (err) {
    next(err);
  }
});
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running"
  });
});
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
});
app.use(errorHandler);
var app_default = app;

// src/server.ts
async function startServer() {
  try {
    await initDb();
    app_default.listen(env.port, () => {
      console.log(`Server is running on port ${env.port}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
  }
}
if (!process.env.VERCEL) {
  startServer();
}
var server_default = app_default;
//# sourceMappingURL=server.cjs.map