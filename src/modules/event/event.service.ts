import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface OrganizerInfo {
  id: number;
  name: string;
  email: string;
}

export interface EventWithOrganizer extends EventRow {
  organizer: OrganizerInfo;
}

export interface CreateEventInput {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

export interface UpdateEventInput {
  title?: string;
  description?: string;
  category?: string;
  date?: string;
  location?: string;
  total_seats?: number;
  price?: number;
}

export async function createEvent(
  input: CreateEventInput,
  organizerId: number
): Promise<EventRow> {
  const result = await pool.query<EventRow>(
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
      organizerId,
    ]
  );

  return result.rows[0];
}

export async function getAllEvents(search?: string): Promise<EventRow[]> {
  if (search && search.length > 0) {
    const pattern = `%${search}%`;
    const result = await pool.query<EventRow>(
      `SELECT id, title, description, category, date, location,
              total_seats, available_seats, price, organizer_id,
              created_at, updated_at
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC`,
      [pattern]
    );
    return result.rows;
  }

  const result = await pool.query<EventRow>(
    `SELECT id, title, description, category, date, location,
            total_seats, available_seats, price, organizer_id,
            created_at, updated_at
     FROM events
     ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function getEventById(
  eventId: number
): Promise<EventWithOrganizer> {
  const eventResult = await pool.query<EventRow>(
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

  const organizerResult = await pool.query<OrganizerInfo>(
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
    updated_at: event.updated_at,
  };
}

export async function updateEventById(
  eventId: number,
  userId: number,
  input: UpdateEventInput
): Promise<EventRow> {
  const existingResult = await pool.query<EventRow>(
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

  const setClauses: string[] = [];
  const values: unknown[] = [];

  if (input.title !== undefined) {
    values.push(input.title);
    setClauses.push(`title = $${values.length}`);
  }
  if (input.description !== undefined) {
    values.push(input.description);
    setClauses.push(`description = $${values.length}`);
  }
  if (input.category !== undefined) {
    values.push(input.category);
    setClauses.push(`category = $${values.length}`);
  }
  if (input.date !== undefined) {
    values.push(input.date);
    setClauses.push(`date = $${values.length}`);
  }
  if (input.location !== undefined) {
    values.push(input.location);
    setClauses.push(`location = $${values.length}`);
  }
  if (input.price !== undefined) {
    values.push(input.price);
    setClauses.push(`price = $${values.length}`);
  }
  if (input.total_seats !== undefined) {
    const soldResult = await pool.query<{ sold: string }>(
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

  const result = await pool.query<EventRow>(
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

export async function deleteEventById(
  eventId: number,
  userId: number
): Promise<void> {
  const existingResult = await pool.query<{ id: number; organizer_id: number }>(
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

  const confirmedResult = await pool.query<{ count: string }>(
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
