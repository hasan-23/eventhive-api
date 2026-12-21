import { NextFunction, Request, Response } from "express";
import { UserRole } from "../../types/express";
import { AppError, FieldError } from "../../utils/AppError";
import { loginUser, registerUser } from "./auth.service";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signup(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const errors: FieldError[] = [];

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
        message: "Password must be at least 6 characters",
      });
    }

    let role: UserRole = "attendee";
    if (rawRole !== undefined) {
      if (rawRole !== "attendee" && rawRole !== "organizer") {
        errors.push({
          field: "role",
          message: "Role must be either 'attendee' or 'organizer'",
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
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const errors: FieldError[] = [];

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
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
