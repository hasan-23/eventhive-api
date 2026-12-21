import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

interface PgError {
  code?: string;
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    const body: {
      success: false;
      message: string;
      errors?: { field: string; message: string }[];
    } = {
      success: false,
      message: err.message,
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
      message: "Invalid JSON payload",
    });
    return;
  }

  const pgErr = err as PgError;

  if (pgErr.code === "23505") {
    res.status(409).json({
      success: false,
      message: "Resource already exists",
    });
    return;
  }

  if (pgErr.code === "22P02") {
    res.status(400).json({
      success: false,
      message: "Invalid input format",
    });
    return;
  }

  if (pgErr.code === "23514") {
    res.status(400).json({
      success: false,
      message: "Input violates data constraints",
    });
    return;
  }

  console.error("Unexpected error:", err.message);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}
