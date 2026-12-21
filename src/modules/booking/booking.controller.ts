import { NextFunction, Request, Response } from "express";
import { AppError, FieldError } from "../../utils/AppError";
import { parsePositiveIntId } from "../../utils/parseId";
import {
  cancelBookingById,
  createBooking,
  getUserBookings,
} from "./booking.service";

export async function createBookingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const errors: FieldError[] = [];

    const eventId = body.event_id;
    const ticketsBooked = body.tickets_booked;

    if (
      typeof eventId !== "number" ||
      !Number.isInteger(eventId) ||
      eventId <= 0
    ) {
      errors.push({
        field: "event_id",
        message: "event_id must be a positive integer",
      });
    }

    if (
      typeof ticketsBooked !== "number" ||
      !Number.isInteger(ticketsBooked) ||
      ticketsBooked <= 0
    ) {
      errors.push({
        field: "tickets_booked",
        message: "Must be at least 1",
      });
    }

    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const booking = await createBooking(
      eventId as number,
      req.user!.id,
      ticketsBooked as number
    );

    res.status(201).json({
      success: true,
      message: "Tickets booked successfully",
      data: booking,
    });
  } catch (err) {
    next(err);
  }
}

export async function getUserBookingsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookings = await getUserBookings(req.user!.id);

    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings,
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelBookingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookingId = parsePositiveIntId(req.params.id, "booking id");
    const cancelledBooking = await cancelBookingById(bookingId, req.user!.id);

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: cancelledBooking,
    });
  } catch (err) {
    next(err);
  }
}
