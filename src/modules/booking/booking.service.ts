import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";

export interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

export interface BookingListItem {
  id: number;
  event: {
    id: number;
    title: string;
    date: Date;
    location: string;
  };
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
}

interface EventForBooking {
  id: number;
  title: string;
  date: Date;
  location: string;
  available_seats: number;
  price: string;
  organizer_id: number;
}

export async function createBooking(
  eventId: number,
  attendeeId: number,
  ticketsBooked: number
): Promise<BookingRow> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<EventForBooking>(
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

    const bookingResult = await client.query<BookingRow>(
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

export async function getUserBookings(
  userId: number
): Promise<BookingListItem[]> {
  const bookingResult = await pool.query<BookingRow>(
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

  const eventResult = await pool.query<{
    id: number;
    title: string;
    date: Date;
    location: string;
  }>(
    `SELECT id, title, date, location
     FROM events
     WHERE id = ANY($1::int[])`,
    [eventIds]
  );

  const eventMap = new Map<
    number,
    { id: number; title: string; date: Date; location: string }
  >();

  for (const event of eventResult.rows) {
    eventMap.set(event.id, event);
  }

  return bookingResult.rows.map((booking) => ({
    id: booking.id,
    event: eventMap.get(booking.event_id)!,
    tickets_booked: booking.tickets_booked,
    total_price: booking.total_price,
    status: booking.status,
    created_at: booking.created_at,
  }));
}

export async function cancelBookingById(
  bookingId: number,
  userId: number
): Promise<BookingRow> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<BookingRow>(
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

    const eventResult = await client.query<{ id: number; date: Date }>(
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

    const updatedBookingResult = await client.query<BookingRow>(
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
