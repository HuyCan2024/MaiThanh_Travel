const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Notification = require("../models/Notification");
const Tour = require("../models/Tour");
const User = require("../models/User");
const { protect, authorize, writeRateLimiter } = require("../middleware/auth");

const router = express.Router();

const toDateKey = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString().slice(0, 10);
};

const createNotificationSafe = async (payload) => {
  try {
    await Notification.create(payload);
  } catch (error) {
    console.error("Booking notification failed:", error.message);
  }
};

router.post("/", protect, writeRateLimiter, async (req, res, next) => {
  try {
    const { tourId, travelDate, guests = 1, notes = "" } = req.body;

    if (!tourId || !travelDate) {
      return res.status(400).json({ message: "tourId and travelDate are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(tourId)) {
      return res.status(400).json({ message: "Invalid tour id." });
    }

    const tour = await Tour.findById(tourId);
    if (!tour) {
      return res.status(404).json({ message: "Tour not found." });
    }

    const safeGuests = Number(guests);
    if (!Number.isInteger(safeGuests) || safeGuests < 1) {
      return res.status(400).json({ message: "Guests must be a positive integer." });
    }

    if (Number.isFinite(tour.maxGroupSize) && tour.maxGroupSize > 0 && safeGuests > tour.maxGroupSize) {
      return res.status(400).json({
        message: `Guests cannot exceed max group size (${tour.maxGroupSize}).`
      });
    }

    const normalizedDate = new Date(travelDate);
    if (Number.isNaN(normalizedDate.getTime())) {
      return res.status(400).json({ message: "travelDate must be a valid date." });
    }

    const travelStart = new Date(normalizedDate);
    travelStart.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (travelStart < today) {
      return res.status(400).json({ message: "travelDate cannot be in the past." });
    }

    const availableDateKeys = (tour.startDates || []).map((date) => toDateKey(date)).filter(Boolean);
    const selectedDateKey = toDateKey(normalizedDate);
    const hasMatchingStartDate = selectedDateKey && availableDateKeys.includes(selectedDateKey);
    if (!hasMatchingStartDate) {
      return res.status(400).json({
        message: "travelDate must match one of the tour startDates."
      });
    }

    const normalizedNotes = String(notes || "").trim();
    if (normalizedNotes.length > 500) {
      return res.status(400).json({ message: "notes cannot exceed 500 characters." });
    }

    const booking = await Booking.create({
      user: req.user._id,
      tour: tour._id,
      travelDate: normalizedDate,
      guests: safeGuests,
      totalPrice: safeGuests * tour.price,
      notes: normalizedNotes
    });

    const populated = await booking.populate([
      { path: "tour", select: "title location duration image price" },
      { path: "user", select: "name email role" }
    ]);

    const bookingDateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(normalizedDate);
    const userNotificationPayload = {
      user: req.user._id,
      actor: req.user._id,
      type: "booking.created",
      title: "Booking submitted",
      body: `Your booking for ${tour.title} on ${bookingDateLabel} is now pending confirmation.`,
      category: "booking",
      link: "/dashboard",
      metadata: {
        bookingId: String(booking._id),
        tourId: String(tour._id),
        status: "pending"
      }
    };

    const admins = await User.find({ role: "admin" }).select("_id");
    const adminNotificationPayloads = admins
      .map((admin) => String(admin._id))
      .filter((adminId) => adminId !== String(req.user._id))
      .map((adminId) => ({
        user: adminId,
        actor: req.user._id,
        type: "booking.created",
        title: "New booking created",
        body: `${req.user.name} booked ${tour.title} for ${bookingDateLabel}.`,
        category: "booking",
        link: "/admin",
        metadata: {
          bookingId: String(booking._id),
          tourId: String(tour._id),
          status: "pending"
        }
      }));

    await Promise.all([
      createNotificationSafe(userNotificationPayload),
      ...adminNotificationPayloads.map((payload) => createNotificationSafe(payload))
    ]);

    return res.status(201).json({ booking: populated });
  } catch (error) {
    return next(error);
  }
});

router.get("/mine", protect, async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("tour", "title location duration image price")
      .sort({ travelDate: 1 });

    return res.json({ bookings });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/cancel", protect, writeRateLimiter, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid booking id." });
    }

    const booking = await Booking.findById(req.params.id).populate("user", "role");

    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    const isOwner = booking.user._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "Forbidden." });
    }

    if (booking.status === "completed") {
      return res.status(400).json({ message: "Completed booking cannot be cancelled." });
    }

    booking.status = "cancelled";
    await booking.save();

    return res.json({ booking });
  } catch (error) {
    return next(error);
  }
});

router.get("/", protect, authorize("admin"), async (req, res, next) => {
  try {
    const bookings = await Booking.find()
      .populate("user", "name email role")
      .populate("tour", "title location duration image price")
      .sort({ createdAt: -1 });

    return res.json({ bookings });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/status", protect, authorize("admin"), writeRateLimiter, async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ["pending", "confirmed", "cancelled", "completed"];

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid booking id." });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status value." });
    }

    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    )
      .populate("user", "name email role")
      .populate("tour", "title location duration image price");

    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    await createNotificationSafe({
      user: booking.user?._id || booking.user,
      actor: req.user._id,
      type: "booking.statusUpdated",
      title: "Booking status updated",
      body: `Your booking for ${booking.tour?.title || "your selected tour"} is now ${status}.`,
      category: "booking",
      link: "/dashboard",
      metadata: {
        bookingId: String(booking._id),
        status
      }
    });

    return res.json({ booking });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
