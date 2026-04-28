const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { protect } = require("../middleware/auth");

const router = express.Router();

const CATEGORY_VALUES = ["chat", "booking", "community", "system"];
const BOOLEAN_TRUE_VALUES = new Set(["1", "true", "yes"]);

const parsePositiveInt = (value, fallback) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
};

router.use(protect);

router.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(parsePositiveInt(req.query.limit, 20), 100);
    const page = parsePositiveInt(req.query.page, 1);
    const skip = (page - 1) * limit;
    const onlyUnread = BOOLEAN_TRUE_VALUES.has(String(req.query.onlyUnread || "").toLowerCase());
    const category = String(req.query.category || "").trim().toLowerCase();

    if (category && !CATEGORY_VALUES.includes(category)) {
      return res.status(400).json({ message: "Invalid notification category." });
    }

    const filter = { user: req.user._id };
    if (onlyUnread) {
      filter.isRead = false;
    }
    if (category) {
      filter.category = category;
    }

    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("actor", "name role avatar"),
      Notification.countDocuments(filter)
    ]);

    return res.json({
      notifications,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/unread-count", async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({
      user: req.user._id,
      isRead: false
    });

    return res.json({ unreadCount });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/read", async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification id." });
    }

    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    if (String(notification.user) !== String(req.user._id)) {
      return res.status(403).json({ message: "Forbidden." });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      await notification.save();
    }

    return res.json({ notification });
  } catch (error) {
    return next(error);
  }
});

router.patch("/read-all", async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      {
        user: req.user._id,
        isRead: false
      },
      {
        $set: { isRead: true }
      }
    );

    return res.json({ updatedCount: result.modifiedCount || 0 });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
