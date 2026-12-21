import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import {
  cancelBookingHandler,
  createBookingHandler,
  getUserBookingsHandler,
} from "./booking.controller";

const router = Router();

router.post("/", authenticate, createBookingHandler);
router.get("/", authenticate, getUserBookingsHandler);
router.patch("/:id/cancel", authenticate, cancelBookingHandler);

export const bookingRoutes = router;
