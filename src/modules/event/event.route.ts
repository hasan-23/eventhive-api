import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import {
  createEventHandler,
  deleteEventHandler,
  getAllEventsHandler,
  getEventByIdHandler,
  updateEventHandler,
} from "./event.controller";

const router = Router();

router.get("/", getAllEventsHandler);
router.get("/:id", getEventByIdHandler);
router.post("/", authenticate, authorize("organizer"), createEventHandler);
router.patch("/:id", authenticate, authorize("organizer"), updateEventHandler);
router.delete("/:id", authenticate, authorize("organizer"), deleteEventHandler);

export const eventRoutes = router;
