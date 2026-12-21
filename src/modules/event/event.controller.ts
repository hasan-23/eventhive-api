import { NextFunction, Request, Response } from "express";
import { AppError, FieldError } from "../../utils/AppError";
import { parsePositiveIntId } from "../../utils/parseId";
import {
  createEvent,
  CreateEventInput,
  deleteEventById,
  getAllEvents,
  getEventById,
  updateEventById,
  UpdateEventInput,
} from "./event.service";

function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }
  const timestamp = Date.parse(value);
  return !Number.isNaN(timestamp);
}

export async function createEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const errors: FieldError[] = [];

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    const category =
      typeof body.category === "string" ? body.category.trim() : "";
    const location =
      typeof body.location === "string" ? body.location.trim() : "";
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
    if (
      typeof totalSeats !== "number" ||
      !Number.isInteger(totalSeats) ||
      totalSeats <= 0
    ) {
      errors.push({
        field: "total_seats",
        message: "total_seats must be a positive integer",
      });
    }
    if (typeof price !== "number" || Number.isNaN(price) || price < 0) {
      errors.push({
        field: "price",
        message: "price must be a number greater than or equal to 0",
      });
    }

    if (errors.length > 0) {
      throw new AppError(400, "Validation Error", errors);
    }

    const input: CreateEventInput = {
      title,
      description,
      category,
      date: date as string,
      location,
      total_seats: totalSeats as number,
      price: price as number,
    };

    const event = await createEvent(input, req.user!.id);

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllEventsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim()
        : undefined;

    const events = await getAllEvents(search);

    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events,
    });
  } catch (err) {
    next(err);
  }
}

export async function getEventByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    const event = await getEventById(eventId);

    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    const body = (req.body ?? {}) as Record<string, unknown>;
    const errors: FieldError[] = [];
    const input: UpdateEventInput = {};

    if (body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim()) {
        errors.push({
          field: "title",
          message: "Title must be a non-empty string",
        });
      } else {
        input.title = body.title.trim();
      }
    }

    if (body.description !== undefined) {
      if (typeof body.description !== "string" || !body.description.trim()) {
        errors.push({
          field: "description",
          message: "Description must be a non-empty string",
        });
      } else {
        input.description = body.description.trim();
      }
    }

    if (body.category !== undefined) {
      if (typeof body.category !== "string" || !body.category.trim()) {
        errors.push({
          field: "category",
          message: "Category must be a non-empty string",
        });
      } else {
        input.category = body.category.trim();
      }
    }

    if (body.date !== undefined) {
      if (!isValidDateString(body.date)) {
        errors.push({ field: "date", message: "Valid date is required" });
      } else {
        input.date = body.date;
      }
    }

    if (body.location !== undefined) {
      if (typeof body.location !== "string" || !body.location.trim()) {
        errors.push({
          field: "location",
          message: "Location must be a non-empty string",
        });
      } else {
        input.location = body.location.trim();
      }
    }

    if (body.total_seats !== undefined) {
      if (
        typeof body.total_seats !== "number" ||
        !Number.isInteger(body.total_seats) ||
        body.total_seats <= 0
      ) {
        errors.push({
          field: "total_seats",
          message: "total_seats must be a positive integer",
        });
      } else {
        input.total_seats = body.total_seats;
      }
    }

    if (body.price !== undefined) {
      if (
        typeof body.price !== "number" ||
        Number.isNaN(body.price) ||
        body.price < 0
      ) {
        errors.push({
          field: "price",
          message: "price must be a number greater than or equal to 0",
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

    const updatedEvent = await updateEventById(eventId, req.user!.id, input);

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: updatedEvent,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const eventId = parsePositiveIntId(req.params.id, "event id");
    await deleteEventById(eventId, req.user!.id);

    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (err) {
    next(err);
  }
}
