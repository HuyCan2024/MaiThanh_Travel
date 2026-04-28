const express = require("express");
const User = require("../models/User");
const Tour = require("../models/Tour");
const Blog = require("../models/Blog");
const Booking = require("../models/Booking");
const Post = require("../models/Post");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/stats", async (req, res, next) => {
  try {
    const [totalUsers, totalTours, totalBlogs, totalBookings, totalPosts] = await Promise.all([
      User.countDocuments(),
      Tour.countDocuments(),
      Blog.countDocuments(),
      Booking.countDocuments(),
      Post.countDocuments()
    ]);

    const revenueAgg = await Booking.aggregate([
      {
        $match: {
          status: { $in: ["confirmed", "completed"] }
        }
      },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$totalPrice" }
        }
      }
    ]);

    const revenue = revenueAgg[0]?.revenue || 0;
    const upcomingBookings = await Booking.countDocuments({
      travelDate: { $gte: new Date() },
      status: { $in: ["pending", "confirmed"] }
    });

    return res.json({
      stats: {
        totalUsers,
        totalTours,
        totalBlogs,
        totalBookings,
        totalPosts,
        upcomingBookings,
        revenue
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/calendar", async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date();
    const to = req.query.to
      ? new Date(req.query.to)
      : new Date(Date.now() + 1000 * 60 * 60 * 24 * 120);

    const bookings = await Booking.find({
      travelDate: {
        $gte: from,
        $lte: to
      }
    })
      .populate("user", "name email")
      .populate("tour", "title location")
      .sort({ travelDate: 1 });

    return res.json({ bookings });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
